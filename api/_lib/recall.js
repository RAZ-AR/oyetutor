// Проверка памяти: питомец путает выученное, ребёнок поправляет. Нейросеть здесь только слушает и сверяет с историей,
// все реплики питомца заготовлены в public/lessons.js.
import { asking, asksOf, CHECK_SAY, LESSONS, replying } from '../../public/lessons.js';
import { guard } from './check.js';
import { grade } from './lesson.js';
import { done, hasContacts, HttpError, lessonsOf, sign, sql, verify, voiced } from './server.js';
import { notify } from './telegram.js';

/** Можно ли сейчас отвечать на вопрос этой проверки. Дни считает телефон: сервер не знает его часового пояса. */
export function allowed(row, stage) {
  if (stage === 'before') return !Object.keys(row?.notes ?? {}).length;
  return stage === 'mix' ? !!row && !row.passed_at : !!row?.passed_at;
}

/** Новая запись и что сказать. Верный ответ не перезаписывается, со второй попытки — с подсказкой. sure — уверен ли ребёнок, если спросили. */
export function mark(old, ok, text, sure, now = new Date()) {
  if (old?.ok) return { entry: old, say: 'right', next: true };
  return { entry: { text, ok, ...(sure !== undefined && { sure }), ...(old && { hint: true }), at: now.toISOString() }, say: ok ? 'right' : old ? 'moveon' : 'wrong', next: ok || !!old };
}

/** c = { lesson, stage, question, ask?, skip?, held?, sure?, try? }. try — номер ответа с телефона: повтор после обрыва связи не считается второй ошибкой. ask — озвучить, как питомец путает, skip — ребёнок не помнит. text — что сказал ребёнок.
 *  Сказанное сначала только оценивается и уходит на телефон в held. Записывается оно, когда ребёнок ответил, уверен ли он: так ошибка распознавания не становится ошибкой ребёнка. */
export async function check(user, c, text, lang) {
  const lesson = Object.hasOwn(LESSONS, c.lesson) ? LESSONS[c.lesson] : null, row = (await lessonsOf(user))[c.lesson], before = c.stage === 'before';
  const asked = !lesson ? [] : before ? [lesson.before] : Object.hasOwn(lesson.checks, c.stage) ? asksOf(row, lesson, c.stage) : [];
  if (!Number.isInteger(c.question) || !asked.includes(c.question)) throw new HttpError(400, 'broken');
  const { [lang]: words } = lesson, fresh = c.question === words.questions.length;
  if (c.ask) return { voice: await voiced(user, before ? words.guess : asking(lang, words, c.question), lang) };

  const id = c.question + 1;
  if (!allowed(row, c.stage)) throw new HttpError(400, 'broken');
  const old = row?.checks[c.stage]?.[id], phrases = CHECK_SAY[lang], place = `${user.id}/${c.lesson}/${c.stage}/${id}`;
  let ok = false, keep = '';
  if (c.held) {
    const held = await verify(c.held, 'held').catch(() => ({})); // иначе старый билет выглядел бы как выход из аккаунта
    if (held.place !== place) throw new HttpError(400, 'broken');
    ({ ok, keep } = held);
  } else if (!c.skip) {
    const [right, out] = await Promise.all([
      grade({ ...words, questions: [...words.questions, words.talk] }, { [id]: { text, ...(fresh ? { sample: words.answers[c.question] } : !before && { claim: words.mixed[c.question] }) } }),
      // Беду ребёнка проверка заметит и здесь, а личное не попадёт в запись.
      guard({ text, history: [], lang, out: { text: phrases.before, learned: text, mood: 'calm', forget: [] } }),
    ]);
    if (out.text !== phrases.before) return { heard: text, lang, text: out.text, mood: out.mood, stop: true, voice: await voiced(user, out.text, lang) };
    ok = right.includes(id);
    keep = hasContacts(out.learned) ? '' : out.learned.slice(0, 200);
    // До урока отвечают наугад, поэтому об уверенности не спрашиваем и записываем сразу.
    if (!before) return { heard: text, lang, text: phrases.sure, mood: 'surprised', held: await sign({ place, ok, keep }, 'held', '1d'), voice: await voiced(user, phrases.sure, lang) };
  }
  // Повтор того же ответа отмечаем так, будто прежней отметки ещё не было.
  const again = !!c.try && old?.try === c.try, prior = again ? old.hint && {} : old;
  const { entry, say, next } = mark(before ? undefined : prior, ok, keep, c.held ? c.sure === true : undefined);
  const add = JSON.stringify({ [id]: entry === old ? old : { ...entry, ...(c.try && { try: String(c.try).slice(0, 40) }) } });
  // Записываем одним запросом: соседние проверки и ответы не теряются.
  await sql`insert into lessons (user_id, lesson, checks) values (${user.id}, ${c.lesson}, jsonb_build_object(${c.stage}::text, ${add}::jsonb))
    on conflict (user_id, lesson) do update set checks = lessons.checks || jsonb_build_object(${c.stage}::text, coalesce(lessons.checks -> ${c.stage}::text, '{}') || ${add}::jsonb)`;
  const lessons = await lessonsOf(user), answered = lessons[c.lesson].checks[c.stage];
  const over = asked.every((q) => answered[q + 1]), counted = over && (c.stage === 'd3' || c.stage === 'd14') && (!old || next) ? await done(user, c.stage) : {};
  if (c.stage === 'd14' && !old && over) await notify(user, 'd14', lesson[user.lang ?? lang].title);
  const reply = before ? phrases[c.skip ? 'unknown' : 'before'] : replying(lang, words, c.question, say);
  return { heard: text, lang, text: reply, mood: before ? 'surprised' : ok ? 'joy' : 'confused', next: before || next, lessons, ...counted, voice: await voiced(user, reply, lang) };
}
