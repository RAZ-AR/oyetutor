// Сетки тел и предметов из формул расстояния (public/pet/forms.js): руки и ноги вырастают из корпуса без швов.
import { BONE, BONES, FORMS, NODES, clamp, ell, melt, ss } from '../../public/pet/forms.js';
const { abs, hypot, max, min } = Math;
const pillow = (cx, cy, cz, a, b, c, n) => (x, y, z) => (((abs(x - cx) / a) ** n + (abs(y - cy) / b) ** n + (abs(z - cz) / c) ** n) ** (1 / n) - 1) * min(a, b, c);
/** Сосиска между двумя точками с разной толщиной концов. */
const tube = ([ax, ay, az], ra, [bx, by, bz], rb) => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz; return (x, y, z) => { x -= ax; y -= ay; z -= az; const t = clamp((x * dx + y * dy + z * dz) / l); return hypot(x - dx * t, y - dy * t, z - dz * t) - ra - (rb - ra) * t; }; };
/** Рука вдоль прямой: толщина задана в равных шагах от плеча до кисти, r(t) гладкая. */
const noodle = ([ax, ay, az], [ux, uy, uz], l, rs) => { const n = rs.length - 1, rad = (t) => { const q = t * n, i = Math.min(n - 1, Math.floor(q)), k = q - i, v = (j) => rs[max(0, min(n, j))], a = v(i - 1), b = v(i), c = v(i + 1), d = v(i + 2); return b + .5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a))); };
  return (x, y, z) => { x -= ax; y -= ay; z -= az; const p = x * ux + y * uy + z * uz, t = clamp(p / l); return hypot(x - ux * l * t, y - uy * l * t, z - uz * l * t) - rad(t); }; };
/** Surface nets: гладкая сетка поверхности f = 0, вершины потом садятся точно на неё. */
export function mesh(f, lo, hi, s) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / s) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (let e = 0; e < 12; e++) { // 12 рёбер ячейки
      const ax = e >> 2, u = e & 1, v = e >> 1 & 1, a = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], b = [...a]; b[ax] = 1;
      const p = V[at(i + a[0], j + a[1], k + a[2])], q = V[at(i + b[0], j + b[1], k + b[2])];
      if (p < 0 === q < 0) continue; const t = p / (p - q); x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; c++;
    }
    if (c) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s); }
  }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = at(i, j, k), a = V[o] < 0;
    for (let ax = 0; ax < 3; ax++) { if (a === V[o + step[ax]] < 0) continue; const u = step[(ax + 1) % 3], v = step[(ax + 2) % 3], q = [id[o - u - v], id[o - v], id[o], id[o - u]]; if (!a) q.reverse(); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  const P = new Float32Array(pos), N = new Float32Array(pos.length), h = 2e-3;
  for (let i = 0; i < P.length; i += 3) for (let it = 0; it < 4; it++) {
    const x = P[i], y = P[i + 1], z = P[i + 2], gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h), g = hypot(gx, gy, gz) || 1;
    if (it === 3) { N[i] = gx / g; N[i + 1] = gy / g; N[i + 2] = gz / g; break; }
    const d = clamp(f(x, y, z) * 2 * h / g, -s, s); P[i] -= gx / g * d; P[i + 1] -= gy / g * d; P[i + 2] -= gz / g * d;
  }
  return { P, N, idx };
}

const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), flip = (p, s) => [p[0] * s, p[1], p[2]];
const A0 = [Math.sin(.98), -Math.cos(.98), .06]; // в сетке руки отведены, чтобы не слипались с боками

/** Готовое тело: место, нормаль, до четырёх костей с весами, часть; суставы; редкие точки для опоры на пол. */
export function build(id, step = .026) {
  const F = FORMS[id], a = F.arm, g = F.leg, core = F.core(), parts = [], J = Array.from({ length: BONES }, () => [0, 0, 0]);
  J[0] = [0, F.pelvis, 0]; J[1] = [0, F.chest, 0]; J[2] = [0, F.head, 0];
  parts.push({ f: core, id: 0, k: 0, soft: .1, skin: (x, y) => { const h = ss(...F.split, y), c = ss(F.pelvis - .3, F.chest + .45, y) * (1 - h); return [[0, 1 - c - h], [1, c], [2, h]]; } });
  for (const [s, L] of [[-1, 'L'], [1, 'R']]) {
    const S = flip(a.s, s), D = flip(A0, s), at = (t) => add(S, D, a.l * t); NODES[L].forEach((b, i) => { J[b] = at(i / 4); });
    const f = noodle(S, D, a.l, a.r);
    parts.push({ f, id: s < 0 ? 1 : 2, k: a.k, soft: .17, skin: (x, y) => { const t = clamp(((x - S[0]) * D[0] + (y - S[1]) * D[1]) / a.l) * 4, i = min(3, Math.floor(t)), k = t - i; return [[NODES[L][i], 1 - k], [NODES[L][i + 1], k]]; } });
  }
  for (const [s, L] of [[-1, 'L'], [1, 'R']]) {
    const H = flip(g.h, s), B = [H[0], H[1] - g.l, H[2]], K = add(H, [0, -g.l * .5, 0]), up = BONE['leg' + L]; J[up] = H; J[up + 1] = K; J[up + 2] = B;
    const shin = tube(H, g.r[0], [B[0], max(B[1], g.r[1]), H[2]], g.r[1]); let f = shin;
    { const [x, y, z, rx, ry, rz] = g.foot; f = melt(.1, f, pillow(x * s, y, z, rx, ry, rz, g.foot[6])); }
    const round = f; f = (x, y, z) => { const d = round(x, y, z), e = .012 - y, h = max(.05 - abs(d - e), 0) / .05; return max(d, e) + h * h * .0125; }; // подошва плоская
    parts.push({ f, id: s < 0 ? 3 : 4, k: g.k, soft: .1, skin: (x, y) => { const t = (H[1] - y) / g.l, k = ss(.2, .8, t), q = ss(g.foot[1] + g.foot[4] + .1, g.foot[1] + g.foot[4] * .6, y); return [[up, (1 - k) * (1 - q)], [up + 1, k * (1 - q)], [up + 2, q]]; } });
  }
  // общая форма: ноги не слипаются между собой, у каждой части своя мягкость стыка с корпусом
  const all = (x, y, z) => { let d = core(x, y, z); for (let i = 1; i < parts.length; i++) { const p = parts[i]; let e = p.f(x, y, z); if (p.id === 3) e = min(e, parts[++i].f(x, y, z)); const h = max(p.k - abs(d - e), 0) / p.k; d = min(d, e) - h * h * p.k / 4; } return d; };
  const X = max(F.wide / 2, a.s[0] + a.l * A0[0] + .3) + .1, m = mesh(all, [-X, -.06, -F.deep], [X, F.height + .12, F.deep], step), n = m.P.length / 3, B = new Uint8Array(n * 4), Wt = new Float32Array(n * 4), part = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = m.P.subarray(i * 3, i * 3 + 3), ds = parts.map((q) => q.f(...p)), lo = min(...ds), w = new Array(BONES).fill(0); let best = 0;
    ds.forEach((d, j) => { if (d < ds[best]) best = j; const k = max(0, 1 - (d - lo) / parts[j].soft); if (k) for (const [b, v] of parts[j].skin(...p)) w[b] += v * k * k; });
    const top = w.map((v, b) => [v, b]).sort((x, y) => y[0] - x[0]).slice(0, 4), sum = top.reduce((s, t) => s + t[0], 0);
    top.forEach(([v, b], j) => { B[i * 4 + j] = b; Wt[i * 4 + j] = v / sum; }); part[i] = parts[best].id;
  }
  const probe = []; for (let i = 0; i < n; i += Math.ceil(n / 320)) probe.push(i);
  return { pos: m.P, nor: m.N, bones: B, weights: Wt, part, idx: new Uint32Array(m.idx), J, all, probe };
}
/** Предметы и значки. Каждая деталь — своя сетка, цвет и блеск у неё в SETS (body.js). */
const line = (r, ...q) => melt(.02, ...q.slice(1).map((b, i) => tube([...q[i], 0], r, [...b, 0], r)));
const box = (cx, cy, cz, a, b, c, r) => (x, y, z) => { const p = max(abs(x - cx) - a + r, 0), q = max(abs(y - cy) - b + r, 0), w = max(abs(z - cz) - c + r, 0); return hypot(p, q, w) - r; };
const min2 = (...fs) => (...p) => min(...fs.map((f) => f(...p)));
const S3 = [[-.32, -.32, -.2], [.32, .32, .2], .02];
export const PROPS = {
  ball: [() => ell(0, 0, 0, .2, .2, .2), [[-.24, -.24, -.24], [.24, .24, .24], .02]],
  curl: [() => melt(.09, ell(0, .02, 0, .26, .085, .22), ell(.01, .11, 0, .17, .085, .15), ell(.045, .20, 0, .09, .08, .085), ell(.115, .265, 0, .05, .045, .05)), [[-.32, -.12, -.28], [.32, .36, .28], .02]], // завиток, как у взбитых сливок
  note: [() => min2(line(.028, [.06, -.15], [.06, .2], [.17, .1]), ell(-.01, -.16, 0, .085, .065, .06))],
  stem: [() => tube([0, -.06, 0], .016, [0, 1, 0], .016), [[-.06, -.1, -.06], [.06, 1.06, .06], .016]],
  cup: [() => { const c = (x, y, z) => max(hypot(x, z) - .17 - .035 * y, abs(y) - .2) - .02; return c; }, [[-.3, -.26, -.3], [.3, .26, .3], .02]],
  lid: [() => box2(.215, .022), [[-.3, -.1, -.3], [.3, .1, .3], .016]],
  straw: [() => line(.026, [0, -.1], [.02, .22], [-.07, .33]), [[-.14, -.16, -.06], [.1, .4, .06], .014]],
  petals: [() => melt(.02, ...[0, 1, 2, 3, 4].map((i) => { const a = Math.PI * (.5 + i * .4); return ell(Math.cos(a) * .125, Math.sin(a) * .125, 0, .095, .095, .05); })), [[-.26, -.26, -.1], [.26, .26, .1], .016]],
  dot: [() => ell(0, 0, 0, .07, .07, .06), [[-.1, -.1, -.1], [.1, .1, .1], .016]],
  twig: [() => melt(.03, line(.018, [0, 0], [.01, -.2], [0, -.38]), ell(.07, -.22, 0, .075, .032, .02), ell(-.06, -.29, 0, .065, .03, .02)), [[-.16, -.44, -.06], [.18, .06, .06], .014]],
  band: [() => (x, y, z) => max(hypot(hypot(x, y) - 1, z) - .055, -y), [[-1.12, -.06, -.1], [1.12, 1.12, .1], .026]],
  pad: [() => pillow(0, 0, 0, .13, .22, .2, 2.4), [[-.17, -.27, -.25], [.17, .27, .25], .024]],
  book: [() => box(0, 0, 0, .3, .24, .03, .025), [[-.36, -.3, -.08], [.36, .3, .08], .018]],
  rings: [() => min2(...[-3, -2, -1, 0, 1, 2, 3].map((i) => (x, y, z) => hypot(hypot(y - .24, z) - .035, x - i * .08) - .011)), [[-.3, .17, -.07], [.3, .31, .07], .01]],
  pencil: [() => tube([0, -.13, 0], .03, [0, .22, 0], .03), [[-.05, -.18, -.05], [.05, .27, .05], .014]],
  lead: [() => tube([0, -.21, 0], .006, [0, -.13, 0], .028), [[-.05, -.24, -.05], [.05, -.08, .05], .01]],
  star: [() => melt(.05, ...[0, 1, 2, 3, 4].map((i) => { const a = Math.PI * (.5 + i * .4); return tube([0, 0, 0], .085, [Math.cos(a) * .2, Math.sin(a) * .2, 0], .026); })), [[-.27, -.27, -.13], [.27, .27, .13], .016]],
  hoop: [() => (x, y, z) => hypot(hypot(x, z) - 1, y) - .022, [[-1.08, -.06, -1.08], [1.08, .06, 1.08], .02]],
  wing: [() => melt(.03, ell(.15, .10, 0, .14, .125, .022), ell(.11, -.09, 0, .095, .095, .022)), [[-.04, -.22, -.05], [.32, .26, .05], .012]],
  gem: [() => (x, y, z) => { const a = Math.atan2(z, x), s = Math.PI / 3, r = hypot(x, z) * Math.cos(((a % s) + s) % s - s / 2); return (r / .1 + abs(y) / .2 - 1) * .09 - .006; }, [[-.16, -.25, -.16], [.16, .25, .16], .014]],
  hull: [() => (x, y, z) => { const t = clamp((y + .2) / .46), r = .11 * Math.sqrt(max(0, 1 - ((t - .28) / (t > .28 ? .74 : .5)) ** 2)); return max(hypot(x, z) - r, -y - .2, y - .27) * .7; }, [[-.16, -.26, -.16], [.16, .32, .16], .014]],
  fins: [() => min2(...[0, 1, 2, 3].map((i) => { const a = Math.PI / 2 * i, c = Math.cos(a), s = Math.sin(a); return (x, y, z) => ell(.12, -.16, 0, .09, .1, .022)(x * c + z * s, y, -x * s + z * c); })), [[-.25, -.3, -.25], [.25, 0, .25], .013]],
  balloon: [() => melt(.03, ell(0, 0, 0, .27, .32, .27), ell(0, -.34, 0, .045, .03, .045)), [[-.32, -.42, -.32], [.32, .37, .32], .024]],
  jar: [() => { const f = box2(.13, .09); return f; }, [[-.2, -.14, -.2], [.2, .14, .2], .018]],
};
const box2 = (r, h) => (x, y, z) => { const p = max(hypot(x, z) - r + .02, 0), q = max(abs(y) - h + .02, 0); return hypot(p, q) - .02; };
export const prop = (name) => { const [f, b = S3] = PROPS[name]; return mesh(f(), ...b); };
