import { SignJWT, jwtVerify } from 'jose';
import { neon } from '@neondatabase/serverless';
import { petId } from '../../public/pets.js';

export const APP_URL = 'https://oyetutor.vercel.app';

export function env(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Не задана переменная окружения ${name}`);
  return v;
}

/** Client ID для Log In With Telegram — id бота, то есть часть токена до двоеточия. */
export const clientId = () => env('TELEGRAM_BOT_TOKEN').split(':')[0];

export const sql = (strings, ...values) => neon(env('DATABASE_URL'))(strings, ...values);

export class HttpError extends Error {
  /** code — ключ из errors в public/lang: слова на нужном языке подставит телефон. */
  constructor(status, code) { super(code); this.status = status; }
}

/** HttpError уходит клиенту как есть, остальное — 500 без подробностей. */
export const handle = (fn) => async (req) => {
  try {
    return await fn(req);
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: 'broken' }, { status: 500 });
  }
};

export const body = (req) => req.json().then((b) => {
  if (b === null || typeof b !== 'object') throw 0;
  return b;
}).catch(() => { throw new HttpError(400, 'broken'); });

const key = () => new TextEncoder().encode(env('SESSION_SECRET'));

/** aud разделяет сессию и разовый билет на озвучку: одно нельзя подставить вместо другого. */
export const sign = (payload, aud, ttl) =>
  new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setAudience(aud).setIssuedAt().setExpirationTime(ttl).sign(key());

export const verify = (token, audience) =>
  jwtVerify(token ?? '', key(), { audience }).then((r) => r.payload, () => { throw new HttpError(401, 'login'); });

export async function currentUser(req) {
  const { uid } = await verify(req.headers.get('authorization')?.replace(/^Bearer /, ''), 'session');
  const [user] = await sql`select * from users where id = ${uid}`;
  if (!user) throw new HttpError(401, 'login');
  return user;
}

/** Страховка к правилу в подсказке: почта, телефон и ссылки в записи не попадают. Имена и адреса держит только подсказка. */
export const hasContacts = (s) => /@|https?:|www\.|(?:\d[\s().+-]*){10}/i.test(s);

/** Билет на озвучку: действует один раз и только последний. */
export async function voiced(user, say, lang) {
  const ticket = crypto.randomUUID();
  await sql`update users set voice = ${ticket} where id = ${user.id}`;
  return sign({ say, ticket, lang }, 'voice', '5m');
}

export const factsOf = (user) => sql`select id::int, text from facts where user_id = ${user.id} order by id desc limit 500`;

export const lessonsOf = async (user) =>
  Object.fromEntries((await sql`select lesson, notes, checks, started_at, tried_at, passed_at from lessons where user_id = ${user.id}`).map(({ lesson, ...row }) => [lesson, row]));

export const daysOf = async (user) => (await sql`select day::text as day from sessions where user_id = ${user.id} order by day`).map((r) => r.day);

/** Занятие закончено. В день засчитывается одно, день — по часам семьи. talk — рассказ о своём: нужны две новые мысли за день.
 *  → { days }, если засчитано сейчас, иначе {}. */
export async function done(user, kind) {
  const dayOf = (d) => new Date(d).toLocaleDateString('sv', { timeZone: user.tz }), today = dayOf(Date.now());
  if (kind === 'talk') {
    const fresh = await sql`select created_at from facts where user_id = ${user.id} and created_at > now() - interval '1 day'`;
    if (fresh.filter((f) => dayOf(f.created_at) === today).length < 2) return {};
  }
  const [added] = await sql`insert into sessions (user_id, day, kind) values (${user.id}, ${today}, ${kind}) on conflict do nothing returning day::text as day`;
  return added ? { days: await daysOf(user) } : {};
}

/** С какого дня можно взять другого питомца. null — уже можно. Первый выбор сменой не считается, поэтому pet_at пуст. */
export function petNext(u, now = new Date()) {
  if (!u.pet_at || u.pet_free) return null;
  const next = new Date(u.pet_at);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return next > now ? next : null;
}

export const profile = async (u) =>
  ({ consent: !!u.consent_at, age: u.age, mic: u.mic, remind: u.remind, lang: u.lang, childLang: u.child_lang ?? u.lang, pet: petId(u.pet), petNext: petNext(u), petFree: !!u.pet_free, name: u.pet_name, look: u.look, gifts: u.gifts, plan: u.plan, days: await daysOf(u), facts: await factsOf(u), lessons: await lessonsOf(u) });
