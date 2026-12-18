// GET ?redirect_uri&state&code_challenge — начало входа в PWA. Client ID подставляет сервер,
// чтобы его не нужно было вшивать в веб-билд.
import { env, handle, HttpError, telegramClientId } from '../_lib/server.js';

export const GET = handle(async (req) => {
  const url = new URL(req.url);
  const q = url.searchParams;
  const redirectUri = q.get('redirect_uri') ?? '';
  if (new URL(redirectUri, url).host !== url.host) throw new HttpError(400, 'Чужой redirect_uri');
  const params = new URLSearchParams({
    client_id: telegramClientId(),
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid profile',
    state: q.get('state') ?? '',
    code_challenge: q.get('code_challenge') ?? '',
    code_challenge_method: 'S256',
  });
  env('TELEGRAM_CLIENT_SECRET'); // без секрета второй шаг всё равно упадёт — лучше сразу
  return Response.redirect(`https://oauth.telegram.org/auth?${params}`, 302);
});
