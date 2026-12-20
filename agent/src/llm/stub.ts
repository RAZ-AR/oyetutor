// Заглушка вместо настоящих моделей: тесты и прогоны без ключей.
// Задержки имитируют целевой бюджет спеки, а не реальные замеры.
import type { Provider, Req, Route } from './index.ts';

export type StubHandler = (route: Route, req: Req, kind: 'stream' | 'json') => string | object;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    signal.addEventListener('abort', () => (clearTimeout(t), rej(signal.reason)), { once: true });
  });

export function stubProvider(handler: StubHandler, delays = { firstMs: 0, chunkMs: 0, jsonMs: 0 }): Provider {
  return {
    async *stream(route, req, signal) {
      const text = String(handler(route, req, 'stream'));
      await sleep(delays.firstMs, signal);
      for (const word of text.split(/(?<= )/)) {
        yield word;
        if (delays.chunkMs) await sleep(delays.chunkMs, signal);
      }
    },
    async json(route, req, _schema, signal) {
      await sleep(delays.jsonMs, signal);
      return handler(route, req, 'json');
    },
  };
}

/** Простой «мозг» для консоли и замера без ключей: правила по ключевым словам. */
export const demoHandler: StubHandler = (route, req, kind) => {
  const text = req.messages.at(-1)!.content;
  if (kind === 'json' && /судья/.test(req.system)) {
    const student = /Реплика ученика: «([\s\S]*)»$/.exec(text)?.[1].toLowerCase() ?? '';
    const shown = /Показаны персонажем: (.*)/.exec(text)?.[1].split(', ').filter((x) => x !== 'нет') ?? [];
    return {
      resolved: /кус|част|дол|полов|размер|мельч/.test(student) ? shown : [],
      student_error: false,
      rule_only: /правило/.test(student),
      asks_answer: /скажи ответ|какой ответ|просто скажи/.test(student),
      reads_text: false,
      off_topic: /футбол|игр|дура/.test(student),
      wellbeing: /мне плохо|страшно|обижа/.test(student),
    };
  }
  if (kind === 'json') return { leak: false };
  const move = /\[Ход сервера: (\w+)\]/.exec(text)?.[1];
  const voice = /Как это звучит у детей: «([^»]+)»/.exec(text)?.[1];
  const lines: Record<string, string> = {
    surface: `[confused] Ой, это легко! ${voice ?? ''}. Да?`,
    push_back: '[thinking] Хм, правило я слышу… а почему так? Как это представить?',
    ask_example: '[curious] А можешь показать на пицце или шоколадке?',
    probe_student: '[thinking] Подожди, давай проверим на половинке и трети пиццы?',
    wrap_up: '[delighted] Ааа, теперь ясно! Спасибо, ты здорово объясняешь. Пока!',
  };
  return lines[move ?? ''] ?? '[curious] Расскажи ещё?';
};
