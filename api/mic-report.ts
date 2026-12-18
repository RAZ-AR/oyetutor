// POST — результат проверки микрофона со страницы /mic-test.html. initData необязателен.
import { verifyInitData } from './_lib/telegram.js';
import { sql, env, handle, HttpError, json, readSessionIfAny } from './_lib/server.js';

export const POST = handle(async (req) => {
  const body = (await req.json()) as { initData?: string; platform?: string; version?: string; result?: unknown };
  // Только от вошедших: подпись Telegram или сессия приложения. Иначе база открыта для спама.
  let telegramId: number | null = null;
  try {
    if (body.initData) telegramId = verifyInitData(body.initData, env('TELEGRAM_BOT_TOKEN'), 86400).user.id;
  } catch { /* проверим сессию ниже */ }
  // shortcut: без ограничения частоты; вошедший пользователь может слать много отчётов. Добавить лимит, если страница выйдет за пределы теста.
  if (!telegramId && !(await readSessionIfAny(req))) throw new HttpError(401, 'Нужен вход');
  const result = JSON.stringify(body.result ?? {});
  await sql`insert into mic_reports (telegram_id, platform, tg_version, user_agent, result) values (
    ${telegramId}, ${String(body.platform ?? '').slice(0, 40)}, ${String(body.version ?? '').slice(0, 20)},
    ${req.headers.get('user-agent')?.slice(0, 300) ?? null}, ${result.length > 8000 ? '{"truncated":true}' : result}::jsonb)`;
  return json({ ok: true });
});
