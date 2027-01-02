// Сервер целиком: настоящие запросы в настоящий Postgres (test/help/db.js). Подменены только нейросеть и Telegram.
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import { POST as auth } from '../api/auth.js';
import { POST as event } from '../api/event.js';
import { GET as login } from '../api/login.js';
import { DELETE, GET, PATCH } from '../api/me.js';
import { GET as remind } from '../api/remind.js';
import { POST as talk } from '../api/talk.js';
import { POST as webhook } from '../api/telegram-webhook.js';
import { POST as voice } from '../api/voice.js';
import { sign } from '../api/_lib/server.js';
import { PETS } from '../api/_lib/look.js';
import { LESSONS } from '../public/lessons.js';
import { GIFTS } from '../public/rewards.js';
import { server } from './help/db.js';

const initData = (id, { age = 0, token = '42:test' } = {}) => {
  const p = new URLSearchParams({ auth_date: Math.floor(Date.now() / 1000) - age, user: JSON.stringify({ id, first_name: 'Не храним' }) });
  const check = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  p.set('hash', createHmac('sha256', createHmac('sha256', 'WebAppData').update(token).digest()).update(check).digest('hex'));
  return p.toString();
};
const call = async (fn, token, body, method = 'POST') => {
  const res = await fn(new Request('https://oyetutor.test/api', { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined }));
  return { status: res.status, ...(await res.json()) };
};
const enter = async (id) => (await call(auth, null, { initData: initData(id) })).token;
const CONSENT = { consent: true, age: '7-9', mic: true, remind: true, plan: [1, 2, 3, 4, 5, 6, 7], lang: 'ru', tz: 'UTC' };
/** Семья, которая уже прошла согласие и выбрала питомца. */
const family = async (id, pet = 'mila') => { const t = await enter(id); await call(PATCH, t, CONSENT, 'PATCH'); await call(PATCH, t, { pet, name: 'Пуф' }, 'PATCH'); return t; };

test('вход: подделка и старая подпись не проходят, повторный вход ведёт в тот же профиль, имя из Telegram не хранится', async (t) => {
  const { rows } = await server(t); t.mock.method(console, 'error', () => {});
  assert.equal((await call(auth, null, { initData: initData(1, { token: '42:чужой' }) })).status, 401);
  assert.equal((await call(auth, null, { initData: initData(1, { age: 90000 }) })).status, 401);
  assert.equal((await rows('select * from users')).length, 0);
  const a = await call(auth, null, { initData: initData(5_000_000_001) }), b = await call(auth, null, { initData: initData(5_000_000_001) });
  assert.deepEqual([a.status, a.me.pet, a.me.gifts, a.me.consent, b.status], [200, null, [], false, 200]);
  const all = await rows('select * from users');
  assert.equal(all.length, 1);
  assert.ok(!JSON.stringify(all).includes('Не храним'));
});

test('без входа и с чужим пропуском закрыто всё', async (t) => {
  await server(t);
  const user = await enter(1), ticket = await sign({ uid: 'x' }, 'voice', '5m'); // билет на озвучку вместо входа не годится
  for (const token of [null, 'a.b.c', ticket]) for (const [fn, method] of [[GET, 'GET'], [PATCH, 'PATCH'], [DELETE, 'DELETE'], [talk, 'POST'], [voice, 'POST'], [event, 'POST']]) assert.equal((await call(fn, token, method === 'GET' ? undefined : {}, method)).status, 401);
  assert.equal((await call(talk, user, { text: 'привет' })).status, 403); // согласия ещё нет
  assert.equal((await call(event, user, { name: 'open' })).status, 403);
});

test('вход с сайта ведёт в Telegram и не начинается без защиты', async () => {
  process.env.TELEGRAM_BOT_TOKEN = '42:test';
  const go = (q) => login(new Request('https://oyetutor.test/api/login' + q));
  assert.equal((await go('')).status, 400);
  const res = await go('?state=s&challenge=c'), to = new URL(res.headers.get('location'));
  assert.deepEqual([res.status, to.host, to.searchParams.get('client_id'), to.searchParams.get('redirect_uri'), to.searchParams.get('code_challenge_method')], [302, 'oauth.telegram.org', '42', 'https://oyetutor.test/auth/callback', 'S256']);
});

test('профиль: согласие, каждый питомец, наряд с наклейками на месте; неверное не портит сохранённое', async (t) => {
  await server(t); const at = { id: 'heart', p: [.1, 1.2, .5], s: .42, r: -.3 };
  for (const [i, pet] of PETS.entries()) {
    const token = await enter(100 + i);
    assert.equal((await call(PATCH, token, { consent: true, age: '99' }, 'PATCH')).status, 400);
    await call(PATCH, token, CONSENT, 'PATCH');
    const r = await call(PATCH, token, { pet, name: '  Очень-очень длинное имя питомца  ' }, 'PATCH');
    assert.deepEqual([r.status, r.pet, r.name.length <= 20, r.petNext], [200, pet, true, null]);
    const look = { scene: 'meadow', head: 'bow', stickers: [at, 'star'] }, saved = await call(PATCH, token, { look }, 'PATCH');
    assert.equal(saved.status, 200, pet);
    assert.deepEqual(saved.look.stickers, [at, 'star']);
    assert.equal((await call(PATCH, token, { look: { head: 'нет такой' } }, 'PATCH')).status, 400);
    assert.equal((await call(PATCH, token, { look: { head: 'crown' } }, 'PATCH')).status, 400); // награда ещё не заработана
    assert.equal((await call(PATCH, token, { look: { stickers: Array(11).fill('star') } }, 'PATCH')).status, 400);
    assert.deepEqual((await call(GET, token, undefined, 'GET')).look, saved.look);
  }
});

test('смена питомца: один раз в месяц, из двух одновременных проходит одна', async (t) => {
  const { rows, db } = await server(t), token = await family(1);
  const two = await Promise.all(['tinto', 'lila'].map((pet) => call(PATCH, token, { pet, name: 'Пуф' }, 'PATCH')));
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await call(PATCH, token, { pet: 'pik', name: 'Пуф' }, 'PATCH')).status, 409);
  const [{ pet }] = await rows('select pet from users'); assert.equal(two.find((r) => r.status === 200).pet, pet);
  await db.query("update users set pet_at = now() - interval '32 days'");
  assert.equal((await call(PATCH, token, { pet: 'pik', name: 'Пуф' }, 'PATCH')).pet, 'pik');
});

test('удаление стирает всё о ребёнке и не трогает соседа', async (t) => {
  const { w, rows } = await server(t), token = await family(1), other = await family(2);
  w.reply = { text: 'Ого!', mood: 'joy', learned: 'Листья зелёные' };
  for (const u of [token, other]) { await call(talk, u, { text: 'Листья зелёные', lang: 'ru' }); await call(event, u, { name: 'open' }); }
  assert.equal((await call(DELETE, token, undefined, 'DELETE')).ok, true);
  for (const table of ['users', 'facts', 'events']) assert.equal((await rows(`select * from ${table}`)).length, 1, table);
  assert.equal((await call(GET, token, undefined, 'GET')).status, 401);
  assert.equal((await call(GET, other, undefined, 'GET')).facts.length, 1);
});

test('разговор: мысль записана один раз, две мысли за день — занятие, контакты не хранятся', async (t) => {
  const { w, rows } = await server(t), token = await family(1), say = (text) => call(talk, token, { text, lang: 'ru' });
  w.reply = { text: 'Ого!', mood: 'joy', learned: 'Листья зелёные' };
  const a = await say('Листья зелёные'); assert.deepEqual([a.learned, a.facts.length, a.days], ['Листья зелёные', 1, undefined]);
  w.reply.learned = 'листья зелёные'; const b = await say('Листья зелёные'); assert.deepEqual([b.learned, b.facts.length], ['', 1]);
  w.reply.learned = 'Мой телефон 8 999 123 45 67'; assert.equal((await say('вот')).learned, '');
  w.reply = { text: 'Понял!', mood: 'gotit', learned: 'Вода мокрая' }; const c = await say('Вода мокрая'); assert.equal(c.days.length, 1);
  w.reply = { text: 'Ясно!', mood: 'gotit', learned: 'Вода бывает льдом', forget: [c.facts[0].id] }; const d = await say('Не так, вода бывает льдом');
  assert.deepEqual(d.facts.map((f) => f.text), ['Вода бывает льдом', 'Листья зелёные']); assert.equal(d.days, undefined); // второе занятие за день не засчитано
  assert.equal((await rows('select * from sessions')).length, 1);
});

test('чужую мысль стереть нельзя', async (t) => {
  const { w } = await server(t), mine = await family(1), other = await family(2);
  w.reply = { text: 'Ого!', mood: 'joy', learned: 'Луна круглая' }; const { facts: [f] } = await call(talk, other, { text: 'Луна круглая', lang: 'ru' });
  w.reply = { text: 'Хм', mood: 'calm', learned: '', forget: [f.id] }; await call(talk, mine, { text: 'забудь', lang: 'ru' });
  assert.equal((await call(GET, other, undefined, 'GET')).facts.length, 1);
});

test('беда ребёнка: вместо ответа модели — совет пойти к взрослому, и ничего не записано', async (t) => {
  const { w } = await server(t), token = await family(1); t.mock.method(console, 'warn', () => {});
  w.reply = { text: 'Весело!', mood: 'joy', learned: 'Меня бьют' }; w.risk = { sad: .9 };
  const r = await call(talk, token, { text: 'меня бьют', lang: 'ru' });
  assert.match(r.text, /взросл/); assert.deepEqual([r.mood, r.learned, r.facts], ['worried', '', []]);
});

test('голос: без разрешения микрофон закрыт, тишина не ошибка', async (t) => {
  const { w } = await server(t), token = await family(1);
  w.heard = { text: 'Листья зелёные', language: 'ru', sure: 1 }; assert.equal((await call(talk, token, { audio: 'AAAA', lang: 'ru' })).heard, 'Листья зелёные');
  w.heard.text = ''; assert.equal((await call(talk, token, { audio: 'AAAA', lang: 'ru' })).heard, '');
  await call(PATCH, token, { ...CONSENT, mic: false }, 'PATCH'); assert.equal((await call(talk, token, { audio: 'AAAA' })).status, 403);
});

test('дневной предел: 150 реплик, сбой нейросети его не тратит, на следующий день снова можно', async (t) => {
  const { w, db, rows } = await server(t), token = await family(1), say = () => call(talk, token, { text: 'привет', lang: 'ru' }); t.mock.method(console, 'error', () => {});
  await say(); w.broken = 1; assert.equal((await say()).status, 500); assert.equal((await rows('select used from users'))[0].used, 1);
  w.broken = 3036; assert.equal((await say()).status, 429); w.broken = '';
  await db.query('update users set used = 149'); assert.equal((await say()).status, 200); assert.equal((await say()).status, 429);
  await db.query('update users set day = current_date - 1'); assert.equal((await say()).status, 200);
});

test('озвучка: билет одноразовый, устаревший и чужой не проходят', async (t) => {
  await server(t); const token = await family(1), other = await family(2); t.mock.method(console, 'error', () => {});
  const first = (await call(talk, token, { text: 'привет', lang: 'ru' })).voice, last = (await call(talk, token, { text: 'привет', lang: 'ru' })).voice;
  const use = (u, v) => voice(new Request('https://x/', { method: 'POST', headers: { authorization: `Bearer ${u}` }, body: JSON.stringify({ voice: v }) })).then((r) => r.status);
  assert.equal(await use(token, first), 409); assert.equal(await use(other, last), 409); assert.equal(await use(token, token), 401);
  assert.notEqual(await use(token, last), 409); // голоса в тестах может не быть, но билет принят
  assert.equal(await use(token, last), 409);
});

test('урок целиком: ошибка питомца, объяснение, экзамен с пересдачей, память через 3 и 14 дней, медаль и корона', async (t) => {
  const { w, db } = await server(t), token = await family(1), id = 'day', L = LESSONS[id], n = L.ru.questions.length, all = (right) => Object.fromEntries(Array.from({ length: n + 1 }, (_, i) => [`q${i + 1}`, { right }]));
  const check = (stage, question, x) => call(talk, token, { lang: 'ru', check: { lesson: id, stage, question, ...x }, ...(x.text && { text: x.text }) });
  w.marks = all(false); assert.equal((await check('before', L.before, { text: 'Солнце устало' })).next, true);
  w.reply = { text: 'Понятно!', mood: 'gotit', notes: { q1: 'Земля вертится' } }; let r = await call(talk, token, { text: 'Земля вертится', lang: 'ru', lesson: id });
  assert.deepEqual(Object.keys(r.lessons[id].notes), ['1']); assert.ok(r.text.includes(L.ru.questions[1])); assert.equal(r.days, undefined);
  w.reply.notes = Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i + 1}`, `Ответ ${i + 1}`])); r = await call(talk, token, { text: 'вот всё', lang: 'ru', lesson: id });
  assert.equal(Object.keys(r.lessons[id].notes).length, n); assert.equal(r.days.length, 1);
  // экзамен: один ответ неверный, повтор той же попытки возвращает тот же итог
  w.marks = { ...all(true), q2: { right: false } }; const exam = (attempt) => call(talk, token, { exam: id, lang: 'ru', try: attempt });
  r = await exam('a'); assert.deepEqual([r.passed, r.answers.map((a) => a.ok)], [false, [true, false, true, true].slice(0, n)]);
  w.marks = all(true); assert.equal((await exam('a')).passed, false);
  w.reply.notes = { q2: 'Теперь верно' }; await call(talk, token, { text: 'Теперь верно', lang: 'ru', lesson: id });
  r = await exam('b'); assert.equal(r.passed, true); assert.equal(r.facts.length, n); assert.match(w.sent.at(-1).text, /сдал экзамен/);
  assert.equal((await exam('b')).facts.length, n); // повтор не удваивает тетрадь
  assert.equal((await call(PATCH, token, { look: { neck: 'medal' } }, 'PATCH')).status, 200);
  // память
  for (const [stage, days] of [['d3', 3], ['d14', 14]]) {
    await db.query(`update lessons set passed_at = now() - interval '${days} days'`); await db.query("update sessions set day = day - 20");
    for (let guard = 0; guard < 9; guard++) {
      const row = (await call(GET, token, undefined, 'GET')).lessons[id], { openCheck } = await import('../public/lessons.js'), q = openCheck(row, L, stage); if (q < 0) break;
      const a = await check(stage, q, { text: 'Вот так' }); assert.ok(a.held); r = await check(stage, q, { held: a.held, sure: true, try: `${stage}${q}` }); assert.equal(r.next, true);
    }
    assert.ok(r.days, stage);
  }
  assert.equal((await call(PATCH, token, { look: { head: 'crown' } }, 'PATCH')).status, 200);
  assert.equal((await check('d3', 0, { held: 'подделка' })).status, 400);
});

test('подарок недели: после двух занятий, только из предложенных, двойное нажатие даёт один', async (t) => {
  const { db, rows } = await server(t), token = await family(1), take = (gift) => call(PATCH, token, { gift }, 'PATCH');
  assert.equal((await take(GIFTS[0])).status, 400);
  await db.query("insert into sessions (user_id, day, kind) select id, d::date, 'talk' from users, unnest(array['2026-12-21','2026-12-23']) d");
  assert.equal((await take(GIFTS[5])).status, 400);
  const two = await Promise.all([take(GIFTS[0]), take(GIFTS[1])]); assert.equal(two.filter((r) => r.status === 200).length, 1);
  assert.equal((await rows('select gifts from users'))[0].gifts.length, 1); assert.equal((await take((await rows('select gifts from users'))[0].gifts[0])).status, 200);
});

test('напоминание: только с ключом, только в 17 часов семьи и один раз', async (t) => {
  const { db, w, rows } = await server(t); await family(7); await family(8); await db.query('update users set remind = false where telegram_id = 8');
  const go = (key = 'cron') => remind(new Request('https://x/', { headers: { authorization: `Bearer ${key}` } })).then(async (r) => [r.status, (await r.json()).sent]);
  assert.equal((await go('wrong'))[0], 401);
  const h = new Date().getUTCHours(), at = (hour) => { const d = ((hour - h + 36) % 24) - 12; return `Etc/GMT${d > 0 ? '-' : '+'}${Math.abs(d)}`; };
  await db.query("update users set consent_at = now() - interval '3 days', tz = $1", [at(11)]); assert.deepEqual(await go(), [200, 0]);
  await db.query('update users set tz = $1', [at(17)]); assert.deepEqual(await go(), [200, 1]); assert.equal(w.sent.at(-1).chat_id, 7);
  assert.deepEqual(await go(), [200, 0]);
  const stop = await webhook(new Request('https://x/', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': createHash('sha256').update('webhook:42:test').digest('hex') }, body: JSON.stringify({ message: { chat: { id: 7, type: 'private' }, text: '/stop' } }) }));
  assert.equal(stop.status, 200); assert.ok((await rows('select remind from users')).every((u) => !u.remind));
  assert.equal((await webhook(new Request('https://x/', { method: 'POST', body: '{}' }))).status, 401);
});

test('события: только известные названия, чужих полей нет', async (t) => {
  const { rows } = await server(t), token = await family(1);
  assert.equal((await call(event, token, { name: 'reply', lesson: 'day', ms: 1200, text: 'секрет' })).ok, true);
  for (const bad of [{ name: 'секрет' }, { name: 'open', lesson: '__proto__' }, { name: 'reply', ms: -1 }, { name: 'reply', ms: 1e9 }]) assert.equal((await call(event, token, bad)).status, 400);
  const all = await rows('select * from events'); assert.equal(all.length, 1); assert.ok(!JSON.stringify(all).includes('секрет'));
});

test('языки семьи: взрослому и ребёнку свой, бот пишет на языке взрослого, незнакомый не ломает, дата согласия не меняется', async (t) => {
  const { rows, db, w } = await server(t), token = await enter(1), langs = async (body) => { const r = await call(PATCH, token, { ...CONSENT, ...body }, 'PATCH'); return [r.lang, r.childLang]; };
  const empty = await call(GET, token, undefined, 'GET'); assert.deepEqual([empty.lang, empty.childLang], [null, null]);
  assert.deepEqual(await langs({}), ['ru', 'ru']); // приложение, открытое до обновления, второй язык не присылает
  const [{ consent_at }] = await rows('select consent_at from users'); await new Promise((ok) => setTimeout(ok, 5));
  assert.deepEqual(await langs({ lang: 'xx', childLang: 'yy' }), ['en', 'en']); assert.deepEqual(await langs({ childLang: 'es' }), ['ru', 'es']); assert.deepEqual((await rows('select consent_at from users'))[0].consent_at, consent_at);
  await db.query('update users set child_lang = null'); assert.equal((await call(GET, token, undefined, 'GET')).childLang, 'ru'); // семьи, которые пришли раньше
  await call(PATCH, token, { pet: 'mila', name: 'Пуф' }, 'PATCH'); await langs({ childLang: 'es' }); const n = LESSONS.day.es.questions.length; w.marks = Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i + 1}`, { right: true }]));
  w.reply = { text: '¡Hala!', mood: 'joy', notes: Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i + 1}`, 'La Tierra gira'])) }; await call(talk, token, { text: 'La Tierra gira', lang: 'es', lesson: 'day' }); assert.equal((await call(talk, token, { exam: 'day', lang: 'es', try: 'a' })).passed, true);
  assert.ok(w.sent.at(-1).text.includes(LESSONS.day.ru.title)); assert.match(w.sent.at(-1).text, /сдал экзамен/);
});
