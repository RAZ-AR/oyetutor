// POST { initData } из Mini App или { code, verifier } с сайта → { token, me }
import { body, clientId, env, handle, HttpError, profile, sign, sql } from './_lib/server.js';
import { exchangeCode, verifyInitData } from './_lib/telegram.js';

export const POST = handle(async (req) => {
  const { initData, code, verifier } = await body(req);
  let telegramId;
  try {
    telegramId = initData
      ? verifyInitData(String(initData), env('TELEGRAM_BOT_TOKEN'))
      : await exchangeCode({
        code: String(code), verifier: String(verifier), redirectUri: new URL(req.url).origin + '/auth/callback',
        clientId: clientId(), clientSecret: env('TELEGRAM_CLIENT_SECRET'),
      });
  } catch (e) {
    console.error(e);
    throw new HttpError(401, 'Не получилось войти через Telegram');
  }
  const [user] = await sql`
    insert into users (telegram_id) values (${telegramId})
    on conflict (telegram_id) do update set telegram_id = excluded.telegram_id returning *`;
  return Response.json({ token: await sign({ uid: user.id }, 'session', '30d'), me: await profile(user) });
});
