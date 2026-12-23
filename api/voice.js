// POST { voice } → WAV. Озвучивает только подписанные реплики питомца, каждую один раз: повторы тратили бы сервер мимо лимита.
import { body, currentUser, handle, HttpError, sql, verify } from './_lib/server.js';
import { speak } from './_lib/voice.js';

export const POST = handle(async (req) => {
  const user = await currentUser(req);
  const { say, ticket } = await verify((await body(req)).voice, 'voice');
  const [fresh] = await sql`update users set voice = null where id = ${user.id} and voice = ${ticket} returning id`;
  if (!fresh) throw new HttpError(409, 'Эта реплика уже озвучена');
  return new Response(speak(say, user.pet), { headers: { 'content-type': 'audio/wav' } });
});
