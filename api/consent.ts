// POST { childName, childBirthYear, decisions, confirmed } — родитель даёт (или меняет) согласие.
// Первое согласие создаёт семью и семейную ссылку. Каждое изменение — новая запись в журнале.
import { randomBytes } from 'node:crypto';
import { CONSENT_VERSION, normalizeDecisions } from '../src/consent';
import { db, handle, HttpError, json, loadMe, readSession } from './_lib/server';

export const POST = handle(async (req) => {
  const s = await readSession(req);
  if (s.role !== 'parent') throw new HttpError(403, 'Согласие даёт только родитель');
  const body = (await req.json()) as { childName?: string; childBirthYear?: number; decisions?: unknown; confirmed?: boolean };
  // shortcut: родительство подтверждается галочкой (самоутверждение). Нужна проверка взрослого — решение за продуктом/юристом.
  if (body.confirmed !== true) throw new HttpError(400, 'Нужно подтвердить, что вы родитель или опекун');
  const childName = body.childName?.trim().slice(0, 40);
  const year = Number(body.childBirthYear);
  const age = new Date().getFullYear() - year; // по году рождения: в этом году исполняется
  if (!childName) throw new HttpError(400, 'Укажите имя ребёнка');
  if (!(age >= 10 && age <= 17)) throw new HttpError(400, 'Приложение для детей 10–17 лет');

  const { error } = await db().rpc('grant_consent', {
    p_parent: s.uid, p_invite: randomBytes(6).toString('base64url'), p_version: CONSENT_VERSION,
    p_child_name: childName, p_year: year, p_decisions: normalizeDecisions(body.decisions),
  });
  if (error) throw error;
  return json(await loadMe(s.uid));
});
