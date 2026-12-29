"""Форма, цвет и шерсть новых питомцев. H = 1 от пола до макушки, лицо в -Y, Z вверх.
D Зефир — большой и мягкий, короткий плюш · E Бука — длинная лохматая шерсть · F Лопух — пуховый шар с ушами."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../frost'))
import numpy as np
from shape import V, length, ss, mix, smin, smax, ell, cap
from groom import unit

def hexl(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def path(p, pts, rs, k=.03):
    d = cap(p, pts[0], pts[1], rs[0], rs[1])
    for a, b, ra, rb in zip(pts[1:], pts[2:], rs[1:], rs[2:]): d = smin(d, cap(p, a, b, ra, rb), k)
    return d
def sym(p): m = p.copy(); m[..., 0] = np.abs(m[..., 0]); return m
def noise(p, s, seed=0):
    r = np.random.default_rng(seed); out = 0
    for _ in range(4): w = r.normal(0, s, 3); out = out + np.sin(p @ w.astype(np.float32) + r.uniform(0, 6))
    return out / 4

# face: полурасстояние между глазами, высота глаз, радиус, высота рта · mouth: размер рта · frame: [высота, ширина, центр] в рост и крупно
HEROES = {
 'D': dict(face=dict(ex=.120, ez=.700, r=.0500, mz=.625, sink=.66), K=.088, tooth=[.40, .03, .42], teeth=[0, 0], hair=100000, wide=.00095,
  arm=[[.235, -.02, .545], [.375, -.105, .300]], ar=(.076, .088), neck=[.50, .72, .56], earz=[.90, 1.0], earx=[-1, -.9], jelly=2.1, flop=1.0,
  iris=['#1b0f0c', '#8a5238'], irisR=1.62, exp=1.42, frame=[[1.27, .98, .475], [.80, .66, .65]]),
 'E': dict(face=dict(ex=.108, ez=.735, r=.0640, mz=.592, sink=.58), K=.138, tooth=[.46, .13, .40], teeth=[.55, 0], two=1, hair=92000, wide=.00112,
  arm=[[.285, -.02, .565], [.405, -.110, .255]], ar=(.070, .092), neck=[.40, .62, .48], earz=[.93, 1.02], earx=[-1, -.9], jelly=1.2, flop=1.0,
  iris=['#5a2405', '#f0a02c'], irisR=1.18, exp=1.18, frame=[[1.32, 1.06, .50], [.88, .76, .66]]),
 'F': dict(face=dict(ex=.122, ez=.600, r=.0600, mz=.490, sink=.56), K=.112, tooth=[.40, .03, .36], teeth=[.62, 0], two=1, hair=92000, wide=.00100,
  arm=[[.165, -.045, .335], [.262, -.150, .215]], ar=(.050, .060), neck=[.26, .40, .32], earz=[.52, .66], earx=[.25, .46], jelly=1.3, flop=2.4,
  iris=['#052f2b', '#2fc0a4'], irisR=1.24, exp=1.26, frame=[[1.24, 1.06, .50], [.90, .98, .57]]),
}
EARS = [(.150, .03, .800), (.245, .035, .945), (.385, .01, .895), (.445, -.02, .700)]   # Лопух: ухо встаёт и падает

def arm(p, L, side):
    a, b = L['arm']; ra, rb = L['ar']; f = lambda v: (side * v[0], v[1], v[2])
    d = cap(p, f(a), f(b), ra, rb); d = smin(d, ell(p, f((b[0], b[1], b[2] - .01)), (rb * 1.0, rb * 1.02, rb * 1.06), 2.1), .03)
    d = smin(d, cap(p, f((b[0] - rb * .5, b[1] - rb * .5, b[2] + .03)), f((b[0] - rb * .85, b[1] - rb * .95, b[2] + .012)), rb * .34, rb * .32), .025)
    if L['id'] == 'E':
        for dx, dy in ((-.45, -.62), (.12, -.78), (.62, -.45)): d = smin(d, ell(p, f((b[0] + dx * rb, b[1] + dy * rb, b[2] - rb * .72)), (rb * .34, rb * .36, rb * .46)), .020)
    return d

def trunk(p, L):
    m = sym(p); x, y, z = p[..., 0], p[..., 1], p[..., 2]
    if L['id'] == 'D':
        d = smin(ell(p, (0, 0, .345), (.345, .295, .285), 2.1), ell(p, (0, -.015, .700), (.250, .222, .205), 2.1), .24)
        d = smin(d, cap(m, (.135, -.01, .16), (.142, -.035, .078), .110, .092), .05)
        d = smin(d, path(p, [(0, .0, .86), (.004, .0, .935), (.034, -.005, .985), (.066, -.010, .982)], [.105, .058, .031, .015], .05), .07)   # завиток, как у зефира
        return np.maximum(d, .004 - z)
    if L['id'] == 'E':
        d = smin(ell(p, (0, 0, .36), (.315, .265, .285), 2.25), ell(p, (0, -.01, .70), (.275, .238, .235), 2.25), .20)
        d = smin(d, cap(m, (.135, -.01, .16), (.150, -.04, .070), .105, .092), .05)
        d = smin(d, ell(p, (0, -.200, .610), (.150, .070, .082), 2.1), .07)     # мягкая морда
        return np.maximum(d, .004 - z)
    d = smin(ell(p, (0, 0, .590), (.318, .280, .262), 2.12), ell(p, (0, .005, .225), (.205, .182, .180), 2.1), .09)
    d = smin(d, cap(m, (.095, -.01, .12), (.112, -.055, .058), .080, .066), .04)
    d = smin(d, ell(p, (0, -.245, .512), (.115, .055, .060), 2.0), .06)
    q = m.copy(); q[..., 1] = .012 + (m[..., 1] - .012) * 1.55
    return np.maximum(smin(d, path(q, EARS, [.050, .066, .074, .060], .05), .045), .004 - z)

def surf(f, x, z, y=-.6):
    for _ in range(160): y += float(f(V(x, y, z)[None])[0]) * .7
    return y

def eyes(L):
    F = L['face']; y = surf(lambda p: trunk(p, L), F['ex'], F['ez']); return [(s * F['ex'], y + F['r'] * F['sink'], F['ez']) for s in (-1, 1)]

# ---------- шерсть: длина, куда зачёсана, насколько торчит, цвет
def band(x, a, b, c, d): return ss(a, b, x) * (1 - ss(c, d, x))
def zones(p, n, L, tag=0):
    F = L['face']; x, z = np.abs(p[:, 0]), p[:, 2]; front = ss(-.02, -.12, p[:, 1]); e = np.hypot(x - F['ex'], z - F['ez']) / F['r']
    mx, mz = x / L['K'], (z - F['mz']) / L['K']
    return dict(front=front, eye=e, rim=front * (1 - ss(1.0, 1.55, e)), face=(tag == 0) * front * (1 - ss(1.4, 2.6, np.hypot(mx * .8, mz * 1.0))),
                brow=front * np.exp(-((z - F['ez'] - F['r'] * 1.55 + 1.4 * np.maximum(x - F['ex'], 0) ** 1.4 - .10 * (x - F['ex'])) / .0125) ** 2) * band(x, F['ex'] - F['r'] * .95, F['ex'] - F['r'] * .55, F['ex'] + F['r'] * .45, F['ex'] + F['r'] * .95),
                foot=1 - ss(.05, .13, z))
def ear_at(p):
    """Доля вдоль уха и насколько точка на его внутренней, передней стороне."""
    m = sym(p); best = np.full(len(p), 9.); u = np.zeros(len(p)); s = 0
    for a, b in zip(EARS, EARS[1:]):
        a, b = V(*a), V(*b); ab = b - a; h = np.clip((m - a) @ ab / (ab @ ab), 0, 1); d = length(m - a - h[:, None] * ab); u = np.where(d < best, s + h, u); best = np.minimum(d, best); s += 1
    return u / s, (best < .085) * ss(.60, .70, p[:, 2] + .25 * ss(.36, .42, m[:, 0]))

def fur(p, n, tag, L):
    """длина, направление, подъём, цвет, размер прядки, сила прядки"""
    r = zones(p, n, L, tag); x, y, z = p[:, 0], p[:, 1], p[:, 2]; ax = np.abs(x); F = L['face']; N = len(p); one = np.ones(N)
    away = np.stack([(ax - F['ex']) * np.sign(x), 0 * x, z - F['ez']], -1); down = np.stack([.35 * x, 0 * x, -one], -1)
    c = lambda h: hexl(h)[None] * np.ones((N, 1)); lay = lambda a, b, k: a + (b - a) * np.clip(k, 0, 1)[:, None]
    nz = noise(p, 14, 3)
    if L['id'] == 'D':
        l = .0205 * one; l = mix(l, .016, r['face']); l = mix(l, .034, ss(.93, .985, z)); t = down * .8; up = 1.0 * one
        col = lay(c('#ffe6d2'), c('#ff93ad'), ss(.52, .98, z + .03 * nz - .06 * r['face'])); col = lay(col, c('#ff6f95'), ss(.90, .97, z) * .8); col = lay(col, c('#ffc4bf'), .75 * (tag != 0) * ss(.55, .25, z)); size, hold = .010, .28
        col = lay(col, c('#ffe3da'), .15 * r['face'])
    elif L['id'] == 'E':
        l = mix(.070, .052, ss(.50, .80, z)) * one; l = mix(l, .050, 1. * (tag != 0)); l = mix(l, .030, r['foot']); l = mix(l, .017, r['face']); l = mix(l, .064, ss(.86, .93, z)); l = mix(l, .020, r['brow'])
        t = down.copy(); cr = ss(.84, .93, z); t = lay(t, np.stack([x * 2.2, .25 - y, .15 * one], -1), cr); up = mix(.55, .9, cr)
        belly = r['front'] * (1 - ss(.75, 1.15, np.hypot(ax / .185, (z - .335) / .200))) * (tag == 0)
        col = lay(c('#5b35c9'), c('#a06bff'), ss(.10, .85, z + .05 * nz)); col = lay(col, c('#d9b8ff'), .85 * belly); col = lay(col, c('#e6ccff'), .9 * r['face']); col = lay(col, c('#ff9fd0'), .55 * ss(.86, .96, z)); col = lay(col, c('#7a4df0'), .5 * (tag != 0) * ss(.45, .25, z)); size, hold = .024, .60
        col = lay(col, c('#35187f'), .85 * r['brow'])
    else:
        u, inner = ear_at(p); inner = inner * (tag == 0); l = .040 * one; l = mix(l, .034, ss(.40, .30, z)); l = mix(l, .026, 1. * (tag != 0)); l = mix(l, .020, r['foot']); l = mix(l, .018, r['face']); l = mix(l, mix(.022, .046, u), inner); l = mix(l, .016, r['brow'])
        t = np.stack([x, .4 * y, z - .66], -1) * 1.8 + down * .5; ed = np.stack([np.sign(x) * .6, 0 * x, .4 - 1.6 * u], -1); t = lay(t, ed, inner); up = mix(1.15, .55, inner)
        belly = r['front'] * (1 - ss(.7, 1.1, np.hypot(ax / .135, (z - .215) / .135))) * (tag == 0)
        col = lay(c('#ff8d1a'), c('#ffbe3d'), ss(.10, .80, z + .05 * nz)); col = lay(col, c('#ffe6b0'), .9 * belly); col = lay(col, c('#ffe2ae'), .85 * r['face']); col = lay(col, c('#ff7c4a'), .85 * inner * ss(.45, 1., u)); size, hold = .017, .50
        col = lay(col, c('#c96a10'), .75 * r['brow'])
    l = l * mix(1, .30, r['rim']); t = lay(t, away * 12, ss(2.4, 1.1, r['eye']) * r['front']); up = mix(up, .45, ss(1.9, 1.1, r['eye']) * r['front'])
    return l, t, up, np.clip(col, 0, 1), size, hold
