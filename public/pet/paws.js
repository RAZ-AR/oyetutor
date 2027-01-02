// Звери на скелете: Зефир и Тинто. Кто чем отличается — paws-cast.js, вид — paws-look.js, движение — mover.js, вещи — paws-wear.js.
// Здесь характер: чем занят, что чувствует, как слушает и говорит. Ребёнок важнее игры: заговорили — бросает всё, подходит и садится.
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { backdrop } from './backdrop.js';
import { clamp, createMover, rnd, spring, wrap } from './mover.js';
import { COATS as DYES, SCENES } from './themes.js';
import { CAST } from './paws-cast.js';
import { around } from './paws-around.js';
import { createLook } from './paws-look.js';
import { wardrobe } from './paws-wear.js';
import { STICKERS } from '../pets.js';
import { createStickers } from './stickers.js';

/**
 * Чувства. open, smile, oo — рот; brow, cheek — брови и щёки; lid, low — веки сверху и снизу; sad — веко к виску вниз (меньше нуля — сердито);
 * pupil — зрачок; blush — румянец; ear (+ вверх), odd — левое ухо выше; tail (+ вниз), wag — хвост; pitch (+ нос вниз), roll — голова; look — взгляд мимо; coat — окрас.
 */
const CALM = { open: 0, smile: .42, oo: 0, brow: .1, cheek: .06, lid: .06, low: .05, sad: 0, pupil: .56, blush: .28, ear: 0, odd: 0, tail: 0, wag: .25, pitch: 0, roll: 0, look: null, coat: 'cream' };
const FEEL = {
  calm: {}, wave: { smile: 1, open: .28, low: .42, lid: .03, sad: .15, blush: .5, ear: .5, wag: 1 },
  joy: { smile: 1, open: .42, low: .62, lid: .02, sad: .2, pupil: .64, blush: .6, ear: .55, wag: 1.4, tail: -.3, coat: 'peach' },
  laugh: { smile: 1, open: .62, low: 1.22, lid: .58, sad: .1, blush: .75, ear: .2, wag: 1.2, pitch: -.06, coat: 'lemon' },
  love: { smile: .95, lid: .16, sad: .4, low: .62, pupil: .72, blush: .9, ear: -.15, wag: .7, roll: .14, coat: 'rose' },
  gotit: { smile: 1, open: .35, brow: .9, lid: 0, pupil: .64, blush: .45, ear: 1, wag: 1.1, tail: -.3, coat: 'mint' },
  proud: { smile: .8, lid: .22, sad: .3, low: .5, pitch: -.15, blush: .4, ear: .6, wag: .5, tail: -.35, coat: 'lemon' },
  listen: { smile: .3, brow: .55, lid: 0, pupil: .66, ear: 1, wag: .35 },
  think: { smile: .02, brow: .35, lid: .22, oo: .16, ear: .1, odd: .5, wag: .15, roll: .10, look: [.55, -.30], coat: 'lilac' },
  confused: { smile: -.1, brow: .55, oo: .14, open: .06, lid: .05, sad: .25, ear: -.1, odd: .9, wag: .1, roll: .24 },
  surprised: { smile: 0, open: .38, oo: .7, brow: 1, lid: 0, pupil: .38, blush: .3, ear: 1, wag: 0, pitch: -.08, coat: 'sky' },
  shy: { smile: .5, lid: .20, sad: .5, low: .35, blush: 1, ear: -.5, wag: .35, pitch: .14, look: [-.45, .22], coat: 'rose' },
  sad: { smile: -.45, lid: .34, sad: .75, brow: .55, pupil: .68, blush: .15, ear: -1, tail: .5, wag: 0, pitch: .18, coat: 'sky' },
  worried: { smile: -.25, open: .10, lid: .08, sad: .6, brow: .9, pupil: .46, blush: .15, ear: -.7, tail: .35, wag: 0, pitch: .05, coat: 'lilac' },
  angry: { smile: -.35, lid: .34, sad: -.7, cheek: .7, blush: .45, ear: -.75, wag: 1.6, pitch: .06, look: [.6, 0], coat: 'peach' },
  sleepy: { smile: .25, lid: .74, sad: .25, blush: .3, ear: -.4, wag: 0, pitch: .08, coat: 'lilac' },
  play: { smile: .7, open: .12, lid: 0, pupil: .74, ear: .7, wag: .9, blush: .4 },
};
const FOV = 28, TAN = Math.tan(FOV * Math.PI / 360), V = (...a) => new THREE.Vector3(...a), pick = (a) => a[Math.floor(Math.random() * a.length)];

/** canvas, папка моделей, hero — имя из CAST: у каждого зверя свой движок. lost — графика остановилась, после возврата start вызывают заново. onProgress — доля загрузки. */
export async function start(canvas, base, hero, lost = () => {}, onProgress = () => {}) {
  const cast = CAST[hero], OWN = cast.coats, HIGH = cast.high, HEAD_TOP = cast.top, { U, plush, fur, hide, membrane, ball: eyeball, lid } = createLook();
  let WIDE = cast.wide;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, off = new AbortController(), on = { signal: off.signal }; let dead = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: /shot/.test(location.hash) });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; renderer.setAnimationLoop(null); off.abort(); renderer.dispose(); lost(Error('Графика остановилась')); }, on);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .82; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(new THREE.Color(getComputedStyle(canvas).backgroundColor)); renderer.clear();
  let sharp = Math.min(devicePixelRatio || 1, 2);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .3, 60), back = backdrop(camera); scene.add(back.mesh);
  const key = new THREE.DirectionalLight(0xfff0dd, 3.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.9, bottom: -1.6, near: .5, far: 10 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight(0xbfd8ff, 1.5), sky = new THREE.HemisphereLight(0xdff3ff, 0x6fb3bf, .9); rim.position.set(-3.5, 2.2, -2.2); scene.add(key, key.target, rim, sky);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.ShadowMaterial({ color: 0x0b3340, opacity: .40 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  { // комната, которую отражают глаза и вещи
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9fc8f0'); g.addColorStop(.48, '#fff6e6'); g.addColorStop(.54, '#6f9aa6'); g.addColorStop(1, '#3f6672'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); x.fillStyle = '#fff'; x.fillRect(90, 30, 80, 60); x.fillRect(330, 44, 50, 44);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); }

  // ---------- загрузка
  const SIZE = Object.fromEntries(cast.files.map((f, i) => [f, cast.bytes[i]])), TOTAL = cast.bytes.reduce((a, b) => a + b), got = {};
  const grab = async (file) => {
    const res = await fetch(base + file); if (!res.ok) throw Error('Не загрузился ' + file); const parts = [], r = res.body.getReader(); let n = 0;
    for (let c; !(c = await r.read()).done;) { parts.push(c.value); n += c.value.length; if (SIZE[file]) { got[file] = Math.min(SIZE[file], n); onProgress(Math.min(1, Object.values(got).reduce((a, b) => a + b, 0) / TOTAL)); } }
    const raw = await new Blob(parts).arrayBuffer(), h = new Uint8Array(raw, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw; };
  const [meta, glb, hair] = await Promise.all([fetch(base + hero + '/body.json').then((r) => { if (!r.ok) throw Error('Не загрузился body.json'); return r.json(); }), ...cast.files.map(grab)]);
  const gltf = await new GLTFLoader().parseAsync(glb, ''), M = createMover({ gltf, meta, camera, calm }), { S, P, L, bone } = M; scene.add(M.body);

  // ---------- тело, мех, глаза
  U.uShM.value = key.shadow.matrix; U.uNose.value.set(...meta.nose); meta.cheeks.forEach((c, i) => U.uCheek.value[i].set(...c)); meta.eyes.forEach((e, i) => U.uEye.value[i].set(...e.c, e.r)); U.uWave.value = 9; U.uNoseOn.value = cast.beak ? 0 : 1; U.uSkin.value.setRGB(...(cast.skin ?? [1, 1, 1]));
  const morph = []; let skin, wings = null; gltf.scene.traverse((o) => { if (!o.isMesh) return; if (o.morphTargetDictionary) morph.push(o); const k = o.material.name.split('.')[0]; if (k === 'skin') skin = o;
    else if (k === 'mouth') { const uv = o.geometry.attributes.uv, c = new Float32Array(uv.count * 3); for (let i = 0; i < uv.count; i++) { const v = uv.getY(i), e = Math.min(v, 1 - v), q = Math.exp(-Math.max(0, e - .02) * 9); c.set([.10 + .50 * q, .012 + .10 * q, .03 + .13 * q], i * 3); } o.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); }
    else if (k === 'wing') wings = o;
    else if (k === 'dark') o.material = new THREE.MeshBasicMaterial({ color: 0x4a1420 });
    else if (k === 'beak') { o.material = new THREE.MeshPhysicalMaterial({ color: cast.beak, roughness: .38, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .5 }); o.castShadow = true; }
    else o.material = new THREE.MeshPhysicalMaterial(k === 'tongue' ? { color: 0xf08a94, roughness: .45, clearcoat: .6, clearcoatRoughness: .3, envMapIntensity: .3 } : { color: 0xfffaf0, roughness: .3, clearcoat: .5, envMapIntensity: .4 }); });
  skin.castShadow = true; skin.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const names = skin.skeleton.bones.map((b) => b.name.replace(/[._]/g, '')), order = meta.joints.map((j) => names.indexOf(j.replace('.', ''))), short = cast.fur ? plush(skin) : hide(skin), long = cast.fur ? fur(hair, meta.hair, skin, meta, order) : { userData: { quality() {} } }; skin.parent.add(short); if (wings) { wings.visible = false; skin.parent.add(membrane(wings)); } if (cast.fur) skin.parent.add(long);
  // глаза, веки, усы и шляпы живут на кости головы, но заданы в позе покоя
  const H = new THREE.Group(); H.matrixAutoUpdate = false; H.matrix.copy(skin.skeleton.boneInverses[names.indexOf('head')]); bone.head.add(H);
  const Up = V(0, 1, 0), O0 = V(), eyes = meta.eyes.map((e) => { const at = new THREE.Group(), dir = V(...e.dir), m4 = new THREE.Matrix4(); at.position.set(...e.c); at.quaternion.setFromRotationMatrix(m4.lookAt(dir, O0, Up)); const aim = new THREE.Group(), fwd = dir.clone().multiplyScalar(.7).add(V(0, .02, .7)).normalize(); aim.quaternion.copy(at.quaternion).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(fwd, O0, Up)));
    const b = new THREE.Mesh(new THREE.SphereGeometry(e.r, 48, 32), eyeball()); aim.add(b); const up = lid(e.r * (cast.fur ? 1.04 : 1.085), .10, !!cast.fur), low = lid(e.r * (cast.fur ? 1.03 : 1.075), .07, !!cast.fur), tilt = new THREE.Group(); tilt.add(up, low); at.add(aim, tilt); H.add(at); return { b, up, low, tilt, s: Math.sign(e.dir[0]) || 1 }; });
  if (cast.whiskers) { const mat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, transparent: true, opacity: .8, roughness: .4, side: THREE.DoubleSide }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const y = meta.nose[1] - .045 - (i % 3) * .016, x = s * (.070 + .012 * (i >> 1)), z = meta.nose[2] - .030 - .010 * (i >> 1), l = .22 - .02 * (i % 3), c = new THREE.QuadraticBezierCurve3(V(x, y, z), V(x + s * l * .55, y - .02 + .025 * (1 - i % 3), z + .02), V(x + s * l, y - .07 + .04 * (1 - i % 3), z - .09)), w = new THREE.Mesh(new THREE.TubeGeometry(c, 12, .0013, 4), mat); w.renderOrder = 5; H.add(w); } }
  const wear = wardrobe({ grab, skin, meta, H, U, cast }), halo = cast.round ? around({ scene, grab, size: cast.round, state: () => ({ at: new THREE.Vector3(S.x, 0, S.z), top: at('top'), hand: bone.handL.getWorldPosition(new THREE.Vector3()), hidden: S.pose === 'lie' }) }) : null, ringing = () => halo?.set(look.neck);

  // ---------- наклейки пальцем: питомец стоит смирно и поворачивается за пальцем
  const UN = cast.units ?? [.5, .66, .62], view = new THREE.Matrix4(), UNIT = .58, hands = createStickers(canvas, { ids: Object.keys(STICKERS), skin: () => wear.flat, up: [0, 1, 0], front: [0, 0, 1], unit: UNIT, ring: true, view: () => -(held ?? S.face ?? S.yaw), to: ([x, y, z]) => [x * UN[0], y * UN[1], z * UN[2]], from: ([x, y, z]) => [x / UN[0], y / UN[1], z / UN[2]],
    spots: () => (cast.behind && Math.cos(held ?? S.face ?? S.yaw) < 0 ? cast.behind : cast.spots) ?? [[0, .36], [-.12, .44], [.12, .44], [0, 1.06], [-.2, .74], [.2, .74], [-.34, 1.24], [.34, 1.24], [-.1, .28], [.1, .28]], mats: () => skin.skeleton.bones.map((b, i) => view.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(b.matrixWorld).multiply(skin.skeleton.boneInverses[i]).multiply(skin.bindMatrix).toArray()),
    turn(a) { M.S.yaw += a; held = null; }, feel() { stroke = .7; M.flick(2); }, gaze(x, y) { M.ptr.x = x / canvas.clientWidth * 2 - 1; M.ptr.y = 1 - y / canvas.clientHeight * 2; M.ptr.t = T; }, tell(l, one) { look.stickers = l; api.onStick(l, one); } }); let held = null;
  /** Стоит боком, как поставили. held — куда повернуться по кнопке. */
  function* still() { yield* M.go(0, .1, { tol: .2, max: 4 }); yield* M.face(toCam, 2); for (;;) { if (held !== null) { const a = held; held = null; S.face = a; for (let t = 0; t < 4 && held === null && Math.abs(wrap(a - S.yaw)) > .14; t += dt) yield; S.face = null; } yield; } }

  // ---------- окрас: новый цвет бежит волной от носа к хвосту
  const look = { coat: 'original', scene: 'sky', head: null, neck: null, face: null, stickers: [] }; let coat = '', waiting = null;
  const mixed = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k), dye = (id) => { if (OWN[id]) return OWN[id]; if (id.startsWith('scene ')) return cast.scene[id.slice(6)]; const own = /^#/.test(id), c = own ? [id, id] : DYES.find((x) => x.id === id).c, i = own ? 0 : DYES.findIndex((x) => x.id === id); if (cast.wild) { const a = mixed(c[0], c[1], .45), h = {}; a.getHSL(h); const t = (dh, s, l) => new THREE.Color().setHSL((h.h + dh + 1) % 1, clamp(s, 0, 1), l); return [t(0, Math.max(h.s, .25) * 1.05, .48), t(.04, h.s * .8 + .15, .13), t(.02, .9, .80), 0, t(.45, .85, .60)]; } return [mixed(c[0], '#ffffff', .12), mixed(c[0], c[1], .55), c[1], i % 3]; }; // дикому зверю к выбранному цвету подбираем тёмный узор и контрастный второй
  function paint(id, fast) { if (id === coat) { waiting = null; return; } if (!fast && U.uWave.value < 1.5) { waiting = id; return; } coat = id; waiting = null; const d = dye(id); ['uA', 'uB', 'uC', 'uD'].forEach((k, j) => { U[k].value[0].copy(U[k].value[1]); U[k].value[1].set(d[j > 2 ? 4 : j] ?? d[2]); if (fast) U[k].value[0].copy(U[k].value[1]); }); U.uKind.value.set(fast ? d[3] : U.uKind.value.y, d[3]); U.uWave.value = fast ? 9 : -.85; }
  const recolor = (fast) => paint(look.coat === 'original' ? FEEL[mood].coat ?? (cast.scene ? 'scene ' + look.scene : 'cream') : look.coat, fast);

  // ---------- состояние
  let mood = 'calm', T = 0, dt = 0, speech = null, level = 0, close = false, lamp = 0, inset = [0, 0], insetTo = [0, 0], zoom = 1, fast = true, said = null, px = 200, hat = 0, tap = null, stroke = 0, fluffT = -9, blinkAt = 1.5, started = false; const sp2 = (hz, z) => { const s = { x: 0, v: 0, to(t, h) { const n = Math.ceil(h / .012), q = spring(hz, z); for (let i = 0; i < n; i++) { q.x = s.x; q.v = s.v; q.to(t, h / n); s.x = q.x; s.v = q.v; } return s.x; } }; return s; };
  const F = {}, HZ = { open: 2.6, oo: 2.6, lid: 3, pupil: 1.4, blush: .9, sad: 1.6, brow: 2, smile: 1.8 }; for (const k in CALM) if (typeof CALM[k] === 'number') { F[k] = sp2(HZ[k] ?? 1.5, .85); F[k].x = CALM[k]; }
  const puff = sp2(1.7, .32), drag = [sp2(2, .35), sp2(2.4, .35), sp2(2, .35)], blinkS = sp2(8, .95), yawn = sp2(1.2, 1); let yawnT = 0, was = null, gaze = null, bounce = 0;
  /** Вдох, шерсть прижалась — и дыбом, потом мягко опала. */
  const tone = new THREE.Color(), fluff = () => { fluffT = T; M.flick(3.5); if (!cast.fur && U.uWave.value > 1.5) { for (const k of ['uA', 'uB', 'uC', 'uD']) U[k].value[0].copy(U[k].value[1]); U.uKind.value.x = U.uKind.value.y; U.uWave.value = -.85; } }; // без меха по чешуе пробегает радужная волна
  const half = () => Math.max(.12, canvas.clientWidth / 2 / px - .85), { wait, go, face, pose, once, toCam } = M;
  const front = function* (side = 0) { if (Math.hypot(S.x, S.z - .1) > .4) yield* go(0, .1, { tol: .2 }); yield* face(() => toCam() + side); }, seat = function* () { if (S.pose !== 'sit') { yield* front(.12); yield* pose('sit'); } else if (Math.abs(wrap(toCam() + .12 - S.yaw)) > .6) { yield* front(.12); yield* pose('sit'); } };
  const nods = function* (n = 2, k = .14) { for (let i = 0; i < n; i++) { P.nod = k; yield* wait(.22); P.nod = 0; yield* wait(.26); } };

  // ---------- игрушки: простые, живут на сцене, пока идёт игра
  const toys = new Set(), drop = (o) => { if (!toys.delete(o)) return; scene.remove(o); o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); }, clear = () => { for (const o of [...toys]) drop(o); gaze = null; }, put = (o, tick) => { o.userData.tick = tick; toys.add(o); scene.add(o); return o; };
  const at = (k) => { const v = V(); (k === 'top' ? v.set(0, HEAD_TOP + .07, .16) : v.set(...meta.nose).add(V(0, .03, .03))).applyMatrix4(H.matrixWorld); return v; }, mouth = () => (H.updateWorldMatrix(true, false), V(0, meta.nose[1] + (cast.nose ?? -.105), meta.nose[2] + .06).applyMatrix4(H.matrixWorld)), watch = (o) => { gaze = typeof o === 'function' ? o : () => o.position; };
  function toyBall(r = .15) {
    const g = new THREE.Group(), a = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), new THREE.MeshPhysicalMaterial({ color: pick([0xff7a6b, 0x5fa8ff, 0xffc24d]), roughness: .45, clearcoat: .6 })), b = new THREE.Mesh(new THREE.TorusGeometry(r * .985, .016, 10, 48), new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: .5 })); a.castShadow = true; g.add(a, b); const q = { o: g, v: V(), r, free: false }, ax = V(), turn = new THREE.Quaternion();
    put(g, () => { if (q.held || q.carry) { q.grip = q.carry ? Math.min(1, (q.grip ?? 0) + dt * 5) : 0; g.position.lerp(q.held ? q.to : mouth(), q.held ? 1 - Math.exp(-dt * 26) : q.grip ** 2); q.v.set(0, 0, 0); return; } q.v.y -= 6 * dt; q.v.x *= Math.exp(-dt * .55); q.v.z *= Math.exp(-dt * .55); g.position.addScaledVector(q.v, dt); if (g.position.y < r) { g.position.y = r; q.v.y = Math.abs(q.v.y) > .5 ? -q.v.y * .5 : 0; }
      const c = Math.cos(S.yaw), s = Math.sin(S.yaw), dx = g.position.x - S.x, dz = g.position.z - S.z, u = clamp(dx * s + dz * c, -.35, .28), nx = dx - s * u, nz = dz - c * u, l = Math.hypot(nx, nz) || 1, pen = .22 + r - l; if (pen > 0) { g.position.x += nx / l * pen; g.position.z += nz / l * pen; const k = (q.v.x * nx + q.v.z * nz) / l; if (k < 0) { q.v.x -= nx / l * k * 1.4; q.v.z -= nz / l * k * 1.4; } } // тело не пускает мяч сквозь себя
      if (!q.free) { const w = half() + .55; if (Math.abs(g.position.x) > w) { g.position.x = Math.sign(g.position.x) * w; q.v.x *= -.6; } if (g.position.z > .95) { g.position.z = .95; q.v.z *= -.6; } if (g.position.z < -1.1) { g.position.z = -1.1; q.v.z *= -.6; } }
      const sp = Math.hypot(q.v.x, q.v.z); if (sp > .01) { ax.set(q.v.z / sp, 0, -q.v.x / sp); g.quaternion.premultiply(turn.setFromAxisAngle(ax, sp * dt / r)); } }); return q; }
  function toyButterfly() {
    const g = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(0, .01); sh.bezierCurveTo(.03, .11, .13, .13, .13, .06); sh.bezierCurveTo(.13, .02, .06, .0, .03, 0); sh.bezierCurveTo(.09, -.01, .10, -.07, .06, -.08); sh.bezierCurveTo(.03, -.085, .01, -.04, 0, -.01); const geo = new THREE.ShapeGeometry(sh, 10), mat = new THREE.MeshStandardMaterial({ color: pick([0x7f9dff, 0xff9fcf, 0xffc25a]), emissive: 0x8a90b0, side: THREE.DoubleSide, roughness: .6 }), w = [1, -1].map((s) => { const p = new THREE.Group(), m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.scale.x = s; p.add(m); g.add(p); return p; }), b = new THREE.Mesh(new THREE.CapsuleGeometry(.007, .08, 4, 8), new THREE.MeshStandardMaterial({ color: 0x2b2640 })); b.rotation.x = Math.PI / 2; g.add(b);
    const q = { o: g, to: V(), perch: null, landed: false }, d = V(); put(g, () => { const t = q.perch ? q.perch() : d.copy(q.to).add(V(Math.sin(T * 1.3) * .14, Math.sin(T * 2.1) * .09, Math.cos(T * 1.1) * .14)), v = d.copy(t).sub(g.position), l = v.length(); q.landed = !!q.perch && l < .03; g.position.addScaledVector(v, 1 - Math.exp(-dt * (q.perch ? 3.2 : 1.5))); const fl = q.landed ? .35 + .25 * Math.sin(T * 2.4) : .15 + .9 * Math.sin(T * 21); w[0].rotation.z = fl; w[1].rotation.z = -fl; if (!q.landed && l > .05) g.rotation.y += wrap(Math.atan2(v.x, v.z) - g.rotation.y) * Math.min(1, dt * 4); g.rotation.x = q.landed ? -.5 : -.25; }); return q; }
  function toyBubble(p, r, popped) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;uniform float k;void main(){vec3 N=normalize(n),V=normalize(v);float f=pow(1.-max(0.,dot(N,V)),2.);vec3 c=.72+.28*cos(6.283*(f*1.3+N.y*.4+vec3(0.,.33,.67)));float s=smoothstep(.95,.98,dot(N,normalize(vec3(-.45,.6,.66))));gl_FragColor=vec4(mix(c,vec3(1.),s),(.10+f*.75+s*.8)*k);}' })); m.position.copy(p); let age = 0, seed = Math.random() * 9;
    return put(m, () => { age += dt; m.material.uniforms.k.value = Math.min(1, age * 2); m.scale.setScalar(Math.min(1, .2 + age * 1.6)); m.position.y += dt * .07; m.position.x += Math.sin(T * 1.1 + seed) * dt * .06; const n = at('nose'), h = V(0, .9, .2).applyMatrix4(H.matrixWorld), hit = n.distanceTo(m.position) < r + .05 || h.distanceTo(m.position) < r + .32; if (hit || age > 14) { drop(m); if (hit) popped?.(); } }); }

  const feels = (m) => { mood = m; recolor(); };
  const GAME = {
    *ball() { const s = pick([-1, 1]), b = toyBall(); b.free = true; b.o.position.set(s * (half() + 1.4), .5, .5); b.v.set(-s * 1.5, 0, 0); watch(b.o); feels('surprised'); yield* wait(1.1); b.free = false; feels('play');
      for (let i = 0; i < 3; i++) { for (let t = 0; t < 4; t += dt) { const d = Math.hypot(b.o.position.x - S.x, b.o.position.z - S.z); if (d < .62) break; const a = Math.atan2(b.o.position.x - S.x, b.o.position.z - S.z); S.goal = { x: b.o.position.x - Math.sin(a) * .5, z: b.o.position.z - Math.cos(a) * .5 }; if (S.pose !== 'stand') yield* pose('stand'); yield; } S.goal = null; yield* face(() => Math.atan2(b.o.position.x - S.x, b.o.position.z - S.z), 1.2);
        P.nod = -.16; yield* wait(.28); P.nod = .30; yield* wait(.12); const a = S.yaw + rnd(-.35, .35), to = Math.abs(S.x + Math.sin(a) * 1.2) > half() + .4 ? -Math.sign(S.x) * .8 : Math.sin(a); b.v.set(to * 1.15, .9, clamp(Math.cos(a), -.4, .5)); P.nod = 0; M.flick(2); yield* wait(1.1); } // толкнул носом и смотрит, куда покатился
      feels('joy'); yield* once('hop'); b.free = true; b.v.set(s * 1.7, .4, 0); yield* wait(2); drop(b.o); gaze = null; feels('calm'); },
    *butterfly() { const s = pick([-1, 1]), f = toyButterfly(); f.o.position.set(s * (half() + 1.4), 1.3, .6); f.to.set(s * .4, 1.05, .8); watch(f.o); feels('surprised'); yield* front(-s * .2); yield* pose('sit'); feels('play'); f.to.set(-s * .45, 1.25, .8); yield* wait(2.6); f.to.set(s * .1, 1.45, .7); yield* wait(2);
      const top = Math.random() < .5 && !look.head; f.perch = () => at(top ? 'top' : 'nose'); P.still = true; for (let t = 0; t < 4 && !f.landed; t += dt) yield; feels('surprised'); if (top) { gaze = () => V(S.x + .2, 2.6, 1.4); } yield* wait(1.8); feels('love'); yield* wait(1.8); P.still = false; f.perch = null; f.to.set(-s * (half() + 1.8), 1.9, .4); watch(f.o); feels('joy'); if (!top) { yield* pose('stand'); yield* once('shake'); } yield* wait(1.6); drop(f.o); gaze = null; feels('calm'); },
    *bubbles() { yield* front(.1); yield* pose('sit'); feels('surprised'); let n = 0; const list = []; for (let i = 0; i < 6; i++) { list.push(toyBubble(V(rnd(-1, 1) * (half() * .6 + .45), rnd(.35, .85), rnd(.55, .9)), rnd(.06, .12), () => { n++; M.flick(4); blinkAt = T; })); yield* wait(.35); } feels('play'); yield* pose('stand');
      for (let i = 0; i < 4; i++) { const o = list.filter((x) => toys.has(x)).sort((a, b) => a.position.distanceTo(M.body.position) - b.position.distanceTo(M.body.position))[0]; if (!o) break; watch(o); const a = Math.atan2(o.position.x - S.x, o.position.z - S.z); yield* go(o.position.x - Math.sin(a) * .45, o.position.z - Math.cos(a) * .45, { pace: .9, tol: .1, max: 3 }); P.nod = -.18; yield* wait(.5); if (toys.has(o)) { drop(o); n++; M.flick(4); } P.nod = 0; feels(n > 2 ? 'joy' : 'surprised'); yield* wait(.7); }
      gaze = null; feels('joy'); yield* once('hop'); list.forEach(drop); feels('calm'); },
  };
  // ---------- «принеси мяч»: ребёнок бросает, Зефир догоняет, несёт в зубах и кладёт перед ним
  let playing = false, toss = null, sound = () => {};
  const away = () => Math.hypot(toss.o.position.x - S.x, toss.o.position.z - S.z), toward = () => Math.atan2(toss.o.position.x - S.x, toss.o.position.z - S.z);
  /** Делает, пока мяч не взяли или не бросили снова. */
  const till = function* (g) { while (!toss.held && !toss.thrown) { if (g.next().done) return true; yield; } S.goal = S.face = null; S.pace = 1; return false; };
  function* fetching() {
    S.zest = 2.1; toss = toyBall(.105); toss.to = V(0, .3, .72); toss.o.position.set(.15, 1.3, .72); watch(toss.o); feels('play'); yield* go(0, -.25, { pace: 2, tol: .2 }); yield* face(toCam, 2); let n = 0;
    for (;;) {
      for (let t = 0; !toss.thrown; t += dt) { watch(toss.o); if (t > 8 && S.pose === 'stand' && !toss.held) yield* pose('sit'); if (t > 2.5 && !toss.held && Math.random() < dt * .35) { P.nod = .16; yield* wait(.25); P.nod = 0; M.flick(3); } yield; }
      toss.thrown = false; feels('play'); M.flick(4); if (S.pose !== 'stand') yield* pose('stand'); else yield* wait(.15); // заметил, потом побежал
      for (let t = 0; t < 9 && !toss.held; t += dt) { const a = toward(), v = toss.v, lead = Math.min(.5, away() * .4); if (away() < .62 && toss.o.position.y < .3) break; S.goal = { x: toss.o.position.x + v.x * lead - Math.sin(a) * .5, z: toss.o.position.z + v.z * lead - Math.cos(a) * .5 }; S.pace = 2.5; yield; } S.goal = null; S.pace = 1; if (toss.held || toss.thrown) continue;
      if (!(yield* till(face(toward, .8)))) continue; P.nod = .42; const near = yield* till(wait(.24)); if (!near) { P.nod = 0; continue; } toss.grip = .3; toss.carry = true; sound('catch'); P.nod = -.06; gaze = null; feels('joy'); yield* wait(.12); // схватил и понёс
      if (!(yield* till(go(0, .0, { pace: 2.2, tol: .22, max: 6 }))) || !(yield* till(face(toCam, 1.6)))) { P.nod = 0; toss.carry = false; continue; } P.nod = .30; yield* wait(.2); toss.carry = false; if (toss.held) { P.nod = 0; continue; } toss.v.set(Math.sin(S.yaw) * .7, .2, Math.cos(S.yaw) * .7); sound('pat'); P.nod = 0; watch(toss.o);
      if (!(yield* till(wait(.35)))) continue; if (++n % 3 === 0) { feels('love'); yield* once('hop'); } feels('play');
    }
  }
  // ---------- тихие дела: их втрое больше, чем игр
  const sniff = function* () { for (let i = 0; i < 4; i++) { P.nod = i % 2 ? .05 : .14; yield* wait(.17); } P.nod = 0; }, yawning = function* () { yawnT = T + 1.5; P.nod = -.14; yield* wait(1.6); P.nod = 0; yield* wait(.4); };
  const LIFE = {
    *sit() { yield* seat(); yield* wait(rnd(4, 8)); }, *watch() { yield* seat(); for (const k of [pick([-1, 1]), pick([-1, 1])]) { gaze = () => V(k * 3, rnd(.7, .72), 1.5); yield* wait(rnd(1, 1.8)); } gaze = null; yield* wait(2); },
    *walk() { for (let i = 0; i < 2; i++) { yield* go((i % 2 ? -1 : 1) * rnd(.5, 1) * half(), rnd(-.9, .2), { pace: .9 }); yield* wait(rnd(.5, 1.2)); if (Math.random() < .5) yield* sniff(); } yield* front(.2); }, *lie() { yield* front(.25); yield* pose('lie'); yield* wait(rnd(5, 9)); if (Math.random() < .5) yield* yawning(); },
    *stretch() { yield* pose('stand'); yield* once('stretch'); yield* yawning(); }, *shake() { yield* pose('stand'); yield* once('shake'); yield* wait(.5); }, *fluff() { yield* seat(); fluff(); yield* wait(2.6); }, *wave() { yield* seat(); feels('wave'); yield* once('wave'); yield* wait(.6); feels('calm'); },
  };
  let lastAct = '', bag = [], quietLeft = 2;
  function* live(hello) {
    if (hello) { yield* seat(); yield* wait(2.5); }
    for (;;) { if (!calm && quietLeft-- <= 0) { quietLeft = 3 + Math.floor(Math.random() * 3); if (!bag.length) bag = Object.keys(GAME).sort(() => Math.random() - .5); yield* GAME[bag.pop()](); clear(); } else { const k = pick(['sit', 'sit', 'watch', 'watch', 'lie', 'walk', 'stretch', 'shake', 'fluff', 'wave'].filter((x) => x !== lastAct && (!calm || /sit|watch|lie|fluff/.test(x)))); lastAct = k; yield* LIFE[k](); } yield* wait(rnd(1.5, 3.5)); }
  }
  // ---------- ответ телом на чувство. В разговоре он сидит близко, поэтому движения меньше
  const ACT = {
    *joy() { if (!close) { yield* front(.1); yield* pose('stand'); yield* once('hop'); yield* wait(.3); yield* once('hop'); yield* seat(); } else { bounce = 1; yield* wait(1); bounce = 0; } }, *laugh() { for (let j = 0; j < 2; j++) { for (let i = 0; i < 7; i++) { P.nod = i % 2 ? .07 : -.05; yield* wait(.11); } P.nod = .1; yield* wait(.35); P.nod = 0; } },
    *wave() { yield* seat(); yield* once('wave'); }, *love() { M.flick(2); for (const k of [1, -1]) { P.roll2 = k * .12; yield* wait(1.3); } P.roll2 = 0; }, *gotit() { if (!close) { yield* front(.1); yield* pose('stand'); yield* once('hop'); yield* seat(); } else { M.flick(4); yield* nods(3); } },
    *proud() { fluff(); for (const k of [-1, 1]) { gaze = () => V(k * 3, 1.4, 1.6); yield* wait(1); } gaze = null; }, *surprised() { fluff(); S.back = .5; yield* wait(1.2); S.back = 0; }, *think() { for (;;) { yield* wait(rnd(1.8, 2.8)); P.look2 = P.look2 ? null : [-.5, -.24]; } },
    *confused() { for (const k of [0, -1, 0]) { P.roll2 = k * .48; yield* wait(1.1); } P.roll2 = 0; }, *shy() { yield* wait(1.4); P.look2 = [0, 0]; yield* wait(.9); P.look2 = null; yield* wait(1); }, *sad() { if (!close) { yield* front(.2); yield* pose('lie'); } yield* wait(1.5); P.nod = .06; yield* wait(1.2); P.nod = 0; },
    *worried() { for (const k of [1, -1, 1]) { gaze = () => V(k * 2.4, .8, 1.8); yield* wait(.7); } gaze = null; }, *angry() { yield* wait(1.3); P.look2 = [0, 0]; yield* wait(.7); P.look2 = null; yield* wait(1.3); }, *listen() { M.flick(3); }, *sleepy() { yield* front(.3); yield* yawning(); yield* pose('lie'); },
  };
  const ease = () => { Object.assign(P, { nod: 0, roll2: 0, look2: null, still: false }); S.back = 0; bounce = 0; gaze = null; };
  /** С ним говорят: подошёл, сел и слушает, пока не отпустят. На каждое новое чувство отвечает телом. */
  function* attend() { M.flick(4); if (S.pose === 'lie' || Math.hypot(S.x, S.z - .1) > .4) yield* front(.12); yield* seat(); for (;;) { if (said) { const m = said; said = null; ease(); if (ACT[m]) { const g = ACT[m](); while (!said && !g.next().done) yield; ease(); if (m !== 'sleepy') yield* seat(); } } const k = mood === 'listen' ? pick([-1, 0, 1]) * .14 : 0; P.roll2 = k; for (let t = 0, n = rnd(2.4, 4.4); t < n && !said; t += dt) yield; if (!said && mood === 'listen' && Math.random() < .5) yield* nods(1, .12); } }
  /** Чувство на главном экране: показал и сидит, пока настроение не сменят. */
  function* show(m) { clear(); ease(); yield* seat(); if (ACT[m]) yield* ACT[m](); ease(); if (m !== 'sleepy' && m !== 'sad') yield* seat(); yield* wait(1e9); }
  const direct = () => { clear(); ease(); S.zest = 1; said = null; if (hands.on) M.play(still(), 'still'); else if (playing && !speech) M.play(fetching(), 'fetch'); else if (close || speech) { said = mood; M.play(attend(), 'attend'); } else if (mood !== 'calm') M.play(show(mood), 'show'); else M.play(live(!started), 'live'); started = true; };
  function setMood(m) { if (!FEEL[m]) return; const same = m === mood && M.name !== 'live'; mood = m; recolor(); if (same) return; if (M.name === 'attend' && (close || speech)) { said = m; clear(); } else direct(); if (m === 'surprised' || m === 'joy') fluff(); }

  // ---------- палец: погладить, ткнуть, позвать
  const ray = new THREE.Raycaster(), p2 = new THREE.Vector2(), hitAt = V(), spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, aim = (x, y) => { p2.set(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2); ray.setFromCamera(p2, camera); }, ground = new THREE.Plane(V(0, 1, 0), 0);
  const touch = (x, y) => { aim(x, y); for (const [b, up, r] of [[bone.head, .15, .36], [bone.chest, 0, .30], [bone.hips, 0, .30]]) if (ray.ray.intersectSphere(new THREE.Sphere(b.getWorldPosition(V()).add(V(0, up, 0)), r), hitAt)) return true; return false; };
  const batAt = V(), now2 = () => M.now; let swingT = 0;
  // мяч в руке: ходит за пальцем в плоскости перед питомцем, а бросок улетает в глубину
  let grip = null; const wall = new THREE.Plane(V(0, 0, 1), -.72), where = V();
  const dragBall = (x, y) => { aim(x, y); if (ray.ray.intersectPlane(wall, where)) toss.to.set(clamp(where.x, -half() - .6, half() + .6), Math.max(toss.r, where.y), .72); const t = performance.now(); grip.was.push([t, toss.to.x, toss.to.y]); while (grip.was.length > 2 && grip.was[0][0] < t - 90) grip.was.shift(); };
  function grabBall(e, x, y) { const p = toss.o.position.clone().project(camera), d = Math.hypot((p.x * .5 + .5) * canvas.clientWidth - x, (.5 - p.y * .5) * canvas.clientHeight - y); if (d > Math.max(52, toss.r * px * 1.8)) return false; grip = { id: e.pointerId, was: [] }; toss.held = true; toss.carry = toss.thrown = false; dragBall(x, y); return true; }
  function throwBall() { const a = grip.was[0], b = grip.was.at(-1), t = Math.max(.016, (performance.now() - a[0]) / 1000), vx = (b[1] - a[1]) / t, vy = (b[2] - a[2]) / t, s = Math.hypot(vx, vy); grip = null; toss.held = false; toss.thrown = true; sound('throw'); if (s < .35) toss.v.set(rnd(-.7, .7), 1.5, -1.5); else toss.v.set(clamp(vx, -2.1, 2.1), clamp(vy * .7, .3, 2.6), -clamp(.7 + s * .35, .7, 1.9)); }
  canvas.addEventListener('pointerdown', (e) => { const [x, y] = spot(e); canvas.setPointerCapture(e.pointerId); if (hands.on) return hands.down(e, x, y); if (playing && toss && grabBall(e, x, y)) return; hands.poke(x, y); tap = { x, y, far: 0, on: touch(x, y), told: false }; if (tap.on) { stroke = .5; blinkAt = T; M.flick(1.5); } }, on);
  canvas.addEventListener('pointermove', (e) => { const [x, y] = spot(e); if (hands.on) return hands.move(e, x, y); if (grip?.id === e.pointerId) return dragBall(x, y); M.ptr.x = x / canvas.clientWidth * 2 - 1; M.ptr.y = 1 - y / canvas.clientHeight * 2; M.ptr.t = T; if (!tap) return; tap.far += Math.hypot(x - tap.x, y - tap.y); tap.x = x; tap.y = y; if (tap.on && tap.far > 14 && touch(x, y)) { stroke = .9; if (!tap.told) { tap.told = true; api.onPet(); } } }, on);
  const release = () => { const t = tap; tap = null; if (!t || t.far > 14) return; if (t.on) { stroke = .8; if (Math.random() < .4) fluff(); } else if (mood === 'calm' && !close && !speech) { aim(t.x, t.y); if (ray.ray.intersectPlane(ground, hitAt)) { const x = clamp(hitAt.x, -half(), half()), z = clamp(hitAt.z, -1, .3); clear(); ease(); M.play((function* () { gaze = () => V(x, .2, z + .4); yield* wait(.25); gaze = null; yield* go(x, z); yield* face(toCam); yield* wait(2); yield* live(); })(), 'live'); } } };
  canvas.addEventListener('pointerup', (e) => (hands.on ? hands.up(e) : grip?.id === e.pointerId ? throwBall() : release()), on); canvas.addEventListener('pointercancel', (e) => { if (hands.on) hands.up(e); if (grip?.id === e.pointerId) throwBall(); tap = null; }, on);

  // ---------- камера: питомец стоит между текстом сверху и кнопками снизу
  function frame() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, k = fast ? 1 : 1 - Math.exp(-dt * 5); if (canvas.width !== Math.floor(w * sharp) || canvas.height !== Math.floor(h * sharp)) { renderer.setPixelRatio(sharp); renderer.setSize(w, h, false); }
    inset = inset.map((v, i) => v + (insetTo[i] - v) * k); hat += (wear.top - hat) * k; WIDE += ((cast.round && look.neck ? cast.orbit : cast.wide) - WIDE) * k; const free = Math.max(120, h - inset[0] - inset[1]), want = Math.min(free * .84 / (HIGH + hat), w * .92 / WIDE) * (1 + .08 * S.close), to = S.pose === 'lie' ? Math.min(want * 1.12, w * .92 / WIDE * 1.1) : want; zoom = fast ? to : zoom + (to - zoom) * (1 - Math.exp(-dt * 2.5)); px = zoom; fast = false;
    const d = h / 2 / TAN / px, tilt = .10; camera.aspect = w / h; camera.position.set(0, .6 + d * Math.sin(tilt), d * Math.cos(tilt)); camera.lookAt(0, .6, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const p = V(0, 0, .1).project(camera), y = -1 + 2 * (inset[1] + free * .10) / h; camera.projectionMatrix.elements[9] = -(y - p.y); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  // ---------- лицо
  function express() {
    const f = { ...CALM, ...FEEL[mood] }, petted = stroke > 0, a = T - fluffT, big = a > .2 && a < 2.2; if (petted) Object.assign(f, { lid: .60, sad: .1, low: 1.16, smile: 1, blush: .85, open: 0, oo: 0, ear: -.25, wag: .8, roll: .10 });
    let talk = 0, seal = 0; if (speech) { const q = speech.time(); level = speech.level(); if (q > speech.duration + .15) { speech = null; level = 0; if (!close) direct(); } else if (q > 0) { const c = speech.cues(q) ?? {}; seal = c.seal ?? 0; talk = clamp(Math.max(c.jaw ?? 0, level * .55) * 1.05, 0, 1) * (1 - seal); f.open = talk * (cast.beak ? 1.25 : .78); f.oo = talk * (c.round ?? 0) * .85; f.smile = clamp(f.smile, -.3, .7) * (1 - .5 * talk) + .18 * (c.spread ?? 0); P.beat = .05 * level; } else f.open = f.oo = 0; } else { level *= Math.exp(-dt * 8); P.beat = 0; }
    if (mood === 'sleepy' && S.pose === 'lie') f.lid = 1;
    const y = yawn.to(T < yawnT ? 1 : 0, dt); if (y > .01) { f.open = Math.max(f.open, y); f.lid = Math.max(f.lid, y * .9); f.smile *= 1 - y; }
    const quick = speech ? 7 : 0; for (const k in F) { const s = F[k]; if (quick && (k === 'open' || k === 'oo')) { s.x += (f[k] - s.x) * (1 - Math.exp(-dt * (f[k] > s.x ? 34 : 24))); s.v = 0; } else s.to(f[k], dt); }
    const v = (k) => F[k].x, m = { open: v('open'), smile: v('smile'), brow: v('brow'), puff: v('cheek') + (big ? .4 : 0) + .08 * Math.max(0, Math.sin(T * 24)) * (Math.sin(T * .8) > .75 && !speech ? 1 : 0), oo: v('oo') }; for (const o of morph) for (const k in m) { const i = o.morphTargetDictionary[k]; if (i != null) o.morphTargetInfluences[i] = m[k]; } U.uBlush.value = v('blush');
    if (T > blinkAt + .15) blinkAt = T + (Math.random() < .15 ? .32 : rnd(2, 5)); const b = blinkS.to(T > blinkAt ? 1 : 0, dt), u = Math.max(v('lid'), clamp(b, 0, 1)), lo = Math.max(v('low'), .56 * clamp((u - .55) / .4, 0, 1)); for (const e of eyes) { e.up.visible = u > .03; e.up.rotation.x = -1.05 + Math.min(1.02, u) * 1.60; e.low.visible = lo > .03; e.low.rotation.x = Math.PI + 1.05 - lo * 1.02; e.tilt.rotation.z = -e.s * v('sad') * .55; e.b.rotation.set(L.gy.x * 1.2, L.gx.x * 1.4, 0); const c = e.b.material.uniforms; c.uPupil.value = v('pupil') + .01 * Math.sin(T * 1.3); c.uI.value.lerp(U.uC.value[1], Math.min(1, dt * 2)); } if (cast.lids) { const w = U.uWave.value > -.35 ? 1 : 0; U.uSkin.value.lerp(tone.copy(U.uA.value[w]).multiplyScalar(.95), Math.min(1, dt * 5)); }
    Object.assign(P, { ear: f.ear, odd: f.odd, flap: clamp(f.wag - .7, 0, 1) + (big ? .8 : 0), tail: f.tail, wag: f.wag, pitch: f.pitch - (P.beat ?? 0) + (bounce ? .05 * Math.sin(T * 13) : 0), roll: f.roll + (P.roll2 ?? 0), look: P.look2 ?? f.look });
    if (gaze) { const g = gaze(), h = bone.head.getWorldPosition(V()); P.look = [wrap(Math.atan2(g.x - h.x, g.z - h.z) - S.yaw), -Math.atan2(g.y - h.y - .1, Math.hypot(g.x - h.x, g.z - h.z))]; M.ptr.t = -9; }
  }
  // ---------- свет фона ложится на мех
  const LUM = (c, k, keep) => { const m = Math.max(c.x, c.y, c.z) || 1, p = Math.min(1, Math.max(...sceneKey()) / 5) ** .35; return keep.set(...[c.x, c.y, c.z].map((v) => (1 + (v / m - 1) * k) * p)); }, sceneKey = () => { const c = back.now.cKEY; return [c.x, c.y, c.z]; };
  function lights() { LUM(back.now.cKEY, .30, U.uKeyT.value); LUM(back.now.uSkyB, .45, U.uAmbT.value); U.uLamp.value = lamp; U.uDay.value = clamp((back.now.wall1.z - .02) / .28, 0, 1); key.color.setRGB(...U.uKeyT.value.toArray()); key.intensity = 3.2; sky.color.setRGB(...U.uAmbT.value.toArray()); sky.intensity = .9 + lamp; rim.intensity = 1.5 * U.uAmbT.value.y; scene.environmentIntensity = .35 + .65 * U.uAmbT.value.y; }

  function step(h) {
    T += h; dt = h; stroke = Math.max(0, stroke - h); S.close += ((close ? 1 : 0) - S.close) * (1 - Math.exp(-h * 2.4)); S.closeT = close ? 1 : 0; frame(); if (S.back && S.pose === 'stand') { S.x -= Math.sin(S.yaw) * S.back * h * .3; S.z -= Math.cos(S.yaw) * S.back * h * .3; }
    swingT = Math.max(0, swingT - h); express(); M.tick(T, h); hands.tick(h); wear.stickers(hands.list, UNIT, hands.axes, .9 * (1 - clamp((back.now.wall1.z - .02) / .28, 0, 1))); for (const o of [...toys]) o.userData.tick?.(); halo?.tick(h, calm);
    const a = T - fluffT; U.uTime.value = T; U.uVoice.value += ((speech ? level : 0) - U.uVoice.value) * Math.min(1, h * 12); U.uPuff.value = puff.to(a < 0 ? 0 : a < .22 ? -.45 : a < 2.4 ? 1 : 0, h) + .05 * Math.sin(T * 1.9); U.uPx.value = TAN / (canvas.height || 1); if (U.uWave.value < 1.6) U.uWave.value += h * .95; else if (waiting) paint(waiting);
    if (was) { const vx = (S.x - was[0]) / h, vz = (S.z - was[1]) / h; U.uDrag.value.set(drag[0].to(-vx * .7, h), drag[1].to(-puff.v * .05, h), drag[2].to(-vz * .7, h)); } was = [S.x, S.z];
    { const t = U.uTouch.value; t.w += ((stroke > 0 && tap?.on ? 1 : 0) - t.w) * Math.min(1, h * 8); if (stroke > 0 && tap?.on) { const q = hitAt.clone(); M.body.worldToLocal(q); t.x = q.x; t.y = q.y; t.z = q.z; } }
    const k = 1 + Math.max(0, puff.x) * .035; gltf.scene.scale.set(k, 1 + puff.x * .02, k); wear.tick(T, h, { turn: L.yaw.v + S.w, go: S.v }); key.position.set(S.x + 2.7, 4.3, S.z + 2.6); key.target.position.set(S.x, .4, S.z); back.tick(T, h, 0); lights();
  }
  const advance = (h) => { while (h > .034) { step(1 / 30); h -= 1 / 30; } if (h > 0) step(h); }, draw = () => { U.uShMap.value = key.shadow.map?.texture ?? null; U.uShOn.value = key.shadow.map ? 1 : 0; renderer.render(scene, camera); };
  // не тянет — меньше волос, потом меньше точек. Не помогло — значит, экран сам держит 30 кадров (экономия заряда): возвращаем как было
  let last = 0, n = 0, t0 = 0, lv = 0, slow = 0, tried = null, capped = false; const LV = [[1, 0], [.75, 0], [.56, 0], [.42, 0], [.42, .5], [.42, 1]], top = sharp;
  const quality = (v) => { lv = v; long.userData.quality(LV[v][0]); short.userData.quality(LV[v][0]); sharp = Math.max(1, top - LV[v][1]); };
  function pace(f) { if (T < 4 || document.hidden) return; if (tried) { if (tried.wait-- > 0) return; if (f < tried.f * 1.1) { capped = true; quality(tried.lv); } tried = null; slow = 0; return; } slow = f < 44 && !capped ? slow + 1 : 0; if (capped && f > 50) capped = false; if (slow > 1 && lv < LV.length - 1) { tried = { f, lv, wait: 1 }; quality(lv + 1); } }
  const loop = (now) => { if (dead) return; if (!canvas.clientWidth || canvas.hidden) { last = now; return; } const h = Math.min(.08, (now - last) / 1000 || 0); last = now; advance(h); draw(); n++; if (now - t0 > 1500) { api.fps = n * 1000 / (now - t0); n = 0; t0 = now; pace(api.fps); } };

  const api = {
    fps: 0, get quality() { return lv; }, onPet() {}, onItemError() {}, wanted: hero, M, S, look, game: (k) => { clear(); ease(); M.play((function* () { yield* GAME[k](); clear(); yield* live(); })(), 'live'); }, life: (k) => { clear(); ease(); M.play((function* () { yield* LIFE[k](); yield* wait(1e9); })(), 'live'); }, GAMES: Object.keys(GAME), LIFE: Object.keys(LIFE), fluff, advance, draw, setMood, get mood() { return mood; },
    async prefetch() {}, async setHero() { hands.set(look.stickers); await Promise.all([wear.dress(look), ringing()]).catch((e) => api.onItemError(e)); if (M.name === '') direct(); },
    /** Наряд: { head, neck, face, stickers } — id из каталога приложения. */ wear(o) { Object.assign(look, o); hands.set(look.stickers); return Promise.all([wear.dress(look), ringing()]); },
    /** Игра: следит за точкой холста; пузырь его коснулся; on — носит мяч. */ gazeAt(x, y) { M.ptr.x = x / canvas.clientWidth * 2 - 1; M.ptr.y = 1 - y / canvas.clientHeight * 2; M.ptr.t = T; }, bump() { stroke = .7; M.flick(3); puff.v += 2; }, center() { if (M.name !== 'fetch') { clear(); ease(); M.play((function* () { yield* seat(); yield* wait(1e9); })(), 'watch'); } }, fetch(on) { if (playing === on) return; playing = on; grip = toss = null; mood = 'calm'; recolor(); direct(); }, get toss() { return toss; }, set sfx(f) { sound = f; },
    /** Тянется лапой или крылом к точке холста, без точки — опускает. Возвращает, где его кисти. */
    reachAt(x, y) {
      const free = () => { for (const l of M.LEG) l.bat = null; return []; }; if (x === undefined || playing || hands.on) return free(); if (M.name !== 'game') { clear(); ease(); M.play((function* () { yield* front(.05); if (!cast.beak) yield* pose('sit'); yield* wait(1e9); })(), 'game'); } if (S.pose === 'busy' || now2() === 'walk') return free();
      const pal = new THREE.Plane(V(0, 0, 1), -(S.z + (cast.beak ? .36 : .46))); aim(x, y); if (!ray.ray.intersectPlane(pal, batAt)) return free(); const c = Math.cos(S.yaw), s = Math.sin(S.yaw), side = (batAt.x - S.x) * c - (batAt.z - S.z) * s > 0 ? 0 : 1, l = M.LEG[side], sh = l.b[0].getWorldPosition(V()), d = sh.distanceTo(batAt), far = cast.beak ? 1.05 : .95; M.LEG[1 - side].bat = null; if (d > far) { free(); if (batAt.y > 1.35 || Math.abs(batAt.x - S.x) > 1) return []; }
      const len = (l.len ??= l.b[0].getWorldPosition(V()).distanceTo(l.b[1].getWorldPosition(V())) + l.b[1].getWorldPosition(V()).distanceTo(l.b[2].getWorldPosition(V()))), to = batAt.clone().sub(sh).clampLength(0, len * .97).add(sh); if (swingT > 0) to.y += .10 * Math.sin(swingT / .22 * Math.PI); l.bat = to; P.nod = clamp((.75 - batAt.y) * .25, -.22, .2); const h = l.b[2].getWorldPosition(V()); h.add(h.clone().sub(l.b[1].getWorldPosition(V())).multiplyScalar(.5)); const px2 = (v) => { const q = v.project(camera); return [(q.x * .5 + .5) * canvas.clientWidth, (.5 - q.y * .5) * canvas.clientHeight]; }; if (swingT > .11) P.nod -= .22; return [px2(h), px2(at('nose')), px2(at('top'))]; }, // лапой, носом или макушкой
    swat() { swingT = .22; M.flick(3); blinkAt = Math.max(blinkAt, T + .6); },
    onStick() {}, get stickers() { return hands.saved(); },
    /** Режим наклеек: стоит смирно, палец двигает наклейку, рядом с питомцем — поворачивает его. */ setSticking(on) { if (hands.on === on) return; hands.enable(on); tap = null; held = null; started = on; direct(); },
    /** Что делают кнопки под питомцем. */ stick: { add: (id) => hands.add(id), size: (k) => hands.size(k), spin: (a) => hands.spin(a), remove: () => hands.remove(), around() { held = wrap(Math.round(((held ?? S.face ?? S.yaw) + Math.PI / 2) / (Math.PI / 2)) * Math.PI / 2); } },
    /** 'original' — свой окрас, он меняется с настроением; id из COATS или '#rrggbb' держится всегда. */ setCoat(id) { if (id !== 'original' && !/^#[0-9a-f]{6}$/i.test(id) && !DYES.some((c) => c.id === id)) throw RangeError('Нет цвета ' + id); look.coat = id; recolor(!coat); },
    setScene(id) { if (!SCENES.some((c) => c.id === id)) throw RangeError('Нет фона ' + id); look.scene = id; back.set(id, T === 0); if (cast.scene && look.coat === 'original') recolor(T === 0); }, settle() { fast = true; back.set(look.scene, true); inset = [...insetTo]; },
    setInsets(a, b) { insetTo = [a, b]; }, setClose(on) { if (on === close) return; close = on; direct(); }, setGlow(k) { lamp = k; },
    /** Макушка в пикселях холста: u — рост питомца, hat — насколько выше шляпа. */ crown() { const v = at('top').project(camera); return { x: (v.x * .5 + .5) * canvas.clientWidth, y: (.5 - v.y * .5) * canvas.clientHeight, u: px * 1.25, hat: hat * px }; },
    say(s) { speech = s; if (s.mood && s.mood !== mood) setMood(s.mood); else if (M.name !== 'attend') direct(); }, hush() { if (!speech) return; speech = null; level = 0; },
    run() { renderer.setAnimationLoop(loop); }, stop() { renderer.setAnimationLoop(null); },
    /** Питомца сменили: отдать память телефона. */ free() { dead = true; renderer.setAnimationLoop(null); off.abort(); scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose?.()); }); renderer.dispose(); renderer.forceContextLoss(); },
  };
  recolor(true); frame(); M.tick(0, 1e-3); await renderer.compileAsync(scene, camera).catch(() => {}); await api.setHero(); return api;
}
