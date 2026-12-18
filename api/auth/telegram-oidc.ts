// POST { code, codeVerifier, redirectUri } — вход в PWA через «Log In With Telegram» (OIDC + PKCE).
import { exchangeOidcCode } from '../_lib/telegram.js';
import { env, handle, HttpError, json, loadMe, signSession, telegramClientId, upsertTelegramUser } from '../_lib/server.js';

export const POST = handle(async (req) => {
  const { code, codeVerifier, redirectUri } = (await req.json()) as Record<string, string | undefined>;
  if (!code || !codeVerifier || !redirectUri) throw new HttpError(400, 'Нет code/codeVerifier/redirectUri');
  // redirect_uri всё равно сверяет Telegram со списком в BotFather; здесь — только свой домен.
  if (new URL(redirectUri).host !== new URL(req.url).host) throw new HttpError(400, 'Чужой redirectUri');
  let tgUser;
  try {
    tgUser = await exchangeOidcCode({
      code, codeVerifier, redirectUri,
      clientId: telegramClientId(), clientSecret: env('TELEGRAM_CLIENT_SECRET'),
    });
  } catch (e) {
    throw new HttpError(401, (e as Error).message);
  }
  const user = await upsertTelegramUser(tgUser);
  const me = await loadMe(user.id);
  return json({ token: await signSession({ uid: user.id, role: me.user!.role }), ...me });
});
