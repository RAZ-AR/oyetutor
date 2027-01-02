// Наклейки пальцем, одинаково у всех питомцев. Место хранится на теле в покое, поэтому наклейка едет вместе с кожей.
// В базе мерки малышей (рост 2, y вверх, лицо в +z): to и from переводят их в мерки питомца и обратно, unit — во столько раз он меньше.
const { abs, atan2, cos, hypot, max, min, round, sin, PI } = Math, TAU = 2 * PI;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unitOf = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (x, a, b) => min(b, max(a, x)), wrap = (a) => ((a + PI) % TAU + TAU) % TAU - PI, near3 = (v) => round(v * 1000) / 1000, vec = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
/** Размер наклейки: сначала, самый маленький, самый большой. Сколько их бывает. Палец толстый: ближе REACH пикселей — значит, попал. */
const SIZE = .42, SMALL = .2, BIG = .8, MAX = 10, REACH = 34;

/**
 * o: ids — рисунки · skin() → { pos, nor, idx, bones, weights } в покое, по четыре кости · mats() → матрицы «кость → экран»
 * up, front — оси питомца · spots() — свободные места [вбок, высота] спереди · view() — на сколько к зрителю повёрнут бок · turn(рад) — повернуть питомца
 * feel(наклейка) — щекотно · gaze(x, y) — следить за пальцем · tell(список, выбрана ли одна) — ребёнок что-то поменял · ring — рисовать рамку поверх холста
 */
export function createStickers(canvas, { ids, skin, mats, up, front, spots, view, turn, feel, gaze, tell, unit = 1, to = (p) => p, from = (p) => p, ring = false }) {
  const side = cross(up, front), fingers = new Map(); let list = [], saved = '', chosen = -1, on = false, drag = null, pinch = null, flat = null, flatAt = -1e9, loop = null;
  // ---------- поверхность
  const nearest = (p) => { const { pos } = skin(); let b = 0, d = 1e9; for (let i = 0; i < pos.length; i += 3) { const q = (pos[i] - p[0]) ** 2 + (pos[i + 1] - p[1]) ** 2 + (pos[i + 2] - p[2]) ** 2; if (q < d) { d = q; b = i; } } return b / 3; };
  /** «Вправо» на коже без поворота. На самой макушке — вправо для зрителя. */
  const rightOf = (n) => { const r = cross(up, n); return hypot(...r) < .08 ? side : unitOf(r); };
  const axes = (s) => { const x = rightOf(s.n), y = cross(s.n, x), c = cos(s.r), k = sin(s.r); return [x.map((v, i) => v * c + y[i] * k), y.map((v, i) => v * c - x[i] * k)]; };
  /** Самая передняя точка на высоте h и в стороне u, если смотреть с той стороны, что сейчас видна. */
  function facing(u, h) { const { pos } = skin(), a = view(), F = front.map((v, i) => v * cos(a) + side[i] * sin(a)), R = cross(up, F); let b = -1, best = -1e9; for (let r = .05 * unit; b < 0 && r < 1; r *= 2) for (let i = 0; i < pos.length / 3; i++) { const p = vec(pos, i); if (abs(dot(p, R) - u) > r || abs(dot(p, up) - h) > r) continue; const d = dot(p, F); if (d > best) { best = d; b = i; } } return vec(pos, max(0, b)); }
  const room = () => { const free = spots().map(([u, h]) => facing(u, h)); return free.find((p) => list.every((s) => hypot(...sub(s.p, p)) > .3 * unit)) ?? free[Math.floor(Math.random() * free.length)]; };
  function place(o) { if (!ids.includes(o.id)) return null; const raw = o.p ? to(o.p) : room(), v = nearest(raw), { pos, nor } = skin(), q = vec(pos, v), n = unitOf(vec(nor, v)), off = sub(raw, q); return { id: o.id, p: hypot(...off) < .1 * unit ? add(raw, n, -dot(off, n)) : q, n, v, s: o.s ?? SIZE, r: o.r ?? (Math.random() - .5) * .36, pop: 1, pv: 0, was: o.p }; }
  /** Не тронутая наклейка остаётся в базе как была: на другом питомце она вернётся на своё место. */
  const out = () => list.map(({ id, p, s, r, was }) => ({ id, p: was ?? from(p).map(near3), s: near3(s), r: near3(r) }));
  const say = () => { const l = out(); saved = JSON.stringify(l); tell(l, chosen >= 0); }, moved = (s) => { s.was = null; s.dirty = true; };

  /** Где сейчас вся кожа на экране. За палец считаем не чаще восьми раз в секунду: у мохнатых сто тысяч точек. */
  function flatten() {
    const now = performance.now(), { pos, bones: b, weights: w } = skin(), n = pos.length / 3; if (flat?.length === n * 3 && now - flatAt < 120) return flat; flatAt = now; if (flat?.length !== n * 3) flat = new Float32Array(n * 3); const m = mats(), W = canvas.clientWidth / 2, H = canvas.clientHeight / 2;
    for (let v = 0; v < n; v++) { const a = pos[v * 3], c = pos[v * 3 + 1], d = pos[v * 3 + 2]; let X = 0, Y = 0, Q = 0; for (let i = v * 4; i < v * 4 + 4; i++) { const k = w[i]; if (!k) continue; const q = m[b[i]]; X += k * (q[0] * a + q[4] * c + q[8] * d + q[12]); Y += k * (q[1] * a + q[5] * c + q[9] * d + q[13]); Q += k * (q[3] * a + q[7] * c + q[11] * d + q[15]); } flat[v * 3] = (X / Q + 1) * W; flat[v * 3 + 1] = (1 - Y / Q) * H; flat[v * 3 + 2] = Q; } return flat;
  }
  /** Место кожи под пальцем: настоящая поверхность в эту секунду, вместе с руками и спиной. */
  function pick(x, y) {
    const s = flatten(), { pos, nor, idx } = skin(); let best = null, depth = 1e9;
    for (let i = 0; i < idx.length; i += 3) { const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3, ax = s[A] - x, bx = s[B] - x, cx = s[C] - x; if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0)) continue; const ay = s[A + 1] - y, by = s[B + 1] - y, cy = s[C + 1] - y, u = bx * cy - cx * by, v = cx * ay - ax * cy, t = ax * by - bx * ay, sum = u + v + t; if (!sum || u * sum < 0 || v * sum < 0 || t * sum < 0) continue; const z = (u * s[A + 2] + v * s[B + 2] + t * s[C + 2]) / sum; if (z < depth) { depth = z; best = [A, B, C, u / sum, v / sum, t / sum]; } }
    if (!best) return null; const [A, B, C, u, v, t] = best, at = (d) => [0, 1, 2].map((i) => d[A + i] * u + d[B + i] * v + d[C + i] * t); return { p: at(pos), n: unitOf(at(nor)), v: [A, B, C][u > v ? (u > t ? 0 : 2) : v > t ? 1 : 2] / 3 };
  }
  /** Точка кожи v сейчас: пиксели холста и сколько пикселей в единице. */
  function screen(s) { const { pos, bones: b, weights: w } = skin(), m = mats(), [x] = axes(s), at = (p) => { let X = 0, Y = 0, Q = 0; for (let i = 0; i < 4; i++) { const k = w[s.v * 4 + i]; if (!k) continue; const q = m[b[s.v * 4 + i]]; X += k * (q[0] * p[0] + q[4] * p[1] + q[8] * p[2] + q[12]); Y += k * (q[1] * p[0] + q[5] * p[1] + q[9] * p[2] + q[13]); Q += k * (q[3] * p[0] + q[7] * p[1] + q[11] * p[2] + q[15]); } return [(X / Q + 1) * canvas.clientWidth / 2, (1 - Y / Q) * canvas.clientHeight / 2, Q]; }; const c = at(s.p), e = at(add(s.p, x, .1 * unit)), f = at(add(s.p, cross(s.n, x), .1 * unit)); return { x: c[0], y: c[1], k: max(hypot(e[0] - c[0], e[1] - c[1]), hypot(f[0] - c[0], f[1] - c[1])) / .1 }; }
  /** Какая наклейка в этом месте, верхняя; промахнулся чуть-чуть — ближайшая к пальцу. */
  function onto(q, x, y) { const i = q ? list.findLastIndex((s) => hypot(...sub(s.p, q.p)) < s.s * unit * .52 && dot(s.n, q.n) > .1) : -1; if (i >= 0 || !on) return i; let b = -1, d = 1e9; list.forEach((s, j) => { const c = screen(s), l = hypot(c.x - x, c.y - y) - s.s * c.k * .5; if (l < REACH && l < d && (!q || dot(s.n, q.n) > 0)) { d = l; b = j; } }); return b; }
  function slide(s, q) { // поворот держим относительно кожи: через макушку и на спину наклейка едет без рывка
    const [x] = axes(s), a = unitOf(sub(x, q.n.map((v) => v * dot(x, q.n)))), r = rightOf(q.n); s.p = q.p; s.n = q.n; s.v = q.v; s.r = atan2(dot(a, cross(q.n, r)), dot(a, r)); moved(s); }

  // ---------- рамка вокруг выбранной
  function frame() { const s = on ? list[chosen] : null; if (!ring) return; if (!s) { if (loop) loop.hidden = true; return; } loop ??= (() => { const e = document.createElement('i'); e.className = 'sticker-ring'; e.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="46"/></svg>'; canvas.after(e); return e; })(); const c = screen(s), d = s.s * c.k * 1.3; loop.hidden = false; loop.style.width = loop.style.height = d + 'px'; loop.style.transform = `translate(${c.x - d / 2}px,${c.y - d / 2}px)`; }

  const api = {
    get list() { return list; }, get on() { return on; }, get chosen() { return chosen; }, axes, pick, saved: out,
    /** Наклейки из наряда. Те же самые не трогаем. */ set(next, force) { if (!skin()) return; const key = JSON.stringify(next); if (!force && key === saved) return; saved = key; list = []; for (const o of next) { const s = place(o); if (s) { s.dirty = true; list.push(s); } } if (chosen >= list.length) chosen = -1; },
    enable(v) { const s = pinch ? list[chosen] : drag?.s; if (s) say(); /* палец ещё на наклейке: остаётся там, куда её довели */ on = v; chosen = -1; drag = pinch = null; fingers.clear(); frame(); }, tick(h) { for (const s of list) { s.pv += h * (400 * (1 - s.pop) - 15 * s.pv); s.pop += h * s.pv; } frame(); },
    add(id) { if (!skin() || list.length >= MAX) return; const s = place({ id }); if (!s) return; list.push(s); chosen = list.length - 1; s.pop = .2; s.dirty = true; feel(s); say(); },
    size(k) { const s = list[chosen]; if (!s) return; s.s = clamp(s.s * k, SMALL, BIG); s.pv += k > 1 ? 2 : -2; moved(s); say(); }, spin(a) { const s = list[chosen]; if (!s) return; s.r = wrap(s.r + a); s.pv += 1.5; moved(s); say(); }, remove() { if (chosen < 0) return; list.splice(chosen, 1); chosen = -1; say(); },
    /** Просто ткнули в наклейку: она подпрыгнула. */ poke(x, y) { if (!list.length) return; const s = list[onto(pick(x, y), x, y)]; if (s) s.pv += 7; },
    down(e, x, y) {
      fingers.set(e.pointerId, [x, y]); const s0 = list[chosen]; if (fingers.size === 2 && s0) { const [a, b] = [...fingers.values()]; pinch = { l: hypot(a[0] - b[0], a[1] - b[1]), a: atan2(b[1] - a[1], b[0] - a[0]), s: s0.s, r: s0.r }; drag = null; return; }
      if (fingers.size > 1) return; flatAt = -1e9; const q = pick(x, y), i = onto(q, x, y); if (i >= 0) { const s = list[i], c = screen(s); chosen = i; drag = { s, dx: c.x - x, dy: c.y - y }; s.pv += 3; } else if (!q) { drag = { x }; return; } else if (s0) { slide(s0, q); drag = { s: s0, dx: 0, dy: 0 }; s0.pv += 3; } gaze(x, y); tell(out(), chosen >= 0);
    },
    move(e, x, y) {
      if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [x, y]); const s = list[chosen];
      if (pinch && s && fingers.size > 1) { const [a, b] = [...fingers.values()]; s.s = clamp(pinch.s * hypot(a[0] - b[0], a[1] - b[1]) / max(20, pinch.l), SMALL, BIG); s.r = wrap(pinch.r - atan2(b[1] - a[1], b[0] - a[0]) + pinch.a); moved(s); return; }
      if (drag?.s) { const q = pick(x + drag.dx, y + drag.dy); if (q) slide(drag.s, q); gaze(x, y); } else if (drag) { turn((x - drag.x) * .011); drag.x = x; }
    },
    up(e) { if (!fingers.delete(e.pointerId)) return; const s = pinch ? list[chosen] : drag?.s; if (pinch) { if (fingers.size) return; pinch = null; } drag = null; if (s) { feel(s); say(); } },
  };
  return api;
}

/**
 * Лист наклейки по форме тела: сетка точек, каждая лежит над кожей на pad и держится за её кости.
 * Возвращает { pos, nor, uv, bones, weights, idx }.
 */
const N = 12;
export function sheet({ pos, nor, bones, weights }, s, [X, Y], size, pad) {
  const C = []; for (let i = 0; i < pos.length / 3; i++) { const d = sub(vec(pos, i), s.p); if (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] > size * size || dot(vec(nor, i), s.n) < .12) continue; const h = dot(d, s.n); if (abs(h) < size * .6) C.push([dot(d, X), dot(d, Y), h, i]); } if (!C.length) C.push([0, 0, 0, s.v]);
  const step = Math.ceil(C.length / 900), K = (N + 1) ** 2, e = (size / 16) ** 2, h = new Float32Array(K), own = new Uint32Array(K), g = { pos: new Float32Array(K * 3), nor: new Float32Array(K * 3), uv: new Float32Array(K * 2), bones: new Uint8Array(K * 4), weights: new Float32Array(K * 4), idx: new Uint16Array(N * N * 6) };
  for (let k = 0; k < K; k++) { const u = (k % (N + 1) / N - .5) * size, v = (.5 - Math.floor(k / (N + 1)) / N) * size; let W = 0, H = 0, b = 1e9; for (let i = 0; i < C.length; i += step) { const c = C[i], d = (c[0] - u) ** 2 + (c[1] - v) ** 2, w = 1 / (d + e) ** 2; W += w; H += w * c[2]; if (d < b) { b = d; own[k] = c[3]; } } h[k] = H / W; }
  for (let t = 0; t < 2; t++) { const c = h.slice(); for (let k = 0; k < K; k++) { const x = k % (N + 1), y = Math.floor(k / (N + 1)); h[k] = (c[k] * 2 + c[y * (N + 1) + min(N, x + 1)] + c[y * (N + 1) + max(0, x - 1)] + c[min(N, y + 1) * (N + 1) + x] + c[max(0, y - 1) * (N + 1) + x]) / 6; } }
  pad += size * size * .05; // большой лист на круглом теле чуть срезает вершину: приподнимаем
  for (let k = 0; k < K; k++) { const x = k % (N + 1), y = Math.floor(k / (N + 1)), at = (a, b) => h[b * (N + 1) + a], p = add(add(add(s.p, X, (x / N - .5) * size), Y, (.5 - y / N) * size), s.n, h[k] + pad), c = size / N, dx = (at(min(N, x + 1), y) - at(max(0, x - 1), y)) / (c * (min(N, x + 1) - max(0, x - 1))), dy = (at(x, max(0, y - 1)) - at(x, min(N, y + 1))) / (c * (min(N, y + 1) - max(0, y - 1))); g.pos.set(p, k * 3); g.nor.set(unitOf(add(add(s.n, X, -dx), Y, -dy)), k * 3); g.uv.set([x / N, y / N], k * 2); for (let i = 0; i < 4; i++) { g.bones[k * 4 + i] = bones[own[k] * 4 + i]; g.weights[k * 4 + i] = weights[own[k] * 4 + i]; } }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x, b = a + N + 1; g.idx.set([a, b, a + 1, a + 1, b, b + 1], i); i += 6; } return g;
}
