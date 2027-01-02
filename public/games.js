// Игры вместе с питомцем: шарик и пузыри. Рисуются на прозрачном холсте поверх 3D, поэтому одинаковы для всех питомцев.
// Размеры — в долях роста питомца (u). Мяч — только у того, кто умеет его приносить: он настоящий, в 3D (fetch в pet/paws.js).
const { abs, cos, hypot, max, min, sin, random, PI } = Math, clamp = (x, a, b) => min(b, max(a, x)), between = (a, b) => a + (b - a) * random();
const BALLS = [['#ffb3a7', '#ff7a6b', '#d94e46'], ['#a9d2ff', '#5fa8ff', '#2f76d6'], ['#ffe2a0', '#ffc24d', '#e0952a']];
/** Сколько секунд играют, прежде чем питомец предложит отдохнуть. */
const TIRED = 150;

/** crown() — где питомец, low() — где начинаются кнопки, gaze(x, y) — смотрит туда, reach(x, y) → где его кисти: тянется к предмету, без точки — опустил, swat() — ударил рукой, bump() — его коснулись: он рад, fetch(on) → true, если мяч у него свой, sfx(звук), onTired() — наигрался. */
export function createGames(canvas, { crown, low, gaze, reach, swat, bump, fetch, sfx, onTired }) {
  const ctx = canvas.getContext('2d'); let kind = null, own = false, raf = 0, last = 0, T = 0, balloon = null, bubbles = [], drops = [], blow = null, nextAt = 0, touched = -9, told = false;
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, size = () => [canvas.clientWidth, canvas.clientHeight];
  /** Тело питомца — овал. Меньше 1 — внутри. */
  const inside = (c, x, y, r) => hypot((x - c.x) / (c.u * .36 + r), (y - c.y - c.u * .5) / (c.u * .48 + r));
  const nudge = (wait) => { if (T - touched < wait) return false; touched = T; bump(); return true; };

  // ---------- шарик: летит медленно, вдвоём не дают ему упасть. Поле — рядом с питомцем, а не весь экран
  const field = (c) => { const [W] = size(), h = min(c.u * .72, W / 2 - 34); return [max(34, c.x - h), min(W - 34, c.x + h)]; }, groundOf = (c) => min(c.y + c.u * 1.06, low() - 6);
  function newBalloon(c) { const r = clamp(c.u * .135, 30, 62); balloon = { x: c.x + c.u * .3, y: max(r + 20, c.y - c.u * .25), vx: -c.u * .05, vy: 0, r, tilt: 0, sq: 0, sv: 0, c: BALLS[Math.floor(random() * BALLS.length)], row: 0, down: 0 }; }
  /** Толкнули снизу вверх: dir — куда вбок, от −1 до 1. */
  function hit(dir, k, c) { const b = balloon; b.vy = -c.u * k; b.vx = clamp(b.vx * .3 + dir * c.u * .34, -c.u * .45, c.u * .45); b.sv -= 7; b.down = 0; if (++b.row % 6 === 0) { spark(b.x, b.y, 16); sfx('catch'); nudge(0); } }
  function spark(x, y, n) { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + random() * .4, v = between(120, 260); drops.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 60, t: 0, star: BALLS[i % 3][0] }); } }
  function moveBalloon(c, h) {
    const b = balloon, u = c.u, [l, r] = field(c), g = groundOf(c); b.vy = min(u * .36, b.vy + u * .78 * h); b.vx *= Math.exp(-h * .7); b.vx += sin(T * 1.1) * u * .03 * h; b.x += b.vx * h; b.y += b.vy * h; if (b.x < l + b.r) { b.x = l + b.r; b.vx = abs(b.vx) * .8; } if (b.x > r - b.r) { b.x = r - b.r; b.vx = -abs(b.vx) * .8; } if (b.y < b.r + 6) { b.y = b.r + 6; b.vy = abs(b.vy) * .3; }
    if (b.y > g - b.r) { b.y = g - b.r; b.vy = 0; b.vx *= Math.exp(-h * 3); if (!b.down) { b.row = 0; sfx('pat'); b.sv -= 4; } b.down += h; if (b.down > 2.6) { bump(); touched = T; sfx('boing'); hit(b.x < c.x ? .35 : -.35, 1.25, c); } } // упал — не беда: питомец сам его подкинет
    const hands = b.vy > -u * .3 && b.y < g - b.r * 1.2 ? reach(b.x, b.y + b.r * .55) : reach(), palm = hands.find(([x, y]) => hypot(x - b.x, y - b.y) < b.r + u * .035); // тянется навстречу и бьёт ладонью
    if (palm && b.vy > -u * .12 && nudge(.4)) { swat(); sfx('boing'); spark(palm[0], palm[1] - 4, 5); hit(clamp((b.x - palm[0]) / b.r, -1, 1) * .55 + clamp((c.x - b.x) / (u * .5), -1, 1) * .55, between(.95, 1.12), c); }
    else if (b.vy > u * .05 && b.y < c.y + u * .35 && inside(c, b.x, b.y + b.r * .5, b.r * .35) < 1 && nudge(.35)) { sfx('boing'); hit(clamp((b.x - c.x) / (u * .4), -.8, .8) * .7 + between(-.25, .25), between(.86, 1.02), c); }
    b.sv += (-b.sq * 190 - b.sv * 9) * h; b.sq += b.sv * h; b.tilt += (clamp(b.vx / u * .9, -.5, .5) - b.tilt) * min(1, h * 5); gaze(b.x, b.y); moveDrops(c, h);
  }
  function drawBalloon(c) {
    const b = balloon, [light, mid, dark] = b.c, g = groundOf(c), k = clamp(1 - (g - b.r - b.y) / (c.u * 1.5), .12, 1); ctx.fillStyle = `rgba(8,40,54,${.22 * k})`; ctx.beginPath(); ctx.ellipse(b.x, g, b.r * (1.4 - .5 * k), b.r * .2, 0, 0, 2 * PI); ctx.fill(); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.tilt); ctx.scale(1 - b.sq * .5, 1 + b.sq * .5); const R = b.r;
    ctx.strokeStyle = '#ffffffc8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, R * 1.18); ctx.bezierCurveTo(R * .25 * sin(T * 2), R * 1.6, -R * .3, R * 1.9, R * .18 * sin(T * 1.6 + 1) - b.tilt * R, R * 2.25); ctx.stroke(); ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(0, R * 1.02); ctx.lineTo(R * .15, R * 1.22); ctx.lineTo(-R * .15, R * 1.22); ctx.fill();
    const f = ctx.createRadialGradient(-R * .32, -R * .42, R * .1, 0, 0, R * 1.15); f.addColorStop(0, light); f.addColorStop(.5, mid); f.addColorStop(1, dark); ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(0, R * 1.08); ctx.bezierCurveTo(-R * 1.25, R * .45, -R * 1.15, -R * 1.05, 0, -R * 1.05); ctx.bezierCurveTo(R * 1.15, -R * 1.05, R * 1.25, R * .45, 0, R * 1.08); ctx.fill(); ctx.fillStyle = '#ffffffd8'; ctx.beginPath(); ctx.ellipse(-R * .42, -R * .48, R * .16, R * .28, .6, 0, 2 * PI); ctx.fill(); ctx.restore(); drawDrops();
  }

  // ---------- пузыри: держишь палец — надувается, коснулся — лопнул
  function pop(b) { bubbles = bubbles.filter((x) => x !== b); sfx('pop'); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI + random(); drops.push({ x: b.x + cos(a) * b.r, y: b.y + sin(a) * b.r, vx: cos(a) * b.r * between(2, 5), vy: sin(a) * b.r * between(2, 5), t: 0 }); } }
  const bubble = (x, y, r) => { const b = { x, y, r, t: 0, seed: random() * 9 }; bubbles.push(b); return b; };
  function moveBubbles(c, h) {
    const [W, H] = size(); if (T > nextAt && bubbles.length < 5) { nextAt = T + between(1.6, 2.8); const s = random() < .5 ? -1 : 1; bubble(clamp(c.x + s * c.u * between(.35, .6), 30, W - 30), c.y + c.u * between(.7, .95), c.u * between(.055, .10)); }
    if (blow) { blow.b.x = blow.x; blow.b.y = blow.y; blow.b.r = min(c.u * .17, blow.b.r + c.u * .11 * h); blow.b.t = 1; }
    for (const b of bubbles) { b.t += h; if (b === blow?.b) continue; b.y -= c.u * .10 * h; b.x += (sin(T * 1.3 + b.seed) * c.u * .05 + (c.x - b.x) * .10) * h; if (b.y < -b.r) bubbles = bubbles.filter((x) => x !== b); else if (b.t > .8 && inside(c, b.x, b.y, b.r * .6) < 1) { pop(b); nudge(.9); } } void H;
    moveDrops(c, h);
    const b = blow?.b ?? bubbles.filter((x) => x.t > .4).sort((p, q) => hypot(p.x - c.x, p.y - c.y - c.u * .3) - hypot(q.x - c.x, q.y - c.y - c.u * .3))[0]; if (b) gaze(b.x, b.y); const near = b && b !== blow?.b ? b : null, hands = near ? reach(near.x, near.y) : reach(), got = near && hands.find(([x, y]) => hypot(x - near.x, y - near.y) < near.r + c.u * .03); if (got) { swat(); pop(near); nudge(.9); } // лопает пальцем, лапой или крылом
  }
  function drawBubbles() {
    for (const b of bubbles) { const r = b.r * min(1, .2 + b.t * 1.8), w = 1 + .03 * sin(T * 5 + b.seed); ctx.save(); ctx.translate(b.x, b.y); ctx.scale(w, 2 - w); const g = ctx.createRadialGradient(0, 0, r * .55, 0, 0, r); g.addColorStop(0, '#ffffff0a'); g.addColorStop(.72, '#d6f2ff30'); g.addColorStop(.88, '#ffd0f26e'); g.addColorStop(.96, '#b4fff0a8'); g.addColorStop(1, '#ffffffd8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * PI); ctx.fill(); ctx.fillStyle = '#ffffffe8'; ctx.beginPath(); ctx.ellipse(-r * .42, -r * .46, r * .20, r * .11, -.75, 0, 2 * PI); ctx.fill(); ctx.fillStyle = '#ffffff90'; ctx.beginPath(); ctx.ellipse(r * .48, r * .50, r * .10, r * .05, -.75, 0, 2 * PI); ctx.fill(); ctx.restore(); }
    drawDrops();
  }
  function moveDrops(c, h) { for (const d of drops) { d.t += h / (d.star ? 2 : 1); d.x += d.vx * h; d.y += d.vy * h; d.vy += c.u * .8 * h; } drops = drops.filter((d) => d.t < .45); }
  function drawDrops() { for (const d of drops) { const k = 1 - d.t / .45; ctx.globalAlpha = .9 * k; ctx.fillStyle = d.star ?? '#fff'; ctx.beginPath(); if (d.star) for (let i = 0; i < 10; i++) { const a = i * PI / 5 + d.t * 8, q = i % 2 ? 4 : 9; ctx.lineTo(d.x + cos(a) * q, d.y + sin(a) * q); } else ctx.arc(d.x, d.y, 2.6, 0, 2 * PI); ctx.fill(); } ctx.globalAlpha = 1; }

  // ---------- палец
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = spot(e), c = crown(); if (!c || blow) return; canvas.setPointerCapture(e.pointerId);
    if (kind === 'balloon') { const b = balloon; if (b && hypot(b.x - x, b.y - y) < max(80, b.r * 2)) { sfx('throw'); hit(clamp((b.x - x) / b.r, -1, 1) * .8 + clamp((c.x - b.x) / (c.u * .6), -.5, .5) * .5, 1.05, c); } return; }
    const near = [...bubbles].reverse().find((b) => hypot(b.x - x, b.y - y) < max(30, b.r * 1.15)); if (near) { pop(near); nudge(1.4); } else if (bubbles.length < 12) blow = { id: e.pointerId, x, y, b: bubble(x, y, c.u * .03) };
  });
  canvas.addEventListener('pointermove', (e) => { const [x, y] = spot(e), g = blow; if (g?.id === e.pointerId) { g.x = x; g.y = y; } });
  const end = (e) => {
    if (blow?.id === e.pointerId) { blow.b.t = .5; blow = null; }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  function frame(now) {
    raf = requestAnimationFrame(frame); const h = min(.034, (now - last) / 1000 || 0), c = crown(); last = now; T += h; if (T > TIRED && !told) { told = true; onTired(); } if (own || !c) return;
    const dpr = min(devicePixelRatio || 1, 2), [W, H] = size(); if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (kind === 'balloon') { if (!balloon) newBalloon(c); moveBalloon(c, h); drawBalloon(c); } else { moveBubbles(c, h); drawBubbles(); }
  }
  const reset = () => { balloon = null; bubbles = []; drops = []; blow = null; ctx.clearRect(0, 0, canvas.width, canvas.height); };
  return {
    get kind() { return kind; }, /** Для проверки. */ get state() { return { balloon, bubbles, own }; },
    start(next) { if (!kind) { T = 0; told = false; } reset(); own = fetch(next === 'ball'); kind = next; nextAt = T + .3; touched = -9; canvas.hidden = own; cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { if (!kind) return; kind = null; cancelAnimationFrame(raf); reset(); canvas.hidden = true; fetch(false); reach(); },
  };
}
