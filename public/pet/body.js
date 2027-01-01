// Движок питомцев: поза → мышцы → скелет → опора на пол → рисование.
// Ходит, прыгает, машет, садится и встаёт питомец по клипам аниматора (clips.js), жесты заданы позами поверх живой стойки.
// При смене движения разница между старым и новым плавно тает, само движение не размывается. Кисти находят щёку или живот сами,
// а тело каждый кадр ложится на пол самой низкой точкой, поэтому сесть и встать можно из любой позы.
import { GLOWS, STICKERS } from '../pets.js';
import { FORMS, BONE as K, BONES, NODES, ss } from './forms.js';
import { HAPPY, HEROES, MOODS, POSES } from './poses.js';
import { length, sample } from './motion.js';
import { FACE, QUICK, UNDER_LID, draw as drawFace } from './face.js';
import { FAR, programs } from './gl.js';
import { COATS, SCENES } from './themes.js';
import { drawAround, WIDE, WIDTH } from './around.js';

const { sin, cos, tan, abs, min, max, exp, floor, sqrt, sign, PI, hypot, random } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, between = (a, b) => a + (b - a) * random();
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, crossp = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// матрицы 4×4 по столбцам
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const all = (...m) => m.reduce(mul), move = ([x, y, z]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], scale = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const rx = (a) => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, ry = (a) => { const c = cos(a), s = sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, rz = (a) => { const c = cos(a), s = sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
const at3 = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]), turn3 = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2]);
const basis = (x, y, z) => [...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1], transp = (m) => [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1], about = (p, m) => all(move(p), m, move(p.map((x) => -x)));
const inv = (m) => { const a = m.slice(0, 3), b = m.slice(4, 7), c = m.slice(8, 11), d = dot(a, crossp(b, c)), x = crossp(b, c).map((v) => v / d), y = crossp(c, a).map((v) => v / d), z = crossp(a, b).map((v) => v / d), t = m.slice(12, 15); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, t), -dot(y, t), -dot(z, t), 1]; };
const between3 = (a, b, k) => { const x = unit([0, 1, 2].map((i) => mix(a[i], b[i], k))), y0 = [0, 1, 2].map((i) => mix(a[4 + i], b[4 + i], k)), y = unit(sub(y0, x.map((v) => v * dot(x, y0)))); return basis(x, y, crossp(x, y)); };
/** Кратчайший поворот направления a в b. */
const arc = (a, b) => { const c = dot(a, b); if (c < -.9995) return mul(rz(PI), rx(0)); const v = crossp(a, b), k = 1 / (1 + c); return [v[0] * v[0] * k + c, v[1] * v[0] * k + v[2], v[2] * v[0] * k - v[1], 0, v[0] * v[1] * k - v[2], v[1] * v[1] * k + c, v[2] * v[1] * k + v[0], 0, v[0] * v[2] * k + v[1], v[1] * v[2] * k - v[0], v[2] * v[2] * k + c, 0, 0, 0, 0, 1]; };
/** Растянуть вдоль a в k раз, поперёк чуть сжать: мягкая рука не меняет объёма. */
const along = (a, k) => { const w = 1 / sqrt(max(.3, k)), e = k - w, m = []; for (let c = 0; c < 3; c++) { for (let r = 0; r < 3; r++) m.push(e * a[r] * a[c] + (r === c ? w : 0)); m.push(0); } return [...m, 0, 0, 0, 1]; };

/** Переходы: [клип, секунд, какая доля клипа]. floor у позы: sit — сидит. */
const WALK = 1, VIA = { '>sit': ['Sit_Floor_Down', .8, .62], 'sit>': ['Sit_Floor_StandUp', 1.15] };
/** Насколько позже лица трогается каждая часть тела, с. */
const LAG = { head: .07, root: .13, legs: .13, L: .17, R: .2 };

/** Поворот вокруг единичной оси. */
const spinAbout = ([x, y, z], a) => { const c = cos(a), s = sin(a), t = 1 - c; return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]; };

/** Куда ложится короткая лапка: [в сторону, вверх]. */
const PAW = { mouth: (f) => [.27, f.mouth[0] - .06], chin: (f) => [.25, f.mouth[0] - .03], cheek: (f) => [max(.42, f.cheek[0]), f.cheek[1] - .12], eye: (f) => [f.gap + .05, f.y - .02], chest: (f, y) => [.30, y - .04], belly: (f, y) => [.34, y - .16], fold: (f, y) => [.24, y - .08], heart: (f, y) => [.32, y - .08] };
/** Вещество: цвет сверху и снизу, блеск, чернила лица. */
const INK = [.045, .04, .06], stuff = (base, gloss = .6, low = base) => ({ uBase: base, uLow: low, uGloss: gloss, uInk: INK });
/** Мила и Уголёк делят одно тело. */
const BODY = { ugolek: 'mila' };

const FOV = 24 * PI / 180;

/** base — папка с моделями и items/. lost — графика остановилась: после возврата start вызывают заново. onProgress — доля загрузки питомца. */
export async function start(canvas, base, hero, lost = () => {}, onProgress = () => {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: /shot/.test(location.hash) }); if (!gl) throw Error('WebGL 2 недоступен');
  { const c = getComputedStyle(canvas).backgroundColor.match(/[\d.]+/g).map((v) => v / 255); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); } // пока модель грузится, холст не чёрный, а цвета своего фона
  const off = new AbortController(), on = { signal: off.signal }; let dead = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; off.abort(); cancelAnimationFrame(raf); lost(Error('Графика остановилась')); }, on);
  const P = programs(gl), quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const meshes = {}, props = {}, items = {}, loading = {}, art = Object.keys(STICKERS), GRID = [5, Math.ceil(art.length / 5)];
  function upload({ pos, nor, idx, bones, weights, part }) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const put = (i, d, n, int) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); int ? gl.vertexAttribIPointer(i, n, gl.UNSIGNED_BYTE, 0, 0) : gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); };
    put(0, pos, 3); put(1, nor, 3); if (bones) { put(2, bones, 4, 1); put(3, weights, 4); put(4, part, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, count: idx.length };
  }
  const unpack = async (url, tell = () => {}) => {
    const res = await fetch(url); if (!res.ok) throw Error('Не загрузился ' + url);
    const all = +res.headers.get('content-length') || 1e6, parts = [], r = res.body.getReader(); let got = 0; for (let c; !(c = await r.read()).done;) { parts.push(c.value); got += c.value.length; tell(min(1, got / all)); }
    let raw = await new Blob(parts).arrayBuffer(); const h = new Uint8Array(raw, 0, 2); if (h[0] === 31 && h[1] === 139) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new Uint32Array(raw, 0, 1)[0]; return { raw, at: 4 + n, head: JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))) };
  };
  /** Сетка из файла: места и нормали лежат в int16. */
  const meshOf = ({ raw, at }, row) => { const get = (T, k) => new T(raw, at + row[k][0], row[k][1]), real = (k, far) => Float32Array.from(get(Int16Array, k), (v) => v / 32767 * far); return { pos: real('pos', FAR), nor: real('nor', 1), idx: Uint32Array.from(get(row.idx[1] && row.pos[1] / 3 > 65535 ? Uint32Array : Uint16Array, 'idx')), ...(row.bones && { bones: get(Uint8Array, 'bones'), weights: Float32Array.from(get(Uint8Array, 'weights'), (v) => v / 255), part: Float32Array.from(get(Uint8Array, 'part')) }) }; };
  /** Скачать один раз; после сбоя можно попробовать снова. */
  const once = (key, work) => loading[key] ??= work().catch((e) => { delete loading[key]; throw e; });
  const model = (id) => { const file = BODY[id] ?? id; return once(file, async () => { const f = await unpack(`${base}${file}.bin.gz`, (k) => { if (api?.wanted === id) onProgress(k); }), m = meshOf(f, f.head.rows[0]);
    meshes[file] = { ...upload(m), skin: m, J: f.head.J, core: FORMS[id].core(), probe: f.head.probe.map((i) => ({ p: [...m.pos.subarray(i * 3, i * 3 + 3)], b: [...m.bones.subarray(i * 4, i * 4 + 4)], w: [...m.weights.subarray(i * 4, i * 4 + 4)] })), surf: {} }; }); };
  const things = () => once('props', async () => { const f = await unpack(base + 'props.bin.gz'); f.head.names.forEach((n, i) => { props[n] = upload(meshOf(f, f.head.rows[i])); }); });
  /** Вещь: { slot, cloth, top — верх, wide — ширина, axis — сколько её над самой макушкой, parts }. */
  const wearOf = (body, id) => once(body + '/' + id, async () => { const { raw, at, head } = await unpack(`${base}items/${body}/${id}.bin.gz`); return items[body + '/' + id] = { ...head, parts: head.parts.map((m) => { const vao = gl.createVertexArray(), put = (i, t, norm, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, t, norm, 20, o); }; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(raw, at + m.v, m.i - m.v), gl.STATIC_DRAW); put(0, gl.SHORT, true, 0); put(1, gl.BYTE, true, 8); put(2, gl.UNSIGNED_BYTE, true, 12); put(3, gl.UNSIGNED_BYTE, true, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(raw, at + m.i, m.ni * (m.big ? 4 : 2)), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: m.ni, type: m.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, alpha: m.alpha ?? 0 }; }) }; });
  { // наклейки: один атлас, белая кромка вокруг рисунка
    const S = 384, c = document.createElement('canvas'); c.width = S * GRID[0]; c.height = S * GRID[1]; const x = c.getContext('2d'); art.forEach((id, i) => { x.setTransform(S / 116, 0, 0, S / 116, i % GRID[0] * S + S * 8 / 116, floor(i / GRID[0]) * S + S * 8 / 116); x.lineJoin = 'round'; const o = new Path2D(STICKERS[id][0][0]); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 12; x.stroke(o); x.fill(o); for (const [d, f] of STICKERS[id]) { x.fillStyle = f; x.fill(new Path2D(d)); } });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }

  let sharp = 2, id, R, H, M = null, raf = 0, last = 0, T = 0, inset = [0, 0], insetTo = [0, 0]; const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mood = 'calm', old = 'calm', front = 9, phase = 0, phaseOld = 0, light = 0, ring = 9, touch = [0, 0, 0];
  let pose = POSES.stand, poseName = 'stand', now = { p: POSES.stand, t: 0, via: null }, was = now, since = 0, turnN = 0, hopT = -1, hopY = 0, hopV = 0, air = 0;
  const spring = (x) => ({ x, v: 0, p: x, q: 0, to: x, tv: 0, o: 0, ov: 0 }), pull = (s, to, hz, z, h) => { const w = hz * 2 * PI; s.v = (s.v + h * w * w * (to - s.x)) / (1 + 2 * h * z * w + h * h * w * w); s.x += h * s.v; };
  /** Мышца идёт точно за движением. Когда движение сменилось, старое не обрывается: разница тает за время hl, с учётом скорости. */
  const follow = (s, to, hl, h, cut, z = 1) => { const jump = to - s.to; if (cut || abs(jump) > .06) { s.o += -jump; s.ov += s.tv; s.tv = 0; } else s.tv = jump / h; s.to = to;
    const w = 1.678 / (hl * (1 + min(2, abs(s.o)) * .5)); s.ov = (s.ov - h * w * w * s.o) / (1 + 2 * h * z * w + h * h * w * w); s.o += h * s.ov; const x = to + s.o; s.v = (x - s.x) / h; s.x = x; };
  const ease = (s, to, hz, h, z) => { const w = hz * 2.2 * 2 * PI; s.q = (s.q + h * w * w * (to - s.p)) / (1 + 2 * h * w + h * h * w * w); s.p += h * s.q; pull(s, s.p, hz, z, h); };
  const three = (a = [0, 0, 0]) => a.map(spring), val = (a) => a.map((s) => s.x);
  const S = { root: three(), up: spring(0), c: three(), head: three(), cam: spring(0), L: three(), R: three(), LL: three([0, -1, 0]), LR: three([0, -1, 0]), sq: spring(1), flat: spring(1), base: spring(1), press: spring(0), pawL: spring(0), pawR: spring(0), hidL: spring(0), hidR: spring(0), upL: spring(0), upR: spring(0), kit: spring(0), tip: three(), hold: spring(0), sym: spring(0), cloth: three(), sx: spring(0), sz: spring(0), FL: spring(0), FR: spring(0), EL: three(), ER: three(), len: { L: spring(0), R: spring(0) } }, more = three(), lean = spring(0), keys = {}, push = {}, face = {}; for (const k in FACE) face[k] = spring(FACE[k]); const held = { ...FACE };
  const at = { x: 0, z: 0, yaw: 0, vx: 0, mx: 0, mz: 0, top: 2, half: 1, y: 0, vy: 0 }; const dip = spring(0), droop = spring(0), nod = spring(0), lock = { L: null, R: null }, slip = { L: [0, 0], R: [0, 0] }, tipWas = [0, 0, 0]; let plant = null, twitchIn = 3, sat = true, leanTo = .8, leanIn = 2, foot = '', footZ = 0, turnStep = 0, camX = 0, gait = 0, step = 0, walk = null, idleIn = 3, idle = null;
  let blink = 9, blinkIn = 2, twice = 0, look = null, lookFor = 0, petting = 0, reach = null, speech = null, level = 0, saccade = [0, 0], saccadeIn = 1, camYaw = 0, camTo = 0, zoom = spring(1), dent = spring(0), dentTo = 0, poke = [0, 0, 1], kit = '', cueAt = 0, posed = false;
  const outfit = { coat: 'original', scene: 'sky', head: null, neck: null, face: null, stickers: [] }; let worn = [], dressing = 0, close = 0, closeTo = 0, extra = 0, hatTop = 0, hatAxis = 0, hatWide = 0, dyed = 0, dye = [[1, 1, 1], [1, 1, 1]], dyeTo = dye, lamp = 0, orbWide = 0; const orbK = spring(0), orbX = spring(0), orbY = spring(0), balloon = three([1, 2, 0]); let orb = null, watchIn = 4;
  const stick = { on: false, chosen: -1, list: [], drag: null, fingers: new Map(), pinch: null, saved: '' };
  let scene = structuredClone(SCENES[0]), sceneTo = SCENES[0], fx = [0, 0, 1];
  let bones = Array.from({ length: BONES }, () => scale(1, 1, 1)), rotC = scale(1, 1, 1), balls = [], VP, eye = [0, 0, 1], frames = 0, fpsAt = 0, api = null;
  const sway = (n, f = .23) => (sin(T * f * 6.283 + n * 1.7) + .6 * sin(T * f * 1.73 * 6.283 + n * 4.1) + .35 * sin(T * f * 2.9 * 6.283 + n * 2.3)) / 1.95;

  /** Новая поза. Чтобы сесть, лечь или встать, сначала проигрывается переход. */
  function take(name, force) { if (name === poseName && !force) return; const from = now.p.floor ?? '', to = POSES[name].floor ?? ''; poseName = name; pose = POSES[name]; was = now; now = { p: pose, t: 0, via: reduced ? null : VIA[from + '>' + to] ?? null }; since = 0; blink = 0; blinkIn = twice ? .5 : between(2.4, 5);
    hopT = pose.hop ? (now.via ? now.via[1] : 0) + .3 : -1; }
  function setMood(m) { posed = false; if (m !== mood) { old = mood; phaseOld = phase; phase = 0; mood = m; front = 0; twice = MOODS[m].blink === 2 ? 1 : 0; } walk = idle = reach = null; turnN = 0; take(MOODS[m].poses[0], true); }

  const surf = (x, y) => (M.surf[`${x.toFixed(2)},${y.toFixed(2)}`] ??= (() => { let z = 1.1; for (let i = 0; i < 60; i++) { const d = M.core(x, y, z); if (d < .003 || z < 0) break; z -= max(d * .8, .004); } return max(0, z); })());
  /** Куда приложить кисть: точка в осях плеча. */
  function goalOf(side, spec) {
    const s = side === 'L' ? -1 : 1, a = R.arm, sh = M.J[K['arm' + side]], r = a.palm; if (Array.isArray(spec)) return [spec[0] * s * a.l, spec[1] * a.l, spec[2] * a.l];
    const f = R.face, d = spec.d ?? [0, 0, 0], on = (bone, x, y, out) => at3(bones[bone], [s * (x + d[0]), y + d[1], surf(abs(x + d[0]), y + d[1]) + r * out + d[2]]);
    if (spec.to === 'hide') return [-s * .35, -.2, .1];
    if (PAW[spec.to]) { const [x, y] = PAW[spec.to](f, R.chestLight[1]); return sub(at3(inv(bones[K.chest]), on(K.chest, x, y, .3)), sh); } // лапки короткие: ложатся на живот, но не сходятся
    if (spec.to === 'knee' || spec.to === 'elbow') return goalOf(side, [a.hang[0] + .1, a.hang[1], .25]); // так далеко не достают
    const w = spec.to === 'top' ? at3(bones[K.head], [s * (M.side ??= sideOf()), R.height - .22 + d[1], .12]) : /* hip */ at3(bones[K.pelvis], [s * (a.s[0] + .12), mix(R.pelvis, R.chest, .3), .1]);
    return sub(at3(inv(bones[K.chest]), w), sh);
  }
  const p0 = () => now.p;
  const sideOf = () => { let x = 1.4; const y = R.height - .22; while (x > 0 && M.core(x, y, .1) > .01) x -= .01; return x + R.arm.palm * .7; };
  const surfX = (y) => { let x = 1.4; while (x > 0 && M.core(x, y, 0) > .01) x -= .01; return x; };
  const heartAt = () => { const y = mix(R.pelvis, R.chest, .8); return [0, y, surf(0, y) + .17]; };

  /** Что источник движения хочет в свою секунду: клип аниматора, переход или поза поверх живой стойки. */
  function goals({ p, t, via }) {
    const hang = R.arm.hang, trans = via && t < via[1], name = trans ? via[0] : p.clip, D = MOODS[mood]; if (via && !trans) t -= via[1];
    const I = sample('Idle_B', T * .8), long = (v, l) => { const k = l / (hypot(...v) || 1); return v.map((x) => x * k); }, live = (v, m, base) => long(base.map((b, i) => b + (v[i] - m[i]) * .4), hypot(...base)), still = reduced ? 0 : 1;
    if (!trans && p.gap && t % (length(p.clip) + p.gap) > length(p.clip)) return goals({ p: POSES.stand, t });
    if (name) { const soft = trans ? .8 : p.soft ?? 1, q = sample(name, trans ? t * length(name) * (via[2] ?? 1) / via[1] : p.gap ? t % (length(p.clip) + p.gap) : t * (p.rate ?? 1), trans || p.once), arm = (v) => { const w = clamp(-v[1] / .8), k = p.arm ?? 1; return [mix(hang[0], v[0], k) + (hang[0] - .47) * w * .8 * k, mix(hang[1], v[1], k), mix(hang[2], v[2], k)]; };
      const g = { key: name, clip: true, turn: q.turn + (trans ? 0 : p.turn ?? 0), roll: q.roll * soft, pitch: q.pitch * (trans ? .25 : soft) + (trans ? 0 : p.pitch ?? 0), up: trans ? 0 : q.up * R.leg.l * (p.high ?? 1.4), sx: q.sx * R.leg.l, sz: q.sz * R.leg.l, c: q.c.map((v) => v * soft), head: q.head.map((v) => v * soft), cam: trans ? 0 : p.cam ?? 0, L: arm(q.L), R: arm(q.R), EL: q.EL, ER: q.ER, LL: q.LL, LR: q.LR, FL: q.FL, FR: q.FR };
      return g; }
    const m = reduced ? {} : p.move?.(t) ?? {}, g = { key: p, turn: (p.turn ?? 0) + (m.turn ?? 0), pitch: p.pitch ?? 0, roll: (p.roll ?? 0) + (m.roll ?? 0), up: (p.up ?? 0) + (m.up ?? 0), sx: 0, sz: 0, c: [...(p.c ?? [0, 0, 0])], head: [...(p.head ?? [0, 0, 0])], cam: p.cam ?? 0, L: p.L, R: p.R, LL: [...(p.LL ?? [0, -1, 0])], LR: [...(p.LR ?? [0, -1, 0])], FL: null, FR: null, EL: null, ER: null };
    for (const k of ['c', 'head', 'LL', 'LR']) if (m[k]) g[k] = add(g[k], m[k]);
    if (!p.flat) for (const k of ['LL', 'LR']) if (g[k][1] > -.45) g[k] = [R.sit[0], R.sit[1] + max(0, g[k][1]) * .8, R.sit[2]];
    // стойка живая: дышит и переносит вес с ноги на ногу, стопы при этом на месте
    for (const i of [0, 1, 2]) g.c[i] += (I.c[i] - I.meanC[i]) * .5 * still, g.head[i] += (I.head[i] - I.meanH[i]) * .3 * still;
    for (const s of 'LR') { const base = g[s] ?? hang, n = 'mean' + s; g[s] = Array.isArray(base) ? live(I[s], I[n], m[s] ? add(base, m[s]) : base) : m[s] ? { ...base, d: add(base.d ?? [0, 0, 0], m[s]) } : base; }
    if (!p.floor && !p.up && abs(g.pitch) < .5 && abs(g.roll) < 1 && D.beat !== 'sleep') { const w = lean.x * R.leg.l; g.sx += .11 * w; g.roll += -.035 * lean.x; g.c[2] += .05 * lean.x; g.head[2] += -.03 * lean.x; g.LL[0] += .11 * lean.x; g.LR[0] -= .11 * lean.x; }
    return g;
  }

  function tick(h) {
    T += h; since += h; now.t += h; if (was !== now) was.t += h; front += h * 2.8; ring += h * .75; const D = MOODS[mood]; phase += h * D.flow[3] * 3.9; phaseOld += h * MOODS[old].flow[3] * 3.9; 
    // позы настроения сменяют друг друга; когда говорит, между ними опускает лапки, чтобы не закрывать рот
    if (speech) { const list = speech.poses ??= [D.poses[0], 'stand', 'point', 'stand', D.poses.at(-1), 'stand'], n = max(0, floor(speech.time() / 2.4)) % list.length; if (n !== cueAt) { cueAt = n; take(list[n]); } }
    else if (!walk && !idle && !posed && !stick.on && D.poses.length > 1 && since > 5.2 + (now.via?.[1] ?? 0)) { turnN = (turnN + 1) % D.poses.length; take(D.poses[turnN]); }
    const calm = mood === 'calm' && !speech && !posed && !stick.on; { const v = now.via, down = v && p0().floor === 'sit' && now.t > v[1] * .8; if (down && !sat) { S.sq.v -= 1.5; S.tip[1].v -= 2; } sat = !v || down; } // сел: тело мягко просело, антенка вздрогнула
    let f = { ...FACE, ...(pose === POSES.stand || !pose.face ? D.face : {}), ...pose.face, ...(pose !== POSES.stand && D.poses.includes(poseName) ? D.face : {}) };
    const p = pose;
    f.ck = max(f.ck, R.sprout ? .68 : .8);
    if (calm && !walk && !petting && !reach && !reduced && (idleIn -= h) < 0) { // спокойные мелочи, по одной
      if (idle) { idle = null; take('stand'); idleIn = between(1.6, 3.4); }
      else { const list = ['walk', 'walk', 'sitcute', 'cup', 'flower', outfit.head ? 'look' : 'phones', 'draw', 'look'], q = list[random() * 8 | 0]; if (q === 'walk') { walkTo(between(-1, 1)); idleIn = between(2, 3); } else if (q === 'look') { look = [between(-.9, .9), between(-.3, .8)]; lookFor = 1.6; idleIn = between(2, 3); } else { idle = q; take(q); idleIn = between(3.2, 5); } } }
    // ---- цели: сначала меняется лицо, потом голова, корпус и руки, каждый со своей задержкой
    if ((leanIn -= h) < 0) { leanTo = random() < .3 ? 0 : (leanTo > 0 ? -1 : 1) * between(.6, 1); leanIn = between(3.2, 6.5); } pull(lean, reduced ? 0 : leanTo, .55, 1, h);
    const A = goals(now), B = since < .22 ? goals(was) : A, from = (k) => (since < LAG[k] ? B : A), g = {}, key = {}, extra = [0, 0, 0];
    for (const [k, list] of [['root', ['turn', 'roll', 'pitch', 'up', 'sx', 'sz', 'c']], ['head', ['head', 'cam']], ['legs', ['LL', 'LR', 'FL', 'FR']], ['L', ['L', 'EL']], ['R', ['R', 'ER']]]) { const q = from(k); key[k] = q.key; for (const n of list) g[n] = Array.isArray(q[n]) ? [...q[n]] : q[n]; }
    // ---- речь: фраза, пауза, моргнул, новое движение
    let lit = { air: .05, heart: .9 * (exp(-((T * 1.15) % 1) * 9) + .7 * exp(-abs(((T * 1.15) % 1) - .28) * 14)), voice: level, laugh: .4 + .3 * sin(T * 15), shiver: .1, sleep: .25 + .25 * sin(T * 1.25) }[D.beat];
    if (speech) {
      const s = speech, q = s.time(); level = s.level();
      if (q > s.duration + .15) api.hush();
      else if (q > 0) { const { jaw = 0, seal = 0, round = 0, spread = 0 } = s.cues(q) ?? {}, say = clamp(max(jaw, level * .55) * 1.1 * (1 - seal)); f.up = say * mix(.1, .55, round); f.dn = say * 1.05; f.mw = clamp(f.mw, .6, .95) * (mix(1, .62, round) + .16 * spread); f.sq = mix(2.5, 2, round); f.mb = clamp(f.mb, -.5, .7); f.wv *= .5; f.tg = 0; extra[1] -= .06 * level; }
      f.mo = 1; lit = .15 + level * .9;
    } else if (mood === 'listen') { lit = .15 + level; extra[2] += .1 * sway(3, .2); extra[1] += .05 * level; } else level *= exp(-h * 8);
    light += (lit - light) * (1 - exp(-h * (lit > light ? 24 : 8)));
    // ---- ходьба: сначала посмотрел, потом повернулся и пошёл. Скорость берётся от стопы на полу, поэтому ноги не скользят
    let going = 0; plant = null; const vWas = at.vx;
    if (walk) { const w = walk, far = w.to - at.x; w.t += h; const side = w.side ??= sign(far) || 1; if (w.stage === 'look') { f.gx = side * .9; if (w.t > .25) extra[0] += side * .45; if (w.t > .75) { w.stage = 'go'; w.t = 0; } }
      else if (w.stage === 'go') { g.turn = side * WALK; key.root = 'turn'; g.cam = .45; extra[0] += side * .1; if (w.t > .3) going = side; if (far * side < .04 || w.t > 12) { w.stage = 'end'; w.t = 0; } } else { if (w.t < .3) { g.turn = side * WALK; key.root = 'turn'; g.cam = .45; } if (w.t > .9) { walk = null; idleIn = max(idleIn, 1.4); } } }
    if (going) { step += h * H.pace; key.root = 'walk'; const q = sample('Walking_A', step), up = q.LR[1] - q.LL[1], hang = R.arm.hang; key.legs = key.L = key.R = 'walk';
      for (const k of ['LL', 'LR']) g[k] = [.05 + q[k][0], -.95 + (q[k][1] + .9) * H.lift, q[k][2] * H.stride]; g[up > 0 ? 'LL' : 'LR'][1] -= .28 * abs(up); // на прямой ноге тело выше g.FL = q.FL * H.stride; g.FR = q.FR * H.stride;
      for (const [s, k] of [['L', 'EL'], ['R', 'ER']]) { const m = q['mean' + s]; g[s] = [hang[0] + .06, hang[1], hang[2] + (q[s][2] - m[2]) * H.swing].map((v, _, a) => v / hypot(...a) * hypot(...hang)); g[k] = null; }
      g.roll += H.rock * up * 1.7; g.sx = -.16 * up * R.leg.l; g.c[2] -= H.rock * up * 1.1; g.c[1] += .1 * q.LL[2]; g.head[2] -= H.rock * .5 * up; g.head[1] += .05 * abs(up) - .02; g.pitch += .05; plant = { L: up > -.03, R: up < .03 };
      const low = q.LL[1] < q.LR[1] ? 'LL' : 'LR', z = q[low][2] * H.stride * R.leg.l; if (foot === low) { const v = clamp((footZ - z) / h, 0, 4); at.vx += (v * going - at.vx) * (1 - exp(-h * 9)); } foot = low; footZ = z; } else { at.vx *= exp(-h * 9); foot = ''; step = .27; }
    nod.v += (at.vx - vWas) * 1.5; pull(nod, 0, 1.6, .5, h); g.pitch += clamp(nod.x, -.16, .16); at.x += h * at.vx * sin(WALK); // разгоняется — наклон вперёд, встал — качнулся назад
    // поворачивается на месте маленькими шажками
    const spin = abs(S.root[1].v); gait += (clamp(spin * .6 - .2, 0, .55) * (going || p.floor || A.clip ? 0 : 1) - gait) * (1 - exp(-h * 9)); turnStep += h * 11; if (gait > .02) for (const [k, u] of [['LL', 0], ['LR', PI]]) g[k][1] += .5 * gait * max(0, sin(turnStep + u));
    let arms = { L: g.L, R: g.R };
    // ---- прыжок: присел, оттолкнулся, приземлился
    let sq = 1 + .008 * sin(T * 1.9), crouch = 0; if (hopT >= 0 && !reduced) { hopT -= h; if (hopT < 0 && hopY <= 0) { hopV = sqrt(2 * 9 * .42 * p.hop[0]); hopT = p.hop[1] < 50 ? p.hop[1] : -1; dip.v -= 5; } else if (hopT < .26) crouch = .34; }
    if (hopV || hopY > 0) { hopY += h * hopV; hopV -= h * 9; if (hopY <= 0) { dip.v += -hopV * 1.5; S.sq.v += hopV * .2; hopY = hopV = 0; } }
    pull(dip, crouch, 3.2, .62, h); if (abs(dip.x) > .003 && !p.floor) { for (const k of ['LL', 'LR']) g[k][1] *= 1 - clamp(dip.x, -.1, .5); g.pitch += dip.x * .22; extra[1] -= dip.x * .15; for (const s of 'LR') if (Array.isArray(g[s])) { g[s][1] -= dip.x * .5; g[s][0] += abs(dip.x) * .2; } }
    // ---- палец
    if (look && (lookFor -= h) > 0) { f.gx = look[0]; f.gy = look[1]; extra[0] += look[0] * .35; extra[1] -= look[1] * .16; }
    if ((petting = max(0, petting - h)) > 0) { Object.assign(f, FACE, { mo: 1, eb: 1, eo: 0, mb: 1.1, mw: .9, ck: 1.3 }); extra[2] += (look?.[0] ?? 0) * .3; light = max(light, .5); }
    if (reach) { reach.t += h; if (reach.t < 1.3) { arms[reach.side] = [.35, .5, .85]; g['E' + reach.side] = null; key[reach.side] = 'reach'; Object.assign(f, FACE, HAPPY); if (reach.t > .42 && !reach.hit) { reach.hit = true; ring = 0; touch = M.J[K['fore' + reach.side]]; light = 1.2; S.sq.v += 1.4; } } else reach = null; }
    // ---- моргает и живёт
    blink += h; if ((blinkIn -= h) < 0) { blink = 0; blinkIn = twice > 0 ? .45 : between(2.6, 5.5); twice = max(0, twice - 1); } if ((saccadeIn -= h) < 0) { saccade = random() < .5 ? [0, 0] : [between(-.13, .13), between(-.1, .08)]; saccadeIn = between(.5, 1.9); } f.gx += saccade[0]; f.gy += saccade[1];
    if (!speech) { f.mb += .1 * sway(7, .13); f.sl += .08 * sway(8, .11); f.mw *= 1 + .04 * sway(9, .17); } if (since < .12) f.mw *= .78; // перед новой улыбкой рот чуть поджимается
    if (lidOf() > .85 || face.eo.x < .15 || since > .45) for (const k of UNDER_LID) held[k] = f[k]; for (const k of UNDER_LID) f[k] = held[k];
    if (D.beat === 'shiver') g.c[2] += .012 * sin(T * 47); if (D.beat === 'laugh') g.c[0] += .025 * sin(T * 27);
    // ---- мышцы: у лёгких существ всё происходит быстрее, у больших медленнее
    const q = 1.55 / H.hz, cut = {}; for (const k in key) { cut[k] = keys[k] !== key[k]; keys[k] = key[k]; }
    [g.pitch, g.turn, g.roll].forEach((v, i) => follow(S.root[i], v, .13 * q, h, cut.root)); follow(S.up, g.up, .13 * q, h, cut.root); follow(S.sx, g.sx, .12 * q, h, cut.root); follow(S.sz, g.sz, .12 * q, h, cut.root); follow(S.cam, g.cam, .14 * q, h, cut.head);
    g.c.forEach((v, i) => follow(S.c[i], v, .16 * q, h, cut.root)); extra.forEach((v, i) => pull(more[i], v, 1.5, .9, h)); g.head.forEach((v, i) => follow(S.head[i], v, .13 * q, h, cut.head));
    for (const s of 'LR') { const to = goalOf(s, arms[s]), n = s === 'L' ? -1 : 1, k = 'L' + s, hl = (going ? .1 : A.clip ? .11 : .15) * q; to.forEach((v, i) => follow(S[s][i], v, hl, h, cut[s], A.clip || going ? 1 : .82)); follow(S.len[s], hypot(...to), hl, h, cut[s]); { const w = arms[s].to; follow(S['paw' + s], w && (PAW[w] || w === 'hide') ? 1 : 0, hl, h, cut[s]); follow(S['hid' + s], w === 'hide' ? 1 : 0, hl, h, cut[s]); follow(S['up' + s], /mouth|chin|cheek|eye/.test(w) ? 1 : 0, hl, h, cut[s]); }
      const e = g['E' + s] ?? [.75, -.62, mix(-.25, .7, clamp(to[2] / R.arm.l * 2))]; e.forEach((v, i) => follow(S['E' + s][i], i ? v : v * n, .1 * q, h, cut[s]));
      g[k].forEach((v, i) => follow(S[k][i], v, (going ? .07 : .11) * q, h, cut.legs)); follow(S['F' + s], g['F' + s] ?? 0, .09 * q, h, cut.legs); }
    pull(S.cloth[0], clamp(-S.root[1].v * .05 - at.vx * .1 + .015 * sin(T * 1.3), -.3, .3), 1.7, .28, h); pull(S.cloth[1], clamp(-hopV * .06 + abs(S.root[1].v) * .02, -.05, .35), 1.7, .28, h); pull(S.cloth[2], clamp(-abs(S.root[0].v) * .05, -.25, 0) - .01, 1.7, .28, h); // плащ и концы шарфа
    pull(droop, speech ? D.droop * .5 || 0 : D.droop ?? 0, 1.1, .55, h); if ((twitchIn -= h) < 0) { twitchIn = between(3.5, 8); if (!reduced) { S.tip[0].v += between(1.5, 2.6) * (random() < .5 ? -1 : 1); } } pull(S.sq, sq, 2.6, .5, h); S.sq.x = clamp(S.sq.x, .9, 1.08); ease(S.hold, p.hold ? 1 : 0, 1.8, h, .55); ease(S.flat, p.flat ?? (p.floor ? .94 : 1), 1.1, h, .8); if (p.set) kit = p.set; ease(S.base, p.base ?? (p.floor ? 1.05 : 1), 1.1, h, .8); ease(S.press, p.press ?? (p.floor ? .07 : 0), 1.1, h, 1); ease(S.kit, p.set && since > .25 ? 1 : 0, p.set && p.set !== kit ? 9 : 2, h, .6); ease(S.sym, p.sym && since > .5 ? 1 : 0, 2.2, h, .5); pull(dent, dentTo, 3, .5, h);
    { // то, что летает вокруг, отстаёт от питомца и прячется, когда он ложится
      const want = outfit.neck, lying = p.flat < .8 || p.long || D.beat === 'sleep'; if (want !== orb && orbK.x < .03) { orb = want; orbK.x = orbK.v = 0; } pull(orbK, want && want === orb && !lying ? 1 : 0, want === orb ? 1.3 : 3, .6, h); pull(orbX, at.x - at.mx, .8, .8, h); pull(orbY, hopY * .4, 1.2, .7, h);
      const hand = at3(bones[NODES.R[4]], M.J[NODES.R[4]]); [hand[0] + .1 + .05 * sin(T * .9), hand[1] + 1.25 + .04 * sin(T * 1.4), hand[2] - .05].forEach((v, i) => pull(balloon[i], v, .9, .35, h));
      if (orb && calm && lookFor <= 0 && (watchIn -= h) < 0) { watchIn = between(5, 9); look = [between(-.8, .8), between(.1, .7)]; lookFor = 1.4; } }
    for (const s of stick.list) pull(s.pop, 1, 3.2, .38, h);
    for (const k in face) pull(face[k], f[k], ...QUICK[k], h);
    camX += ((calm ? at.x - clamp(at.x, -reachX(), reachX()) : at.x) - camX) * (1 - exp(-h * 1.6)); camYaw += (camTo - camYaw) * (1 - exp(-h * 5)); inset = inset.map((v, i) => v + (insetTo[i] - v) * (1 - exp(-h * 6)));
  }

  /** Две кости до точки W. Мягкая: если не хватает длины, тянется, если лишняя, сжимается. */
  function limb(up, from, W, rest, len, pole, base, clear) {
    let D = sub(W, from), d = hypot(...D), u = d < 1e-4 ? rest : D.map((v) => v / d); const k = clamp(d > len ? d / len : d < .88 * len ? d / (.88 * len) : 1, .66, 5), seg = len / 2 * k, dd = min(d, seg * 1.999), hgt = sqrt(max(0, seg * seg - dd * dd / 4)), q = unit(sub(pole, u.map((v) => v * dot(pole, u))));
    let E = add(add(from, u, dd / 2), q, hgt); if (clear) E = clear(E); const tip = add(from, u, dd), b = transp(base);
    for (const [i, A, B] of [[up, from, E], [up + 1, E, tip]]) bones[i] = all(move(A), base, arc(rest, unit(turn3(b, sub(B, A)))), along(rest, clamp(hypot(...sub(B, A)) / (len / 2), .5, 2.2)), move(M.J[i].map((v) => -v)));
    return tip;
  }
  /** Рука лежит на теле: цельной дугой от плеча по боку к щеке или животу. Плечо чуть утоплено, локоть провисает. */
  const shell = (a, y) => { let lo = 0, hi = 1.5; const sa = sin(a), ca = cos(a); for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; M.core(sa * m, y, ca * m) < 0 ? lo = m : hi = m; } return lo; };
  function around(n, from, tip, up) {
    const ib = inv(bones[1]), a = at3(ib, from), b = at3(ib, tip), end = Math.atan2(b[0] * n, max(.05, b[2])), start = max(1.22, end + .45), r = R.arm.palm, out = [];
    for (let i = 0; i < 5; i++) { const t = i / 4, e = mix(start, end, t), y = mix(a[1] - .04, b[1], t * t * (3 - 2 * t) * .6 + t * .4) - mix(.05, .21, up) * sin(PI * t), d = shell(e, y) + r * [-.75, .1, .5, .62, .62][i]; out.push(at3(bones[1], [n * sin(e) * d, y, cos(e) * d])); }
    return out;
  }
  /** Рука-дуга: локоть находится как у двух костей, а форма проходит через него плавной кривой. */
  function arm(s, from, W, pole, clear) {
    const n = s === 'L' ? -1 : 1, rest = unit([n * .8305, -.557, 0]), len = R.arm.l; let D = sub(W, from), d = hypot(...D); const u = d < 1e-4 ? rest : D.map((v) => v / d), k = clamp(d > len ? d / len : d < .8 * len ? d / (.8 * len) : 1, .66, R.arm.reach ?? 1.5), seg = len / 2 * k, dd = min(d, seg * 1.98), hgt = sqrt(max(0, seg * seg - dd * dd / 4)), q = unit(sub(pole, u.map((v) => v * dot(pole, u))));
    const E = clear(add(add(from, u, dd / 2), q, hgt)), tip = add(from, u, dd), C = [0, 1, 2].map((i) => 2 * E[i] - (from[i] + tip[i]) / 2), b = transp(rotC), size = hypot(...sub(E, from)) + hypot(...sub(tip, E)), up = clamp((tip[1] - from[1]) / len * 1.4 + .1), stretch = along(rest, clamp(size / len, .6, 1.6));
    let turn = null, last = rest; // поворот передаётся от узла к узлу: рука не перекручивается, куда бы ни вела
    const hid = clamp(S['hid' + s].x), paw = clamp(S['paw' + s].x), Q = []; // плечо прячется в тело, спереди видна только короткая лапка
    if (paw > .01) Q.push(...around(n, from, tip, clamp(S['up' + s].x)));
    const slim = [.8, .92, .98, 1, 1].map((v, i) => mix(v, i ? .2 : .5, hid)), inside = add(from, turn3(rotC, [-n * .35, 0, 0]));
    NODES[s].forEach((bone, i) => { const t = i / 4, m = 1 - t; let P = [0, 1, 2].map((a) => m * m * from[a] + 2 * m * t * C[a] + t * t * tip[a]), T = unit([0, 1, 2].map((a) => m * (C[a] - from[a]) + t * (tip[a] - C[a]))); if (paw > .01) { P = P.map((x, a) => mix(x, mix(Q[i][a], inside[a], hid), paw)); T = unit(T.map((x, a) => mix(x, unit(sub(Q[min(4, i + 1)], Q[min(3, i)]))[a], paw))); } const dir = unit(turn3(b, T)); // поднятая рука разворачивает ладонь к зрителю, большим пальцем к голове
      turn = turn ? all(arc(last, dir), turn) : arc(rest, dir); last = dir;
      bones[bone] = all(move(P), rotC, ...(paw > .01 ? [scale(...Array(3).fill(mix(1, slim[i], paw)))] : []), i || paw < .01 ? spinAbout(dir, n * up * t * 1.5 * (1 - paw)) : scale(1, 1, 1), i || paw < .01 ? turn : between3(turn, scale(1, 1, 1), paw), stretch, move(M.J[bone].map((v) => -v))); });
  }
  /** Пока на стопу опираются, она стоит на месте; оторвалась — плавно возвращается к своему шагу. */
  function planted(s, p, dt) { const o = slip[s]; if (plant?.[s]) { lock[s] ??= [p[0] + o[0], p[2] + o[1]]; o[0] = clamp(lock[s][0] - p[0], -.34, .34); o[1] = clamp(lock[s][1] - p[2], -.34, .34); lock[s] = [p[0] + o[0], p[2] + o[1]]; } else { lock[s] = null; const k = exp(-dt * 9); o[0] *= k; o[1] *= k; } return [p[0] + o[0], p[1], p[2] + o[1]]; }
  function skeleton(dt) {
    const J = M.J, [pitch, turn, roll] = val(S.root), head = ry(at.yaw + turn), sq = S.sq.x * S.flat.x, w = 1 / sqrt(sq), rot = all(head, rz(roll), rx(pitch));
    const pelvis = (y) => all(move(add([at.x - at.mx, y, at.z - at.mz], turn3(head, [S.sx.x, 0, S.sz.x]))), rot, scale(w * S.base.x, sq, w * S.base.x), move(J[0].map((v) => -v)));
    const place = (y) => {
      bones[0] = pelvis(y); const cr = all(rz(S.c[2].x), ry(S.c[1].x), rx(S.c[0].x)); bones[1] = mul(bones[0], about(J[1], cr)); rotC = mul(rot, cr);
      const solo = H.solo, own = all(rz((S.head[2].x + more[2].x) * mix(.6, 1, solo)), ry((S.head[0].x + more[0].x) * mix(.5, 1, solo)), rx((S.head[1].x + more[1].x) * mix(.6, 1, solo))), cam = clamp(S.cam.x) * mix(.7, 1, solo), hr = cam > .01 ? between3(own, mul(transp(rotC), own), cam) : own;
      bones[2] = mul(bones[1], about(J[2], hr)); const far = cam * clamp(sin(pitch)) * solo; if (far > .01) bones[2] = mul(move([0, far * .1, far * .3]), bones[2]); // лёжа голова выходит вперёд, плечи остаются за ней
      
      for (const s of 'LR') { const n = s === 'L' ? -1 : 1, up = K['arm' + s], sh = at3(bones[1], J[up]); const raw = val(S[s]), far0 = hypot(...raw), need = .8 * S.len[s].x, short = clamp(1 - far0 / (need || 1)), side = need * .8 * short * short * (3 - 2 * short), v0 = add(raw, [n * .75, 0, .66], side), ib = [0, inv(bones[1]), inv(bones[2])];
        const clear = (r) => (hand) => { for (const b of [1, 2]) { // рука огибает тело, а не проходит насквозь
          const q = at3(ib[b], hand), mine = (q[1] > (R.split[0] + R.split[1]) / 2) === (b === 2); if (!mine) continue; const d = M.core(...q); if (d < r) { const e2 = .01, N = unit([M.core(q[0] + e2, q[1], q[2]) - d, M.core(q[0], q[1] + e2, q[2]) - d, M.core(q[0], q[1], q[2] + e2) - d]); hand = at3(bones[b], add(q, N, r - d)); } } return hand; }, soften = (slot, f) => (p) => { const o = sub(f(p), p), q = push[slot] ??= o; for (let i = 0; i < 3; i++) q[i] += (o[i] - q[i]) * (dt > 0 ? 1 - exp(-dt * 13) : 1); return add(p, q); }, far = clamp(hypot(v0[0] - R.arm.hang[0] * R.arm.l * n, v0[1] - R.arm.hang[1] * R.arm.l) / R.arm.l * 2.5), hand = soften(s, clear(R.arm.palm * mix(-.15, .6, far)))(at3(bones[1], add(J[up], v0))), ahead = clamp(v0[2] / R.arm.l * 2);
arm(s, sh, hand, turn3(rotC, val(S['E' + s])), soften(s + 'e', clear(R.arm.palm * mix(-.45, .75, max(ahead, far)))));
        const lg = K['leg' + s], hip = at3(bones[0], J[lg]), v = val(S['L' + s]), foot = planted(s, add(hip, turn3(head, [n * v[0], v[1], v[2]]), R.leg.l), dt), end = limb(lg, hip, foot, [0, -1, 0], R.leg.l, turn3(head, [n * .25, .15, 1]), rot);
        const flat = clamp((-v[1] / (hypot(...v) || 1) - .55) / .35) * (cos(roll) > 0 ? 1 : 0), shin = all(rot, arc([0, -1, 0], unit(turn3(transp(rot), sub(end, at3(bones[lg + 1], J[lg + 1])))))); bones[lg + 2] = all(move(end), flat > .01 ? between3(shin, mul(head, rx(clamp(S['F' + s].x, -.5, 1.1))), flat) : shin, scale(...Array(3).fill(mix(id === 'snezhok' ? 1 : .78, 1, flat))), move(J[lg + 2].map((x) => -x))); }
    };
    place(0); let lo = 9, hi = -9, x0 = 9, x1 = -9, z0 = 9, z1 = -9;
    for (const { p, b, w: v } of M.probe) { let x = 0, y = 0, z = 0; for (let i = 0; i < 4; i++) { if (!v[i]) continue; const m = bones[b[i]], k = v[i]; x += k * (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]); y += k * (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]); z += k * (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]); } lo = min(lo, y); hi = max(hi, y); x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); }
    const y = -lo - S.press.x + hopY + max(0, S.up.x), a = 1 - exp(-dt * 5), low = clamp((abs(pitch) + abs(roll)) * 1.2 - .3); at.mx += (((x0 + x1) / 2 - at.x + at.mx) * low - at.mx) * a; at.mz += (((z0 + z1) / 2 - at.z + at.mz) * low - at.mz) * a;
    if (dt > 0) { const vy = (y - at.y) / dt; if (at.vy < -.6 && vy > at.vy * .3 && !hopY) S.sq.v += clamp(at.vy, -2.5, 0) * .25; at.vy = vy; } at.y = y; at.top += (hi - lo + hopY * .5 + max(0, S.up.x) - at.top) * (1 - exp(-dt * 2.4)); at.half += (max(x1 - at.x, at.x - x0) - at.half) * (1 - exp(-dt * 2.4));
    for (const b of bones) b[13] += y;
    if (R.sprout || R.curl) { // росток на макушке: стебель догоняет голову и качается
      const root = sproutAt(), want = add(root, unit(turn3(bones[2], [0, 1, 0]))); { const lie = clamp((1 - S.flat.x) * 3.2 - .3); want[0] += lie * 1.1; want[1] -= lie * .35; } if (want[1] < root[1] + .1) { want[1] = root[1] + .35; want[0] += .8; } if (hypot(...sub(val(S.tip), want)) > 2) S.tip.forEach((q, i) => { q.x = want[i]; q.v = 0; });
      want[0] += droop.x * .95 * (at.x > .1 ? -1 : 1); want[1] -= abs(droop.x) * .42; if (dt > 0) { const v = want.map((x, j) => clamp((x - tipWas[j]) / dt, -4, 4)); want.forEach((x, j) => { tipWas[j] = x; }); for (const j of [0, 2]) want[j] -= v[j] * .16; } for (let n = Math.ceil(dt * 120), i = 0; i < n; i++) S.tip.forEach((q, j) => pull(q, want[j], 1.6, .2, dt / n)); }
    const part = (i) => (i < 5 ? 0 : i < 7 ? 1 : i < 9 ? 2 : i < 12 ? 3 : 4); balls = R.balls.map(([b, X, Y, Z, r]) => [...at3(bones[b], [X, Y, Z]), r, 0]);
    for (const [i, L] of [[K.armL, 'L'], [K.armR, 'R']]) { const h2 = NODES[L][4]; balls.push([...at3(bones[i + 1], J[i + 1]), R.arm.r[2] * 1.15, part(i)], [...at3(bones[h2], J[h2]), R.arm.palm * 1.2, part(i)]); }
    for (const i of [K.legL, K.legR]) balls.push([...at3(bones[i + 1], add(J[i + 1], sub(J[i + 1], J[i]), .3)), R.leg.r[1] * 1.15, part(i)]);
  }

  /** Росток выходит из макушки, а в шляпе — из её верха и короче. */
  const sproutAt = () => at3(bones[2], [0, max(R.height, hatAxis) - .01, 0]), sproutLong = () => mix(R.sprout, .16, clamp((hatAxis - R.height) * 4 + (hatAxis > 1 ? .3 : 0)));
  const reachX = () => max(0, canvas.clientWidth / 2 / pxPerUnit() - R.wide * .45) * .9;
  const tallOf = () => R.height + extra, pxPerUnit = () => { const h = canvas.clientHeight || 1, w = canvas.clientWidth || 1, free = max(120, h - inset[0] - inset[1]); return min(free * .84 / tallOf(), w * .92 / max(R.wide, hatWide, orbWide) * (1 + .1 * close)) * zoom.x; };
  function walkTo(x) { const wide = reachX(); walk = { to: clamp(x + camX, camX - wide, camX + wide), stage: 'look', t: 0 }; if (idle) { idle = null; take('stand'); } }
  function camera(w, h) {
    const ch = canvas.clientHeight || 1, d = ch / 2 / tan(FOV / 2) / pxPerUnit(), a = camYaw, tilt = .09, cy = R.height * .5; eye = [camX + sin(a) * d * cos(tilt), cy + d * sin(tilt), cos(a) * d * cos(tilt)];
    const f = 1 / tan(FOV / 2), n = d * .2, r = d * 3, proj = [f * h / w, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0], view = mul(rx(tilt), ry(-a)), e = turn3(view, eye); view[12] = -e[0]; view[13] = -e[1]; view[14] = -e[2];
    const p = mul(proj, view), want = -1 + 2 * (inset[1] + (ch - inset[0] - inset[1]) * .09) / ch; proj[9] = -(want - p[13] / p[15]); return mul(proj, view);
  }
  /** Моргание: быстро закрыл, чуть подержал, мягко открыл. */
  const lidOf = () => { const e = (x) => x * x * (3 - 2 * x); return blink < .1 ? e(blink / .1) : blink < .16 ? 1 : blink < .4 ? 1 - e((blink - .16) / .24) : 0; };
  const colors = (m) => (m === 'calm' || m === 'wave' ? H : MOODS[m]).pal.flatMap(rgb);
  /** Плавно: наряд, расцветка, фон, крупный план. */
  function blend(dt) {
    const q = 1 - exp(-dt * 7), to = (a, b) => a.map((v, i) => mix(v, b[i], q)), hat = worn.find((w) => w.slot === 'head'), aim = hat?.axis ?? 0; close = mix(close, closeTo, 1 - exp(-dt * 4)); hatTop = mix(hatTop, hat?.top ?? 0, q); hatAxis = mix(hatAxis, aim, q); hatWide = mix(hatWide, hat?.wide ?? 0, q); orbWide = mix(orbWide, outfit.neck ? WIDE[outfit.neck] ?? WIDTH : 0, q);
    if (M) extra = max(0, hatTop - R.height, R.sprout ? max(R.height, hatAxis) + sproutLong() + .32 - R.height : R.curl ? .3 : 0) + (orb === 'bowtie' ? .22 * clamp(orbK.x) : 0); dye = dye.map((c, i) => to(c, dyeTo[i])); dyed = mix(dyed, outfit.coat === 'original' ? 0 : 1, q);
    for (const k of ['key', 'skyB', 'floor']) scene[k] = to(scene[k], sceneTo[k]); scene.wall = scene.wall.map((c, i) => to(c, sceneTo.wall[i])); if (fx[1] !== sceneTo.fx) fx = [fx[2] > .5 ? fx[1] : fx[0], sceneTo.fx, 0]; fx[2] = mix(fx[2], 1, q);
  }
  /** Свет фона на питомце: оттенок прямого и рассеянного, темно ли вокруг. */
  function lightOf() { const pure = (c, k) => { const m = max(...c); return c.map((v) => mix(1, v / m, k)); }, power = min(1, scene.key[1] / 5) ** .35, day = ss(.02, .3, scene.wall[1][2]); return { uDay: day, uLit: pure(scene.key, .22).map((v) => v * power), uAmb: pure(scene.skyB, .4).map((v) => v * power) }; }
  /** Своя расцветка поверх природной. На тёмной глаза и рот светлые, как у Уголька. */
  function skinOf() { const { base, low, gloss } = R.skin, a = base.map((v, i) => mix(v, dye[0][i], dyed)), b = low.map((v, i) => mix(v, dye[1][i], dyed)), dark = ss(.36, .26, .3 * mix(a[0], b[0], .3) + .59 * mix(a[1], b[1], .3) + .11 * mix(a[2], b[2], .3)); return { look: { ...stuff(a, gloss, b), uInk: INK.map((v, i) => mix(v, [.93, .84, .82][i], dark)) }, dark }; }
  function draw() {
    const dpr = min(devicePixelRatio || 1, sharp), w = max(1, canvas.clientWidth * dpr | 0), h = max(1, canvas.clientHeight * dpr | 0); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!M) return; VP = camera(w, h); const k = clamp(front / 2.2), F = R.face, B = balls.slice(0, 12), n = B.length, D = MOODS[mood], O = MOODS[old], common = { uPal: colors(mood), uOld: colors(old), uT: T, ...lightOf() }, skin = skinOf();
    const L = drawFace({ ...F, shine: 1, eye: [F.eye[0] * sqrt(S.flat.x), F.eye[1] / S.flat.x] }, Object.fromEntries(Object.entries(face).map(([k, v]) => [k, v.x])), lidOf());
    const body = { ...common, uVP: VP, uB: bones.flat(), uPress: S.press.x > .01 && hopY <= 0 ? 1 : 0, uAir: .006 * sin(T * 1.9), uPoke: poke, uDent: dent.x, uFlip: 1, uEye: eye, uGlow: R.chestLight, uTouch: touch, uFlow: D.flow, uFlowOld: O.flow, uPhase: phase, uPhaseOld: phaseOld, uFront: front, uRing: ring, uLight: light, uLamp: lamp, uH: R.height, uProp: 0, uFace: 1, uBall: B.flatMap((b) => b.slice(0, 4)), uBallPart: B.map((b) => b[4]), uBalls: n, ...sticky(), uArtGrid: GRID, uSpark: 0, uGlass: 0,
      uEyes: L.eyes, uLips: L.lips, uLids: L.lids, uLook: L.look, uShine: L.shine, uOpen: L.opened, uMouth: face.mo.x, uTear: face.tr.x, uBlush: F.blush, uRouge: F.rouge, ...skin.look, uBox: L.box, uTongue: L.tongue, uLick: L.lick, uPen: L.pen, uCheek: [...F.cheek, face.ck.x], uTint: D.tint, uTintOld: O.tint };
    gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(quad); gl.useProgram(P.sky.p); P.sky.set({ ...common, uK: k, uAspect: w / h, uFloor: (inset[1] + 20) / canvas.clientHeight, uLight: light, uWall: scene.wall.flat(), uGround: scene.floor, uKey: scene.key, uSky: scene.skyB, uFx: fx, uPan: camYaw }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const list = [[M, body]], glass = [], item = (name, m, pal, clear) => { const v = props[name]; if (v) (clear ? glass : list).push([v, { ...body, uFace: 0, uProp: 1, uPress: 0, uB: Array.from({ length: BONES }, () => m).flat(), uDent: 0, uH: .6, uGlow: [0, 0, 0], uBalls: 0, uTint: .12, uLight: 0, uSticks: 0, uGlass: clear ? 1 : 0, ...pal }]); };
    const PINK = [.96, .70, .70], BALL = [.55, .78, 1], CREAM = [1, .97, .93], SETS = { // предметы: где держит и из чего собраны
      cup: (k) => { const m = all(bones[1], move(add(heartAt(), [0, -.16, .04])), scale(k, k * .9, k)); item('cup', m, stuff(PINK)); item('lid', mul(m, move([0, .22, 0])), stuff(CREAM)); item('straw', all(m, move([.03, .26, .02])), stuff([.93, .55, .58])); item('petals', all(m, move([0, 0, .19]), rx(-.04), scale(.6, .6, .4)), stuff(CREAM)); },
      flower: (k) => { const h = at3(bones[NODES.L[4]], M.J[NODES.L[4]]), m = all(move([h[0], h[1] + .06, h[2] + R.arm.palm * .9]), rz(.12), scale(k * .85, k * .85, k * .85)); item('twig', m, stuff([.62, .78, .55], .4)); item('petals', mul(m, move([0, .1, 0])), stuff(PINK)); item('dot', mul(m, move([0, .1, .03])), stuff([1, .87, .55])); },
      phones: (k) => { const y = F.y + .02, side = surfX(y), m = mul(bones[2], move([0, y, -.06])), up = (R.height - y + .1) / 1.04; item('band', mul(m, scale(side + .1, up * k, 1.4)), stuff(PINK)); for (const s of [-1, 1]) item('pad', all(m, move([s * (side + .07), 0, .06]), ry(-s * .25), scale(k * 1.2, k * 1.25, k * 1.25)), stuff(s ? [.98, .78, .77] : PINK)); },
      draw: (k) => { const m = all(bones[1], move(add(heartAt(), [.1, -.06, .1])), rx(-.3), scale(k, k, k)); item('book', m, stuff([1, 1, 1], .2)); item('rings', m, stuff([.35, .32, .36], .5)); item('petals', all(m, move([0, -.01, .035]), scale(.7, .7, .16)), stuff([.96, .66, .68], .3));
        const h = at3(bones[NODES.L[4]], M.J[NODES.L[4]]), q = all(move([h[0], h[1] + .06, h[2] + R.arm.palm]), rz(.5), rx(.35), scale(k * 1.2, k * 1.2, k * 1.2)); item('pencil', q, stuff([1, .82, .48])); item('lead', q, stuff([.3, .26, .28], .3)); const j = move([at.x - at.mx - R.wide * .46, .1, .75]); item('jar', all(j, scale(k, k, k)), stuff(CREAM)); item('lid', all(j, move([0, 0, 0]), scale(k * .63, k * 1.6, k * .63)), stuff([.35, .32, .36], .4)); } };
    if (S.hold.x > .02) { const q = heartAt(), s = S.hold.x * 1.3 * (1 + .05 * light); item('ball', all(bones[1], move(q), scale(s, s, s)), stuff(R.skin.ball ?? BALL, .75)); }
    if (S.sym.x > .02) for (const [side, up, size] of [[-1.12, .62, .8], [1.1, .78, .9]]) { const y = at3(bones[2], [0, F.y, 0])[1] + up + .04 * sin(T * 2.2 + side), k = S.sym.x * size; item('note', all(move([at.x - at.mx + side * R.wide * .5, y, .15]), ry(.5 * sin(T * 1.7 + side)), rz(-.16), scale(k, k, k)), stuff([.27, .24, .32], .7)); } // ноты в наушниках
    if (R.sprout) { const root = sproutAt(), dir = unit(sub(val(S.tip), root)), lean = arc([0, 1, 0], dir), l = sproutLong(), b = mix(.8, 1, clamp((l - .16) / (R.sprout - .16)));
      item('stem', all(move(root), lean, scale(1, l, 1)), stuff(R.skin.stem, .3)); item('ball', all(move(add(root, dir, l + .15 * b)), scale(.85 * b, .85 * b, .85 * b)), stuff(R.skin.ball, .75)); }
    { const k = R.curl ? (1 - clamp(hatAxis * 8 + (outfit.head ? 1 : 0))) * (1 - (kit === 'phones' ? S.kit.x : 0)) : 0; if (k > .02) item('curl', all(bones[2], move([0, R.height - .05, 0]), rz(clamp(-(S.tip[0].x - at.x) * .55, -.5, .5) - droop.x * .5), rx(clamp((S.tip[2].x) * .4, -.4, .4)), scale(k, k * (1 + .5 * (S.sq.x - 1)), k)), stuff([.80, .90, 1], .5)); }
    if (S.kit.x > .02) SETS[kit](S.kit.x);
    if (orb && orbK.x > .02) { const up = R.sprout ? at3(all(move(sproutAt()), arc([0, 1, 0], unit(sub(val(S.tip), sproutAt())))), [0, sproutLong() + .33, 0]) : at3(bones[2], [0, max(hatTop, R.height + .28) + .03, 0]);
      drawAround(orb, { put: item, stuff, M: { all, move, scale, rx, ry, rz, arc, unit }, t: reduced ? T * .2 : T, k: orbK.x, c: [orbX.x, orbY.x + R.height * .4, at.z], top: up, hand: at3(bones[NODES.R[4]], M.J[NODES.R[4]]), balloon: val(balloon) }); }
    const clothes = (flip, glass) => { gl.useProgram(P.item.p); P.item.set({ ...common, uVP: VP, uB: bones.slice(0, 3).flat(), uFlip: flip, uEye: eye, uLamp: lamp }); for (const w of worn) for (const m of w.parts) if (!!m.alpha === glass) { P.item.set({ uCloth: [...val(S.cloth), w.cloth ? 1 : 0], uAlpha: m.alpha }); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.type, 0); } };
    const paint = (flip, things = list) => { gl.useProgram(P.body.p); for (const [m, u] of things) { gl.bindVertexArray(m.vao); if (m !== M) { gl.vertexAttribI4ui(2, 0, 0, 0, 0); gl.vertexAttrib4f(3, 1, 0, 0, 0); gl.vertexAttrib1f(4, 9); } P.body.set({ ...u, uFlip: flip }); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); } if (things === glass) return; if (flip > 0) gl.disable(gl.CULL_FACE); clothes(flip, false); gl.enable(gl.CULL_FACE); };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.frontFace(gl.CW); if (fx[1] === 0) paint(-1); gl.frontFace(gl.CCW); // отражает только гладкий пол
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(quad); gl.useProgram(P.floor.p); P.floor.set({ ...common, uVP: VP, uBall: body.uBall, uBalls: n, uK: k, uLight: light }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); paint(1);
    if (glass.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); paint(1, glass); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (worn.some((w) => w.parts.some((m) => m.alpha))) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); clothes(1, true); gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  const fitZoom = (dt) => { const h = canvas.clientHeight || 1, w = canvas.clientWidth || 1, free = max(120, h - inset[0] - inset[1]), base = min(free * .84 / tallOf(), w * .92 / max(R.wide, hatWide, orbWide)), tall = mix(tallOf(), at.top + extra + .1, .75), wide = max(at.half * 2 + .1, pose.set === 'draw' ? 2.7 : pose.long ? R.wide * 1.2 : 0); ease(zoom, clamp(min(free * .86 / tall, w * .94 / max(wide, hatWide, orbWide * orbK.x)) / base, .55, 1.4), .6, dt, 1); };
  const advance = (dt) => { blend(dt); if (!M) return; while (dt > .034) { step1(1 / 30); dt -= 1 / 30; } step1(dt); }, step1 = (dt) => { if (dt <= 0) return; for (let n = Math.ceil(dt * 90), i = 0; i < n; i++) tick(dt / n); fitZoom(dt); skeleton(dt); };
  function frame(now) { if (dead) return; raf = requestAnimationFrame(frame); if (!canvas.clientWidth) { last = now; return; } const dt = min(.08, (now - last) / 1000 || 0); last = now; advance(dt); draw(); frames++; if (now - fpsAt > 1000) { api.fps = frames * 1000 / (now - fpsAt); frames = 0; fpsAt = now; if (api.fps < 45 && T > 3) sharp = max(1, sharp - .25); } }

  // ---- палец: погладить, ткнуть, дать пять, позвать
  const screen = (p) => { const q = [0, 1, 3].map((r) => VP[r] * p[0] + VP[4 + r] * p[1] + VP[8 + r] * p[2] + VP[12 + r]); return [(q[0] / q[2] * .5 + .5) * canvas.clientWidth, (.5 - q[1] / q[2] * .5) * canvas.clientHeight]; };
  function under(x, y) {
    const px = pxPerUnit(), nb = R.balls.length; for (const [i, s] of [[1, 'L'], [3, 'R']]) { const b = balls[nb + i], p = screen(b); if (hypot(p[0] - x, p[1] - y) < max(24, b[3] * px * 1.1)) return { hand: s }; }
    const h = screen(at3(bones[2], [0, R.face.y, 0])); for (const b of balls) { const p = screen(b); if (hypot(p[0] - x, p[1] - y) < b[3] * px * 1.35) { const yy = clamp(R.face.y + (h[1] - y) / px, .1, R.height), xx = clamp((x - h[0]) / px, -.9, .9); return { body: [xx, yy, surf(abs(xx), yy)], dx: clamp((x - h[0]) / 90, -1, 1), dy: clamp((h[1] - y) / 90, -1, 1) }; } }
    return y > screen([0, 0, 0])[1] - 60 ? { floor: (x - canvas.clientWidth / 2) / px } : {};
  }
  // ---- наклейки: место хранится на теле в покое, поэтому наклейка едет вместе с кожей
  const MAX = 10, wrap = (a) => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, near3 = (x) => x.map((v) => Math.round(v * 1000) / 1000);
  /** Оси на коже: «вправо» без поворота. На самой макушке вправо — это вправо для зрителя. */
  const rightOf = (n) => { const r = crossp([0, 1, 0], n); return hypot(...r) < .08 ? [1, 0, 0] : unit(r); };
  const turned = (n, r) => { const x = rightOf(n), y = crossp(n, x); return x.map((v, i) => v * cos(r) + y[i] * sin(r)); };
  function nearest(p) { const { pos } = M.skin; let b = 0, d = 1e9; for (let i = 0; i < pos.length; i += 3) { const q = (pos[i] - p[0]) ** 2 + (pos[i + 1] - p[1]) ** 2 + (pos[i + 2] - p[2]) ** 2; if (q < d) { d = q; b = i; } } return b / 3; }
  /** Свободное место спереди: живот, бока, лоб. Если питомец повёрнут, то на той стороне, что видна. */
  function room() { const y = R.face.mouth[0], list = [[0, y - .4], [-.55, y - .36], [.55, y - .36], [-.4, R.height - .36], [.4, R.height - .36], [0, R.height - .24], [-.95, y - .1], [.95, y - .1], [-.9, R.height - .5], [.9, R.height - .5]].map(([a, h]) => { const q = a + camTo, d = shell(q, h); return [sin(q) * d, h, cos(q) * d]; }); return list.find((p) => stick.list.every((s) => hypot(...sub(s.p, p)) > .3)) ?? list[random() * list.length | 0]; }
  function place(o) { if (!art.includes(o.id)) return null; const raw = o.p ?? room(), v = nearest(raw), { pos, nor } = M.skin, q = [...pos.subarray(v * 3, v * 3 + 3)], n = unit([...nor.subarray(v * 3, v * 3 + 3)]), off = sub(raw, q); return { id: o.id, p: hypot(...off) < .1 ? add(raw, n, -dot(off, n)) : q, n, v, s: o.s ?? .42, r: o.r ?? between(-.18, .18), pop: spring(1) }; }
  const saved = () => stick.list.map(({ id, p, s, r }) => ({ id, p: near3(p), s: near3([s])[0], r: near3([r])[0] }));
  function restick() { if (!M) return; const key = JSON.stringify(outfit.stickers); if (key === stick.saved) return; stick.saved = key; stick.list = []; for (const o of outfit.stickers) { const s = place(o); if (s) stick.list.push(s); } if (stick.chosen >= stick.list.length) stick.chosen = -1; }
  const tell = () => { outfit.stickers = saved(); stick.saved = JSON.stringify(outfit.stickers); api.onStick(outfit.stickers, stick.chosen >= 0); };
  const sticky = () => { const L = stick.list; return { uSticks: L.length, uStickOn: stick.on ? stick.chosen : -1, uStickP: L.flatMap((s) => [...s.p, 1 / max(.01, s.s * s.pop.x)]), uStickN: L.flatMap((s) => [...s.n, art.indexOf(s.id)]), uStickX: L.flatMap((s) => [...turned(s.n, s.r), GLOWS.has(s.id) ? 1 : 0]) }; };
  /** Точка кожи v сейчас в мире. */
  const skinned = (v) => { const { pos, bones: b, weights: w } = M.skin, p = pos.subarray(v * 3, v * 3 + 3), o = [0, 0, 0]; for (let i = 0; i < 4; i++) { const k = w[v * 4 + i]; if (!k) continue; const q = at3(bones[b[v * 4 + i]], p); o[0] += k * q[0]; o[1] += k * q[1]; o[2] += k * q[2]; } return o; };
  /** Какое место кожи под пальцем: настоящая поверхность в эту секунду, вместе с руками и спиной. */
  function pick(x, y) {
    const { pos, nor, idx, bones: b, weights: w } = M.skin, n = pos.length / 3, s = M.flat2 ??= new Float32Array(n * 3), m = bones.map((q) => mul(VP, q)), W = canvas.clientWidth / 2, H2 = canvas.clientHeight / 2; let best = null, depth = 1e9;
    for (let v = 0; v < n; v++) { const a = pos[v * 3], c = pos[v * 3 + 1], d = pos[v * 3 + 2]; let X = 0, Y = 0, Q = 0; for (let i = v * 4; i < v * 4 + 4; i++) { const k = w[i]; if (!k) continue; const q = m[b[i]]; X += k * (q[0] * a + q[4] * c + q[8] * d + q[12]); Y += k * (q[1] * a + q[5] * c + q[9] * d + q[13]); Q += k * (q[3] * a + q[7] * c + q[11] * d + q[15]); } s[v * 3] = (X / Q + 1) * W; s[v * 3 + 1] = (1 - Y / Q) * H2; s[v * 3 + 2] = Q; }
    for (let i = 0; i < idx.length; i += 3) { const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3, ax = s[A] - x, bx = s[B] - x, cx = s[C] - x; if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0)) continue; const ay = s[A + 1] - y, by = s[B + 1] - y, cy = s[C + 1] - y, u = bx * cy - cx * by, v = cx * ay - ax * cy, t = ax * by - bx * ay, sum = u + v + t; if (!sum || u * sum < 0 || v * sum < 0 || t * sum < 0) continue; const z = (u * s[A + 2] + v * s[B + 2] + t * s[C + 2]) / sum; if (z < depth) { depth = z; best = [A, B, C, u / sum, v / sum, t / sum]; } }
    if (!best) return null; const [A, B, C, u, v, t] = best, at = (d) => [0, 1, 2].map((i) => d[A + i] * u + d[B + i] * v + d[C + i] * t); return { p: at(pos), n: unit(at(nor)), v: [A, B, C][u > v ? (u > t ? 0 : 2) : v > t ? 1 : 2] / 3 };
  }
  /** Какая наклейка лежит в этом месте, верхняя. */
  const onto = (q) => stick.list.findLastIndex((s) => hypot(...sub(s.p, q.p)) < s.s * .52 && dot(s.n, q.n) > .1);
  /** Щекотно: кожа прогибается, питомец улыбается. */
  const feel = (s) => { poke = touch = s.p; ring = 0; dent.v += 1.2; petting = .7; S.sq.v += .5; S.tip[1].v += 1; };
  function slide(s, q) { // поворот держим относительно кожи: через макушку и на спину наклейка едет без рывка
    const x = turned(s.n, s.r), a = unit(sub(x, q.n.map((v) => v * dot(x, q.n)))), r = rightOf(q.n); s.p = q.p; s.n = q.n; s.v = q.v; s.r = Math.atan2(dot(a, crossp(q.n, r)), dot(a, r)); }
  const gaze = (x, y) => { const h = screen(at3(bones[2], [0, R.face.y, 0])); look = [clamp((x - h[0]) / 170, -.7, .7), clamp((h[1] - y) / 170, -.8, .8)]; lookFor = .7; };
  function grab(e, x, y) {
    canvas.setPointerCapture(e.pointerId); stick.fingers.set(e.pointerId, [x, y]); const s0 = stick.list[stick.chosen];
    if (stick.fingers.size === 2 && s0) { const [a, b] = [...stick.fingers.values()]; stick.pinch = { l: hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), s: s0.s, r: s0.r }; stick.drag = null; return; }
    if (stick.fingers.size > 1) return; const q = pick(x, y); if (!q) { stick.drag = { x, cam: camTo }; return; }
    const i = onto(q); if (i >= 0) { const s = stick.list[i], p = screen(skinned(s.v)); stick.chosen = i; stick.drag = { s, dx: p[0] - x, dy: p[1] - y }; s.pop.v += 3; } else if (s0) { slide(s0, q); stick.drag = { s: s0, dx: 0, dy: 0 }; s0.pop.v += 3; } gaze(x, y); api.onStick(outfit.stickers, stick.chosen >= 0);
  }
  function drag(e, x, y) {
    stick.fingers.set(e.pointerId, [x, y]); const s = stick.list[stick.chosen], g = stick.drag;
    if (stick.pinch && s && stick.fingers.size > 1) { const [a, b] = [...stick.fingers.values()], k = stick.pinch; s.s = clamp(k.s * hypot(a[0] - b[0], a[1] - b[1]) / max(20, k.l), .2, .8); s.r = wrap(k.r - Math.atan2(b[1] - a[1], b[0] - a[0]) + k.a); return; }
    if (g?.s) { const q = pick(x + g.dx, y + g.dy); if (q) slide(g.s, q); gaze(x, y); } else if (g) camTo = g.cam - (x - g.x) * .011;
  }
  function drop(e) { if (!stick.fingers.delete(e.pointerId)) return; const s = stick.pinch ? stick.list[stick.chosen] : stick.drag?.s; if (stick.pinch) { if (stick.fingers.size) return; stick.pinch = null; } stick.drag = null; if (s) { feel(s); tell(); } }
  let down = null; const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => { if (!M) return; const [x, y] = spot(e); if (stick.on) return grab(e, x, y); { const q = stick.list.length && pick(x, y), s = q && stick.list[onto(q)]; if (s) s.pop.v += 7; } down = { x, y, x0: x, far: 0, hit: under(x, y), cam: camTo }; canvas.setPointerCapture(e.pointerId); if (down.hit.body) { touch = poke = down.hit.body; dentTo = .11; ring = 0; look = [down.hit.dx, down.hit.dy]; lookFor = 1.6; S.sq.v -= .5; } }, on);
  canvas.addEventListener('pointermove', (e) => { if (!M) return; const [x, y] = spot(e); if (stick.on && stick.fingers.has(e.pointerId)) return drag(e, x, y); if (!down) { if (e.pointerType === 'mouse') { const h = screen(at3(bones[2], [0, R.face.y, 0])); look = [clamp((x - h[0]) / 260, -1, 1), clamp((h[1] - y) / 260, -1, 1)]; lookFor = 1.2; } return; }
    down.far += hypot(x - down.x, y - down.y); down.x = x; down.y = y; if (down.hit.body && down.far > 14) { if (!petting) api.onPet(); petting = .7; const u = under(x, y); if (u.body) { look = [u.dx, u.dy]; lookFor = .8; if (ring > .5) { ring = 0; touch = u.body; } poke = u.body; dentTo = .06; } } else if (!down.hit.body && down.far > 10) camTo = clamp(down.cam - (x - down.x0) * .008, -1.2, 1.2); }, on);
  const lift = () => { dentTo = 0; if (!down) return; const { hit, far } = down; down = null; camTo = 0; if (far > 14) return; if (hit.hand) reach = { side: hit.hand, t: 0 }; else if (hit.floor !== undefined && !speech && mood === 'calm') walkTo(hit.floor); else if (hit.body) { S.sq.v += 1.2; blinkIn = 0; } };
  canvas.addEventListener('pointerup', (e) => (stick.on ? drop(e) : lift()), on); canvas.addEventListener('pointercancel', (e) => { if (stick.on) return drop(e); down = null; camTo = 0; dentTo = 0; }, on);

  async function dress() {
    if (!M) return; const mine = ++dressing, body = BODY[id] ?? id, get = (n) => wearOf(body, n), got = await Promise.all([...[outfit.head, outfit.face].filter(Boolean).map(get)]); if (mine === dressing) worn = got;
  }
  function become(next) {
    id = next; R = FORMS[id]; H = HEROES[id]; M = meshes[BODY[id] ?? id]; worn = []; stick.saved = ''; restick(); Object.assign(at, { x: 0, z: 0, vx: 0, mx: 0, mz: 0, top: R.height, half: R.wide / 2 }); walk = idle = reach = null; S.kit.x = S.kit.p = 0;
    for (const s of 'LR') S.len[s] = spring(R.arm.l), S[s].forEach((q, i) => { q.x = q.to = R.arm.hang[i] * R.arm.l * (i ? 1 : s === 'L' ? -1 : 1); q.v = q.o = q.ov = q.tv = 0; }); skeleton(0);
  }
  api = {
    fps: 0, onPet() {}, onItemError() {}, wanted: hero, setMood, walkTo, advance, draw, get mood() { return mood; }, get pose() { return poseName; }, get bones() { return bones; }, joints: () => M.J, get ground() { return at.y; },
    /** Скачать модель заранее. */ prefetch: model,
    /** Для лаборатории: повернуть камеру и показать одну позу. */ yaw(v) { camYaw = camTo = v; }, show(name) { walk = idle = null; posed = true; take(name, true); },
    async setHero(next) { api.wanted = next; await model(next); if (api.wanted !== next) return; if (next !== id) become(next); things().catch(api.onItemError); await dress().catch(api.onItemError); }, // без шляпы питомец всё равно выходит
    /** Наряд: { head, neck, face } — id из каталога, neck здесь летает вокруг; stickers — [{ id, p, s, r }], без p место выберем сами. */ wear(o) { Object.assign(outfit, o); restick(); return dress(); },
    onStick() {}, get stickers() { return saved(); },
    /** Режим наклеек: питомец стоит смирно, палец двигает наклейку, рядом с питомцем — поворачивает его. */
    setSticking(on) { if (stick.on === on) return; stick.on = on; stick.chosen = -1; stick.drag = stick.pinch = down = null; stick.fingers.clear(); if (on) { walk = idle = reach = null; take('stand'); } else { camYaw = ((camYaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; camTo = 0; idleIn = 2; } },
    /** Что делают кнопки под питомцем. */
    stick: {
      add(name) { if (!M || stick.list.length >= MAX) return; const s = place({ id: name }); if (!s) return; stick.list.push(s); stick.chosen = stick.list.length - 1; s.pop.x = s.pop.p = .2; feel(s); tell(); },
      size(k) { const s = stick.list[stick.chosen]; if (s) { s.s = clamp(s.s * k, .2, .8); s.pop.v += k > 1 ? 2 : -2; tell(); } }, spin(a) { const s = stick.list[stick.chosen]; if (s) { s.r = wrap(s.r + a); s.pop.v += 1.5; tell(); } },
      remove() { if (stick.chosen < 0) return; stick.list.splice(stick.chosen, 1); stick.chosen = -1; S.sq.v += .8; tell(); }, around() { camTo = (Math.round(camTo / (PI / 2)) + 1) * PI / 2; },
    },
    /** 'original' — свои цвета, id из COATS или '#rrggbb'. */
    setCoat(name) { const own = /^#[0-9a-f]{6}$/i.test(name), c = COATS.find((x) => x.id === name); if (!own && !c && name !== 'original') throw RangeError('Нет цвета ' + name); outfit.coat = name; if (name === 'original') return; const a = rgb(own ? name : c.c[0]); dyeTo = [a, own ? a.map((v) => v * .72) : rgb(c.c[1])]; if (dyed < .01) dye = dyeTo; },
    setScene(name) { const c = SCENES.find((x) => x.id === name); if (!c) throw RangeError('Нет фона ' + name); outfit.scene = name; sceneTo = c; },
    /** Без переходов: первый кадр сразу такой, как надо. */ settle() { blend(9); fx[2] = 1; inset = [...insetTo]; },
    setInsets(a, b) { insetTo = [a, b]; }, setClose(on) { closeTo = +on; }, /** Свет лампочки сверху, 0…1. */ setGlow(k) { lamp = k; },
    /** Макушка в пикселях холста: u — рост питомца, hat — насколько выше шляпа или росток. */
    crown() { if (!M || !VP) return null; const [x, y] = screen(at3(bones[2], [0, R.height, 0])), u = pxPerUnit() * R.height; return { x, y, u, hat: extra / R.height * u }; },
    /** Речь: { cues, duration, level(), time() } из play() и настроение. */
    say(s) { if (s.mood) setMood(s.mood); speech = { ...s, poses: null }; cueAt = 0; walk = null; }, hush() { if (!speech) return; speech = null; level = 0; turnN = 0; if (!idle) take(MOODS[mood].poses[0]); },
    run() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); }, stop() { cancelAnimationFrame(raf); },
  };
  await api.setHero(hero); return api;
}
