// POST { childName, childBirthYear, decisions, confirmed } — родитель даёт (или меняет) согласие.
// Первое согласие создаёт семью и семейную ссылку. Каждое изменение — новая запись в журнале.
import { randomBytes } from 'node:crypto';
import { CONSENT_VERSION, normalizeDecisions } from '../src/consent';
import { db, handle, HttpError, json, loadMe, readSession } from './_lib/server';

export const POST = handle(async (req) => {
  const s = await readSession(req);
  if (s.role !== 'parent') throw new HttpError(403, 'Согласие даёт только родитель');
  const body = (await req.json()) as { childName?: string; childBirthYear?: number; decisions?: unknown; confirmed?: boolean };
  if (body.confirmed !== true) throw new HttpError(400, 'Нужно подтвердить, что вы родитель или опекун');
  const childName = body.childName?.trim().slice(0, 40);
  const year = Number(body.childBirthYear);
  const age = new Date().getFullYear() - year;
  if (!childName) throw new HttpError(400, 'Укажите имя ребёнка');
  if (!(age >= 9 && age <= 18)) throw new HttpError(400, 'Приложение для детей 10–17 лет');

  const client = db();
  let { data: member } = await client.from('family_members').select('family_id').eq('user_id', s.uid).maybeSingle();
  if (!member) {
    const { data: fam, error } = await client
      .from('families').insert({ created_by: s.uid, invite_code: randomBytes(6).toString('base64url') }).select('id').single();
    if (error) throw error;
    await client.from('family_members').insert({ family_id: fam.id, user_id: s.uid, role: 'parent' });
    member = { family_id: fam.id };
  }
  const { error } = await client.from('parent_consents').insert({
    family_id: member.family_id, parent_id: s.uid, consent_version: CONSENT_VERSION,
    child_name: childName, child_birth_year: year, decisions: normalizeDecisions(body.decisions),
  });
  if (error) throw error;
  return json(await loadMe(s.uid));
});
