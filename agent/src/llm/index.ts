// Слой моделей: движок вызывает модели только отсюда (жёсткое правило спеки v2).
// Какая модель отвечает за роль — в config/models.json.
import { readFileSync } from 'node:fs';

export type Role = 'character' | 'judge' | 'leak_check' | 'analyst';
export type Msg = { role: 'user' | 'assistant'; content: string };
export type Req = { system: string; messages: Msg[]; maxTokens?: number };
export type Route = {
  provider: string;
  model: string;
  allow_minors: boolean;
  params?: Record<string, unknown>;
};
export type RoleConfig = { timeout_ms: number; routes: Route[] };
export type ModelsConfig = { roles: Record<Role, RoleConfig>; voice: { stt: string; tts: string; allow_minors: boolean } };

export interface Provider {
  stream(route: Route, req: Req, signal: AbortSignal): AsyncIterable<string>;
  json(route: Route, req: Req, schema: object, signal: AbortSignal): Promise<unknown>;
}

export type Llm = ReturnType<typeof createLlm>;

export function loadModelsConfig(): ModelsConfig {
  return JSON.parse(readFileSync(new URL('../../config/models.json', import.meta.url), 'utf8'));
}

/** minors: true — разговор с ребёнком, допускаются только маршруты с allow_minors. */
export function createLlm(opts: { config: ModelsConfig; providers: Record<string, Provider>; minors: boolean }) {
  function routesFor(role: Role): Route[] {
    const routes = opts.config.roles[role].routes.filter((r) => !opts.minors || r.allow_minors);
    if (!routes.length) throw new Error(`Нет разрешённого для детей маршрута для роли ${role} (allow_minors)`);
    return routes;
  }
  function provider(route: Route): Provider {
    const p = opts.providers[route.provider];
    if (!p) throw new Error(`Провайдер ${route.provider} не подключён`);
    return p;
  }
  const timeout = (role: Role, signal?: AbortSignal) => {
    const t = AbortSignal.timeout(opts.config.roles[role].timeout_ms);
    return signal ? AbortSignal.any([signal, t]) : t;
  };

  return {
    /** Поток текста. Запасной маршрут берётся, только если основной упал до первого куска. */
    async *stream(role: Role, req: Req, signal?: AbortSignal): AsyncIterable<string> {
      let lastErr: unknown;
      for (const route of routesFor(role)) {
        let started = false;
        try {
          for await (const chunk of provider(route).stream(route, req, timeout(role, signal))) {
            started = true;
            yield chunk;
          }
          return;
        } catch (e) {
          if (started || signal?.aborted) throw e;
          lastErr = e;
        }
      }
      throw lastErr;
    },

    async json<T>(role: Role, req: Req, schema: object, signal?: AbortSignal): Promise<T> {
      let lastErr: unknown;
      for (const route of routesFor(role)) {
        try {
          return (await provider(route).json(route, req, schema, timeout(role, signal))) as T;
        } catch (e) {
          if (signal?.aborted) throw e;
          lastErr = e;
        }
      }
      throw lastErr;
    },

    async complete(role: Role, req: Req, signal?: AbortSignal): Promise<string> {
      let out = '';
      for await (const c of this.stream(role, req, signal)) out += c;
      return out;
    },
  };
}
