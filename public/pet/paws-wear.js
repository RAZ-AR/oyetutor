// Гардероб зверей на скелете. Вещи сшиты на прежнего героя ростом 1 (art/frost), здесь их перегибают по телу питомца.
// Шляпы и очки сидят на кости головы, ленты и плащ — на скелете: веса берут у кожи под ними. Мех под вещью приминается.
import * as THREE from './vendor/three.module.js';
import { GLOWS, STICKERS } from '../pets.js';
import { sheet } from './stickers.js';

const V = (...a) => new THREE.Vector3(...a), sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
/** Посадка шляпы: [вбок, вверх, вперёд, размер, наклон вперёд, вбок]. */
const HAT = { default: [0, 1.15, .15, 1.30, -.10, 0], bow: [-.11, 1.08, .24, 1.35, -.05, .12], flower: [-.13, 1.08, .26, 1.5, .05, .12], headphones: [0, 1.13, .17, 1.52, 0, 0], crown: [0, 1.11, .20, 1.25, .08, 0] }; HAT['bow-blue'] = HAT['bow-yellow'] = HAT.bow;
const TALL = { wizard: .50, pirate: .26, crown: .18, cap: .16, adventurer: .16, detective: .16, bucket: .12, snapback: .12 }, NECK = .428, EYE = [.115, .736], LENS1 = 1.55;
const RING = { c: [0, .555, .185], n: [0, .93, .36], pad: .055, k: 1.35, front: [0, .47, .405], kf: 1.15 }, CAPE = { z: .03, pad: .085, k: 1.55 };
/** Вершина 16 байт: место и затенение, нормаль и блеск, цвет. */
function mesh(buf, base, p) {
  const v = new DataView(buf, base + p.v, p.n * 16), pos = new Float32Array(p.n * 3), nor = new Float32Array(p.n * 3), col = new Float32Array(p.n * 3), mat = new Float32Array(p.n), g = new THREE.BufferGeometry();
  for (let i = 0; i < p.n; i++) { const o = i * 16, P = (k) => v.getInt16(o + k * 2, true) / 32767 * 1.2, N = (k) => v.getInt8(o + 8 + k) / 127, ao = .45 + .55 * v.getInt16(o + 6, true) / 32767; pos.set([P(0), P(2), -P(1)], i * 3); nor.set([N(0), N(2), -N(1)], i * 3); mat[i] = N(3); for (let k = 0; k < 3; k++) col[i * 3 + k] = (v.getUint8(o + 12 + k) / 255) ** 2 * ao; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 1)); g.setIndex(new THREE.BufferAttribute(p.big ? new Uint32Array(buf.slice(base + p.i, base + p.i + p.ni * 4)) : new Uint16Array(buf.slice(base + p.i, base + p.i + p.ni * 2)), 1)); return g;
}
/** Блеск задан вершинами: ткань, кожа, лак, свечение, металл. swing — подвеска и плащ качаются. */
function material(alpha, swing) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1.1 }); if (alpha) { m.transparent = true; m.opacity = alpha; m.depthWrite = false; }
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat;varying float vMat;' + (swing ? 'attribute vec2 aHang;uniform vec2 uSwing;uniform float uTime;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=aMat;' + (swing ? 'transformed+=vec3(uSwing.x,abs(uSwing.y)*.35+.10*length(uSwing),uSwing.y)*aHang.x*.16;transformed.y+=aHang.y*(.008*sin(uTime*2.1+position.z*9.+position.x*4.)+.05*length(uSwing));' : '')); if (swing) Object.assign(s.uniforms, swing);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMat;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vMat>.9?.22:vMat>.4?.24:vMat>.15?.5:.88;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=step(.9,vMat);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vMat>.65&&vMat<.9)totalEmissiveRadiance+=vColor*.9;'); };
  m.customProgramCacheKey = () => 'zefir-item' + (swing ? 1 : 0); return m;
}
const pictures = {}, picture = (id) => pictures[id] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.scale(2.56, 2.56); x.translate(8, 8); x.scale(.84, .84); const p = STICKERS[id].map(([d, k]) => [new Path2D(d), k]); x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = x.fillStyle = '#fff'; x.stroke(p[0][0]); x.fill(p[0][0]); for (const [d, k] of p) { x.fillStyle = k; x.fill(d); } const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();

export function wardrobe({ grab, skin, meta, H, U, cast }) {
  const LENS = cast.lens ?? LENS1, pad = cast.fur ? 1 : .25, [hx, hy, hz] = cast.hat ?? [0, 0, 0];
  const swing = { uSwing: { value: new THREE.Vector2() }, uTime: U.uTime }, files = {}, sewn = {}; let job = 0, worn = [];
  // ---------- тело как карта: точки кожи и чьи они
  const names = skin.skeleton.bones.map((b) => b.name.replace(/[._]/g, '')), p = skin.geometry.attributes.position, nr = skin.geometry.attributes.normal, si = skin.geometry.attributes.skinIndex, sw = skin.geometry.attributes.skinWeight, pts = [];
  for (let i = 0; i < p.count; i++) { let limb = 0, head = 0, tail = 0, ear = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), n = names[si.getComponent(i, k)]; if (!w) continue; if (/^(arm|fore|hand|thigh|shin|foot|wing)/.test(n)) limb += w; else if (/^ear/.test(n)) ear += w; else if (/^tail/.test(n)) tail += w; if (/^(head|ear)/.test(n)) head += w; } pts.push({ i, x: p.getX(i), y: p.getY(i), z: p.getZ(i), n: [nr.getX(i), nr.getY(i), nr.getZ(i)], limb, head, tail, ear }); }
  const body = pts.filter((q) => q.limb < .35 && q.head < .6 && q.tail < .6), near = (x, y, z, from = body) => { let b = null, d = 9; for (const q of from) { const k = (q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2; if (k < d) { d = k; b = q; } } return b; };
  /** Радиусы сечения по углу, без провалов и изломов. */
  const slice = (n, keep, polar) => { const R = new Float32Array(n); for (const q of body) { if (!keep(q)) continue; const [a, d] = polar(q), i = ((Math.round(a / 6.2832 * n) % n) + n) % n; R[i] = Math.max(R[i], d); } for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (!R[i]) R[i] = Math.max(R[(i + 1) % n], R[(i + n - 1) % n]) * .995; for (let k = 0; k < 4; k++) { const c = R.slice(); for (let i = 0; i < n; i++) R[i] = (c[(i + 1) % n] + c[(i + n - 1) % n] + 2 * c[i]) / 4; } return (a) => { const f = ((a / 6.2832 * n) % n + n) % n, i = Math.floor(f), t = f - i; return R[i] * (1 - t) + R[(i + 1) % n] * t; }; };
  /** Одеть на скелет. hold — кости для всей вещи, иначе у каждой точки свои, как у кожи рядом. */
  function onBones(g, mat, hang, hold) {
    const q = g.attributes.position, n = q.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), cell = new Map(); g.computeVertexNormals();
    for (let i = 0; i < n; i++) { let h = hold?.(i); if (!h) { const k = [q.getX(i), q.getY(i), q.getZ(i)].map((v) => Math.round(v * 16) / 16), id = k.join(); h = cell.get(id); if (!h) { const s = near(...k); cell.set(id, h = [0, 1, 2, 3].map((j) => [si.getComponent(s.i, j), sw.getComponent(s.i, j)])); } } h.forEach(([b, w], j) => { I[i * 4 + j] = b; W[i * 4 + j] = w; }); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.setAttribute('aHang', new THREE.BufferAttribute(hang ?? new Float32Array(n * 2), 2)); const m = new THREE.SkinnedMesh(g, mat); m.bind(skin.skeleton, skin.bindMatrix); return m;
  }
  const at = (o) => Object.entries(o).map(([n, w]) => [names.indexOf(n), w]);

  /** Шарф, медаль, галстук: кольцо вокруг шеи, а что спереди — висит на груди. */
  function neck(geos, alphas) {
    const C = V(...RING.c), N = V(...RING.n).normalize(), Rt = V(1, 0, 0), Up = N.clone().cross(Rt).normalize(); if (Up.y > 0) Up.negate(); const t = V(), rel = (o) => t.set(o.x, o.y, o.z).sub(C); // Up здесь — назад и вниз: угол 0 смотрит вперёд
    const Fw = Rt.clone().cross(N).normalize(); if (Fw.z < 0) Fw.negate(); const cut = slice(48, (o) => o.limb < .2 && o.head < .5 && Math.abs(rel(o).dot(N)) < .06, (o) => { rel(o); const a = t.dot(Rt), b = t.dot(Fw); return [Math.atan2(a, b), Math.hypot(a, b)]; });
    let inner = new Float32Array(24).fill(9); for (const g of geos) { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { if (Math.abs(q.getY(i) - NECK) > .06) continue; const x = q.getX(i), z = q.getZ(i), k = ((Math.round(Math.atan2(x, z) / 6.2832 * 24) % 24) + 24) % 24; inner[k] = Math.min(inner[k], Math.hypot(x, z)); } }
    for (let k = 0; k < 24; k++) for (let i = 0; i < 24; i++) if (inner[i] > 8) inner[i] = Math.min(inner[(i + 1) % 24], inner[(i + 23) % 24]); inner = inner.map((v) => (v > 8 ? .19 : v)); for (let k = 0; k < 3; k++) inner = inner.map((v, i) => (inner[(i + 1) % 24] + 2 * v + inner[(i + 23) % 24]) / 4);
    const in0 = (a) => { const u = ((a / 6.2832 * 24) % 24 + 24) % 24, i = Math.floor(u), k = u - i; return inner[i] * (1 - k) + inner[(i + 1) % 24] * k; }, front = V(...RING.front), fr = V(), rg = V(), o = V(), hold = at({ chest: .45, neck1: .55 });
    return geos.map((g, j) => { const q = g.attributes.position, hang = new Float32Array(q.count * 2); for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i) - NECK, z = q.getZ(i), a = Math.atan2(x, z), rho = Math.hypot(x, z), r = cut(a) + RING.pad * pad + Math.max(-.02, rho - in0(a)) * RING.k, k = z > 0 ? Math.max(1 - sm(.28, 1.15, Math.abs(a)), sm(-.07, -.13, y)) : 0;
      rg.copy(C).addScaledVector(Rt, Math.sin(a) * r).addScaledVector(Fw, Math.cos(a) * r).addScaledVector(N, y * RING.k); fr.copy(front).add(o.set(x * RING.kf, y * RING.kf, (z - .20) * RING.kf)); rg.lerp(fr, k); q.setXYZ(i, rg.x, rg.y, rg.z); hang[i * 2] = k * sm(0, -.22, y); } return onBones(g, material(alphas[j], swing), hang, () => hold); });
  }
  /** Плащ лежит на спине и свисает по бокам. */
  function cape(geos, alphas) {
    const cy = .42, nz = 14, z1 = CAPE.z + .15, z0 = -.62, rows = Array.from({ length: nz }, (_, j) => { const z = z0 + (z1 - z0) * j / (nz - 1); return slice(36, (o) => Math.abs(o.z - z) < .075, (o) => [Math.atan2(o.x, o.y - cy), Math.hypot(o.x, o.y - cy)]); }), rad = (a, z) => { const u = Math.max(0, Math.min(nz - 1.001, (z - z0) / (z1 - z0) * (nz - 1))), j = Math.floor(u); return mix(rows[j](a), rows[j + 1](a), u - j); };
    return geos.map((g, j) => { const q = g.attributes.position, hang = new Float32Array(q.count * 2); for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), s = Math.max(0, NECK + .03 - y), z = CAPE.z - s * CAPE.k, raw = x * 1.9 * (1 - .15 * sm(0, .4, s)) / .48, a = Math.max(-1.25, Math.min(1.25, raw)), r = rad(a, z) + CAPE.pad * pad + Math.max(0, Math.min(.05, -q.getZ(i) - .2)) * .8; q.setXYZ(i, Math.sin(a) * r, cy + Math.cos(a) * r - Math.max(0, Math.abs(raw) - 1.25) * .45, z); hang[i * 2 + 1] = sm(.02, .35, s); hang[i * 2] = .35 * sm(.05, .4, s); } return onBones(g, material(alphas[j], swing), hang); });
  }
  /** Очки и маски: дуга по мордочке, каждая линза против своего глаза. */
  function face(geos) {
    const e = meta.eyes.map((q) => ({ c: V(...q.c), r: q.r, d: V(...q.dir) })).sort((a, b) => b.c.x - a.c.x), F = V(0, 0, 1), fr = e.map((q) => q.c.clone().addScaledVector(q.d.clone().lerp(F, .35).normalize(), q.r)), M = fr[0].clone().add(fr[1]).multiplyScalar(.5), half = fr[0].x - M.x, yaw = .42, Rb = half / Math.sin(yaw), S = Rb * yaw, P = V(), O = V();
    const put = (x, y, z) => { const a = Math.abs(x), t = Math.sign(x) * (a < .04 ? a / .04 * (S - .075 * LENS) : S + (a - EYE[0]) * LENS), th = t / Rb, d = (z - .245) * LENS; O.set(Math.sin(th), 0, Math.cos(th)); P.copy(M).add(V(Rb * Math.sin(th), (y - EYE[1]) * LENS + .005, Rb * (Math.cos(th) - 1) + .045)).addScaledVector(O, Math.max(d, -.10)); if (d < -.10) P.z += d + .10; return P; };
    return { keep: fr.map((q) => new THREE.Vector4(q.x, q.y, q.z, .19)), geos: geos.map((g) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { put(q.getX(i), q.getY(i), q.getZ(i)); q.setXYZ(i, P.x, P.y, P.z); } g.computeVertexNormals(); return g; }) };
  }
  const load = (id) => files[id] ??= grab(`items/paws/${id}.bin.gz`).then((buf) => { const n = new Uint32Array(buf, 0, 1)[0]; return { buf, n, head: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) }; }, (e) => { delete files[id]; throw e; });
  const sew = (id, slot) => sewn[id] ??= load(id).then(({ buf, n, head }) => {
    const raw = head.parts.map((q) => mesh(buf, 4 + n, q)), alphas = head.parts.map((q) => q.alpha), g = new THREE.Group(); let list, keep = [], home = H;
    if (slot === 'neck') { list = id === 'cape' ? cape(raw, alphas) : neck(raw, alphas); home = skin.parent; keep = id === 'cape' ? [[0, .60, -.06, .16], [0, .60, -.26, .17], [0, .58, -.44, .16]].map((q) => new THREE.Vector4(...q)) : [[0, .55, .30, .17], [-.12, .56, .17, .12], [.12, .56, .17, .12], [0, .44, .40, .13]].map((q) => new THREE.Vector4(...q)); }
    else if (slot === 'face') { const f = face(raw); keep = f.keep; list = f.geos.map((q, i) => new THREE.Mesh(q, material(alphas[i]))); }
    else { const f = HAT[id] ?? HAT.default, k = f[3] * (cast.hatSize ?? 1); list = raw.map((q, i) => new THREE.Mesh(q, material(alphas[i]))); g.scale.setScalar(k); g.rotation.set(f[4], 0, f[5]); g.position.set(f[0] + hx, f[1] + hy, f[2] + hz).add(V(0, -.925 * k, 0).applyEuler(g.rotation)); if (!/bow|flower|headphones/.test(id)) keep = [new THREE.Vector4(f[0], f[1], f[2], .24)]; else if (id !== 'headphones') keep = [new THREE.Vector4(f[0], f[1], f[2], .10)]; }
    list.forEach((m, i) => { m.castShadow = !alphas[i]; m.receiveShadow = true; m.frustumCulled = false; if (alphas[i]) m.renderOrder = 7; g.add(m); }); return { g, keep, home, top: slot === 'head' ? TALL[id] ?? .05 : 0 }; }).catch((e) => { delete sewn[id]; throw e; });
  /** Наклейка лежит поверх примятого меха. Лист строим заново, когда её передвинули. */
  function patch(s, size, axes) {
    const q = sheet(flat, s, axes, size, cast.fur ? .055 : .012), g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', q.pos, 3], ['normal', q.nor, 3], ['uv', q.uv, 2], ['skinIndex', q.bones, 4], ['skinWeight', q.weights, 4]]) g.setAttribute(n, new THREE.BufferAttribute(a, k)); g.setIndex(new THREE.BufferAttribute(q.idx, 1));
    if (s.node) { s.node.geometry.dispose(); s.node.geometry = g; s.mid.value.set(...s.p); return; }
    const mat = new THREE.MeshPhysicalMaterial({ map: picture(s.id), alphaTest: .5, side: THREE.DoubleSide, roughness: .4, clearcoat: .6, envMapIntensity: .5 }); if (GLOWS.has(s.id)) { mat.emissiveMap = mat.map; mat.emissive = new THREE.Color(0xffffff); } s.mid = { value: V(...s.p) }; s.grow = { value: s.pop };
    mat.onBeforeCompile = (o) => { o.uniforms.uMid = s.mid; o.uniforms.uGrow = s.grow; o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uMid;uniform float uGrow;varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=uMid+(transformed-uMid)*uGrow;vRest=transformed;'); o.uniforms.uEye = U.uEye; o.uniforms.uNose = U.uNose; o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;uniform vec4 uEye[2];uniform vec3 uNose;').replace('#include <map_fragment>', '#include <map_fragment>\nif(vRest.z>.3){if(length(vRest.xy-uEye[0].xy)<uEye[0].w*1.02||length(vRest.xy-uEye[1].xy)<uEye[1].w*1.02||length((vRest.xy-uNose.xy)*vec2(13.,19.))<1.||length((vRest.xy-uNose.xy+vec2(0.,.085))*vec2(9.5,18.))<1.)discard;}'); }; mat.customProgramCacheKey = () => 'zefir-sticker'; const m = s.node = new THREE.SkinnedMesh(g, mat); m.bind(skin.skeleton, skin.bindMatrix); m.frustumCulled = false; m.receiveShadow = true;
  }
  const flat = { pos: p.array, nor: nr.array, idx: skin.geometry.index.array, bones: new Uint8Array(si.array), weights: sw.array }; let keeps = [], shown = [];
  const press = () => { const k = keeps.concat(shown.map((s) => new THREE.Vector4(...s.p, s.size * .85))).slice(0, U.uKeep.value.length); k.forEach((v, i) => U.uKeep.value[i].copy(v)); U.uKeeps.value = k.length; };
  const turn = { x: 0, v: 0 }, fwd = { x: 0, v: 0 }, sway = (s, to, h) => { s.v += ((to - s.x) * 110 - s.v * 7) * h; s.x += s.v * h; return s.x; };
  return {
    top: 0,
    async dress(look) { const mine = ++job, got = await Promise.all((cast.round ? ['head', 'face'] : ['head', 'neck', 'face']).filter((s) => look[s]).map((s) => sew(look[s], s))); if (mine !== job) return; for (const w of worn) w.g.removeFromParent(); worn = got; for (const w of worn) w.home.add(w.g); this.top = Math.max(0, ...worn.map((w) => w.top)); keeps = worn.flatMap((w) => w.keep); press(); },
    /** Кожа в покое для пальца. */ flat,
    /** list — наклейки из stickers.js, unit — мерка, axes — их оси, glow — как сильно светятся. */
    stickers(list, unit, axes, glow) { for (const s of shown) if (!list.includes(s)) { s.node?.removeFromParent(); s.node?.geometry.dispose(); s.node?.material.dispose(); } let fresh = shown.length !== list.length || shown.some((s, i) => s !== list[i]); for (const s of list) { if (s.dirty || !s.node) { s.dirty = false; fresh = true; patch(s, s.size = s.s * unit, axes(s)); if (!s.node.parent) skin.parent.add(s.node); } s.grow.value = s.pop; if (s.node.material.emissiveMap) s.node.material.emissiveIntensity = glow; } if (fresh) { shown = [...list]; press(); } },
    tick(t, h, { turn: w, go }) { swing.uSwing.value.set(sway(turn, -w * .18, h), sway(fwd, -go * .5, h)); },
  };
}
