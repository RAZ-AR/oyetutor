// Проверка входа через Telegram. Только серверный код: здесь секреты бота.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export type TgUser = { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string };

/**
 * Mini App: проверяет подпись initData (HMAC-SHA256, ключ = HMAC("WebAppData", botToken)).
 * Возвращает пользователя и start_param или бросает ошибку.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function verifyInitData(initData: string, botToken: string, maxAgeSec = 3600, now = Date.now() / 1000) {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) throw new Error('initData: нет hash');
  params.delete('hash');
  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(dataCheckString).digest();
  const given = Buffer.from(hash, 'hex');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error('initData: неверная подпись');

  const authDate = Number(params.get('auth_date'));
  if (!authDate || now - authDate > maxAgeSec) throw new Error('initData: устарели');

  const user = JSON.parse(params.get('user') ?? 'null') as TgUser | null;
  if (!user?.id) throw new Error('initData: нет user');
  return { user, startParam: params.get('start_param') ?? undefined };
}

const JWKS = createRemoteJWKSet(new URL('https://oauth.telegram.org/.well-known/jwks.json'));

/**
 * PWA/сайт: «Log In With Telegram» (OpenID Connect + PKCE).
 * Меняет code на id_token и проверяет его подпись по JWKS Telegram.
 * https://core.telegram.org/bots/telegram-login
 */
export async function exchangeOidcCode(opts: {
  code: string; codeVerifier: string; redirectUri: string; clientId: string; clientSecret: string;
}): Promise<TgUser> {
  const res = await fetch('https://oauth.telegram.org/token', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      authorization: 'Basic ' + Buffer.from(`${opts.clientId}:${opts.clientSecret}`).toString('base64'),
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: opts.code,
      redirect_uri: opts.redirectUri,
      client_id: opts.clientId,
      code_verifier: opts.codeVerifier,
    }),
  });
  if (!res.ok) throw new Error(`oidc token: HTTP ${res.status}`);
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) throw new Error('oidc: нет id_token');

  const { payload } = await jwtVerify(id_token, JWKS, { issuer: 'https://oauth.telegram.org', audience: opts.clientId });
  const id = Number(payload.id ?? payload.sub);
  if (!id) throw new Error('oidc: нет id пользователя');
  return {
    id,
    first_name: (payload.given_name ?? payload.name) as string | undefined,
    last_name: payload.family_name as string | undefined,
    username: payload.preferred_username as string | undefined,
  };
}
