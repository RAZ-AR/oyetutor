// Начало входа с сайта: отправляет в Telegram. Возврат — на /auth/callback.
import { clientId, handle, HttpError } from './_lib/server.js';

export const GET = handle(async (req) => {
  const url = new URL(req.url);
  const state = url.searchParams.get('state');
  const challenge = url.searchParams.get('challenge');
  if (!state || !challenge) throw new HttpError(400, 'broken');
  return Response.redirect('https://oauth.telegram.org/auth?' + new URLSearchParams({
    client_id: clientId(), redirect_uri: url.origin + '/auth/callback', response_type: 'code', scope: 'openid telegram:bot_access', // второе разрешает боту написать первым
    state, code_challenge: challenge, code_challenge_method: 'S256',
  }), 302);
});
