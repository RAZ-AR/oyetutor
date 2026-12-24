// GET раз в день от Vercel Cron: напоминает взрослому об экзамене и проверках памяти. О каждом этапе пишем один раз.
import { timingSafeEqual } from 'node:crypto';
import { LESSONS, stageOf } from '../public/lessons.js';
import { env, handle, HttpError, sql } from './_lib/server.js';
import { notify } from './_lib/telegram.js';

/** О каком уроке напомнить: rows — уроки одного ребёнка. Одно сообщение в день, самое важное. */
export function due(rows, now = new Date()) {
  const all = rows.filter((r) => Object.hasOwn(LESSONS, r.lesson)).map((r) => ({ lesson: r.lesson, stage: stageOf(r, LESSONS[r.lesson], now), reminded: r.reminded }));
  return ['exam', 'd14', 'd3'].map((s) => all.find((r) => r.stage === s && r.reminded !== s)).find(Boolean);
}

export const GET = handle(async (req) => {
  const given = Buffer.from(req.headers.get('authorization') ?? ''), expected = Buffer.from(`Bearer ${env('CRON_SECRET')}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new HttpError(401, 'login');
  // shortcut: всех читаем разом и пишем по очереди, до нескольких сотен семей; дальше нужны порции.
  const rows = await sql`select u.id, u.telegram_id, u.lang, u.remind, l.lesson, l.notes, l.checks, l.started_at, l.tried_at, l.passed_at, l.reminded
    from users u join lessons l on l.user_id = u.id where u.remind and l.reminded is distinct from 'd14'`;
  let sent = 0;
  for (const mine of Object.values(Object.groupBy(rows, (r) => r.id))) {
    const what = due(mine);
    if (!what) continue;
    // Сначала отмечаем, потом пишем: при повторном запуске семья не получит то же самое дважды.
    const [fresh] = await sql`update lessons set reminded = ${what.stage} where user_id = ${mine[0].id} and lesson = ${what.lesson} and reminded is distinct from ${what.stage} returning lesson`;
    if (!fresh) continue;
    await notify(mine[0], what.stage === 'd14' ? 'due14' : what.stage, LESSONS[what.lesson][mine[0].lang ?? 'en'].title);
    sent++;
  }
  return Response.json({ sent });
});
