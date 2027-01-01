// Позы и настроения. Все числа в долях длины руки или ноги, поэтому одна поза подходит любому телу.
// turn/pitch/roll — корпус целиком (рад), c — грудь [наклон, поворот, завал], head — [поворот, наклон, завал], cam — насколько голова держит лицо к зрителю.
// Рука: [в сторону, вверх, вперёд] от плеча или { to: куда приложить, d: сдвиг }. Нога: [в сторону, вверх, вперёд] от бедра.
const { sin, cos, max, min, abs, PI } = Math;
const A = (v) => ({ L: v, R: v }), G = (v) => ({ LL: v, LR: v });
export const HAPPY = { eb: 1, eo: 0, mb: .45, mw: 1.05, dn: 1.15, sq: 2.6, ck: .9 }, SMILE = { mw: .95, mb: 1, ck: .5 }, GRIN = { mw: .95, mb: .5, dn: 1, sq: 2.6, ck: .6 }, wavy = (t, f) => { const u = t * f * 2 * PI; return sin(u + .35 * sin(u * .37)) * (.84 + .16 * sin(u * .23 + 1)); }; // качается каждый раз чуть по-другому
const pulse = (t, on, all) => { const u = t % all; return u < on ? sin(u / on * PI) : 0; };
/** Пастель: тот же оттенок, разбавленный белым. */
const soft = (pal) => pal.map((h) => '#' + [1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(h.slice(i, i + 2), 16)) * .52).toString(16).padStart(2, '0')).join(''));
export const POSES = {
  stand: { },
  cheer: { clip: 'Cheering', gap: .5, soft: .85, face: HAPPY },
  jump: { clip: 'Jump_Full_Short', gap: 1.3, soft: .6, face: { mw: 1.15, mb: .5, dn: 1.2, sq: 2.6, ck: .9, es: 1.05 } },
  wave: { clip: 'Waving', gap: 1.6, face: GRIN },
  think: { R: { to: 'chin' }, L: { to: 'elbow' }, face: { gx: -.8, gy: .9, mb: 0, mw: .5, sl: .35 }, head: [-.12, -.06, .14], move: (t) => ({ head: [0, 0, .035 * wavy(t, .3)], R: [0, .035 * max(0, wavy(t, .9)), 0] }) },
  giggle: { ...A({ to: 'mouth' }), face: { eo: 0, vv: 1, mb: .4, mw: 1, dn: 1, sq: 3, ck: 1.2 }, head: [0, .1, .06], move: (t) => ({ up: .02 * abs(wavy(t, 2.4)) * pulse(t, 1.5, 2.4), c: [.03 * wavy(t, 4.8) * pulse(t, 1.5, 2.4), 0, 0] }) },
  sit: { floor: 'sit', name: 'Сидит', ...G([.42, -.12, .9]), ...A({ to: 'knee' }), pitch: -.06, face: SMILE, head: [0, .06, 0], move: (t) => ({ roll: .035 * wavy(t, .3) }) },
  sitcute: { floor: 'sit', name: 'Сидит, болтает ногами', ...G([.35, -.08, .94]), ...A([.42, -.72, -.42]), pitch: -.24, head: [0, .1, .1], face: { eb: 1, eo: 0, mw: .95, mb: .8, tg: 1, ck: .8 }, move: (t) => ({ LL: [0, .28 * max(0, wavy(t, .7)), 0], LR: [0, .28 * max(0, -wavy(t, .7)), 0], head: [0, 0, .06 * wavy(t, .35)] }) },
  hugknees: { floor: 'sit', name: 'Обнял колени', ...G([.36, .04, .88]), ...A({ to: 'knee' }), pitch: .04, c: [.1, 0, 0], head: [0, .12, .1], face: { sh: 1, es: 1.25, mb: 0, wv: 1, mw: 1, gy: -.2 } },
  crouch: { floor: 'sit', name: 'Сжался', ...G([.32, .0, .9]), ...A({ to: 'knee' }), pitch: .05, c: [.12, 0, 0], head: [0, .14, -.1], face: { gy: -.8, mb: -1.1, mw: .7, ck: 0 }, move: (t) => ({ c: [.03 * wavy(t, .22), 0, 0] }) },
  shysit: { floor: 'sit', name: 'Сидит и мечтает', ...G([.2, -.1, .95]), ...A({ to: 'belly' }), turn: -.35, head: [.3, .14, .16], face: { eb: -.8, eo: 0, mb: .9, mw: .6, ck: 1.2 } },
  point: { R: [.84, .6, .25], L: { to: 'hip' }, roll: .05, c: [0, -.12, -.06], head: [.2, -.14, -.05], face: { gx: .8, gy: .5, mw: .8, mb: .3, dn: 1, sq: 1.5, ck: .3 }, move: (t) => ({ R: [0, .05 * pulse(t, .5, 1.7), 0] }) },
  wonder: { ...A([.62, -.5, .5]), pitch: -.06, face: { es: .82, mb: 0, mw: .5, up: 1.1, dn: 1.1, ck: .2 }, head: [0, -.08, 0], hop: [.45, 99] },
  kick: { ...A([.85, .35, .2]), roll: .12, LR: [.4, -.45, .75], face: HAPPY, move: (t) => { const s = wavy(t, .85); return { roll: -.24 * (s < 0 ? 1 : 0) * -s * 1.2 - .08, LR: [-.4 * (s < 0 ? -s : 0), -.5 * (s < 0 ? -s : 0), -.7 * (s < 0 ? -s : 0)], LL: s < 0 ? [.4 * -s, .5 * -s, .7 * -s] : [0, 0, 0], L: [0, .35 * s, 0], R: [0, -.35 * s, 0] }; } },
  please: { ...A({ to: 'chest' }), head: [0, .06, .14], face: { es: 1.4, sh: 1, mb: .9, mw: .55, ck: .8, gy: .15 }, c: [.06, 0, 0], move: (t) => ({ c: [0, 0, .05 * wavy(t, .5)] }) },
  confused: { L: { to: 'top' }, turn: .15, head: [0, 0, .24], c: [0, 0, .08], face: { od: .55, mb: 0, mw: .85, wv: .8, sl: .35, gx: .3, gy: .3 }, move: (t) => ({ L: [0, .04 * wavy(t, 1.6) * pulse(t, 1.4, 2.6), 0] }) },
  cross: { L: { to: 'fold', d: [0, -.05, .04] }, R: { to: 'fold', d: [0, .05, .0] }, head: [-.2, .12, 0], face: { lid: .42, lt: 1, mb: -1.1, mw: .62, ck: .4 }, move: (t) => ({ LR: [0, .16 * pulse(t, .22, .6) * (t % 3 < 1.8 ? 1 : 0), .1 * pulse(t, .22, .6) * (t % 3 < 1.8 ? 1 : 0)] }) },
  proud: { ...A({ to: 'hip' }), c: [-.14, 0, 0], head: [0, -.2, .04], face: { eb: -.9, eo: 0, mb: .85, mw: .9, sl: .35, ck: .6 }, ...G([.16, -.99, 0]), move: (t) => ({ c: [-.04 * pulse(t, 1, 2.6), 0, 0] }) },
  love: { ...A({ to: 'cheek' }), head: [0, .04, .14], face: { hh: 1, mb: 1, mw: .7, ck: 1.2 }, move: (t) => ({ roll: .06 * wavy(t, .45), c: [0, 0, -.05 * wavy(t, .45)] }) },
  hugheart: { floor: 'sit', name: 'Обнимает шар', ...G([.44, -.12, .9]), ...A({ to: 'heart' }), pitch: -.02, head: [0, .12, .14], face: { eb: 1, eo: 0, mb: 1.05, mw: .95, ck: 1.2 }, hold: 1, move: (t) => ({ roll: .05 * wavy(t, .4), head: [0, 0, .04 * wavy(t, .4)] }) },
  shy: { ...A({ to: 'belly' }), ...G([-.04, -.98, .1]), turn: -.22, head: [-.12, .2, -.12], face: { gx: -.7, gy: -.6, wv: .7, mb: .35, mw: .65, ck: 1.4 }, move: (t) => ({ turn: .13 * wavy(t, .3) }) },
  shock: { L: { to: 'cheek' }, R: [.35, .75, .45], pitch: -.1, face: { es: .78, mb: 0, mw: .85, up: 1.05, dn: 1.1, sq: 2.1 }, hop: [.5, 99] },
  thumbs: { R: [.74, .6, .4], L: { to: 'hip' }, roll: -.05, head: [0, 0, -.1], face: { wk: 1, mw: 1, mb: .5, dn: .9, sq: 2.4, sl: .2, ck: .7 }, move: (t) => ({ R: [0, .06 * pulse(t, .4, 1.4), .05 * pulse(t, .4, 1.4)] }) },
  nap: { flat: .7, press: .2, base: 1.12, ...A({ to: 'hide' }), ...G([-.6, 1.1, -1.2]), face: { eo: 0, eb: -1, mb: .3, mw: .45, ck: 1 }, head: [0, .16, .1], roll: .07, move: (t) => ({ c: [.02 * wavy(t, .2), 0, 0] }) },
  cry: { floor: 'sit', ...G([.42, -.12, .9]), ...A({ to: 'belly' }), head: [.06, .12, .06], face: { es: 1.05, sh: 1, gy: -.2, mb: 0, tr: 1, ck: 1 }, move: (t) => ({ c: [.03 * wavy(t, .5) * pulse(t, 1.2, 2.6), 0, 0] }) },
  cup: { ...A({ to: 'heart' }), set: 'cup', face: { gy: -.3, ck: 1, mo: 0 }, head: [0, .04, 0], move: (t) => ({ head: [0, .07 * pulse(t, 1.4, 3), 0] }) },
  flower: { L: { to: 'heart', d: [.1, -.02, 0] }, set: 'flower', face: { gx: -.5, gy: -.5, ck: 1.1 }, head: [-.1, .05, -.08], move: (t) => ({ roll: .05 * wavy(t, .4) }) },
  phones: { set: 'phones', sym: 'notes', long: 1, face: { ck: 1, eb: 1 }, move: (t) => ({ roll: .09 * wavy(t, .95), up: .035 * abs(wavy(t, .95)), L: [0, .1 * wavy(t, .95), 0], R: [0, -.1 * wavy(t, .95), 0] }) },
  draw: { floor: 'sit', ...G([.42, -.12, .9]), L: { to: 'heart', d: [.2, .1, 0] }, R: { to: 'heart', d: [.14, -.06, .06] }, set: 'draw', face: { gx: .1, gy: -.7, ck: 1 }, head: [.05, .08, 0], move: (t) => ({ L: [.035 * wavy(t, 1.9), .05 * wavy(t, 1.3), 0] }) },
};
/** Настроение: три цвета, как переливаются, и какие позы сменяют друг друга. */
export const MOODS = {
  calm: { pal: ['#ff7a4d', '#e070e8', '#2fb4ff'], flow: [.55, 0, 0, .18], beat: 'air', poses: ['stand'], face: { mb: .8, mw: .8, ck: .25 } },
  joy: { pal: ['#ffb21f', '#ff4f86', '#ffe85a'], flow: [.8, 0, 0, .55], beat: 'air', poses: ['cheer', 'kick', 'jump'] },
  laugh: { pal: ['#ff8a1f', '#ff3f7f', '#ffd94a'], flow: [1.2, 0, 0, 1], beat: 'laugh', poses: ['giggle'] },
  love: { pal: ['#ff2f6d', '#ff7fb8', '#ffb07a'], flow: [0, .9, 0, .5], beat: 'heart', poses: ['hugheart', 'love'] },
  wave: { pal: ['#ff8f5c', '#b46bff', '#38d0ff'], flow: [.6, 0, .4, .4], beat: 'air', poses: ['wave'] },
  gotit: { pal: ['#22e08a', '#ffe23d', '#1fc8ff'], flow: [0, 1.1, 0, .9], beat: 'air', poses: ['thumbs', 'jump'] },
  proud: { pal: ['#ff9d1f', '#ff5a4a', '#ffe88a'], flow: [.8, 0, 0, .3], beat: 'air', poses: ['proud'] },
  listen: { pal: ['#12d6c5', '#4a86ff', '#ff8a7a'], flow: [0, -.8, 0, .4], beat: 'voice', poses: ['please', 'sit'], face: { es: 1.08, mb: .6, mw: .6, ck: .3 } },
  think: { pal: ['#2f6bff', '#22d3ff', '#b05cff'], flow: [.4, 0, 1, .7], beat: 'air', poses: ['think'] },
  confused: { pal: ['#9b5cff', '#2ad8b8', '#ffa52e'], flow: [.5, 0, -1, .45], beat: 'air', poses: ['confused'], blink: 2 },
  surprised: { pal: ['#19d3ff', '#fff04a', '#9a5cff'], flow: [0, 1.4, 0, 1.2], beat: 'air', poses: ['shock', 'wonder'] },
  shy: { pal: ['#ff6f9f', '#ffb08a', '#d58aff'], flow: [.5, 0, 0, .22], beat: 'air', poses: ['shy', 'shysit'] },
  sad: { pal: ['#2456e6', '#5fa0e8', '#8a6be8'], flow: [-.6, 0, 0, .2], beat: 'air', poses: ['cry', 'crouch'] },
  worried: { pal: ['#8464ff', '#3cc3d0', '#ffb648'], flow: [.6, 0, 0, .7], beat: 'shiver', poses: ['hugknees'], face: { gx: .3 } },
  angry: { pal: ['#ff2f1f', '#ff8a1a', '#c81f7a'], flow: [.9, 0, 0, .8], beat: 'air', poses: ['cross'] },
  sleepy: { pal: ['#4a55d8', '#9a7cf0', '#2a3f9e'], flow: [-.35, 0, 0, .1], beat: 'sleep', poses: ['nap'] },
};
/** Характер: hz — быстрота, pace, stride и lift — темп, широта и высота шага, swing — размах рук, rock — перевалка, solo — насколько голова крутится отдельно от тела. */
export const HEROES = {
  snezhok: { pal: ['#ffb08a', '#ff9fb0', '#9fc4ff'], hz: 1.45, pace: 1.35, stride: .95, lift: 1.25, swing: .55, rock: .17, solo: .35 },
  mila: { pal: ['#ff7f9f', '#ffb0a0', '#e8a0ff'], hz: 1.5, pace: 1.35, stride: .9, lift: 1.25, swing: .55, rock: .15, solo: .4 },
  ugolek: { pal: ['#ff7f9f', '#8f8aa8', '#ffc0a0'], hz: 1.4, pace: 1.25, stride: .9, lift: 1.25, swing: .5, rock: .15, solo: .4 },
};

for (const m of Object.values(MOODS)) m.pal = soft(m.pal), m.tint ??= .3;
for (const h of Object.values(HEROES)) h.pal = soft(h.pal);
/** Антенка и хохолок: 1 — совсем поникли, меньше нуля — настороже. */
for (const [m, v] of Object.entries({ sad: .95, sleepy: .8, worried: .5, shy: .45, confused: .35, think: .2, love: .15 })) MOODS[m].droop = v;
MOODS.calm.tint = .07; MOODS.wave.tint = .16; MOODS.listen.tint = .24;
