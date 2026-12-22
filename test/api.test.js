import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { checkLook } from '../api/_lib/look.js';
import { hear, parseReply, prompt } from '../api/_lib/pet.js';
import { verifyInitData } from '../api/_lib/telegram.js';
import { cleanHistory, hasContacts } from '../api/talk.js';
import { wavBase64 } from '../public/audio.js';

const BOT = '123:test';
function initData(fields, token = BOT) {
  const p = new URLSearchParams(fields);
  const check = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  p.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
  return p.toString();
}

test('initData: пускает только свежую подпись нашего бота', () => {
  const user = JSON.stringify({ id: 42 });
  assert.equal(verifyInitData(initData({ user, auth_date: 1000 }), BOT, 2000), 42);
  assert.throws(() => verifyInitData(initData({ user, auth_date: 1000 }, '9:other'), BOT, 2000), /подпись/);
  assert.throws(() => verifyInitData(initData({ user, auth_date: 1000 }).replace('42', '43'), BOT, 2000), /подпись/);
  assert.throws(() => verifyInitData('', BOT), /подпись/);
  assert.throws(() => verifyInitData(initData({ user, auth_date: 1000 }), BOT, 90000), /устарели/);
  assert.throws(() => verifyInitData(initData({ user }), BOT), /устарели/);
  assert.throws(() => verifyInitData(initData({ auth_date: 1000 }), BOT, 2000), /нет user/);
});

test('история от клиента: только наши роли, начинается с ребёнка', () => {
  const raw = [{ role: 'system', content: 'x' }, { role: 'assistant', content: 'a' }, { role: 'user', content: 'b', extra: 1 }, null];
  assert.deepEqual(cleanHistory(raw), [{ role: 'user', content: 'b' }]);
  assert.deepEqual(cleanHistory('нет'), []);
});

test('контакты не попадают в тетрадь, а числа из урока попадают', () => {
  for (const s of ['Мой номер +7 (916) 123-45-67', 'Пиши на a@b.ru', 'Смотри www.x.ru']) assert.ok(hasContacts(s), s);
  for (const s of ['7 умножить на 8 будет 56', 'Гагарин полетел в космос 12 апреля 1961 года', 'Война шла в 1941-1945 годах']) assert.ok(!hasContacts(s), s);
});

test('наряд: награды закрыты, пока питомец не понял достаточно', () => {
  assert.equal(checkLook({ neck: 'medal' }, 2), null);
  assert.deepEqual(checkLook({ neck: 'medal', head: null }, 3), { neck: 'medal' });
  assert.deepEqual(checkLook({ stickers: ['star', 'heart'] }, 0), { stickers: ['star', 'heart'] });
  for (const bad of [{ stickers: ['star', 'star', 'star', 'star'] }, { stickers: 'star' }, { head: 'nope' }, { moods: 'calm' }, { constructor: 'x' }]) {
    assert.equal(checkLook(bad, 99), null);
  }
});

test('подсказка питомцу собирается для каждого возраста', () => {
  for (const age of ['5-7', '7-9', '9-11']) assert.doesNotMatch(prompt({ name: 'Пуф', age, facts: [] }), /undefined/);
  assert.match(prompt({ name: 'Пуф', age: '7-9', facts: [{ id: 7, text: 'Кит дышит воздухом' }] }), /7\. Кит дышит воздухом/);
});

test('ответ модели: лишний текст и неверные поля не ломают разговор', () => {
  assert.deepEqual(parseReply('```json\n{"text":" Ого! ","mood":"злой","learned":null,"forget":[3,"x"]}\n```'),
    { text: 'Ого!', mood: 'calm', learned: '', forget: [3] });
  assert.throws(() => parseReply('{"text":""}'));
  assert.throws(() => parseReply('не JSON'));
});

test('WAV: заголовок и длина', () => {
  const wav = Buffer.from(wavBase64(new Float32Array(160)), 'base64');
  assert.equal(wav.length, 44 + 320);
  assert.equal(wav.toString('latin1', 0, 4) + wav.toString('latin1', 8, 12), 'RIFFWAVE');
  assert.equal(wav.readUInt32LE(24), 16000);
});

test('неверно вставленный ключ не попадает в текст ошибки', async () => {
  process.env.CLOUDFLARE_AI_TOKEN = 'curl "https://x" -H "Bearer secret123"';
  await assert.rejects(hear(Buffer.alloc(1)), (e) => /CLOUDFLARE_AI_TOKEN/.test(e.message) && !e.message.includes('secret123'));
});
