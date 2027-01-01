// Игры вместе с питомцем: мяч и пузыри. Рисуются на прозрачном холсте поверх 3D, поэтому одинаковы для всех питомцев.
// Размеры — в долях роста питомца (u). Зефир мяч приносит сам: у него мяч настоящий, в 3D (fetch в pet/zefir.js).
const { abs, cos, hypot, max, min, sin, random, PI } = Math, clamp = (x, a, b) => min(b, max(a, x)), between = (a, b) => a + (b - a) * random();
const BALLS = [['#ffb3a7', '#ff7a6b', '#d94e46'], ['#a9d2ff', '#5fa8ff', '#2f76d6'], ['#ffe2a0', '#ffc24d', '#e0952a']];
/** Сколько секунд играют, прежде чем питомец предложит отдохнуть. */
const TIRED = 150;

/** crown() — где питомец, low() — где начинаются кнопки, gaze(x, y) — смотрит туда, bump() — его коснулись: он рад, fetch(on) → true, если мяч у него свой, sfx(звук), onTired() — наигрался. */
export function createGames(canvas, { crown, low, gaze, bump, fetch, sfx, onTired }) {
  const ctx = canvas.getContext('2d'); let kind = null, own = false, raf = 0, last = 0, T = 0, ball = null, bubbles = [], drops = [], blow = null, held = null, nextAt = 0, touched = -9, told = false;
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, size = () => [canvas.clientWidth, canvas.clientHeight];
  /** Тело питомца — овал. Меньше 1 — внутри. */
  const inside = (c, x, y, r) => hypot((x - c.x) / (c.u * .36 + r), (y - c.y - c.u * .5) / (c.u * .48 + r));
  const nudge = (wait) => { if (T - touched < wait) return false; touched = T; bump(); return true; };

  // ---------- мяч: ребёнок бросает, питомец отбивает головой обратно
  function newBall(c) { const [W] = size(); ball = { x: clamp(c.x + c.u * .45, 40, W - 40), y: -40, vx: -c.u * .15, vy: 0, r: clamp(c.u * .13, 24, 46), a: 0, c: BALLS[Math.floor(random() * BALLS.length)], thrown: false }; }
  function moveBall(c, h) {
    const [W] = size(), b = ball, u = c.u, floor = min(c.y + u * 1.04, low() - 10);
    if (held) { b.x += (held.x - b.x) * min(1, h * 24); b.y += (min(held.y, floor - b.r) - b.y) * min(1, h * 24); b.vx = b.vy = 0; gaze(b.x, b.y); return; }
    b.vy += 3 * u * h; b.x += b.vx * h; b.y += b.vy * h; b.a += b.vx * h / b.r;
    if (b.x < b.r || b.x > W - b.r) { b.x = clamp(b.x, b.r, W - b.r); b.vx *= -.7; } if (b.y > floor - b.r) { b.y = floor - b.r; if (b.vy > u * .5) { b.vy *= -.55; sfx('pat'); } else b.vy = 0; b.vx *= Math.exp(-h * 1.6); }
    const speed = hypot(b.vx, b.vy); if (b.thrown && speed > u * .7 && inside(c, b.x, b.y, b.r * .5) < 1 && nudge(.3)) { const t = between(1, 1.25), to = W * (b.x < c.x ? between(.16, .36) : between(.64, .84)); b.vy = -u * between(1.55, 1.9); b.vx = (to - b.x) / t; b.thrown = false; sfx('boing'); }
    gaze(b.x, b.y);
  }
  function drawBall(c) {
    const b = ball, [light, mid, dark] = b.c, floor = min(c.y + c.u * 1.04, low() - 10), k = clamp(1 - (floor - b.r - b.y) / (c.u * 1.4), .15, 1); ctx.fillStyle = `rgba(8,40,54,${.28 * k})`; ctx.beginPath(); ctx.ellipse(b.x, floor, b.r * (1.5 - .5 * k), b.r * .24, 0, 0, 2 * PI); ctx.fill();
    ctx.save(); ctx.translate(b.x, b.y); const g = ctx.createRadialGradient(-b.r * .35, -b.r * .4, b.r * .1, 0, 0, b.r); g.addColorStop(0, light); g.addColorStop(.55, mid); g.addColorStop(1, dark); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 2 * PI); ctx.fill(); ctx.clip();
    ctx.save(); ctx.rotate(b.a); ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = b.r * .17; ctx.beginPath(); ctx.ellipse(0, 0, b.r * .99, b.r * .34, 0, 0, PI); ctx.stroke(); ctx.restore(); const d = ctx.createRadialGradient(-b.r * .3, -b.r * .35, b.r * .5, 0, 0, b.r * 1.02); d.addColorStop(0, '#0000'); d.addColorStop(1, '#3a101833'); ctx.fillStyle = d; ctx.fillRect(-b.r, -b.r, 2 * b.r, 2 * b.r); ctx.fillStyle = '#ffffffd0'; ctx.beginPath(); ctx.ellipse(-b.r * .36, -b.r * .45, b.r * .22, b.r * .13, -.7, 0, 2 * PI); ctx.fill(); ctx.restore();
  }

  // ---------- пузыри: держишь палец — надувается, коснулся — лопнул
  function pop(b) { bubbles = bubbles.filter((x) => x !== b); sfx('pop'); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI + random(); drops.push({ x: b.x + cos(a) * b.r, y: b.y + sin(a) * b.r, vx: cos(a) * b.r * between(2, 5), vy: sin(a) * b.r * between(2, 5), t: 0 }); } }
  const bubble = (x, y, r) => { const b = { x, y, r, t: 0, seed: random() * 9 }; bubbles.push(b); return b; };
  function moveBubbles(c, h) {
    const [W, H] = size(); if (T > nextAt && bubbles.length < 5) { nextAt = T + between(1.6, 2.8); const s = random() < .5 ? -1 : 1; bubble(clamp(c.x + s * c.u * between(.35, .6), 30, W - 30), c.y + c.u * between(.7, .95), c.u * between(.055, .10)); }
    if (blow) { blow.b.x = blow.x; blow.b.y = blow.y; blow.b.r = min(c.u * .17, blow.b.r + c.u * .11 * h); blow.b.t = 1; }
    for (const b of bubbles) { b.t += h; if (b === blow?.b) continue; b.y -= c.u * .10 * h; b.x += sin(T * 1.3 + b.seed) * c.u * .05 * h; if (b.y < -b.r) bubbles = bubbles.filter((x) => x !== b); else if (b.t > .8 && inside(c, b.x, b.y, b.r * .6) < 1) { pop(b); nudge(.9); } } void H;
    for (const d of drops) { d.t += h; d.x += d.vx * h; d.y += d.vy * h; d.vy += c.u * .8 * h; } drops = drops.filter((d) => d.t < .45);
    const b = blow?.b ?? bubbles.filter((x) => x.t > .4).sort((p, q) => hypot(p.x - c.x, p.y - c.y - c.u * .3) - hypot(q.x - c.x, q.y - c.y - c.u * .3))[0]; if (b) gaze(b.x, b.y);
  }
  function drawBubbles() {
    for (const b of bubbles) { const r = b.r * min(1, .2 + b.t * 1.8), w = 1 + .03 * sin(T * 5 + b.seed); ctx.save(); ctx.translate(b.x, b.y); ctx.scale(w, 2 - w); const g = ctx.createRadialGradient(0, 0, r * .55, 0, 0, r); g.addColorStop(0, '#ffffff0a'); g.addColorStop(.72, '#d6f2ff30'); g.addColorStop(.88, '#ffd0f26e'); g.addColorStop(.96, '#b4fff0a8'); g.addColorStop(1, '#ffffffd8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * PI); ctx.fill(); ctx.fillStyle = '#ffffffe8'; ctx.beginPath(); ctx.ellipse(-r * .42, -r * .46, r * .20, r * .11, -.75, 0, 2 * PI); ctx.fill(); ctx.fillStyle = '#ffffff90'; ctx.beginPath(); ctx.ellipse(r * .48, r * .50, r * .10, r * .05, -.75, 0, 2 * PI); ctx.fill(); ctx.restore(); }
    for (const d of drops) { ctx.fillStyle = `rgba(255,255,255,${.9 * (1 - d.t / .45)})`; ctx.beginPath(); ctx.arc(d.x, d.y, 2.6 * (1 - d.t), 0, 2 * PI); ctx.fill(); }
  }

  // ---------- палец
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = spot(e), c = crown(); if (!c || held || blow) return; canvas.setPointerCapture(e.pointerId);
    if (kind === 'ball') { if (ball && hypot(ball.x - x, ball.y - y) < max(56, ball.r * 1.8)) held = { id: e.pointerId, x, y, was: [[performance.now(), x, y]] }; return; }
    const hit = [...bubbles].reverse().find((b) => hypot(b.x - x, b.y - y) < max(30, b.r * 1.15)); if (hit) { pop(hit); nudge(1.4); } else if (bubbles.length < 12) blow = { id: e.pointerId, x, y, b: bubble(x, y, c.u * .03) };
  });
  canvas.addEventListener('pointermove', (e) => { const [x, y] = spot(e), g = held ?? blow; if (g?.id !== e.pointerId) return; g.x = x; g.y = y; if (held) { held.was.push([performance.now(), x, y]); while (held.was.length > 2 && held.was[0][0] < performance.now() - 90) held.was.shift(); } });
  const end = (e) => {
    if (blow?.id === e.pointerId) { blow.b.t = .5; blow = null; } if (held?.id !== e.pointerId) return; const c = crown(), a = held.was[0], t = max(.016, (performance.now() - a[0]) / 1000), u = c?.u ?? 300; let vx = (held.x - a[1]) / t, vy = (held.y - a[2]) / t; held = null; const s = hypot(vx, vy), k = min(1, 3.4 * u / (s || 1)); vx *= k; vy *= k;
    if (s < u * .25 && c) { const t2 = .75; vx = (c.x - ball.x) / t2; vy = -u * 1.55; } ball.vx = vx; ball.vy = vy; ball.thrown = true; sfx('throw'); }; // просто отпустил — мяч мягко летит к питомцу
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  function frame(now) {
    raf = requestAnimationFrame(frame); const h = min(.034, (now - last) / 1000 || 0), c = crown(); last = now; T += h; if (T > TIRED && !told) { told = true; onTired(); } if (own || !c) return;
    const dpr = min(devicePixelRatio || 1, 2), [W, H] = size(); if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (kind === 'ball') { if (!ball) newBall(c); moveBall(c, h); drawBall(c); } else { moveBubbles(c, h); drawBubbles(); }
  }
  const reset = () => { ball = null; bubbles = []; drops = []; held = blow = null; ctx.clearRect(0, 0, canvas.width, canvas.height); };
  return {
    get kind() { return kind; }, /** Для проверки. */ get state() { return { ball, bubbles, held, own }; },
    start(next) { if (!kind) { T = 0; told = false; } reset(); own = fetch(next === 'ball'); kind = next; nextAt = T + .3; touched = -9; canvas.hidden = own; cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { if (!kind) return; kind = null; cancelAnimationFrame(raf); reset(); canvas.hidden = true; fetch(false); },
  };
}
