// Приложение на своём компьютере без входа, базы и нейросети: node scripts/dev.mjs → http://127.0.0.1:3002
// С телефона в той же сети Wi-Fi: HOST=0.0.0.0 node scripts/dev.mjs и адрес компьютера. Микрофон там не включится: ему нужен https.
// Экраны, питомцы и голос настоящие (для голоса один раз выполнить npm run build). Ответы питомца заготовлены.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { checkLook } from '../api/_lib/look.js';
import { petNext } from '../api/_lib/server.js';
import { speak } from '../api/_lib/voice.js';
import { langOf, pickLang } from '../public/lang.js';
import { asking, CHECK_SAY, gapOf, LESSONS, openCheck, replying } from '../public/lessons.js';
import { mark } from '../api/_lib/recall.js';
import { offerOf } from '../public/rewards.js';

const HOST = process.env.HOST ?? '127.0.0.1', PORT = +process.env.PORT || 3002;
const PUBLIC = new URL('../public', import.meta.url).pathname, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const HEADERS = Object.fromEntries(JSON.parse(await readFile(new URL('../vercel.json', import.meta.url))).headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]));
const MOODS = ['surprised', 'gotit', 'confused', 'joy'];
const REPLIES = { // [что говорит, что записал]
  ru: [['Ого! Значит, листья зелёные, потому что ловят свет? А ночью что они делают?', 'Листья зелёные, потому что ловят свет'], ['Теперь понимаю! Запишу в тетрадь, пока не забылось.', 'Вода превращается в пар, когда ей жарко'], ['Ой, я путаюсь. Покажи на примере, как это получается?', ''], ['Ура! Получилось! Давай ещё одну задачку?', 'Семь умножить на восемь будет пятьдесят шесть']],
  en: [['Wow! So leaves are green because they catch the light? And what do they do at night?', 'Leaves are green because they catch the light'], ['Now I get it! I will write it down before I forget.', 'Water turns into steam when it is hot'], ['Oops, I am mixed up. Can you show me with an example?', ''], ['Hooray, it worked! Shall we do another one?', 'Seven times eight is fifty-six']],
  fr: [['Oh ! Alors les feuilles sont vertes parce qu’elles attrapent la lumière ? Et la nuit, elles font quoi ?', 'Les feuilles sont vertes parce qu’elles attrapent la lumière'], ['Ça y est, je comprends ! Je le note avant d’oublier.', 'L’eau devient de la vapeur quand elle a chaud'], ['Oups, je m’embrouille. Tu me montres avec un exemple ?', ''], ['Hourra, ça marche ! On en fait encore un ?', 'Sept fois huit font cinquante-six']],
  es: [['¡Hala! ¿Entonces las hojas son verdes porque atrapan la luz? ¿Y qué hacen por la noche?', 'Las hojas son verdes porque atrapan la luz'], ['¡Ahora lo entiendo! Lo apunto antes de que se me olvide.', 'El agua se convierte en vapor cuando tiene calor'], ['Uy, me lío. ¿Me lo enseñas con un ejemplo?', ''], ['¡Viva, ha salido! ¿Hacemos otro?', 'Siete por ocho son cincuenta y seis']],
  de: [['Oh! Blätter sind also grün, weil sie das Licht fangen? Und was machen sie nachts?', 'Blätter sind grün, weil sie das Licht fangen'], ['Jetzt verstehe ich es! Das schreibe ich schnell auf.', 'Wasser wird zu Dampf, wenn es heiß ist'], ['Ups, ich komme durcheinander. Zeigst du es mir an einem Beispiel?', ''], ['Hurra, es klappt! Machen wir noch eins?', 'Sieben mal acht ist sechsundfünfzig']],
};
const me = { petNext: null, petFree: !!process.env.FREE, consent: false, age: '7-9', mic: false, remind: false, lang: null, childLang: null, pet: null, name: null, look: {}, facts: [], lessons: {}, gifts: [], plan: [2, 5], days: process.env.DAYS?.split(',') ?? [] };
let turn = 0;
/** Занятие засчитано, если сегодня его ещё не было. DAYS=2026-12-28,2026-12-22 — какие дни уже были. */
const done = () => { const day = new Date().toLocaleDateString('sv'); return me.days.includes(day) ? {} : { days: (me.days = [...me.days, day].sort()) }; };

async function api(path, method, body) {
  if (path === 'me' && method === 'PATCH') {
    if (body.consent) Object.assign(me, { consent: true, age: body.age, mic: body.mic, remind: body.remind, lang: body.lang ?? null, childLang: body.childLang ?? body.lang ?? null, plan: body.plan });
    if (body.pet) { // FREE=1 — менять питомца сколько угодно, как у семьи с pet_free
      if (me.pet && me.pet !== body.pet && !me.petFree) me.petNext = petNext({ pet_at: new Date() });
      Object.assign(me, { pet: body.pet, name: body.name });
    }
    if (body.gift && offerOf(me).includes(body.gift)) me.gifts = [...me.gifts, body.gift];
    if (body.look) me.look = checkLook(body.look, me, me.look) ?? me.look;
  }
  if (path === 'me' && method === 'DELETE') turn = 0, Object.assign(me, { petNext: null, consent: false, lang: null, childLang: null, pet: null, name: null, look: {}, facts: [], lessons: {}, gifts: [], days: [] });
  if (path === 'me') return me;
  // Проверка: с первого раза ответ неверный, если ребёнок написал «не так» или не помнит. AGO=3 или 14 — экзамен сдан столько дней назад.
  if (path === 'talk' && body.check) {
    const { lesson: id, stage, question: q, ask, skip, held, sure } = body.check, lang = langOf(body.text ?? '', pickLang([body.lang])), say = (text) => ({ text, lang });
    if (ask) return { voice: say(stage === 'before' ? LESSONS[id][lang].guess : asking(lang, LESSONS[id][lang], q)) };
    if (!skip && !held && stage !== 'before') return { lang, heard: body.text ?? '…', text: CHECK_SAY[lang].sure, mood: 'surprised', held: body.text ?? '…', voice: say(CHECK_SAY[lang].sure) };
    const row = me.lessons[id] ??= { notes: {}, checks: {}, started_at: new Date(Date.now() - 864e5), tried_at: null, passed_at: null }, before = stage === 'before';
    const { entry, say: phrase, next } = mark(before ? undefined : row.checks[stage]?.[q + 1], !skip && held !== 'не так', held ?? body.text ?? '', sure);
    me.lessons = { ...me.lessons, [id]: { ...row, checks: { ...row.checks, [stage]: { ...row.checks[stage], [q + 1]: entry } } } };
    const text = before ? CHECK_SAY[lang][skip ? 'unknown' : 'before'] : replying(lang, LESSONS[id][lang], q, phrase);
    return { lang, heard: before && !skip ? body.text ?? '…' : '', text, mood: before ? 'surprised' : entry.ok ? 'joy' : 'confused', next: before || next, lessons: me.lessons, ...(['d3', 'd14'].includes(stage) && openCheck(me.lessons[id], LESSONS[id], stage) < 0 && done()), voice: say(text) };
  }
  if (path === 'event') return { ok: true };
  // Урок: каждая реплика отвечает на следующий вопрос словами из истории. Экзамен открыт сразу: урок как будто был вчера. Последний ответ с первого раза неверный.
  if (path === 'talk' && (body.lesson || body.exam)) {
    const id = body.lesson ?? body.exam, lang = langOf(body.text ?? '', pickLang([body.lang])), { story, questions, dunno } = LESSONS[id][lang];
    const row = me.lessons[id] ??= { notes: {}, checks: {}, started_at: new Date(Date.now() - 864e5), tried_at: null, passed_at: null }, open = gapOf(row, LESSONS[id]);
    const say = (text) => ({ text, lang });
    if (body.lesson) {
      if (open >= 0) me.lessons = { ...me.lessons, [id]: { ...row, notes: { ...row.notes, [open + 1]: { text: body.text ?? story[LESSONS[id].where[open]], lang } } } };
      const next = gapOf(me.lessons[id], LESSONS[id]), text = next < 0 || LESSONS[id].where[next] > body.part ? REPLIES[lang][1][0] : questions[next];
      return { lang, heard: body.text ?? '…', text, mood: 'gotit', learned: '', facts: me.facts, lessons: me.lessons, ...(next < 0 && done()), voice: say(text) };
    }
    const answers = questions.map((_, i) => { const n = row.notes[i + 1]; return { text: n?.text ?? dunno, lang: n?.lang ?? lang, ok: !!n && (!!row.tried_at || i < 3) }; }).map((a) => ({ ...a, voice: { text: a.text, lang: a.lang } })), passed = answers.every((a) => a.ok), now = new Date();
    me.lessons = { ...me.lessons, [id]: { ...row, tried_at: now, passed_at: passed ? new Date(now - (process.env.AGO ?? 0) * 864e5) : null, notes: Object.fromEntries(answers.flatMap(({ text, ok }, i) => (ok ? [[i + 1, { text, ok }]] : []))) } };
    if (passed) me.facts = [...me.facts, ...answers.map((a, i) => ({ id: 1000 + i, text: a.text }))];
    return { ...done(), answers, passed, facts: me.facts, lessons: me.lessons };
  }
  if (path === 'talk') {
    const lang = langOf(body.text ?? '', pickLang([body.lang])), n = turn++ % MOODS.length, [text, learned] = REPLIES[lang][n];
    if (learned) me.facts = [...me.facts, { id: turn, text: learned }];
    return { lang, heard: body.text ?? '…', text, mood: MOODS[n], learned, facts: me.facts, ...(n % 2 && done()), voice: { text, lang } };
  }
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    if (pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}, path = pathname.slice(5);
      if (path === 'voice') { const sound = speak(body.voice.text, me.pet, body.voice.lang); return res.writeHead(200, { 'content-type': 'audio/wav' }).end(sound); } // сначала звук: без голоса ответим ошибкой, а не упадём
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(await api(path, req.method, body)));
    }
    if (pathname.includes('..')) throw Error('нет');
    // лаборатория берёт файлы от корня репозитория
    const lab = /^\/(scripts\/lab|public)\//.test(pathname);
    let file = await readFile(lab ? PUBLIC + '/..' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname) : PUBLIC + (pathname === '/' ? '/index.html' : pathname));
    if (pathname === '/') file = String(file).replace('<script', '<script src="/dev-token.js"></script>\n<script');
    res.writeHead(200, { ...(!lab && HEADERS), 'content-type': TYPES[extname(pathname) || '.html'] ?? 'application/octet-stream' }).end(file);
  } catch (e) {
    if (pathname === '/dev-token.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end("localStorage.token = 'dev'");
    if (e.code !== 'ENOENT') console.error(pathname, e);
    res.writeHead(404).end('{}');
  }
}).listen(PORT, HOST, () => console.log(`http://${HOST}:${PORT}`));
