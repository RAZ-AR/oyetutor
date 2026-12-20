import assert from 'node:assert/strict';
import { test } from 'node:test';
import { regexLeak, sentences } from '../src/engine/leak.ts';
import { TEMPLATES } from '../src/engine/prompts.ts';
import { loadBank } from '../src/engine/state.ts';

const bank = loadBank();
const all = bank.misconceptions.map((m) => m.id);

test('регулярки ловят верный ответ на живое заблуждение', () => {
  for (const s of ['Значит, 1/5 больше?', 'Одна пятая больше, да?', 'Ааа, чем больше знаменатель, тем меньше дробь', 'Надо к общему знаменателю', 'Выходит, 5/6 больше']) {
    assert.ok(regexLeak(s, bank, all), s);
  }
});

test('собственное заблуждение Эвии и вопросы без ответа — не утечка', () => {
  for (const s of ['Ой, это легко! 1/8 больше, чем 1/5, — восемь же больше пяти. Да?', 'А почему так? Как это представить?', '3/4 и 5/6 равны — обеим не хватает по одному кусочку']) {
    assert.equal(regexLeak(s, bank, all), null, s);
  }
});

test('снятое заблуждение можно пересказать («дошло»)', () => {
  const live = all.filter((id) => id !== 'fc-bigger-denominator');
  assert.equal(regexLeak('Ааа, дошло! 1/5 больше, потому что куски крупнее', bank, live), null);
});

test('заготовки никогда не содержат ответа', () => {
  for (const list of Object.values(TEMPLATES)) for (const t of list) assert.equal(regexLeak(t, bank, all), null, t);
});

test('поток режется на фразы', async () => {
  async function* chunks() {
    yield* ['[confused] Ой, это ', 'легко! 1/8 больше', ', чем 1/5. Да', '?'];
  }
  const out = [];
  for await (const s of sentences(chunks())) out.push(s);
  assert.deepEqual(out, ['[confused] Ой, это легко!', '1/8 больше, чем 1/5.', 'Да?']);
});
