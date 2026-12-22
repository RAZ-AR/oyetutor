// Бот: на /start присылает кнопку приложения. GET ?setup=1 регистрирует вебхук и кнопку меню, повторять безопасно.
import { createHash, timingSafeEqual } from 'node:crypto';
import { APP_URL, body, env, handle, HttpError } from './_lib/server.js';

async function tg(method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  }).then((r) => r.json());
  if (!r.ok) throw new Error(`${method}: ${r.description}`);
}

const secret = () => createHash('sha256').update('webhook:' + env('TELEGRAM_BOT_TOKEN')).digest('hex');
const button = { text: 'Открыть питомца', web_app: { url: APP_URL } };

export const GET = handle(async (req) => {
  if (new URL(req.url).searchParams.get('setup') !== '1') throw new HttpError(404, 'Не найдено');
  await tg('setWebhook', { url: `${APP_URL}/api/telegram-webhook`, secret_token: secret(), allowed_updates: ['message'] });
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', ...button } });
  return Response.json({ ok: true });
});

export const POST = handle(async (req) => {
  const given = Buffer.from(req.headers.get('x-telegram-bot-api-secret-token') ?? '');
  const expected = Buffer.from(secret());
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new HttpError(401, 'Чужой запрос');
  const { message } = await body(req);
  if (message?.text?.startsWith('/start')) {
    await tg('sendMessage', {
      chat_id: message.chat.id,
      text: 'Привет! Здесь живёт пушистый питомец, который ничего не знает и очень хочет учиться. Ребёнок объясняет, питомец запоминает.',
      reply_markup: { inline_keyboard: [[button]] },
    });
  }
  return Response.json({ ok: true });
});
