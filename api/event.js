// POST { name, lesson, ms } — на каком экране побывал ребёнок, а для reply — сколько ждал ответа питомца. Ни слов, ни голоса.
import { LESSONS } from '../public/lessons.js';
import { body, currentUser, handle, HttpError, sql } from './_lib/server.js';

const NAMES = ['choose', 'meet', 'guess', 'reply', 'open', 'story', 'teach', 'peek', 'report', 'nomic'];

export const POST = handle(async (req) => {
  const user = await currentUser(req), { name, lesson = null, ms = null } = await body(req);
  if (!user.consent_at) throw new HttpError(403, 'consent');
  if (!NAMES.includes(name) || (lesson !== null && !Object.hasOwn(LESSONS, lesson))) throw new HttpError(400, 'broken');
  if (ms !== null && !(Number.isInteger(ms) && ms >= 0 && ms < 1e6)) throw new HttpError(400, 'broken');
  await sql`insert into events (user_id, name, lesson, ms) values (${user.id}, ${name}, ${lesson}, ${ms})`;
  return Response.json({ ok: true });
});
