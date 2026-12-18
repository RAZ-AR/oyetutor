// POST — результат проверки микрофона со страницы /mic-test.html. initData необязателен.
import { verifyInitData } from './_lib/telegram';
import { db, env, handle, HttpError, json, readSessionIfAny } from './_lib/server';

export const POST = handle(async (req) => {
  const body = (await req.json()) as { initData?: string; platform?: string; version?: string; result?: unknown };
  // Только от вошедших: подпись Telegram или сессия приложения. Иначе база открыта для спама.
  let telegramId: number | null = null;
  try {
    if (body.initData) telegramId = verifyInitData(body.initData, env('TELEGRAM_BOT_TOKEN'), 86400).user.id;
  } catch { /* проверим сессию ниже */ }
  // shortcut: без ограничения частоты; вошедший пользователь может слать много отчётов. Добавить лимит, если страница выйдет за пределы теста.
  if (!telegramId && !(await readSessionIfAny(req))) throw new HttpError(401, 'Нужен вход');
  const { error } = await db().from('mic_reports').insert({
    telegram_id: telegramId,
    platform: String(body.platform ?? '').slice(0, 40),
    tg_version: String(body.version ?? '').slice(0, 20),
    user_agent: req.headers.get('user-agent')?.slice(0, 300),
    result: JSON.stringify(body.result ?? {}).length > 8000 ? { truncated: true } : body.result ?? {},
  });
  if (error) throw error;
  return json({ ok: true });
});
