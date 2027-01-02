import assert from 'node:assert/strict';
import test from 'node:test';
import { createPets } from '../public/pets.js';

const tick = () => new Promise((ok) => setImmediate(ok));

/** Холсты и движок без графики: видно, что приложение просит и что делает со сбоями. */
function stage() {
  globalThis.document ??= { hidden: false };
  const canvases = [], log = { errors: [], busy: [], heroes: [], starts: 0 }, slow = {}, lose = {};
  document.createElement = () => { const c = Object.assign(new EventTarget(), { hidden: false, isConnected: false, remove() { c.isConnected = false; } }); canvases.push(c); return c; };
  const box = { clientHeight: 700, prepend: (c) => { c.isConnected = true; } };
  const start = async (_, __, hero, lost) => {
    log.starts++; lose[hero] = () => lost(Error('Графика остановилась'));
    return { setGlow() {}, setClose() {}, setInsets() {}, setCoat() {}, setScene() {}, settle() {}, run() {}, setMood() {}, crown: () => ({}), wear: async () => {}, prefetch: async () => {},
      setHero: (id) => (slow[id] ?? Promise.resolve()).then(() => { log.heroes.push(id); }) };
  };
  const pets = createPets(box, { load3d: async () => ({ start }), onError: (e, what) => log.errors.push(what), onBusy: (k) => log.busy.push(k) });
  return { pets, log, slow, canvases, lose };
}

test('питомец с другим движком: прежний виден, пока новый не готов, спрятанный холст без графики не чинится', async () => {
  const { pets, log, slow, canvases, lose } = stage();
  pets.setPet('mila'); await tick();
  let ok; slow.D = new Promise((done) => { ok = done; });
  pets.setPet('gromych'); await tick();
  assert.deepEqual(canvases.map((c) => c.hidden), [false, false]);
  ok(); await tick();
  assert.deepEqual(canvases.map((c) => c.hidden), [true, false]);
  lose.mila(); assert.equal(canvases[0].isConnected, false);
  pets.setPet('snezhok'); await tick();
  assert.deepEqual([canvases.map((c) => c.hidden), log.heroes, log.starts, log.errors], [[true, true, false], ['mila', 'D', 'snezhok'], 3, []]);
});

test('питомец: наряд во время загрузки не прячет ни её, ни ошибку', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { pets, log, slow } = stage();
  pets.setPet('mila'); await tick();
  let fail; slow.snezhok = new Promise((_, no) => { fail = no; });
  pets.setPet('snezhok'); t.mock.timers.tick(300);
  assert.notEqual(log.busy.at(-1), null);
  pets.setOutfit({}); await tick();
  assert.notEqual(log.busy.at(-1), null);
  fail(Error('net')); await tick();
  assert.deepEqual([log.errors, log.busy.at(-1)], [['pet'], null]);
});

test('графика пропала: питомец собирается заново, а ошибка видна, только если она не вернулась', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { pets, log, canvases, lose } = stage();
  pets.setPet('mila'); await tick();
  lose.mila(); pets.setPet('ugolek'); pets.setMood('joy'); t.mock.timers.tick(3000);
  canvases[0].dispatchEvent(new Event('webglcontextrestored')); await tick(); t.mock.timers.tick(20000);
  assert.deepEqual([log.starts, log.heroes, log.errors], [2, ['mila', 'ugolek'], []]);
  document.hidden = true; lose.ugolek(); t.mock.timers.tick(20000); // свёрнутое приложение ждёт сколько угодно
  assert.deepEqual(log.errors, []);
  document.hidden = false; t.mock.timers.tick(8000);
  assert.deepEqual(log.errors, ['pet']);
});

test('звук приостановлен телефоном: реплика всё равно заканчивается, а stopPlaying действует сразу', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  globalThis.document ??= { hidden: false };
  let resumed = 0;
  const node = class { connect() {} disconnect() {} start() {} stop() {} };
  Object.assign(globalThis, { AnalyserNode: node, AudioBufferSourceNode: node, AudioContext: class { state = 'suspended'; currentTime = 0; destination = {}; async resume() { resumed++; } async decodeAudioData() { return { duration: 1 }; } } });
  const { play, stopPlaying, unlock } = await import('../public/audio.js');
  unlock();
  let done = 0;
  const say = async () => { play(new ArrayBuffer(8), 'Привет', () => {}).then(() => { done++; }); await tick(); };
  await say(); t.mock.timers.tick(2500); await tick(); assert.equal(done, 0);
  t.mock.timers.tick(500); await tick(); assert.equal(done, 1);
  assert.ok(resumed > 1);
  await say(); stopPlaying(); await tick(); assert.equal(done, 2);
});

test('выбрали другого, пока тяжёлый грузился: опоздавший сразу отдаёт память, а режим наклеек доходит до нового', async () => {
  globalThis.document ??= { hidden: false };
  const made = [], go = {}; document.createElement = () => Object.assign(new EventTarget(), { hidden: false, isConnected: false, remove() { this.isConnected = false; this.gone = true; } });
  const start = (canvas, _, hero) => new Promise((ok) => { go[hero] = () => ok(engine); const engine = { canvas, hero, freed: 0, stick: [], setGlow() {}, setClose() {}, setInsets() {}, setCoat() {}, setScene() {}, settle() {}, run() {}, setMood() {}, crown: () => ({}), wear: async () => {}, setHero: async () => {}, setSticking(on) { this.stick.push(on); }, free() { this.freed++; } }; made.push(engine); });
  const ready = [], pets = createPets({ clientHeight: 700, prepend: (c) => { c.isConnected = true; } }, { load3d: async () => ({ start }), onReady: (id) => ready.push(id) }), settle = async () => { for (let i = 0; i < 6; i++) await tick(); };
  pets.setPet('tinto'); await settle(); pets.setPet('lila'); await settle(); pets.setSticking(true);
  go.lila(); await settle(); go.tinto(); await settle();
  const [tinto, lila] = made; assert.deepEqual([tinto.freed, tinto.canvas.gone, lila.freed, lila.stick.at(-1), ready.filter(Boolean)], [1, true, 0, true, ['lila']]);
});
