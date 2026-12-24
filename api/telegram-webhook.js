// Бот: на /start присылает кнопку приложения. GET ?setup=1 регистрирует вебхук и кнопку меню, повторять безопасно.
import { createHash, timingSafeEqual } from 'node:crypto';
import { APP_URL, body, env, handle, HttpError } from './_lib/server.js';
import { pickLang } from '../public/lang.js';

async function tg(method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  }).then((r) => r.json());
  if (!r.ok) throw new Error(`${method}: ${r.description}`);
}

const secret = () => createHash('sha256').update('webhook:' + env('TELEGRAM_BOT_TOKEN')).digest('hex');
const TEXTS = {
  en: ['Open my pet', 'Hi! A fluffy pet lives here. It knows nothing and really wants to learn. The child explains, the pet remembers.'],
  fr: ['Voir mon compagnon', 'Bonjour ! Ici vit un compagnon tout doux. Il ne sait rien et veut tout apprendre. L’enfant explique, le compagnon retient.'],
  es: ['Abrir mi mascota', '¡Hola! Aquí vive una mascota peluda que no sabe nada y quiere aprenderlo todo. El niño o la niña explica y la mascota recuerda.'],
  de: ['Zum Tierchen', 'Hallo! Hier wohnt ein flauschiges Tierchen. Es weiß noch nichts und will alles lernen. Das Kind erklärt, das Tierchen merkt es sich.'],
  ru: ['Открыть питомца', 'Привет! Здесь живёт пушистый питомец, который ничего не знает и очень хочет учиться. Ребёнок объясняет, питомец запоминает.'],
};
const button = (lang) => ({ text: TEXTS[lang][0], web_app: { url: APP_URL } });

export const GET = handle(async (req) => {
  if (new URL(req.url).searchParams.get('setup') !== '1') throw new HttpError(404, 'broken');
  await tg('setWebhook', { url: `${APP_URL}/api/telegram-webhook`, secret_token: secret(), allowed_updates: ['message'] });
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', web_app: { url: APP_URL }, text: '¡Oye Tutor!' } });
  return Response.json({ ok: true });
});

export const POST = handle(async (req) => {
  const given = Buffer.from(req.headers.get('x-telegram-bot-api-secret-token') ?? '');
  const expected = Buffer.from(secret());
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new HttpError(401, 'broken');
  const { message } = await body(req);
  if (message?.text?.startsWith('/start')) {
    const lang = pickLang([message.from?.language_code]);
    await tg('sendMessage', {
      chat_id: message.chat.id,
      text: TEXTS[lang][1],
      reply_markup: { inline_keyboard: [[button(lang)]] },
    });
  }
  return Response.json({ ok: true });
});
