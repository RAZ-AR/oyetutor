"""Собрать питомцев для браузера, без Blender: python build.py папка [D E F]. Нужны numpy и scikit-image."""
import sys, os, gzip, time
from heroes import *
from groom import sample, nearest
from export import Pack, ao, q16, q8, u8, root2
from skimage.measure import marching_cubes

def solid(f, lo, hi, h):
    n = [int((b - a) / h) + 1 for a, b in zip(lo, hi)]; ax = [np.arange(k, dtype=np.float32) * h + a for k, a in zip(n, lo)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = np.concatenate([f(P[i:i + 16]) for i in range(0, n[0], 16)])
    v, t, _, _ = marching_cubes(D, 0); v = (v * h + np.array(lo)).astype(np.float32); nn = normal(f, v); a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; g = np.cross(b - a, c - a)
    return v, (t[:, ::-1] if (g * nn[t[:, 0]]).sum() < 0 else t).astype(np.int64), nn, float(length(g).sum())
def normal(f, p, e=.002):
    g = np.stack([f(p + V(*np.eye(3)[i] * e)) - f(p - V(*np.eye(3)[i] * e)) for i in range(3)], -1); return unit(g)
def ball(seg=40):
    th = np.linspace(0, np.pi, seg // 2 + 1); ph = np.linspace(0, 2 * np.pi, seg + 1); T, P = np.meshgrid(th, ph, indexing='ij'); v = np.stack([np.sin(T) * np.cos(P), np.sin(T) * np.sin(P), np.cos(T)], -1).reshape(-1, 3); return v.astype(np.float32), quads(seg // 2, seg + 1)
def quads(rows, w): j = np.arange(w * rows).reshape(rows, w)[:, :-1].ravel(); return np.r_[np.c_[j, j + w, j + w + 1], np.c_[j, j + w + 1, j + 1]]
def rot(ax, a): c, s = np.cos(a), np.sin(a); i, j = [k for k in range(3) if k != ax]; M = np.eye(4); M[i, i] = M[j, j] = c; M[i, j], M[j, i] = (-s, s) if ax != 1 else (s, -s); return M
def at(c): M = np.eye(4); M[:3, 3] = c; return M

def strands(p, n, tag, L, rng, only=None):
    l, t, up, col, size, hold = fur(p, n, tag, L); N = len(p); l = l * rng.uniform(.70, 1.12, N) * np.where(rng.random(N) < .05, 1.35, 1)
    t = unit(t - n * (t * n).sum(-1)[:, None]); s = np.cross(n, t); a = rng.normal(0, .20, N) + .35 * noise(p, 30, 9); t = t * np.cos(a)[:, None] + s * np.sin(a)[:, None]; up = up + rng.normal(0, .10, N)
    cur = p - n * .001; pts = [cur]; K = 8
    for i in range(1, K):
        u = i / (K - 1); g = np.zeros_like(n); g[:, 2] = -.35 * u * ss(.02, .06, l); cur = cur + unit(n * (up * (1.25 - .8 * u))[:, None] + t * (.45 + .45 * u) + g) * (l / (K - 1))[:, None]; pts.append(cur)
    return np.stack(pts, 1).astype(np.float32), l, col, size, hold
def clump(S, P, tag, L, g, size, k, rng, tight):
    m = rng.random(len(P)) < 1 / max(1, len(P) * size ** 2 / 2.4); cs = P[m]; C = strands(cs, normal(g, cs), tag[m], L, np.random.default_rng(3))[0]; i, d = nearest(P, cs, size * 1.7)
    u = np.linspace(0, 1, S.shape[1])[None, :, None]; to = cs[i][:, None] + (P - cs[i])[:, None] * .12 + C[i] - C[i][:, :1]; shade = np.random.default_rng(5).normal(0, 1, len(cs))[i]
    return S + (to - S) * (k * u ** tight * (d < size * 1.6)[:, None, None]), shade

def build(id_, out):
    t0 = time.time(); L = dict(HEROES[id_], id=id_); F = L['face']; rng = np.random.default_rng(7); f0 = lambda p: trunk(p, L); all_ = lambda p: np.minimum(trunk(p, L), np.minimum(arm(p, L, -1), arm(p, L, 1)))
    pk = Pack(); parts = []; skins = []; E = eyes(L)
    for kind, g, tag, lo, hi in (('body', f0, 0, (-.56, -.40, -.02), (.56, .40, 1.08)), ('armL', lambda p: arm(p, L, -1), -1, (-.56, -.34, .08), (-.02, .16, .72)), ('armR', lambda p: arm(p, L, 1), 1, (.02, -.34, .08), (.56, .16, .72))):
        v, t, n, area = solid(g, lo, hi, .010); col = fur(v, n, np.full(len(v), tag), L)[3]; a = np.maximum(ao(all_, v, n), ao(g, v, n) * .86)
        parts.append(pk.mesh(kind, v, n, col * .9, a, t)); skins.append((g, v, t, area, tag))
    # глаза, веки, блики
    B, BT = ball(56); r = F['r']; lidc = fur(np.array([[F['ex'], E[1][1] - r, F['ez'] + r * 1.7]], np.float32), np.array([[0, -1, 0]], np.float32), np.zeros(1), L)[3][0] * .92
    if id_ == 'E': lidc = hexl('#a06bff')
    for s, c in zip((-1, 1), E):
        M = at(c) @ np.diag([r, r, r, 1]); parts.append(pk.mesh('eye', B, B, np.zeros((len(B), 3)), np.ones(len(B)), BT, m=M.T.ravel().tolist()))
        for gx, gz, gr in ((.30, .34, .20), (-.30, -.30, .085)):
            gy = -np.sqrt(1 - gx * gx - gz * gz); O = rot(2, np.arcsin(gx)) @ rot(0, -np.arcsin(gz)); w = (B * [gr * r, .0012, gr * r * 1.12]) @ O[:3, :3].T + np.array(c) + np.array([gx, gy, gz]) * r * 1.004
            parts.append(pk.mesh('glint', w, B, np.ones((len(B), 3)), np.ones(len(B)), BT))
        for up in (1, 0):
            R = r * 1.085; th = np.linspace(0, np.pi / 2, 24); prof = [(R * np.sin(q), R * np.cos(q)) for q in th] + [(R, -r * .05), (r * 1.045, -r * .07), (r * 1.008, -r * .03), (r * 1.006, r * .1)]; ph = np.linspace(0, 2 * np.pi, 65)
            v = np.array([[a * np.cos(q), a * np.sin(q), h] for a, h in prof for q in ph], np.float32); t = quads(len(prof) - 1, 65); n = np.zeros_like(v); X = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); [np.add.at(n, t[:, k], X) for k in range(3)]; n = unit(n); n = -n if (n[:65 * 20] * v[:65 * 20]).sum() < 0 else n
            M = at(c) @ rot(1, np.radians(-s * 6 if up else s * 3)) @ rot(0, -np.arcsin(.22 if up else -.86)) @ (np.eye(4) if up else rot(1, np.pi))
            parts.append(pk.mesh('lid', v, n, lidc + (hexl('#2c1a26') - lidc) * (.85 * up * (v[:, 2] < r * .085) * (v[:, 1] < r * .5))[:, None], np.full(len(v), .92), t, m=M.T.ravel().tolist()))
    if id_ in 'EF':   # нос
        z = F['mz'] + (.058 if id_ == 'E' else .046); w_, h_ = (.040, .027) if id_ == 'E' else (.026, .018); y = surf(f0, 0, z); q = B * [w_, w_ * .70, h_]; q[:, 0] *= 1 + .28 * B[:, 2]
        parts.append(pk.mesh('nose', q + [0, y - w_ * .30, z], unit(B / [w_, w_ * .70, h_]), np.tile(hexl('#ff7fa8' if id_ == 'E' else '#d9574a'), (len(B), 1)), np.ones(len(B)), BT))
    if id_ == 'E':    # мягкие рожки
        for s in (-1, 1):
            k = lambda p: path(p, [(s * .150, .01, .865), (s * .190, .005, .945), (s * .196, -.005, 1.005)], [.044, .031, .0125], .02); v, t, n, _ = solid(k, (min(s * .08, s * .26), -.07, .82), (max(s * .08, s * .26), .08, 1.05), .006)
            c = hexl('#ffe9c9') + (hexl('#ffb27a') - hexl('#ffe9c9')) * ss(.93, 1.02, v[:, 2])[:, None]; c = c * (1 - .16 * (np.sin(v[:, 2] * 190) > .75))[:, None]; parts.append(pk.mesh('horn', v, n, c, np.clip(.45 + ao(all_, v, n, 12, False, .5) * .6, 0, 1), t))
    # лоскут, на котором движок рисует рот
    MX, Z0, Z1, nx, nz = L['K'] * 1.55, -L['K'] * 1.35, L['K'] * .72, 44, 40; X, Z = np.meshgrid(np.linspace(-MX, MX, nx + 1), np.linspace(Z0, Z1, nz + 1)); q = np.stack([X.ravel(), np.full(X.size, -.55), Z.ravel() + F['mz']], -1).astype(np.float32)
    for _ in range(140): q[:, 1] += np.clip(f0(q), -.02, .05) * .7
    n = normal(f0, q, .006); ys = q[:, 1].copy(); q = q + n * .006; parts.append(pk.mesh('mouth', q, n, fur(q, n, np.zeros(len(q)), L)[3] * .8, ao(f0, q, n), quads(nz, nx + 1)[:, ::-1], grid=dict(x=MX, z0=Z0, z1=Z1, nx=nx, nz=nz, y=[round(float(v), 4) for v in ys])))
    # шерсть
    tot = sum(s[3] for s in skins); RS, NS, CS, TS = [], [], [], []
    for g, v, t, area, tag in skins:
        fc = zones(v, normal(g, v), L)['face'] if tag == 0 else np.zeros(len(v)); P = sample(v, t, int(L['hair'] * area / tot), rng, 1 + .9 * fc[t].mean(1)); N = normal(g, P); ok = P[:, 2] > .012
        # на лице волосы короче, поэтому их там больше
        for c in E: ok &= length(P - V(*c)) > r * 1.05
        if id_ == 'E' and tag == 0: ok &= ~((P[:, 2] > .90) & (np.hypot(np.abs(P[:, 0]) - .165, P[:, 1]) < .034))
        P, N = P[ok], N[ok]; T = np.full(len(P), tag); S, l, col, size, hold = strands(P, N, T, L, rng); S, sh = clump(S, P, T, L, g, size, hold, rng, 1.1); S, s2 = clump(S, P, T, L, g, size * .42, hold * .8, rng, 1.5)
        col = col * np.clip(1 + .07 * sh + .05 * s2 + rng.normal(0, .06, len(P)), .7, 1.25)[:, None]; RS.append(S); NS.append(N); CS.append(col); TS.append(T)
    S, N, col, tag = map(np.concatenate, (RS, NS, CS, TS)); o = rng.permutation(len(S)); S, N, col, tag = S[o], N[o], col[o], tag[o].astype(np.float32); root = S[:, 0]; mid = (S[:, 3] + S[:, 4]) / 2
    # кривая волоса проходит через середину: движок строит её по касательным, поэтому запас длины берём по факту
    e1, e2 = mid - root, S[:, -1] - root; A = ao(all_, root, N)
    for g, _, _, _, k in skins: m = tag == k; A[m] = np.maximum(A[m], ao(g, root[m], N[m]) * .86)
    ln = np.maximum(length(e2), length(e1)) + 1e-6; gi = np.where(length(e2) > .010)[0][:640]; G = root[gi]; H = np.zeros(len(root), np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('a', 'i1', 4), ('b', 'i1', 4), ('c', 'u1', 4), ('g', '<u4'), ('w', 'u1', 4)]))
    for i in range(0, len(root), 4000):
        k = slice(i, i + 4000); d = ((root[k, None] - G[None]) ** 2).sum(-1) + .02 * np.maximum(0, .4 - N[k] @ N[gi].T) + 9. * (tag[k, None] != tag[gi][None]); j = np.argpartition(d, 3, 1)[:, :3].astype(np.uint32); w = 1 / (np.take_along_axis(d, j.astype(int), 1) + 2e-4)
        H['g'][k] = j[:, 0] | j[:, 1] << 10 | j[:, 2] << 20; H['w'][k, :3] = np.round(w / w.sum(1, keepdims=True) * 255)
    H['p'][:, :3] = q16(root); H['p'][:, 3] = (rng.random(len(root)) * 32767).astype(np.int16); H['n'][:, :3] = q8(N); H['n'][:, 3] = q8(tag); H['a'][:, :3] = q8(e1 / ln[:, None]); H['b'][:, :3] = q8(e2 / ln[:, None]); H['w'][:, 3] = np.clip(np.round(ln / .2 * 255), 1, 255); H['c'][:, :3] = u8(root2(col)); H['c'][:, 3] = u8(A)
    lum = float(np.percentile(col @ [.3, .5, .2], 85)); rig = dict(neck=L['neck'], earz=L['earz'], earx=L['earx'], arm=L['arm'], K=L['K'], mouth=F['mz'], tooth=L['tooth'], teeth=L['teeth'], jelly=L['jelly'], flop=L['flop'], frame=L['frame'], iris=[hexl(h).tolist() for h in L['iris']], irisR=L['irisR'], face=[F['ex'] / .103, (F['ez'] - F['mz']) / .098], wide=L['wide'], lum=lum, exp=L['exp'], two=L.get('two', 0))
    pk.save(out + f'/{id_}.bin', dict(look=id_, parts=parts, hair=dict(o=pk.put(H), n=len(H)), guides=dict(o=pk.put(np.c_[G, N[gi], length(e2)[gi], tag[gi]].astype('<f4')), n=len(gi)), eye=dict(r=r), tusks=[], keep={}, rig=rig))
    b = open(out + f'/{id_}.bin', 'rb').read(); os.remove(out + f'/{id_}.bin'); gz = gzip.compress(b, 9, mtime=0); open(out + f'/{id_}.bin.gz', 'wb').write(gz); print(id_, len(H), 'волос', len(gz) // 1024, 'КБ', round(time.time() - t0, 1), 'с')
for k in sys.argv[2:] or HEROES: build(k, sys.argv[1])
