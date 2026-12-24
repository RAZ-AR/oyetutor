// POST { name, lesson } — на каком экране побывал ребёнок. Ни слов, ни голоса.
import { LESSONS } from '../public/lessons.js';
import { body, currentUser, handle, HttpError, sql } from './_lib/server.js';

const NAMES = ['open', 'story', 'teach', 'peek', 'report', 'nomic'];

export const POST = handle(async (req) => {
  const user = await currentUser(req), { name, lesson = null } = await body(req);
  if (!user.consent_at) throw new HttpError(403, 'consent');
  if (!NAMES.includes(name) || (lesson !== null && !Object.hasOwn(LESSONS, lesson))) throw new HttpError(400, 'broken');
  await sql`insert into events (user_id, name, lesson) values (${user.id}, ${name}, ${lesson})`;
  return Response.json({ ok: true });
});
