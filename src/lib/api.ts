// Клиент: сессия, вызовы API, Telegram Mini App и вход в PWA через Telegram (OIDC + PKCE).
import type { DecisionKey } from '../consent';

type TgWebApp = {
  initData: string;
  initDataUnsafe: { start_param?: string };
  platform: string;
  version: string;
  ready(): void;
  expand(): void;
  openLink(url: string): void;
};
declare global {
  interface Window { Telegram?: { WebApp?: TgWebApp } }
}

export type Me = {
  user: { id: string; role: 'parent' | 'child'; display_name: string | null } | null;
  family: { id: string; invite_code?: string } | null;
  consent: { child_name: string; child_birth_year: number; decisions: Record<DecisionKey, boolean>; consent_version: string; granted_at: string } | null;
};

const TOKEN_KEY = 'oye.token';
const PKCE_KEY = 'oye.pkce';

/** Mini App внутри Telegram: initData непустой только там. */
export const tgWebApp = (): TgWebApp | undefined =>
  typeof window !== 'undefined' && window.Telegram?.WebApp?.initData ? window.Telegram.WebApp : undefined;

const token = () => (typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null);

async function call<T>(path: string, body?: unknown): Promise<T> {
  const t = token();
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? `HTTP ${res.status}`), { status: res.status });
  return data as T;
}

function keep(r: Me & { token: string }): Me {
  localStorage.setItem(TOKEN_KEY, r.token);
  return { user: r.user, family: r.family, consent: r.consent };
}

/** Адрес проверки микрофона. В Mini App явно передаём параметры запуска: при переходе на другую страницу
 *  telegram-web-app.js их не находит (на iPhone страница видела inTelegram: false), а без initData отчёт не примут. */
export function micTestUrl() {
  const tg = tgWebApp();
  if (!tg) return '/mic-test';
  const p = new URLSearchParams({ tgWebAppData: tg.initData, tgWebAppVersion: tg.version, tgWebAppPlatform: tg.platform });
  return `/mic-test#${p}`;
}

export const logout = () => localStorage.removeItem(TOKEN_KEY);

/** Восстановить сессию: в Mini App всегда заново по initData, в PWA — по сохранённому токену. */
export async function restore(): Promise<Me | null> {
  const tg = tgWebApp();
  if (tg) {
    tg.ready();
    tg.expand();
    return keep(await call('/api/auth/telegram-webapp', { initData: tg.initData }));
  }
  if (!token()) return null;
  try {
    return await call<Me>('/api/me');
  } catch (e) {
    if ((e as { status?: number }).status === 401) logout();
    throw e;
  }
}

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const redirectUri = () => `${location.origin}/auth/callback`;

/** PWA: перейти на страницу входа Telegram. */
export async function startTelegramLogin() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({ redirect_uri: redirectUri(), state, code_challenge: challenge });
  location.assign(`/api/auth/telegram-start?${q}`);
}

/** PWA: вернулись с oauth.telegram.org с ?code&state. */
export async function finishTelegramLogin(code: string, state: string): Promise<Me> {
  const saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) ?? 'null') as { verifier: string; state: string } | null;
  sessionStorage.removeItem(PKCE_KEY);
  if (!saved || saved.state !== state) throw new Error('Вход устарел, попробуйте ещё раз');
  return keep(await call('/api/auth/telegram-oidc', { code, codeVerifier: saved.verifier, redirectUri: redirectUri() }));
}

export const joinByCode = async (code: string, name: string) => keep(await call('/api/join', { code, name }));

export const saveConsent = (body: { childName: string; childBirthYear: number; decisions: Record<string, boolean>; confirmed: boolean }) =>
  call<Me>('/api/consent', body);

/** Ссылки для ребёнка: в Telegram (главный Mini App бота) и в браузере/PWA. */
export const inviteLinks = (code: string) => ({
  telegram: `https://t.me/${process.env.EXPO_PUBLIC_BOT_USERNAME}?startapp=join_${code}`,
  web: `${location.origin}/join?code=${code}`,
});
