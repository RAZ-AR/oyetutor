import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELDS } from '../public/face-acting.js';
import { buildSpeechCues } from '../public/speech-cues.js';
import { Actor, GRAVITY, hasMouth, MOODS, PHRASES, readSpeech, scenes } from '../public/pet/acting.js';

const HEROES = ['A', 'B', 'C', 'D', 'E', 'F'];
const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const flat = (p) => { const { mouth, armL, armR, hopV, ...o } = p; mouth.forEach((v, i) => { o['m.' + FIELDS[i]] = v; }); for (const [n, a] of [['L', armL], ['R', armR]]) for (const k in a) o[n + '.' + k] = a[k]; return o; };
const each = (fn) => { for (const h of HEROES) for (const m of MOODS) fn(h, m, `${h} ${m}`); };
const RANGE = { browL: [-1, 1], browR: [-1, 1], browTilt: [-1, 1], lidUL: [0, 1], lidUR: [0, 1], lidLow: [0, 1], lidTilt: [-1, 1], cheek: [0, 1], gazeX: [-1, 1], gazeY: [-1, 1], pupil: [.7, 1.3], headYaw: [-.7, .7], headPitch: [-.5, .5], headRoll: [-.4, .4], lean: [-.3, .3], leanSide: [-.2, .2], twist: [-.3, .3], squash: [-.2, .15], puff: [-.3, 1], blush: [0, 1],
  'L.out': [0, 2.4], 'R.out': [0, 2.4], 'L.fwd': [-.4, 1.8], 'R.fwd': [-.4, 1.8], 'L.bend': [0, 1.6], 'R.bend': [0, 1.6], 'L.twist': [-1.2, 1.2], 'R.twist': [-1.2, 1.2] };
// самое большое смещение за секунду/60: мультяшный рывок разрешён, телепорт — нет
const JUMP = { lidUL: .6, lidUR: .6, lidLow: .25, lidTilt: .5, gazeX: .65, gazeY: .4, browL: .55, browR: .55, browTilt: .4, cheek: .35, pupil: .15, headYaw: .22, headPitch: .14, headRoll: .13, lean: .07, leanSide: .04, twist: .08, squash: .13, puff: .45, blush: .08 };
const inRange = (o, name) => { for (const k in o) { assert.ok(Number.isFinite(o[k]), `${name} ${k}`); if (RANGE[k]) assert.ok(o[k] >= RANGE[k][0] - 1e-9 && o[k] <= RANGE[k][1] + 1e-9, `${name} ${k} ${o[k]}`); else assert.ok(Math.abs(o[k]) < 5, `${name} ${k} ${o[k]}`); } };

const rate = 8000;
function voice(text) {
  const runs = []; let t = .06;
  for (const part of text.split(/[.,!?…:]+/).filter((x) => x.trim())) { const d = part.replace(/\s/g, '').length * .075; runs.push([t, t + d]); t += d + .3; }
  const duration = t - .15, x = Float32Array.from({ length: Math.round(duration * rate) }, (_, i) => (runs.some(([a, b]) => i / rate >= a && i / rate < b) ? .22 * Math.sin(i / rate * 2000) : 0));
  return { duration, sampleRate: rate, numberOfChannels: 1, getChannelData: () => x };
}

test('сцены заполнены: у каждого героя свои позы, ключи идут по порядку', () => {
  const known = new Set('b bL bR bt u uL uR l lt ck gx gy pu M hy hp hr ln ls tw sq A L R pf bl hop k still er shk'.split(' '));
  each((h, m, name) => {
    const s = scenes(h)[m]; assert.ok(s && s.loops.length >= 2, name); assert.ok(m === 'calm' || s.antic[0] > 0, name);
    const all = [s.hold, s.antic?.[1] ?? {}, ...[s.intro ?? [], ...s.loops.map((l) => l.slice(1))].flatMap((keys) => { keys.forEach(([t], i) => assert.ok(!i || t > keys[i - 1][0], `${name} ${t}`)); return keys.map((k) => k[1]); })];
    for (const p of all) { for (const k in p) assert.ok(known.has(k), `${name} ${k}`); assert.ok(!p.M || hasMouth(p.M), `${name} ${p.M}`); }
  });
});

for (const fps of [60, 25]) test(`20 секунд каждого настроения, ${fps} кадров: числа в границах и без телепортов`, () => {
  each((h, m, name) => {
    const a = new Actor(h, { random: seeded(3) }); let was = flat(a.step(1 / fps)); a.setMood(m);
    for (let i = 0; i < fps * 20; i++) {
      const p = a.step(1 / fps), o = flat(p); inRange(o, name); assert.ok(p.hopV === null || p.hopV > 0 && p.hopV < 2.6, name);
      if (fps === 60) for (const k in JUMP) assert.ok(Math.abs(o[k] - was[k]) < JUMP[k], `${name} ${k} ${(o[k] - was[k]).toFixed(3)} на ${(i / fps).toFixed(2)}`);
      was = o;
    }
  });
});

test('замах есть: перед прыжком присел и зажмурился, толчок длится один кадр, после — присел снова', () => {
  for (const h of HEROES) {
    const a = new Actor(h, { random: seeded(1) }); for (let i = 0; i < 60; i++) a.step(1 / 60);
    a.setMood('joy'); let low = 1, lid = 0, hop = 0, at = 0, land = 1;
    for (let i = 0; i < 150; i++) { const p = a.step(1 / 60); if (!hop) { low = Math.min(low, p.squash); lid = Math.max(lid, p.lidUL); if (p.hopV) { hop = p.hopV; at = i; } } else { if (i === at + 1) assert.equal(p.hopV, null); if (i > at + 60 * 2 * hop / GRAVITY && i < at + 40) land = Math.min(land, p.squash); } }
    assert.ok(hop > 0 && low < -.045 && lid > .85, `${h} ${hop} ${low} ${lid}`); assert.ok(land < -.03, `${h} приземление ${land}`);
    assert.ok(at / 60 < .75, `${h} слишком долго думает`);
  }
});

test('глаза приходят раньше головы, голова раньше рук', () => {
  for (const h of HEROES) {
    const a = new Actor(h, { random: () => .5 }); const from = flat(a.step(1 / 60)); a.setMood('think'); const log = [];
    for (let i = 0; i < 50; i++) log.push(flat(a.step(1 / 60)));
    const half = (k) => { const end = log.at(-1)[k] - from[k]; return log.findIndex((o) => Math.abs(o[k] - from[k]) > Math.abs(end) * .5); };
    assert.ok(half('gazeX') <= half('headYaw'), `${h} ${half('gazeX')} ${half('headYaw')}`);
    assert.ok(half('headYaw') <= half(h === 'A' ? 'L.fwd' : 'R.fwd'), h);
  }
});

test('герои играют одно и то же настроение по-разному', () => {
  for (const m of MOODS) {
    const at = HEROES.map((h) => { const a = new Actor(h, { random: seeded(5) }); a.setMood(m); let p; for (let i = 0; i < 90; i++) p = a.step(1 / 60); return flat(p); });
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) assert.ok(Object.keys(RANGE).reduce((s, k) => s + Math.abs(at[i][k] - at[j][k]), 0) > .8, `${m} ${HEROES[i]}${HEROES[j]}`);
  }
});

test('спокойный живой: моргает, водит глазами, дышит, но не качается маятником', () => {
  for (const h of HEROES) {
    const a = new Actor(h, { random: seeded(9) }); let blinks = 0, shut = false, darts = 0, gx = 0; const sq = [];
    for (let i = 0; i < 60 * 30; i++) { const p = a.step(1 / 60), s = p.lidUL > .97 && p.lidUR > .97; if (s && !shut) blinks++; shut = s; if (Math.abs(p.gazeX - gx) > .07) darts++; gx = p.gazeX; sq.push(p.squash); }
    assert.ok(blinks >= 4 && blinks < 30, `${h} ${blinks}`); assert.ok(darts > 3, h); assert.ok(Math.max(...sq) - Math.min(...sq) > .015, h);
  }
});

test('речь: губы смыкаются на М/Б/П, раскрываются на гласных, потом рот успокаивается', () => {
  for (const h of HEROES) for (const { id, mood, text } of [...PHRASES[h], { id: 'мама', mood: 'joy', text: 'Мама, папа и бабушка поймали мамонта.' }]) {
    const b = voice(text), cues = buildSpeechCues(text, b), a = new Actor(h, { random: seeded(2) }); let sealed = 0, wide = 0, p;
    a.say({ cues, duration: b.duration, mood });
    for (let i = 0; i < b.duration * 60; i++) {
      const t = i / 60; p = a.step(1 / 60, { speechTime: t, level: .6 }); inRange(flat(p), `${h} ${id}`);
      const gap = p.mouth[2] + p.mouth[3]; wide = Math.max(wide, gap); if (cues(t)?.seal > .9) { sealed++; assert.ok(gap < .15, `${h} ${id} ${t.toFixed(2)} ${gap}`); }
    }
    assert.ok(sealed > 0 && wide > .3, `${h} ${id} ${sealed} ${wide}`);
    a.setMood('calm'); for (let i = 0; i < 90; i++) p = a.step(1 / 60); assert.ok(p.mouth[3] < .15 || h === 'B', h);
  }
});

test('радость и грусть окрашивают одну и ту же речь', () => {
  const text = 'Какая новость, рассказывай дальше', b = voice(text), cues = buildSpeechCues(text, b);
  for (const h of HEROES) { const bend = (mood) => { const a = new Actor(h, { random: seeded(4) }); a.say({ cues, duration: b.duration, mood }); let s = 0; for (let i = 0; i < b.duration * 60; i++) s += a.step(1 / 60, { speechTime: i / 60, level: .5 }).mouth[1]; return s / b.duration / 60; }; assert.ok(bend('joy') > bend('sad') + .2, h); }
});

test('разбор речи: паузы, фразы, ударные; без меток рот держится за громкость', () => {
  const text = 'Стоп. Давай ещё раз, не спеша', b = voice(text), r = readSpeech(buildSpeechCues(text, b), b.duration);
  assert.equal(r.phrases.length, 3); assert.equal(r.pauses.length, 2); assert.ok(r.syllables.length >= 5 && r.stresses.length >= 3);
  assert.deepEqual(readSpeech(() => null, 3).phrases, []);
  const a = new Actor('A'); a.say({ duration: 1 }); let open = 0; for (let i = 0; i < 30; i++) open = Math.max(open, a.step(1 / 60, { speechTime: i / 60, level: .8 }).mouth[3]); assert.ok(open > .3);
});

test('одно зерно — одна и та же игра', () => {
  for (const h of HEROES) { const run = () => { const a = new Actor(h, { random: seeded(11) }), out = []; for (let i = 0; i < 900; i++) { if (i === 200) a.setMood('laugh'); if (i === 600) a.setMood('calm'); out.push(JSON.stringify(flat(a.step(1 / 60)))); } return out; }; assert.deepEqual(run(), run()); }
});

test('рывки времени, мусор на входе, ласка, взгляд и спокойный режим безопасны', () => {
  each((h, m, name) => {
    const a = new Actor(h, { random: seeded(8) }); a.setMood(m); let hops = 0;
    [0, 5, NaN, -1, .5, 1e9, 1 / 60, Infinity, .0001].forEach((dt, i) => inRange(flat(a.step(dt, { level: NaN, look: i % 2 ? [9, -9] : { x: .4, y: NaN }, petting: i % 3, speechTime: NaN })), name));
    for (let i = 0; i < 400; i++) { const p = a.step(1 / 60, { reduced: true, petting: i > 200 ? 1 : 0 }); inRange(flat(p), name); if (p.hopV) hops++; }
    assert.equal(hops, 0, name);
  });
  const c = new Actor('C', { random: seeded(8) }); let early = 0, p; for (let i = 0; i < 180; i++) { p = c.step(1 / 60, { petting: 1 }); if (i < 30) early = Math.max(early, p.puff); } assert.ok(early > .4 && p.puff < 0, 'сначала щетинится, потом гладкий');
  assert.throws(() => new Actor('Z'), RangeError); assert.throws(() => c.setMood('toString'), RangeError);
});

test('фразы: по шесть на героя, 4–10 слов, настроения существуют', () => {
  for (const h of HEROES) { assert.deepEqual(PHRASES[h].map((p) => p.id), ['hello', 'ask', 'wow', 'unclear', 'gotit', 'bye']); for (const p of PHRASES[h]) { const n = p.text.match(/[а-яё-]+/gi).length; assert.ok(n >= 4 && n <= 10, `${p.text} ${n}`); assert.ok(MOODS.includes(p.mood) && MOODS.includes(p.then) && p.title); } }
});
