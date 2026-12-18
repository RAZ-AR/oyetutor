// Бот: на /start присылает кнопку, открывающую Mini App.
// GET /api/telegram-webhook?setup=1 — один раз регистрирует вебхук и кнопку меню (повторный вызов безвреден).
import { createHash } from 'node:crypto';
import { env, handle, HttpError, json } from './_lib/server.js';

const tg = async (method: string, body: unknown) => {
  const r = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await r.json() as { ok: boolean; description?: string };
  if (!data.ok) throw new Error(`${method}: ${data.description}`);
  return data;
};

// Секрет вебхука выводим из токена, чтобы не заводить ещё одну переменную.
const secret = () => createHash('sha256').update('webhook:' + env('TELEGRAM_BOT_TOKEN')).digest('hex');

const appUrl = (req: Request) => new URL(req.url).origin;

export const GET = handle(async (req) => {
  if (new URL(req.url).searchParams.get('setup') !== '1') throw new HttpError(404, 'Нет такого');
  const url = appUrl(req);
  await tg('setWebhook', { url: `${url}/api/telegram-webhook`, secret_token: secret(), allowed_updates: ['message'] });
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Открыть', web_app: { url } } });
  return json({ ok: true, url });
});

export const POST = handle(async (req) => {
  if (req.headers.get('x-telegram-bot-api-secret-token') !== secret()) throw new HttpError(401, 'Чужой запрос');
  const update = await req.json() as { message?: { chat: { id: number }; text?: string } };
  const msg = update.message;
  if (msg?.text?.startsWith('/start')) {
    await tg('sendMessage', {
      chat_id: msg.chat.id,
      text: '¡Hola! Это ¡Oye Tutor!. Нажмите кнопку, чтобы открыть приложение.',
      reply_markup: { inline_keyboard: [[{ text: 'Открыть ¡Oye Tutor!', web_app: { url: appUrl(req) } }]] },
    });
  }
  return json({ ok: true }); // Telegram ждёт 200, иначе будет повторять
});
