// POST { code, name? } — ребёнок без Telegram входит по семейной ссылке (PWA/веб).
import { handle, HttpError, joinFamily, json, loadMe, signSession } from './_lib/server';

export const POST = handle(async (req) => {
  const { code, name } = (await req.json()) as { code?: string; name?: string };
  if (!code) throw new HttpError(400, 'Нет кода');
  const uid = await joinFamily(code, null, name?.slice(0, 40));
  return json({ token: await signSession({ uid, role: 'child' }), ...(await loadMe(uid)) });
});
