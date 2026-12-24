// POST { audio: base64 WAV } или { text } + history, lang → { heard, text, mood, learned, facts, voice }
// + lesson: урок, тогда записи идут в урок, а не в тетрадь, и в ответе есть lessons. { exam: урок, lang } → экзамен, см. _lib/lesson.js
// Голос и переписку не сохраняем: историю последних реплик держит сам телефон.
import { body, currentUser, factsOf, handle, HttpError, lessonsOf, sign, sql } from './_lib/server.js';
import { guard } from './_lib/check.js';
import { exam, keepAsking, newNotes, openLesson, saveNotes } from './_lib/lesson.js';
import { answer, hear } from './_lib/pet.js';
import { pickLang } from '../public/lang.js';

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

/** Страховка к правилу в подсказке: почта, телефон и ссылки в тетрадь не попадают. Имена и адреса держит только подсказка. */
export const hasContacts = (s) => /@|https?:|www\.|(?:\d[\s().+-]*){10}/i.test(s);

export const POST = handle(async (req) => {
  const user = await currentUser(req);
  if (!user.consent_at || !user.pet) throw new HttpError(403, 'consent');
  const b = await body(req);
  if (b.audio && !user.mic) throw new HttpError(403, 'mic');

  const [{ total }] = await sql`select coalesce(sum(used), 0)::int as total from users where day = current_date`;
  const [allowed] = total < PER_DAY ? await sql`
    update users set used = case when day = current_date then used + 1 else 1 end, day = current_date
    where id = ${user.id} and (day is distinct from current_date or used < ${PER_USER}) returning id` : [];
  if (!allowed) throw new HttpError(429, 'limit');

  try {
    return Response.json(await talk(user, b));
  } catch (e) {
    // Сбой не съедает дневной лимит ребёнка.
    await sql`update users set used = greatest(used - 1, 0) where id = ${user.id} and day = current_date`;
    throw e;
  }
});

async function talk(user, b) {
  const lang = pickLang([b.lang ?? 'ru']); // приложение, открытое до обновления, язык не присылает
  if (b.exam) return exam(user, String(b.exam), lang);
  const text = (b.audio ? await hear(Buffer.from(String(b.audio), 'base64'), lang) : String(b.text ?? '').trim()).slice(0, 2000);
  if (!text) return { heard: '' };

  const facts = await factsOf(user), lesson = await openLesson(user, b.lesson, lang);
  const history = cleanHistory(b.history);
  const out = await guard({ text, history, lang, out: await answer({ user, facts: facts.slice(0, 80), history, text, lang, lesson }) });
  // Проверка стирает learned, когда запись хранить нельзя: тогда не храним и записи урока.
  const notes = lesson && out.learned ? newNotes(lesson, out.notes).filter((n) => !hasContacts(n.text)) : [];
  await saveNotes(user, lesson?.id, notes);
  let learned = lesson ? '' : out.learned.trim().slice(0, 300);
  if (hasContacts(learned)) learned = '';
  // Одним запросом: исправленная мысль не пропадёт без замены из-за сбоя, а повтор не откроет награду.
  const [saved] = learned || out.forget.length ? await sql`
    with gone as (delete from facts where user_id = ${user.id} and id = any(${out.forget}::bigint[]))
    insert into facts (user_id, text) select ${user.id}::uuid, ${learned}::text
    where ${learned}::text <> '' and not exists (
      select 1 from facts where user_id = ${user.id} and lower(text) = lower(${learned}::text) and id <> all(${out.forget}::bigint[]))
    returning id` : [];

  const say = (lesson ? keepAsking(lesson, notes, out.text) : out.text).slice(0, 400), ticket = crypto.randomUUID();
  await sql`update users set voice = ${ticket} where id = ${user.id}`;
  return {
    heard: text, text: say, mood: out.mood, learned: saved ? learned : '',
    facts: saved || out.forget.length ? await factsOf(user) : facts, ...(lesson && { lessons: await lessonsOf(user) }),
    voice: await sign({ say, ticket, lang }, 'voice', '5m'),
  };
}
