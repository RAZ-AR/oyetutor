// Монстры в реальном времени: кости, ноги на полу, мимика, глаза, шерсть. Файлы собирает art/monsters/build.py.
// Z вверх, лицо в −Y, рост 1. Играет Actor из acting.js, здесь его поза превращается в движение.
import { Actor, GRAVITY } from './acting.js';
import { POSES } from '../face-acting.js';
import { STICKERS } from '../pets.js';
import { SHADERS } from './monsters-gl.js';
import { COATS, SCENES } from './themes.js';
import { createStickers, sheet as sheetOn } from './stickers.js';
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lookAt = (e, t) => { const z = nrm(sub(e, t)), x = nrm(cross([0, 0, 1], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const RX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; }, RY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; }, RZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
const m3 = (...ms) => ms.reduce((a, b) => { const o = new Array(9).fill(0); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) o[c * 3 + r] += a[k * 3 + r] * b[c * 3 + k]; return o; });
const v3 = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]], at4 = (m, v) => [0, 1, 2].map((i) => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i]);
const tr = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
/** Кратчайший поворот a → b. */
const between = (a, b) => { const v = cross(a, b), c = dot(a, b), k = 1 / (1 + Math.max(c, -.999)); return [v[0] * v[0] * k + c, v[0] * v[1] * k + v[2], v[0] * v[2] * k - v[1], v[1] * v[0] * k - v[2], v[1] * v[1] * k + c, v[1] * v[2] * k + v[0], v[2] * v[0] * k + v[1], v[2] * v[1] * k - v[0], v[2] * v[2] * k + c]; };
/** Матрица кости: поворот R (3×3) вокруг сустава j и сдвиг t. */
const about = (R, j, t = [0, 0, 0]) => { const q = v3(R, j); return new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, j[0] - q[0] + t[0], j[1] - q[1] + t[1], j[2] - q[2] + t[2], 1]); };
const spring = (hz, z, n = 1) => ({ w: hz * 2 * Math.PI, z, x: new Float32Array(n), v: new Float32Array(n), t: new Float32Array(n) });
const step = (s, h) => { for (let i = 0; i < s.x.length; i++) { s.v[i] = (s.v[i] + h * s.w * s.w * (s.t[i] - s.x[i])) / (1 + 2 * h * s.z * s.w + h * h * s.w * s.w); s.x[i] += h * s.v[i]; } };
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });

// просадка челюсти: сколько рта открывается сразу, а дальше едет подбородок · skin: ячейки, глубина, шероховатость, блеск
const BODY = {
  D: { mid: .22, hole: .085, jawR: .30, belly: [0, -.20, .30, .030], jelly: 1.5, skin: [95, .0016, .42, .55], gape: 1, kind: .75, narrow: .52, stride: .05, swing: 1.5, puff: .014 },
  E: { mid: .24, hole: .062, jawR: .20, belly: [0, -.17, .27, .022], jelly: 1.0, skin: [58, .0021, .30, 1], gape: .74, stride: .035, swing: .8, puff: 0 },
  F: { mid: .20, hole: .036, jawR: .15, belly: [0, -.12, .36, .02], jelly: .8, skin: [120, .0010, .36, .8], gape: 1, stride: .03, swing: .7, puff: .012 },
};
// Руки: сценки говорят «на животе, у щёк, чешет голову, вверх, в стороны, открыты, на поясе, обнять» в общих углах,
// а у каждого тела свои углы, при которых ладонь правда туда попадает (подобраны перебором под длину рук и толщину живота).
const SAY = [[.18, .85, .87, -.5], [.35, 1.4, 1.58, 0], [.85, 1.55, 1.6, .2], [2.1, .3, .3, 0], [1.55, .45, .8, 0], [.9, .4, .8, .2], [.65, -.05, .95, .5], [1.5, .95, .3, 0]];
const REACH = {
  D: { arm: [[0.31, 0.29, 0.73, -1.16], [0.23, -0.11, 1.67, -0.58], [-0.02, 0.93, 2.15, -0.54], [1.73, -0.23, 1.47, 0.59], [0.49, 0.42, 1.66, 0.24], [0.59, -0.06, 1.13, -0.14], [0.67, -0.6, 1.17, -0.9], [0.06, 1.19, 0, -0.22]] },
  E: { arm: [[0.01, -0.42, 0.78, -0.91], [-0.2, -0.3, 2.3, -0.95], [-0.2, 0.88, 0.75, -0.66], [1.96, 1.15, 0.2, 1.2], [1.49, 1.25, 0, 1.15], [0.8, 1.6, 0, 0.92], [0.72, -0.6, 0.19, -1.2], [1.14, 2.05, 0, 1.19]], brm: [[-0.2, 0.09, 0.05, -0.94], [-0.2, 0.51, 0, -1.12], [1.12, -0.6, 0.8, -1.2], [1.39, 1.08, 0.46, 1.15], [1.05, 1.24, 0.19, 1.11], [0.53, 1.58, 0, 0.94], [0.97, -0.6, 0.75, -1.2], [0.51, 2.13, 0, 1.2]] },
  F: { arm: [[0.08, -0.6, 0.36, -1.2], [1.27, -0.35, 1.81, -0.89], [2.31, 0.94, 0.71, 1.2], [2.14, 0.77, 0, 1.2], [1.56, 0.98, 0, 1.2], [0.67, 1.2, 0, 0.71], [1.02, -0.6, 0.54, -1.2], [0.37, 2.17, 0, 1.2]] },
};
const HANG = { D: [.12, .05, .28, -.85] }; // руки вдоль тела
const reach = (list, p, hang = [.1, .05, .2, 0]) => { let W = 0; const o = [0, 0, 0, 0], q = [p.out, p.fwd, p.bend, p.twist]; for (let n = 0; n <= SAY.length; n++) { const a = n ? SAY[n - 1] : [.1, .05, .2, 0], b = n ? list[n - 1] : hang, w = 1 / (.0006 + ((a[0] - q[0]) ** 2 + (a[1] - q[1]) ** 2 + .3 * (a[2] - q[2]) ** 2 + .05 * (a[3] - q[3]) ** 2) ** 1.7); W += w; for (let i = 0; i < 4; i++) o[i] += w * b[i]; } return o.map((v) => v / W); };
const arm0 = () => ({ out: 0, fwd: 0, bend: 0, twist: 0 });
const REST = { browL: 0, browR: 0, browTilt: 0, lidUL: .3, lidUR: .3, lidLow: 0, lidTilt: 0, cheek: 0, gazeX: 0, gazeY: 0, pupil: 1, mouth: POSES.rest, headYaw: 0, headPitch: 0, headRoll: 0, ear: 0, lean: 0, leanSide: 0, twist: 0, squash: 0, hopV: null, armL: arm0(), armR: arm0(), puff: 0, blush: 0 };

/** base — папка с D/E/F.bin.gz и items/. lost — графика остановилась. */
export async function start(canvas, base, first = 'D', lost = () => {}, onProgress = () => {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw Error('WebGL 2 недоступен');
  { const c = getComputedStyle(canvas).backgroundColor.match(/[\d.]+/g).map((v) => v / 255); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); } // пока модель грузится, холст не чёрный, а цвета своего фона
  const prog = ([vs, fs]) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler2D;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return { p, u }; };
  const buffer = (data, type = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
  const attr = (l, n, t, norm, st, o, div = 0, int = false) => { gl.enableVertexAttribArray(l); int ? gl.vertexAttribIPointer(l, n, t, st, o) : gl.vertexAttribPointer(l, n, t, norm, st, o); gl.vertexAttribDivisor(l, div); };
  const vaoOf = (f) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const { SHORT, BYTE, UNSIGNED_BYTE: UB } = gl;
  const P = Object.fromEntries(Object.entries(SHADERS).map(([k, s]) => [k, prog(s)]));
  /** Сетка u × v для губ, полости рта, зуба, языка и века. */
  const sheet = (nu, nv) => { const v = [], t = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { v.push(i / nu, j / nv); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; t.push(a, b, a + 1, a + 1, b, b + 1); } } return { vao: vaoOf(() => { buffer(new Float32Array(v)); attr(0, 2, gl.FLOAT, false, 8, 0); buffer(new Uint16Array(t), gl.ELEMENT_ARRAY_BUFFER); }), n: t.length }; };
  const LIPS = sheet(96, 12), BAG = sheet(64, 8), TOOTH = sheet(20, 14), TONGUE = sheet(28, 20), LID = sheet(48, 30), empty = gl.createVertexArray();
  const BALL = (() => { const v = [], t = [], N = 48, M = 32; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = Math.PI * j / M, b = 2 * Math.PI * i / N; v.push(Math.sin(a) * Math.cos(b), -Math.cos(a), Math.sin(a) * Math.sin(b)); if (i < N && j < M) { const q = j * (N + 1) + i; t.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } } return { vao: vaoOf(() => { buffer(new Float32Array(v)); attr(0, 3, gl.FLOAT, false, 12, 0); buffer(new Uint16Array(t), gl.ELEMENT_ARRAY_BUFFER); }), n: t.length }; })();

  const unpack = async (url, tell = () => {}) => {
    const res = await fetch(url); if (!res.ok) throw Error('Не загрузился ' + url);
    const all = +res.headers.get('content-length') || 4e6, parts = [], r = res.body.getReader(); let got = 0; for (let c; !(c = await r.read()).done;) { parts.push(c.value); got += c.value.length; tell(Math.min(1, got / all)); }
    let raw = await new Blob(parts).arrayBuffer(); const h = new Uint8Array(raw, 0, 2); if (h[0] === 31 && h[1] === 139) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const hl = new Uint32Array(raw, 0, 1)[0]; return { buf: raw, base: 4 + hl, H: JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hl))) };
  };
  const meshOf = (buf, b, m, size) => vaoOf(() => { buffer(new Uint8Array(buf, b + m.v, m.n * 24)); attr(0, 4, SHORT, true, 24, 0); attr(1, 4, BYTE, true, 24, 8); attr(2, 4, UB, true, 24, 12); attr(3, 4, UB, false, 24, 16, 0, true); attr(4, 4, UB, true, 24, 20); buffer(new Uint8Array(buf, b + m.i, m.ni * size), gl.ELEMENT_ARRAY_BUFFER); });
  function heroOf({ buf, base: b, H }) {
    const m = H.mesh, body = meshOf(buf, b, m, 4);
    const flat = H.hair && buffer(new Uint8Array(H.hair.n).fill(255)), hair = H.hair && vaoOf(() => { buffer(new Uint8Array(buf, b + H.hair.o, H.hair.n * 40)); attr(0, 4, SHORT, true, 40, 0, 1); attr(1, 4, BYTE, true, 40, 8, 1); attr(2, 4, BYTE, true, 40, 12, 1); attr(3, 4, BYTE, true, 40, 16, 1); attr(4, 4, UB, true, 40, 20, 1); attr(5, 1, gl.UNSIGNED_INT, false, 40, 24, 1, true); attr(6, 4, UB, true, 40, 28, 1); attr(7, 4, UB, false, 40, 32, 1, true); attr(8, 4, UB, true, 40, 36, 1); gl.bindBuffer(gl.ARRAY_BUFFER, flat); attr(9, 1, UB, true, 1, 0, 1); });
    const name = Object.fromEntries(H.bones.map((q, i) => [q[0], i]));
    return { H, raw: { buf, b }, body, hair, flat, ni: m.ni, n: H.hair?.n ?? 0, G: new Float32Array(buf.slice(b + H.guides.o, b + H.guides.o + H.guides.n * 64)), name, J: H.bones.map((q) => q[2]), up: H.bones.map((q) => q[1]), M: H.bones.map(() => about(RX(0), [0, 0, 0])), C: BODY[H.look], pack: new Float32Array(48 * 16) };
  }
  const heroes = {}, loading = {}; let hero = null, G = null;
  const fetchHero = (id) => loading[id] ??= unpack(`${base}${id}.bin.gz`, (k) => { if (id === api.wanted) api.onProgress(k); }).then((f) => heroes[id] = heroOf(f), (e) => { delete loading[id]; throw e; });

  // вещи: 'D/crown' → { slot, cloth, top, parts, fur } · fur — насколько примята каждая шерстинка
  const items = {}, fetchItem = (h, id) => items[h + '/' + id] ??= unpack(`${base}items/${h}/${id}.bin.gz`).then(({ buf, base: b, H }) => ({ ...H, parts: H.parts.map((m) => ({ ...m, vao: meshOf(buf, b, m, m.big ? 4 : 2), type: m.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT })), fur: H.fur === undefined ? null : new Uint8Array(buf, b + H.fur) }), (e) => { delete items[h + '/' + id]; throw e; });
  // наклейки: один атлас, белая кромка вокруг рисунка
  const ids = Object.keys(STICKERS); { const S = Math.min(384, Math.floor(Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)) / ids.length)), c = document.createElement('canvas'); c.width = S * ids.length; c.height = S; const x = c.getContext('2d'); ids.forEach((id, i) => { x.setTransform(S / 116, 0, 0, S / 116, i * S + S * 8 / 116, S * 8 / 116); x.lineJoin = 'round'; const o = new Path2D(STICKERS[id][0][0]); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 12; x.stroke(o); x.fill(o); for (const [d, f] of STICKERS[id]) { x.fillStyle = f; x.fill(new Path2D(d)); } });
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  // тень
  const SZ = 1536, stex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, stex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const NG = 640, gtex = gl.createTexture(), gdata = new Float32Array(NG * 8); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, NG, 2); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.NEAREST);
  const g = Object.fromEntries(['x', 'px', 'pv', 'd1', 'v1', 'd2', 'v2', 'comb', 'slow'].map((k) => [k, new Float32Array(NG * 3)])); g.init = false;

  // ---- тело: по затухающей пружине на каждую подвижную часть
  const S = { lean: spring(2.6, .34, 2), spin: spring(1.5, .62), jolt: spring(2.8, .30), yaw: spring(1.7, .75), belly: spring(3.4, .17, 3), press: spring(3.4, .17), ear: spring(3.0, .28, 2), earS: spring(2.4, .2, 2), tail: spring(1.6, .24, 2), armL: spring(2.4, .28, 2), armR: spring(2.4, .28, 2), handL: spring(3.2, .3), handR: spring(3.2, .3), stalk: [0, 1, 2].map(() => spring(2.2, .24, 3)), hip: spring(1.8, .6, 2), drop: spring(4, .45), cloth: spring(1.7, .28, 3) };
  const B = { z: 0, vz: 0, air: false, crouch: 0, t: 0, wind: 0, windT: 0, shake: 9, drag: null, stroke: null, pointer: [0, 0], pointerT: -9, petting: 0, voice: null, press: { p: [0, -.3, .3], n: [0, 1, 0] }, gait: 0, side: 0, chore: { w: 0, to: 0, t: 2, a: [0, 0, 0, 0], hz: 5, lag: 0 } };
  const feet = [-1, 1].map((s) => ({ s, off: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], t: 1, a: 0 })), eyes = [0, 1, 2].map(() => ({ g: spring(8, .9, 2), lid: .3, low: 0, wait: 0 }));
  const HZ = 1 / 120, LAB = { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }; let acc = 0, pose = { ...REST }, actor = null, head = [0, 0, 0], vin = 0;
  const bone = (n, R, t) => { const i = hero.name[n]; if (i === undefined) return; const m = about(R, hero.J[i], t); hero.M[i] = hero.up[i] < 0 ? m : mul(hero.M[hero.up[i]], m); };
  const grab = { side: null, a: 1, L: { k: 0, a: 1 }, R: { k: 0, a: 1 } }; let swing = 0, leaped = -9; // рука тянется к шарику или пузырю
  const onScreen = (p) => { const v = [0, 1, 3].map((i) => VP[i] * p[0] + VP[4 + i] * p[1] + VP[8 + i] * p[2] + VP[12 + i]); return [(v[0] / v[2] * .5 + .5) * canvas.clientWidth, (.5 - v[1] / v[2] * .5) * canvas.clientHeight]; };
  const rot = (n) => { const m = hero.M[hero.name[n]]; return [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]; }, joint = (n, up = n) => at4(hero.M[hero.name[up]], hero.J[hero.name[n]]);

  function rig(h, tw) {
    const { C, name, J, H } = hero, id = H.look, sq = clamp(pose.squash + S.jolt.x[0], -.24, .18), q = 1 + sq, k = 1 / Math.sqrt(q), hipZ = J[name.hips][2];
    const spin = S.spin.x[0]; bone('root', RZ(spin), [0, 0, B.z]);
    // таз: приседает, переносит вес и ведёт за собой корпус
    const drop = hipZ * (sq < 0 ? sq * 1.15 : sq * .55) - Math.abs(S.hip.x[0]) * .12 + Math.min(0, S.drop.x[0]);
    bone('hips', m3(RY(-S.hip.x[0] * 1.1), RX(pose.lean * .25), RZ(S.yaw.x[0] * .5 + pose.twist * .35), [k, 0, 0, 0, k, 0, 0, 0, q]), [S.hip.x[0], S.hip.x[1], drop]);
    const br = pose.squash * .0; bone('chest', m3(RX(pose.lean * .75), RY(pose.leanSide * 1.25 + S.hip.x[0] * 1.3), RZ(S.yaw.x[0] * .5 + pose.twist * .65)), [br, 0, 0]);
    bone('head', m3(RZ(head[0]), RX(head[1]), RY(head[2])));
    // руки: плечо, локоть, кисть отстаёт, пальцы живут сами
    const arms = [['arm', 'fore', 'hand', 'fing', 1, 0], ['brm', 'grof', 'dnah', 'gnif', .62, .18]];
    for (const [a, f, d, e, amt, lag] of arms) for (const [s, S_, p, j, hs] of [[-1, 'L', pose.armL, S.armL.x, S.handL.x[0]], [1, 'R', pose.armR, S.armR.x, S.handR.x[0]]]) {
      if (name[a + S_] === undefined) continue; const two = a === 'brm', o = two ? S['b' + S_] ??= spring(2, .5, 4) : null; let A = reach(REACH[id][a], p, HANG[id]);
      if (two) { const c = B.chore, w = c.w * (1 - .75 * clamp(p.out + p.fwd - .9)); o.t.set(A.map((v, i) => mix(v, c.a[i] + (i === 2 ? .22 * Math.sin(B.t * c.hz + (s > 0 ? c.lag : 0)) : i === 0 ? .10 * Math.cos(B.t * c.hz) : 0), w))); step(o, h); A = [...o.x]; }
      const idle = Math.sin(B.t * 1.3 + s + lag * 9) * .035;
      bone(a + S_, m3(RY(-s * (A[0] - .06 + j[0] * C.swing * .6 + idle)), RX(-(A[1] + j[1])), RZ(s * A[3])));
      bone(f + S_, m3(RX(-A[2] * (1 + idle)), RZ(s * A[3] * .5))); bone(d + S_, m3(RX(hs * .7 - A[2] * .12), RY(-s * hs * .5))); const curl = clamp(.18 + .20 * A[2] - .35 * Math.max(0, A[0] - .9) + .12 * Math.sin(B.t * 1.7 + s * 2 + lag * 7) + (pose.mouth[3] > .6 ? -.1 : 0), -.35, .9); bone(e + S_, RX(curl));
    }
    // ноги: стопы стоят на полу, колени подстраиваются
    for (const f of feet) {
      const S_ = f.s < 0 ? 'L' : 'R', hj = joint('thigh' + S_, 'hips'), an = J[name['foot' + S_]], kn = J[name['shin' + S_]], tj = J[name['thigh' + S_]], Rr = RZ(spin), hang = Math.min(.55 * B.z, .035), tip = .5 * ss(0, .07, B.z), t = v3(Rr, [an[0] + f.off[0], an[1] + f.off[1] + (B.air ? .03 : 0), 0]);
      const target = [t[0], t[1], an[2] + f.off[2] + B.z - hang + tip * .09], l1 = Math.hypot(...sub(kn, tj)), l2 = Math.hypot(...sub(an, kn)); let d = sub(target, hj), D = Math.hypot(...d); const most = (l1 + l2) * 1.02; if (D > most) { target[0] = hj[0] + d[0] / D * most; target[1] = hj[1] + d[1] / D * most; target[2] = hj[2] + d[2] / D * most; d = sub(target, hj); D = most; }
      const u = nrm(d), ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), pole = v3(Rr, nrm([f.s * .35, -1, 0])), side = nrm(sub(pole, u.map((x) => x * dot(pole, u)))), kp = [0, 1, 2].map((i) => hj[i] + u[i] * l1 * ca + side[i] * l1 * Math.sqrt(1 - ca * ca));
      const put = (n, a, b, A, Bv) => { const r0 = nrm(sub(b, a)), R = m3(between(v3(Rr, r0), nrm(sub(Bv, A))), Rr), p = v3(R, a); hero.M[name[n]] = new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, A[0] - p[0], A[1] - p[1], A[2] - p[2], 1]); };
      put('thigh' + S_, tj, kn, hj, kp); put('shin' + S_, kn, an, kp, target); const R = m3(Rr, RX(f.a + tip)), p = v3(R, an); hero.M[name['foot' + S_]] = new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, target[0] - p[0], target[1] - p[1], target[2] - p[2], 1]);
    }
    const wag = (.10 + .30 * clamp(pose.cheek) + .15 * B.petting) * Math.sin(B.t * (2.2 + 5 * clamp(pose.cheek)));
    for (let i = 1; i <= 4; i++) bone('tail' + i, m3(RZ((wag * (.6 + .3 * i) + S.tail.x[0]) * (id === 'E' ? .55 : .8)), RX(-S.tail.x[1] * .7 + .05 * Math.sin(B.t * 1.1 - i) - .18 * pose.squash)));
    for (const [s, S_, i] of [[-1, 'L', 0], [1, 'R', 1]]) { const e = pose.ear, x = S.ear.x[i], y = S.earS.x[i]; bone('ear' + S_, m3(RY(s * (-.42 * Math.max(0, e) + .55 * Math.max(0, -e) + x + (LAB.ear ?? 0))), RX(-.12 * e + y), RZ(s * -.16 * e))); bone('ear2' + S_, m3(RY(s * (.55 * Math.max(0, -e) - .1 * e + x * 1.5)), RX(y * 1.3))); }
    // глаза на стебельках: каждый тянется сам
    if (name.stalk0 !== undefined) for (let i = 0; i < 3; i++) { const e = eyes[i], q = S.stalk[i].x, br = i === 1 ? pose.browL : i === 2 ? pose.browR : (pose.browL + pose.browR) / 2, L = 1 + .16 * br + q[2]; bone('stalk' + i, m3(RY(q[0] + e.g.x[0] * .10), RX(q[1] - .10 * e.g.x[1] + .12 * Math.max(0, -br)), [1, 0, 0, 0, 1, 0, 0, 0, L])); bone('eye' + i, m3(RY(q[0] * .8 + e.g.x[0] * .08), RX(q[1] * .8), [1, 0, 0, 0, 1, 0, 0, 0, 1 / L])); }
    hero.M.forEach((m, i) => hero.pack.set(m, i * 16));
  }
  /** Точка тела с учётом костей: b — смещение записи направляющей. */
  function warp(q, o, k) { let x = 0, y = 0, z = 0; const a = G[q], b = G[q + 1], c = G[q + 2]; for (let i = 0; i < 4; i++) { const w = G[q + 12 + i]; if (!w) continue; const m = G[q + 8 + i] * 16, M = hero.pack; x += w * (M[m] * a + M[m + 4] * b + M[m + 8] * c + M[m + 12]); y += w * (M[m + 1] * a + M[m + 5] * b + M[m + 9] * c + M[m + 13]); z += w * (M[m + 2] * a + M[m + 6] * b + M[m + 10] * c + M[m + 14]); } o[k] = x; o[k + 1] = y; o[k + 2] = z; }

  function sim(h) {
    B.t += h; const talk = B.voice, C = hero.C;
    if (actor) pose = { ...REST, ...actor.step(h, { level: talk ? talk.level : 0, speechTime: talk ? talk.time() : null, look: B.stroke || B.t - B.pointerT < 2.5 ? [clamp(B.pointer[0] - S.spin.x[0], -.9, .9), B.pointer[1]] : null, petting: B.petting, reduced: LAB.reduced }) }; if (LAB.pose) pose = { ...pose, ...LAB.pose }; for (const s of ['L', 'R']) { const q = grab[s], on = grab.side === s ? 1 : 0; q.k += (on - q.k) * (1 - Math.exp(-h * 11)); if (on) q.a += (grab.a - q.a) * (1 - Math.exp(-h * 16)); if (q.k > .01) { swing = Math.max(0, swing - h * .5); const up = on && swing > 0 ? Math.sin(swing / .22 * Math.PI) : 0, a = pose['arm' + s], k = q.k; pose['arm' + s] = { out: mix(a.out, clamp(q.a * .92 + up * .5, .1, 2.5), k), fwd: mix(a.fwd, .55 + up * .5, k), bend: mix(a.bend, .25, k), twist: mix(a.twist, .1, k) }; pose.leanSide += (s === 'L' ? -1 : 1) * .05 * k; } }
    B.petting += ((B.stroke && B.stroke.f > .05 ? 1 : 0) - B.petting) * (1 - Math.exp(-h * (B.stroke ? 5 : 1.2))); if (B.petting > .6 && !B.petted) { B.petted = true; api.onPet(); } else if (B.petting < .1) B.petted = false;
    if (pose.hopV != null && !B.air) { B.vz = pose.hopV; B.air = true; B.own = true; } if (pose.shake) B.shake = 0;
    if (B.crouch > 0) { B.crouch -= h; S.jolt.t[0] = -.16; if (B.crouch <= 0) { B.vz = 2.5; B.air = true; B.own = false; S.jolt.t[0] = 0; S.jolt.v[0] = 1.7; } }
    const vz0 = B.vz; if (B.air) { B.vz -= GRAVITY * h; B.z += B.vz * h; if (B.z <= 0) { if (!B.own) S.jolt.v[0] += B.vz * 1.15; S.belly.v[2] += B.vz * .9; B.z = 0; B.vz = 0; B.air = false; } }
    step(S.jolt, h); step(S.yaw, h); const sv = S.spin.v[0]; step(S.spin, h); B.shake += h; const sh = B.shake < .95 ? Math.sin(Math.PI * B.shake / .95) : 0, tw = sh * Math.sin(B.shake * 2 * Math.PI * 5.2); if (sh) S.yaw.v[0] += tw * 520 * h;
    // вес на одной ноге, потом на другой
    S.hip.t[0] = pose.leanSide * .45; S.hip.t[1] = -pose.lean * .10; const hv0 = S.hip.v[0]; step(S.hip, h); const l0 = S.lean.x[0]; S.lean.x[0] = pose.leanSide; S.lean.v[0] = clamp((pose.leanSide - l0) / h, -6, 6);
    const old = head; head = [clamp(pose.headYaw + tw * .32, -.9, .9), clamp(pose.headPitch, -.5, .5), clamp(pose.headRoll, -.5, .5)]; const hv = clamp((head[0] - old[0]) / h, -12, 12), hp = clamp((head[1] - old[1]) / h, -12, 12), hr = clamp((head[2] - old[2]) / h, -12, 12), az = B.air ? -GRAVITY : (B.vz - vz0) / h, ax = (S.hip.v[0] - hv0) / h;
    // нижняя пара рук у Жужи живёт сама: то барабанит по животу, то подбоченится, то перебирает пальцами
    const c = B.chore; c.t -= h; if (c.t < 0) { c.to = c.to ? 0 : 1; c.t = c.to ? 1.6 + Math.random() * 2.2 : .5 + Math.random() * 1.8; if (c.to && REACH[hero.H.look].brm) { c.a = REACH[hero.H.look].brm[[0, 1, 5, 6][Math.random() * 4 | 0]]; c.hz = 4 + Math.random() * 7; c.lag = Math.random() < .5 ? Math.PI : .5; } } c.w += (c.to * .85 - c.w) * (1 - Math.exp(-h * 6));
    // шаги: переступает, когда вес ушёл далеко, когда его крутят и просто так
    B.gait -= h; const busy = feet.some((f) => f.t < 1); for (const f of feet) if (f.t < 1) { f.t = Math.min(1, f.t + h / .26); const e = ss(0, 1, f.t); for (let i = 0; i < 2; i++) f.off[i] = mix(f.from[i], f.to[i], e); f.off[2] = Math.sin(Math.PI * f.t) * C.stride; f.a = Math.sin(Math.PI * f.t * 2) * .28; if (f.t === 1) { S.drop.v[0] -= .25; S.belly.v[2] -= .25; } }
    if (!busy && !B.air) { const turning = Math.abs(S.spin.v[0]) > .5, f = feet[B.side]; if (turning || B.gait < 0) { f.from = [...f.off]; f.to = turning ? [0, 0, 0] : [(Math.random() - .5) * .035, (Math.random() - .5) * .05, 0]; f.t = 0; B.side ^= 1; B.gait = 2.5 + Math.random() * 5; } } step(S.drop, h);
    const push = (q, k, ex, ey, lim) => { q.v[0] -= (clamp(ax, -40, 40) * k + ex) * h; q.v[1] -= ey * h; q.v[2] -= clamp(az, -30, 30) * k * h; step(q, h); for (let i = 0; i < 3; i++) q.x[i] = clamp(q.x[i], -lim, lim); }; push(S.belly, .30 * C.jelly, (S.yaw.v[0] * .6 + S.lean.v[0] * 3 + S.spin.v[0] * .5) * C.jelly, hp * .5, .06); step(S.press, h);
    [0, 1].forEach((i) => { const s = i ? 1 : -1; S.ear.v[i] += (clamp(az, -30, 30) * .9 + s * (hr * 9 + S.lean.v[0] * 10) + tw * 60) * h; S.earS.v[i] += (hp * 14 + s * hv * 7 + s * S.spin.v[0] * 3 + B.wind * 7 * Math.sin(B.t * 7 + i)) * h; }); step(S.ear, h); step(S.earS, h); for (const q of [S.ear, S.earS]) for (const i of [0, 1]) q.x[i] = clamp(q.x[i], -.55, .55);
    S.tail.v[0] -= (hv * 2 + S.spin.v[0] * 9 + S.lean.v[0] * 14 + tw * 60) * h; S.tail.v[1] -= clamp(az, -30, 30) * .9 * h; step(S.tail, h); for (const i of [0, 1]) S.tail.x[i] = clamp(S.tail.x[i], -.7, .7);
    for (const [q, w, side] of [[S.armL, S.handL, -1], [S.armR, S.handR, 1]]) { q.v[0] += (-clamp(az, -30, 30) * .65 + side * (-S.lean.v[0] * 5 + tw * 55 - S.spin.v[0] * 1.5) + Math.abs(S.spin.v[0]) * 2) * h; q.v[1] += (pose.lean - vin) / h * 8 * h + S.yaw.v[0] * side * 3 * h; const v0 = q.x[1] + pose[side < 0 ? 'armL' : 'armR'].fwd + pose[side < 0 ? 'armL' : 'armR'].bend; w.v[0] += clamp((v0 - (w.last ?? v0)) / h, -14, 14) * 5 * h; w.last = v0; step(q, h); step(w, h); q.x[0] = clamp(q.x[0], -.12, .7); q.x[1] = clamp(q.x[1], -.4, .4); w.x[0] = clamp(w.x[0], -.6, .6); } vin = pose.lean;
    { const q = S.cloth, w = B.wind; q.v[0] -= (clamp(ax, -40, 40) * .6 + S.lean.v[0] * 6 + tw * 30) * h; q.t[0] = -S.spin.v[0] * .025 + w * .05 * (.6 + .4 * Math.sin(B.t * 4)); q.t[1] = .012 + Math.abs(S.spin.v[0]) * .02 + w * .05 * (1 + .5 * Math.sin(B.t * 5.3)); q.v[1] += Math.abs(tw) * 4 * h; q.v[2] -= clamp(az, -30, 30) * .55 * h; step(q, h); q.x[0] = clamp(q.x[0], -.2, .2); q.x[1] = clamp(q.x[1], -.03, .24); q.x[2] = clamp(q.x[2], -.04, .16); }
    // глаза: трое смотрят не совсем вместе
    hero.H.eyes.forEach((_, i) => { const e = eyes[i], n = hero.H.eyes.length, own = n === 3 ? [0, .05, .10][i] : 0; e.wait += h; if (Math.hypot(pose.gazeX - e.g.t[0], pose.gazeY - e.g.t[1]) < .02) e.wait = 0; if (n < 3 || e.wait > own) { e.g.t[0] = pose.gazeX; e.g.t[1] = pose.gazeY; } step(e.g, h);
      const L = pose.lidUL, R = pose.lidUR; e.lid = n === 1 ? (L + R) / 2 : n === 2 ? (i ? R : L) : [mix((L + R) / 2, Math.max(L, R), .5), L, R][i]; const s = S.stalk[i]; s.v[0] -= ((hr * 6 + S.lean.v[0] * 9 + tw * 70) + S.spin.v[0] * 2) * h; s.v[1] -= hp * 6 * h; s.v[2] -= clamp(az, -30, 30) * .22 * h; step(s, h); for (const [k, m] of [[0, .4], [1, .4], [2, .18]]) s.x[k] = clamp(s.x[k], -m, m); });
    rig(h, tw); B.wind += ((B.windT > 0 ? 1 : .10) - B.wind) * (1 - Math.exp(-h * 2.5)); B.windT -= h;
    // ---- шерсть: два звена на направляющую, неявная схема не взрывается
    const x = g.x, W = B.wind;
    for (let i = 0; i < NG; i++) {
      const k = i * 3, q = i * 16; warp(q, x, k); if (!hero.hair) continue; const len = Math.max(.02, G[q + 6]); if (!g.init) for (let a = 0; a < 3; a++) { g.px[k + a] = x[k + a]; g.pv[k + a] = 0; }
      const w1 = 2 * Math.PI * clamp(4.4 * Math.sqrt(.045 / len), 2.4, 7), w2 = w1 * .62, gust = W * (.55 + .45 * Math.sin(B.t * 5.2 - x[k] * 9 + x[k + 2] * 5) + .25 * Math.sin(B.t * 11.3 + x[k + 2] * 17));
      for (let a = 0; a < 3; a++) { const v = (x[k + a] - g.px[k + a]) / h, ac = clamp((v - g.pv[k + a]) / h, -60, 60); g.px[k + a] = x[k + a]; g.pv[k + a] = v; const wind = a === 0 ? gust * 300 : a === 2 ? gust * 70 * Math.sin(B.t * 3 + x[k] * 8) : gust * 20, f = -ac * 6.5 - v * 26 + wind, tg = g.comb[k + a] + g.slow[k + a];
        g.v1[k + a] = (g.v1[k + a] + h * (f * .55 + w1 * w1 * (tg - g.d1[k + a]))) / (1 + .6 * h * w1 + h * h * w1 * w1); g.d1[k + a] = clamp(g.d1[k + a] + h * g.v1[k + a], -1.1, 1.1); g.v2[k + a] = (g.v2[k + a] + h * (f * .8 + w2 * w2 * (g.d1[k + a] * 1.25 - g.d2[k + a]))) / (1 + .52 * h * w2 + h * h * w2 * w2); g.d2[k + a] = clamp(g.d2[k + a] + h * g.v2[k + a], -1.5, 1.5); g.comb[k + a] *= 1 - h / .45; g.slow[k + a] *= 1 - h / 4; }
      if (B.stroke) { const s = B.stroke, dx = x[k] - s.p[0], dy = x[k + 1] - s.p[1], dz = x[k + 2] - s.p[2], wgt = Math.exp(-(dx * dx + dy * dy + dz * dz) / .0075); if (wgt > .01) { const r = 1 - Math.exp(-20 * wgt * s.f * h); for (let a = 0; a < 3; a++) { const t = s.d[a] * 1.15 - G[q + 3 + a] * .55; g.comb[k + a] += (t * .75 - g.comb[k + a]) * r; g.slow[k + a] += (t * .4 - g.slow[k + a]) * r * .5; } } }
    }
    if (B.stroke) B.stroke.f *= 1 - h * 6; g.init = true;
  }

  // ---- камера, свет
  const quality = { share: 1, scale: 1 }, eyeP = [0, -4.4, .8], glow = [0, 0, 0], look = { coat: 'original', scene: 'sky', head: null, neck: null, face: null, stickers: [] }; // glow — добавка к главному свету, её даёт лампочка
  const now = { close: 0, inset: [0, 0], top: 0, dyed: 0, coat: [[1, 1, 1], [1, 1, 1]], scene: structuredClone(SCENES[0]), fx: [0, 0, 1] }, want = { close: 0, inset: [0, 0], coat: now.coat, scene: SCENES[0] }; let VP, SM, key = [.5, -.6, .6], pixel = .001, width = 1, height = 1, worn = [], dressing = 0;
  async function dress() {
    if (!hero) return; const h = hero, mine = ++dressing, got = await Promise.all([look.head, look.neck, look.face].filter(Boolean).map((id) => fetchItem(h.H.look, id)));
    if (mine !== dressing) return; worn = got; comb();
  }
  /** Примять шерсть под вещами и наклейками. */
  function comb() {
    const h = hero; if (!h.hair) return; const f = new Uint8Array(h.n).fill(255), r = new Int16Array(h.raw.buf.slice(h.raw.b + h.H.hair.o, h.raw.b + h.H.hair.o + h.n * 40)), k = 1.25 / 32767; for (const { fur } of worn) for (let i = 0; i < f.length; i++) if (fur[i] < f[i]) f[i] = fur[i];
    for (const s of hands.list) { const R = (s.s * UNIT * .60) ** 2, [X, Y, Z] = s.p; for (let i = 0; i < h.n; i++) { const d = ((r[i * 20] * k - X) ** 2 + (r[i * 20 + 1] * k - Y) ** 2 + (r[i * 20 + 2] * k - Z) ** 2) / R; if (d < 1) { const v = d < .6 ? 30 : 30 + (d - .6) / .4 * 225; if (v < f[i]) f[i] = v; } } } gl.bindBuffer(gl.ARRAY_BUFFER, h.flat); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f);
  }
  // ---- наклейки пальцем: место, размер и поворот — stickers.js, здесь лист по форме тела и его кости
  const UNIT = .46, SPOTS = { D: [[0, .24], [-.13, .30], [.13, .30], [-.24, .40], [.24, .40], [0, .93], [-.1, .16], [.1, .16]], E: [[0, .26], [-.08, .32], [.08, .32], [0, .18], [-.12, .62], [.12, .62], [0, .67], [.06, .22]], F: [[-.30, .80], [.30, .80], [-.16, .40], [.16, .40], [0, .74], [0, .32], [-.2, .55], [.2, .55]] };
  /** Кожа в покое: из той же сетки, что на экране. */
  const skinOf = (h) => h.skin ??= (() => { const { buf, b } = h.raw, m = h.H.mesh, v = new DataView(buf, b + m.v, m.n * 24), o = { pos: new Float32Array(m.n * 3), nor: new Float32Array(m.n * 3), bones: new Uint8Array(m.n * 4), weights: new Float32Array(m.n * 4), idx: new Uint32Array(buf.slice(b + m.i, b + m.i + m.ni * 4)) }; for (let i = 0; i < m.n; i++) for (let k = 0; k < 4; k++) { if (k < 3) { o.pos[i * 3 + k] = v.getInt16(i * 24 + k * 2, true) / 32767 * 1.25; o.nor[i * 3 + k] = v.getInt8(i * 24 + 8 + k) / 127; } o.bones[i * 4 + k] = v.getUint8(i * 24 + 16 + k); o.weights[i * 4 + k] = v.getUint8(i * 24 + 20 + k) / 255; } return o; })();
  const hands = createStickers(canvas, { ids, skin: () => hero && skinOf(hero), mats: () => hero.M.map((m) => mul(VP, m)), up: [0, 0, 1], front: [0, -1, 0], unit: UNIT, ring: true, spots() { return SPOTS[hero.H.look]; }, view: () => -S.spin.t[0], to: ([x, y, z]) => [x * .42, -z * .4, y * .48], from: ([x, y, z]) => [x / .42, z / .48, -y / .4],
    turn(a) { S.spin.t[0] += a; }, feel() { B.press.p = [0, 0, 0]; S.jolt.v[0] += .35; actor.poke('belly'); }, gaze(x, y) { B.pointer = [clamp(x / canvas.clientWidth * 2.2 - 1.1, -.9, .9), clamp(.5 - y / canvas.clientHeight * 1.2, -.5, .5)]; B.pointerT = B.t; }, tell(l, one) { look.stickers = l; api.onStick(l, one); } });
  /** Лист наклейки в формате вещей: 24 байта на точку. */
  function patch(s) {
    const q = sheetOn(skinOf(hero), s, hands.axes(s), s.s * UNIT, hero.hair ? .013 : .008), n = q.pos.length / 3, v = new DataView(new ArrayBuffer(n * 24)); for (let i = 0; i < n; i++) { const o = i * 24; for (let k = 0; k < 3; k++) { v.setInt16(o + k * 2, Math.round(q.pos[i * 3 + k] / 1.25 * 32767), true); v.setInt8(o + 8 + k, Math.round(q.nor[i * 3 + k] * 127)); } v.setInt16(o + 6, 32000, true); v.setInt8(o + 11, 64); v.setUint8(o + 12, Math.round(q.uv[i * 2] * 255)); v.setUint8(o + 13, Math.round(q.uv[i * 2 + 1] * 255)); let left = 255; for (let k = 3; k >= 0; k--) { const w = k ? Math.round(q.weights[i * 4 + k] * 255) : left; left -= w; v.setUint8(o + 16 + k, q.bones[i * 4 + k]); v.setUint8(o + 20 + k, w); } }
    if (!s.gpu) { s.gpu = { v: gl.createBuffer(), n: q.idx.length }; s.gpu.vao = vaoOf(() => { gl.bindBuffer(gl.ARRAY_BUFFER, s.gpu.v); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); attr(0, 4, SHORT, true, 24, 0); attr(1, 4, BYTE, true, 24, 8); attr(2, 4, UB, true, 24, 12); attr(3, 4, UB, false, 24, 16, 0, true); attr(4, 4, UB, true, 24, 20); buffer(q.idx, gl.ELEMENT_ARRAY_BUFFER); }); } else { gl.bindBuffer(gl.ARRAY_BUFFER, s.gpu.v); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v); }
  }
  let shown = []; const stickTick = (dt) => { hands.tick(Math.min(dt, .03)); const L = hands.list; let fresh = shown.length !== L.length || shown.some((s, i) => s !== L[i]); for (const s of shown) if (!L.includes(s) && s.gpu) { gl.deleteBuffer(s.gpu.v); gl.deleteVertexArray(s.gpu.vao); } for (const s of L) if (s.dirty || !s.gpu) { s.dirty = false; fresh = true; patch(s); } if (fresh) { shown = [...L]; comb(); } };
  let pendingStick = false, stickAt = performance.now();
  const LIT = ['key', 'skyA', 'skyB', 'bounce', 'rimL', 'rimR', 'floor'];
  function blend(dt) {
    const k = 1 - Math.exp(-dt * 4), q = 1 - Math.exp(-dt * 7), to = (a, b) => a.map((v, i) => v + (b[i] - v) * q); now.close += (want.close - now.close) * k; now.inset = now.inset.map((v, i) => v + (want.inset[i] - v) * k);
    now.top += (Math.max(0, ...worn.map((w) => w.top)) - now.top) * q; now.coat = now.coat.map((c, i) => to(c, want.coat[i])); now.dyed += ((look.coat === 'original' ? 0 : 1) - now.dyed) * q;
    for (const l of LIT) now.scene[l] = to(now.scene[l], want.scene[l]); now.scene.wall = now.scene.wall.map((c, i) => to(c, want.scene.wall[i])); if (now.fx[1] !== want.scene.fx) now.fx = [now.fx[2] > .5 ? now.fx[1] : now.fx[0], want.scene.fx, 0]; now.fx[2] += (1 - now.fx[2]) * q;
  }
  /** Веки и губы Жужи красятся вместе с кожей: то же, что dye в шейдере. */
  const tint = (c, z) => { if (hero.hair) return c; const l = (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / hero.C.mid, k = clamp(l ** .9, .22, 1.45), t = .7 * ss(.12, .8, z); return c.map((v, i) => mix(v, mix(now.coat[1][i], now.coat[0][i], t) * k, now.dyed)); };
  function camera() {
    const dpr = Math.min(devicePixelRatio || 1, 2) * quality.scale; width = Math.round(canvas.clientWidth * dpr); height = Math.round(canvas.clientHeight * dpr); if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const [far, near] = hero.H.frame, f = far.map((v, i) => mix(v, near[i], now.close)), room = Math.max(0, now.top + .07 - f[2] - f[0] / 2), [over, under] = now.inset, ch = Math.max(1, canvas.clientHeight), free = Math.max(.2, 1 - (over + under) / ch), a = width / height, D = 4.4, H2 = Math.max((f[0] + room) / free, f[1] / a) / 2 / D * (quality.zoom || 1), n = 1, F = 16;
    f[2] += room / 2; const sway = LAB.still || LAB.reduced ? 0 : .02 * Math.sin(B.t * .23); eyeP[0] = Math.sin(sway) * D; eyeP[1] = -Math.cos(sway) * D; eyeP[2] = f[2] + .22; pixel = 2 * D * H2 / height;
    VP = mul(new Float32Array([1 / (H2 * a), 0, 0, 0, 0, 1 / H2, 0, 0, 0, (over - under) / ch, -(F + n) / (F - n), -1, 0, 0, -2 * F * n / (F - n), 0]), lookAt(eyeP, [0, 0, quality.aim || f[2]]));
    // солнце за окном медленно ходит: тени ползут, блики едут по глазам и рогам
    const t = B.t, az = .72 + .16 * Math.sin(t * .31) + (LAB.sun ?? 0), el = .80 + .09 * Math.sin(t * .23 + 1); key = [Math.sin(az) * Math.cos(el) * 1, -Math.cos(az) * Math.cos(el), Math.sin(el)]; key = nrm(key); const c = [0, .15, .42], r = 1.25; SM = mul(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / 6, 0, 0, 0, -1, 1]), lookAt([0, 1, 2].map((i) => c[i] + key[i] * 3), c));
  }
  function common(P_, vp = VP) {
    const { p, u } = P_, H = hero.H, C = hero.C, s = now.scene, set = (n, f, ...a) => { if (u[n] !== undefined) gl[f](u[n], ...a); }; gl.useProgram(p); set('uVP', 'uniformMatrix4fv', false, vp); set('uSM', 'uniformMatrix4fv', false, SM); set('uShadow', 'uniform1i', 1); set('uG', 'uniform1i', 0); set('uEye', 'uniform3fv', eyeP); set('uKey', 'uniform3fv', key); set('uT', 'uniform1f', B.t); set('uExp', 'uniform1f', 1.02); set('uAtlas', 'uniform1i', 2);
    for (const [n, v] of [['cKEY', s.key.map((v, i) => v + glow[i])], ['cL', s.rimL], ['cR', s.rimR], ['uSkyA', s.skyA], ['uSkyB', s.skyB], ['uBounce', s.bounce]]) set(n, 'uniform3fv', v);
    set('uB', 'uniformMatrix4fv', false, hero.pack); const E = H.eyes; set('uNE', 'uniform1i', H.look === 'E' ? 0 : E.length); E.forEach((e, i) => { if (u.uEy === undefined || i > 2) return; }); if (u.uEy !== undefined) { const a = new Float32Array(12), b = new Float32Array(9); E.forEach((e, i) => { a.set([...e.c, e.r], i * 4); const br = E.length === 1 ? (pose.browL + pose.browR) / 2 : i ? pose.browR : pose.browL, tl = E.length === 1 ? (pose.browR - pose.browL) * .5 : (pose.browTilt + (C.kind ?? 0)) * (i ? 1 : -1); b.set([br, tl, 0], i * 3); }); set('uEy', 'uniform4fv', a); set('uBr', 'uniform3fv', b); }
    const m = pose.mouth, K = H.mouth.K, dn = clamp(m[3], 0, 1.15) * K * C.gape, hole = Math.min(dn, C.hole), c = (i, a, b) => clamp(m[i], a, b); set('uMa', 'uniform4f', Math.max(C.narrow ?? .14, m[0]) * K, m[1] * K, Math.min(c(2, 0, 1) * K * .7, K * .32), hole); set('uMb', 'uniform4f', Math.max(1.3, m[4]), Math.max(1.3, m[5]), m[9] * K, m[10] * K); set('uMc', 'uniform4f', c(6, 0, 1), c(7, 0, 1), c(8, 0, 1.3), c(12, 0, 1)); set('uMk', 'uniform4f', K, H.mouth.z, c(11, 0, 1), dn - hole + (dn > 0 ? 0 : 0)); set('uFit', 'uniform1fv', H.mouth.fit); set('uJawR', 'uniform1f', C.jawR);
    set('uCheek', 'uniform2f', pose.cheek, pose.cheek); set('uPress', 'uniform4f', ...B.press.p, S.press.x[0]); set('uPressN', 'uniform3fv', B.press.n); set('uBelly', 'uniform3fv', S.belly.x); set('uBellyC', 'uniform4fv', C.belly); set('uSkin', 'uniform4fv', C.skin); set('uLip', 'uniform3fv', tint(H.lip, H.mouth.z)); set('uCoatA', 'uniform3fv', now.coat[0]); set('uCoatB', 'uniform3fv', now.coat[1]); set('uDye', 'uniform2f', now.dyed, C.mid); set('uBare', 'uniform1f', hero.hair ? 0 : 1); set('uTong', 'uniform3fv', H.tongue); set('uGum', 'uniform3f', .55, .06, .12); set('uLidC', 'uniform3fv', tint(H.lid, .8)); return u;
  }
  const tris = (m) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
  function wear(P_, lens, vp) {
    const u = common(P_, vp); for (const w of worn) for (const m of w.parts) { if (!!m.alpha !== lens) continue; gl.uniform4f(u.uCloth, ...S.cloth.x, w.cloth ? 1 : 0); if (w.slot !== 'neck') gl.uniform3f(u.uBelly, 0, 0, 0); else gl.uniform3fv(u.uBelly, S.belly.x); if (u.uAlpha) gl.uniform1f(u.uAlpha, m.alpha ?? 0); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.ni, m.type, 0); }
  }
  function draw() {
    camera(); if (pendingStick) { pendingStick = false; hands.set(look.stickers, true); } { const t = performance.now(); stickTick((t - stickAt) / 1000); stickAt = t; } for (let i = 0; i < NG; i++) for (let a = 0; a < 3; a++) { gdata[i * 4 + a] = g.d1[i * 3 + a]; gdata[(NG + i) * 4 + a] = g.d2[i * 3 + a]; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NG, 2, gl.RGBA, gl.FLOAT, gdata); const { H, C } = hero, hm = hero.M[hero.name.head];
    gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); let u = common(P.depth, SM); gl.uniform1f(u.uPuff, C.puff); gl.bindVertexArray(hero.body); gl.drawElements(gl.TRIANGLES, hero.ni, gl.UNSIGNED_INT, 0); wear(P.itemDepth, false, SM);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    u = common(P.bg); gl.uniform3fv(u.uWall, now.scene.wall.flat()); gl.uniform3fv(u.uFloor, now.scene.floor); gl.uniform3fv(u.uFx, now.fx); gl.uniform3fv(u.uGlow, tint(H.lid, .8)); gl.uniform3f(u.uPos, S.hip.x[0], 0, B.z); gl.uniform4fv(u.uFeet, ['L', 'R'].flatMap((s) => { const p = joint('foot' + s); return [p[0], p[1] - .03, Math.max(0, p[2] - hero.J[hero.name['foot' + s]][2]), 0]; })); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 128);
    u = common(P.skin); gl.bindVertexArray(hero.body); gl.drawElements(gl.TRIANGLES, hero.ni, gl.UNSIGNED_INT, 0);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (shown.length) { u = common(P.stick); gl.uniform1i(u.uAtlas, 2); for (const s of shown) { gl.uniform4f(u.uGrow, ...s.p, s.pop); gl.uniform2f(u.uStick, ids.indexOf(s.id), ids.length); gl.bindVertexArray(s.gpu.vao); gl.drawElements(gl.TRIANGLES, s.gpu.n, gl.UNSIGNED_SHORT, 0); } } wear(P.item, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    // рот
    u = common(P.mouth); gl.uniformMatrix4fv(u.uH, false, hm); const m = pose.mouth, open = m[2] + m[3]; gl.uniform1i(u.uPart, 0); tris(LIPS); if (open > .02 || m[12] > .05) { gl.uniform1i(u.uPart, 1); tris(BAG); gl.uniform1i(u.uPart, 3); tris(TONGUE); }
    gl.uniform1i(u.uPart, 2); for (const [row, x, w, l, lean, out] of H.teeth) { if (!out && open < .04) continue; gl.uniform4f(u.uTo, row === 'up' ? 1 : 0, x, w, l); gl.uniform2f(u.uTo2, lean, out); tris(TOOTH); }
    // глаза и веки
    H.eyes.forEach((e, i) => {
      const E = eyes[i], side = H.eyes.length === 1 ? 0 : e.c[0] < -.01 ? -1 : e.c[0] > .01 ? 1 : 0, base_ = m3(RZ(Math.atan2(e.n[0], -e.n[1])), RX(Math.asin(e.n[2]) * -1)), M = mul(hero.M[e.bone], new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...e.c, 1]));
      const wide = clamp((.18 - E.lid) / .18), up = mix(1.02 + .25 * wide, -.16, ss(0, 1, E.lid * .92 + .04)), low = mix(-1.05, -.17, clamp(pose.lidLow * .62 + (E.lid > .9 ? .3 : 0) + pose.cheek * .22)), brow = side < 0 ? pose.browL : side > 0 ? pose.browR : (pose.browL + pose.browR) / 2, lean = (pose.browTilt * .42 + pose.lidTilt * .30) * (1 - .8 * ss(.8, 1, E.lid)), cl = ss(.74, .93, E.lid), arch = .12 * ss(.1, .6, pose.cheek), meet = mix(-.46, .10, ss(.05, .6, pose.cheek)), frown = .34 * Math.max(0, -brow) + .10 * Math.max(0, -pose.browTilt);
      u = common(P.eye); const R9 = m3(base_, RZ(clamp(E.g.x[0], -1, 1) * .52 - side * .10), RX(clamp(-E.g.x[1], -1, 1) * .40)), G4 = mul(M, new Float32Array([R9[0], R9[1], R9[2], 0, R9[3], R9[4], R9[5], 0, R9[6], R9[7], R9[8], 0, 0, 0, 0, 1])); gl.uniformMatrix4fv(u.uM, false, G4); gl.uniform1f(u.uR, e.r); gl.uniform4f(u.uLid, up, .42, 0, low); gl.uniform3fv(u.uIrA, H.iris[0]); gl.uniform3fv(u.uIrB, H.iris[1]); gl.uniform1f(u.uPupil, pose.pupil); gl.uniform1f(u.uSeed, i * 2.1); tris(BALL);
      u = common(P.lid); gl.uniformMatrix4fv(u.uM, false, mul(M, new Float32Array([base_[0], base_[1], base_[2], 0, base_[3], base_[4], base_[5], 0, base_[6], base_[7], base_[8], 0, 0, 0, 0, 1]))); gl.uniform1f(u.uR, e.r); gl.uniform1f(u.uUp, 1); const lo = mix(low, meet, cl), hi = mix(Math.max(up - frown * (1 - E.lid), low + .02), meet - .05, cl), z = -lean * side; gl.uniform4f(u.uLid, hi, z, mix(.12, arch, cl), side ? 0 : lean * -.9); tris(LID); gl.uniform1f(u.uUp, -1); gl.uniform4f(u.uLid, lo, z * cl, mix(-.12, arch, cl), 0); tris(LID);
    });
    if (hero.hair) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); u = common(P.hair); gl.uniform1f(u.uW, H.wide / Math.sqrt(quality.share)); gl.uniform1f(u.uPx, pixel); gl.uniform1f(u.uPuffUp, pose.puff * .4); gl.bindVertexArray(hero.hair); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, Math.floor(hero.n * quality.share)); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
    if (worn.some((w) => w.parts.some((m) => m.alpha))) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); wear(P.item, true); gl.depthMask(true); gl.disable(gl.BLEND); }
  }

  // ---- касания: по телу — гладит, рядом — поворачивает, коротко — тычет
  const ndc = (ev) => { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2]; };
  function pick(p) { let best = null, bd = .12; const w4 = (x, y, z, i) => VP[i] * x + VP[4 + i] * y + VP[8 + i] * z + VP[12 + i], c = Math.cos(S.spin.x[0]), q = Math.sin(S.spin.x[0]); for (let i = 0; i < NG; i++) { if (q * G[i * 16 + 3] + c * G[i * 16 + 4] > .15) continue; const x = g.x[i * 3], y = g.x[i * 3 + 1], z = g.x[i * 3 + 2], w = w4(x, y, z, 3), d = Math.hypot((w4(x, y, z, 0) / w - p[0]) * width / height, w4(x, y, z, 1) / w - p[1]); if (d < bd) { bd = d; best = [x, y, z]; best.i = i; } } return best; }
  function press(h) { const q = h.i * 16; B.press.p = [G[q], G[q + 1], G[q + 2]]; B.press.n = [-G[q + 3], -G[q + 4], -G[q + 5]]; S.press.t[0] = .045; }
  const zone = (h) => { const q = h.i * 16, n = hero.H.bones[G[q + 8]][0], z = G[q + 2]; return /^(arm|fore|hand|fing|brm|grof|dnah|gnif)/.test(n) ? 'hand' : /^(ear|stalk|eye)/.test(n) || z > hero.H.eyes[0].c[2] + hero.H.eyes[0].r ? 'top' : z > hero.H.mouth.z - hero.H.mouth.K * .8 && G[q + 1] < .05 ? 'face' : 'belly'; };
  let last = null, tap = null, mood = null, dead = false; const off = new AbortController(), on = { signal: off.signal }; const watch = (p) => { B.pointer = [clamp(p[0] * 1.1, -.9, .9), clamp(p[1] * .6 - .15, -.5, .5)]; B.pointerT = B.t; };
  const px = (ev) => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (ev) => { canvas.setPointerCapture(ev.pointerId); if (hands.on) return hands.down(ev, ...px(ev)); hands.poke(...px(ev)); const p = ndc(ev), h = pick(p); last = p; watch(p); tap = null; if (h) { B.stroke = { p: h, d: [0, 0, 0], f: 0 }; press(h); tap = { h, p, t: performance.now() }; } else B.drag = { p, a: S.spin.t[0] }; }, on);
  canvas.addEventListener('pointermove', (ev) => { if (hands.on) return hands.move(ev, ...px(ev)); const p = ndc(ev); watch(p); if (tap && Math.hypot(p[0] - tap.p[0], p[1] - tap.p[1]) > .04) tap = null; if (B.stroke && last) { const h = pick(p), dx = (p[0] - last[0]) * width / height, dy = p[1] - last[1], l = Math.hypot(dx, dy); if (h) { B.stroke.p = h; if (!tap) press(h); } if (l > .001) { B.stroke.d = [dx / l, 0, dy / l]; B.stroke.f = Math.min(1.6, B.stroke.f + l * 14); } } if (B.drag) S.spin.t[0] = B.drag.a + (p[0] - B.drag.p[0]) * 2.6; last = p; }, on);
  const up = () => { S.press.t[0] = 0; if (tap && performance.now() - tap.t < 350) { S.press.v[0] += .8; actor?.poke(zone(tap.h)); } tap = null; if (B.drag) { const full = Math.round(S.spin.t[0] / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(S.spin.t[0] - full) < .3) S.spin.t[0] = full; } B.stroke = B.drag = null; }; const end = (ev) => (hands.on ? hands.up(ev) : up()); canvas.addEventListener('pointerup', end, on); canvas.addEventListener('pointercancel', end, on);
  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); dead = true; off.abort(); lost(Error('Графика остановилась')); }, on); // после возврата графики start вызывают заново
  /** Макушка в пикселях холста: u — рост питомца, hat — насколько выше шляпа. */
  const crown = () => { if (!hero || !VP) return null; if (hero.crown === undefined) { let z = 0; for (let i = 0; i < NG; i++) if (Math.abs(G[i * 16]) < .08 && G[i * 16 + 2] > z) { z = G[i * 16 + 2]; hero.crown = i; } } const q = hero.crown * 16, o = [0, 0, 0]; warp(q, o, 0); const at = (i) => VP[i] * o[0] + VP[4 + i] * o[1] + VP[8 + i] * o[2] + VP[12 + i], w = at(3), u = canvas.clientWidth / width / pixel;
    return { x: (at(0) / w * .5 + .5) * canvas.clientWidth, y: (.5 - at(1) / w * .5) * canvas.clientHeight, u, hat: Math.max(0, now.top - G[q + 2]) * u }; };
  const api = { crown, glow, setGlow(k) { [7.5, 5, 1].forEach((v, i) => { glow[i] = v * k; }); }, look, onPet() {}, onItemError() {}, onProgress, jump() { if (!B.air && B.crouch <= 0) B.crouch = .16; }, shake() { B.shake = 0; }, wind() { B.windT = 3.2; }, turn(a) { S.spin.t[0] = a; }, poke: (z) => actor.poke(z), zone, pick, now, LAB, quality, B, S, g, gl, draw, eyes, get pose() { return pose; }, get actor() { return actor; }, get hero() { return hero; }, get VP() { return VP; }, setMood(id) { mood = id; actor?.setMood(id); },
    say({ cues, duration, level, time, mood: how }) { if (how) mood = how; B.voice = { get level() { return level(); }, time }; actor.say({ cues, duration, mood: how }); }, hush() { B.voice = null; actor?.stopSay(); },
    setClose(on) { want.close = on ? 1 : 0; }, setInsets(a, b) { want.inset = [a, b]; }, settle() { blend(9); now.fx[2] = 1; },
    /** coat: 'original' — свои цвета, id из COATS или '#rrggbb'. */
    setCoat(id) { const own = /^#[0-9a-f]{6}$/i.test(id), c = COATS.find((x) => x.id === id); if (!own && !c && id !== 'original') throw RangeError('Нет цвета ' + id); look.coat = id; if (id === 'original') return; const a = lin(own ? id : c.c[0]); want.coat = [a, own ? a.map((v) => v * .62) : lin(c.c[1])]; if (now.dyed < .01) now.coat = want.coat; },
    setScene(id) { const c = SCENES.find((x) => x.id === id); if (!c) throw RangeError('Нет фона ' + id); look.scene = id; want.scene = c; },
    /** Наряд: { head, neck, face, stickers } — id из каталога приложения. */
    wear(o) { Object.assign(look, o); hands.set(look.stickers); return dress(); },
    /** Игра: следит за точкой холста; мяч или пузырь его коснулся. */ gazeAt(x, y) { B.pointer = [clamp(x / canvas.clientWidth * 2.2 - 1.1, -.9, .9), clamp(.45 - y / canvas.clientHeight * 1.1, -.5, .5)]; B.pointerT = B.t; }, bump() { S.jolt.v[0] -= .9; S.ear.v[0] += 2; actor.poke('top'); },
    /** Тянется рукой к точке холста, без точки — опускает. Возвращает, где его кисти. */
    reachAt(x, y) { if (!hero || !VP || x === undefined) { grab.side = null; return []; } const u = canvas.clientWidth / width / pixel, mid = onScreen(joint('chest'))[0], side = grab.side && Math.abs(x - mid) < u * .07 ? grab.side : x < mid ? 'L' : 'R', s = onScreen(joint('arm' + side)), dx = (x - s[0]) * (side === 'L' ? -1 : 1), dy = s[1] - y, d = Math.hypot(dx, dy) / u; if (d > .82) { grab.side = null; return []; } grab.side = side; grab.a = Math.atan2(Math.max(dx, u * .02), -dy); if (d > .5 && dy > u * .3 && !B.air && B.crouch <= 0 && B.t - leaped > 1.8 && !LAB.reduced) { leaped = B.t; api.jump(); } const J = joint('hand' + side), E = joint('fore' + side); return [onScreen(J.map((v, i) => v + (v - E[i]) * .45))]; },
    swat() { swing = .22; S.jolt.v[0] += .5; },
    onStick() {}, get stickers() { return hands.saved(); },
    /** Режим наклеек: палец двигает наклейку, рядом с питомцем — поворачивает его. */ setSticking(on) { if (hands.on === on) return; hands.enable(on); B.stroke = B.drag = tap = null; if (!on) S.spin.t[0] = Math.round(S.spin.t[0] / (2 * Math.PI)) * 2 * Math.PI; },
    /** Что делают кнопки под питомцем. */ stick: { add: (id) => hands.add(id), size: (k) => hands.size(k), spin: (a) => hands.spin(a), remove: () => hands.remove(), around() { S.spin.t[0] = (Math.round(S.spin.t[0] / (Math.PI / 2)) + 1) * Math.PI / 2; } },
   
    async setHero(id) { api.wanted = id; const h = await fetchHero(id); if (api.wanted !== id) return; hero = h; worn = []; if (VP) hands.set(look.stickers, true); else pendingStick = true; actor = new Actor(id); if (mood) actor.setMood(mood); B.voice = null; G = h.G; g.init = false; for (const k of ['d1', 'd2', 'v1', 'v2', 'comb', 'slow']) g[k].fill(0); for (const f of feet) { f.off = [0, 0, 0]; f.t = 1; f.a = 0; } delete S.bL; delete S.bR; await dress().catch((e) => api.onItemError(e)); }, // без шляпы питомец всё равно выходит
    sim(t) { for (let i = 0; i < Math.round(t / HZ); i++) sim(HZ); }, setStroke(p, d, f) { B.stroke = p && { p, d, f }; }, prefetch: fetchHero, fps: 0 };
  let prev = 0, slow = 0;
  api.run = () => { const frame = (t) => { if (dead) return; if (!canvas.clientWidth) { prev = t; return requestAnimationFrame(frame); } const dt = Math.min(.05, (t - prev) / 1000); prev = t; acc += dt; let n = 0; while (acc >= HZ && n++ < 6) { sim(HZ); acc -= HZ; } if (n >= 6) acc = 0; blend(dt); draw(); api.fps = mix(api.fps, 1 / Math.max(dt, .001), .05); if (dt > .024) slow++; else slow = Math.max(0, slow - .5); if (slow > 40) { slow = 0; if (hero.hair && quality.share > .4) quality.share *= .8; else if (quality.scale > .7) quality.scale *= .88; } requestAnimationFrame(frame); }; requestAnimationFrame((t) => { prev = t; frame(t); }); };
  await api.setHero(first); sim(HZ); return api;
}
