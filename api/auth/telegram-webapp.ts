// POST { initData } — вход из Telegram Mini App.
// start_param вида join_<код> — ребёнок открыл семейную ссылку.
import { verifyInitData } from '../_lib/telegram.js';
import { env, handle, HttpError, joinFamily, json, loadMe, signSession, upsertTelegramUser } from '../_lib/server.js';

export const POST = handle(async (req) => {
  const { initData } = (await req.json()) as { initData?: string };
  if (!initData) throw new HttpError(400, 'Нет initData');
  let tg;
  try {
    tg = verifyInitData(initData, env('TELEGRAM_BOT_TOKEN'));
  } catch (e) {
    throw new HttpError(401, (e as Error).message);
  }
  const user = await upsertTelegramUser(tg.user);
  const code = tg.startParam?.startsWith('join_') ? tg.startParam.slice(5) : undefined;
  if (code) {
    // Взрослый, уже состоящий в другой семье, просто входит; остальные ошибки ссылки показываем.
    try { await joinFamily(code, user); } catch (e) { if (!(e instanceof HttpError && e.status === 409)) throw e; } // 409 = только «уже в другой семье»
  }
  const me = await loadMe(user.id);
  const token = await signSession({ uid: user.id, role: me.user!.role });
  return json({ token, ...me });
});
