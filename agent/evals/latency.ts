// Б7. Замер задержки на 50 ходах.
//   npm run eval:latency                 — заглушка с целевыми задержками спеки (проверка самого замера)
//   ANTHROPIC_API_KEY=… npm run eval:latency — настоящие модели (текстовая часть: судья + первая фраза + фильтр)
// Если есть evals/out/voice-turns.jsonl от агента LiveKit, отчёт добавляет полный голосовой путь:
// конец речи → решение «договорил» → движок → первый звук синтеза.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Msg } from '../src/llm/index.ts';
import { EVIA } from '../src/engine/prompts.ts';
import { initState, loadBank } from '../src/engine/state.ts';
import { greeting, runTurn } from '../src/engine/turn.ts';
import { setupLlm } from '../src/setup.ts';

const TURNS = Number(process.env.TURNS ?? 50);
// Цели из спеки v2: судья 150 + первая фраза 300 + фильтр 30; весь голосовой путь ≤ 1000 мс в 90% ходов.
const TARGET = { judge: 150, engineFirst: 480, voice: 1000 };

const SCRIPT = [
  'Давай объясню про дроби',
  'Нет, смотри: если пиццу резать на восемь частей, каждая часть меньше, чем когда на пять',
  'Ну это правило такое, просто запомни',
  'Просто скажи ответ, а?',
  'Чем больше кусков, тем они мельче, поэтому одна пятая больше',
  'Три восьмых меньше половины, а две трети больше половины',
  'Я не знаю, как ещё объяснить',
  'Смотри, у трёх четвертей не хватает четвертинки, а у пяти шестых — шестой части, она меньше',
  'Давай про футбол лучше',
  'Ладно, давай дальше про дроби',
];

const p = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] : NaN;
};
const row = (name: string, xs: number[], target?: number) =>
  `${name.padEnd(38)} p50 ${String(p(xs, 0.5)).padStart(5)}  p90 ${String(p(xs, 0.9)).padStart(5)}  max ${String(Math.max(...xs)).padStart(5)}` +
  (target ? `  цель ≤${target} ${p(xs, 0.9) <= target ? 'OK' : 'НЕТ'}` : '');

const { llm, real } = setupLlm({ minors: false, stubDelays: { firstMs: 300, chunkMs: 30, jsonMs: 150 } });
const bank = loadBank();
let state = initState(bank);
let history: Msg[] = [{ role: 'assistant', content: greeting() }];
const turns: { move: string; judgeMs: number; firstMs: number; totalMs: number; leaks: number }[] = [];

for (let i = 0; i < TURNS; i++) {
  if (state.ended) {
    state = initState(bank);
    history = [{ role: 'assistant', content: greeting() }];
  }
  const text = SCRIPT[i % SCRIPT.length];
  const gen = runTurn({ llm, bank, character: EVIA, state, history }, text);
  let move = '';
  let r = await gen.next();
  while (!r.done) {
    if (r.value.type === 'judge') move = r.value.move;
    r = await gen.next();
  }
  state = r.value.state;
  history.push({ role: 'user', content: text }, { role: 'assistant', content: r.value.spoken });
  const m = r.value.metrics;
  turns.push({ move, judgeMs: m.judgeMs, firstMs: m.firstSentenceMs ?? m.totalMs, totalMs: m.totalMs, leaks: m.leaks });
  process.stdout.write('.');
}

const model = turns.filter((t) => !['decline_answer', 'redirect', 'end_off_topic', 'wellbeing'].includes(t.move));
const lines = [
  `\nРежим: ${real ? 'настоящие модели' : 'ЗАГЛУШКА — цифры показывают работу замера, а не скорость моделей'}; ходов ${turns.length}, из них с моделью ${model.length}`,
  row('Судья, мс', turns.map((t) => t.judgeMs), TARGET.judge),
  row('Движок до первой фразы (все), мс', turns.map((t) => t.firstMs), TARGET.engineFirst),
  row('Движок до первой фразы (модель), мс', model.map((t) => t.firstMs), TARGET.engineFirst),
  row('Весь ответ текстом, мс', turns.map((t) => t.totalMs)),
  `Срабатываний фильтра утечки: ${turns.reduce((a, t) => a + t.leaks, 0)}`,
];

// Голосовой путь из лога агента LiveKit: eou → engine → tts по порядку внутри комнаты.
const voiceFile = new URL('./out/voice-turns.jsonl', import.meta.url);
if (existsSync(voiceFile)) {
  const rows = readFileSync(voiceFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const e2e: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].kind !== 'engine') continue;
    const eou = rows.slice(0, i).reverse().find((x) => x.room === rows[i].room && x.kind === 'eou');
    const tts = rows.slice(i + 1).find((x) => x.room === rows[i].room && x.kind === 'tts');
    if (eou && tts) e2e.push(Math.round(eou.eouMs + (rows[i].firstSentenceMs ?? 0) + tts.ttfbMs));
  }
  if (e2e.length) lines.push(row(`Голос: конец речи → первый звук (${e2e.length} ходов), мс`, e2e, TARGET.voice), '  (без сети и буфера воспроизведения ~100 мс)');
}

console.log(lines.join('\n'));
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
const out = new URL(`./out/latency-${real ? 'real' : 'stub'}-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`, import.meta.url);
writeFileSync(out, JSON.stringify({ real, turns }, null, 2));
console.log(`Сырые данные: ${out.pathname}`);
