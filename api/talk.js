// POST { audio: base64 WAV } или { text } + history → { heard, text, mood, learned, facts, voice }
// Голос и переписку не сохраняем: историю последних реплик держит сам телефон.
import { body, currentUser, factsOf, handle, HttpError, sign, sql } from './_lib/server.js';
import { answer, hear } from './_lib/pet.js';

const PER_USER = 150;
const PER_DAY = 2000; // потолок расходов на всю альфу

/** Последние реплики чата от клиента: только нужные поля, ограниченной длины, начиная с реплики ребёнка. */
export function cleanHistory(raw) {
  const turns = (Array.isArray(raw) ? raw : []).slice(-8)
    .filter((t) => (t?.role === 'user' || t?.role === 'assistant') && typeof t.content === 'string' && t.content)
    .map((t) => ({ role: t.role, content: t.content.slice(0, 1000) }));
  while (turns[0]?.role === 'assistant') turns.shift();
  return turns;
}

export const POST = handle(async (req) => {
  const user = await currentUser(req);
  if (!user.consent_at || !user.pet) throw new HttpError(403, 'Сначала нужно согласие взрослого');
  const b = await body(req);
  if (b.audio && !user.mic) throw new HttpError(403, 'Взрослый не разрешил микрофон');

  const [{ total }] = await sql`select coalesce(sum(used), 0)::int as total from users where day = current_date`;
  const [allowed] = total < PER_DAY ? await sql`
    update users set used = case when day = current_date then used + 1 else 1 end, day = current_date
    where id = ${user.id} and (day is distinct from current_date or used < ${PER_USER}) returning id` : [];
  if (!allowed) throw new HttpError(429, 'На сегодня хватит, пора отдохнуть. Приходи завтра!');

  const text = (b.audio ? await hear(Buffer.from(String(b.audio), 'base64')) : String(b.text ?? '').trim()).slice(0, 2000);
  if (!text) return Response.json({ heard: '' });

  const facts = await factsOf(user);
  const out = await answer({ user, facts: facts.slice(0, 80), history: cleanHistory(b.history), text });
  if (out.forget.length) await sql`delete from facts where user_id = ${user.id} and id = any(${out.forget})`;
  const learned = out.learned.trim().slice(0, 300);
  if (learned) await sql`insert into facts (user_id, text) values (${user.id}, ${learned})`;

  const say = out.text.slice(0, 400);
  return Response.json({
    heard: text, text: say, mood: out.mood, learned,
    facts: learned || out.forget.length ? await factsOf(user) : facts,
    voice: await sign({ say }, 'voice', '5m'),
  });
});
