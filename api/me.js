// GET — профиль, PATCH — согласие, питомец, подарок недели, наряд, DELETE — удалить всё о ребёнке.
import { body, currentUser, daysOf, handle, HttpError, lessonsOf, petNext, profile, sql } from './_lib/server.js';
import { checkLook, PETS } from './_lib/look.js';
import { pickLang } from '../public/lang.js';
import { petId } from '../public/pets.js';
import { offerOf } from '../public/rewards.js';

/** Пояс проверяет та же Node, которая потом считает по нему время: незнакомый уронил бы рассылку всем. */
export const zone = (tz) => {
  try { new Intl.DateTimeFormat('en', { timeZone: String(tz) }); return String(tz); } catch { return 'UTC'; }
};

/** Дни занятий: 1 — понедельник, 7 — воскресенье. Ничего не выбрано — вторник и пятница. */
export const planOf = (raw) => {
  const days = [1, 2, 3, 4, 5, 6, 7].filter((d) => Array.isArray(raw) && raw.includes(d));
  return days.length ? days : [2, 5];
};

const bad = () => new HttpError(400, 'broken');

export const GET = handle(async (req) => Response.json(await profile(await currentUser(req))));

export const PATCH = handle(async (req) => {
  const user = await currentUser(req);
  const b = await body(req);
  if (b.consent) {
    if (!['5-7', '7-9', '9-11'].includes(b.age)) throw bad();
    await sql`update users set age = ${b.age}, mic = ${b.mic === true}, remind = ${b.remind === true}, lang = ${pickLang([b.lang])}, child_lang = ${pickLang([b.childLang, b.lang])}, tz = ${zone(b.tz)}, plan = ${JSON.stringify(planOf(b.plan))}, consent_at = coalesce(consent_at, now()) where id = ${user.id}`;
  }
  if (b.pet) {
    const name = String(b.name ?? '').trim().slice(0, 20);
    const pet = petId(b.pet);
    if (!PETS.includes(pet) || !name) throw bad();
    if (pet === petId(user.pet)) await sql`update users set pet_name = ${name} where id = ${user.id}`;
    else {
      if (petNext(user)) throw new HttpError(409, 'pet');
      // Условие на прежнего питомца: из двух смен одновременно пройдёт одна.
      const done = await sql`update users set pet = ${pet}, pet_name = ${name}, pet_at = ${user.pet ? new Date() : null} where id = ${user.id} and pet is not distinct from ${user.pet} returning id`;
      if (!done.length) throw new HttpError(409, 'pet');
    }
  }
  // Повтор после обрыва связи: подарок уже выбран, второй раз не добавляем.
  if (b.gift && !user.gifts.includes(b.gift)) {
    if (!offerOf({ days: await daysOf(user), gifts: user.gifts }).includes(b.gift)) throw bad();
    const [taken] = await sql`update users set gifts = gifts || ${JSON.stringify([b.gift])}::jsonb where id = ${user.id} and jsonb_array_length(gifts) = ${user.gifts.length} returning gifts`;
    if (!taken) throw bad();
    user.gifts = taken.gifts;
  }
  if (b.look) {
    const look = checkLook(b.look, { gifts: user.gifts, lessons: await lessonsOf(user) }, user.look);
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
