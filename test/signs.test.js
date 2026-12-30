import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEROES, MOODS, POSES } from '../public/pet/poses.js';
import { MOODS as ANSWER } from '../api/_lib/pet.js';
import { CATALOG } from '../public/pets.js';

// Без браузера: рисовать некуда, проверяем только время жизни знаков.
globalThis.Path2D = class { lineTo() {} moveTo() {} closePath() {} };
globalThis.document = { createElementNS: () => ({ setAttribute() {}, getTotalLength: () => 20, getPointAtLength: (l) => ({ x: l, y: l * l }) }) };
globalThis.matchMedia = () => ({ matches: false });
const ctx = new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) });
globalThis.devicePixelRatio = 1;
let next; globalThis.requestAnimationFrame = (f) => { next = f; return 1; };
const { createSigns } = await import('../public/signs.js');

let now = 0, busy, crown;
const make = () => { now = performance.now(); next = null; busy = false; crown = { x: 9, y: 9, u: 99, hat: 0, top: 0 }; return createSigns({ getContext: () => ctx, clientWidth: 9, clientHeight: 9 }, { crown: () => crown, onBusy: (on) => { busy = on; } }); };
const run = (s) => { for (let i = 0; i < s * 60 && next; i++) { const f = next; next = null; f(now += 1000 / 60); } };

test('знак сам уходит за 6 секунд, думает и спит — пока держится настроение', () => {
  const quiet = ['calm', 'listen', 'shy', 'wave', 'angry'];
  for (const m of Object.keys(MOODS)) {
    const sign = make(); sign(m);
    assert.equal(busy, !quiet.includes(m), m);
    run(6); assert.equal(busy, ['think', 'sleepy'].includes(m), m);
    sign('calm'); run(1); assert.equal(busy, false, m); assert.equal(next, null, m);
  }
});
test('экран закрыли — знак не крутится впустую', () => { const sign = make(); sign('think'); run(1); crown = null; run(1); assert.equal(busy, false); assert.equal(next, null); });
test('у каждого настроения из ответа питомца есть позы, у каждого малыша — характер', () => {
  for (const m of [...ANSWER, 'listen', 'think', 'wave', 'love', 'proud', 'sleepy']) assert.ok(MOODS[m]?.poses.length && MOODS[m].poses.every((p) => POSES[p]), m);
  assert.deepEqual(Object.keys(HEROES), CATALOG.pets.slice(0, 3).map((p) => p.id));
});
