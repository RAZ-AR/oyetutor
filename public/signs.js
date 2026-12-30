// Знаки эмоций над головой питомца. Второй прозрачный холст поверх 3D: ничего не скачивает, рисует, только пока знак живёт.
// Размеры — в долях роста питомца (u), поэтому на крупном плане знаки растут вместе с ним. y вверх отрицательный, 0 — макушка.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Появление с перелётом, как у мягкой игрушки: 0 → 1,15 → 1. */
const pop = (t, d = .42) => t <= 0 ? 0 : t >= d * 2 ? 1 : 1 - Math.exp(-t / d * 5) * Math.cos(t / d * 7.5);
const gone = (t, at, d = .28) => 1 - ss(at, at + d, t);

// ---- кисть: комиксовый рисунок. Живой тёмный контур, плоская заливка, одна тень. Контур перерисован трижды и «дышит», как в мультфильме от руки.
const INK = '#1a1c38', SVG = 'http://www.w3.org/2000/svg', BOIL = 3;
const Y = ['#ffd21f', '#ff9d0a'], R = ['#ff4457', '#c9173f'], B = ['#4cc6ff', '#1a7fe0'], P = ['#ff8fd6', '#e0479f'], G = ['#a4e62e', '#5aa80f'], O = ['#ff9a3d', '#e05a0c'], V = ['#9d86ff', '#6243d6'], W = ['#ffffff', '#c3d9ea'];
/** Точки контура из записи SVG, шаг около 2,5. */
function trace(d) {
  const el = document.createElementNS(SVG, 'path'); el.setAttribute('d', d);
  const n = Math.max(3, Math.round(el.getTotalLength() / 2.5)), closed = /z$/i.test(d);
  return { closed, at: Array.from({ length: n }, (_, i) => { const q = el.getPointAtLength(el.getTotalLength() * i / (closed ? n : n - 1)); return [q.x, q.y]; }) };
}
/** Рука дрожит: плавно и каждый раз чуть иначе. */
const shake = ({ closed, at }, amp, seed) => at.map(([x, y], i) => { const a = i / at.length * TAU; return [x + amp * (Math.sin(a * 3 + seed * 2.1) + Math.sin(a * 7 + seed * 4.7) * .6), y + amp * (Math.cos(a * 4 + seed * 3.3) + Math.sin(a * 6 + seed * 1.3) * .6)]; });
const poly = (path, at) => { at.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); return path; };
/** Линия пером: толще снизу слева, где тень, у открытой линии концы тонкие. */
function pen(at, closed, w) {
  const n = at.length, l = [], r = [];
  at.forEach(([x, y], i) => {
    const p = at[closed ? (i + n - 1) % n : Math.max(0, i - 1)], q = at[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1, nx = dy / m, ny = -dx / m;
    const h = w / 2 * (closed ? 1 + .35 * (ny - nx) * .7 : .25 + .85 * Math.sin(Math.PI * (.08 + .84 * i / (n - 1))));
    l.push([x + nx * h, y + ny * h]); r.unshift([x - nx * h, y - ny * h]);
  });
  const path = new Path2D(); if (closed) { poly(path, l); poly(path, r); } else poly(path, [...l, ...r]); return path;
}
// Поле 100 × 100. Часть: [контур, [цвет, тень]] — фигура; [линия] — штрих пером; [линия, цвета, толщина] — толстая буква.
const heart = (c) => [['M50 90C18 66 5 46 9 29C14 10 39 8 50 29C60 7 87 9 91 29C95 47 82 66 50 90Z', c], ['M68 22Q79 23 80 34', '#fff']];
const ball = (c) => [['M50 8C74 8 92 26 92 50C92 75 74 92 50 92C25 92 8 74 8 50C8 26 26 8 50 8Z', c], ['M12 34Q50 58 88 34'], ['M12 66Q50 88 88 66'], ['M64 19Q74 23 78 31', '#fff']];
const bulb = (c, on) => [['M36 76H64L62 96Q50 104 38 96Z', ['#8d9bb5', '#5b6784']], ['M50 4C26 4 11 21 13 42C14 57 27 62 33 78H67C73 62 86 57 87 42C89 21 74 4 50 4Z', c], ['M40 76L35 47L45 56L50 44L55 56L65 47L60 76', on ? '#e8590c' : INK], ['M37 86L63 84'], ['M66 15Q76 20 77 32', '#fff']];
const star = (c) => [['M52 5L65 35L96 39L72 60L80 93L50 76L21 94L28 61L4 40L37 35Z', c], ['M52 20L58 36', '#fff']];
const CLOUD = 'M24 80C8 82 2 66 11 56C4 42 17 31 28 36C31 17 54 13 62 28C77 20 92 32 86 47C100 54 96 76 80 76C74 86 58 87 52 79C44 88 30 88 24 80Z';
const DRAW = {
  heart: heart(R), pink: heart(P), green: ball(G), orange: ball(O), blue: ball(B), star: star(Y), redstar: star(R), bluestar: star(B),
  off: bulb(W, false), on: bulb(Y, true),
  drop: [['M56 5C60 28 82 48 80 68C78 86 64 95 49 94C32 93 20 82 21 65C22 46 48 30 56 5Z', B], ['M66 62Q66 76 55 80', '#fff']],
  sweat: [['M8 50C28 30 74 24 88 38C100 52 88 70 70 70C48 70 28 58 8 50Z', B]],
  cloud: [[CLOUD, W], ['M34 47Q40 40 48 43'], ['M66 62Q74 62 77 55']],
  rain: [[CLOUD, ['#a9b6d3', '#6c7ba3']], ['M34 47Q40 40 48 43'], ['M66 62Q74 62 77 55']],
  puff: [['M50 10C76 8 93 28 91 51C90 76 72 92 49 91C24 90 8 72 9 49C10 26 27 11 50 10Z', W]],
  wedge: [['M40 95L23 9L75 5L61 95Z', Y]],
  spark: [['M50 2Q55 43 97 50Q56 57 51 98Q45 57 3 50Q45 43 50 2Z', Y]],
  bang: [['M29 6L73 4L60 62L43 63Z', R], ['M51 72C62 71 66 78 65 85C64 94 56 97 50 96C41 96 37 90 38 83C39 76 44 72 51 72Z', R], ['M63 14L58 40', '#fff']],
  what: [['M27 30C28 12 48 9 60 14C78 22 74 41 61 49C52 54 50 58 50 66', B, 17], ['M49 90L50 90', B, 18], ['M36 25Q42 17 52 18', '#fff']],
  z: [['M24 24L74 22L27 76L78 75', V, 15]],
  // Клубок мыслей и пружинка от головы к лампочке рисуются на глазах, см. p.line.
  tangle: ['M' + Array.from({ length: 110 }, (_, i) => { const a = i / 109 * TAU * 7, turn = a * .29, e = 34 - 5 * Math.sin(a * .7), f = 20 + 8 * Math.sin(a * .43); return `${(46 + Math.cos(a) * Math.cos(turn) * e - Math.sin(a) * Math.sin(turn) * f).toFixed(1)} ${(42 + Math.cos(a) * Math.sin(turn) * e + Math.sin(a) * Math.cos(turn) * f).toFixed(1)}`; }).join('L') + 'L76 76L88 78L84 90L98 96'],
  zig: ['M46 96L58 72L42 52L60 30L50 6'],
};
const shapes = new Map(), lines = {};
/** Готовые контуры фигуры: толщина пера одна на всех знаках, поэтому зависит от размера. */
function shape(id, size) {
  const key = id + size; let s = shapes.get(key); if (s) return s;
  const w = Math.min(11, PEN / size * 100), parts = DRAW[id].map(([d, color, thick]) => ({ t: trace(d), color, thick }));
  shapes.set(key, s = Array.from({ length: BOIL }, (_, k) => parts.map(({ t, color, thick }, i) => {
    const at = shake(t, w * .13, k * 5 + i);
    if (thick) { const c = new Path2D(); at.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y))); return { thick: c, w: thick, edge: thick + w * 1.9, color }; }
    return t.closed ? { fill: poly(new Path2D(), at), ink: pen(at, true, w), color } : { ink: pen(at, false, w * .95), line: color ?? INK };
  })));
  return s;
}
const PEN = .0155; // толщина контура в долях роста

/** Жёлтые клинья по кругу у самой головы: angles — куда смотрят. */
const fan = (p, t, at, x, y, r, angles, size, hold) => angles.forEach((a, i) => { const k = pop(t - at - i * .05, .24) * gone(t, at + hold, .16); p('wedge', x + Math.cos(a) * r, y + Math.sin(a) * r, size * (i === 1 ? 1.25 : 1), k, a + Math.PI / 2); });

// ---- сценки: t — секунды от начала, p — рисовалка, s — случайности одного показа. Вернула false — кончилась.
const SCENES = {
  // Пружинка от головы, лампочка моргает и загорается. Свет падает на питомца.
  gotit(t, p) {
    const on = t > .5 && !(t > .58 && t < .66) && !(t > .78 && t < .83), end = gone(t, 3, .22), k = pop(t - .08, .34) * end, x = .1, y = -.19 - .01 * Math.sin(t * 2.4);
    p.line('zig', .06, -.045, .09, ss(2.7, 3, t), ss(0, .22, t));
    p(on ? 'on' : 'off', x, y, .22, k * (on ? 1 + .16 * Math.exp(-(t - .5) * 7) : 1), .14 + Math.sin(t * 3.2) * .1 * Math.exp(-t * .5));
    if (on) for (let i = 0; i < 6; i++) { const a = -Math.PI * 1.08 + .14 + i * .69, q = .165 + .01 * Math.sin(t * 8 + i * 3); p.dash(x + Math.cos(a) * q, y - .02 + Math.sin(a) * q, a, .075 * pop(t - .5 - i * .03, .25) * end, i % 2 ? INK : '#ff9d0a'); }
    p.glow = on ? end * (t < .9 ? 1 : .75) : 0;
    return t < 3.3;
  },
  // Сердце стукает, от него расходятся дуги, потом улетает. Два маленьких следом.
  joy(t, p) {
    const beat = (at) => Math.exp(-(((t - at) / .07) ** 2)), up = ss(1.9, 3.1, t), x = .09 + Math.sin(up * 5) * .05, y = -.15 - up * .22;
    p('heart', x, y, .21, pop(t - .1) * (1 + .24 * beat(.95) + .16 * beat(1.17) + .24 * beat(1.6)) * (1 - ss(.55, 1, up)), .16 + Math.sin(up * 5) * .22);
    for (const at of [.95, 1.6]) for (const side of [-1, 1]) { const q = clamp((t - at) / .42); if (q > 0 && q < 1) for (const j of [-1, 0, 1]) p.dash(x + side * (.13 + q * .04), y + j * .06, side * j * .5 + (side < 0 ? Math.PI : 0), .075 * Math.sin(q * Math.PI), INK); }
    for (const [at, hx, z] of [[1.1, -.16, .1], [1.45, .27, .08]]) { const q = clamp((t - at) / 1.7); p('pink', hx + Math.sin(q * 6 + hx * 9) * .03, .02 - q * .3, z, pop(t - at, .3) * (1 - ss(.75, 1, q)), Math.sin(q * 6) * .25); }
    return t < 3.3;
  },
  // Любит: тихий поток сердечек с обеих сторон.
  love(t, p, s) {
    s.a ??= Array.from({ length: 9 }, (_, i) => ({ at: .1 + i * .36, x: (i % 2 ? 1 : -1) * (.2 + Math.random() * .16), z: [.075, .11, .14][i % 3], f: Math.random() * 6, c: i % 3 ? 'heart' : 'pink' }));
    for (const o of s.a) { const q = clamp((t - o.at) / 2.1); if (q > 0 && q < 1) p(o.c, o.x + Math.sin(q * 7 + o.f) * .035, .1 - q * .42, o.z, pop(t - o.at, .32) * (1 - ss(.75, 1, q)), Math.sin(q * 7 + o.f) * .3); }
    return t < 5.2;
  },
  // Дурачится: жонглирует тремя шариками, под конец они падают на голову и отскакивают кто куда.
  laugh(t, p, s) {
    const T = 1.02, end = 3.1; p.ring = true;
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const a = (side < 0 ? Math.PI : 0) - side * (.15 + i * .3), q = .35 + .02 * Math.sin(t * 16 + i * 2); p.dash(Math.cos(a) * q, .2 + Math.sin(a) * q, a, .1 * pop(t - .3 - i * .06, .2) * gone(t, end, .2) * (.75 + .25 * Math.sin(t * 16 + i)), INK); }
    p.ring = false;
    ['green', 'orange', 'blue'].forEach((c, i) => {
      const at = (q) => { const n = Math.floor(q), f = q - n, d = n % 2 ? -1 : 1; return [d * mix(-.15, .15, f), -.07 - .19 * 4 * f * (1 - f)]; };
      const start = end + i * .11, q = t / T * 1.5 + i * 2 / 3 + 2;
      if (t < start) {
        const [x, y] = at(q), [bx, by] = at(q - .12); // чёрточки следа
        if (t > .5) for (const j of [-.032, .032]) { const a = Math.atan2(y - by, x - bx), d = .085; p.dash(x - Math.cos(a) * d - Math.sin(a) * j, y - Math.sin(a) * d + Math.cos(a) * j, a, .05, INK); }
        p(c, x, y, .125, pop(t - .05 - i * .1, .3), t * 5 + i); return;
      }
      const o = (s[i] ??= (() => { const [x, y] = at(start / T * 1.5 + i * 2 / 3 + 2); return { x, y, vx: [.34, -.4, .12][i], vy: -.2, t: start, hit: 0 }; })()), dt = Math.min(.05, t - o.t); o.t = t;
      o.vy += 2.6 * dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.y > -.03 && Math.abs(o.x) < .22 && o.vy > 0 && o.hit < 2) { o.y = -.03; o.vy *= -.62; o.vx += Math.sign(o.x || 1) * .16; o.hit++; }
      p(c, o.x, o.y, .125, 1 - ss(.3, .6, o.y), t * 5 + i);
    });
    return t < end + 2.1;
  },
  surprised(t, p) {
    const j = Math.exp(-t * 3.5) * Math.sin(t * 46) * .025;
    p('bang', -.02 + j, -.17, .27, pop(t - .02, .26) * gone(t, 1.85, .18), -.1 + j * 3);
    p.ring = true; fan(p, t, .1, 0, .22, .37, [-.75, -.42, -.1], .115, 1.6); fan(p, t, .1, 0, .22, .37, [-2.39, -2.72, -3.04], .115, 1.6); p.ring = false;
    return t < 2.1;
  },
  // Вопрос качается, рядом мысли сматываются в клубок. Под конец вопрос валится набок.
  confused(t, p) {
    const fall = ss(2.7, 3.1, t);
    p('what', .15 + fall * .06, -.14 + fall * .03, .25, pop(t - .1, .4) * gone(t, 3.05, .25), .14 + Math.sin(t * 3.4) * .15 + fall * 1.1);
    p.line('tangle', -.14, -.1, .2, ss(2.7, 3.3, t), ss(.35, 1.7, t), Math.sin(t * 2) * .08);
    return t < 3.4;
  },
  // Думает, пока ждём ответ: пузырьки поднимаются, в облаке прыгают точки. Держится, сколько нужно.
  think(t, p, s, stop) {
    const e = stop === null ? 1 : gone(t, stop, .25), b = Math.sin(t * 1.7) * .006;
    p('puff', .08, .0 + b, .045, pop(t - .1, .3) * e); p('puff', .115, -.05 - b, .07, pop(t - .28, .3) * e);
    p('cloud', .19, -.18 + b, .31, pop(t - .5, .4) * e);
    for (let i = 0; i < 3; i++) { const w = Math.max(0, Math.sin(t * 4.4 - i * .85)); p.dot(.13 + i * .058, -.168 + b - w * .024, .017 * pop(t - .8 - i * .09, .25) * e, [R, Y, B][i][0]); }
    return stop === null || t < stop + .3;
  },
  // Капли брызжут в обе стороны, большая ползёт по виску.
  worried(t, p) {
    p.ring = true; // вокруг головы: шляпа и теснота сверху не сдвигают
    for (const at of [.1, 1.15, 2.2]) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const q = clamp((t - at - i * .04) / .85), a = -.95 + i * .42, r = mix(.29, .42, ss(0, .7, q)); if (q <= 0 || q >= 1) continue;
      p('sweat', side * Math.cos(a) * r, .2 + Math.sin(a) * r, [.11, .145, .11][i], Math.min(1, q * 6) * (1 - ss(.6, 1, q)), side > 0 ? a : Math.PI - a);
    }
    const q = t - .5, slide = ss(.4, 2, q) * .12; if (q > 0) p('drop', .15 + slide * .25, .05 + slide, .13, pop(q, .4) * gone(t, 3.1, .25), -.12); p.ring = false;
    return t < 3.4;
  },
  // Тучка с дождём, по лбу сползают синие чёрточки.
  sad(t, p) {
    const x = .02 + Math.sin(t * .9) * .025;
    for (let i = 0; i < 6; i++) { const q = (t * 1.15 + i * .37) % 1; if (t > .7 && t < 3.6) p.dash(x - .1 + i * .04, -.11 + q * .13, Math.PI / 2 + .12, .075 * Math.sin(q * Math.PI), B[1]); }
    p('rain', x, -.19, .31, pop(t - .15, .5) * gone(t, 3.7, .3)); return t < 4.1;
  },
  // Три звезды взлетают со следом, как салют, вокруг вспыхивают искры.
  proud(t, p) {
    for (const [c, a, r, z, at] of [['redstar', -2.5, .2, .13, .12], ['bluestar', -.64, .2, .13, .22], ['star', -1.54, .22, .21, 0]]) {
      const q = 1 - (1 - clamp((t - at) / .5)) ** 3, end = gone(t, 3 + at * .6, .22), at0 = mix(.04, r, q), y0 = -.015;
      for (const j of c === 'star' ? [-.03, 0, .03] : [-.018, .018]) p.dash(Math.cos(a) * at0 * .45 + j, y0 + Math.sin(a) * at0 * .45, a, at0 * .42 * (1 - ss(.5, 1.1, t - at)), INK);
      p(c, Math.cos(a) * at0, y0 + Math.sin(a) * at0 + Math.sin(t * 3 + a) * .006, z, pop(t - at, .3) * end, (1 - q) * -3 + Math.sin(t * 2.6 + a * 3) * .12);
    }
    for (const [at, x, y, z] of [[.9, -.3, .1, .085], [1.25, .31, .05, .11], [1.7, -.33, -.06, .07], [2.05, .3, .19, .075]]) p('spark', x, y, z, Math.sin(Math.PI * clamp((t - at) / .8)), (t - at) * .5);
    return t < 3.4;
  },
  sleepy(t, p, s, stop) {
    let live = false;
    for (let i = Math.max(0, Math.floor((t - 3.2) / .95)); i * .95 <= t; i++) { const q = (t - i * .95) / 3; if (q < 1) { live = true; p('z', .07 + q * .17 + Math.sin(q * 7 + i) * .025, -.02 - q * .3, .16, mix(.4, 1, q) * Math.min(1, q * 8) * (1 - ss(.82, 1, q)), .1 + Math.sin(q * 6 + i) * .2); } }
    return live && (stop === null || t < stop + .3);
  },
};
const HOLDS = ['think', 'sleepy']; // держатся, пока держится настроение; остальные играют один раз

/**
 * Холст знаков. crown() → { x, y, u, hat, top } или null: макушка и рост питомца в пикселях, высота шляпы, где кончается текст.
 * onGlow(0…1) — сколько света от лампочки, onBusy(да/нет) — есть ли над головой знак.
 * Знак держится за голову пружиной: запаздывает за поворотом и кивком, поэтому кажется живым, а не наклейкой.
 */
export function createSigns(canvas, { crown, onGlow = () => {}, onBusy = () => {} }) {
  const x = canvas.getContext('2d'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let list = [], raf = 0, prev = 0, held = false, ox = 0, oy = 0, vx = 0, vy = 0, shown = 0;
  function frame(now) {
    const dt = clamp((now - prev) / 1000, 0, .04); prev = now; raf = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, w = Math.round(W * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); }
    const c = W && crown(); let glow = 0;
    if (!c) list = []; // экран закрыли
    else {
      if (!held) { ox = c.x; oy = c.y; vx = vy = 0; held = true; }
      for (let i = 0; i < 2; i++) { const q = dt / 2; vx += ((c.x - ox) * 170 - vx * 17) * q; vy += ((c.y - oy) * 170 - vy * 17) * q; ox += vx * q; oy += vy * q; }
      // Под текстом тесно (маленький экран, высокая шляпа): знак меньше, ниже и сбоку от шляпы, но слова не закрывает.
      const space = oy - c.hat - c.top, need = c.u * .48, k = clamp(space / need, .6, 1), low = Math.max(0, need * k - space), side = c.u * .36 * ss(0, c.u * .15, low);
      const u = c.u * 1.28 * k, tilt = clamp((c.x - ox) / u * -5, -.5, .5), set = (px, py, r = 0) => { const up = p.ring ? 0 : ss(.08, -.02, py), e = p.ring ? c.u * 1.28 : u, X = ox + px * e + tilt * py * e * -.6 + side * up, Y = oy - (c.hat - low) * up + py * e, z = Math.cos(r) * dpr, s = Math.sin(r) * dpr; x.setTransform(z, s, -s, z, X * dpr, Y * dpr); };
      const boil = reduced ? 0 : Math.floor(now / 130) % BOIL, box = (px, py, r, e) => { set(px, py, r + tilt); x.scale(e / 100, e / 100); x.translate(-50, -50); x.globalAlpha = p.fade; };
      const p = (id, px, py, size, k = 1, r = 0) => {
        if (k <= .02) return; box(px, py, r, size * k * u);
        for (const a of shape(id, size)[boil]) {
          if (a.thick) { x.lineCap = x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = a.edge; x.stroke(a.thick); x.strokeStyle = a.color[1]; x.lineWidth = a.w; x.stroke(a.thick); x.translate(1.5, -1.5); x.strokeStyle = a.color[0]; x.lineWidth = a.w - 3; x.stroke(a.thick); x.translate(-1.5, 1.5); continue; }
          if (a.fill) { x.save(); x.clip(a.fill); x.fillStyle = a.color[1]; x.fill(a.fill); x.translate(8, -7); x.fillStyle = a.color[0]; x.fill(a.fill); x.restore(); } // тень — та же фигура со сдвигом
          x.fillStyle = a.line ?? INK; x.fill(a.ink, a.fill ? 'evenodd' : 'nonzero');
        }
      };
      /** Линия рисуется на глазах: видна часть от a до b. */
      p.line = (id, px, py, size, a, b, r = 0) => { const at = shake(lines[id] ??= trace(DRAW[id][0]), .5, boil), cut = at.slice(Math.floor(a * at.length), Math.ceil(b * at.length)); if (cut.length < 3) return; box(px, py, r, size * u); x.fillStyle = INK; x.fill(pen(cut, false, PEN / size * 80)); };
      p.dot = (px, py, r, color) => { if (r <= 0) return; set(px, py); x.globalAlpha = p.fade; x.beginPath(); x.arc(0, 0, r * u, 0, TAU); x.fillStyle = color; x.fill(); x.strokeStyle = INK; x.lineWidth = PEN * .7 * u; x.stroke(); };
      /** Штрих пером: острый с обоих концов. */
      p.dash = (px, py, r, len, color) => { if (len <= .004) return; set(px, py, r); const l = len * u / 2, w = PEN * u * 1.45; x.globalAlpha = p.fade; x.fillStyle = color; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(l * .3, -w, l, 0); x.quadraticCurveTo(l * .3, w, -l, 0); x.fill(); };
      list = list.filter((o) => {
        o.t += dt; p.glow = 0; p.fade = o.stop === null ? 1 : gone(o.t, o.stop, .28);
        // Кто просил меньше движения, видит неподвижный знак.
        const alive = SCENES[o.mood](reduced ? 1.05 : o.t, p, o.s, reduced ? null : o.stop);
        glow = Math.max(glow, p.glow);
        return reduced ? (o.stop === null ? HOLDS.includes(o.mood) || o.t < 2.5 : false) : alive;
      });
      x.globalAlpha = 1;
    }
    shown += (glow - shown) * (1 - Math.exp(-dt * 26)); if (shown < .01 && !glow) shown = 0; onGlow(shown);
    if (list.length || shown) raf = requestAnimationFrame(frame);
    else { held = false; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); onBusy(false); }
  }
  /** Показать знак настроения, прежний уходит. У настроений без знака ничего не появляется. */
  return (mood) => {
    list = list.filter((o) => HOLDS.includes(o.mood));
    for (const o of list) o.stop ??= o.t;
    if (Object.hasOwn(SCENES, mood)) { list.push({ mood, t: 0, s: {}, stop: null }); onBusy(true); }
    if (list.length && !raf) { prev = performance.now(); raf = requestAnimationFrame(frame); }
  };
}
