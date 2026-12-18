// Общее для API: env, сессия (JWT), Supabase с service_role, ответы.
import { SignJWT, jwtVerify } from 'jose';
import { createClient } from '@supabase/supabase-js';
import type { TgUser } from './telegram';

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Не задана переменная окружения ${name}`);
  return v;
}

export const db = () =>
  createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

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
  const { data, error } = await db().from('users').select('role').eq('id', uid).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(401, 'Аккаунт не найден');
  return { uid, role: data.role as Session['role'] };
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
  const { data: found } = await db().from('users').select('id, role').eq('telegram_id', tg.id).maybeSingle();
  if (found) return found as { id: string; role: Session['role'] };
  const { data, error } = await db()
    .from('users').insert({ telegram_id: tg.id, role, display_name: name }).select('id, role').single();
  if (error?.code === '23505') return upsertTelegramUser(tg, role); // параллельный первый вход уже создал запись
  if (error) throw error;
  return data as { id: string; role: Session['role'] };
}

/** Профиль для клиента: кто я, моя семья, действующее согласие, код приглашения (только родителю). */
export async function loadMe(uid: string) {
  const client = db();
  const must = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };
  const user = must(await client.from('users').select('id, role, display_name').eq('id', uid).single());
  const member = must(await client.from('family_members').select('family_id').eq('user_id', uid).maybeSingle());
  if (!member) return { user, family: null, consent: null };
  const f = must(await client.from('families').select('id, invite_code').eq('id', member.family_id).single());
  const consent = must(await client
    .from('parent_consents').select('child_name, child_birth_year, decisions, consent_version, granted_at')
    .eq('family_id', member.family_id).is('revoked_at', null)
    .order('granted_at', { ascending: false }).limit(1).maybeSingle());
  return { user, family: user!.role === 'parent' ? f : { id: f!.id }, consent };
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
  const { data, error } = await db().rpc('join_family', {
    p_code: code, p_user: existing?.id ?? null, p_name: displayName ?? null, p_max: MAX_CHILDREN,
  });
  if (error) throw JOIN_ERRORS[error.message] ?? error;
  return data as string;
}
