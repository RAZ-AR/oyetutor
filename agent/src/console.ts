// Текстовая консоль: разговор с Эвией без звука и без LiveKit.
// npm run console            — с ANTHROPIC_API_KEY настоящие модели, без него заглушка
import { createInterface } from 'node:readline/promises';
import type { Msg } from './llm/index.ts';
import { EVIA } from './engine/prompts.ts';
import { initState, loadBank } from './engine/state.ts';
import { greeting, runTurn } from './engine/turn.ts';
import { setupLlm } from './setup.ts';

const { llm, real } = setupLlm({ minors: false }); // в консоли тестирует взрослый
const bank = loadBank();
let state = initState(bank);
const history: Msg[] = [];
const rl = createInterface({ input: process.stdin, output: process.stdout });

console.log(`Модели: ${real ? 'настоящие (Anthropic)' : 'заглушка'}. Тема: ${bank.topic.title}. Выход — пустая строка.\n`);
const hi = greeting();
history.push({ role: 'assistant', content: hi });
console.log(`Эвиа: ${hi}`);

rl.setPrompt('\nТы: ');
rl.prompt();
for await (const line of rl) {
  const text = line.trim();
  if (!text) break;
  const turn = runTurn({ llm, bank, character: EVIA, state, history }, text);
  let r = await turn.next();
  while (!r.done) {
    const e = r.value;
    if (e.type === 'judge') console.log(`  · судья ${e.ms} мс → ход ${e.move}${e.error ? ` (ошибка судьи: ${e.error})` : ''}`);
    if (e.type === 'leak') console.log(`  · фильтр не пропустил (${e.by}): «${e.text}»`);
    if (e.type === 'sentence') console.log(`Эвиа [${e.emotion}, ${e.ms} мс]: ${e.text}`);
    r = await turn.next();
  }
  state = r.value.state;
  history.push({ role: 'user', content: text }, { role: 'assistant', content: r.value.spoken });
  if (state.ended) break;
  rl.prompt();
}
console.log('\nСостояние:', JSON.stringify(state.items), state.endReason ?? '');
rl.close();
