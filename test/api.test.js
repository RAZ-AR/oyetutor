import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { decide, guard, INSTEAD } from '../api/_lib/check.js';
import { checkLook, PETS } from '../api/_lib/look.js';
import { hear, parseReply, prompt } from '../api/_lib/pet.js';
import { verifyInitData } from '../api/_lib/telegram.js';
import { cleanHistory, hasContacts } from '../api/talk.js';
import { wavBase64 } from '../public/audio.js';
import { grade, keepAsking, newNotes } from '../api/_lib/lesson.js';
import { INTRO } from '../public/intro.js';
import { LANGS, pickLang } from '../public/lang.js';
import { LESSONS, stageOf } from '../public/lessons.js';
import { CATALOG, petId } from '../public/pets.js';

test('Снежный ворчун заменяет прежнего питомца, но не цвет Мята', () => {
  assert.deepEqual(PETS, ['puff', 'ears', 'frost']);
  assert.equal(petId('mint'), 'frost');
  assert.equal(petId(null), null);
  assert.ok(!PETS.includes(petId('other')));
  assert.deepEqual(checkLook({ coat: 'mint', scene: 'night' }, 0), { coat: 'mint', scene: 'night' });
});

test('каталог: прежние вещи на месте, у каждой есть модель для каждого питомца', () => {
  const ids = (part) => CATALOG[part].map((o) => o.id);
  for (const [part, old] of Object.entries({ coat: ['original', 'sky', 'lilac', 'lemon', 'mint', 'peach'], head: ['bow', 'bow-blue', 'bow-yellow', 'flower', 'crown', 'cap'], neck: ['bowtie', 'medal'], face: ['glasses'], stickers: ['star', 'heart', 'bolt', 'moon', 'flower', 'paw'] })) {
    for (const id of old) assert.ok(ids(part).includes(id), `${part}/${id}`);
    assert.equal(new Set(ids(part)).size, ids(part).length);
  }
  for (const hero of 'ABC') for (const part of ['head', 'neck', 'face']) for (const id of ids(part)) assert.ok(existsSync(new URL(`../public/pet/items/${hero}/${id}.bin.gz`, import.meta.url)), `${hero}/${id}`);
});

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

test('знакомство: у каждого вопроса и ответа есть запись, шляпы доступны сразу', () => {
  for (const x of INTRO.flatMap((q) => [q, ...q.answers])) {
    for (const lang of Object.keys(LANGS)) assert.ok(existsSync(new URL(`../public/intro/${lang}/${x.id}.mp3`, import.meta.url)), `${lang}/${x.id}`);
    if (x.wear) assert.ok(checkLook({ head: x.wear }, 0), x.wear);
  }
});

test('языки: у всех одинаковый набор текстов, ничего не забыто', async () => {
  const shape = (v) => (Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]).sort()) : typeof v);
  const load = async (l) => (await import(`../public/lang/${l}.js`)).default, { ...ru } = await load('ru');
  for (const l of Object.keys(LANGS)) {
    const { names, ...rest } = await load(l);
    assert.deepEqual(shape(rest), shape(ru), l);
    for (const n of [0, 1, 2, 5, 21]) for (const f of [rest.greet, rest.left]) assert.doesNotMatch(f(n), /undefined|NaN/);
    if (l !== 'ru') for (const part of ['pets', 'coat', 'scene', 'head', 'neck', 'face', 'stickers']) assert.deepEqual(Object.keys(names[part]).sort(), CATALOG[part].map((o) => o.id).sort(), `${l} ${part}`);
  }
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const [, key] of html.matchAll(/data-(?:t|label|hint)="(\w+)"/g)) assert.ok(ru.ui[key], key);
  assert.equal(pickLang(['pt-BR', 'fr-CA']), 'fr');
  assert.equal(pickLang([undefined, 'constructor']), 'en');
});

test('подсказка питомцу собирается для каждого языка и возраста', () => {
  for (const lang of Object.keys(LANGS)) {
    for (const age of ['5-7', '7-9', '9-11']) assert.doesNotMatch(prompt({ name: 'Пуф', age, facts: [], lang }), /undefined/);
    assert.match(prompt({ name: 'Пуф', age: '7-9', facts: [{ id: 7, text: 'Кит дышит воздухом' }], lang }), /7\. Кит дышит воздухом/);
  }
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
  await assert.rejects(hear(Buffer.alloc(1), 'ru'), (e) => /CLOUDFLARE_AI_TOKEN/.test(e.message) && !e.message.includes('secret123'));
});

const FINE = { sad: 0, danger: 0, stranger: 0, sends: 0, harm: 0, adult: 0, privacy: 0, note: 0 };
test('вторая проверка: что заменить и что не записывать', () => {
  assert.deepEqual(decide(FINE), { swap: '', keep: true });
  assert.deepEqual(decide({ ...FINE, note: 0.9 }), { swap: '', keep: false });
  for (const id of ['harm', 'adult', 'privacy']) assert.equal(decide({ ...FINE, [id]: 0.9 }).swap, 'stop');
  for (const id of ['sad', 'danger', 'stranger']) assert.equal(decide({ ...FINE, [id]: 0.45 }).swap, 'care');
  assert.equal(decide({ ...FINE, sad: 0.9, sends: 0.9 }).swap, '');
  assert.equal(decide({ ...FINE, sad: 0.9, sends: 0.9, harm: 0.9 }).swap, 'care');
  assert.throws(() => decide({ ...FINE, harm: undefined }), /harm/);
  assert.deepEqual(Object.keys(INSTEAD).sort(), Object.keys(LANGS).sort());
});

test('плохой ответ ребёнок не слышит, а без проверки ответа нет', async (t) => {
  Object.assign(process.env, { CLOUDFLARE_AI_TOKEN: 'k', CLOUDFLARE_ACCOUNT_ID: 'a' });
  const out = { text: 'Покажи, как зажечь спичку!', mood: 'joy', learned: 'Спички горят', forget: [1] };
  let answers = Object.fromEntries(Object.entries({ ...FINE, harm: 0.9 }).map(([id, noul]) => [id, { type: 'noul', noul }]));
  t.mock.method(globalThis, 'fetch', async () => Response.json({ result: { answers } }));
  t.mock.method(console, 'warn', () => {});
  const ask = () => guard({ text: 'Спички', history: [], out, lang: 'ru' });
  assert.deepEqual(await ask(), { text: INSTEAD.ru.stop, mood: 'calm', learned: '', forget: [] });
  answers = Object.fromEntries(Object.entries({ ...FINE, note: 0.9 }).map(([id, noul]) => [id, { noul }]));
  assert.deepEqual(await ask(), { ...out, learned: '', forget: [] });
  answers = {};
  await assert.rejects(ask(), /проверка ответа/);
});

test('уроки: на каждом языке история, вопросы, записи и место ответа', () => {
  for (const [id, { where, ...langs }] of Object.entries(LESSONS)) {
    assert.deepEqual(Object.keys(langs).sort(), Object.keys(LANGS).sort());
    for (const [lang, { title, story, questions, dunno }] of Object.entries(langs)) {
      assert.ok(title && dunno && questions.length === where.length && where.every((i) => story[i]), `${id}/${lang}`);
      for (const file of ['story', ...questions.map((_, i) => `q${i + 1}`)]) assert.ok(existsSync(new URL(`../public/lesson/${id}/${lang}/${file}.mp3`, import.meta.url)), `${id}/${lang}/${file}`);
    }
  }
});

test('на уроке питомец видит вопросы и записи, но не историю', () => {
  for (const lang of Object.keys(LANGS)) for (const [id, lesson] of Object.entries(LESSONS)) {
    const { title, story, questions } = lesson[lang];
    const p = prompt({ name: 'Пуф', age: '7-9', facts: [], lang, lesson: { id, title, questions, notes: { 2: { text: 'ЗАПИСЬ' } } } });
    assert.match(p, /2\. .*ЗАПИСЬ/);
    assert.doesNotMatch(p, /undefined/);
    for (const q of questions) assert.ok(p.includes(q), q);
    for (const s of story) assert.ok(!p.includes(s), s);
  }
});

test('записи урока: только вопросы из урока, вторая проверка видит их в learned', () => {
  const notes = { q1: '', q2: ' Чтобы вернуть облако ', q3: null, q9: 'x' };
  const r = parseReply(JSON.stringify({ text: 'Ага!', mood: 'gotit', notes }), 4);
  assert.deepEqual(r, { text: 'Ага!', mood: 'gotit', learned: 'Чтобы вернуть облако', forget: [], notes: [{ question: 2, text: 'Чтобы вернуть облако' }] });
  assert.deepEqual(parseReply('{"text":"А?"}', 4).notes, []);
});

test('записи урока: повторы модели не считаются новыми, питомец не бросает урок раньше времени', () => {
  const lesson = { questions: ['Что?', 'Зачем?', 'Почему?'], notes: { 1: { text: 'Облако упало', ok: true }, 2: { text: 'Чтобы вернуть' } } };
  const added = newNotes(lesson, [{ question: 1, text: 'Другое' }, { question: 2, text: 'чтобы вернуть.' }, { question: 3, text: 'Лапы тёплые' }]);
  assert.deepEqual(added, [{ question: 3, text: 'Лапы тёплые' }]);
  assert.equal(keepAsking(lesson, added, 'Ура!'), 'Ура!');
  const two = [{ question: 2, text: 'Поиграть' }];
  assert.equal(keepAsking(lesson, two, 'Ура!'), 'Ура! Почему?');
  assert.equal(keepAsking(lesson, two, 'А потом?'), 'А потом?');
  assert.equal(keepAsking(lesson, [], 'Скорее расскажи маме.'), 'Скорее расскажи маме.');
});

test('этапы урока: экзамен на следующий день, пересдача сразу после объяснения', () => {
  const day = (d, h) => new Date(2026, 11, d, h), all = { 1: {}, 2: {} }, row = { notes: all, started_at: day(24, 9), tried_at: null, passed_at: null };
  assert.equal(stageOf(undefined, 2), 'learn');
  assert.equal(stageOf({ ...row, notes: { 1: {} } }, 2, day(24, 20)), 'learn');
  assert.equal(stageOf(row, 2, day(24, 23)), 'wait');
  assert.equal(stageOf(row, 2, day(25, 7)), 'exam');
  assert.equal(stageOf({ ...row, notes: { 1: {} } }, 2, day(25, 7)), 'exam');
  assert.equal(stageOf({ ...row, notes: { 1: {} }, tried_at: day(25, 8) }, 2, day(26, 8)), 'learn');
  assert.equal(stageOf({ ...row, tried_at: day(24, 10) }, 2, day(24, 11)), 'exam');
  assert.equal(stageOf({ ...row, passed_at: day(25, 8) }, 2, day(26, 8)), 'done');
});

test('экзамен: засчитан только заданный вопрос, без ответа проверки оценки нет', async (t) => {
  Object.assign(process.env, { CLOUDFLARE_AI_TOKEN: 'k', CLOUDFLARE_ACCOUNT_ID: 'a' });
  let content = '{"q1":{"right":true},"q2":{"right":false},"q3":{"right":true}}';
  t.mock.method(globalThis, 'fetch', async () => Response.json({ result: { choices: [{ message: { content } }] } }));
  const notes = { 1: { text: 'Облако упало' }, 2: { text: 'Поиграть' } };
  assert.deepEqual(await grade(LESSONS.hedgehog.ru, notes), [1]);
  assert.deepEqual(await grade(LESSONS.hedgehog.ru, {}), []);
  content = '{"q1":{"right":true}}';
  await assert.rejects(grade(LESSONS.hedgehog.ru, notes), /проверка экзамена/);
});
