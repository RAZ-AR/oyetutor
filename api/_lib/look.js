import { CATALOG } from '../../public/pets.js';
import { lockOf } from '../../public/rewards.js';

export const PETS = CATALOG.pets.map((p) => p.id);
const PARTS = ['coat', 'scene', 'head', 'neck', 'face', 'stickers'];

/** Проверяет наряд по каталогу. have = { gifts, lessons } — чем заработаны закрытые вещи; уже надетая остаётся. null — наряд неверный. */
export function checkLook(raw, have, worn = {}) {
  const ok = (part, id) => CATALOG[part].some((o) => o.id === id) && (worn[part] === id || !lockOf(part, id, have));
  const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, round = (v) => Math.round(v * 1000) / 1000;
  /** Наклейка на своём месте { id, p, s, r } или просто id. undefined — неверная. */
  const sticker = (o) => {
    if (typeof o === 'string') return ok('stickers', o) ? o : undefined;
    if (!o || !ok('stickers', o.id)) return;
    if (o.p === undefined) return { id: o.id };
    if (Array.isArray(o.p) && o.p.length === 3 && o.p.every((v) => num(v, -3, 3)) && num(o.s, .1, 1) && num(o.r, -7, 7)) return { id: o.id, p: o.p.map(round), s: round(o.s), r: round(o.r) };
  };
  const look = {};
  for (const [part, value] of Object.entries(raw)) {
    if (!PARTS.includes(part)) return null;
    if (value === null) continue;
    if (part === 'stickers') {
      if (!Array.isArray(value) || value.length > CATALOG.maxStickers) return null;
      look.stickers = value.map(sticker);
      if (look.stickers.includes(undefined)) return null;
      continue;
    } else if (!ok(part, value)) return null;
    look[part] = value;
  }
  return look;
}
