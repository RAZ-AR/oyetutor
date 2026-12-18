// POST { code, name? } — ребёнок без Telegram входит по семейной ссылке (PWA/веб).
// Повторный вход с того же браузера переиспользует аккаунт, а не создаёт новый.
import { handle, HttpError, joinFamily, json, loadMe, readSessionIfAny, signSession } from './_lib/server.js';

export const POST = handle(async (req) => {
  const { code, name } = (await req.json()) as { code?: string; name?: string };
  if (!code) throw new HttpError(400, 'Нет кода');
  const s = await readSessionIfAny(req);
  const uid = await joinFamily(code, s ? { id: s.uid } : null, name?.slice(0, 40));
  return json({ token: await signSession({ uid, role: 'child' }), ...(await loadMe(uid)) });
});
