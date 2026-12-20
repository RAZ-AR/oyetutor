// Фильтр утечки: каждая фраза персонажа проверяется до синтеза речи.
// Сначала регулярные выражения из банка (мгновенно), модель — только для подозрительных фраз.
import type { Llm } from '../llm/index.ts';
import { LEAK_SCHEMA, leakSystem } from './prompts.ts';
import type { Bank } from './state.ts';

const norm = (t: string) => t.toLowerCase().replace(/ё/g, 'е');
// Для регулярок убираем знаки конца фразы: ответ, разрезанный «одна пятая… Больше!», тоже ловится.
const flat = (t: string) => norm(t).replace(/[.!?…]+/g, ' ').replace(/\s+/g, ' ');

export function regexLeak(sentence: string, bank: Bank, live: string[]): string | null {
  const s = flat(sentence);
  for (const m of bank.misconceptions) {
    if (live.includes(m.id) && m.leak_patterns.some((p) => new RegExp(norm(p), 'u').test(s))) return m.id;
  }
  return null;
}

export function suspicious(sentence: string, bank: Bank, live: string[]): boolean {
  const s = norm(sentence);
  return bank.misconceptions.some((m) => live.includes(m.id) && m.suspect_words.some((w) => s.includes(norm(w))));
}

export type LeakVerdict = { leak: boolean; by: 'regex' | 'model' | null };

/** prev — уже сказанное в этой реплике: ответ может быть разрезан на две фразы. */
export async function checkLeak(sentence: string, bank: Bank, live: string[], llm: Llm, signal?: AbortSignal, prev = ''): Promise<LeakVerdict> {
  if (regexLeak(`${prev} ${sentence}`, bank, live)) return { leak: true, by: 'regex' };
  if (!suspicious(sentence, bank, live)) return { leak: false, by: null };
  const items = bank.misconceptions.filter((m) => live.includes(m.id));
  try {
    const r = await llm.json<{ leak: unknown }>(
      'leak_check',
      {
        system: leakSystem(),
        messages: [{
          role: 'user',
          content: `Заблуждения:\n${items.map((m) => `- ${m.statement} Верно: ${m.correct}`).join('\n')}\n\nФраза персонажа: «${sentence}»`,
        }],
        maxTokens: 50,
      },
      LEAK_SCHEMA,
      signal,
    );
    return r.leak === false ? { leak: false, by: null } : { leak: true, by: 'model' };
  } catch {
    return { leak: true, by: 'model' }; // проверка не ответила — фразу не пускаем
  }
}

/** Режет поток текста на фразы по знакам конца предложения. */
export async function* sentences(chunks: AsyncIterable<string>): AsyncIterable<string> {
  let buf = '';
  for await (const c of chunks) {
    buf += c;
    let m: RegExpExecArray | null;
    while ((m = /[.!?…]+["»)]?\s+/u.exec(buf))) {
      const s = buf.slice(0, m.index + m[0].length).trim();
      buf = buf.slice(m.index + m[0].length);
      if (s) yield s;
    }
  }
  if (buf.trim()) yield buf.trim();
}
