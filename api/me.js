// GET — профиль, PATCH — согласие, питомец, наряд, DELETE — удалить всё о ребёнке.
import { body, currentUser, factsOf, handle, HttpError, profile, sql } from './_lib/server.js';
import { checkLook, PETS } from './_lib/look.js';

const bad = () => new HttpError(400, 'Неверный запрос');

export const GET = handle(async (req) => Response.json(await profile(await currentUser(req))));

export const PATCH = handle(async (req) => {
  const user = await currentUser(req);
  const b = await body(req);
  if (b.consent) {
    if (!['5-7', '7-9', '9-11'].includes(b.age)) throw bad();
    await sql`update users set age = ${b.age}, mic = ${b.mic === true}, consent_at = now() where id = ${user.id}`;
  }
  if (b.pet) {
    const name = String(b.name ?? '').trim().slice(0, 20);
    if (!PETS.includes(b.pet) || !name) throw bad();
    await sql`update users set pet = ${b.pet}, pet_name = ${name} where id = ${user.id}`;
  }
  if (b.look) {
    const look = checkLook(b.look, (await factsOf(user)).length);
    if (!look) throw bad();
    await sql`update users set look = ${JSON.stringify(look)} where id = ${user.id}`;
  }
  return Response.json(await profile(await currentUser(req)));
});

export const DELETE = handle(async (req) => {
  const user = await currentUser(req);
  await sql`delete from users where id = ${user.id}`;
  return Response.json({ ok: true });
});
