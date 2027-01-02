// Что летает вокруг малышей вместо вещей на шею. Id те же, что у вещей на шею: подарки и награды общие с монстрами.
// Орбита — наклонённый овал: спереди проходит ниже лица, сзади поднимается. Всё собрано из предметов art/friends/mesh.mjs.
import { ss } from './forms.js';

const { sin, cos, PI, hypot } = Math, mix = (a, b, k) => a + (b - a) * k;
const GOLD = [1, .76, .18], LILAC = [.72, .62, 1], WHITE = [.97, .97, 1], GREY = [.55, .58, .66];
/** Полуширина, полуглубина и наклон орбиты. */
const OX = 1.22, OZ = 1.34, TILT = .22;
/** Сколько места в ширину нужно вещи. */
export const WIDE = { bowtie: 2.6, tie: 2.6, bandana: 2.75 }, WIDTH = 2.75;

/** put(предмет, матрица, вещество, стекло) рисует. c — центр орбиты, top — макушка, hand — кисть, balloon — куда долетел шар. */
export function drawAround(id, { put, stuff, M: { all, move, scale, rx, ry, rz, arc, unit }, t, k, c, top, hand, balloon }) {
  const slow = (v) => v - .5 * sin(v); // спереди летит медленнее: там его видно
  const on = (a, lift = 0, r = 1) => [c[0] + sin(a) * OX * r, c[1] - TILT * cos(a) + lift, c[2] + cos(a) * OZ * r], ahead = (a) => unit([cos(a) * OX, TILT * sin(a), -sin(a) * OZ]), size = (s) => scale(s * k, s * k, s * k), glow = (base, v) => ({ ...stuff(base, .6), uSpark: v });
  const star = (a, s, lift) => put('star', all(move(on(a, lift)), ry(a), rz(sin(t * 1.3 + a) * .3), size(s)), glow(GOLD, .35));
  ({
    medal() { star(slow(t * .55), 1.15, .05 * sin(t * 2)); star(slow(t * .55) - .42, .5, .05); star(slow(t * .55) - .68, .32, 0); },
    chain() { put('hoop', all(move(c), rx(Math.asin(TILT / OZ)), scale(OX * k, k, OZ * k)), glow(LILAC, .15)); for (let i = 0; i < 6; i++) star(t * .35 + i * PI / 3, i % 2 ? .48 : .7, 0); },
    lei() { const P = [[1, .58, .76], [1, .80, .45], [.66, .72, 1], [.62, .86, .62]]; for (let i = 0; i < 8; i++) { const a = t * .3 + i * PI / 4, m = all(move(on(a, .05 * sin(t * 1.7 + i * 2))), ry(a), rz(t * .5 + i), size(.72)); put('petals', m, stuff(P[i % 4], .4)); put('dot', all(m, move([0, 0, .03])), stuff([1, .88, .5], .4)); } },
    amulet() { for (let i = 0; i < 5; i++) { const a = t * .4 + i * PI * .4; put('gem', all(move(on(a, .07 * sin(t * 1.4 + i * 1.9))), rz(.2), ry(t * .9 + i), size(.9)), { ...stuff([.16, .80, .52], 1), uSpark: .12 }); } },
    cape() { const a = slow(t * .75), m = all(move(on(a, .1 * sin(t * 1.2))), arc([0, 1, 0], ahead(a)), ry(a), size(1.15)), f = .8 + .2 * sin(t * 31); put('hull', m, stuff(WHITE, .8)); put('fins', m, stuff([1, .33, .38], .7));
      for (const s of [0, 1, 2, 3]) put('dot', all(m, ry(s * PI / 2), move([0, .06, .085]), scale(.75, .75, .6)), stuff([.20, .48, .95], .9)); put('ball', all(m, move([0, -.24, 0]), scale(.3, .55 * f, .3)), glow([1, .62, .16], .8)); put('ball', all(m, move([0, -.38, 0]), scale(.15, .3 * f, .15)), glow([1, .88, .45], .9)); },
    scarf() { const a = slow(t * .7), y = (q) => .12 * sin(q * 2 + 1); put('ball', all(move(on(a, y(a))), size(.72)), glow([1, .84, .36], .6)); for (let i = 1; i < 14; i++) { const q = a - .06 - i * .075, h = i / 14; put('ball', all(move(on(q, y(q) + .025 * sin(t * 6 + i * 2.1))), size(.5 * (1 - h) ** 1.5 + .03)), glow([mix(1, .50, h), mix(.78, .66, h), mix(.52, 1, h)], .6)); } },
    camera() { const a = slow(t * .5), m = all(move(on(a, .05 * sin(t))), ry(a), rz(.25 + .1 * sin(t * .8)), size(1)); put('ball', all(m, scale(.72, .72, .72)), stuff(WHITE, .9)); for (const s of [-1, 1]) { put('stem', all(m, rz(-s * PI / 2), scale(1, .2, 1)), stuff(GREY, .8)); put('book', all(m, move([s * .33, 0, 0]), scale(.48, .5, .5)), stuff([.24, .48, 1], .9)); }
      put('dot', all(m, move([0, 0, .12]), scale(1.1, 1.1, 1)), stuff([.14, .15, .24], 1)); put('stem', all(m, move([0, .1, 0]), scale(.8, .2, .8)), stuff(GREY, .8)); put('dot', all(m, move([0, .32, 0]), scale(.6, .6, .7)), glow([1, .28, .34], sin(t * 3) > .3 ? .9 : .1)); },
    tie() { for (let i = 0; i < 8; i++) { const h = (t * .07 + i * .377) % 1, a = i * 2.4 + t * .22, s = (.55 + .6 * ((i * .618) % 1)) * Math.sqrt(sin(PI * h)), p = on(a, 0, .97); put('ball', all(move([p[0] + .05 * sin(t * 1.3 + i), .12 + h * 2, p[2]]), scale(s * k * (1 + .03 * sin(t * 4 + i)), s * k * (1 - .03 * sin(t * 4 + i)), s * k)), stuff([.80, .93, 1], 1), true); } },
    bandana() { const d = [0, 1, 2].map((i) => balloon[i] - hand[i]), l = hypot(...d) - .37; put('balloon', all(move(balloon), arc([0, 1, 0], unit(d)), size(1)), stuff([1, .36, .44], .9)); put('stem', all(move(hand), arc([0, 1, 0], unit(d)), scale(.55 * k, l * k, .55 * k)), stuff([.94, .94, .97], .3)); },
    bowtie() { // полетала и села отдохнуть на макушку
      const q = t % 17, sit = ss(10, 11.6, q) * (1 - ss(15.6, 17, q)), a = t * .8, fly = on(a, .95 + .22 * sin(t * 1.3) + .05 * sin(t * 9)), p = fly.map((v, i) => mix(v, top[i], sit)), flap = mix(.25 + .85 * sin(t * 19), .75 + .4 * sin(t * 2.1), sit);
      const m = all(move(p), ry((((a + PI / 2 + PI) % (2 * PI)) - PI) * (1 - sit)), rx(-1.05 + .35 * sit), size(1.3));
      for (const s of [0, 1]) { const g = s ? all(m, rz(-flap), rx(PI / 2), ry(PI)) : all(m, rz(flap), rx(PI / 2)); put('wing', g, glow([.52, .66, 1], .35)); put('dot', all(g, move([.17, .11, 0]), scale(.8, .8, .5)), glow([1, .84, .32], .3)); put('dot', all(g, move([.12, -.09, 0]), scale(.55, .55, .5)), glow([1, .62, .82], .3)); }
      put('ball', all(m, scale(.13, .13, .68)), stuff([.20, .17, .32], .6)); put('ball', all(m, move([0, .01, .16]), scale(.24, .24, .24)), stuff([.20, .17, .32], .6)); },
  })[id]?.();
}
