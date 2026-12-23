"""Укладка шерсти: длина, направление и прядки по областям. Чистый numpy, одни и те же волосы идут и в Blender, и в приложение."""
import numpy as np
from shape import *

def unit(v): return v / np.maximum(length(v), 1e-9)[..., None]
def bumpf(x, a, b, c, d): return ss(a, b, x) * (1 - ss(c, d, x))

def regions(p, n, L):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    front = ss(.15, .6, -n[:, 1])
    ex = np.hypot((x - EYE['x']) / 1.12, p[:, 2] - EYE['z']) / (EYE['r'] * L['eye'])
    f = ss(-.05, -.14, y)
    r = {}
    r['skin'] = f * (1 - ss(1.12, 1.62, ex))                                  # голая кожа глазниц
    r['skin'] = np.maximum(r['skin'], f * bumpf(z, .665, .69, .728, .748) * (1 - ss(.045, .085, x)))  # переносица
    r['muzzle'] = front * bumpf(z, .625, .640, .672, .70) * (1 - ss(.16, .23, x))
    r['chin'] = ss(-.02, -.12, y) * bumpf(z, .455, .50, .60, .625)
    r['crown'] = ss(.775, .84, z)
    r['brow'] = f * bumpf(z, .742, .752, .775, .80) * (1 - ss(.20, .24, x))
    r['ear'] = ss(.895, .925, z) * ss(.07, .09, x) if L['ears'] else np.zeros_like(x)
    r['arm'] = ss(.232, .25, x) * bumpf(z, .12, .16, .47, .53)
    r['foot'] = 1 - ss(.05, .11, z)
    dz = z - mouth_z(x)
    r['lip'] = front * np.exp(-(dz / .006) ** 2) * (1 - ss(.175, .20, x))
    return r

def lengths(p, n, r, L):
    z = p[:, 2]
    l = np.full(len(p), .031, dtype=np.float32)
    l = mix(l, .029, r['crown']); l = mix(l, .025, r['arm']); l = mix(l, .036, r['chin'])
    l = mix(l, .019, r['ear']); l = mix(l, .017, r['foot'])
    l = mix(l, .0085, r['muzzle']); l = mix(l, .017, r['brow'])
    cheek = ss(-.03, -.1, p[:, 1]) * bumpf(z, .60, .65, .72, .76); l = mix(l, np.minimum(l, mix(.011, .028, ss(.17, .24, np.abs(p[:, 0])))), cheek)
    l *= 1 - .96 * r['skin']; l *= 1 - .8 * r['lip']
    if L['bell']:
        long = (1 - r['skin']) * (1 - r['muzzle']) * mix(1, .35, r['brow'])
        l = mix(l, mix(.045, .082, ss(.75, .4, z)), long * ss(-.0, .2, np.abs(p[:, 0]) + ss(.6, .5, z)))
        crest = ss(.90, .945, z) * (1 - ss(.02, .10, np.abs(p[:, 0]))); l = mix(l, .034, ss(.80, .88, z)); l = mix(l, .105, crest)
    if L['ball']: l = np.minimum(l, .017)
    return l

def comb(p, n, r, L):
    """Куда зачёсана шерсть вдоль поверхности."""
    x, z = p[:, 0], p[:, 2]
    d = np.zeros_like(p); d[:, 2] = -1; d[:, 0] = .18 * x / .25
    c = np.stack([x * 1.6, .35 * p[:, 1] + .06, np.full_like(x, .16)], -1); c[:, 2] -= ss(.86, .95, z) * .16   # от центра лба вверх и назад, веером
    d = d * (1 - r['crown'])[:, None] + unit(c + 1e-6) * r['crown'][:, None]
    b = np.stack([np.sign(x) * .9, 0 * x - .2, 0 * x - .35], -1); d = d * (1 - r['brow'])[:, None] + b * r['brow'][:, None]
    ea = np.stack([(np.abs(x) - .137) * np.sign(x), p[:, 1] - .02, z - .92], -1); d = d * (1 - r['ear'])[:, None] + unit(ea) * r['ear'][:, None]
    if L['bell']:
        cr = ss(.88, .94, z) * (1 - ss(.02, .13, np.abs(x))); sw = np.stack([.75 - x * 5, 0 * x + .1, 0 * x + 1.1], -1); d = d * (1 - cr)[:, None] + unit(sw) * cr[:, None]
        return unit(d - n * (d * n).sum(-1)[:, None] * (1 - cr)[:, None])
    if L['ball']:
        d = unit(np.stack([x, .3 * p[:, 1], (z - .62)], -1))
    d -= n * (d * n).sum(-1)[:, None]
    return unit(d)

def sample(verts, tris, count, rng, weight=None):
    a, b, c = verts[tris[:, 0]], verts[tris[:, 1]], verts[tris[:, 2]]
    area = length(np.cross(b - a, c - a))
    if weight is not None: area = area * weight
    cum = np.cumsum(area); t = np.searchsorted(cum, rng.random(count) * cum[-1]).clip(0, len(tris) - 1)
    u, v = rng.random(count), rng.random(count); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
    u, v = u[:, None], v[:, None]
    return (a[t] + (b[t] - a[t]) * u + (c[t] - a[t]) * v).astype(np.float32)

def nearest(p, q, cell):
    """Индекс ближайшей точки q для каждой p; сетка вместо scipy."""
    lo = np.minimum(p.min(0), q.min(0)) - cell
    kq = np.floor((q - lo) / cell).astype(np.int64); dim = kq.max(0) + 4
    key = lambda k: (k[:, 0] * dim[1] + k[:, 1]) * dim[2] + k[:, 2]
    order = np.argsort(key(kq)); sk = key(kq)[order]
    kp = np.floor((p - lo) / cell).astype(np.int64)
    best = np.full(len(p), 1e9, np.float32); idx = np.zeros(len(p), np.int64)
    for i in range(-1, 2):
        for j in range(-1, 2):
            for k in range(-1, 2):
                kk = key(kp + [i, j, k]); s = np.searchsorted(sk, kk); e = np.searchsorted(sk, kk, 'right')
                for o in range(int((e - s).max(initial=0))):
                    m = s + o < e; qi = order[(s + o)[m]]; d = length(p[m] - q[qi]); w = np.where(m)[0]; g = d < best[w]
                    best[w[g]] = d[g]; idx[w[g]] = qi[g]
    return idx, best

def strands(p, n, L, rng, steps=8, lift=None, live=False):
    """Точки волос (N, steps, 3), радиус корня, оттенок."""
    r = regions(p, n, L)
    if live: r['lip'] = r['lip'] * 0
    l = lengths(p, n, r, L); t = comb(p, n, r, L); N = len(p)
    l = l * rng.uniform(.72, 1.12, N).astype(np.float32)
    fly = rng.random(N) < .05; l = np.where(fly, l * 1.4, l)
    up = mix(.42, .30, r['chin']); up = mix(up, .75, r['ear']); up = mix(up, .55, r['crown'] * (1 - r['ear'])); up = mix(up, .35, r['brow'])
    if lift is not None: up = lift
    up = mix(up, .8, r['crown'] * bumpf(p[:, 2], .775, .80, .82, .87)); up = up + rng.normal(0, .07, N) + fly * .25
    side = np.cross(n, t); ang = rng.normal(0, .16, N) + .22 * np.sin(p[:, 0] * 41 + 3 * np.sin(p[:, 2] * 23)) * np.cos(p[:, 2] * 31 + p[:, 1] * 17)
    tt = unit(t * np.cos(ang)[:, None] + side * np.sin(ang)[:, None])
    pts = np.zeros((N, steps, 3), np.float32); pts[:, 0] = p - n * .0015; cur = pts[:, 0].copy()
    for i in range(1, steps):
        u = i / (steps - 1); a = up * (1.25 - .95 * u)
        g = np.zeros_like(n); g[:, 2] = -.22 * u
        d = unit(n * a[:, None] + tt * (1.05 - .3 * a)[:, None] + g)
        cur = cur + d * (l / (steps - 1))[:, None]; pts[:, i] = cur
    return pts, l, r, fly
