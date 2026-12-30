// POST { audio: base64 WAV } или { text } + history, lang → { heard, text, mood, learned, facts, voice, lang } + days, если этим засчитано занятие
// lang в запросе — язык разговора до этого, в ответе — на каком языке говорит ребёнок: на нём отвечает и питомец
// + lesson: урок, part: до какого абзаца ребёнок его узнал, тогда записи идут в урок, а не в тетрадь, и в ответе есть lessons. { exam: урок, lang, try } → экзамен, см. _lib/lesson.js. try — номер попытки: повтор после обрыва связи не считается новой
// { check: { lesson, stage, question } } → ребёнок поправляет питомца, см. _lib/recall.js
// Голос и переписку не сохраняем: историю последних реплик держит сам телефон.
import { body, currentUser, done, factsOf, handle, hasContacts, HttpError, lessonsOf, sql, voiced } from './_lib/server.js';
import { guard } from './_lib/check.js';
import { exam, keepAsking, newNotes, openLesson, saveNotes } from './_lib/lesson.js';
import { answer, hear } from './_lib/pet.js';
import { check } from './_lib/recall.js';
import { langOf, pickLang } from '../public/lang.js';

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
  let lang = pickLang([b.lang ?? 'ru']); // приложение, открытое до обновления, язык не присылает
  if (b.exam) return exam(user, String(b.exam), lang, b.try);
  if (b.check?.ask || b.check?.skip || b.check?.held) return check(user, b.check, '', lang);
  let text = String(b.text ?? '').trim();
  if (b.audio) ({ text, lang } = await hear(Buffer.from(String(b.audio), 'base64'), lang));
  else lang = langOf(text, lang);
  text = text.slice(0, 2000);
  if (!text) return { heard: '' };
  if (b.check) return check(user, b.check, text, lang);

  const facts = await factsOf(user), lesson = await openLesson(user, b.lesson, lang, Number.isInteger(b.part) ? b.part : undefined);
  const history = cleanHistory(b.history);
  const out = await guard({ text, history, lang, out: await answer({ user, facts: facts.slice(0, 80), history, text, lang, lesson }) });
  // Проверка стирает learned, когда запись хранить нельзя: тогда не храним и записи урока.
  const notes = lesson && out.learned ? newNotes(lesson, out.notes).filter((n) => !hasContacts(n.text)) : [];
  await saveNotes(user, lesson?.id, notes, lang);
  let learned = lesson ? '' : out.learned.trim().slice(0, 300);
  if (hasContacts(learned)) learned = '', out.forget = []; // новую мысль не храним, значит и старую, которую она исправляла, не стираем
  // Одним запросом: исправленная мысль не пропадёт без замены из-за сбоя, а повтор не откроет награду.
  const [saved] = learned || out.forget.length ? await sql`
    with gone as (delete from facts where user_id = ${user.id} and id = any(${out.forget}::bigint[]))
    insert into facts (user_id, text) select ${user.id}::uuid, ${learned}::text
    where ${learned}::text <> '' and not exists (
      select 1 from facts where user_id = ${user.id} and lower(text) = lower(${learned}::text) and id <> all(${out.forget}::bigint[]))
    returning id` : [];

  // Объяснены все части урока или две мысли о своём: занятие засчитано.
  const whole = lesson && lesson.questions.every((_, i) => lesson.notes[i + 1] || notes.some((n) => n.question === i + 1));
  const counted = whole ? await done(user, 'lesson') : saved && learned ? await done(user, 'talk') : {};

  const say = (lesson ? keepAsking(lesson, notes, out.text, lang) : out.text).slice(0, 400);
  return {
    heard: text, lang, text: say, mood: out.mood, learned: saved ? learned : '',
    facts: saved || out.forget.length ? await factsOf(user) : facts, ...(lesson && { lessons: await lessonsOf(user) }),
    voice: await voiced(user, say, lang), ...counted,
  };
}
