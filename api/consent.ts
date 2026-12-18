// POST { childName, childBirthYear, decisions, confirmed } — родитель даёт (или меняет) согласие.
// Первое согласие создаёт семью и семейную ссылку. Каждое изменение — новая запись в журнале.
import { randomBytes } from 'node:crypto';
import { CONSENT_VERSION, normalizeDecisions } from '../src/consent.js';
import { sql, handle, HttpError, json, loadMe, readSession } from './_lib/server.js';

export const POST = handle(async (req) => {
  const s = await readSession(req);
  if (s.role !== 'parent') throw new HttpError(403, 'Согласие даёт только родитель');
  const body = (await req.json()) as { childName?: string; childBirthYear?: number; decisions?: unknown; confirmed?: boolean };
  // shortcut: родительство подтверждается галочкой (самоутверждение). Нужна проверка взрослого — решение за продуктом/юристом.
  if (body.confirmed !== true) throw new HttpError(400, 'Нужно подтвердить, что вы родитель или опекун');
  const childName = body.childName?.trim().slice(0, 40);
  const year = Number(body.childBirthYear);
  const now = new Date().getFullYear(); // возраст по году рождения: сколько исполняется в этом году
  if (!childName) throw new HttpError(400, 'Укажите имя ребёнка');
  if (!year) throw new HttpError(400, 'Укажите год рождения ребёнка (в самом верху формы)');
  if (!(now - year >= 10 && now - year <= 17))
    throw new HttpError(400, `Приложение для детей 10–17 лет: год рождения от ${now - 17} до ${now - 10}`);

  await sql`select grant_consent(${s.uid}, ${randomBytes(6).toString('base64url')}, ${CONSENT_VERSION},
    ${childName}, ${year}, ${JSON.stringify(normalizeDecisions(body.decisions))}::jsonb)`;
  return json(await loadMe(s.uid));
});
