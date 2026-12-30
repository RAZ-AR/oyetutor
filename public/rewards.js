// Занятия и награды: считают одинаково телефон и сервер. Занятие в день одно, неделя с понедельника засчитана, если занятий было два.
// Пропуск ничего не отнимает: незачтённая неделя просто не приносит подарок.
import { LESSONS, openCheck } from './lessons.js';

/** Сколько занятий нужно неделе. */
export const PER_WEEK = 2;
/** Подарки недели, по порядку. Питомец приносит первые два, которых ещё нет, невыбранный придёт снова. Остальные вещи открыты сразу. Тот же список стоит в db/schema.sql. */
export const GIFTS = ['head/wizard', 'neck/cape', 'scene/night', 'face/goggles', 'head/headphones', 'neck/camera', 'scene/snow', 'face/pixel', 'head/pirate', 'neck/scarf', 'face/mask',
  'scene/party', 'head/detective', 'neck/amulet', 'face/aviator', 'head/adventurer', 'scene/sunset', 'face/visor', 'neck/chain', 'head/bucket', 'face/cinema3d', 'face/monocle'];

const remembered = (lessons) => Object.entries(lessons).filter(([id, row]) => Object.hasOwn(LESSONS, id) && row.checks.d14 && openCheck(row, LESSONS[id], 'd14') < 0).length;
/** Награды за уроки: сдан экзамен, пройдена проверка через 14 дней, пройдены три таких. */
export const TROPHIES = {
  'neck/medal': (lessons) => Object.values(lessons).some((row) => row.passed_at),
  'head/crown': (lessons) => remembered(lessons) >= 1,
  'head/cap': (lessons) => remembered(lessons) >= 3,
};

/** Что мешает надеть вещь: 'gift', 'medal', 'crown', 'cap' или null, если вещь открыта. */
export function lockOf(part, id, { gifts, lessons }) {
  const key = `${part}/${id}`;
  if (gifts.includes(key)) return null;
  if (TROPHIES[key]) return TROPHIES[key](lessons) ? null : id;
  return GIFTS.includes(key) ? 'gift' : null;
}

/** День YYYY-MM-DD → понедельник его недели. */
const monday = (day) => {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
};
/** Сколько занятий было на неделе этого дня. */
export const inWeek = (days, day) => days.filter((d) => monday(d) === monday(day)).length;
export const weeksOf = (days) => Object.values(Object.groupBy(days, monday)).filter((w) => w.length >= PER_WEEK).length;

/** Из каких вещей выбрать подарок сейчас, [] — подарка нет. */
export const offerOf = ({ days, gifts }) => (weeksOf(days) > gifts.length ? GIFTS.filter((k) => !gifts.includes(k)).slice(0, 2) : []);
