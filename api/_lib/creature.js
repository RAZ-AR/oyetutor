// Голос зверька: записанная речь поднимается по высоте вместе с «размером головы», а интонация раскачивается сильнее.
/** Высота голоса каждые 10 мс, 0 — без голоса. */
export function pitchTrack(x, rate) {
  const D = Math.max(1, Math.round(rate / 8000)), sr = rate / D, n = Math.floor(x.length / D), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < D; k++) s += x[i * D + k]; y[i] = s / D; }
  const hop = sr * .01, win = Math.round(sr * .035), lo = Math.floor(sr / 480), hi = Math.ceil(sr / 75), out = [];
  for (let f = 0; f * hop + win + hi < n; f++) {
    const o = Math.round(f * hop); let e0 = 0; for (let i = 0; i < win; i++) e0 += y[o + i] ** 2;
    if (e0 / win < 1e-5) { out.push(0); continue; }
    const c = new Float32Array(hi + 1); let best = 0;
    for (let L = lo; L <= hi; L++) { let s = 0, e = 0; for (let i = 0; i < win; i++) { s += y[o + i] * y[o + i + L]; e += y[o + i + L] ** 2; } c[L] = s / Math.sqrt(e0 * e + 1e-9); if (c[L] > best) best = c[L]; }
    let L = lo; while (L < hi && !(c[L] > best * .9 && c[L] >= c[L + 1] && (L === lo || c[L] >= c[L - 1]))) L++;
    out.push(best > .55 ? sr / L : 0);
  }
  return out;
}
/** pitch — во сколько раз выше, bounce — насколько сильнее интонация (0 как было), out — частота результата. */
export function creature(x, rate, { pitch, bounce = 0, out = 24000 }) {
  const f0 = pitchTrack(x, rate), voiced = f0.filter(Boolean).sort((a, b) => a - b), mid = voiced[voiced.length >> 1] || 1;
  let last = 0; const dev = f0.map((f) => (last = f ? Math.max(-.6, Math.min(.6, Math.log2(f / mid))) : last * .9));
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i < dev.length - 1; i++) dev[i] = (dev[i - 1] + 2 * dev[i] + dev[i + 1]) / 4;
  const res = [], T = 12; let pos = 0; const base = rate / out;
  while (pos < x.length - 1) {
    const f = pos / (rate * .01), i = Math.min(dev.length - 1, f | 0), d = (dev[i] ?? 0) + ((dev[i + 1] ?? dev[i] ?? 0) - (dev[i] ?? 0)) * (f - (f | 0)), step = base * pitch * 2 ** (bounce * d);
    const cut = Math.min(1, 1 / step), R = Math.ceil(T / cut), c = Math.floor(pos); let s = 0, w = 0;
    for (let k = c - R + 1; k <= c + R; k++) { if (k < 0 || k >= x.length) continue; const t = (k - pos) * cut, a = t / T; if (Math.abs(a) >= 1) continue; const h = (t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (.5 + .5 * Math.cos(Math.PI * a)); s += x[k] * h; w += h; }
    res.push(w ? s / w : 0); pos += step;
  }
  return Float32Array.from(res);
}
