// «Вокруг» для круглых зверей на three.js: те же вещи, что летают у малышей (around.js), те же предметы из props.bin.gz.
import * as THREE from './vendor/three.module.js';
import { drawAround } from './around.js';
import { FAR } from './gl.js';

const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const turn = (q) => new THREE.Matrix4().makeRotationFromQuaternion(q).toArray(), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), { cos, sin } = Math;
/** Те же помощники, что у движка малышей: матрицы по столбцам. */
const M = { all: (...m) => m.reduce(mul), move: ([x, y, z]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], scale: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1], rx: (a) => [1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1], ry: (a) => [cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1], rz: (a) => [cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], arc: (a, b) => turn(Q.setFromUnitVectors(A.set(...a).normalize(), B.set(...b).normalize())), unit: (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); } };
const stuff = (base, gloss = .6) => ({ uBase: base, uGloss: gloss });

/** size — во сколько раз питомец меньше малыша. state(dt) → { at, top, hand, hidden }: где он, макушка, кисть, спрятать ли. */
export function around({ scene, grab, size, state }) {
  let id = null, next = null, k = 0, kv = 0, geos = null, loading = null, t = 0, used = []; const pool = new Map(), group = new THREE.Group(), lag = new THREE.Vector3(), ball = [0, 1, 2].map(() => ({ x: 0, v: 0 })); group.scale.setScalar(size); scene.add(group);
  const load = () => loading ??= grab('props.bin.gz').then((raw) => { const n = new Uint32Array(raw, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), at = 4 + n; geos = {}; head.names.forEach((name, i) => { const r = head.rows[i], get = (T, c) => new T(raw, at + r[c][0], r[c][1]), g = new THREE.BufferGeometry(), real = (c, f) => Float32Array.from(get(Int16Array, c), (v) => v / 32767 * f); g.setAttribute('position', new THREE.BufferAttribute(real('pos', FAR), 3)); g.setAttribute('normal', new THREE.BufferAttribute(real('nor', 1), 3)); g.setIndex(new THREE.BufferAttribute(r.pos[1] / 3 > 65535 ? get(Uint32Array, 'idx').slice() : get(Uint16Array, 'idx').slice(), 1)); geos[name] = g; }); }, (e) => { loading = null; throw e; });
  /** Предмет берём из запаса: за кадр их число меняется. */
  function put(name, m, look, glass) { const key = name + (glass ? '*' : ''), all = pool.get(key) ?? pool.set(key, []).get(key); let o = all.find((x) => !x.visible); if (!o) { o = new THREE.Mesh(geos[name], new THREE.MeshPhysicalMaterial(glass ? { transparent: true, opacity: .34, roughness: .04, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.4, depthWrite: false } : { clearcoat: .6, clearcoatRoughness: .25, envMapIntensity: .6 })); o.matrixAutoUpdate = false; o.castShadow = !glass; o.frustumCulled = false; all.push(o); group.add(o); } o.visible = true; o.matrix.fromArray(m); const c = o.material; c.color.setRGB(...look.uBase, THREE.SRGBColorSpace); if (!glass) c.roughness = .62 - .45 * look.uGloss; c.emissive.copy(c.color); c.emissiveIntensity = look.uSpark ?? 0; used.push(o); }
  return {
    set(v) { next = v; return v ? load() : Promise.resolve(); },
    tick(h, reduced) {
      for (const o of used) o.visible = false; used = []; t += h * (reduced ? .2 : 1); const s = state(), want = next === id && id && geos && !s.hidden ? 1 : 0; kv += ((want - k) * 68 - kv * 10) * h; k += kv * h; if (next !== id && k < .03) { id = next; k = kv = 0; } lag.lerp(s.at, 1 - Math.exp(-h * 4)); const P = (v) => v.toArray().map((x) => x / size), hand = P(s.hand); [hand[0] + .1 + .05 * sin(t * .9), hand[1] + 1.25, hand[2] - .05].forEach((v, i) => { const b = ball[i]; b.v += ((v - b.x) * 32 - b.v * 4) * h; b.x += b.v * h; });
      if (id && geos && k > .02) drawAround(id, { put, stuff, M, t, k: Math.max(0, k), c: [lag.x / size, lag.y / size + .8, lag.z / size], top: P(s.top), hand, balloon: ball.map((b) => b.x) }); },
  };
}
