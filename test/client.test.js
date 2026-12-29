import assert from 'node:assert/strict';
import test from 'node:test';
import { createPets } from '../public/pets.js';

const tick = () => new Promise((ok) => setImmediate(ok));

/** Холст и движок без графики: видно, что приложение просит и что делает со сбоями. */
function stage() {
  globalThis.matchMedia ??= () => ({ matches: false });
  globalThis.document ??= { hidden: false };
  const canvas = Object.assign(new EventTarget(), { clientHeight: 700 }), log = { errors: [], busy: [], heroes: [], starts: 0 }, slow = {};
  let lose;
  const start = async (_, __, hero, lost) => {
    log.starts++; lose = lost;
    return { LAB: {}, glow: [], look: {}, setClose() {}, setInsets() {}, setCoat() {}, setScene() {}, settle() {}, run() {}, setMood() {}, crown: () => ({}), wear: async () => {}, prefetch: async () => {},
      setHero: (id) => (slow[id] ?? Promise.resolve()).then(() => { log.heroes.push(id); }) };
  };
  const pets = createPets(canvas, { load3d: async () => ({ start }), onError: (e, what) => log.errors.push(what), onBusy: (k) => log.busy.push(k) });
  return { pets, log, slow, canvas, lose: () => lose(Error('Графика остановилась')) };
}

test('питомец: наряд во время загрузки не прячет ни её, ни ошибку', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { pets, log, slow } = stage();
  pets.setPet('zhuzha'); await tick();
  let fail; slow.D = new Promise((_, no) => { fail = no; });
  pets.setPet('gromych'); t.mock.timers.tick(300);
  assert.notEqual(log.busy.at(-1), null);
  pets.setOutfit({}); await tick();
  assert.notEqual(log.busy.at(-1), null);
  fail(Error('net')); await tick();
  assert.deepEqual([log.errors, log.busy.at(-1)], [['pet'], null]);
});

test('графика пропала: питомец собирается заново, а ошибка видна, только если она не вернулась', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { pets, log, canvas, lose } = stage();
  pets.setPet('zhuzha'); await tick();
  lose(); pets.setPet('pik'); pets.setMood('joy'); t.mock.timers.tick(3000);
  canvas.dispatchEvent(new Event('webglcontextrestored')); await tick(); t.mock.timers.tick(20000);
  assert.deepEqual([log.starts, log.heroes, log.errors], [2, ['E', 'F'], []]);
  document.hidden = true; lose(); t.mock.timers.tick(20000); // свёрнутое приложение ждёт сколько угодно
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
