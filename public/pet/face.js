// Лицо: чёрные глаза-точки и рот, как на листах Армена. Глаза и рот — замкнутые контуры из одинакового числа точек,
// поэтому любое выражение плавно перетекает в любое: точка сжимается в черту, черта выгибается в улыбку, улыбка открывается.
// Линией глаза не соединяем: это узнаваемая черта чужого персонажа.
const { sin, cos, abs, max, min, PI } = Math;
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const EYE = 32, LIP = 18, LIPS = LIP * 2;
/** Глаза: eo открыты, eb изгиб закрытых (1 радость ∩, −1 сон ∪, 0 черта), vv зажмурены ><, hh сердечки, es размер, wk прищур правого,
 *  od разный размер, lid полуприкрыты, lt наклон век (+ сердито), sh блеск. Рот: mw ширина, mb улыбка, up/dn насколько открыт вверх и вниз,
 *  sq форма (1 треугольник, 2 овал, 4 коробочка), sl перекос, wv волна, ct кошачий, tg язык наружу, mo виден ли рот. tr слёзы. gx, gy взгляд, ck румянец. */
export const FACE = { eo: 1, eb: 0, vv: 0, hh: 0, es: 1, wk: 0, od: 0, lid: 0, lt: 0, sh: 0, gx: 0, gy: 0, mw: .8, mb: .75, up: 0, dn: 0, sq: 2, sl: 0, wv: 0, ct: 0, tg: 0, ck: .2, mo: 1, tr: 0 };
/** Меняется, пока глаза закрыты. */
export const UNDER_LID = ['eb', 'vv', 'hh', 'lid', 'lt', 'sh', 'od', 'es', 'wk'];
/** Быстрота и упругость каждой мышцы: глаза быстрые, рот мягче и чуть проскакивает, румянец разливается медленно. */
export const QUICK = { eo: [4.5, .8], eb: [9, 1], vv: [9, 1], hh: [9, 1], lid: [5, .9], lt: [5, .9], sh: [5, 1], od: [6, 1], es: [2.6, .5], wk: [4, .8], gx: [3.6, .85], gy: [3.6, .85], mw: [2.1, .55], mb: [2, .55], up: [2.8, .6], dn: [2.8, .6], sq: [2.4, 1], sl: [1.7, .6], wv: [2, .8], ct: [2, .8], tg: [2.2, .55], ck: [.7, 1], mo: [3, 1], tr: [1, 1] };

const heart = (a) => [.98 * sin(a) ** 3, (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 15 + .12];
/** Контуры лица в осях головы. F — мерки тела, f — мышцы, shut — моргание 0..1. */
export function draw(F, f, shut) {
  const [a0, b0] = F.eye, pen = a0 * .27, eyes = [[], []], lids = [], shine = [], opened = [];
  // лицо едет по голове вслед за взглядом: рот отстаёт от глаз, дальний глаз чуть уже
  const dx = f.gx * a0 * 1.5, dy = f.gy * b0 * .8, X = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, open = clamp(f.eo) * (1 - shut) * (i ? 1 - clamp(f.wk) : 1), size = max(.3, f.es * (1 + s * f.od * .4)), a = a0 * size, b = b0 * size, cx = s * F.gap + dx, cy = F.y + dy; X.push([cx, cy, a, b]);
    const L = a0 * 1.85, bend = (open > .9 ? 0 : i && f.wk > .3 ? 1 : f.eb) * a0 * 1.5 * (1 - open), far = 1 - .12 * max(0, s * f.gx), cutY = b * (1 - 2 * clamp(f.lid)), tilt = f.lt * s * .55;
    for (let k = 0; k < EYE; k++) {
      const t = k / EYE * 2 * PI, u = cos(t), wide = mix(L, a - pen, open), arc = bend * (.55 - u * u);
      let x = wide * u, y = max(0, b - pen) * open * sin(t) + arc;
      if (f.vv > .01) { const w = cos(t), q = clamp(f.vv); x = mix(x, s * a0 * 1.5 * (abs(w) * 1.7 - .9), q); y = mix(y, w * a0 * 1.25, q); }
      if (f.hh > .01) { const h = heart(PI / 2 - t), q = clamp(f.hh) * (1 - shut); x = mix(x, h[0] * a0 * 1.9, q); y = mix(y, h[1] * a0 * 1.9, q); }
      if (f.lid > .01) y = min(y, cutY + tilt * x - pen * .2);
      eyes[i].push(cx + x * far, cy + y);
    }
    const on = clamp(f.lid * 5) * open; lids.push(cx - a * 1.75 * on * far, cy + cutY - tilt * a * 1.75 * on, cx + a * 1.75 * on * far, cy + cutY + tilt * a * 1.75 * on); shine.push(clamp(max(f.sh, F.shine)) * open); opened.push(clamp(open * 1.4 - .2));
  }
  const W = max(.12, f.mw) * F.mouth[1], cx = dx * .72 , cy = F.mouth[0] + dy * .6, top = [], bot = [], n = clamp(f.sq, 1, 6), up = max(0, f.up), dn = max(0, f.dn);
  for (let k = 0; k < LIP; k++) {
    const u = -cos(k / (LIP - 1) * PI), q = abs(u), x = W * u, puff = (1 - q ** n) ** (1 / n);
    const base = W * (f.mb * (u * u - .45) * .8 + f.sl * u * .5 + f.wv * .2 * sin(u * 2 * PI) - f.ct * .42 * abs(sin(u * PI)) + f.ct * .12);
    top.push([cx + x, cy + base + up * W * puff]); bot.push([cx + x, cy + base - dn * W * puff]);
  }
  const lips = [...top, ...bot.reverse()], low = Math.min(...lips.map((p) => p[1])), hi = Math.max(...lips.map((p) => p[1]));
  return { eyes: eyes.flat(), lids, shine, opened, look: X.flat(), lips: lips.flat(), box: [cx, (low + hi) / 2, W + pen * 2, (hi - low) / 2 + pen * 2], pen,
    // язык: лежит внизу открытого рта или высунут из-под губы
    tongue: [cx + f.sl * W * .2, low, W * .56, max(.0001, (hi - low) * .36)], lick: [cx + W * .3, cy + W * (f.mb * -.29 + f.sl * .15), W * .3, W * .85 * max(0, f.tg)] };
}
