// Проверка памяти: питомец путает выученное, ребёнок поправляет. Нейросеть здесь только слушает и сверяет с историей,
// все реплики питомца заготовлены в public/lessons.js.
import { CHECK_SAY, LESSONS } from '../../public/lessons.js';
import { guard } from './check.js';
import { grade } from './lesson.js';
import { hasContacts, HttpError, lessonsOf, sql, voiced } from './server.js';
import { notify } from './telegram.js';

/** Можно ли сейчас отвечать на вопрос этой проверки. Дни считает телефон: сервер не знает его часового пояса. */
export function allowed(row, stage) {
  if (stage === 'before') return !Object.keys(row?.notes ?? {}).length;
  return stage === 'mix' ? !!row && !row.passed_at : !!row?.passed_at;
}

/** Новая запись и что сказать. Верный ответ не перезаписывается, со второй попытки — с подсказкой. */
export function mark(old, ok, text, now = new Date()) {
  if (old?.ok) return { entry: old, say: 'right', next: true };
  return { entry: { text, ok, ...(old && { hint: true }), at: now.toISOString() }, say: ok ? 'right' : old ? 'moveon' : 'wrong', next: ok || !!old };
}

/** c = { lesson, stage, question, ask?, skip? }. ask — озвучить, как питомец путает, skip — ребёнок не помнит. text — что сказал ребёнок. */
export async function check(user, c, text, lang) {
  const lesson = Object.hasOwn(LESSONS, c.lesson) ? LESSONS[c.lesson] : null, before = c.stage === 'before';
  const asked = !lesson ? [] : before ? [lesson.before] : Object.hasOwn(lesson.checks, c.stage) ? lesson.checks[c.stage] : [];
  if (!Number.isInteger(c.question) || !asked.includes(c.question)) throw new HttpError(400, 'broken');
  const { [lang]: words } = lesson, mixed = words.mixed[c.question];
  if (c.ask) return { voice: await voiced(user, before ? words.questions[c.question] : `${mixed} ${CHECK_SAY[lang].isIt}`, lang) };

  const row = (await lessonsOf(user))[c.lesson], id = c.question + 1;
  if (!allowed(row, c.stage)) throw new HttpError(400, 'broken');
  const old = row?.checks[c.stage]?.[id], phrases = CHECK_SAY[lang];
  let ok = false, keep = '';
  if (!c.skip) {
    const [right, out] = await Promise.all([
      grade(words, { [id]: { text, ...(!before && { claim: mixed }) } }),
      // Беду ребёнка проверка заметит и здесь, а личное не попадёт в запись.
      guard({ text, history: [], lang, out: { text: phrases.before, learned: text, mood: 'calm', forget: [] } }),
    ]);
    if (out.text !== phrases.before) return { heard: text, text: out.text, mood: out.mood, stop: true, voice: await voiced(user, out.text, lang) };
    ok = right.includes(id);
    keep = hasContacts(out.learned) ? '' : out.learned.slice(0, 200);
  }
  const { entry, say, next } = before && old ? { entry: old, next: true } : mark(old, ok, keep);
  const add = JSON.stringify({ [id]: entry });
  // Записываем одним запросом: соседние проверки и ответы не теряются.
  await sql`insert into lessons (user_id, lesson, checks) values (${user.id}, ${c.lesson}, jsonb_build_object(${c.stage}::text, ${add}::jsonb))
    on conflict (user_id, lesson) do update set checks = lessons.checks || jsonb_build_object(${c.stage}::text, coalesce(lessons.checks -> ${c.stage}::text, '{}') || ${add}::jsonb)`;
  const lessons = await lessonsOf(user), answered = lessons[c.lesson].checks[c.stage];
  if (c.stage === 'd14' && !old && asked.every((q) => answered[q + 1])) await notify(user, 'd14', words.title);
  const reply = phrases[before ? 'before' : say];
  return { heard: text, text: reply, mood: before ? 'surprised' : ok ? 'joy' : 'confused', next: before || next, lessons, voice: await voiced(user, reply, lang) };
}
