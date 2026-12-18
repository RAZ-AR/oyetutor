// Общее для API: env, сессия (JWT), база Neon, ответы.
import { SignJWT, jwtVerify } from 'jose';
import { neon } from '@neondatabase/serverless';
import type { TgUser } from './telegram.js';

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Не задана переменная окружения ${name}`);
  return v;
}

/** Client ID для Log In With Telegram — это id бота, то есть часть токена до двоеточия. */
export const telegramClientId = () => process.env.TELEGRAM_CLIENT_ID || env('TELEGRAM_BOT_TOKEN').split(':')[0];

/** SQL-запрос к Neon по HTTP: sql`select ... where id = ${id}` (параметры экранируются драйвером). */
export const sql = (strings: TemplateStringsArray, ...values: unknown[]) =>
  neon(env('DATABASE_URL'))(strings, ...values) as Promise<Record<string, any>[]>;

const key = () => new TextEncoder().encode(env('SESSION_SECRET'));

export type Session = { uid: string; role: 'parent' | 'child' };

export const signSession = (s: Session) =>
  new SignJWT(s).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('30d').sign(key());

export async function readSession(req: Request): Promise<Session> {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) throw new HttpError(401, 'Нужен вход');
  let uid: string;
  try {
    uid = (await jwtVerify(token, key())).payload.uid as string;
  } catch {
    throw new HttpError(401, 'Сессия истекла');
  }
  // Роль берём из базы, а не из токена: после входа по семейной ссылке она меняется.
  const [u] = await sql`select role from users where id = ${uid}`;
  if (!u) throw new HttpError(401, 'Аккаунт не найден');
  return { uid, role: u.role as Session['role'] };
}

/** Сессия, если она есть и действительна; иначе null. */
export const readSessionIfAny = (req: Request) => readSession(req).catch((e) => {
  if (e instanceof HttpError && e.status === 401) return null;
  throw e;
});

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const json = (data: unknown, status = 200) => Response.json(data, { status });

/** Оборачивает обработчик: HttpError → её код, остальное → 500 без деталей наружу. */
export const handle = (fn: (req: Request) => Promise<Response>) => async (req: Request) => {
  try {
    return await fn(req);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Ошибка сервера' }, 500);
  }
};

/** Находит или создаёт пользователя по Telegram id. Новый пользователь Telegram по умолчанию — родитель. */
export async function upsertTelegramUser(tg: TgUser, role: Session['role'] = 'parent') {
  const name = [tg.first_name, tg.last_name].filter(Boolean).join(' ') || tg.username || null;
  // on conflict ... do update — чтобы получить существующую запись и при параллельном первом входе.
  const [u] = await sql`
    insert into users (telegram_id, role, display_name) values (${tg.id}, ${role}, ${name})
    on conflict (telegram_id) do update set telegram_id = excluded.telegram_id
    returning id, role`;
  return u as { id: string; role: Session['role'] };
}

/** Профиль для клиента: кто я, моя семья, действующее согласие, код приглашения (только родителю). */
export async function loadMe(uid: string) {
  const [user] = await sql`select id, role, display_name from users where id = ${uid}`;
  const [f] = await sql`
    select f.id, f.invite_code from family_members m join families f on f.id = m.family_id where m.user_id = ${uid}`;
  if (!f) return { user: user ?? null, family: null, consent: null };
  const [consent] = await sql`
    select child_name, child_birth_year, decisions, consent_version, granted_at from parent_consents
    where family_id = ${f.id} and revoked_at is null order by granted_at desc limit 1`;
  return { user, family: user.role === 'parent' ? f : { id: f.id }, consent: consent ?? null };
}

// shortcut: один ребёнок на семью — ссылка одноразовая, согласие относится к этому ребёнку. Братьям и сёстрам нужен отдельный слот с собственным согласием.
const MAX_CHILDREN = 1;

const JOIN_ERRORS: Record<string, HttpError> = {
  invite_not_found: new HttpError(404, 'Ссылка недействительна'),
  other_family: new HttpError(409, 'Этот аккаунт уже в другой семье'),
  family_full: new HttpError(403, 'По этой ссылке уже вошёл ребёнок. Попросите у родителя новую'),
};

/**
 * Ребёнок входит в семью по коду из семейной ссылки (атомарно, функция join_family в БД).
 * existing = null — ребёнок без Telegram (PWA): аккаунт создаётся там же. Возвращает id пользователя.
 */
export async function joinFamily(code: string, existing: { id: string } | null, displayName?: string) {
  try {
    const [r] = await sql`select join_family(${code}, ${existing?.id ?? null}, ${displayName ?? null}, ${MAX_CHILDREN}) as id`;
    return r.id as string;
  } catch (e) {
    throw JOIN_ERRORS[(e as Error).message] ?? e;
  }
}
