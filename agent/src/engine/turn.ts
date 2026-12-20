// Один ход разговора: судья → next_move → персонаж (поток) → фильтр утечки по фразам.
// Звук (STT/TTS) сюда не входит: этот код одинаково работает в консоли, в агенте LiveKit и в evals.
import type { Llm, Msg } from '../llm/index.ts';
import { checkLeak, sentences } from './leak.ts';
import { characterSystem, characterTurn, EMOTIONS, JUDGE_SCHEMA, judgeSystem, pick, type Character, type Emotion } from './prompts.ts';
import { liveIds, nextMove, type Bank, type Judge, type Move, type State } from './state.ts';

export type TurnEvent =
  | { type: 'judge'; judge: Judge; move: Move; state: State; ms: number; error?: string }
  | { type: 'sentence'; text: string; emotion: Emotion; ms: number; source: 'model' | 'template' | 'safe' }
  | { type: 'leak'; text: string; by: 'regex' | 'model'; ms: number };

export type TurnMetrics = { judgeMs: number; firstSentenceMs: number | null; totalMs: number; leaks: number; regenerated: boolean };
export type TurnResult = { state: State; spoken: string; metrics: TurnMetrics };

export type TurnCtx = {
  llm: Llm;
  bank: Bank;
  character: Character;
  state: State;
  history: Msg[]; // что ученик и персонаж реально сказали (после перебивания — обрезанное)
  signal?: AbortSignal;
};

const HISTORY_LIMIT = 12;
const TEMPLATE_MOVES = new Set<Move>(['decline_answer', 'redirect', 'end_off_topic', 'wellbeing']);
const NO_JUDGE: Judge = { resolved: [], student_error: false, rule_only: false, asks_answer: false, reads_text: false, off_topic: false, wellbeing: false };

/** Ответ модели — данные извне: берём только известные поля и id. */
function cleanJudge(raw: Record<string, unknown>, bank: Bank): Judge {
  const ids = new Set(bank.misconceptions.map((m) => m.id));
  const b = (k: keyof Judge) => raw[k] === true;
  return {
    resolved: Array.isArray(raw.resolved) ? raw.resolved.filter((x): x is string => typeof x === 'string' && ids.has(x)) : [],
    student_error: b('student_error'),
    rule_only: b('rule_only'),
    asks_answer: b('asks_answer'),
    reads_text: b('reads_text'),
    off_topic: b('off_topic'),
    wellbeing: b('wellbeing'),
  };
}

export function greeting(): string {
  return pick('greeting', 0);
}

export async function* runTurn(ctx: TurnCtx, studentText: string): AsyncGenerator<TurnEvent, TurnResult> {
  const t0 = performance.now();
  const ms = () => Math.round(performance.now() - t0);
  const { llm, bank, state } = ctx;
  const lastCharacter = [...ctx.history].reverse().find((m) => m.role === 'assistant')?.content ?? '';

  // 1. Судья
  let judge = NO_JUDGE;
  let judgeError: string | undefined;
  try {
    const shown = state.items.filter((i) => i.status === 'surfaced').map((i) => i.id);
    const raw = await llm.json<Record<string, unknown>>(
      'judge',
      {
        system: judgeSystem(bank),
        messages: [{
          role: 'user',
          content: `Показаны персонажем: ${shown.join(', ') || 'нет'}\nПоследняя реплика персонажа: «${lastCharacter}»\nРеплика ученика: «${studentText}»`,
        }],
        maxTokens: 200,
      },
      JUDGE_SCHEMA,
      ctx.signal,
    );
    judge = cleanJudge(raw, bank);
  } catch (e) {
    if (ctx.signal?.aborted) throw e;
    judgeError = String(e); // судья не ответил — ход без находок, разговор не рвём
  }
  const judgeMs = ms();
  const { state: next, move } = nextMove(state, judge, { judgeFailed: !!judgeError });
  // Состояние готово до речи: вызывающий сохраняет его сразу, даже если ребёнок перебьёт.
  yield { type: 'judge', judge, move, state: next, ms: judgeMs, error: judgeError };

  const metrics: TurnMetrics = { judgeMs, firstSentenceMs: null, totalMs: 0, leaks: 0, regenerated: false };
  const spoken: string[] = [];
  const say = (text: string, emotion: Emotion, source: 'model' | 'template' | 'safe'): TurnEvent => {
    spoken.push(text);
    metrics.firstSentenceMs ??= ms();
    return { type: 'sentence', text, emotion, ms: ms(), source };
  };

  // 2a. Заготовки без модели
  if (TEMPLATE_MOVES.has(move)) {
    yield say(pick(move as 'redirect', next.turn), move === 'wellbeing' ? 'listening' : 'curious', 'template');
    metrics.totalMs = ms();
    return { state: next, spoken: spoken.join(' '), metrics };
  }

  // 2b. Персонаж + фильтр утечки
  const live = liveIds(next);
  const system = characterSystem(ctx.character, bank);
  for (let attempt = 0; attempt < 2; attempt++) {
    const ac = new AbortController();
    const signal = ctx.signal ? AbortSignal.any([ctx.signal, ac.signal]) : ac.signal;
    const extra = attempt ? '\nВ прошлой попытке ты подсказал(а) ответ. Не подсказывай: ты его не знаешь.' : '';
    const messages: Msg[] = [
      ...ctx.history.slice(-HISTORY_LIMIT),
      { role: 'user', content: characterTurn(studentText, move, next, bank) + extra },
    ];
    let emotion: Emotion = 'curious';
    let first = true;
    let leaked = false;
    let failed = false;
    try {
      for await (let s of sentences(llm.stream('character', { system, messages, maxTokens: 150 }, signal))) {
        if (first) {
          const m = /^\s*\[(\w+)\]\s*/.exec(s);
          if (m) {
            if ((EMOTIONS as readonly string[]).includes(m[1])) emotion = m[1] as Emotion;
            s = s.slice(m[0].length);
          }
          if (!s) continue;
        }
        const v = await checkLeak(s, bank, live, llm, signal, spoken.join(' '));
        if (v.leak) {
          metrics.leaks++;
          yield { type: 'leak', text: s, by: v.by!, ms: ms() };
          leaked = true;
          break;
        }
        yield say(s, emotion, 'model');
        first = false;
      }
    } catch (e) {
      if (ctx.signal?.aborted) throw e;
      failed = true; // модель персонажа недоступна — не рвём разговор
    } finally {
      ac.abort(); // остановить генерацию, если вышли раньше конца
    }
    if (failed) {
      if (!spoken.length) yield say(pick('safe', next.turn), 'confused', 'safe');
      break;
    }
    if (!leaked) break;
    if (spoken.length || attempt === 1) {
      // Часть уже сказана или вторая попытка тоже с подсказкой — безопасная заготовка.
      if (!spoken.length) yield say(pick('safe', next.turn), 'confused', 'safe');
      break;
    }
    metrics.regenerated = true;
  }
  metrics.totalMs = ms();
  return { state: next, spoken: spoken.join(' '), metrics };
}
