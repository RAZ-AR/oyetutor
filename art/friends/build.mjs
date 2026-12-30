// Собрать модели: node art/friends/build.mjs. Кладёт в public/pet тела и предметы, Мила и Уголёк делят одно тело.
// node art/friends/build.mjs field папка — поле расстояний корпуса и мерки для примерки вещей (wear.py).
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { FORMS } from '../../public/pet/forms.js';
import { build, prop, PROPS } from './mesh.mjs';

const OUT = new URL('../../public/pet/', import.meta.url).pathname, BODIES = ['snezhok', 'mila'];
/** Столько в единице int16; столько же стоит в public/pet/body.js. */
const FAR = 3.2;
/** Длина заголовка, заголовок JSON, данные. Всё выровнено на 4 байта. */
function save(path, head, list) {
  const parts = [], rows = []; let at = 0;
  for (const m of list) { const row = {}; for (const [k, a] of Object.entries(m)) { row[k] = [at, a.length]; const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc(-b.length & 3); parts.push(b, pad); at += b.length + pad.length; } rows.push(row); }
  let j = Buffer.from(JSON.stringify({ ...head, rows })); j = Buffer.concat([j, Buffer.alloc(-j.length & 3, ' ')]);
  const n = Buffer.alloc(4); n.writeUInt32LE(j.length); const gz = gzipSync(Buffer.concat([n, j, ...parts]), { level: 9 }); writeFileSync(path, gz); console.log(path.split('/').at(-1), gz.length >> 10, 'КБ');
}
const q16 = (a, k) => Int16Array.from(a, (v) => Math.round(v / k * 32767)), idx = (a, n) => (n > 65535 ? Uint32Array : Uint16Array).from(a);

if (process.argv[2] === 'field') {
  const step = .02, lo = [-1.4, -.1, -1.4], n = [141, 121, 141];
  for (const id of BODIES) {
    const F = FORMS[id];
    for (const [part, f] of [['core', F.core()], ['all', build(id).all]]) { // all — вместе с руками и ногами
      const d = new Float32Array(n[0] * n[1] * n[2]); let i = 0;
      for (let x = 0; x < n[0]; x++) for (let y = 0; y < n[1]; y++) for (let z = 0; z < n[2]; z++) d[i++] = f(lo[0] + x * step, lo[1] + y * step, lo[2] + z * step);
      writeFileSync(`${process.argv[3]}/${id}-${part}.f32`, d);
    }
    writeFileSync(`${process.argv[3]}/${id}.json`, JSON.stringify({ step, lo, n, split: F.split, pelvis: F.pelvis, chest: F.chest, face: F.face }));
  }
} else {
  for (const id of BODIES) {
    const m = build(id), W = new Uint8Array(m.weights.length);
    for (let i = 0; i < W.length; i += 4) { let left = 255; for (let k = 1; k < 4; k++) left -= W[i + k] = Math.round(m.weights[i + k] * 255); W[i] = left; }
    save(`${OUT}${id}.bin.gz`, { J: m.J.map((j) => j.map((v) => +v.toFixed(4))), probe: m.probe }, [{ pos: q16(m.pos, FAR), nor: q16(m.nor, 1), bones: m.bones, weights: W, part: Uint8Array.from(m.part), idx: idx(m.idx, m.pos.length / 3) }]);
  }
  const names = Object.keys(PROPS), list = names.map(prop);
  save(`${OUT}props.bin.gz`, { names }, list.map((m) => ({ pos: q16(m.P, FAR), nor: q16(m.N, 1), idx: idx(m.idx, m.P.length / 3) })));
}
