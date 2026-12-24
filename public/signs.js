// Знаки эмоций над головой питомца. Второй прозрачный холст поверх 3D: ничего не скачивает, рисует, только пока знак живёт.
// Размеры — в долях роста питомца (u), поэтому на крупном плане знаки растут вместе с ним. y вверх отрицательный, 0 — макушка.
const FONT = 'Unbounded, sans-serif'; // как в app.css
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Появление с перелётом, как у мягкой игрушки: 0 → 1,15 → 1. */
const pop = (t, d = .42) => t <= 0 ? 0 : t >= d * 2 ? 1 : 1 - Math.exp(-t / d * 5) * Math.cos(t / d * 7.5);
const gone = (t, at, d = .28) => 1 - ss(at, at + d, t);

// ---- рисунки: объём от одного света справа сверху, как у самих питомцев
const g = (id, a, b, c, x = .62, y = .28) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r=".85"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
const shine = (x, y, a, b, r) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" transform="rotate(${r} ${x} ${y})" fill="#fff" opacity=".75"/>`;
const heart = (a, b, c) => [g('h', a, b, c), `<path d="M50 88C14 62 6 44 9 30C13 11 38 7 50 27C62 7 87 11 91 30C94 44 86 62 50 88Z" fill="url(#h)"/>${shine(70, 25, 10, 5.5, 28)}`];
const ball = (a, b, c) => [g('b', a, b, c), `<circle cx="50" cy="50" r="42" fill="url(#b)"/><path d="M10 40Q50 66 90 40L91 56Q50 84 9 56Z" fill="#fff" opacity=".55"/>${shine(66, 24, 11, 6, 30)}`];
const bulb = (on) => [g('g', ...(on ? ['#fffef0', '#ffe45c', '#ffb31a'] : ['#ffffff', '#dfeaf0', '#a9bfca'])) + g('m', '#e9eff2', '#9fb0b9', '#667a85'),
  `<path d="M50 4C28 4 13 20 13 40C13 55 22 62 28 70C31 74 32 77 32 80H68C68 77 69 74 72 70C78 62 87 55 87 40C87 20 72 4 50 4Z" fill="url(#g)"/>
   <path d="M38 78L34 48Q42 58 50 48Q58 58 66 48L62 78" fill="none" stroke="${on ? '#ff8a00' : '#7d929d'}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
   <path d="M31 80H69V88Q69 91 66 91H34Q31 91 31 88Z" fill="url(#m)"/><path d="M35 93H65V98Q65 101 62 101H38Q35 101 35 98Z" fill="url(#m)"/><path d="M41 103H59Q57 110 50 110Q43 110 41 103Z" fill="#54666f"/>${shine(68, 23, 11, 6, 40)}`];
const DRAW = {
  heart: heart('#ffb3c4', '#ff4f78', '#d81f55'), pink: heart('#ffd6f3', '#f58aec', '#cf55c4'),
  off: bulb(false), on: bulb(true),
  green: ball('#dcff8a', '#a0dc2c', '#5f9a10'), orange: ball('#ffe0b8', '#f79a3c', '#cc650f'), blue: ball('#cfd9ff', '#7f97f5', '#4a5fc9'),
  star: [g('s', '#fffbd0', '#ffd02e', '#f08c00'), `<path d="M50 6C54 6 60 31 64 34C68 37 93 37 94 41C95 45 74 59 72.500 64C71 69 80 91 76.500 94C73 97 54 81 50 81C46 81 27 97 23.500 94C20 91 29 69 27.500 64C26 59 5 45 6 41C7 37 32 37 36 34C40 31 46 6 50 6Z" fill="url(#s)"/>${shine(57, 30, 4, 9, -14)}`],
  drop: [g('d', '#e8fbff', '#62ccf5', '#1b86c9', .6, .55), `<path d="M50 6C56 24 82 46 82 66C82 84 68 95 50 95C32 95 18 84 18 66C18 46 44 24 50 6Z" fill="url(#d)"/>${shine(64, 60, 7, 12, 20)}`],
  cloud: [g('c', '#ffffff', '#f4f8fb', '#b7cbd8', .62, .2), `<path d="M27 82C11 82 4 70 7 58C9 49 17 44 25 45C25 28 38 17 53 19C65 20 74 28 77 39C90 38 97 49 95 61C93 74 84 82 72 82Z" fill="url(#c)"/>`],
  rain: [g('c', '#dfe8ee', '#a9bccb', '#6f889c', .62, .2), `<path d="M27 82C11 82 4 70 7 58C9 49 17 44 25 45C25 28 38 17 53 19C65 20 74 28 77 39C90 38 97 49 95 61C93 74 84 82 72 82Z" fill="url(#c)"/>`],
  ray: [`<radialGradient id="r"><stop offset="0" stop-color="#ffe98a" stop-opacity=".85"/><stop offset=".45" stop-color="#ffd84a" stop-opacity=".28"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient>`, `<circle cx="50" cy="50" r="50" fill="url(#r)"/>`],
};
const sprites = {};
for (const [id, [defs, body]] of Object.entries(DRAW)) {
  const im = new Image();
  im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="${id === 'on' || id === 'off' ? 291 : 256}" viewBox="0 0 100 ${id === 'on' || id === 'off' ? 114 : 100}"><defs>${defs}</defs>${body}</svg>`);
  im.decode().then(() => createImageBitmap(im)).then((b) => { sprites[id] = b; }, () => { sprites[id] = im; }); // растр заранее: рисовать дешевле
}
/** Знак из букв тем же шрифтом, что и заголовки. */
document.fonts.load(`800 230px ${FONT}`, '?!z');
function glyph(text, [a, b, c]) {
  const key = text + a; if (sprites[key]) return key;
  const el = document.createElement('canvas'), x = el.getContext('2d'); el.width = el.height = 256;
  x.font = `800 230px ${FONT}`; x.textAlign = 'center'; const m = x.measureText(text), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min(236 / h, 240 / m.width);
  x.translate(128, 128); x.scale(k, k); const y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, f = x.createLinearGradient(40, -h / 2, -30, h / 2);
  f.addColorStop(0, a); f.addColorStop(.45, b); f.addColorStop(1, c); x.fillStyle = f; x.fillText(text, 0, y);
  x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#ffffff90'; x.lineWidth = 7; x.translate(-4, 5); x.strokeText(text, 0, y); // светлый край со стороны света
  return sprites[key] = el, key;
}

// ---- сценки: t — секунды от начала, p — рисовалка, s — случайности одного показа. Вернула false — кончилась.
const SCENES = {
  // Лампочка выскакивает тусклой, моргает и загорается. Свет падает на шерсть.
  gotit(t, p) {
    const on = t > .5 && !(t > .58 && t < .66) && !(t > .78 && t < .83), end = gone(t, 3, .22), k = pop(t - .08, .34) * end, sway = Math.sin(t * 3.2) * .1 * Math.exp(-t * .5);
    const y = -.17 - .012 * Math.sin(t * 2.4), x = .1;
    if (on) p('ray', x, y, .62 * k * (1 + .05 * Math.sin(t * 9)), 0, .9);
    p(on ? 'on' : 'off', x, y, .2 * k * (on ? 1 + .14 * Math.exp(-(t - .5) * 7) : 1), sway + .16);
    if (on) for (let i = 0; i < 7; i++) { const a = -Math.PI + i / 6 * Math.PI, q = ss(.5, .95, t), w = 1 - ss(.75, 1.25, t); p.dash(x + Math.cos(a) * mix(.1, .17, q), y - .02 + Math.sin(a) * mix(.1, .17, q), a, .035 * w, '#ffc21a'); }
    p.glow = on ? end * (t < .9 ? 1 : .75) : 0;
    return t < 3.3;
  },
  // Сердце стукнуло дважды и улетело, два маленьких следом.
  joy(t, p) {
    const beat = (at) => Math.exp(-Math.pow((t - at) / .07, 2)), up = ss(1.7, 3.1, t);
    p('heart', .09 + Math.sin(up * 5) * .05, -.13 - up * .3, .2 * pop(t - .1) * (1 + .22 * beat(.95) + .15 * beat(1.17) + .22 * beat(1.55)) * (1 - .45 * up), .16 + Math.sin(up * 5) * .22, 1 - ss(.7, 1, up));
    for (const [at, x, z, c] of [[1.1, -.13, .085, 'pink'], [1.45, .24, .07, 'pink']]) { const q = clamp((t - at) / 1.7); p(c, x + Math.sin(q * 6 + x * 9) * .03, -.02 - q * .33, z * pop(t - at, .3), Math.sin(q * 6) * .25, 1 - ss(.65, 1, q)); }
    return t < 3.3;
  },
  // Любит: тихий поток сердечек с обеих сторон.
  love(t, p, s) {
    s.a ??= Array.from({ length: 9 }, (_, i) => ({ at: .1 + i * .36, x: (i % 2 ? 1 : -1) * (.1 + Math.random() * .2), z: .06 + Math.random() * .07, f: Math.random() * 6, c: i % 3 ? 'heart' : 'pink' }));
    for (const o of s.a) { const q = clamp((t - o.at) / 2.1); if (q > 0 && q < 1) p(o.c, o.x + Math.sin(q * 7 + o.f) * .035, .1 - q * .42, o.z * pop(t - o.at, .32), Math.sin(q * 7 + o.f) * .3, 1 - ss(.7, 1, q)); }
    return t < 5.2;
  },
  // Дурачится: жонглирует тремя шариками, под конец они падают на голову и отскакивают кто куда.
  laugh(t, p, s) {
    const T = 1.02, end = 3.1;
    ['green', 'orange', 'blue'].forEach((c, i) => {
      const at = (q) => { const n = Math.floor(q), f = q - n, d = n % 2 ? -1 : 1; return [d * mix(-.15, .15, f), -.06 - .19 * 4 * f * (1 - f)]; };
      const k = pop(t - .05 - i * .1, .3), start = end + i * .11;
      if (t < start) { const [x, y] = at(t / T * 1.5 + i * 2 / 3 + 2); p(c, x, y, .115 * k, t * 5 + i); return; }
      const o = (s[i] ??= (() => { const [x, y] = at(start / T * 1.5 + i * 2 / 3 + 2); return { x, y, vx: [.34, -.4, .12][i], vy: -.2, t: start, hit: 0 }; })()), dt = Math.min(.05, t - o.t); o.t = t;
      o.vy += 2.6 * dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.y > -.03 && Math.abs(o.x) < .22 && o.vy > 0 && o.hit < 2) { o.y = -.03; o.vy *= -.62; o.vx += Math.sign(o.x || 1) * .16; o.hit++; }
      p(c, o.x, o.y, .115, t * 5 + i, 1 - ss(.25, .6, o.y));
    });
    return t < end + 2.1;
  },
  surprised(t, p) {
    const k = pop(t - .02, .26) * gone(t, 1.75, .18), j = Math.exp(-t * 3.5) * Math.sin(t * 46) * .025;
    p(p.text('!', ['#fff6c9', '#ffb02e', '#ef6a00']), .02 + j, -.16, .25 * k, .1 + j * 3);
    for (let i = 0; i < 5; i++) { const a = -Math.PI * (.12 + i * .19), q = ss(.02, .4, t); p.dash(.02 + Math.cos(a) * mix(.1, .22, q), -.13 + Math.sin(a) * mix(.1, .2, q), a, .05 * (1 - ss(.3, .65, t)), '#fff'); }
    return t < 2;
  },
  // Два вопроса качаются вразнобой, большой в конце устаёт и валится набок.
  confused(t, p) {
    const C = ['#e6d8ff', '#8f7bf0', '#5540c0'], fall = ss(2.7, 3.1, t);
    p(p.text('?', C), .08 + fall * .06, -.15 + fall * .03, .24 * pop(t - .1, .4) * gone(t, 3.05, .25), .12 + Math.sin(t * 3.4) * .17 + fall * 1.1);
    p(p.text('?', ['#ffe0fa', '#f58aec', '#c24fb8']), -.17, -.06 - .01 * Math.sin(t * 3), .13 * pop(t - .75, .36) * gone(t, 2.6), -.25 + Math.sin(t * 4.1 + 2) * .2);
    return t < 3.4;
  },
  // Думает, пока ждём ответ: пузырьки поднимаются, в облаке бегут точки. Держится, сколько нужно.
  think(t, p, s, stop) {
    const e = stop === null ? 1 : gone(t, stop, .25), b = Math.sin(t * 1.7) * .006;
    p('cloud', .085, .01 + b, .055 * pop(t - .1, .3) * e); p('cloud', .125, -.055 - b, .085 * pop(t - .28, .3) * e);
    p('cloud', .19, -.17 + b, .27 * pop(t - .5, .4) * e);
    for (let i = 0; i < 3; i++) { const w = Math.max(0, Math.sin(t * 4.4 - i * .85)); p.dot(.135 + i * .052, -.163 + b - w * .022, .0135 * pop(t - .8 - i * .09, .25) * e, '#3f7f9c'); }
    return stop === null || t < stop + .3;
  },
  // Капля пота: набухла, поползла, упала.
  worried(t, p) {
    for (const [at, x] of [[.15, .2], [1.35, -.2]]) { const q = t - at; if (q < 0) continue; const slide = ss(.5, 1.3, q) * .1, drop = Math.max(0, q - 1.3); p('drop', x + Math.sign(x) * slide * .35, .03 + slide + drop * drop * 1.3, .105 * pop(q, .45), Math.sign(-x) * .18, 1 - ss(.25, .5, drop)); }
    return t < 3.2;
  },
  sad(t, p) {
    const k = pop(t - .15, .5) * gone(t, 3.7, .3), x = .02 + Math.sin(t * .9) * .025;
    for (let i = 0; i < 6; i++) { const q = ((t * 1.15 + i * .37) % 1); if (t > .7 && t < 3.6) p('drop', x - .09 + i * .036, -.12 + q * .14, .046, 0, (1 - q) * .95); }
    p('rain', x, -.17, .29 * k); return t < 4.1;
  },
  proud(t, p) {
    const q = ss(.05, .75, t), a = Math.PI * (1 - q), end = gone(t, 3, .25), y = mix(.1, -.16, q) - Math.sin(q * Math.PI) * .08, turn = Math.cos(Math.max(0, 1 - (t - .1) / 1.1) ** 2 * TAU * 2);
    p('star', .06 - Math.sin(a) * .16 * (1 - q), y, .22 * pop(t - .05, .3) * end, .12 + (1 - q) * -1.6, 1, Math.max(.12, Math.abs(turn)));
    for (const [at, x, h, z] of [[1.2, -.12, -.2, .05], [1.55, .21, -.25, .06], [1.95, -.05, -.31, .04], [2.3, .24, -.09, .045]]) p.twinkle(x, h, z * Math.sin(Math.PI * clamp((t - at) / .7)), (t - at) * 1.2);
    return t < 3.3;
  },
  sleepy(t, p, s, stop) {
    const Z = p.text('z', ['#f0f4ff', '#a9b9ff', '#6478d8']); let live = false;
    for (let i = Math.max(0, Math.floor((t - 3.2) / .95)); i * .95 < t; i++) { const q = (t - i * .95) / 3; if (q < 1) { live = true; p(Z, .07 + q * .17 + Math.sin(q * 7 + i) * .025, -.02 - q * .33, mix(.06, .15, q), .2 + Math.sin(q * 6 + i) * .2, Math.min(1, q * 8) * (1 - ss(.7, 1, q))); } }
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
    const dt = Math.min(.04, (now - prev) / 1000 || .016); prev = now; raf = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, w = Math.round(W * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); }
    const c = W && crown(); let glow = 0;
    if (!c) list = []; // экран закрыли
    else {
      if (!held) { ox = c.x; oy = c.y; vx = vy = 0; held = true; }
      for (let i = 0; i < 2; i++) { const q = dt / 2; vx += ((c.x - ox) * 170 - vx * 17) * q; vy += ((c.y - oy) * 170 - vy * 17) * q; ox += vx * q; oy += vy * q; }
      // Под текстом тесно (маленький экран, высокая шляпа): знак меньше, ниже и сбоку от шляпы, но слова не закрывает.
      const space = oy - c.hat - c.top, need = c.u * .43, k = clamp(space / need, .6, 1), low = Math.max(0, need * k - space), side = c.u * .36 * ss(0, c.u * .15, low);
      const u = c.u * 1.28 * k, tilt = clamp((c.x - ox) / u * -5, -.5, .5), set = (px, py, r = 0, sx = 1) => { const up = ss(.08, -.02, py), X = ox + px * u + tilt * py * u * -.6 + side * up, Y = oy - (c.hat - low) * up + py * u, z = Math.cos(r) * dpr, s = Math.sin(r) * dpr; x.setTransform(z * sx, s * sx, -s, z, X * dpr, Y * dpr); };
      const p = (id, px, py, size, r = 0, a = 1, sx = 1) => { const im = sprites[id]; if (!im || size <= 0 || a <= 0) return; const e = size * u, k = im.height / im.width; set(px, py, r + tilt, sx); x.globalAlpha = Math.min(1, a) * p.fade; x.drawImage(im, -e / 2, -e * k / 2, e, e * k); };
      p.text = glyph;
      p.dot = (px, py, r, color) => { if (r <= 0) return; set(px, py); x.globalAlpha = 1; x.fillStyle = color; x.beginPath(); x.arc(0, 0, r * u, 0, TAU); x.fill(); };
      p.dash = (px, py, r, len, color) => { if (len <= .002) return; set(px, py, r); x.globalAlpha = 1; x.strokeStyle = color; x.lineWidth = .013 * u; x.lineCap = 'round'; x.beginPath(); x.moveTo(-len * u / 2, 0); x.lineTo(len * u / 2, 0); x.stroke(); };
      p.twinkle = (px, py, r, turn) => { if (r <= 0) return; set(px, py, turn); x.globalAlpha = 1; x.fillStyle = '#fff'; const e = r * u, m = e * .16; x.beginPath(); x.moveTo(e, 0); for (let i = 0; i < 4; i++) { const b = (i + .5) * TAU / 4, a = (i + 1) * TAU / 4; x.quadraticCurveTo(Math.cos(b) * m, Math.sin(b) * m, Math.cos(a) * e, Math.sin(a) * e); } x.fill(); };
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
