import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { decide, guard, INSTEAD } from '../api/_lib/check.js';
import { checkLook, PETS } from '../api/_lib/look.js';
import { hear, parseReply, prompt } from '../api/_lib/pet.js';
import { verifyInitData } from '../api/_lib/telegram.js';
import { done, hasContacts, sign } from '../api/_lib/server.js';
import { cleanHistory, POST as talk } from '../api/talk.js';
import { wavBase64 } from '../public/audio.js';
import { exam, grade, keepAsking, newNotes } from '../api/_lib/lesson.js';
import { allowed, check, mark } from '../api/_lib/recall.js';
import { NOTES } from '../api/_lib/telegram.js';
import { due, pick } from '../api/remind.js';
import { PATCH, planOf, zone } from '../api/me.js';
import { POST as webhook } from '../api/telegram-webhook.js';
import { LANGS, langOf, pickLang } from '../public/lang.js';
import { asking, asksOf, CHECK_SAY, gapOf, LESSONS, openCheck, partOf, pickLesson, replying, stageOf } from '../public/lessons.js';
import { GIFTS, inWeek, lockOf, offerOf, TROPHIES, weeksOf } from '../public/rewards.js';
import { CATALOG, onFur, petId, shownAs, toggleOnFur } from '../public/pets.js';

test('Прежние питомцы стали монстрами, цвет Мята остался цветом', () => {
  assert.deepEqual(PETS, ['snezhok', 'mila', 'ugolek', 'zefir', 'gromych', 'zhuzha', 'pik']);
  assert.deepEqual(['mint', 'frost', 'puff', 'ears', 'pik', 'mila'].map(petId), ['gromych', 'gromych', 'zhuzha', 'pik', 'pik', 'mila']);
  assert.equal(petId(null), null);
  assert.ok(!PETS.includes(petId('other')));
  assert.deepEqual(checkLook({ coat: 'mint', scene: 'studio' }, { gifts: [], lessons: {} }), { coat: 'mint', scene: 'studio' });
});

test('каталог: прежние вещи на месте, у каждой есть модель для каждого питомца', () => {
  const ids = (part) => CATALOG[part].map((o) => o.id);
  for (const [part, old] of Object.entries({ coat: ['original', 'sky', 'lilac', 'lemon', 'mint', 'peach'], head: ['bow', 'bow-blue', 'bow-yellow', 'flower', 'crown', 'cap'], neck: ['bowtie', 'medal'], face: ['glasses'], stickers: ['star', 'heart', 'bolt', 'moon', 'flower', 'paw'] })) {
    for (const id of old) assert.ok(ids(part).includes(id), `${part}/${id}`);
    assert.equal(new Set(ids(part)).size, ids(part).length);
  }
  for (const id of [...ids('head'), ...ids('neck'), ...ids('face')]) assert.ok(existsSync(new URL(`../public/pet/items/zefir/${id}.bin.gz`, import.meta.url)), `zefir/${id}`);
  for (const hero of ['snezhok', 'mila', 'D', 'E', 'F']) for (const id of [...ids('head'), ...ids('neck'), ...ids('face'), 'sticker0', 'sticker1', 'sticker2']) assert.ok(existsSync(new URL(`../public/pet/items/${hero}/${id}.bin.gz`, import.meta.url)), `${hero}/${id}`); // Уголёк носит вещи Милы, тело одно
  for (const f of ['snezhok.bin.gz', 'mila.bin.gz', 'props.bin.gz', 'D.bin.gz', 'E.bin.gz', 'F.bin.gz', 'zefir/body.glb.gz', 'zefir/hair.gz', 'zefir/body.json', ...PETS.flatMap((id) => [id + '.jpg', `tiles/${id}.webp`])]) assert.ok(existsSync(new URL('../public/pet/' + f, import.meta.url)), f);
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

const passedRow = { checks: {}, notes: {}, passed_at: '2026-12-02' }, NONE = { gifts: [], lessons: {} };
const recalled = (id) => { const L = LESSONS[id]; return { ...passedRow, checks: { d14: Object.fromEntries(asksOf(passedRow, L, 'd14').map((q) => [q + 1, { ok: true }])) } }; };

test('наряд: подарки и награды закрыты, пока не заработаны', () => {
  assert.equal(checkLook({ neck: 'medal' }, NONE), null);
  assert.equal(checkLook({ head: 'wizard' }, NONE), null);
  assert.equal(checkLook({ scene: 'night' }, NONE), null);
  assert.deepEqual(checkLook({ coat: 'night', head: 'flower' }, NONE), { coat: 'night', head: 'flower' });
  assert.deepEqual(checkLook({ head: 'wizard' }, { ...NONE, gifts: ['head/wizard'] }), { head: 'wizard' });
  assert.deepEqual(checkLook({ neck: 'medal', head: null }, { ...NONE, lessons: { day: passedRow } }), { neck: 'medal' });
  assert.equal(checkLook({ head: 'crown' }, { ...NONE, lessons: { day: passedRow } }), null);
  assert.deepEqual(checkLook({ head: 'crown' }, { ...NONE, lessons: { day: recalled('day') } }), { head: 'crown' });
  assert.equal(checkLook({ head: 'cap' }, { ...NONE, lessons: { day: recalled('day'), hedgehog: recalled('hedgehog') } }), null);
  assert.deepEqual(checkLook({ stickers: ['star', 'heart'] }, NONE), { stickers: ['star', 'heart'] });
  for (const bad of [{ stickers: Array(11).fill('star') }, { stickers: 'star' }, { head: 'nope' }, { moods: 'calm' }, { constructor: 'x' }]) assert.equal(checkLook(bad, NONE), null);
});

test('наклейки: место, размер и поворот сохраняются, неверные не проходят, на монстре ничего не теряется', () => {
  const at = { id: 'cat', p: [.12345, .5, .9], s: .42, r: -.2 };
  assert.deepEqual(checkLook({ stickers: [at, 'star', { id: 'moon' }] }, NONE), { stickers: [{ ...at, p: [.123, .5, .9] }, 'star', { id: 'moon' }] });
  for (const bad of [{ ...at, id: 'nope' }, { ...at, p: [0, 1] }, { ...at, p: [0, 1, 9] }, { ...at, p: [0, 1, '1'] }, { ...at, s: 5 }, { ...at, s: undefined }, { ...at, r: NaN }, null, 7]) assert.equal(checkLook({ stickers: [bad] }, NONE), null, JSON.stringify(bad));
  assert.ok(!('x' in checkLook({ stickers: [{ ...at, x: 1 }] }, NONE).stickers[0]));
  const list = [at, { ...at, r: 1 }, { ...at, id: 'eye' }, 'star', 'heart'];
  assert.deepEqual(onFur(list), ['cat', 'eye', 'star']);
  assert.deepEqual(toggleOnFur(list, 'moon'), ['moon', ...list]);
  assert.deepEqual(toggleOnFur(list, 'cat'), list.slice(2));
});

test('вокруг малыша: у каждой вещи на шею есть своя летающая', () => {
  assert.deepEqual(CATALOG.around.map((o) => o.id).sort(), CATALOG.neck.map((o) => o.id).sort());
  assert.deepEqual([shownAs('neck', 'mila'), shownAs('neck', 'gromych'), shownAs('head', 'mila')], ['around', 'neck', 'head']);
});

test('наряд: надетое остаётся и снимается, даже если вещь закрыта', () => {
  assert.deepEqual(checkLook({ head: 'crown', coat: 'mint' }, NONE, { head: 'crown' }), { head: 'crown', coat: 'mint' });
  assert.deepEqual(checkLook({ head: null, coat: 'mint' }, NONE, { head: 'crown' }), { coat: 'mint' });
  assert.equal(checkLook({ head: 'cap' }, NONE, { head: 'crown' }), null);
});

test('недели: с понедельника, нужно два занятия, пропуск ничего не отнимает', () => {
  assert.equal(weeksOf(['2026-12-21', '2026-12-27']), 1); // понедельник и воскресенье
  assert.equal(weeksOf(['2026-12-27', '2026-12-28']), 0); // соседние дни разных недель
  assert.equal(weeksOf(['2026-12-01', '2026-12-04', '2026-12-29', '2027-01-01', '2027-01-02']), 2); // через Новый год и после пропуска
  assert.equal(inWeek(['2026-12-27', '2026-12-28', '2026-12-30'], '2027-01-03'), 2);
});

test('подарок: один за неделю, невыбранный приходит снова, у всех вещей есть место в каталоге и в базе', () => {
  const days = ['2026-12-21', '2026-12-22'], more = [...days, '2026-12-28', '2026-12-30'];
  assert.deepEqual(offerOf({ days: ['2026-12-21'], gifts: [] }), []);
  assert.deepEqual(offerOf({ days, gifts: [] }), GIFTS.slice(0, 2));
  assert.deepEqual(offerOf({ days, gifts: [GIFTS[1]] }), []);
  assert.deepEqual(offerOf({ days: more, gifts: [GIFTS[1]] }), [GIFTS[0], GIFTS[2]]);
  const all = [...GIFTS, ...Object.keys(TROPHIES)];
  for (const key of all) { const [part, id] = key.split('/'); assert.ok(CATALOG[part].some((o) => o.id === id), key); }
  assert.deepEqual(JSON.parse(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8').match(/gifts jsonb not null default '(\[.+\])'/)[1]).sort(), all.sort());
  for (const [part, open] of Object.entries({ head: 5, neck: 4, face: 3, scene: 3 })) assert.equal(CATALOG[part].filter((o) => !lockOf(part, o.id, NONE)).length, open, part);
  assert.deepEqual([planOf([7, 1, 9, 'x']), planOf([]), planOf(undefined)], [[1, 7], [2, 5], [2, 5]]);
});

test('языки: у всех одинаковый набор текстов, ничего не забыто', async () => {
  const shape = (v) => (Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]).sort()) : typeof v);
  const load = async (l) => (await import(`../public/lang/${l}.js`)).default, { ...ru } = await load('ru');
  for (const l of Object.keys(LANGS)) {
    const { names, ...rest } = await load(l);
    assert.deepEqual(shape(rest), shape(ru), l);
    for (const n of [0, 1, 2, 5, 21]) for (const f of [rest.greet, (k) => rest.week.label(k, 2)]) assert.doesNotMatch(f(n), /undefined|NaN/);
    assert.deepEqual(Object.keys(rest.locks).sort(), ['cap', 'crown', 'gift', 'medal']);
    if (l !== 'ru') for (const part of ['pets', 'coat', 'scene', 'head', 'neck', 'around', 'face', 'stickers']) assert.deepEqual(Object.keys(names[part]).sort(), CATALOG[part].map((o) => o.id).sort(), `${l} ${part}`);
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

test('язык речи: понятный меняет разговор, незнакомый и неясный слушаем на прежнем', async (t) => {
  Object.assign(process.env, { CLOUDFLARE_AI_TOKEN: 'k', CLOUDFLARE_ACCOUNT_ID: 'a' });
  let info, asked, said = 'сам говорю';
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const { language } = JSON.parse(body);
    asked.push(language);
    return Response.json({ result: { text: ` ${language ?? said} `, transcription_info: info } });
  });
  const go = async (language, language_probability) => { asked = []; info = { language, language_probability }; return [await hear(Buffer.alloc(1), 'ru'), asked.length]; };
  assert.deepEqual(await go('es', 0.9), [{ text: 'сам говорю', lang: 'es' }, 1]);
  assert.deepEqual(await go('ru', 0.3), [{ text: 'сам говорю', lang: 'ru' }, 1]);
  assert.deepEqual(await go('es', 0.3), [{ text: 'ru', lang: 'ru' }, 2]);
  assert.deepEqual(await go('uk', 0.9), [{ text: 'ru', lang: 'ru' }, 2]);
  for (const [word, language, n] of [['C.', 'es', 2], ['3', 'en', 2], ['Hola', 'es', 1]]) {
    said = word;
    assert.equal((await go(language, 0.9))[1], n, word);
  }
  assert.deepEqual(await go(undefined, undefined), [{ text: 'ru', lang: 'ru' }, 2]);
});

test('язык текста: каждая фраза уроков узнаётся, неясное не меняет язык', () => {
  for (const L of Object.values(LESSONS)) for (const lang of Object.keys(LANGS)) {
    const { questions, answers, mixed, story } = L[lang];
    for (const s of [...questions, ...answers, ...mixed, ...story]) assert.equal(langOf(s, lang === 'ru' ? 'en' : 'ru'), lang, s);
  }
  for (const [s, lang] of [['It\'s hot', 'en'], ['No sé', 'es'], ['Je sais pas', 'fr'], ['Ich weiß nicht', 'de'], ['да', 'ru']]) assert.equal(langOf(s, 'x'), lang, s);
  for (const s of ['ok', '', '7 * 8 = 56', 'no', '🙂']) assert.equal(langOf(s, 'fr'), 'fr', s);
});

const FINE = { sad: 0, danger: 0, stranger: 0, sends: 0, harm: 0, adult: 0, privacy: 0, note: 0 };
test('вторая проверка: что заменить и что не записывать', () => {
  assert.deepEqual(decide(FINE), { swap: '', keep: true });
  assert.deepEqual(decide({ ...FINE, note: 0.9 }), { swap: '', keep: false });
  for (const id of ['harm', 'adult', 'privacy']) assert.equal(decide({ ...FINE, [id]: 0.9 }).swap, 'stop');
  for (const id of ['sad', 'danger', 'stranger']) assert.equal(decide({ ...FINE, [id]: 0.45 }).swap, 'care');
  assert.equal(decide({ ...FINE, sad: 0.9, sends: 0.9 }).swap, '');
  assert.equal(decide({ ...FINE, sad: 0.9, sends: 0.9, harm: 0.9 }).swap, 'care');
  assert.equal(decide({ ...FINE, sends: 0.9, adult: 0.6 }).swap, 'care'); // «А больно умирать?»: не спрашивать после этого, что было интересного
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
  for (const [id, { where, talkAt, before, checks, ...langs }] of Object.entries(LESSONS)) {
    assert.ok(where[before ?? 0] !== undefined);
    for (const stage of ['mix', 'd3', 'd14']) assert.ok(checks[stage].length && checks[stage].every((q) => where[q] !== undefined), `${id}/${stage}`);
    assert.deepEqual(Object.keys(langs).sort(), Object.keys(LANGS).sort());
    for (const [lang, { title, story, questions, dunno, mixed, talk, answers, guess }] of Object.entries(langs)) {
      assert.ok(title && dunno && talk && questions.length === where.length && mixed.length === where.length && answers.length === where.length + 1 && [...where, talkAt].every((i) => story[i]), `${id}/${lang}`);
      assert.equal(!!guess, before !== undefined, `${id}/${lang}`);
      for (const file of [...story.map((_, i) => `p${i + 1}`), ...questions.map((_, i) => `q${i + 1}`)]) assert.ok(existsSync(new URL(`../public/lesson/${id}/${lang}/${file}.mp3`, import.meta.url)), `${id}/${lang}/${file}`);
    }
  }
});

test('на уроке питомец видит вопросы и записи, но не историю', () => {
  for (const lang of Object.keys(LANGS)) for (const [id, lesson] of Object.entries(LESSONS)) {
    const { title, story, questions } = lesson[lang];
    const p = prompt({ name: 'Пуф', age: '7-9', facts: [], lang, lesson: { id, title, questions, notes: { 2: { text: 'ЗАПИСЬ' } }, reached: questions.map(() => true) } });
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
  const lesson = { questions: ['Что?', 'Зачем?', 'Почему?'], notes: { 1: { text: 'Облако упало', ok: true }, 2: { text: 'Чтобы вернуть' } }, reached: [true, true, true] };
  const added = newNotes(lesson, [{ question: 1, text: 'Другое' }, { question: 2, text: 'чтобы вернуть.' }, { question: 3, text: 'Лапы тёплые' }]);
  assert.deepEqual(added, [{ question: 3, text: 'Лапы тёплые' }]);
  assert.equal(keepAsking(lesson, added, 'Ура!'), 'Ура!');
  const two = [{ question: 2, text: 'Поиграть' }];
  assert.equal(keepAsking(lesson, two, 'Ура!'), 'Ура! Почему?');
  assert.equal(keepAsking({ ...lesson, reached: [true, true, false] }, two, 'Ура!'), 'Ура!');
  assert.equal(keepAsking(lesson, two, 'А потом?'), 'А потом?');
  assert.equal(keepAsking({ ...lesson, reached: [true, true, false] }, two, 'Ого, облако! А какое оно?', 'ru'), `Ого, облако! ${CHECK_SAY.ru.further}`);
  assert.equal(keepAsking(lesson, added, 'И что?', 'ru'), CHECK_SAY.ru.ready);
  assert.equal(keepAsking(lesson, [], 'Скорее расскажи маме.'), 'Скорее расскажи маме.');
});

test('история по частям: каждый вопрос идёт сразу после своего абзаца, и ни один абзац не потерян', () => {
  const total = 4, parts = (L) => {
    const row = { notes: {} }, out = [];
    for (let q; (q = gapOf(row, L)) >= 0; row.notes[q + 1] = {}) out.push([q, partOf(L, total, L.where[q])]);
    return out;
  };
  assert.deepEqual(parts(LESSONS.day), [[1, [0, 2]], [2, [0, 2]], [0, [2, 3]], [3, [3, 4]]]);
  assert.deepEqual(parts(LESSONS.hedgehog), [[0, [0, 1]], [1, [1, 2]], [3, [2, 3]], [2, [3, 4]]]);
  assert.deepEqual(partOf({ where: [1] }, 4, 1), [0, 4]);
});

test('на части истории питомец знает только о вопросах, до которых ребёнок дочитал', () => {
  const { title, questions } = LESSONS.day.ru, reached = [false, true, true, false];
  for (const lang of ['ru', 'en']) {
    const p = prompt({ name: 'Пуф', age: '7-9', facts: [], lang, lesson: { id: 'day', title, questions, notes: {}, reached } });
    assert.deepEqual(questions.map((q) => p.includes(q)), reached);
    assert.match(p, /\n2\. /);
  }
});

test('этапы урока: экзамен на следующий день, пересдача сразу после объяснения', () => {
  const L = { where: [0, 0], checks: { mix: [0], d3: [0], d14: [1] } }, day = (d, h) => new Date(2026, 11, d, h), all = { 1: {}, 2: {} }, row = { notes: all, started_at: day(24, 9), tried_at: null, passed_at: null };
  assert.equal(stageOf(undefined, L), 'learn');
  assert.equal(stageOf({ ...row, notes: { 1: {} } }, L, day(24, 20)), 'learn');
  assert.equal(stageOf(row, L, day(24, 23)), 'wait');
  assert.equal(stageOf(row, L, day(25, 7)), 'exam');
  assert.equal(stageOf({ ...row, notes: { 1: {} } }, L, day(25, 7)), 'learn'); // до конца истории ещё не дошли
  assert.equal(stageOf({ ...row, notes: { 1: {} }, tried_at: day(25, 8) }, L, day(26, 8)), 'learn');
  assert.equal(stageOf({ ...row, tried_at: day(24, 10) }, L, day(24, 11)), 'exam');
  assert.equal(stageOf({ ...row, passed_at: day(25, 8) }, L, day(26, 8)), 'done');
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

test('память: проверки через 3 и 14 дней после экзамена, каждая один раз', () => {
  const L = LESSONS.day, at = (d) => new Date(2026, 11, d, 9), row = { notes: {}, checks: {}, passed_at: new Date(2026, 11, 1, 20) };
  const answered = (stage) => Object.fromEntries(asksOf(row, L, stage).map((q) => [q + 1, { ok: true }]));
  assert.equal(stageOf(row, L, at(3)), 'done');
  assert.equal(stageOf(row, L, at(4)), 'd3'); // по дням, а не по часам
  assert.equal(stageOf({ ...row, checks: { d3: answered('d3') } }, L, at(5)), 'done');
  assert.equal(stageOf(row, L, at(15)), 'd14');
  assert.equal(stageOf({ ...row, checks: { d14: answered('d14') } }, L, at(20)), 'done');
  assert.equal(openCheck({ checks: { d3: { [L.checks.d3[0] + 1]: {} } } }, L, 'd3'), L.checks.d3[1]);
});

test('пропущенный вопрос возвращается в следующей проверке, на 14-й день есть новая ситуация', () => {
  const L = LESSONS.day, no = { ok: false }, yes = { ok: true };
  assert.deepEqual(asksOf(undefined, L, 'mix'), [1]);
  assert.deepEqual(asksOf({ checks: { mix: { 2: yes } } }, L, 'd3'), [0, 3]);
  assert.deepEqual(asksOf({ checks: { mix: { 2: no } } }, L, 'd3'), [1, 0, 3]);
  assert.deepEqual(asksOf({ checks: { mix: { 2: no }, d3: { 2: yes, 1: yes, 4: no } } }, L, 'd14'), [3, 2, 1, 4]);
  assert.deepEqual(asksOf({ checks: { mix: { 2: no }, d14: { 2: yes } } }, L, 'd14'), [1, 2, 4]); // за время проверки список не меняется
  assert.ok(asking('ru', L.ru, 4).endsWith(L.ru.talk));
  assert.ok(asking('ru', L.ru, 0).startsWith(L.ru.mixed[0]));
  assert.ok(replying('ru', L.ru, 0, 'moveon').endsWith(L.ru.answers[0]));
  assert.equal(replying('ru', L.ru, 4, 'right'), CHECK_SAY.ru.solved);
});

test('ответ записывается, только когда ребёнок его подтвердил', async (t) => {
  Object.assign(process.env, { CLOUDFLARE_AI_TOKEN: 'k', CLOUDFLARE_ACCOUNT_ID: 'a', SESSION_SECRET: 'x'.repeat(32), DATABASE_URL: 'postgresql://u:p@db.example.com/x' });
  let lessons = [], saved = [], prompts = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const b = JSON.parse(body);
    if (!b.query) {
      if (b.questions) return Response.json({ result: { answers: Object.fromEntries(Object.keys(b.questions).map((id) => [id, { noul: 0 }])) } });
      prompts.push(b.messages.at(-1).content);
      return Response.json({ result: { choices: [{ message: { content: '{"q5":{"right":true}}' } }] } });
    }
    if (b.query.startsWith('insert')) saved.push(JSON.parse(b.params[3]));
    const row = lessons.length && b.query.startsWith('select lesson') ? [lessons] : [];
    return Response.json({ command: 'SELECT', rowCount: row.length, rowAsArray: true, rows: row, fields: [['lesson', 25], ['notes', 3802], ['checks', 3802], ['started_at', 25], ['tried_at', 25], ['passed_at', 25]].map(([name, dataTypeID]) => ({ name, dataTypeID })) });
  });
  const user = { id: 'u1' }, c = { lesson: 'day', stage: 'd14', question: 4 };
  lessons = ['day', '{}', '{"d14":{"5":{"ok":false,"text":""}}}', '2026-12-01', '2026-12-02', '2026-12-02'];
  const { held, text, heard } = await check(user, c, 'Они спят', 'ru');
  assert.deepEqual([text, heard, saved.length], [CHECK_SAY.ru.sure, 'Они спят', 0]);
  assert.ok(prompts[0].includes(LESSONS.day.ru.talk) && prompts[0].includes(LESSONS.day.ru.answers[4]));
  await assert.rejects(check({ id: 'u2' }, { ...c, held, sure: true }, '', 'ru'), /broken/);
  await assert.rejects(check(user, { ...c, question: 1, held, sure: true }, '', 'ru'), /broken/);
  await assert.rejects(check(user, { ...c, held: 'x', sure: true }, '', 'ru'), /broken/);
  assert.equal(saved.length, 0);
  assert.equal((await check(user, { ...c, held, sure: false }, '', 'ru')).text, CHECK_SAY.ru.solved);
  const { at, ...entry } = saved[0][5];
  assert.deepEqual(entry, { text: 'Они спят', ok: true, sure: false, hint: true });
});

/** База с одним уроком в памяти: понимает только запросы экзамена и проверки. */
function lessonDb(t, right, row) {
  Object.assign(process.env, { CLOUDFLARE_AI_TOKEN: 'k', CLOUDFLARE_ACCOUNT_ID: 'a', SESSION_SECRET: 'x'.repeat(32), DATABASE_URL: 'postgresql://u:p@db.example.com/x' });
  const db = { row: { lesson: 'day', notes: {}, checks: {}, started_at: '2026-12-01', tried_at: null, passed_at: null, ...row }, graded: 0 };
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const { query, params: p, questions, response_format: form } = JSON.parse(body);
    if (questions) return Response.json({ result: { answers: Object.fromEntries(Object.keys(questions).map((id) => [id, { noul: 0 }])) } });
    if (form) { db.graded++; return Response.json({ result: { choices: [{ message: { content: JSON.stringify(Object.fromEntries(form.json_schema.schema.required.map((q) => [q, { right: right(q) }]))) } }] } }); }
    if (query.startsWith('with done')) Object.assign(db.row, { notes: JSON.parse(p[0]), checks: { ...db.row.checks, ...JSON.parse(p[1]) }, tried_at: '2026-12-02', passed_at: String(p[2]) === 'true' ? '2026-12-02' : null });
    if (query.startsWith('insert into lessons')) { const s = p[2]; db.row.checks = { ...db.row.checks, [s]: { ...db.row.checks[s], ...JSON.parse(p[3]) } }; }
    const rows = query.startsWith('select lesson') ? [Object.values(db.row).map((v) => (v && typeof v === 'object' ? JSON.stringify(v) : v))] : [];
    return Response.json({ command: 'SELECT', rowCount: rows.length, rowAsArray: true, rows, fields: Object.keys(db.row).map((name) => ({ name, dataTypeID: ['notes', 'checks'].includes(name) ? 3802 : 25 })) });
  });
  return db;
}
const four = Object.fromEntries([1, 2, 3, 4].map((n) => [n, { text: 'ответ ' + n, lang: 'ru' }]));

for (const passed of [true, false]) test(`экзамен ${passed ? 'сдан' : 'не сдан'}, ответ потерялся: повтор даёт тот же итог и не проверяет заново`, async (t) => {
  const db = lessonDb(t, (q) => passed || q !== 'q4', { notes: four }), user = { id: 'u1' };
  const see = (r) => [r.passed, r.answers.map((a) => [a.text, a.ok])];
  const first = await exam(user, 'day', 'ru', 'a1');
  assert.deepEqual(see(first), [passed, [1, 2, 3, 4].map((n) => ['ответ ' + n, passed || n < 4])]);
  assert.deepEqual(see(await exam(user, 'day', 'ru', 'a1')), see(first));
  assert.equal(db.graded, 1);
  if (passed) await assert.rejects(exam(user, 'day', 'ru', 'a2'), /broken/);
  else assert.deepEqual(see(await exam(user, 'day', 'ru', 'a2'))[1][3], [LESSONS.day.ru.dunno, false]);
});

test('проверка, ответ потерялся: повтор не считается второй ошибкой, новая попытка считается', async (t) => {
  const db = lessonDb(t, () => false, { passed_at: '2026-12-02' }), user = { id: 'u1' }, c = { lesson: 'day', stage: 'd3', question: 0 };
  const { held } = await check(user, c, 'не то', 'ru'), wrong = CHECK_SAY.ru.wrong, mark1 = () => db.row.checks.d3[1];
  for (const again of [1, 2]) assert.deepEqual([(await check(user, { ...c, held, sure: true, try: 'a1' }, '', 'ru')).text, mark1().hint, again], [wrong, undefined, again]);
  for (const again of [1, 2]) { const r = await check(user, { ...c, skip: true, try: 'a2' }, '', 'ru'); assert.deepEqual([r.next, mark1().hint, again], [true, true, again]); assert.ok(r.text.startsWith(CHECK_SAY.ru.moveon)); }
});

test('до урока: ответ записывается сразу, без «точно знаешь?», а сказать заново можно', async (t) => {
  const db = lessonDb(t, () => false), user = { id: 'u1' }, c = { lesson: 'day', stage: 'before', question: LESSONS.day.before };
  const r = await check(user, c, 'не то', 'ru');
  assert.deepEqual([r.held, r.text, db.row.checks.before[3].text], [undefined, CHECK_SAY.ru.before, 'не то']);
  await check(user, { ...c, try: 'b' }, 'Она вертится', 'ru');
  assert.deepEqual([db.row.checks.before[3].text, db.row.checks.before[3].hint], ['Она вертится', undefined]);
  assert.equal((await check(user, { ...c, skip: true }, '', 'ru')).text, CHECK_SAY.ru.unknown);
});

test('разговор: ответ на языке ребёнка, а запись с контактами не стирает прежнюю', async (t) => {
  Object.assign(process.env, { CLOUDFLARE_AI_TOKEN: 'k', CLOUDFLARE_ACCOUNT_ID: 'a', SESSION_SECRET: 'x'.repeat(32), DATABASE_URL: 'postgresql://u:p@db.example.com/x' });
  const queries = [];
  let system, learned;
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const b = JSON.parse(body);
    if (b.questions) return Response.json({ result: { answers: Object.fromEntries(Object.keys(b.questions).map((id) => [id, { noul: 0 }])) } });
    if (b.messages) {
      system = b.messages[0].content;
      return Response.json({ result: { choices: [{ message: { content: JSON.stringify({ text: '¡Hala!', mood: 'joy', learned, forget: [1] }) } }] } });
    }
    queries.push(b.query);
    const row = b.query.startsWith('select *') ? { id: 'u1', consent_at: '2026-12-01', pet: 'pik', pet_name: 'Пик', age: '7-9' } : b.query.includes('as total') ? { total: 0 } : b.query.startsWith('select id') ? { id: 1, text: 'Листья синие' } : { id: 'u1' };
    return Response.json({ command: 'SELECT', rowCount: 1, rowAsArray: true, rows: [Object.values(row)], fields: Object.entries(row).map(([name, v]) => ({ name, dataTypeID: typeof v === 'number' ? 23 : 25 })) });
  });
  const token = await sign({ uid: 'u1' }, 'session', '1h');
  const say = async () => (await talk(new Request('https://x/', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ text: 'Las hojas son verdes', lang: 'ru' }) }))).json();
  learned = 'Escribe a a@b.es';
  const r = await say();
  assert.deepEqual([r.lang, r.text, r.learned], ['es', '¡Hala!', '']);
  assert.match(system, /always answer in Spanish/);
  assert.ok(!queries.some((q) => q.includes('delete from facts')));
  learned = 'Las hojas son verdes';
  await say();
  assert.ok(queries.some((q) => q.includes('delete from facts')));
});

test('какой урок предложить: экзамен важнее нового, новый не раньше экзамена', () => {
  const now = new Date(2026, 11, 24, 12), full = { 1: {}, 2: {}, 3: {}, 4: {} }, row = (x) => ({ notes: full, checks: {}, started_at: now, tried_at: null, passed_at: null, ...x });
  const [first, second] = Object.keys(LESSONS);
  assert.equal(pickLesson({}, now), first);
  assert.equal(pickLesson({ [first]: row() }, now), first);
  assert.equal(pickLesson({ [first]: row({ passed_at: now }) }, now), second);
  assert.equal(pickLesson({ [second]: row({ notes: { 1: {} } }) }, now), second);
  assert.equal(pickLesson({ [first]: row({ passed_at: new Date(2026, 11, 20) }), [second]: row({ started_at: new Date(2026, 11, 23) }) }, now), second);
  assert.equal(pickLesson({ [first]: row({ passed_at: new Date(2026, 11, 20) }) }, now), first);
});

test('ответ на проверку: сам, с подсказкой или никак, верное не портится', () => {
  const now = new Date(0), at = now.toISOString();
  assert.deepEqual(mark(undefined, true, 'Вертится', undefined, now), { entry: { text: 'Вертится', ok: true, at }, say: 'right', next: true });
  const no = mark(undefined, false, '', undefined, now);
  assert.deepEqual([no.say, no.next, no.entry.ok], ['wrong', false, false]);
  assert.deepEqual(mark(no.entry, true, 'Вертится', undefined, now).entry, { text: 'Вертится', ok: true, hint: true, at });
  assert.deepEqual([mark(no.entry, false, 'Стоит', undefined, now).say, mark(no.entry, false, 'Стоит', undefined, now).next], ['moveon', true]);
  assert.equal(mark({ text: 'Вертится', ok: true }, false, 'Стоит', undefined, now).entry.text, 'Вертится');
  assert.deepEqual(mark(undefined, true, 'Вертится', false, now).entry, { text: 'Вертится', ok: true, sure: false, at });
  assert.deepEqual([allowed(undefined, 'before'), allowed({ notes: { 1: {} } }, 'before'), allowed(undefined, 'mix'), allowed({ passed_at: null }, 'd14'), allowed({ passed_at: at }, 'd3')], [true, false, false, false, true]);
  assert.deepEqual(Object.keys(CHECK_SAY).sort(), Object.keys(LANGS).sort());
  for (const say of Object.values(CHECK_SAY)) assert.deepEqual(Object.keys(say).sort(), ['before', 'fresh', 'further', 'isIt', 'moveon', 'ready', 'right', 'solved', 'sure', 'unknown', 'wrong']);
});

test('напоминание: одно в день и об одном этапе один раз', () => {
  const now = new Date(2026, 11, 24, 15), old = (d) => new Date(2026, 11, d), row = { lesson: 'day', notes: { 1: {}, 2: {}, 3: {}, 4: {} }, checks: {}, started_at: old(23), tried_at: null, passed_at: null, reminded: null };
  assert.equal(due([row], now).stage, 'exam');
  assert.equal(due([{ ...row, reminded: 'exam' }], now), undefined);
  assert.equal(due([{ ...row, started_at: now }], now), undefined);
  assert.equal(due([{ ...row, passed_at: old(20), reminded: 'exam' }], now).stage, 'd3');
  assert.equal(due([{ ...row, passed_at: old(20), reminded: 'd3' }, { ...row, lesson: 'hedgehog', passed_at: old(5), reminded: 'd3' }], now).lesson, 'hedgehog');
  assert.equal(due([{ ...row, lesson: 'удалённый' }], now), undefined);
  assert.deepEqual(Object.keys(NOTES).sort(), Object.keys(LANGS).sort());
  for (const t of Object.values(NOTES)) for (const kind of ['exam', 'd3', 'passed', 'd14', 'due14']) assert.match(t[kind]('ТЕМА'), /ТЕМА/);
  for (const t of Object.values(NOTES)) {
    assert.match(t.stop, /\/stop$/);
    for (const kind of ['hi', 'how', 'news']) assert.notEqual(t[kind](20811), t[kind](20812));
  }
});

test('питомец пишет в дни занятий, в 17 часов по часам семьи, через две недели молчит, и сначала по делу', () => {
  // 1 декабря 2026 — вторник
  const day = (n, h = 14) => new Date(Date.UTC(2026, 11, n, h)), quiet = { tz: 'Europe/Moscow', plan: [2, 5], opened: day(1), consent_at: day(1), lesson: null };
  assert.deepEqual([...Array(31)].flatMap((_, i) => (pick([quiet], day(1 + i)) ? [[1 + i, pick([quiet], day(1 + i)).kind]] : [])), [[4, 'news'], [8, 'how'], [11, 'hi'], [15, 'hi']]);
  assert.equal(pick([{ ...quiet, plan: [7] }], day(6)).kind, 'how');
  assert.equal(pick([quiet], day(4, 13)), undefined);
  assert.equal(pick([{ ...quiet, tz: 'America/Los_Angeles' }], day(5, 1)).kind, 'news'); // там ещё пятница, 4-е
  const row = { ...quiet, lesson: 'day', notes: { 1: {}, 2: {}, 3: {}, 4: {} }, checks: {}, started_at: day(2), tried_at: null, passed_at: null, reminded: null };
  assert.deepEqual([pick([row], day(4)).kind, pick([row], day(4)).lesson], ['exam', 'day']);
  assert.equal(pick([row], day(3)), undefined); // четверг не выбран
  assert.equal(pick([{ ...row, reminded: 'exam' }], day(4)).kind, 'news');
  // Урок был сегодня утром по местному времени, хотя по UTC уже завтра: экзамен ещё закрыт.
  assert.equal(pick([{ ...row, tz: 'America/Los_Angeles', opened: day(4, 18), started_at: day(4, 18) }], day(5, 1)), undefined);
  assert.deepEqual([zone('Europe/Moscow'), zone('Луна'), zone(undefined)], ['Europe/Moscow', 'UTC', 'UTC']);
});

test('бот: /stop выключает сообщения, на остальное зовёт в приложение, служебное пропускает', async (t) => {
  Object.assign(process.env, { TELEGRAM_BOT_TOKEN: BOT, DATABASE_URL: 'postgresql://u:p@db.example.com/x' });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, o) => {
    calls.push(JSON.parse(o.body));
    return Response.json(String(url).includes('telegram') ? { ok: true } : { fields: [], rows: [], rowCount: 0, command: 'UPDATE' });
  });
  const send = (message) => webhook(new Request('https://x/', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': createHash('sha256').update('webhook:' + BOT).digest('hex') }, body: JSON.stringify({ message: { chat: { id: 7, type: 'private' }, from: { language_code: 'ru' }, ...message } }) }));
  await send({ text: '/stop' });
  assert.match(calls[0].query, /remind = false where telegram_id/);
  assert.deepEqual(calls[0].params, ['7']);
  assert.match(calls[1].text, /больше не пишу/);
  await send({ text: 'хорошо' });
  assert.match(calls[2].text, /в приложение/);
  await send({ write_access_allowed: {} });
  await send({ text: 'x', chat: { id: -1, type: 'group' } });
  assert.equal(calls.length, 3);
});

test('занятие: одно в день, за рассказ о своём нужны две мысли за этот день', async (t) => {
  process.env.DATABASE_URL = 'postgresql://u:p@db.example.com/x';
  let made = [], days = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const { query, params: p } = JSON.parse(body);
    let name = 'day', rows = [];
    if (query.startsWith('select created_at')) name = 'created_at', rows = made.map((d) => [d]);
    else if (query.startsWith('insert into sessions')) { if (!days.includes(p[1])) days.push(p[1]), rows = [[p[1]]]; }
    else rows = days.map((d) => [d]);
    return Response.json({ command: 'SELECT', rowCount: rows.length, rowAsArray: true, rows, fields: [{ name, dataTypeID: 25 }] });
  });
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 30, 22) }); // в Москве уже 31-е
  const user = { id: 'u1', tz: 'Europe/Moscow' };
  made = ['2026-12-30T20:00:00Z', '2026-12-30T21:30:00Z'];
  assert.deepEqual(await done(user, 'talk'), {}); // первая мысль ещё вчерашняя
  made.push('2026-12-30T21:50:00Z');
  assert.deepEqual(await done(user, 'talk'), { days: ['2026-12-31'] });
  assert.deepEqual(await done(user, 'exam'), {});
});

test('смена питомца: раз в месяц, имя можно всегда, наряд не трогаем, pet_free без ограничения', async (t) => {
  Object.assign(process.env, { SESSION_SECRET: 'x'.repeat(32), DATABASE_URL: 'postgresql://u:p@db.example.com/x' });
  let user, writes, lost = false;
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const { query, params } = JSON.parse(body);
    if (query.startsWith('update')) writes.push([query, params]);
    const rows = query.startsWith('select *') ? [user] : query.startsWith('update') && !lost ? [{ id: 'u1' }] : [];
    return Response.json({ command: 'SELECT', rowCount: rows.length, rowAsArray: true, rows: rows.map((r) => Object.values(r)), fields: Object.keys(rows[0] ?? {}).map((name) => ({ name, dataTypeID: name === 'pet_free' ? 16 : 25 })) });
  });
  const token = await sign({ uid: 'u1' }, 'session', '1h');
  const change = async (row, pet) => {
    user = { id: 'u1', pet_name: 'Рык', ...row }; writes = [];
    const res = await PATCH(new Request('https://x/', { method: 'PATCH', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ pet, name: 'Рык' }) }));
    return [res.status, writes];
  };
  const days = (n) => new Date(Date.now() - n * 864e5).toISOString();
  let [status, w] = await change({ pet: null }, 'mila');
  assert.deepEqual([status, w[0][1][2]], [200, null]); // первый выбор сменой не считается
  [status, w] = await change({ pet: 'mint', pet_at: null }, 'mila');
  assert.equal(status, 200); assert.ok(w[0][1][2]); assert.ok(!/look/.test(w[0][0]));
  assert.deepEqual(await change({ pet: 'mila', pet_at: days(20) }, 'pik'), [409, []]);
  assert.equal((await change({ pet: 'mila', pet_at: days(32) }, 'pik'))[0], 200);
  assert.equal((await change({ pet: 'mila', pet_at: days(1), pet_free: 't' }, 'pik'))[0], 200);
  [status, w] = await change({ pet: 'mint', pet_at: days(1) }, 'gromych'); // тот же питомец под старым id: меняется только имя
  assert.equal(status, 200); assert.ok(!/ pet =|pet_at/.test(w[0][0]));
  lost = true;
  assert.equal((await change({ pet: 'mila', pet_at: null }, 'pik'))[0], 409);
});
