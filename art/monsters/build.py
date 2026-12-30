"""Собрать монстров для браузера, без Blender: python build.py папка [D E F]. Нужны numpy, scipy и scikit-image."""
import sys, os, gzip, json, time
from shapes import *
from groom import sample, nearest
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
PR = 1.25   # столько в единице int16
q16 = lambda a: np.clip(np.round(a / PR * 32767), -32767, 32767).astype('<i2'); q8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype('i1'); u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype('u1')
VERT = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4), ('b', 'u1', 4), ('w', 'u1', 4)])
HAIR = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('a', 'i1', 4), ('e', 'i1', 4), ('c', 'u1', 4), ('g', '<u4'), ('gw', 'u1', 4), ('b', 'u1', 4), ('w', 'u1', 4)])

class Grid:
    """Поле расстояний в узлах сетки: нормали, тени и волосы берут его оттуда, это в сто раз быстрее."""
    def __init__(s, B, h):
        s.lo, s.h = np.array(B.lo) - .06, h; n = [int((b - a) / h) + 1 for a, b in zip(s.lo, np.array(B.hi) + .06)]; s.ax = [np.arange(k, dtype=np.float32) * h + a for k, a in zip(n, s.lo)]; P = np.stack(np.meshgrid(*s.ax, indexing='ij'), -1).astype(np.float32)
        s.D = np.concatenate([B.field(P[i:i + 12]) for i in range(0, n[0], 12)]).astype(np.float32)
    def __call__(s, p): q = (p - s.lo) / s.h; return map_coordinates(s.D, np.moveaxis(q, -1, 0), order=1, mode='nearest')
    def normal(s, p, e=.004): return unit(np.stack([s(p + V(*np.eye(3)[i] * e)) - s(p - V(*np.eye(3)[i] * e)) for i in range(3)], -1))
def ao(g, p, n, dirs=26):
    i = np.arange(dirs) + .5; ph = np.arccos(1 - 2 * i / dirs); th = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], -1).astype(np.float32); tot = np.zeros(len(p)); w = np.zeros(len(p))
    for d in D:
        c = np.maximum(n @ d + .15, 0); vis = np.ones(len(p))
        for t in (.022, .05, .10, .19, .32): q = p + n * .010 + d * t; vis = np.minimum(vis, np.clip(np.minimum(g(q), q[:, 2]) / (t * .42) + .25, 0, 1))
        tot += c * vis; w += c
    return (tot / np.maximum(w, 1e-6)).astype(np.float32)

def weights(B, p, names):
    """К какой кости привязана точка: кости ближайших кусков, у туловища — плавно по высоте."""
    _, D = B.field(p, True); W = np.zeros((len(p), len(names)), np.float32); k = np.exp(-np.maximum(D - D.min(-1, keepdims=True), 0) / .016); (a, b), (c, d) = B.ramp; ch, hd = ss(a, b, p[:, 2]), ss(c, d, p[:, 2])
    for i, (g, bone, *_ ) in enumerate(B.items):
        if bone == 'T': W[:, names['hips']] += k[:, i] * (1 - ch); W[:, names['chest']] += k[:, i] * ch * (1 - hd); W[:, names['head']] += k[:, i] * ch * hd
        elif bone[0] == 'E': u = ss(.70, .84, p[:, 2]); W[:, names['ear' + bone[1]]] += k[:, i] * (1 - u); W[:, names['ear2' + bone[1]]] += k[:, i] * u
        else: W[:, names[bone]] += k[:, i]
    j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w = w / w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return j.astype('u1'), q.astype('u1')

def paint(id_, B, p, n, tag, mat):
    """Цвет кожи и доля шерсти в точке. tag — имя группы куска."""
    x, y, z = p.T; ax = np.abs(x); N = len(p); c = lambda h: np.tile(hexl(h), (N, 1)); lay = lambda a, b, k: a + (b - a) * np.clip(k, 0, 1)[:, None]; nz, fine = noise(p, 9, 3), noise(p, 60, 4); front = ss(.02, -.10, y); arm = np.isin(tag, ['armL', 'armR']); leg = np.isin(tag, ['legL', 'legR']); fur = np.ones(N)
    eye = np.min([length(p - V(*e['c'])) / e['r'] for e in B.eyes], 0); mz = (z - B.mouth['z']) / B.mouth['K']; mx = ax / B.mouth['K']
    if id_ == 'D':
        col = c('#8a4fd0'); col = lay(col, c('#b27be8'), .6 * ss(-.2, .8, nz)); muz = np.maximum(ss(1.12, .96, np.hypot(ax / .205, (z - .560) / .118)) * ss(-.17, -.25, y), ss(1.1, .9, np.hypot(ax / .15, (z - .485) / .07)) * ss(-.17, -.25, y))
        col = lay(col, c('#d8a0f0'), muz * ss(-.6, .8, mz + .3 * nz)); hand = arm * ss(.175, .135, z); foot = leg * ss(.080, .055, z - .25 * (y + .05) * (y < -.05)); sock = ss(1.36, 1.20, eye); fur = 1 - np.max([muz, hand, foot, sock], 0); col = lay(col, c('#b5421a'), ss(.75, 1, fur))
        col = lay(col, c('#5d2ea0'), .5 * sock + .5 * hand * ss(.3, 1, fine)); col = lay(col, c('#7a3cc0'), .35 * ss(.2, 1.2, noise(p, 34, 8)) * muz)
        u = np.arctan2(z - .80, ax - .30); ring = .5 + .5 * np.sin(u * 30); horn = lay(c('#f3d9a4'), c('#6b3a63'), ss(.36, .44, ax + .4 * (.80 - z)) * .95); horn = horn * (.62 + .38 * ss(.05, .5, ring))[:, None]; col = np.where((mat == 1)[:, None], horn, col); col = np.where((mat == 2)[:, None], c('#4a2560') * 1.0, col); col = np.where((mat == 3)[:, None], c('#3a1450'), col)
    elif id_ == 'E':
        col = lay(c('#ff2f86'), c('#ff6aa8'), .6 * ss(-.6, .8, nz)); col = lay(col, c('#c11a86'), .75 * ss(.02, .16, y) + .4 * ss(.12, .03, z))
        r = np.random.default_rng(4); S = p[r.integers(0, N, 900)]; S = S[(S[:, 1] > -.10) | (S[:, 2] > .60)]; keep = []
        for i, q in enumerate(S):
            if all(length(q - S[k]) > .085 for k in keep): keep.append(i)
        d = np.full(N, 9.)
        for k in keep: d = np.minimum(d, length(p - S[k]) / (.022 + .030 * ((k * 37) % 17) / 17))
        spot = ss(1.08, .86, d + .12 * nz) * ss(1.15, 1.4, eye); col = lay(col, c('#7a1fc0'), spot * .92); col = lay(col, c('#a94cf0'), spot * ss(.6, .2, d) * .5)
        belly = front * np.maximum(ss(1.1, .92, np.hypot(ax / .135, (z - .285) / .165)), ss(.2, -.35, mz) * ss(-.09, -.14, y) * ss(1.25, 1.0, mx) * (z > .42)); belly = np.where(arm | leg | np.isin(tag, ['brmL', 'brmR']), 0, belly); scute = .86 + .14 * ss(.0, .35, np.abs(((z * 26 + ax * ax * 9) % 1) - .5) * 2)
        col = lay(col, c('#ffd84a') * scute[:, None], belly); tip = np.max([ss(.085, .055, length(p - V(*dict((q[0], q[2]) for q in B.joints)[f]))) for f in ('fingL', 'fingR', 'gnifL', 'gnifR')], 0) * 0; col = lay(col, c('#ff9a3c'), .85 * leg * ss(-.09, -.14, y)); col = lay(col, c('#ff8fb8'), .7 * ss(1.5, 1.1, eye)); col = np.where((mat == 1)[:, None], lay(c('#ff9a2e'), c('#ffe05a'), ss(.17, .20, y)), col); fur = fur * 0
    else:
        ear = np.isin(tag, ['earL', 'earR']); inner = ear * ss(.15, -.35, n[:, 1]); col = c('#1c49d8'); col = lay(col, c('#ff5fa0'), inner); vein = np.exp(-np.abs(np.sin((z * 1.0 - ax * .72) * 62 + 1.4 * nz)) / .16) * inner; col = lay(col, c('#c9266e'), .55 * vein); col = lay(col, c('#ff7a1f'), 1. * leg * ss(.30, .27, z)); col = lay(col, c('#ffab33'), .8 * leg * ss(-.05, -.12, y)); hand = arm * ss(.33, .28, z); col = lay(col, c('#ff7a1f'), hand)
        col = col * np.where(leg | (hand > .5), .84 + .16 * ss(-.2, .5, np.sin(z * 260)), 1)[:, None]; muz = ss(1.1, .92, np.hypot(ax / .122, (z - .380) / .062)) * ss(-.12, -.17, y); col = lay(col, c('#7fc4ff'), muz); sock = ss(1.16, 1.06, eye); col = lay(col, c('#59a8ff'), sock); fur = 1 - np.max([inner * ss(.62, .70, z), muz, hand, leg * ss(.30, .27, z), sock], 0); col = np.where((mat == 2)[:, None], c('#5a2a10'), col)
    return np.clip(col, 0, 1), np.clip(fur, 0, 1), eye

def coat(id_, B, p, n, tag, eye):
    """Шерсть: длина, куда зачёсана, подъём, цвет, размер и сила прядки."""
    x, y, z = p.T; ax = np.abs(x); N = len(p); one = np.ones(N); c = lambda h: np.tile(hexl(h), (N, 1)); lay = lambda a, b, k: a + (b - a) * np.clip(k, 0, 1)[:, None]; nz = noise(p, 9, 3); arm = np.isin(tag, ['armL', 'armR']); leg = np.isin(tag, ['legL', 'legR']); down = np.stack([.3 * x, 0 * x, -one], -1); front = ss(-.02, -.14, y)
    i = np.argmin([length(p - V(*e['c'])) for e in B.eyes], 0); away = p - np.array([e['c'] for e in B.eyes], np.float32)[i]
    if id_ == 'D':
        l = mix(.092, .066, ss(.45, .75, z)) * one; l = np.where(arm, mix(.050, .098, ss(.72, .34, z)), l); l = np.where(leg, .055, l); crest = ss(.83, .90, z) * ss(.17, .08, ax); l = mix(l, .105, crest); l = mix(l, .040, ss(2.0, 1.4, eye) * front); beard = front * ss(.50, .44, z) * ss(.36, .42, z) * ss(.17, .10, ax); l = mix(l, .115, beard)
        brow = front * np.exp(-((eye - 1.42) / .17) ** 2) * ss(.02, .06, z - .742) * ss(.21, .16, ax); l = mix(l, .058, brow)
        t = down.copy(); t = lay(t, np.stack([x * 5, 0 * x - .2, .9 * one], -1), crest); t = lay(t, np.stack([np.sign(x) * 1.0, -.15 * one, .25 * one], -1), brow); up = mix(.62, 1.1, crest); up = mix(up, .85, brow)
        s = np.sin(z * 27 + 2.2 * nz + 3.5 * ax); stripe = ss(.55, .85, s) * np.maximum(ss(-.06, .06, y), arm * 1.) * ss(.1, .2, z)
        col = lay(c('#ff4a12'), c('#ff8a1c'), ss(.15, .80, z + .10 * nz)); col = lay(col, c('#ffae62'), .8 * front * (1 - arm) * ss(.24, .12, ax) * ss(.50, .40, z)); col = lay(col, c('#a3104f'), .92 * stripe); col = lay(col, c('#c2185b'), .85 * np.maximum(arm * ss(.30, .20, z), leg * ss(.16, .07, z))); col = lay(col, c('#ffd23d'), .8 * crest); col = lay(col, c('#5a0a3c'), .97 * brow); size, hold = .030, .72
    else:
        ear = np.isin(tag, ['earL', 'earR']); l = .066 * one; l = mix(l, .046, ss(1.75, 1.2, eye) * front); crest = ss(.69, .73, z) * ss(.12, .05, ax) * ~ear; l = mix(l, .150, crest); l = np.where(ear, .024, l); l = np.where(arm, mix(.012, .040, ss(.33, .40, z)), l); l = np.where(leg, .03, l); tail = ss(.17, .22, y); l = mix(l, mix(.020, .085, ss(.42, .47, z)), tail); l = mix(l, .046, front * ss(.47, .42, z))
        t = np.stack([x * 1.6, .6 * y, (z - .50) * 1.1 - .30], -1) * 3; t = lay(t, np.stack([x * 7, .55 * one, 1.2 * one], -1), crest); t = np.where(ear[:, None], np.stack([np.sign(x) * .8, 0 * x, .7 * one], -1), t); up = np.where(ear, .5, mix(1.25, 1.1, crest))
        col = lay(c('#1a33d6'), c('#1f7bff'), ss(.32, .68, z + .10 * nz)); col = lay(col, c('#25d5ff'), .85 * ss(.60, .76, z + .06 * nz) * ~ear); col = lay(col, c('#ff4fa0'), .95 * np.maximum(crest * ss(.02, .05, np.abs(x + .012)) * 0 + crest, tail * ss(.40, .46, z))); col = lay(col, c('#8fe0ff'), .75 * front * ss(.46, .38, z) * ~arm); col = lay(col, c('#5b2bd8'), .55 * ss(.42, .62, noise(p, 22, 6))); size, hold = .019, .58
    if id_ == 'F':   # густая бровь дугой над единственным глазом
        brow = front * np.exp(-((eye - 1.50) / .13) ** 2) * ss(.55, .85, (z - .575) / np.maximum(length(away), 1e-3)); l = mix(l, .050, brow); t = lay(t, np.stack([x * 9, 0 * x - .5, .7 * one], -1), brow); up = mix(up, 1.0, brow); col = lay(col, c('#e0217f'), .97 * brow)
    t = lay(t, away * 14, ss(2.1, 1.15, eye) * front * (1 - brow)); l = l * mix(1, .45, ss(1.55, 1.15, eye)); up = mix(up, .55, ss(1.7, 1.15, eye) * front); d = np.hypot(np.maximum(ax / B.mouth['K'] - .6, 0), (z - B.mouth['z']) / B.mouth['K']); l = l * mix(1, .5, ss(1.0, .5, d) * front)
    return l, t, up, col, size, hold

def strands(id_, B, g, p, n, tag, eye, rng):
    l, t, up, col, size, hold = coat(id_, B, p, n, tag, eye); N = len(p); l = l * rng.uniform(.68, 1.12, N) * np.where(rng.random(N) < .05, 1.3, 1); t = unit(t - n * (t * n).sum(-1)[:, None] + 1e-6); s = np.cross(n, t); a = rng.normal(0, .20, N) + .42 * noise(p, 26, 9); t = t * np.cos(a)[:, None] + s * np.sin(a)[:, None]; up = up + rng.normal(0, .10, N); cur = p - n * .001; pts = [cur]; K = 8
    for i in range(1, K): u = i / (K - 1); gr = np.zeros_like(n); gr[:, 2] = -.45 * u * ss(.02, .07, l); cur = cur + unit(n * (up * (1.25 - .85 * u))[:, None] + t * (.45 + .45 * u) + gr) * (l / (K - 1))[:, None]; pts.append(cur)
    return np.stack(pts, 1).astype(np.float32), l, col, size, hold
def clump(id_, B, g, S, P, T, eye, size, k, rng, tight):
    m = rng.random(len(P)) < 1 / max(1, len(P) * size ** 2 / 2.4); cs = P[m]; C = strands(id_, B, g, cs, g.normal(cs), T[m], eye[m], np.random.default_rng(3))[0]; i, d = nearest(P, cs, size * 1.7); u = np.linspace(0, 1, S.shape[1])[None, :, None]; to = cs[i][:, None] + (P - cs[i])[:, None] * .10 + C[i] - C[i][:, :1]
    return S + (to - S) * (k * u ** tight * (d < size * 1.6)[:, None, None]), np.random.default_rng(5).normal(0, 1, len(cs))[i]

FIT = lambda x, z: np.stack([np.ones_like(x), x * x, z, z * z, x * x * z, x ** 4, z ** 3, x * x * z * z], -1)
INFO = {  # цвета и посадка: кожа век, радужка, губы, язык · кадр [высота, ширина, центр] в рост и крупно
 'D': dict(hair=96000, lid='#a566e0', iris=['#0d5a2e', '#8ff03a'], lip='#8c45c8', tongue='#ff5a7d', wide=.00115, frame=[[1.24, 1.30, .49], [.80, .84, .64]]),
 'E': dict(hair=0, lid='#ff4f98', iris=['#0a4a8c', '#2fe0ff'], lip='#d81b78', tongue='#8a3df0', wide=.001, frame=[[1.34, 1.10, .53], [.82, .76, .66]]),
 'F': dict(hair=88000, lid='#3f8dff', iris=['#a33a00', '#ffc81e'], lip='#3a78e8', tongue='#ff5a8c', wide=.00100, frame=[[1.24, 1.12, .52], [.88, .92, .58]]),
}
def build(id_, out):
    t0 = time.time(); B = HEROES[id_](); I = INFO[id_]; rng = np.random.default_rng(7); names = {j[0]: i for i, j in enumerate(B.joints)}; g = Grid(B, .0062); v, t, _, _ = marching_cubes(g.D, 0); v = (v * g.h + g.lo).astype(np.float32)
    v[:, 2] = np.maximum(v[:, 2], .001); n = g.normal(v, .005); a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; X = np.cross(b - a, c - a); area = float(length(X).sum()); t = (t[:, ::-1] if (X * n[t[:, 0]]).sum() < 0 else t).astype('<u4')
    def info(p): _, D = B.field(p, True); i = D.argmin(-1); return np.array([q[0] for q in B.items])[i], np.array([q[3] for q in B.items])[i]
    tag, mat = info(v); col, fur, eye = paint(id_, B, v, n, tag, mat); A = ao(g, v, n); bi, bw = weights(B, v, names); blob = []; at = [0]
    def put(a): r = a.tobytes(); r += b'\0' * (-len(r) % 4); o = at[0]; blob.append(r); at[0] += len(r); return o
    H = np.zeros(len(v), VERT); H['p'][:, :3] = q16(v); H['p'][:, 3] = np.clip(A * 32767, 0, 32767); H['n'][:, :3] = q8(n); H['n'][:, 3] = np.round(mat * 30); H['c'][:, :3] = u8(np.sqrt(col)); H['c'][:, 3] = u8(fur); H['b'], H['w'] = bi, bw; head = dict(look=id_, bones=[[k, names.get(p, -1), list(q)] for k, p, q in B.joints], mesh=dict(v=put(H), n=len(v), i=put(t), ni=int(t.size)))
    # поверхность под ртом: y как многочлен от x и z
    M = B.mouth; K = M['K']; x, z = np.meshgrid(np.linspace(-1.35 * K, 1.35 * K, 31), np.linspace(-1.25 * K, .75 * K, 27)); q = np.stack([x.ravel(), np.full(x.size, -.6), z.ravel() + M['z']], -1).astype(np.float32)
    for _ in range(160): q[:, 1] += np.clip(g(q), -.02, .05) * .8
    ok = (q[:, 1] < .0) & (info(q)[1] == 0); w = np.exp(-(np.hypot(x.ravel() / 1.1, z.ravel()) / K) ** 2)[ok]; F = FIT(x.ravel() / K, z.ravel() / K)[ok]; co = np.linalg.lstsq(F * w[:, None], q[ok, 1] * w, rcond=None)[0]; err = np.abs(F @ co - q[ok, 1])[w > .4].max()
    if I['hair']:
        P = sample(v, t.astype(int), int(I['hair'] * 1.5), rng, fur[t].mean(1) ** 1.5 * (1 + .8 * ss(2.2, 1.3, eye)[t].mean(1))); N = g.normal(P); tg, mt = info(P); _, fr, ey = paint(id_, B, P, N, tg, mt); ok = (rng.random(len(P)) < fr ** 2) & (P[:, 2] > .012) & (ey > 1.10) & (mt == 0); P, N, tg, ey = P[ok][:I['hair']], N[ok][:I['hair']], tg[ok][:I['hair']], ey[ok][:I['hair']]
        S, l, hc, size, hold = strands(id_, B, g, P, N, tg, ey, rng); S, s1 = clump(id_, B, g, S, P, tg, ey, size, hold, rng, 1.05); S, s2 = clump(id_, B, g, S, P, tg, ey, size * .42, hold * .8, rng, 1.5); hc = hc * np.clip(1 + .10 * s1 + .06 * s2 + rng.normal(0, .06, len(P)), .62, 1.32)[:, None]
        root = S[:, 0]; mid = (S[:, 3] + S[:, 4]) / 2; e1, e2 = mid - root, S[:, -1] - root; ln = np.maximum(length(e1), length(e2)) + 1e-6; A = ao(g, root, N); bi, bw = weights(B, root, names); gi = np.where(length(e2) > .012)[0][:640]; G = root[gi]; R = np.zeros(len(root), HAIR); top = bi[:, 0]
        for i in range(0, len(root), 4000):
            k = slice(i, i + 4000); d = ((root[k, None] - G[None]) ** 2).sum(-1) + .02 * np.maximum(0, .4 - N[k] @ N[gi].T) + .05 * (top[k, None] != top[gi][None]); j = np.argpartition(d, 3, 1)[:, :3].astype(np.uint32); w = 1 / (np.take_along_axis(d, j.astype(int), 1) + 2e-4); R['g'][k] = j[:, 0] | j[:, 1] << 10 | j[:, 2] << 20; R['gw'][k, :3] = np.round(w / w.sum(1, keepdims=True) * 255)
        R['p'][:, :3] = q16(root); R['p'][:, 3] = (rng.random(len(root)) * 32767).astype(np.int16); R['n'][:, :3] = q8(N); R['a'][:, :3] = q8(e1 / ln[:, None]); R['e'][:, :3] = q8(e2 / ln[:, None]); R['gw'][:, 3] = np.clip(np.round(ln / .2 * 255), 1, 255); R['c'][:, :3] = u8(np.sqrt(np.clip(hc, 0, 1))); R['c'][:, 3] = u8(A); R['b'], R['w'] = bi, bw
        head['hair'] = dict(o=put(R), n=len(R)); gd = np.concatenate([G, N[gi], length(e2)[gi, None], np.zeros((len(gi), 1)), bi[gi], bw[gi] / 255], 1).astype('<f4')
    else:   # без шерсти: направляющие всё равно нужны, по ним палец находит тело
        gi = rng.permutation(len(v))[:640]; gd = np.concatenate([v[gi], n[gi], np.zeros((640, 2)), bi[gi], bw[gi] / 255], 1).astype('<f4')
    head.update(guides=dict(o=put(gd), n=len(gd)), eyes=[dict(c=list(e['c']), r=e['r'], bone=names[e['bone']], n=unit(V(*e['n'])[None])[0].tolist()) for e in B.eyes], mouth=dict(z=M['z'], K=K, fit=co.tolist()), teeth=B.teeth, wide=I['wide'], frame=I['frame'], **{k: hexl(I[k]).tolist() for k in ('lid', 'lip', 'tongue')}, iris=[hexl(h).tolist() for h in I['iris']])
    h = json.dumps(head, default=float).encode(); h += b' ' * (-len(h) % 4); gz = gzip.compress(np.uint32(len(h)).tobytes() + h + b''.join(blob), 9, mtime=0); open(f'{out}/{id_}.bin.gz', 'wb').write(gz); print(id_, len(v), 'вершин', head.get('hair', {}).get('n', 0), 'волос', len(gz) // 1024, 'КБ, рот ±%.4f' % err, round(time.time() - t0, 1), 'с')
if __name__ == '__main__':
    for k in sys.argv[2:] or HEROES: build(k, sys.argv[1])
