// Клипы аниматора (KayKit Character Animations, Kay Lousberg, CC0) → каналы движка.
import { CHANNELS, CLIPS } from './clips.js';
const N = CHANNELS.length, ready = {};
const open = (name) => (ready[name] ??= (() => { const [T, F, s] = CLIPS[name], b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const d = Float32Array.from(new Int16Array(u.buffer), (v) => v / 4096), mean = new Float32Array(N); for (let i = 0; i < d.length; i++) mean[i % N] += d[i] / F; return { T, F, d, mean }; })());
export const length = (name) => open(name).T;
/** Кадр клипа в секунду t: корпус, грудь, голова, кисти, локти, стопы. Кисти и стопы в долях длины, x — наружу. */
export function sample(name, t, once) {
  const { T, F, d, mean } = open(name), q = (once ? Math.min(t, T) : ((t % T) + T) % T) / T * (F - 1), i = Math.min(F - 2, Math.floor(q)), k = q - i, at = (j) => { const p = (n) => d[Math.max(0, Math.min(F - 1, n)) * N + j], a = p(i - 1), b = p(i), c = p(i + 1), e = p(i + 2); return b + .5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - e + k * (3 * (b - c) + e - a))); }; // Catmull — Rom: без рывков между кадрами
  const v = (j, s) => [at(j) * s, at(j + 1), at(j + 2)], m = (j, s) => [mean[j] * s, mean[j + 1], mean[j + 2]];
  return { turn: at(0), roll: at(1), pitch: at(2), c: [at(3), at(4), at(5)], head: [at(7), at(6), at(8)], L: v(9, -1), R: v(12, 1), EL: v(15, -1), ER: v(18, 1), LL: v(21, -1), LR: v(24, 1), FL: at(27), FR: at(28), up: Math.max(0, at(29)), sx: at(30), sz: at(31), meanL: m(9, -1), meanR: m(12, 1), meanH: [mean[7], mean[6], mean[8]], meanC: [mean[3], mean[4], mean[5]] };
}
