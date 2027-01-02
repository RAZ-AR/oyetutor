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
 paw:[['M50 46C66 46 80 64 76 76C72 88 60 82 50 82C40 82 28 88 24 76C20 64 34 46 50 46Z'+ring(22,46,10)+ring(40,26,11)+ring(61,26,11)+ring(79,46,10),'#4fb6a8']],
 smile:[[ring(50,50,38),'#ffd23f'],[ring(37,43,5)+ring(63,43,5),'#6b3e00'],['M30 56H70Q66 78 50 78Q34 78 30 56Z','#6b3e00'],['M40 70Q50 62 60 70Q56 76 50 76Q44 76 40 70Z','#ff6b7d']],
 eye:[[ring(50,50,36),'#f4f8ff'],[ring(54,54,22),'#2b9be8'],[ring(56,56,14),'#10131f'],[ring(48,46,7),'#fff']],
 cat:[['M20 18L40 28Q50 25 60 28L80 18Q84 40 82 54Q80 84 50 84Q20 84 18 54Q16 40 20 18Z','#ff9d4d'],['M25 27L36 33 27 40ZM75 27L64 33 73 40Z','#ffc9d6'],[ring(37,52,5)+ring(63,52,5),'#3a1f10'],['M45 61H55L50 67Z','#e8506a'],['M44 30H47V42H44ZM53 30H56V42H53Z','#d9711c'],['M22 62L34 64V67L22 66ZM78 62L66 64V67L78 66Z','#fff']],
 frog:[['M50 34C78 34 90 48 88 62C86 78 70 84 50 84C30 84 14 78 12 62C10 48 22 34 50 34Z'+ring(30,32,15)+ring(70,32,15),'#6cc644'],[ring(30,31,9)+ring(70,31,9),'#fff'],[ring(31,32,5)+ring(69,32,5),'#17320c'],['M28 60Q50 76 72 60Q50 68 28 60Z','#2f6b17'],[ring(24,62,5)+ring(76,62,5),'#ffa7b5']],
 rainbow:[['M8 76A42 42 0 0 1 92 76Z','#ff5a6e'],['M15 76A35 35 0 0 1 85 76Z','#ffb02e'],['M22 76A28 28 0 0 1 78 76Z','#ffe45c'],['M29 76A21 21 0 0 1 71 76Z','#58cf7a'],['M36 76A14 14 0 0 1 64 76Z','#4aa8ff'],['M42 76A8 8 0 0 1 58 76Z','#e9f6ff'],[ring(16,74,11)+ring(28,77,9)+ring(84,74,11)+ring(72,77,9),'#fff']],
 cloud:[[ring(30,58,19)+ring(50,44,23)+ring(71,57,20)+'M30 58H71V77H30Z','#bfe4ff'],[ring(41,57,4)+ring(60,57,4),'#2f5d84'],['M44 64Q50 71 57 64Q50 67 44 64Z','#2f5d84']],
 rocket:[['M50 8C68 24 70 44 66 66L82 82 62 78 50 92 38 78 18 82 34 66C30 44 32 24 50 8Z','#f1f5fb'],['M50 8C59 16 63 24 65 32H35C37 24 41 16 50 8Z','#ff4f5e'],['M34 66L18 82 38 78ZM66 66L82 82 62 78Z','#ff4f5e'],['M40 76H60L50 92Z','#ffb02e'],[ring(50,47,10),'#2b6fe0'],[ring(47,44,4),'#bfe0ff']],
 planet:[[ring(50,50,27)+'M8 62C0 46 30 50 52 42S96 20 94 34C92 50 20 84 8 62Z','#ffc84a'],[ring(50,50,27),'#9a6bff'],['M25 41Q50 50 74 37L77 46Q50 60 23 53Z','#c3a5ff'],['M14 60C26 68 82 46 88 34C98 42 30 82 14 60Z','#ffc84a']],
 donut:[[ring(50,50,38),'#e0a35c'],['M50 14C74 14 88 32 86 52C84 66 78 64 74 72C68 82 60 76 50 82C40 86 32 78 26 74C18 68 16 62 14 50C14 30 30 14 50 14Z','#ff86b8'],[ring(50,50,13),'#fff6ec'],['M30 30l7 4-2 4-7-4ZM62 24l8 3-2 4-8-3ZM72 46l3 8-4 1-3-8ZM28 54l7-4 2 4-7 4ZM56 70l8-2 1 4-8 2ZM38 66l4 6-4 3-4-6Z','#fff27a'],['M46 21l8-1v4l-8 1ZM66 60l6-5 3 3-6 5ZM22 42l3-7 4 2-3 7Z','#6fd6ff']],
 strawberry:[['M50 90C30 82 14 58 18 40C22 26 38 24 50 30C62 24 78 26 82 40C86 58 70 82 50 90Z','#ff4455'],['M50 34C40 40 30 36 24 28C34 28 38 22 48 24L50 12 56 24C64 22 68 28 76 28C70 36 60 40 50 34Z','#3fae49'],['M34 46l3 6-3 3-3-5ZM50 46l3 6-3 3-3-5ZM66 46l3 6-3 3-3-5ZM42 60l3 6-3 3-3-5ZM58 60l3 6-3 3-3-5ZM50 73l3 5-3 3-3-4Z','#ffe08a']],
 icecream:[['M50 94L28 50H72Z'+ring(50,34,24)+ring(33,46,8)+ring(50,49,8)+ring(67,46,8),'#e6a04e'],[ring(50,34,24)+ring(33,46,8)+ring(50,49,8)+ring(67,46,8),'#9ee6d2'],[ring(42,28,4)+ring(56,22,4)+ring(61,36,4)+ring(46,41,3),'#7a4a2b'],[ring(50,12,7),'#ff4f5e'],['M38 60L58 78 56 82 36 62ZM62 60L42 78 44 82 64 62Z','#c47d2c']],
 mushroom:[['M34 54H66C64 66 70 74 68 84Q50 92 32 84C30 74 36 66 34 54Z'+'M50 12C78 12 92 34 90 52Q88 62 50 62Q12 62 10 52C8 34 22 12 50 12Z','#fff1dc'],['M50 12C78 12 92 34 90 52Q88 62 50 62Q12 62 10 52C8 34 22 12 50 12Z','#ff4b4b'],[ring(36,32,8)+ring(62,26,7)+ring(74,46,7)+ring(50,48,7)+ring(24,48,5),'#fff'],[ring(43,72,3)+ring(57,72,3),'#5a3320'],['M46 77Q50 81 54 77Q50 79 46 77Z','#5a3320']],
 crown:[['M16 30L34 48 50 18 66 48 84 30 78 78H22Z'+ring(16,28,6)+ring(50,16,6)+ring(84,28,6),'#ffc629'],['M23 68H77V78H23Z','#f09a1a'],[ring(50,58,6),'#ff4f7a'],[ring(34,60,4)+ring(66,60,4),'#3fb4ff']]};
/** Эти наклейки светятся в темноте. */
export const GLOWS = new Set(['star', 'moon', 'bolt', 'planet', 'rainbow']);
/** Малыши круглые, шеи у них нет: вместо вещи на шею вокруг летает другая. Id общие, поэтому подарки и награды не теряются, кого ни выбери. */
const AROUND = {
 medal:['Золотая звезда',[['M50 8L62 36 92 39 69 59 76 89 50 73 24 89 31 59 8 39 38 36Z','#ffbf1f'],['M50 20L57 41 50 50 40 40Z','#ffe79a']]],
 bowtie:['Бабочка',[['M48 50C30 10 6 16 10 38C12 54 32 56 48 50C30 56 18 72 26 82C36 92 48 74 50 56C52 74 64 92 74 82C82 72 70 56 52 50C68 56 88 54 90 38C94 16 70 10 52 50Z','#6f8cff'],[ring(26,34,7)+ring(74,34,7)+ring(33,72,5)+ring(67,72,5),'#ffd23f'],['M47 36H53V74Q50 80 47 74Z','#2a2547']]],
 chain:['Звёздное кольцо',[['M6 58C6 34 94 26 94 46S6 82 6 58ZM14 58C18 70 86 60 86 46S10 44 14 58Z','#8c7bff'],['M50 26L54 37 66 38 57 46 60 57 50 51 40 57 43 46 34 38 46 37Z','#ffc53d'],[ring(14,58,7)+ring(86,46,7),'#ffc53d']]],
 cape:['Ракета',STICKERS.rocket],
 scarf:['Волшебная комета',[['M6 88C26 52 44 40 58 34L74 50C66 62 46 76 6 88Z','#b9a2ff'],['M18 78C32 56 46 46 58 40L68 52C58 62 42 72 18 78Z','#8fe0ff'],[ring(70,34,19),'#ffd23f'],[ring(64,28,6),'#fff3b8']]],
 tie:['Мыльные пузыри',[[ring(38,58,27)+ring(74,30,17)+ring(78,72,11),'#bfeaff'],[ring(38,58,20)+ring(74,30,12)+ring(78,72,7),'#e6f8ff'],[ring(28,47,6)+ring(68,24,4)+ring(75,68,3),'#fff']]],
 bandana:['Воздушный шар',[['M50 6C72 6 82 24 78 42C74 58 60 68 50 70C40 68 26 58 22 42C18 24 28 6 50 6Z','#ff5a6e'],['M44 70H56L60 78H40Z','#d93a50'],['M49 78H51C50 86 56 88 51 98H49C53 88 47 86 49 78Z','#8a94a3'],['M34 20C38 14 44 13 46 15C40 19 37 24 36 32C32 30 31 25 34 20Z','#ffc0c8']]],
 amulet:['Изумруды',[['M30 20L46 40 30 72 14 40Z','#22b573'],['M30 20L30 72 14 40Z','#7be8b2'],['M70 30L88 54 70 92 52 54Z','#22b573'],['M70 30L70 92 52 54Z','#7be8b2']]],
 camera:['Спутник',[['M4 38H34V62H4ZM66 38H96V62H66Z','#3a7bff'],['M14 38H16V62H14ZM24 38H26V62H24ZM74 38H76V62H74ZM84 38H86V62H84Z','#a9c8ff'],['M34 46H66V54H34Z','#8a94a3'],[ring(50,50,17),'#e9eef5'],[ring(50,50,8),'#2b2f45'],[ring(47,47,3),'#fff'],['M48 16H52V34H48Z','#8a94a3'],[ring(50,14,5),'#ff4f5e']]],
 lei:['Цветочный хоровод',[[[[50,16],[84,50],[50,84],[16,50]].map(([x,y])=>ring(x,y-8,7)+ring(x+8,y,7)+ring(x,y+8,7)+ring(x-8,y,7)).join(''),'#ff8fc7'],[ring(50,16,6)+ring(84,50,6)+ring(50,84,6)+ring(16,50,6),'#ffd23f']]],
};
const layers = (list) => list.map(([d, f]) => `<path d="${d}" fill="${f}"/>`).join('');

const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${b}</svg>`;
// Id лежат в базе: новые добавлять можно, старые не переименовывать.
const PETS = [
  { id: 'snezhok', name: 'Снежок', hero: 'snezhok', kind: 'body' }, // лёгкие впереди: первого видно сразу
  { id: 'mila', name: 'Мила', hero: 'mila', kind: 'body' },
  { id: 'ugolek', name: 'Уголёк', hero: 'ugolek', kind: 'body' },
  { id: 'zefir', name: 'Зефир', hero: 'zefir', kind: 'zefir' },
  { id: 'tinto', name: 'Тинто', hero: 'tinto', kind: 'tinto' },
  { id: 'lila', name: 'Лила', hero: 'lila', kind: 'lila', round: true },
  { id: 'gromych', name: 'Громыч', hero: 'D', kind: 'monsters' },
  { id: 'zhuzha', name: 'Жужа', hero: 'E', kind: 'monsters' },
  { id: 'pik', name: 'Пик', hero: 'F', kind: 'monsters' },
];
/** Прежние питомцы стали монстрами: в базе остались старые id, имя и наряд ребёнка сохраняются. */
const WAS = new Map([['mint', 'gromych'], ['frost', 'gromych'], ['puff', 'zhuzha'], ['ears', 'pik']]);
export const petId = (id) => WAS.get(id) ?? id;

/** Цвет места на живой плитке: виден, пока она грузится. */
const PLACE = { snezhok: '#8ba6bd', mila: '#6da3cf', ugolek: '#a86a7c', zefir: '#69c6ec', tinto: '#1d3a78', lila: '#cf9ec4', gromych: '#3f6876', zhuzha: '#cc7d90', pik: '#183a63' };
const wear = (slot) => ITEMS.filter((o) => o.slot === slot).map(({ id, name, icon }) => ({ id, name, icon: svg(icon) }));
export const CATALOG = {
  pets: PETS.map(({ id, name }) => ({ id, name, image: `/pet/${id}.jpg`, live: `/pet/tiles/${id}.webp`, color: PLACE[id] })),
  coat: [{ id: 'original', name: 'Свой цвет', swatch: 'conic-gradient(#ff7a1c,#ff3f8f,#7a3cf0,#1f7bff,#ff7a1c)' }, ...COATS].map(({ id, name, swatch, c }) => ({ id, name, swatch: swatch ?? `linear-gradient(${c})` })),
  scene: SCENES.map(({ id, name, swatch }) => ({ id, name, swatch })),
  head: wear('head'), neck: wear('neck'), face: wear('face'), around: Object.entries(AROUND).map(([id, [name, art]]) => ({ id, name, icon: svg(layers(art)) })),
  stickers: Object.entries({ star: 'Звезда', heart: 'Сердце', bolt: 'Молния', moon: 'Луна', flower: 'Цветок', paw: 'Лапка', smile: 'Улыбка', eye: 'Глазик', cat: 'Котик', frog: 'Лягушонок', rainbow: 'Радуга', cloud: 'Облачко', rocket: 'Ракета', planet: 'Планета', donut: 'Пончик', strawberry: 'Клубника', icecream: 'Мороженое', mushroom: 'Грибок', crown: 'Корона' }).map(([id, name]) => ({ id, name, icon: svg(layers(STICKERS[id])) })),
  maxStickers: 10,
};
/** Малыши — шарики: вместо шеи у них «Вокруг». */
const isBall = (pet) => { const p = PETS.find((p) => p.id === petId(pet)); return p?.kind === 'body' || !!p?.round; };
/** Как часть наряда выглядит на этом питомце: имя списка в каталоге. */
export const shownAs = (part, pet) => (part === 'neck' && isBall(pet) ? 'around' : part);
/** Наклейка: { id, p — место на теле, s — размер, r — поворот }. Раньше хранили только id, место тогда выбирает движок. */
const sticker = (o) => (typeof o === 'string' ? { id: o } : o);

/** Чего нет в каталоге, то не надеваем: старое приложение не ломается о новый наряд. */
function tidy(o = {}) {
  const has = (part, id) => (CATALOG[part].some((x) => x.id === id) ? id : null);
  return { coat: has('coat', o.coat) ?? 'original', scene: has('scene', o.scene) ?? 'sky', head: has('head', o.head), neck: has('neck', o.neck), face: has('face', o.face), stickers: (Array.isArray(o.stickers) ? o.stickers : []).map(sticker).filter((s) => has('stickers', s?.id)).slice(0, CATALOG.maxStickers) };
}

const LOAD = { body: () => import('./pet/body.js'), monsters: () => import('./pet/monsters.js'), zefir: () => import('./pet/paws.js'), tinto: () => import('./pet/paws.js'), lila: () => import('./pet/paws.js') };
/**
 * Питомец в box. Команды можно слать сразу: пока модель грузится, запоминается последнее состояние.
 * У малышей и монстров разные движки, у каждого свой холст: пока новый питомец не готов, виден прежний.
 * onMood(настроение) — питомец на экране сменил настроение, 'love' — его гладят.
 * onBusy(доля 0…1 или null) — питомец грузится дольше 0,3 с, null — закончил · onError(ошибка, что) — 'pet' без питомца не обойтись, 'item' не загрузилась вещь.
 * onReady(id или null) — питомец на экране и слушается, null — другой ещё бежит.
 * onStick(наклейки, выбрана ли одна) — ребёнок переставил наклейку.
 */
export function createPets(box, { onMood = () => {}, onBusy = () => {}, onError = () => {}, onStick = () => {}, onReady = () => {}, load3d = (kind) => LOAD[kind]() } = {}) {
  let pet, outfit = tidy(), mood = 'calm', ready = false, close = false, inset = [0, 0], room = false, sticking = false;
  const job = { pet: 0, item: 0 }; // отдельно: вещь не должна погасить загрузку и ошибку питомца
  const sides = {}; // движок → { canvas, engine, starting, lost }
  const now = () => sides[pet?.kind]?.engine;
  const place = () => now()?.setInsets(inset[0] + (room ? box.clientHeight * .12 : 0), inset[1]);
  const feel = (id) => { const same = id === mood; mood = id; if (ready && !same) onMood(id); };
  const paint = (e) => { e.setCoat(outfit.coat); e.setScene(outfit.scene); };
  const clothes = () => ({ head: outfit.head, neck: outfit.neck, face: outfit.face, stickers: outfit.stickers });
  let progress = 0, visible = false;
  async function load(what, work) {
    const mine = ++job[what], isPet = what === 'pet', slow = setTimeout(() => { if (isPet && mine === job.pet) { visible = true; onBusy(progress); } }, 300);
    if (isPet) { progress = 0; visible = false; }
    try { await work(); } catch (e) { if (mine === job[what]) onError(e, what); } finally { clearTimeout(slow); if (isPet && mine === job.pet) { visible = false; onBusy(null); } }
  }
  const step = (k) => { progress = k; if (visible) onBusy(k); };
  function side(kind) {
    if (sides[kind]) return sides[kind];
    const s = sides[kind] = { kind, canvas: document.createElement('canvas') };
    s.canvas.addEventListener('webglcontextrestored', () => { clearInterval(s.lost); s.lost = 0; s.starting = null; if (sides[kind] === s && pet.kind === kind) bring(pet); });
    return s;
  }
  function wake(s, hero) {
    if (s.starting) return s.starting;
    const mine = s.starting = load3d(s.kind).then(({ start }) => start(s.canvas, '/pet/', hero, (e) => drop(s, e), step)).then((e) => {
      if (mine !== s.starting) throw Error('Графика остановилась'); // пока грузились, её забрали
      s.engine = e; e.onItemError = (err) => onError(err, 'item');
      e.onStick = (list, chosen) => { outfit.stickers = list; onStick(list, chosen); };
      e.onPet = () => { if (mood !== 'think' && mood !== 'listen') onMood('love'); }; e.run();
    });
    return mine;
  }
  const bring = (next) => load('pet', async () => {
    const s = side(next.kind), shown = !s.canvas.hidden && s.canvas.isConnected;
    if (!shown) { s.canvas.hidden = false; box.prepend(s.canvas); } // под прежним: движку нужен размер холста
    await wake(s, next.hero);
    const e = s.engine; e.setClose(close); paint(e); if (e.look) Object.assign(e.look, clothes());
    await e.setHero(next.hero);
    if (s.kind !== pet.kind && e.free) { if (sides[s.kind] === s) delete sides[s.kind]; e.free(); s.canvas.remove(); } // пока грузился, выбрали другого
    if (next !== pet) return;
    place(); if (!shown) e.settle(); e.setMood(mood); e.setSticking?.(sticking); ready = true; onMood(mood);
    for (const o of Object.values(sides)) if (o !== s) { o.canvas.hidden = true; if (o.engine?.free) { delete sides[o.kind]; o.engine.free(); o.canvas.remove(); } } // тяжёлых держим по одному: у телефона мало места для графики
    if (!e.look) e.wear(clothes()).catch(e.onItemError); // монстры одеваются ещё в setHero
    onReady(next.id);
  });
  /** Телефон забрал графику, например пока приложение было свёрнуто. Обычно сразу возвращает: ждём и собираем питомца заново. */
  function drop(s, e) {
    if (s.lost) return;
    const forget = () => { delete sides[s.kind]; s.canvas.remove(); }; // спрятанный холст не чиним: понадобится — будет новый
    if (s.kind !== pet.kind) return forget();
    job.pet++; job.item++; onBusy(null); s.engine = s.starting = null; ready = false; onReady(null); let left = 8;
    s.lost = setInterval(() => { if (s.kind !== pet.kind) { clearInterval(s.lost); forget(); } else if (!document.hidden && !--left) { clearInterval(s.lost); onError(e, 'pet'); } }, 1000);
  }
  return {
    setPet(id) {
      const next = PETS.find((p) => p.id === petId(id)); if (!next) throw RangeError('Нет питомца ' + id);
      if (next === pet) return; pet = next; ready = false; onReady(null);
      if (!sides[next.kind]?.lost) bring(next);
    },
    /** Скачать заранее остальных с тем же движком. Монстры в пять раз тяжелее малышей, поэтому ждут, пока их выберут. */
    async preload() { try { const s = side(pet.kind); if (s.lost) return; await wake(s, pet.hero); for (const p of PETS) if (p.kind === s.kind) await s.engine.prefetch(p.hero); } catch {} },
    setOutfit(o) { outfit = tidy(o); const e = now(); if (e) { paint(e); load('item', () => e.wear(clothes())); } },
    /** Режим наклеек: палец двигает их по телу, рядом с питомцем — поворачивает его. Итог приходит в onStick(список, выбрана ли одна). */
    setSticking(on) { sticking = on; for (const s of Object.values(sides)) s.engine?.setSticking?.(on && s === sides[pet.kind]); },
    /** Игра: куда смотреть, его коснулись, свой ли у него мяч. */
    gaze(x, y) { now()?.gazeAt?.(x, y); }, bump() { now()?.bump?.(); }, reach(x, y) { return now()?.reachAt?.(x, y) ?? []; }, swat() { now()?.swat?.(); }, fetch(on) { const e = now(); e?.fetch?.(on); return !!e?.fetch && on; }, get fetches() { return !!now()?.fetch; }, /** Встать посередине. */ center() { now()?.center?.(); },
    /** Кнопки под питомцем: add(id), size(k), spin(рад), remove(), around(). */
    stick(what, ...a) { now()?.stick?.[what](...a); },
    setMood(id) { feel(id); now()?.setMood(id); },
    /** Речь: данные из play() и настроение, с которым питомец говорит. */
    say(speech) { if (speech.mood) feel(speech.mood); now()?.say(speech); },
    hush() { now()?.hush(); },
    setClose(on) { close = on; now()?.setClose(on); },
    setInsets(top, bottom) { inset = [top, bottom]; place(); },
    /** Место над головой для знака: камера чуть отходит. */
    setRoom(on) { room = on; place(); },
    crown() { const c = ready && now().crown(); return c ? { ...c, top: inset[0] } : null; },
    /** Свет лампочки на питомце, 0…1. */
    setGlow(k) { now()?.setGlow(k); },
  };
}
