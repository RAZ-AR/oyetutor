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
  try {
    const { payload } = await jwtVerify(token, key());
    return { uid: payload.uid as string, role: payload.role as Session['role'] };
  } catch {
    throw new HttpError(401, 'Сессия истекла');
  }
}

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
  if (error) throw error;
  return data as { id: string; role: Session['role'] };
}

/** Профиль для клиента: кто я, моя семья, действующее согласие, код приглашения (только родителю). */
export async function loadMe(uid: string) {
  const client = db();
  const { data: user } = await client.from('users').select('id, role, display_name').eq('id', uid).single();
  const { data: member } = await client.from('family_members').select('family_id').eq('user_id', uid).maybeSingle();
  let family = null;
  let consent = null;
  if (member) {
    const { data: f } = await client.from('families').select('id, invite_code').eq('id', member.family_id).single();
    const { data: c } = await client
      .from('parent_consents').select('child_name, decisions, consent_version, granted_at')
      .eq('family_id', member.family_id).is('revoked_at', null)
      .order('granted_at', { ascending: false }).limit(1).maybeSingle();
    family = user?.role === 'parent' ? f : { id: f?.id };
    consent = c;
  }
  return { user, family, consent };
}

const MAX_CHILDREN = 5;

/** Ребёнок входит в семью по коду из семейной ссылки. uid = null — ребёнок без Telegram (PWA). */
export async function joinFamily(code: string, existing: { id: string } | null, displayName?: string) {
  const client = db();
  const { data: fam } = await client.from('families').select('id').eq('invite_code', code).maybeSingle();
  if (!fam) throw new HttpError(404, 'Ссылка недействительна');
  let uid = existing?.id;
  if (uid) {
    const { data: m } = await client.from('family_members').select('family_id').eq('user_id', uid).maybeSingle();
    if (m) {
      if (m.family_id !== fam.id) throw new HttpError(409, 'Этот аккаунт уже в другой семье');
      return uid; // уже в этой семье
    }
  }
  const { count } = await client
    .from('family_members').select('*', { count: 'exact', head: true }).eq('family_id', fam.id).eq('role', 'child');
  // shortcut: ссылку может открыть любой, у кого она есть; лимит детей — защита от размножения. Позже: одноразовые коды или подтверждение родителем.
  if ((count ?? 0) >= MAX_CHILDREN) throw new HttpError(409, 'В семье уже максимум детей');

  if (uid) {
    await client.from('users').update({ role: 'child' }).eq('id', uid);
  } else {
    const { data, error } = await client.from('users').insert({ role: 'child', display_name: displayName ?? null }).select('id').single();
    if (error) throw error;
    uid = data.id as string;
  }
  const { error } = await client.from('family_members').insert({ family_id: fam.id, user_id: uid, role: 'child' });
  if (error) throw error;
  return uid;
}
