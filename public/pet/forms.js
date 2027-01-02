// Тела круглых малышей: мерки и формула поверхности. По ней сетку строит art/friends/build.mjs, а движок находит щёку, живот и лоб.
// Оси: x вправо на экране, y вверх, z к зрителю, рост 2. Подошвы на y = 0. L — слева на экране.
const { abs, hypot, max, min } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const ell = (cx, cy, cz, a, b, c) => (x, y, z) => { x -= cx; y -= cy; z -= cz; const k = hypot(x / a, y / b, z / c), g = hypot(x / a / a, y / b / b, z / c / c); return g < 1e-6 ? -min(a, b, c) : k * (k - 1) / g; };
/** Яйцо: сечение круглое, низ и верх со своей полнотой. lean сужает кверху. */
export const egg = (cy, a, b, flat, low, high, lean) => (x, y, z) => { const v = (y - cy) / b, n = v < 0 ? low : high, u = hypot(x, z / flat) * (1 + lean * (y - .9)) / a; return ((u ** n + abs(v) ** n) ** (1 / n) - 1) * min(a, b) * .9; };
export const melt = (k, ...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) { const e = fs[i](x, y, z), h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k / 4; } return d; };
export const BONE = { pelvis: 0, chest: 1, head: 2, earL: 3, earR: 4, armL: 5, foreL: 6, armR: 7, foreR: 8, legL: 9, shinL: 10, footL: 11, legR: 12, shinR: 13, footR: 14 }, BONES = 21;
/** Рука — плавная дуга из пяти узлов: плечо, предплечья, локоть, запястье, кисть. Углов в локте нет. */
export const NODES = { L: [5, 15, 6, 16, 17], R: [7, 18, 8, 19, 20] };
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/** arm.s плечо, arm.l длина, arm.r толщина от плеча до кисти, arm.hang куда смотрит кисть в покое; sit — куда уходят ступни, когда сидит; split — где грудь переходит в голову. */
export const FORMS = {
  // круглые малыши: корпус-яйцо, вместо рук и ног маленькие выступы. sit — куда уходят ступни, когда сидит
  snezhok: { height: 2, wide: 2.45, deep: 1.15, neck: .8, pelvis: .42, chest: .72, head: 1.2, core: () => egg(1.06, .86, .94, .98, 2.2, 2.35, .0), split: [.95, 1.7],
    arm: { s: [0.76, 1.16, 0], l: 0.479, r: [.17, .155, .14, .14, .135], hang: [0.292, -0.940, .05], k: .2, reach: 3 }, leg: { h: [.31, .34, .1], l: .22, r: [.2, .2], k: .11, foot: [.31, .13, .1, .205, .18, .22, 2.2] }, sit: [.25, .9, 3.6],
    face: { y: 1.27, gap: .235, eye: [.062, .07], mouth: [1.14, .075], cheek: [.4, 1.13, .085], blush: [1.25, .35, 0], rouge: [.62, .80, 1] }, chestLight: [0, .8, .8], balls: [[0, 0, .75, 0, .8], [2, 0, 1.35, 0, .62]], curl: 1, skin: { base: [.985, .98, .975], low: [.74, .86, 1], gloss: .3 } },
  mila: { height: 2, wide: 2.3, deep: 1.25, neck: .8, pelvis: .4, chest: .62, head: 1.1, core: () => melt(.03, egg(1, .945, 1, .95, 3.4, 2.25, .11), ell(0, .33, -.93, .22, .2, .2)), split: [.95, 1.7],
    arm: { s: [0.8, 1.0, 0], l: 0.463, r: [.15, .135, .125, .13, .128], hang: [0.410, -0.863, .05], k: 0.17, reach: 3 }, leg: { h: [.56, .34, .46], l: .22, r: [.16, .16], k: .03, foot: [.56, .105, .6, .235, .105, .25, 2.1] }, sit: [.05, -.25, 1.75],
    face: { y: 1.06, gap: .27, eye: [.078, .096], mouth: [.88, .085], cheek: [.49, .9, .11], blush: [1.1, .3, 1], rouge: [1, .60, .62] }, chestLight: [0, .6, .86], balls: [[0, 0, .7, 0, .86], [2, 0, 1.3, 0, .66]], sprout: .3, skin: { base: [1, .945, .935], low: [1, .80, .78], gloss: .4, stem: [.93, .60, .62], ball: [1, .52, .56] } },
};
FORMS.ugolek = { ...FORMS.mila, face: { ...FORMS.mila.face, blush: [1.1, .3, 0], rouge: [1, .50, .22] }, skin: { base: [.235, .225, .235], low: [.50, .17, .08], gloss: .36, stem: [.30, .23, .24], ball: [1, .58, .16] } };
for (const f of Object.values(FORMS)) f.arm.palm = f.arm.r[4]; // толщина кисти
