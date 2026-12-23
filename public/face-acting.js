// Рот — это библиотека поз. Аниматор держит позу и быстро меняет её на следующую,
// поэтому здесь нет синусоид: сцена — список «с какой секунды какая поза»,
// а переход за 2–3 кадра делает пружина в MOUTH_SPRING.
//
// Размеры в долях P.mouth.k, полуширины спокойного рта питомца.
export const FIELDS = [
  'w',    // полуширина
  'bend', // уголки вверх (+) или вниз (−)
  'up',   // верхний край над линией рта
  'dn',   // нижний край под линией рта, то есть челюсть
  'kt',   // форма верхнего края: 1.3 ромб, 2 овал, 3+ почти прямоугольник
  'kb',   // то же для нижнего
  'tu',   // сколько видно верхних зубов
  'tl',   // сколько видно нижних
  'tg',   // язык внутри, 0..1
  'sk',   // перекос: один уголок выше
  'sx',   // сдвиг рта вбок
  'pr',   // губы трубочкой
  'out',  // язык наружу, 0..1
];
const REST = { w: .66, bend: .1, up: 0, dn: 0, kt: 2.2, kb: 2.2, tu: .26, tl: 0, tg: 0, sk: 0, sx: 0, pr: 0, out: 0 };
const make = (p) => FIELDS.map((f) => p[f] ?? REST[f]);
export const POSES = Object.fromEntries(Object.entries({
  // закрытый рот
  rest: {},
  content: { w: .8, bend: .26 },
  smile: { w: .98, bend: .4, sk: .05 },
  smirk: { w: .74, bend: .22, sk: .17, sx: .16 },
  frown: { w: .66, bend: -.3 },
  grump: { w: .86, bend: -.2 },
  pout: { w: .4, bend: -.26, pr: .5 },
  seal: { w: .6, bend: .02, pr: .12 },
  // радость: верх почти прямой, низ глубокой дугой, уголки острые
  grin: { w: 1.04, bend: .34, up: .06, dn: .25, kt: 2.6, kb: 2.1, tu: .3 },
  laugh: { w: 1.02, bend: .2, up: .17, dn: .84, kt: 2.8, kb: 1.9, tu: .3, tl: .07, tg: .55 },
  bigLaugh: { w: 1.12, bend: .32, up: .16, dn: .98, kt: 2.8, kb: 1.9, tu: .33, tl: .08, tg: .7 },
  halfGrin: { w: .82, bend: .24, up: .07, dn: .22, kt: 2.6, kb: 2.1, sk: .14, sx: .12, tu: .27 },
  // испуг и удивление: верх аркой, низ широкий, уголки вниз
  gasp: { w: .84, bend: -.1, up: .4, dn: .74, kt: 2.2, kb: 3.2, tu: .2, tl: .1, tg: .5 },
  smallO: { w: .32, bend: -.08, up: .26, dn: .2, kt: 1.9, kb: 2.8, tu: 0, pr: .7 },
  grimace: { w: .98, bend: -.06, up: .16, dn: .17, kt: 3, kb: 3, tu: .19, tl: .17 },
  wobble: { w: .6, bend: -.2, up: .06, dn: .08, kt: 2.4, kb: 2.6, tu: .1, sk: .05 },
  yawn: { w: .62, bend: -.06, up: .44, dn: .98, kt: 2.3, kb: 2.5, tu: .14, tl: .06, tg: .62 },
  blep: { w: .62, bend: .22, up: .03, dn: .07, tu: 0, sk: .07, out: 1 },
  // речь
  ah: { w: .88, bend: -.02, up: .28, dn: .6, kt: 2.3, kb: 2.7, tu: .23, tl: .06, tg: .3 },
  eh: { w: .82, bend: .04, up: .16, dn: .22, kt: 2.5, kb: 2.5, tu: .21, tl: .05, tg: .25 },
  ee: { w: 1.02, bend: .14, up: .13, dn: .18, kt: 2.8, kb: 2.6, tu: .2, tl: .12 },
  oh: { w: .37, up: .27, dn: .56, bend: 0, kt: 2.2, kb: 2.7, tu: .06, tg: .3, pr: .55 },
  oo: { w: .3, up: .17, dn: .19, bend: 0, kt: 1.45, kb: 1.5, tu: 0, pr: .9 },
  fv: { w: .66, bend: .06, up: .13, dn: .03, kt: 2.6, tu: .2 },
  la: { w: .72, up: .22, dn: .34, bend: .03, kt: 2.4, kb: 2.5, tu: .16, tg: 1.15 },
}).map(([name, p]) => [name, make(p)]));

const mixPose = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/**
 * Поза речи по меткам из speech-cues. Побеждает самая сильная метка: смесь всех сразу
 * даёт кашу, а рот должен читаться. energy — громкость 0..1, раскрывает челюсть шире.
 */
export function speechPose(cue, rest, energy = .6) {
  const { seal, jaw, round, spread, bite, tongue } = cue, free = 1 - seal;
  const vowel = jaw * free * (1 - round) * (1 - spread) * (1 - bite);
  const parts = [
    ['seal', seal], ['fv', bite * free], ['la', tongue * 1.5 * free],
    ['oh', round * free * ss(.38, .54, jaw)], ['oo', round * free * (1 - ss(.38, .54, jaw))],
    ['ee', spread * free], ['ah', vowel * ss(.45, .7, jaw)], ['eh', vowel * 1.9 * (1 - ss(.45, .7, jaw))],
  ].map(([name, v]) => [POSES[name], v ** 4]);
  const sum = parts.reduce((s, [, v]) => s + v, 0);
  if (sum < 1e-7) return rest;
  const out = FIELDS.map((_, i) => parts.reduce((s, [p, v]) => s + p[i] * v, 0) / sum);
  out[3] *= .78 + .42 * energy;
  return mixPose(rest, out, ss(.05, .3, Math.max(seal, jaw, round, spread, bite, tongue)));
}

// [жёсткость, затухание]. Губы и зубы приходят раньше челюсти примерно на кадр; челюсть чуть перелетает.
export const MOUTH_SPRING = FIELDS.map((f) => ({ dn: [44, .74], w: [54, .8], bend: [46, .8], out: [24, .72], sk: [30, .8], sx: [30, .85] })[f] ?? [60, .9]);
