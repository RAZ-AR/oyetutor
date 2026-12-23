// Приложение на своём компьютере без входа, базы и нейросети: node scripts/dev.mjs → http://127.0.0.1:3002
// Экраны, питомцы и голос настоящие (для голоса один раз выполнить npm run build). Ответы питомца заготовлены.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { checkLook } from '../api/_lib/look.js';
import { speak } from '../api/_lib/voice.js';

const PUBLIC = new URL('../public', import.meta.url).pathname, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const HEADERS = Object.fromEntries(JSON.parse(await readFile(new URL('../vercel.json', import.meta.url))).headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]));
const REPLIES = [
  { text: 'Ого! Значит, листья зелёные, потому что ловят свет? А ночью что они делают?', mood: 'surprised', learned: 'Листья зелёные, потому что ловят свет' },
  { text: 'Теперь понимаю! Запишу в тетрадь, пока не забылось.', mood: 'gotit', learned: 'Вода превращается в пар, когда ей жарко' },
  { text: 'Ой, я путаюсь. Покажи на примере, как это получается?', mood: 'confused', learned: '' },
  { text: 'Ура! У меня получилось! Давай ещё одну задачку?', mood: 'joy', learned: 'Семь умножить на восемь будет пятьдесят шесть' },
];
const me = { consent: false, age: '7-9', mic: false, pet: null, name: null, look: {}, facts: [] };
let turn = 0;

async function api(path, method, body) {
  if (path === 'me' && method === 'PATCH') {
    if (body.consent) Object.assign(me, { consent: true, age: body.age, mic: body.mic });
    if (body.pet) Object.assign(me, { pet: body.pet, name: body.name });
    if (body.look) me.look = checkLook(body.look, me.facts.length) ?? me.look;
  }
  if (path === 'me') return me;
  if (path === 'talk') {
    const r = REPLIES[turn++ % REPLIES.length];
    if (r.learned) me.facts = [...me.facts, { id: turn, text: r.learned }];
    return { heard: body.text ?? 'Здесь были бы слова ребёнка', ...r, facts: me.facts, voice: r.text };
  }
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    if (pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}, path = pathname.slice(5);
      if (path === 'voice') return res.writeHead(200, { 'content-type': 'audio/wav' }).end(speak(body.voice, me.pet));
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(await api(path, req.method, body)));
    }
    if (pathname.includes('..')) throw Error('нет');
    let file = await readFile(PUBLIC + (pathname === '/' ? '/index.html' : pathname));
    if (pathname === '/') file = String(file).replace('<script', '<script src="/dev-token.js"></script>\n<script');
    res.writeHead(200, { ...HEADERS, 'content-type': TYPES[extname(pathname) || '.html'] ?? 'application/octet-stream' }).end(file);
  } catch (e) {
    if (pathname === '/dev-token.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end("localStorage.token = 'dev'");
    if (e.code !== 'ENOENT') console.error(pathname, e);
    res.writeHead(404).end('{}');
  }
}).listen(3002, '127.0.0.1', () => console.log('http://127.0.0.1:3002'));
