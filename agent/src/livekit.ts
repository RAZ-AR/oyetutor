// Агент LiveKit: звук ребёнка → STT → наш движок хода → TTS → звук Эвии.
// Модели персонажа и судьи вызываются только через движок (llmNode), не через LLM LiveKit.
//   npm run agent -- dev        — подключиться к LiveKit Cloud (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
//   npm run agent -- console    — локальный режим через LiveKit CLI (lk agent console)
import { appendFileSync, mkdirSync } from 'node:fs';
import { ReadableStream } from 'node:stream/web';
import { fileURLToPath } from 'node:url';
import { cli, defineAgent, inference, llm, ServerOptions, voice, type JobContext } from '@livekit/agents';
import type { ModelsConfig, Msg } from './llm/index.ts';
import { EVIA } from './engine/prompts.ts';
import { initState, loadBank } from './engine/state.ts';
import { greeting, runTurn, type TurnMetrics } from './engine/turn.ts';
import { setupLlm } from './setup.ts';

// LiveKit требует LLM в сессии, но ответ строит движок в llmNode — этот класс никогда не вызывается.
class EngineOnly extends llm.LLM {
  label() {
    return 'oye-engine';
  }
  chat(): never {
    throw new Error('Ответ строит движок в llmNode');
  }
}

// Взрослый тестировщик снимает ограничения для детей на весь процесс, поэтому в продакшене флаг не действует.
const ADULT_TESTER = process.env.OYE_ADULT_TESTER === '1' && process.env.NODE_ENV !== 'production';

/** Что мешает разговору с ребёнком: роли и голос без allow_minors. Пусто — можно. */
export function minorsBlockers(config: ModelsConfig): string[] {
  const roles = Object.entries(config.roles).filter(([, r]) => !r.routes.some((x) => x.allow_minors)).map(([k]) => k);
  return [...roles, ...(config.voice.allow_minors ? [] : ['voice (STT/TTS)'])];
}

const METRICS_FILE = fileURLToPath(new URL('../evals/out/voice-turns.jsonl', import.meta.url));

export class EviaAgent extends voice.Agent {
  private bank = loadBank();
  private state = initState(this.bank);
  private engine = setupLlm({ minors: !ADULT_TESTER }).llm;
  onTurn?: (m: TurnMetrics & { move: string }) => void;
  onEmotion?: (emotion: string) => void;

  constructor() {
    super({ instructions: 'Ответы строит движок ¡Oye Tutor!', llm: new EngineOnly() });
  }

  async llmNode(chatCtx: llm.ChatContext): Promise<ReadableStream<string> | null> {
    // История из LiveKit: после перебивания в ней только то, что Эвиа успела сказать.
    const msgs: Msg[] = chatCtx.items.flatMap((it) =>
      it.type === 'message' && (it.role === 'user' || it.role === 'assistant') && it.textContent
        ? [{ role: it.role, content: it.textContent }]
        : [],
    );
    const last = msgs.at(-1);
    if (!last || last.role !== 'user' || this.state.ended) return null;

    const ac = new AbortController();
    const gen = runTurn(
      { llm: this.engine, bank: this.bank, character: EVIA, state: this.state, history: msgs.slice(0, -1), signal: ac.signal },
      last.content,
    );
    let move = '';
    return new ReadableStream<string>({
      pull: async (ctrl) => {
        for (;;) {
          const r = await gen.next();
          if (r.done) {
            this.onTurn?.({ ...r.value.metrics, move });
            if (this.state.ended) setTimeout(() => this.session.shutdown(), 8000); // договорить и выйти
            return ctrl.close();
          }
          if (r.value.type === 'judge') {
            move = r.value.move;
            this.state = r.value.state;
            if (r.value.error) this.onTurn?.({ judgeMs: r.value.ms, firstSentenceMs: null, totalMs: 0, leaks: 0, regenerated: false, move: `judge_error: ${r.value.error}` });
          }
          if (r.value.type === 'sentence') {
            this.onEmotion?.(r.value.emotion);
            return ctrl.enqueue(r.value.text + ' ');
          }
        }
      },
      cancel: () => {
        ac.abort(); // ребёнок перебил — остановить генерацию
      },
    });
  }
}

export default defineAgent({
  entry: async (ctx: JobContext) => {
    const { config } = setupLlm({ minors: false });
    // Ни звук, ни текст ребёнка не уходят вендорам, не разрешённым для детей.
    const blockers = ADULT_TESTER ? [] : minorsBlockers(config);
    if (blockers.length) {
      console.error(`Разговор с ребёнком запрещён: нет allow_minors у ${blockers.join(', ')} (config/models.json)`);
      return;
    }
    const agent = new EviaAgent();
    const session = new voice.AgentSession({
      stt: config.voice.stt as inference.STTModelString,
      tts: new inference.TTS({ model: config.voice.tts, language: 'ru', voice: process.env.TTS_VOICE }),
      turnHandling: { preemptiveGeneration: { enabled: false } }, // ход меняет состояние — без черновых ответов
    });

    // Замер для evals/latency: метрики LiveKit (конец реплики, распознавание, синтез) + метрики движка.
    mkdirSync(fileURLToPath(new URL('../evals/out/', import.meta.url)), { recursive: true });
    const log = (row: object) => appendFileSync(METRICS_FILE, JSON.stringify({ t: Date.now(), room: ctx.room.name, ...row }) + '\n');
    session.on(voice.AgentSessionEventTypes.MetricsCollected, (ev) => {
      const m = ev.metrics;
      if (m.type === 'eou_metrics') log({ kind: 'eou', eouMs: m.endOfUtteranceDelayMs, sttMs: m.transcriptionDelayMs });
      if (m.type === 'tts_metrics') log({ kind: 'tts', ttfbMs: m.ttfbMs });
    });
    agent.onTurn = (m) => log({ kind: 'engine', ...m });
    agent.onEmotion = (emotion) =>
      void ctx.room.localParticipant?.publishData(new TextEncoder().encode(JSON.stringify({ emotion })), { topic: 'emotion', reliable: true });

    await ctx.connect();
    await session.start({ agent, room: ctx.room });
    session.say(greeting());
  },
});

if (import.meta.url === `file://${process.argv[1]}`) {
  cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: 'evia' }));
}
