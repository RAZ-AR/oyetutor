// Игра героев: какая поза, когда и с каким весом. Рисует и двигает кости monsters.js.
//
// Правила сняты покадрово с мультфильмов: замах 100–200 мс, поза приходит за 1–4 кадра и потом
// ещё чуть «доползает», держится, и только потом сменяется. Первыми идут глаза, за ними брови
// и веки, голова, корпус, руки. Синусоида здесь одна — дыхание, и та несимметричная.
//
// Знаки. gx > 0 и headYaw > 0 — вправо на экране, gy > 0 — вверх, headPitch > 0 — вниз,
// headRoll, leanSide > 0 — макушка к правому краю экрана. armL — рука слева на экране.
import { cast } from './cast.js';
import { FIELDS, POSES, speechPose, MOUTH_SPRING } from '../face-acting.js';

export const MOODS = ['calm', 'joy', 'laugh', 'surprised', 'sad', 'angry', 'shy', 'think', 'confused', 'gotit', 'listen', 'sleepy', 'worried', 'love', 'proud', 'wave'];
/** Тяжесть прыжка, ростов/с². Приземление рассчитано на неё: высота v²/2g, полёт 2v/g. */
export const GRAVITY = 20;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const F = Object.fromEntries(FIELDS.map((f, i) => [f, i]));
const make = (from, p) => FIELDS.map((f, i) => p[f] ?? POSES[from][i]);
const MOUTHS = {
  ...POSES,
  droop: make('rest', { w: .7, bend: -.1, pr: .1 }),
  almost: make('grump', { w: .88, bend: .1, sk: .1, sx: .05 }),                   // почти улыбнулся
  warm: make('content', { w: .94, bend: .27 }),
  huff: make('pout', { w: .46, bend: -.1, pr: .62 }),
  hmm: make('rest', { w: .54, bend: -.09, sx: .2, sk: .13 }),
  snore: make('smallO', { w: .28, up: .1, dn: .13, pr: .45 }),
  hush: make('seal', { w: .72, bend: -.02, pr: .2 }),
};

// ---- сокращения в сценах
// b, bL, bR высота бровей · bt наклон · u, uL, uR верхние веки · l нижние · lt наклон век · ck щёки
// gx, gy куда смотрит (в комнате, а не в глазнице) · pu зрачок · M рот · hy, hp, hr голова
// ln, ls, tw корпус · sq сжатие · A, L, R руки [вбок, вперёд, локоть, поворот] · pf шерсть · bl румянец
// hop толчок вверх · k во сколько раз быстрее обычного · still затаил дыхание
const ZERO = { bL: 0, bR: 0, bt: 0, uL: .58, uR: .58, l: .1, lt: 0, ck: 0, gx: 0, gy: 0, pu: 1, M: 'rest', hy: 0, hp: 0, hr: 0, ln: 0, ls: 0, tw: 0, sq: 0, L: [.1, 0, .15, 0], R: [.1, 0, .15, 0], pf: 0, bl: 0, er: 0, hop: 0, shk: 0, k: 1, still: 0 };
const over = (base, p) => {
  const { b, u, A, ...rest } = p, o = { ...base, hop: 0, shk: 0, k: 1, still: 0, ...rest };
  if (b !== undefined) { o.bL = p.bL ?? b; o.bR = p.bR ?? b; }
  if (u !== undefined) { o.uL = p.uL ?? u; o.uR = p.uR ?? u; }
  if (A) { o.L = p.L ?? A; o.R = p.R ?? A; }
  return o;
};
/** Череда толчков: смех, дрожь, кивки. Удары неровные, иначе это маятник. */
const pulse = (from, n, gap, hit, back) => Array.from({ length: n }, (_, i) => {
  const at = from + i * gap + [0, .02, -.015, .03][i % 4] * gap / .2;
  return [[at, { ...hit, sq: (hit.sq ?? 0) * (1 - .12 * i) }], [at + gap * .45, back]];
}).flat();

const HEROES = cast(pulse);

// ---- речь
// чем окрашен рот: [уголки, ширина, перекос]; рот между словами
const TINT = {
  joy: [.26, 1.1, 0, 'smile'], laugh: [.3, 1.12, 0, 'smile'], love: [.2, 1.02, 0, 'warm'], proud: [.14, 1.05, .07, 'almost'], wave: [.18, 1.05, 0, 'content'], gotit: [.16, 1.04, 0, 'content'],
  surprised: [-.03, .92, 0, 'smallO'], sad: [-.25, .88, 0, 'frown'], worried: [-.17, .95, .03, 'wobble'], angry: [-.2, 1.05, 0, 'grump'], shy: [.1, .85, .07, 'content'], sleepy: [-.06, .88, 0, 'droop'],
  confused: [-.08, .95, .11, 'hmm'], think: [-.04, .92, .07, 'hmm'], listen: [.03, 1, 0, null], calm: [0, 1, 0, null],
};
// жесты: ключи относительно удара фразы. По одному на фразу, без повтора подряд.
const GESTURES = {
  E: [
    [[-.34, { L: [.2, .25, .5, 0] }], [-.06, { L: [.5, 1.05, .75, .5], ln: .05 }], [.75, null]],       // открытая ладонь
    [[-.3, { L: [.3, .6, 1, 0] }], [-.05, { L: [.16, .8, 1.5, -.4], hp: .05 }], [.9, null]],            // рука на грудь
    [[-.3, { A: [.2, .2, .5, 0] }], [-.05, { A: [.46, .7, .95, .4], sq: -.02 }], [.7, null]],            // две ладони вниз: спокойно
  ],
  D: [
    [[-.45, { A: [.2, .5, 1.1, 0] }], [-.05, { A: [.62, .8, .95, .5], hr: .06 }], [1, null]],
    [[-.4, { R: [.3, .8, 1.3, 0] }], [0, { R: [.22, 1.28, 1.58, 0], hr: .12 }], [1.2, null]],             // лапа у щеки
    [[-.4, { A: [.25, .7, 1.2, 0] }], [0, { A: [.1, .86, 1.45, -.6], sq: -.03 }], [1.1, null]],           // лапы вместе
  ],
  F: [
    [[-.2, { L: [.3, .7, 1.4, 0] }], [-.03, { L: [.75, 1.35, .45, 0], ln: .07 }], [.16, { L: [.7, 1.15, .8, 0], ln: .05 }], [.42, null]], // тычок лапой
    [[-.18, { A: [.3, .4, 1.2, 0], sq: -.04 }], [-.02, { A: [1.35, .6, .8, .3], sq: .04, pf: .35 }], [.5, null]],                          // всплеск
    [[-.2, { R: [.4, .8, 1.4, 0] }], [0, { R: [1.05, .9, 1, .5], hr: -.1 }], [.18, { R: [.8, .9, 1.25, .2], hr: -.08 }], [.36, { R: [1.1, .9, .95, .5], hr: -.1 }], [.62, null]],
  ],
};

/** Разбирает метки заранее: они не зависят от кадра. Слоги, паузы, фразы и ударные слоги. */
export function readSpeech(cues, duration) {
  const H = .01, end = Math.min(60, Number.isFinite(duration) && duration > 0 ? duration : 60);
  const syllables = [], pauses = [], phrases = [];
  let open = null, quiet = 0, from = null, missing = 0;
  const closeSyllable = (t) => { if (open && t - open.t > .035) { open.len = t - open.t; open.power = open.top * (.5 + Math.min(.35, open.len) * 2); syllables.push(open); } open = null; };
  let t = 0;
  for (; t <= end + 1e-9; t += H) {
    const c = cues(t); missing = c ? 0 : missing + H; if (missing > 1.2) break;
    const jaw = c?.jaw ?? 0, voice = c ? Math.max(jaw, c.seal, c.round, c.spread, c.bite, c.tongue) : 0;
    if (jaw > .24) {
      if (open && open.low < open.top * .82 && jaw > open.low * 1.12) closeSyllable(t); // челюсть прикрылась и пошла снова — новый слог
      open ??= { t, at: t, top: 0, low: 9 };
      if (jaw > open.top) { open.top = open.low = jaw; open.at = t; } else open.low = Math.min(open.low, jaw);
    } else closeSyllable(t);
    if (voice > .05) { if (from === null) from = t; else if (quiet > .16) { pauses.push({ t: t - quiet, len: quiet }); phrases.push({ from, to: t - quiet }); from = t; } quiet = 0; }
    else if (from !== null) quiet += H;
  }
  closeSyllable(t);
  if (from !== null) phrases.push({ from, to: t - quiet });
  // ударный: сильнее соседей и не чаще раза в полсекунды
  const stresses = [];
  for (const p of phrases) {
    const own = syllables.filter((s) => s.at >= p.from - .02 && s.at <= p.to + .02).sort((a, b) => b.power - a.power);
    const mean = own.reduce((s, x) => s + x.power, 0) / (own.length || 1), taken = [];
    for (const s of own) if (s.power >= mean * .92 && taken.every((x) => Math.abs(x.at - s.at) > .5)) taken.push(s);
    p.stress = taken[0]?.at ?? p.from; stresses.push(...taken.map((s) => ({ t: s.at, power: clamp(s.power / (mean || 1), .7, 1.4) })));
  }
  return { syllables, pauses, phrases, stresses: stresses.sort((a, b) => a.t - b.t), end: phrases.at(-1)?.to ?? 0 };
}

// ---- каналы: [имя, группа, запаздывание в группе, нижняя и верхняя граница]
const CH = [
  ['bL', 'brow', .035, -1, 1], ['bR', 'brow', .045, -1, 1], ['bt', 'brow', .035, -1, 1], ['uL', 'lid', .03, 0, 1], ['uR', 'lid', .035, 0, 1], ['l', 'lid', .04, 0, 1], ['lt', 'lid', .035, -1, 1], ['ck', 'brow', .05, 0, 1],
  ['pu', 'eye', 0, .7, 1.3], ['hy', 'head', .07, -.7, .7], ['hp', 'head', .07, -.5, .5], ['hr', 'head', .085, -.4, .4], ['ln', 'body', .1, -.3, .3], ['ls', 'body', .1, -.2, .2], ['tw', 'body', .11, -.3, .3], ['sq', 'sq', .1, -.2, .15],
  ['pf', 'fur', .02, -.3, 1], ['bl', 'slow', .15, 0, 1], ['er', 'ear', .12, -1, 1],
];
const LIMIT = Object.fromEntries(CH.map(([k, , , lo, hi]) => [k, [lo, hi]]));
const ARM = [['L', .125], ['R', .16]], ARM_LIMIT = [[0, 2.4], [-.4, 1.8], [0, 1.6], [-1.2, 1.2]];
const MOUTH_LAG = .05, SUB = 1 / 120, HEAD_FOLLOW = .30;
const LOOSE = { eye: 1, brow: .5, lid: .8, head: .25, body: .25, sq: .25, arm: .25, fur: .3, ear: .3, slow: 1 }; // сколько игры остаётся при reduced
const spring = (x) => ({ x, v: 0 });
const pull = (s, to, hz, z, h) => { const w = hz * 2 * Math.PI; s.v = (s.v + h * w * w * (to - s.x)) / (1 + 2 * h * z * w + h * h * w * w); s.x += h * s.v; };

/** Сами сценки — для тестов и стенда. */
export const scenes = (hero) => HEROES[hero].moods;
export const hasMouth = (name) => Object.hasOwn(MOUTHS, name);

export class Actor {
  constructor(hero = 'D', { random = Math.random } = {}) {
    if (!Object.hasOwn(HEROES, hero)) throw RangeError('Нет героя ' + hero);
    this.hero = hero; this.H = HEROES[hero]; this.random = random;
    this.rest = over(ZERO, this.H.rest); this.hold = over(this.rest, this.H.moods.calm.hold);
    this.now = 0; this.mood = 'calm'; this.introEnd = 0;
    this.track = [{ at: -9, pose: this.hold, from: this.hold, fired: true }]; // что и когда играть; группы читают его со своим запаздыванием
    this.busyUntil = 0; this.lastLoop = -1;
    this.S = Object.fromEntries(CH.map(([k]) => [k, spring(this.hold[k])]));
    this.eye = [spring(0), spring(0)]; this.follow = [spring(0), spring(0)]; this.followTo = [0, 0];
    this.arms = { L: this.rest.L.map(spring), R: this.rest.R.map(spring) };
    this.mouth = MOUTHS[this.hold.M].map(spring);
    this.phase = 0; this.air = 0; this.fall = 0; this.landT = 9; this.breath = 0; this.hopV = null; this.breathing = 1;
    this.blinkT = 9; this.blinkIn = this.between(...this.H.blinkEvery); this.sinceTurn = 9; this.turnFrom = [0, 0];
    this.dartIn = this.between(...this.H.dart); this.dart = [0, 0]; this.shiftIn = this.between(...this.H.shift); this.shift = [0, 0, 0];
    this.pet = 0; this.petT = 0; this.speech = null; this.look = null; this.lookFrom = null; this.lookT = 0; this.level = 0;
    this.pose = { browL: 0, browR: 0, browTilt: 0, lidUL: 0, lidUR: 0, lidLow: 0, lidTilt: 0, cheek: 0, gazeX: 0, gazeY: 0, pupil: 1, mouth: new Float32Array(FIELDS.length), headYaw: 0, headPitch: 0, headRoll: 0, lean: 0, leanSide: 0, twist: 0, squash: 0, hopV: null, shake: 0, ear: 0,
      armL: { out: 0, fwd: 0, bend: 0, twist: 0 }, armR: { out: 0, fwd: 0, bend: 0, twist: 0 }, puff: 0, blush: 0 };
  }

  between(a, b) { return a + (b - a) * this.random(); }

  get scene() { return this.H.moods[this.mood]; }

  // последнее событие, которое уже дошло до группы
  at(t) { const q = this.track; let i = q.length - 1; while (i > 0 && q[i].at > t) i--; return q[i]; }

  add(at, pose) { const prev = this.track.at(-1); this.track.push({ at, pose, from: prev.pose, fired: !pose.hop && !pose.shk }); }

  setMood(id, antic = 1) {
    if (!Object.hasOwn(this.H.moods, id)) throw RangeError('Нет настроения ' + id);
    if (id === this.mood) return;
    this.mood = id; const s = this.scene, [lead, dip] = s.antic ?? [.12 * this.H.lag, { u: .95 }], len = lead * antic;
    while (this.track.length > 1 && this.track.at(-1).at > this.now) this.track.pop();
    this.hold = over(this.rest, s.hold);
    this.add(this.now, over({ ...this.track.at(-1).pose, L: this.rest.L, R: this.rest.R }, dip)); // замах; руки бросают прежнее дело
    let end = this.now + len;
    for (const [t, p] of s.intro ?? [[0, {}]]) { end = this.now + len + t; this.add(end, over(this.hold, p)); }
    this.introEnd = end; this.busyUntil = end + .9 * this.H.lag; this.lastLoop = -1; this.dart = [0, 0];
    this.dartIn = Math.max(this.dartIn, 1.2); this.blinkIn = Math.max(this.blinkIn, len + .7);
  }

  // следующий кусок игры: не тот же, что только что, и каждый раз в своём темпе
  plan() {
    if (this.now < this.busyUntil || (this.talking && this.mood !== 'gotit')) return; // пишет в тетрадь и во время речи
    const { loops } = this.scene; let i = Math.floor(this.random() * loops.length); if (i === this.lastLoop) i = (i + 1) % loops.length;
    this.lastLoop = i; const [len, ...keys] = loops[i], tempo = this.between(.88, 1.2), start = this.now + this.between(0, .5), hold = this.hold;
    let last = 0;
    // быстрые череды (смех, почесать, писать) не растягиваются: растут только паузы между жестами
    let t = 0; keys.forEach(([k, p], n) => { const gap = k - last; t += gap > .45 ? gap * tempo : gap; last = k; this.add(start + t, over(hold, p)); });
    const lastPose = keys.at(-1)?.[1] ?? {}, tail = Math.max(.5, len - last) * tempo;
    if (Object.keys(lastPose).length) this.add(start + t + tail * .75, hold);
    this.busyUntil = start + t + tail;
  }

  /** cues — из buildSpeechCues; играет, пока в step приходит speechTime. */
  say({ cues = null, duration = 0, mood = null } = {}) {
    if (mood) this.setMood(mood, .55); // первое слово уже звучит в новом настроении
    const plan = typeof cues === 'function' ? readSpeech(cues, duration) : { syllables: [], pauses: [], phrases: [], stresses: [], end: duration };
    let last = Math.floor(this.random() * 3);
    // жест на фразу: удар попадает в главный ударный слог
    const gestures = plan.phrases.filter((p) => p.to - p.from > .45).map((p) => { last = (last + 1 + Math.floor(this.random() * 2)) % 3; return { at: p.stress, keys: (GESTURES[this.hero])[last] }; });
    const glances = plan.pauses.filter((p) => p.len > .24).filter((_, i) => this.mood === 'think' || (i % 2 === 0 && this.random() < .6)).map((p) => ({ from: p.t + .03, to: p.t + p.len - .08, x: this.random() < .5 ? -.5 : .5, y: this.mood === 'sad' || this.mood === 'shy' ? -.35 : .38 }));
    this.speech = { cues, duration, plan, gestures, glances, t: null, started: false, wait: 0, seal: 0 };
  }

  stopSay() {
    if (this.speech?.started) this.settle();
    this.speech = null;
  }

  /** Тронули пальцем: face, belly, top, hand. Прыжок и речь важнее. */
  poke(zone) {
    const keys = this.H.poke?.[zone]; if (!keys || this.speech || this.air) return false;
    while (this.track.length > 1 && this.track.at(-1).at > this.now) this.track.pop();
    let end = this.now; for (const [t, p] of keys) { end = this.now + t; this.add(end, over(this.hold, p)); }
    this.lastLoop = -1; this.busyUntil = end + .8; return true;
  }

  settle() { // договорил: губы сошлись, выдох, короткая пауза и обратно к себе
    const hold = this.hold, q = this.H.lag;
    while (this.track.length > 1 && this.track.at(-1).at > this.now) this.track.pop();
    this.add(this.now, over(hold, { M: 'hush', sq: hold.sq - .03, hp: hold.hp + .05 }));
    this.add(this.now + .2 * q, hold); this.busyUntil = this.now + .2 * q + .55; this.blink();
  }

  blink(delay = 0) { if (this.blinkT > this.blinkLength + .12) { this.blinkT = -delay; this.blinkIn = this.random() < .1 ? .32 + this.blinkLength : this.between(...this.H.blinkEvery); } }

  get blinkLength() { const [a, b, c] = this.H.blink; return a + b + c; }

  lidShut() { const [a, b, c] = this.H.blink, t = this.blinkT; return t <= 0 ? 0 : t < a ? ss(0, a, t) : t < a + b ? 1 : 1 - ss(a + b, a + b + c, t); }

  get talking() { return !!this.speech && this.speech.t !== null; }

  step(dt, { level = 0, speechTime = null, look = null, petting = 0, reduced = false } = {}) {
    dt = Number.isFinite(dt) ? clamp(dt, 0, .1) : 0; // после сворачивания вкладки продолжаем с того же места
    level = Number.isFinite(level) ? clamp(level) : 0; petting = Number.isFinite(petting) ? clamp(petting) : 0;
    const sp = this.speech;
    if (sp) {
      if (Number.isFinite(speechTime)) {
        if (!sp.started) { sp.started = true; if (this.scene.loops) this.clearLoops(); }
        const was = sp.t ?? speechTime - dt; sp.t = speechTime;
        if (speechTime > was && speechTime - was < .5) for (const p of sp.plan.pauses) if (p.t > was && p.t <= speechTime) this.blink(.04);
      } else if (sp.started) this.stopSay();
    }
    const L = look && [look[0] ?? look.x, look[1] ?? look.y]; this.look = L && L.every(Number.isFinite) ? [clamp(L[0], -1, 1), clamp(L[1], -1, 1)] : null;
    this.hopV = null; this.shake = false; const n = Math.max(1, Math.ceil(dt / SUB - 1e-6));
    if (dt > 0) for (let i = 0; i < n; i++) this.tick(dt / n, level, petting, reduced, this.talking ? sp.t - dt + dt * (i + 1) / n : null);
    return this.write();
  }

  clearLoops() { // речь началась посреди сценки: вступление доигрываем, остальное — нет
    if (this.lastLoop < 0 && this.mood !== 'calm') return;
    while (this.track.length > 1 && this.track.at(-1).at > this.now) this.track.pop();
    this.add(this.now, this.hold); this.busyUntil = this.now;
  }

  tick(h, level, petting, reduced, st) {
    const { H, S, now } = this, lag = H.lag, scene = this.scene, talking = st !== null, waiting = !!this.speech && !talking;
    this.now += h; this.plan();
    while (this.track.length > 2 && this.track[1].at < now - 1.5) this.track.shift();
    this.level += (level - this.level) * (1 - Math.exp(-h * (level > this.level ? 28 : 11)));

    // ---- речь: кивок и брови на ударных, жест на фразу
    const talk = { hp: 0, b: 0, sq: 0, ln: 0, L: null, R: null, hr: 0, pf: 0, gaze: null };
    if (talking) {
      const { plan, gestures, glances } = this.speech, loud = .65 + .6 * this.level;
      for (const s of plan.stresses) {
        const d = st - s.t + .06 * lag; if (d < -.14 * lag || d > .32 * lag) continue; const a = s.power * loud;
        if (d < 0) { talk.hp -= .3 * H.talk.nod * a; talk.b += .4 * H.talk.brow * a; } else { talk.b += H.talk.brow * a; if (d < .17 * lag) { talk.hp += H.talk.nod * a; talk.sq -= H.talk.body * a; } }
      }
      if (this.mood !== 'gotit' && now > this.introEnd) for (const g of gestures) { // вступление (машет, прыгает) важнее жеста
         let p = null; for (const [t, k] of g.keys) if (st >= g.at + t) p = k; if (p) { const q = over(ZERO, p); if (p.A || p.L) talk.L = q.L; if (p.A || p.R) talk.R = q.R; for (const k of ['ln', 'hr', 'sq', 'hp', 'pf']) talk[k] += p[k] ?? 0; } }
      for (const g of glances) if (st >= g.from && st < g.to) talk.gaze = [g.x, g.y];
      // вопросительный хвост: брови вверх, голова набок
      if (['listen', 'confused', 'think', 'shy'].includes(this.mood) && plan.end - st < .4 && st < plan.end + .35) { talk.b += .35; talk.hr += .07; talk.ln += .03; }
    } else if (waiting) { talk.sq = .025; talk.b = .12; } // набрал воздуха и смотрит на ребёнка

    // ---- погладили: каждый тает по-своему
    this.petT = petting > .05 ? this.petT + h : 0; this.pet += (petting - this.pet) * (1 - Math.exp(-h * (petting > this.pet ? 5 : 1.6)));
    const pet = this.pet, start = this.petT > 0 ? 1 - ss(.25, .6, this.petT) : 0;

    // ---- глаза прыгают, голова догоняет, потом глаза возвращаются в середину глазницы
    const E = this.at(now).pose, free = scene.dart ?? .22;
    this.dartIn -= h;
    if (this.dartIn < 0) {
      const wide = this.random() < .55 && !talking, r = wide ? H.dart[2] * free : .05; // мелкая дрожь взгляда — жизнь, крупная — интерес
      this.dart = Math.hypot(...this.dart) > .2 ? [0, 0] : [(this.random() * 2 - 1) * r, (this.random() * 2 - 1.1) * r * .5];
      this.dartIn = Math.hypot(...this.dart) > .2 ? this.between(.42, 1.1) * ('BD'.includes(this.hero) ? 1.6 : 1) : this.between(H.dart[0], H.dart[1]);
    }
    let gaze = [E.gx + this.dart[0], E.gy + this.dart[1]];
    if (talking || waiting) {
      const own = this.mood === 'gotit' && talking && st < this.speech.plan.end - .5 ? .85 : .12; // в тетрадь — и снова на ребёнка
      gaze = talk.gaze ?? [E.gx * own + this.dart[0] * .3, E.gy * own + this.dart[1] * .3];
    }
    if (this.look && !talk.gaze) { const w = this.mood === 'think' || this.mood === 'shy' ? .5 : .9; gaze = gaze.map((g, i) => g + (this.look[i] - g) * w); }
    if (reduced) gaze = gaze.map((g) => g * .5);
    this.sinceTurn += h;
    if (Math.hypot(gaze[0] - this.turnFrom[0], gaze[1] - this.turnFrom[1]) > .42) { this.sinceTurn = 0; this.turnFrom = gaze; if (this.random() < .55) this.blink(); }
    const eyeHz = H.spring.eye; [0, 1].forEach((i) => pull(this.eye[i], clamp(gaze[i], -1, 1), ...eyeHz, h));
    if (this.sinceTurn > .055 * lag) this.followTo = [gaze[0] * HEAD_FOLLOW, gaze[1] * .22];
    [0, 1].forEach((i) => pull(this.follow[i], this.followTo[i], H.spring.head[0], Math.max(.7, H.spring.head[1]), h));
    // большой поворот головы всегда прячется за морганием
    const headTo = this.at(now - .07 * lag).pose.hy; if (this.headTo !== undefined && Math.abs(headTo - this.headTo) > .16) this.blink(); this.headTo = headTo;

    // ---- перенос веса: постоял, переступил, снова стоит
    this.shiftIn -= h; if (this.shiftIn < 0) { const a = H.shift[2], r = () => this.random() * 2 - 1; this.shift = [r() * a, r() * a, r() * a]; this.shiftIn = this.between(H.shift[0], H.shift[1]); }

    // ---- все каналы: цель из сценки + добавки, дальше пружина
    const body = this.at(now - .1 * lag);
    if (!body.fired) { body.fired = true; if (!reduced && body.pose.shk) this.shake = true; if (!reduced && body.pose.hop && !this.air) { this.hopV = body.pose.hop; this.air = 2 * body.pose.hop / GRAVITY; this.fall = body.pose.hop; } }
    const [period, inhale, depth] = H.breath, calmAir = body.pose.still || this.air > 0 ? 0 : 1; this.breathing += (calmAir - this.breathing) * (1 - Math.exp(-h * 6));
    this.phase = (this.phase + h / (period * (talking ? .8 : 1)) * (.15 + .85 * this.breathing)) % 1;
    const breath = (this.phase < inhale ? ss(0, 1, this.phase / inhale) : 1 - ss(0, 1, (this.phase - inhale) / (1 - inhale))) * 2 - 1;
    // после прихода поза ещё немного доползает
    const target = (ev, v, was) => v + (v - was) * .055 * (1 - Math.exp(-(now - ev.at) / .8));
    for (const [k, g, wait, lo, hi] of CH) {
      const ev = this.at(now - wait * lag), p = ev.pose; let to = target(ev, p[k], ev.from[k]);
      if (talking && (k === 'uL' || k === 'uR')) to = Math.min(to, this.hero === 'B' ? .62 : this.hero > 'C' ? .4 : .54);
      if (talking && ['hp', 'hy', 'hr', 'ln', 'ls', 'tw'].includes(k)) to *= .55;
      if (k === 'bL' || k === 'bR') to += talk.b * (k === 'bL' && this.hero === 'C' ? 1.4 : 1);
      if (talk[k] && typeof talk[k] === 'number') to += talk[k];
      if (!this.air && !p.still) { if (k === 'ls') to += this.shift[0]; if (k === 'hr') to += this.shift[1] - this.shift[0] * .7; if (k === 'tw') to += this.shift[2]; }
      if (k === 'sq') { if (this.air > 0 && this.air < this.fall / GRAVITY) to *= .2; else if (this.landT < .13 * lag) to = -.05 - .035 * this.fall; else if (!this.air && p.hop) to = Math.min(to, .015); } // вытянут на взлёте, собран к земле, просел под весом
      if (pet > .01) to += (this.petTarget(k, start) - to) * pet;
      if (reduced) { const base = this.rest[k]; to = base + (to - base) * LOOSE[g]; }
      const [hz, z] = H.spring[g] ?? [1.6, 1]; const fast = g === 'eye' ? 1 : p.k;
      pull(S[k], clamp(to, lo, hi), hz * fast, reduced ? 1 : z, h);
    }
    ARM.forEach(([side, wait]) => {
      const ev = this.at(now - wait * lag), g = talk[side], own = pet > .3 ? this.rest[side] : ev.pose[side], [hz, z] = H.spring.arm;
      this.arms[side].forEach((s, i) => { // локоть и кисть приходят позже плеча — рука идёт дугой
        let to = g ? g[i] : target(ev, own[i], pet > .3 ? own[i] : ev.from[side][i]);
        if (reduced) to = this.rest[side][i] + (to - this.rest[side][i]) * LOOSE.arm;
        pull(s, clamp(to, ...ARM_LIMIT[i]), hz * ev.pose.k * [1, 1.06, .84, .74][i] * (g ? 1.35 : 1), reduced ? 1 : z, h);
      });
    });
    // приземление: вес приходит в корпус одним ударом
    if (this.air > 0) { this.air -= h; if (this.air <= 0) { this.air = 0; this.landT = 0; S.sq.v -= this.fall * H.land; S.ln.v += .1 * H.land; S.hp.v += .35 * H.land; } }
    this.landT += h; this.breath = breath * depth * (reduced ? .6 : 1) * (this.pet > .4 ? 1.25 : 1);

    // ---- моргание
    this.blinkT += h; this.blinkIn -= h; if (this.blinkIn < 0) this.blink();

    this.speak(h, talking, waiting, st, pet, lag);
  }

  petTarget(k, start) {
    const r = this.rest[k];
    if (this.hero === 'A') return { bL: .2 - start * .3, bR: .2 - start * .3, bt: .1, uL: .5 + .38 * (1 - start), uR: .5 + .38 * (1 - start), l: .35, ck: .4, hr: .07, hp: .06, sq: -.03, pf: -.2, bl: .35 }[k] ?? r; // терпит, потом сдаётся
    if (this.hero === 'B') return { bL: .4, bR: .4, bt: .35, uL: .98, uR: .98, l: .6, ck: .95, hr: .22, hp: .1, ls: .06, sq: -.085, pf: -.28, bl: .6 }[k] ?? r; // растёкся
    if (this.hero > 'C') { // новые тают: сначала замер от неожиданности, потом глаза закрылись и он потянулся к руке
      const s = this.hero === 'D' ? 0 : start; return s > .1 ? { bL: .7, bR: .7, uL: .05, uR: .05, pf: .5, sq: .04, er: .8 }[k] ?? r
        : { bL: .4, bR: .4, bt: .3, uL: 1, uR: 1, l: .55, ck: .95, hr: (this.hero === 'E' ? -.16 : .2) + .05 * Math.sin(this.now * 2.2), hp: this.hero === 'F' ? -.08 : .06, ls: .05 * Math.sin(this.now * 2.2), sq: this.hero === 'D' ? -.1 : -.05, pf: -.25, bl: .7, er: -.6 + .3 * Math.sin(this.now * 4) }[k] ?? r;
    }
    return start > .1 ? { bL: .8, bR: .8, uL: .05, uR: .05, pf: 1, sq: .06, pu: .78 }[k] ?? r : { bL: .3, bR: .45, uL: .84, uR: .74, l: .5, ck: .75, hr: -.18, hp: -.05, pf: -.3, bl: .55, tw: .06 }[k] ?? r; // ощетинился — и замурчал
  }

  speak(h, talking, waiting, st, pet, lag) {
    const ev = this.at(this.now - MOUTH_LAG * lag), tint = TINT[this.mood], name = ev.pose.M;
    let to = MOUTHS[name], seal = 0;
    if (pet > .35) to = MOUTHS[{ A: 'almost', B: 'smile', C: this.petT < .45 ? 'grimace' : 'smile' }[this.hero] ?? 'smile'];
    if (waiting) to = MOUTHS[tint[3] ?? (this.mood === 'calm' ? this.hold : this.rest).M];
    if (talking) {
      const { cues } = this.speech, T = this.H.talk, closed = this.mood === 'surprised' ? 'hush' : tint[3] ?? (this.mood === 'calm' ? this.hold : this.rest).M;
      // губы идут чуть впереди звука; если меток нет, рот держится за громкость
      const cue = cues?.(st + .045) ?? (cues ? null : { seal: 0, jaw: clamp(this.level * 1.25), round: 0, spread: .15 * this.level, bite: 0, tongue: 0 });
      const raw = cue ? speechPose(cue, MOUTHS[closed], this.level) : MOUTHS[closed];
      if (cue) {
        const open = clamp(Math.max(cue.jaw, cue.round, cue.spread) * 1.6); to = raw.slice(); seal = Math.max(cue.seal, cues?.(st)?.seal ?? 0);
        to[F.bend] += tint[0] * open; to[F.w] *= 1 + (tint[1] * T.wide - 1) * open; to[F.sk] += (tint[2] + (this.hero === 'C' ? .05 : 0)) * open;
        to[F.dn] *= T.open * (this.mood === 'sad' || this.mood === 'shy' || this.mood === 'sleepy' ? .78 : 1);
        to[F.up] *= T.open;
      } else to = raw;
    }
    for (let k = 0; k < 2; k++) to.forEach((v, i) => { const s = this.mouth[i], [w, z] = MOUTH_SPRING[i], q = h / 2, f = talking ? 1 : { A: .8, B: .5, C: 1.05, D: .65, E: .9, F: 1.05 }[this.hero]; pull(s, v, w * f / (2 * Math.PI), z, q); });
    // М, Б, П: губы обязаны сомкнуться, даже если челюсть не успевает
    if (seal > .3) { const cap = 1.1 * (1 - ss(.3, .85, seal)); for (const f of ['up', 'dn']) { const s = this.mouth[F[f]]; if (s.x > cap) { s.x = cap; s.v = Math.min(0, s.v); } } }
  }

  write() {
    const { S, pose: o } = this, shut = this.lidShut(), c = (k) => clamp(S[k].x, ...LIMIT[k]);
    const lid = (x) => x + (1 - x) * shut, near = (v) => (Math.abs(v) < 1e-9 ? 0 : v);
    o.browL = c('bL'); o.browR = c('bR'); o.browTilt = c('bt'); o.lidUL = lid(c('uL')); o.lidUR = lid(c('uR')); o.lidLow = clamp(c('l') + shut * .12); o.lidTilt = c('lt') * (1 - shut); o.cheek = c('ck'); o.pupil = c('pu');
    o.headYaw = clamp(c('hy') + this.follow[0].x, -.7, .7); o.headPitch = clamp(c('hp') - this.follow[1].x + shut * .012, -.5, .5); o.headRoll = c('hr');
    // взгляд задан в комнате: поворот головы и корпуса глаза отыгрывают назад
    o.gazeX = near(clamp(this.eye[0].x - (o.headYaw + c('tw')) * 1.15, -1, 1)); o.gazeY = near(clamp(this.eye[1].x + (o.headPitch + c('ln') * .5) * 1.0, -1, 1));
    o.lean = c('ln'); o.leanSide = c('ls'); o.twist = c('tw'); o.squash = clamp(S.sq.x + this.breath, -.2, .15); o.puff = clamp(S.pf.x + this.breath * 1.2, -.3, 1); o.blush = c('bl'); o.hopV = this.hopV; o.shake = +this.shake; o.ear = c('er');
    for (const [side, out] of [['L', o.armL], ['R', o.armR]]) ['out', 'fwd', 'bend', 'twist'].forEach((k, i) => { out[k] = clamp(this.arms[side][i].x, ...ARM_LIMIT[i]); });
    this.mouth.forEach((s, i) => { o.mouth[i] = 'bend sk sx'.includes(FIELDS[i]) ? s.x : Math.max(0, s.x); });
    return o;
  }
}

/** Пробы голоса и характера. then — в каком настроении остаться после фразы. */
export const PHRASES = {
  D: [
    { id: 'hello', title: 'Здоровается', mood: 'wave', then: 'listen', text: 'Привет! Ты не бойся, я только с виду громадный.' },
    { id: 'ask', title: 'Спрашивает', mood: 'listen', then: 'listen', text: 'Садись под бочок. Что нового ты сегодня узнал?' },
    { id: 'wow', title: 'Удивляется', mood: 'surprised', then: 'joy', text: 'Ого! У меня аж рога зачесались!' },
    { id: 'unclear', title: 'Не понял', mood: 'confused', then: 'listen', text: 'Погоди, моя голова большая, а мысль потерялась. Повтори, пожалуйста.' },
    { id: 'gotit', title: 'Понял и записал', mood: 'gotit', then: 'calm', text: 'Понял! Бережно записываю, чтобы бумагу не помять.' },
    { id: 'bye', title: 'Прощается', mood: 'wave', then: 'calm', text: 'До завтра! Обнимаю, но очень-очень осторожно.' },
  ],
  E: [
    { id: 'hello', title: 'Здоровается', mood: 'wave', then: 'listen', text: 'Ой, приветик! Я тебя всеми тремя глазами высматривала!' },
    { id: 'ask', title: 'Спрашивает', mood: 'listen', then: 'listen', text: 'Ну, рассказывай, рассказывай! Что было самое любопытное?' },
    { id: 'wow', title: 'Удивляется', mood: 'surprised', then: 'joy', text: 'Не может быть! Помашите мне чем-нибудь, я сейчас упаду!' },
    { id: 'unclear', title: 'Не понял', mood: 'confused', then: 'listen', text: 'Стоп! Один глаз понял, а два других переглянулись. Повтори!' },
    { id: 'gotit', title: 'Понял и записал', mood: 'gotit', then: 'calm', text: 'Поняла! Записываю всеми четырьмя руками!' },
    { id: 'bye', title: 'Прощается', mood: 'wave', then: 'calm', text: 'Пока-пока-пока-пока! По одному от каждой руки!' },
  ],
  F: [
    { id: 'hello', title: 'Здоровается', mood: 'wave', then: 'listen', text: 'Привет-привет! Я тебя ушами ещё с порога поймал!' },
    { id: 'ask', title: 'Спрашивает', mood: 'listen', then: 'listen', text: 'А что ты сегодня узнал? А почему? А как?' },
    { id: 'wow', title: 'Удивляется', mood: 'surprised', then: 'joy', text: 'Ничего себе! Уши сами подпрыгнули!' },
    { id: 'unclear', title: 'Не понял', mood: 'confused', then: 'listen', text: 'Стоп-стоп! Одно ухо поняло, а второе нет. Повтори!' },
    { id: 'gotit', title: 'Понял и записал', mood: 'gotit', then: 'calm', text: 'Есть! Понял! Пишу, пока мысль не упорхнула!' },
    { id: 'bye', title: 'Прощается', mood: 'wave', then: 'calm', text: 'Пока! Прыгай ко мне завтра, договорились?' },
  ],
};
