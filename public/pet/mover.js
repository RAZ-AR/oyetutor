// Движение зверя на скелете: клипы из Blender (art/moves.py), ходьба, сценки и живой слой — взгляд, шея, уши, хвост, опора лап.
// Сценка — генератор: её можно прервать на любом кадре.
import * as THREE from './vendor/three.module.js';

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + (b - a) * Math.random();
/** Пружина: догоняет цель плавно, без рывка. */
export const spring = (hz, z = 1) => { const s = { x: 0, v: 0, to(t, h) { const w = hz * 6.283; s.v = (s.v + h * w * w * (t - s.x)) / (1 + 2 * h * z * w + h * h * w * w); return s.x += s.v * h; } }; return s; };
const ONCE = ['sitdown', 'standup', 'hop', 'wave', 'stretch', 'liedown', 'getup', 'shake'], BASE = { stand: 'idle', sit: 'sit', lie: 'lie' };
// как сменить позу: [клип, новая поза]
const WAY = { 'stand>sit': ['sitdown', 'sit'], 'sit>stand': ['standup', 'stand'], 'stand>lie': ['liedown', 'lie'], 'lie>stand': ['getup', 'stand'] };

export function createMover({ gltf, meta, camera, calm = false, room = () => 1 }) {
  const body = new THREE.Group(), bone = {}, act = {}; body.add(gltf.scene); gltf.scene.traverse((o) => { if (o.isBone) bone[o.name.replace(/[._]/g, '')] = o; if (o.isMesh) o.frustumCulled = false; });
  const mixer = new THREE.AnimationMixer(gltf.scene); for (const c of gltf.animations) { const a = act[c.name] = mixer.clipAction(c); if (ONCE.includes(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
  let now = null, ended = null, run = null, name = '', T = 0, dt = 0; const to = (n, fade = .35) => { if (now === n) return; const a = act[n], b = act[now]; a.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play(); if (b) b.crossFadeTo(a, fade, false); now = n; }; mixer.addEventListener('finished', (e) => { ended = e.action.getClip().name; });
  const S = { x: 0, z: 0, yaw: .4, v: 0, w: 0, pose: 'stand', goal: null, face: null, pace: 1, zest: 1, close: 0, closeT: 0 }, ptr = { x: 0, y: 0, t: -9 };
  /** Выражение тела: уши (+ вверх; odd — левое выше правого), хвост (+ вниз), виляние, наклон и кивок головы, куда смотреть. Задаёт настроение, поправляет сценка. */
  const P = { ear: 0, odd: 0, flap: 0, tail: 0, wag: .2, pitch: 0, roll: 0, nod: 0, tilt: 1, look: null, still: false, mood: {} }, E = { ear: spring(1.6, .6), odd: spring(1.6, .6), tail: spring(1, .7), wag: spring(.8), flap: spring(1.4) };
  to('idle', 0);
  function steer() {
    if (S.pose !== 'stand' || (now !== 'idle' && now !== 'walk')) { S.v = S.w = 0; return; } let turn = 0, go = 0;
    if (S.goal) { turn = wrap(Math.atan2(S.goal.x - S.x, S.goal.z - S.z) - S.yaw); go = 1; } else if (S.face != null && Math.abs(wrap(S.face - S.yaw)) > .12) { turn = wrap(S.face - S.yaw); go = .45; }
    const k = go * (Math.abs(turn) > 1.2 ? .5 : 1) * S.pace; if (go) to('walk', .35); else if (now === 'walk') to('idle', .45);
    S.v += (meta.speed * k * (S.goal ? 1 : .5) - S.v) * (1 - Math.exp(-dt * 5)); S.w += ((go ? clamp(turn * 1.6 * S.zest, -1.1 * S.zest, 1.1 * S.zest) : 0) - S.w) * (1 - Math.exp(-dt * 4 * S.zest)); act.walk.timeScale = Math.max(.45, S.v / meta.speed + Math.abs(S.w) * .2); S.yaw += S.w * dt; S.x += Math.sin(S.yaw) * S.v * dt; S.z += Math.cos(S.yaw) * S.v * dt;
  }
  // ---------- живой слой поверх клипов: поворот в мировых осях, добавленный к кости
  const q = new THREE.Quaternion(), pw = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), add = (b, x, y, z) => { b.parent.getWorldQuaternion(pw); q.setFromEuler(e.set(x, y, z, 'YXZ')); b.quaternion.premultiply(pw.clone().invert().multiply(q).multiply(pw)); b.updateWorldMatrix(false, false); };
  const local = (b, x, y, z) => { // те же углы, но относительно тела
    const c = Math.cos(S.yaw), s = Math.sin(S.yaw); add(b, 0, y, 0); q.setFromAxisAngle(v.set(c, 0, -s), x); b.parent.getWorldQuaternion(pw); b.quaternion.premultiply(pw.clone().invert().multiply(q).multiply(pw)); if (z) { q.setFromAxisAngle(v.set(s, 0, c), z); b.quaternion.premultiply(pw.clone().invert().multiply(q).multiply(pw)); } b.updateWorldMatrix(false, false); };
  const L = { yaw: spring(.75), pitch: spring(.8), gx: spring(3), gy: spring(3), roll: spring(.6), tail: spring(.8, .55), bend: spring(1), earL: spring(2, .4), earR: spring(2.1, .4) }; let dart = [0, 0], dartAt = 0, tiltAt = 4, tilt = 0, flick = 3;
  function live(t, dt) {
    gltf.scene.updateWorldMatrix(true, true); const h = bone.head.getWorldPosition(new THREE.Vector3()), seen = t - ptr.t < 3 && !P.still, tx = seen ? ptr.x * 2.2 : camera.position.x, ty = seen ? .9 + ptr.y * .8 : camera.position.y, tz = seen ? 2.6 : camera.position.z, walking = now === 'walk';
    let y = wrap(Math.atan2(tx - h.x, tz - h.z) - S.yaw), p = -Math.atan2(ty - h.y, Math.hypot(tx - h.x, tz - h.z)); if (walking && !seen) { y = S.w * .75; p = .05; } if (Math.abs(y) > 2) y = Math.sign(y) * .5; if (P.look && !seen) { y = P.look[0]; p = P.look[1]; } if (calm) { y *= .4; p *= .4; }
    if (t > dartAt) { dart = [rnd(-.10, .10), rnd(-.05, .05)]; dartAt = t + rnd(1.2, 4); } if (t > tiltAt) { tilt = tilt ? 0 : rnd(-.2, .2); tiltAt = t + (tilt ? rnd(1.2, 2.2) : rnd(4, 9)); } if (t > flick) { (Math.random() < .5 ? L.earL : L.earR).v += rnd(1.2, 2.2); flick = t + rnd(2.5, 7); }
    const hy = L.yaw.to(clamp(y * .8, -1.05, 1.05), dt), hp = L.pitch.to(clamp(p * .7, -.35, .35) + P.pitch + P.nod, dt), r = L.roll.to((now === 'walk' ? 0 : tilt * P.tilt) + P.roll, dt), b = L.bend.to(S.w, dt), tl = L.tail.to(-S.w, dt);
    local(bone.spine, 0, b * .10, 0); local(bone.chest, 0, b * .10, 0); local(bone.neck1, hp * .15, hy * .14, 0); local(bone.neck2, hp * .2, hy * .24, r * .2); local(bone.neck3, hp * .25, hy * .28, r * .3); local(bone.head, hp * .4, hy * .34, r * .5);
    const up = E.tail.to(now === 'lie' ? 0 : P.tail, dt), wg = E.wag.to(P.wag, dt); for (let i = 1; i < 6; i++) local(bone['tail' + i], up * (.16 + .03 * i), tl * .075 * (1 + i * .2) + wg * .11 * (1 + i * .25) * Math.sin(t * (2.2 + P.wag * 2.2) - i * .7), 0); { const ear = E.ear.to(P.ear, dt), odd = E.odd.to(P.odd, dt), l = L.earL.to(0, dt) * .8, r2 = L.earR.to(0, dt) * .8; { const q = ear + odd; local(bone.earL, -q * .30, l - L.yaw.v * .05, q * .34 * (q < 0 ? 1.7 : .8)); } local(bone.earR, -ear * .30, -r2 - L.yaw.v * .05, -ear * .34 * (ear < 0 ? 1.7 : .8)); }
    if (bone.wingL) { const f = E.flap.to(P.flap, dt), a = .10 * Math.sin(t * 1.7) + f * (.25 + .55 * Math.sin(t * (9 + 5 * f))), b = L.bend.x * .12; local(bone.wingL, a * .25, a * .5 + b, a); local(bone.wingR, a * .25, -a * .5 + b, -a); }
    const gx = L.gx.to(clamp(wrap(y - hy), -.22, .22) + dart[0], dt), gy = L.gy.to(clamp(p - hp, -.12, .12) + dart[1], dt); if (bone.eyeL) { local(bone.eyeL, gy, gx, 0); local(bone.eyeR, gy, gx, 0); }
  }
  // ---------- опора: пока лапа на полу, она прибита к месту, даже на повороте. Колено сгибает IK по двум костям
  const LEG = [['armL', 'foreL', 'handL'], ['armR', 'foreR', 'handR'], ['thighL', 'shinL', 'footL'], ['thighR', 'shinR', 'footR']].map((n) => ({ step: meta.legs[n[2]] !== undefined, bat: null, k: 0, b: n.map((k) => bone[k]), off: meta.legs[n[2]], lock: null, d: new THREE.Vector3() })), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vt = new THREE.Vector3(), ax = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), fq = new THREE.Quaternion();
  const spin = (b, axis, a) => { if (Math.abs(a) < 1e-5) return; q.setFromAxisAngle(axis, a); b.parent.getWorldQuaternion(pw); b.quaternion.premultiply(pw.clone().invert().multiply(q).multiply(pw)); b.updateWorldMatrix(false, true); }, ang = (u, w) => Math.acos(clamp(u.dot(w) / (u.length() * w.length() || 1), -1, 1));
  function plant(dt) {
    gltf.scene.updateWorldMatrix(true, true); const u = act.walk.time / act.walk.getClip().duration, on = now === 'walk' && act.walk.getEffectiveWeight() > .6;
    for (const l of LEG) {
      const [a, b, c] = l.b; c.getWorldPosition(vc); const ph = (u + l.off) % 1;
      if (l.bat || l.k > .01) { l.k += ((l.bat ? 1 : 0) - l.k) * (1 - Math.exp(-dt * (l.bat ? 13 : 8))); l.lock = null; if (l.bat) (l.aim ??= new THREE.Vector3()).lerp(l.bat, l.k < .1 ? 1 : 1 - Math.exp(-dt * 18)); l.d.copy(l.aim).sub(vc).multiplyScalar(l.k); } else if (l.step && on && ph < meta.duty) { l.lock ??= vt.copy(vc).add(l.d).clone(); l.d.set(l.lock.x - vc.x, 0, l.lock.z - vc.z).clampLength(0, .22); } else { l.lock = null; l.d.multiplyScalar(Math.exp(-dt * 9)); }
      if (l.d.lengthSq() < 1e-7) continue; c.getWorldQuaternion(fq); a.getWorldPosition(va); b.getWorldPosition(vb); vt.copy(vc).add(l.d);
      const A = va.distanceTo(vb), B = vb.distanceTo(vc), T = clamp(va.distanceTo(vt), .02, (A + B) * .995), cos = (x, y, z) => Math.acos(clamp((x * x + y * y - z * z) / (2 * x * y), -1, 1)); ab.copy(vb).sub(va); ac.copy(vc).sub(va); ax.crossVectors(ac, ab).normalize(); const b0 = ang(ab.clone().negate(), vc.clone().sub(vb)), b1 = cos(A, B, T);
      spin(b, ax, b1 - b0); c.getWorldPosition(vc); if (Math.abs(vc.distanceTo(va) - T) > .004) spin(b, ax, 2 * (b0 - b1)); c.getWorldPosition(vc); ac.copy(vc).sub(va); vt.sub(va); ax.crossVectors(ac, vt); if (ax.lengthSq() > 1e-12) spin(a, ax.normalize(), ang(ac, vt));
      c.parent.getWorldQuaternion(pw); c.quaternion.copy(pw.invert().multiply(fq)); c.updateWorldMatrix(false, true);
    }
  }
  // микшер не переписывает кость, если в клипе она неподвижна: без возврата к чистой позе живые повороты копились бы каждый кадр
  const clean = Object.values(bone).map((b) => [b, b.quaternion.clone()]);

  // ---------- кирпичики сценок
  const wait = function* (s) { for (let t = 0; t < s; t += dt) yield; }, toCam = () => Math.atan2(camera.position.x - S.x, camera.position.z - S.z);
  const once = function* (n, fade = .2) { ended = null; to(n, fade); const len = act[n].getClip().duration + .5; for (let t = 0; t < len && ended !== n; t += dt) yield; to(BASE[S.pose], .3); };
  /** Сменить позу. Сидя лечь нельзя — сначала встаёт, как живой. */
  const pose = function* (p) { while (S.pose !== p) { const k = WAY[S.pose + '>' + p] ?? WAY[S.pose + '>stand'], was = S.pose; if (was === 'stand') { S.goal = S.face = null; for (let t = 0; t < .8 && (S.v > .03 || now !== 'idle'); t += dt) yield; } ended = null; to(k[0], .25); S.pose = 'busy'; for (let t = 0, len = act[k[0]].getClip().duration + .5; t < len && ended !== k[0]; t += dt) yield; S.pose = k[1]; to(BASE[k[1]], .3); } };
  const go = function* (x, z, { pace = 1, tol = .16, max = 9 } = {}) { yield* pose('stand'); S.goal = { x, z }; S.pace = pace; for (let t = 0; t < max && Math.hypot(S.goal.x - S.x, S.goal.z - S.z) > tol; t += dt) yield; S.goal = null; S.pace = 1; };
  const face = function* (a, max = 3) { if (S.pose !== 'stand') { if (Math.abs(wrap((typeof a === 'function' ? a() : a) - S.yaw)) < .5) return; yield* pose('stand'); } S.face = typeof a === 'function' ? a() : a; for (let t = 0; t < max && Math.abs(wrap(S.face - S.yaw)) > .12; t += dt) yield; S.face = null; };
  const api = { /** Лапы: 0 и 1 — передние или крылья. bat — точка, куда тянется. */ LEG, body, bone, act, S, P, L, ptr, mixer, wait, once, pose, go, face, toCam, room, get now() { return now; }, get name() { return name; }, get running() { return !!run; }, get T() { return T; },
    /** Начать сценку. Если питомец меняет позу, даём закончить: телом не щёлкаем. */
    play(gen, n = '') { const held = S.pose === 'busy' ? (function* () { for (let t = 0; t < 2 && S.pose === 'busy'; t += dt) { if (ended === now) { const k = Object.values(WAY).find((w) => w[0] === now); S.pose = k ? k[1] : 'stand'; to(BASE[S.pose], .3); } yield; } if (S.pose === 'busy') { S.pose = 'stand'; to('idle', .3); } yield* gen; })() : gen; S.goal = S.face = null; S.pace = 1; P.nod = 0; P.look = null; P.tilt = 1; if (S.pose !== 'busy' && ONCE.includes(now)) to(BASE[S.pose], .35); run = held; name = n; }, flick(k = 3) { L.earL.v += k; L.earR.v += k; },
    tick(t, d) { T = t; dt = d; if (run) { try { if (run.next().done) run = null; } catch (e) { console.error(e); run = null; } } steer(); for (const [b, k] of clean) b.quaternion.copy(k); mixer.update(dt); for (const [b, k] of clean) k.copy(b.quaternion); S.close += (S.closeT - S.close) * (1 - Math.exp(-dt * 2.2)); body.position.set(S.x, 0, S.z); body.rotation.y = S.yaw; plant(dt); live(t, Math.max(.001, dt)); } };
  return api;
}
