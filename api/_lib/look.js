import { CATALOG } from '../../public/pets.js';

export const PETS = CATALOG.pets.map((p) => p.id);
const PARTS = ['coat', 'scene', 'head', 'neck', 'face', 'stickers'];

/** Проверяет наряд по каталогу. Вещь с reward доступна, когда питомец понял столько мыслей; уже надетая остаётся, даже если мысль потом стёрли. null — наряд неверный. */
export function checkLook(raw, learned, worn = {}) {
  const ok = (part, id) => CATALOG[part].some((o) => o.id === id && ((o.reward ?? 0) <= learned || worn[part] === id));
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
