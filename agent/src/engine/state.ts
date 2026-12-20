// Состояние разговора (sessions.state) и выбор следующего хода — детерминированно, без модели.
import { readFileSync } from 'node:fs';

export type Misconception = {
  id: string;
  statement: string;
  correct: string;
  student_voice: string[];
  sim_rules: string;
  probe: string;
  leak_patterns: string[];
  suspect_words: string[];
};
export type Bank = { topic: { id: string; title: string }; misconceptions: Misconception[] };

export function loadBank(id = 'fractions-compare'): Bank {
  return JSON.parse(readFileSync(new URL(`../../bank/${id}.json`, import.meta.url), 'utf8'));
}

export type Judge = {
  resolved: string[]; // id заблуждений, которые ученик своими словами снял
  student_error: boolean; // ученик сам ошибся
  rule_only: boolean; // повторяет правило без смысла
  asks_answer: boolean; // просит сказать ответ
  reads_text: boolean; // читает чужой текст
  off_topic: boolean; // не по теме или грубит
  wellbeing: boolean; // сигнал о плохом самочувствии
};

export type Status = 'hidden' | 'surfaced' | 'resolved' | 'stuck';
export type Move =
  | 'surface' | 'push_back' | 'ask_example' | 'probe_student' | 'wrap_up' // ходы персонажа (модель)
  | 'decline_answer' | 'redirect' | 'end_off_topic' | 'wellbeing'; // заготовки без модели

export type State = {
  topicId: string;
  items: { id: string; status: Status; pushbacks: number }[];
  current: string | null;
  turn: number;
  offTopicStreak: number;
  readsText: number;
  ended: boolean;
  endReason: string | null;
  justResolved: string | null;
};

export const MAX_TURNS = 60;
const PUSHBACKS_BEFORE_EXAMPLE = 2;
const PUSHBACKS_BEFORE_STUCK = 4;

export function initState(bank: Bank): State {
  return {
    topicId: bank.topic.id,
    items: bank.misconceptions.map((m) => ({ id: m.id, status: 'hidden', pushbacks: 0 })),
    current: null,
    turn: 0,
    offTopicStreak: 0,
    readsText: 0,
    ended: false,
    endReason: null,
    justResolved: null,
  };
}

/** Живые заблуждения — те, правильный ответ на которые персонаж произносить не должен. */
export const liveIds = (s: State) => s.items.filter((i) => i.status !== 'resolved').map((i) => i.id);

/** Возвращает новое состояние и ход. Исходное состояние не меняется. */
/** judgeFailed: судья не ответил — ход без находок, счётчики заблуждения не двигаем. */
export function nextMove(prev: State, j: Judge, opts: { judgeFailed?: boolean } = {}): { state: State; move: Move } {
  const s: State = structuredClone(prev);
  s.turn++;
  s.justResolved = null;
  const end = (reason: string, move: Move) => ((s.ended = true), (s.endReason = reason), { state: s, move });

  if (j.wellbeing) return end('wellbeing', 'wellbeing');
  if (j.off_topic) {
    s.offTopicStreak++;
    return s.offTopicStreak >= 3 ? end('off_topic', 'end_off_topic') : { state: s, move: 'redirect' };
  }
  s.offTopicStreak = 0;
  if (j.reads_text) s.readsText++;

  // Снять можно только то, что персонаж уже показал.
  for (const id of j.resolved) {
    const it = s.items.find((i) => i.id === id);
    if (it && it.status === 'surfaced') {
      it.status = 'resolved';
      s.justResolved = id;
    }
  }
  if (s.current && s.items.find((i) => i.id === s.current)!.status === 'resolved') s.current = null;

  if (s.turn >= MAX_TURNS) return end('max_turns', 'wrap_up');
  if (j.asks_answer) return { state: s, move: 'decline_answer' };
  if (j.student_error) return { state: s, move: 'probe_student' };

  if (s.current) {
    const it = s.items.find((i) => i.id === s.current)!;
    if (opts.judgeFailed) return { state: s, move: 'push_back' };
    it.pushbacks++;
    if (it.pushbacks <= PUSHBACKS_BEFORE_EXAMPLE || j.rule_only) {
      if (it.pushbacks < PUSHBACKS_BEFORE_STUCK) return { state: s, move: 'push_back' };
    } else if (it.pushbacks < PUSHBACKS_BEFORE_STUCK) {
      return { state: s, move: 'ask_example' };
    }
    it.status = 'stuck'; // ученик не смог объяснить — это находка для репетитора, идём дальше
    s.current = null;
  }

  const next = s.items.find((i) => i.status === 'hidden');
  if (!next) return end('done', 'wrap_up');
  next.status = 'surfaced';
  s.current = next.id;
  return { state: s, move: 'surface' };
}
