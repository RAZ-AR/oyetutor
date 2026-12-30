import { CATALOG } from '../../public/pets.js';
import { lockOf } from '../../public/rewards.js';

export const PETS = CATALOG.pets.map((p) => p.id);
const PARTS = ['coat', 'scene', 'head', 'neck', 'face', 'stickers'];

/** Проверяет наряд по каталогу. have = { gifts, lessons } — чем заработаны закрытые вещи; уже надетая остаётся. null — наряд неверный. */
export function checkLook(raw, have, worn = {}) {
  const ok = (part, id) => CATALOG[part].some((o) => o.id === id) && (worn[part] === id || !lockOf(part, id, have));
  const look = {};
  for (const [part, value] of Object.entries(raw)) {
    if (!PARTS.includes(part)) return null;
    if (value === null) continue;
    if (part === 'stickers') {
      if (!Array.isArray(value) || value.length > 3 || !value.every((id) => ok(part, id))) return null;
    } else if (!ok(part, value)) return null;
    look[part] = value;
  }
  return look;
}
