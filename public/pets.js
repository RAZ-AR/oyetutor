// Питомцы приложения: каталог нарядов и тонкая обёртка над движком из pet/. Каталог читает и сервер, поэтому движок грузится только при показе.
import { ITEMS } from './pet/items.js';
import { COATS, SCENES } from './pet/themes.js';

// Рисунки наклеек: слои [контур, цвет] на карточке 100×100, первый слой получает белую кромку.
const ring=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
export const STICKERS={
 star:[['M50 12L61.8 36.8 89 40.5 69.2 59.5 74.1 86.5 50 73.4 25.9 86.5 30.8 59.5 11 40.5 38.2 36.8Z','#ffc53d'],[ring(41,50,4),'#7a4b00'],[ring(59,50,4),'#7a4b00'],['M42 58Q50 67 58 58Q50 62 42 58Z','#7a4b00']],
 heart:[['M50 86C10 58 10 36 14 28C22 10 44 14 50 30C56 14 78 10 86 28C90 36 90 58 50 86Z','#ff5a7a'],['M24 32C28 23 37 23 40 28C32 28 27 33 25 41C22 38 22 35 24 32Z','#ffb3c1']],
 bolt:[['M58 10L22 56H46L38 90 78 42H54Z','#ff9f1c'],['M55 20L33 50H42L56 28Z','#ffd08a']],
 moon:[['M62 12A40 40 0 1 0 88 66A32 32 0 0 1 62 12Z','#8c7bff'],[ring(40,48,5),'#6a58e0'],[ring(52,72,4),'#6a58e0']],
 flower:[[ring(50,26,16)+ring(73,43,16)+ring(64,70,16)+ring(36,70,16)+ring(27,43,16)+ring(50,50,18),'#ff8fc7'],[ring(50,51,12),'#ffd23f']],
 paw:[['M50 46C66 46 80 64 76 76C72 88 60 82 50 82C40 82 28 88 24 76C20 64 34 46 50 46Z'+ring(22,46,10)+ring(40,26,11)+ring(61,26,11)+ring(79,46,10),'#4fb6a8']]};

const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${b}</svg>`;
// Id лежат в базе: новые добавлять можно, старые не переименовывать.
const PETS = [
  { id: 'puff', name: 'Сугроб', hero: 'B', coat: 'dawn' },
  { id: 'ears', name: 'Колючка', hero: 'C', coat: 'rose' },
  { id: 'frost', name: 'Глыба', hero: 'A', coat: 'original' },
];
/** Прежний питомец с id mint стал снежным ворчуном. */
export const petId = (id) => (id === 'mint' ? 'frost' : id);

const REWARDS = { medal: 3, crown: 10, cap: 25 }; // столько мыслей должен понять питомец
const wear = (slot) => ITEMS.filter((o) => o.slot === slot).map(({ id, name, icon }) => ({ id, name, icon: svg(icon), ...(REWARDS[id] && { reward: REWARDS[id] }) }));
export const CATALOG = {
  pets: PETS.map(({ id, name }) => ({ id, name, image: `/pet/${id}.jpg` })),
  coat: [{ id: 'original', name: 'Свой цвет', swatch: 'conic-gradient(#ffc2dd,#6fb7ec,#fff,#da5f70,#ffc2dd)' }, { ...COATS[0], id: 'snow' }, ...COATS.slice(1)].map(({ id, name, swatch, c }) => ({ id, name, swatch: swatch ?? `linear-gradient(${c})` })),
  scene: SCENES.map(({ id, name, swatch }) => ({ id, name, swatch })),
  head: wear('head'), neck: wear('neck'), face: wear('face'),
  stickers: Object.entries({ star: 'Звезда', heart: 'Сердце', bolt: 'Молния', moon: 'Луна', flower: 'Цветок', paw: 'Лапка' }).map(([id, name]) => ({ id, name, icon: svg(STICKERS[id].map(([d, f]) => `<path d="${d}" fill="${f}"/>`).join('')) })),
  maxStickers: 3,
};

/** Чего нет в каталоге, то не надеваем: старое приложение не ломается о новый наряд. */
function tidy(o = {}) {
  const has = (part, id) => (CATALOG[part].some((x) => x.id === id) ? id : null);
  return { coat: has('coat', o.coat) ?? 'original', scene: has('scene', o.scene) ?? 'sky', head: has('head', o.head), neck: has('neck', o.neck), face: has('face', o.face), stickers: (Array.isArray(o.stickers) ? o.stickers : []).filter((id) => has('stickers', id)).slice(0, CATALOG.maxStickers) };
}

/**
 * Питомец на холсте. Команды можно слать сразу: пока модель грузится, запоминается последнее состояние.
 * onMood(настроение) — питомец на экране сменил настроение, 'love' — его гладят.
 * onBusy(доля 0…1 или null) — питомец грузится дольше 0,3 с, null — закончил · onError(ошибка, что) — 'pet' без питомца не обойтись, 'item' не загрузилась вещь.
 */
export function createPets(canvas, { onMood = () => {}, onBusy = () => {}, onError = () => {} } = {}) {
  let engine, pet, outfit = tidy(), mood = 'calm', ready = false, close = false, inset = [0, 0], room = false, job = 0;
  const place = () => engine?.setInsets(inset[0] + (room ? canvas.clientHeight * .12 : 0), inset[1]);
  const feel = (id) => { const same = id === mood; mood = id; if (ready && !same) onMood(id); };
  const paint = () => { const own = outfit.coat === 'original'; engine.setCoat(own ? pet.coat : outfit.coat === 'snow' ? 'original' : outfit.coat); engine.setScene(outfit.scene); };
  const clothes = () => ({ head: outfit.head, neck: outfit.neck, face: outfit.face, stickers: outfit.stickers });
  let progress = 0, visible = false, starting;
  async function load(what, work) {
    const mine = ++job, slow = setTimeout(() => { if (what === 'pet' && mine === job) { visible = true; onBusy(progress); } }, 300);
    progress = 0; visible = false;
    try { await work(); } catch (e) { if (mine === job) onError(e, what); } finally { clearTimeout(slow); if (mine === job) { visible = false; onBusy(null); } }
  }
  const step = (k) => { progress = k; if (visible) onBusy(k); };
  const wake = () => starting ??= import('./pet/pet3d.js').then(({ start }) => start(canvas, '/pet/', pet.hero, (e) => onError(e, 'pet'), step)).then((e) => {
    engine = e; e.LAB.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    e.setClose(close); e.onPet = () => { if (mood !== 'think' && mood !== 'listen') onMood('love'); }; place(); paint(); e.settle(); e.run();
  });
  return {
    setPet(id) {
      const next = PETS.find((p) => p.id === petId(id)); if (!next) throw RangeError('Нет питомца ' + id);
      if (next === pet) return; pet = next; ready = false;
      load('pet', async () => { await wake(); Object.assign(engine.look, clothes()); paint(); await engine.setHero(next.hero); if (next !== pet) return; engine.setMood(mood); ready = true; onMood(mood); });
    },
    /** Скачать остальных питомцев заранее, по одному. */
    async preload() { try { await wake(); for (const p of PETS) await engine.prefetch(p.hero); } catch {} },
    setOutfit(o) { outfit = tidy(o); if (engine) { paint(); load('item', () => engine.wear(clothes())); } },
    setMood(id) { feel(id); engine?.setMood(id); },
    /** Речь: данные из play() и настроение, с которым питомец говорит. */
    say(speech) { if (speech.mood) feel(speech.mood); engine?.say(speech); },
    hush() { engine?.hush(); },
    setClose(on) { close = on; engine?.setClose(on); },
    setInsets(top, bottom) { inset = [top, bottom]; place(); },
    /** Место над головой для знака: камера чуть отходит. */
    setRoom(on) { room = on; place(); },
    crown() { const c = ready && engine.crown(); return c ? { ...c, top: inset[0] } : null; },
    /** Свет лампочки на шерсти, 0…1. */
    setGlow(k) { if (engine) [7.5, 5, 1].forEach((v, i) => { engine.glow[i] = v * k; }); },
  };
}
