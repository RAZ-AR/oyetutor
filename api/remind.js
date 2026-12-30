// GET раз в час от Vercel Schedules: в дни занятий, в 17 часов по местному времени семьи, питомец пишет об уроке или зовёт позаниматься.
import { timingSafeEqual } from 'node:crypto';
import { daysSince, LESSONS, stageOf } from '../public/lessons.js';
import { env, handle, HttpError, sql } from './_lib/server.js';
import { notify } from './_lib/telegram.js';

const HOUR = 17;
/** Через сколько дней без ребёнка питомец перестаёт писать, пока ребёнок не вернётся. */
const QUIET = 14;

/** О каком уроке напомнить: rows — уроки одного ребёнка. Одно сообщение в день, самое важное. */
export function due(rows, now = new Date()) {
  const all = rows.filter((r) => Object.hasOwn(LESSONS, r.lesson)).map((r) => ({ lesson: r.lesson, stage: stageOf(r, LESSONS[r.lesson], now), reminded: r.reminded }));
  return ['exam', 'd14', 'd3'].map((s) => all.find((r) => r.stage === s && r.reminded !== s)).find(Boolean);
}

/** Время на часах семьи, чтобы дни считались так же, как на их телефоне. */
const local = (d, tz) => new Date(new Date(d).toLocaleString('sv', { timeZone: tz }));

/** Что написать семье сейчас. rows — уроки одного ребёнка или одна строка без урока. */
export function pick(rows, now = new Date()) {
  const [{ tz, plan, opened, consent_at }] = rows, here = local(now, tz);
  if (here.getHours() !== HOUR || !plan.includes(here.getDay() || 7)) return;
  const what = due(rows.map((r) => ({ ...r, started_at: local(r.started_at, tz), passed_at: r.passed_at && local(r.passed_at, tz) })), here);
  if (what) return { kind: what.stage === 'd14' ? 'due14' : what.stage, ...what };
  // Сегодня уже заходил — не зовём.
  const gone = daysSince(local(opened ?? consent_at, tz), here);
  if (gone >= 1 && gone <= QUIET) return { kind: gone <= 3 ? 'news' : gone <= 7 ? 'how' : 'hi' };
}

export const GET = handle(async (req) => {
  const given = Buffer.from(req.headers.get('authorization') ?? ''), expected = Buffer.from(`Bearer ${env('CRON_SECRET')}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new HttpError(401, 'login');
  // shortcut: всех читаем разом и пишем по очереди, до нескольких сотен семей; дальше нужны порции.
  const rows = await sql`select u.id, u.telegram_id, u.lang, u.remind, u.tz, u.plan, u.pet_name, u.consent_at, l.lesson, l.notes, l.checks, l.started_at, l.tried_at, l.passed_at, l.reminded,
      (select max(created_at) from events where user_id = u.id and name = 'open') as opened
    from users u left join lessons l on l.user_id = u.id where u.remind and u.pet is not null`;
  let sent = 0;
  for (const mine of Object.values(Object.groupBy(rows, (r) => r.id))) {
    const what = pick(mine);
    if (!what) continue;
    // Сначала отмечаем, потом пишем: при повторном запуске семья не получит то же самое дважды.
    const [fresh] = await sql`update users set wrote_at = now() where id = ${mine[0].id} and remind and (wrote_at is null or wrote_at < now() - interval '20 hours') returning id`;
    if (!fresh) continue;
    if (what.lesson) await sql`update lessons set reminded = ${what.stage} where user_id = ${mine[0].id} and lesson = ${what.lesson}`;
    await notify(mine[0], what.kind, what.lesson ? LESSONS[what.lesson][mine[0].lang ?? 'en'].title : Math.floor(Date.now() / 864e5));
    sent++;
  }
  return Response.json({ sent });
});
