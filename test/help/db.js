// Настоящий Postgres в памяти вместо Neon: выполняет db/schema.sql и те же запросы, что на сервере. Наружу тесты не ходят.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const asIs = new Proxy({}, { get: () => (v) => v, has: () => true });
/** Ответы модели и Telegram. Тест меняет их на ходу. */
export const world = () => ({ reply: { text: 'Ого!', mood: 'joy', learned: '' }, marks: {}, heard: { text: '', language: 'ru', sure: 1 }, risk: {}, broken: '', sent: [] });

/** Готовая база и подменённая сеть. → { db, w, rows(sql, ...значения) } */
export async function server(t) {
  Object.assign(process.env, { CLOUDFLARE_AI_TOKEN: 'k', CLOUDFLARE_ACCOUNT_ID: 'a', SESSION_SECRET: 'x'.repeat(32), CRON_SECRET: 'cron', TELEGRAM_BOT_TOKEN: '42:test', DATABASE_URL: 'postgresql://u:p@db.example.com/x' });
  const db = new PGlite(), schema = readFileSync(new URL('../../db/schema.sql', import.meta.url), 'utf8'), w = world();
  await db.exec(schema);
  await db.exec(schema); // README обещает: повторный запуск готовое не трогает
  t.after(() => db.close());
  t.mock.method(globalThis, 'fetch', async (url, o = {}) => {
    const host = new URL(url).host, b = JSON.parse(o.body);
    if (host === 'api.telegram.org') { w.sent.push(b); return Response.json({ ok: true }); }
    if (host === 'api.cloudflare.com') {
      if (w.broken) return Response.json({ errors: [{ code: w.broken }] }, { status: 500 });
      if (b.questions) return Response.json({ result: { answers: Object.fromEntries(Object.keys(b.questions).map((id) => [id, { noul: w.risk[id] ?? 0 }])) } });
      if (b.audio) return Response.json({ result: { text: w.heard.text, transcription_info: { language: w.heard.language, language_probability: w.heard.sure } } });
      const { name } = b.response_format.json_schema;
      return Response.json({ result: { choices: [{ message: { content: JSON.stringify(name === 'grade' ? w.marks : w.reply) } }] } });
    }
    if (!host.endsWith('example.com')) throw Error('тест пошёл в сеть: ' + host);
    try {
      const r = await db.query(b.query, b.params, { rowMode: 'array', parsers: asIs, serializers: asIs });
      return Response.json({ command: b.query.trim().split(/\s/)[0].toUpperCase(), rowCount: r.rows.length || r.affectedRows, rowAsArray: true, rows: r.rows, fields: r.fields });
    } catch (e) { return Response.json({ message: e.message, code: e.code }, { status: 400 }); }
  });
  return { db, w, rows: async (q, ...v) => (await db.query(q, v)).rows };
}
