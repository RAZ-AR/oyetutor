import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTRO } from '../public/intro.js';
import { MOODS } from '../public/pet/acting.js';

// Без браузера: рисунки не грузятся, проверяем только время жизни знаков.
globalThis.Image = class { decode() { return new Promise(() => {}); } };
globalThis.document = { fonts: { load() {} }, createElement: () => ({ getContext: () => ctx }) };
globalThis.matchMedia = () => ({ matches: false });
const ctx = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 1, width: 9 }) : () => ({ addColorStop() {} })) });
globalThis.devicePixelRatio = 1;
let next; globalThis.requestAnimationFrame = (f) => { next = f; return 1; };
const { createSigns } = await import('../public/signs.js');

let now = 0, busy, crown;
const make = () => { now = performance.now(); next = null; busy = false; crown = { x: 9, y: 9, u: 99, hat: 0, top: 0 }; return createSigns({ getContext: () => ctx, clientWidth: 9, clientHeight: 9 }, { crown: () => crown, onBusy: (on) => { busy = on; } }); };
const run = (s) => { for (let i = 0; i < s * 60 && next; i++) { const f = next; next = null; f(now += 1000 / 60); } };

test('знак сам уходит за 6 секунд, думает и спит — пока держится настроение', () => {
  const quiet = ['calm', 'listen', 'shy', 'wave', 'angry'];
  for (const m of MOODS) {
    const sign = make(); sign(m);
    assert.equal(busy, !quiet.includes(m), m);
    run(6); assert.equal(busy, ['think', 'sleepy'].includes(m), m);
    sign('calm'); run(1); assert.equal(busy, false, m); assert.equal(next, null, m);
  }
});
test('экран закрыли — знак не крутится впустую', () => { const sign = make(); sign('think'); run(1); crown = null; run(1); assert.equal(busy, false); assert.equal(next, null); });
test('у каждого ответа знакомства есть знак', () => { for (const a of INTRO.flatMap((q) => q.answers)) { const sign = make(); sign(a.sign); assert.equal(busy, true, a.id); } });
