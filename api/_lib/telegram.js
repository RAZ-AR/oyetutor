import { createHmac, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';

/** Mini App: проверяет подпись initData и возвращает Telegram id. https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
export function verifyInitData(initData, botToken, now = Date.now() / 1000) {
  const params = new URLSearchParams(initData);
  const given = Buffer.from(params.get('hash') ?? '', 'hex');
  params.delete('hash');
  const check = [...params].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(check).digest();
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error('initData: неверная подпись');
  const age = now - Number(params.get('auth_date'));
  if (!(age < 86400)) throw new Error('initData: устарели');
  const id = JSON.parse(params.get('user') ?? 'null')?.id;
  if (!Number.isSafeInteger(id)) throw new Error('initData: нет user');
  return id;
}

const JWKS = createRemoteJWKSet(new URL('https://oauth.telegram.org/.well-known/jwks.json'));

/** Сайт и PWA: меняет code из Log In With Telegram на id_token и возвращает Telegram id. https://core.telegram.org/bots/telegram-login */
export async function exchangeCode({ code, verifier, redirectUri, clientId, clientSecret }) {
  const res = await fetch('https://oauth.telegram.org/token', {
    method: 'POST',
    headers: { authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64') },
    body: new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: clientId, code_verifier: verifier,
    }),
  });
  if (!res.ok) throw new Error(`oidc token: HTTP ${res.status}`);
  const { payload } = await jwtVerify((await res.json()).id_token, JWKS, { issuer: 'https://oauth.telegram.org', audience: clientId });
  const id = Number(payload.id ?? payload.sub);
  if (!Number.isSafeInteger(id)) throw new Error('oidc: нет id');
  return id;
}
