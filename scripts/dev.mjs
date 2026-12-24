// Приложение на своём компьютере без входа, базы и нейросети: node scripts/dev.mjs → http://127.0.0.1:3002
// С телефона в той же сети Wi-Fi: HOST=0.0.0.0 node scripts/dev.mjs и адрес компьютера. Микрофон там не включится: ему нужен https.
// Экраны, питомцы и голос настоящие (для голоса один раз выполнить npm run build). Ответы питомца заготовлены.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { checkLook } from '../api/_lib/look.js';
import { speak } from '../api/_lib/voice.js';
import { pickLang } from '../public/lang.js';

const HOST = process.env.HOST ?? '127.0.0.1';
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
const me = { consent: false, age: '7-9', mic: false, pet: null, name: null, look: {}, facts: [] };
let turn = 0;

async function api(path, method, body) {
  if (path === 'me' && method === 'PATCH') {
    if (body.consent) Object.assign(me, { consent: true, age: body.age, mic: body.mic });
    if (body.pet) Object.assign(me, { pet: body.pet, name: body.name });
    if (body.look) me.look = checkLook(body.look, me.facts.length) ?? me.look;
  }
  if (path === 'me' && method === 'DELETE') turn = 0, Object.assign(me, { consent: false, pet: null, name: null, look: {}, facts: [] });
  if (path === 'me') return me;
  if (path === 'talk') {
    const lang = pickLang([body.lang]), n = turn++ % MOODS.length, [text, learned] = REPLIES[lang][n];
    if (learned) me.facts = [...me.facts, { id: turn, text: learned }];
    return { heard: body.text ?? '…', text, mood: MOODS[n], learned, facts: me.facts, voice: { text, lang } };
  }
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    if (pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}, path = pathname.slice(5);
      if (path === 'voice') return res.writeHead(200, { 'content-type': 'audio/wav' }).end(speak(body.voice.text, me.pet, body.voice.lang));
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
}).listen(3002, HOST, () => console.log(`http://${HOST}:3002`));
