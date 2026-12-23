"""Герой для браузера. Файл: длина заголовка (u32), JSON, массивы. Вершина 16 байт, волос 32 байта."""
import json, numpy as np
from shape import *
from groom import unit
import items as I
hexs = I.hexl
PR = 1.2  # координаты лежат в [-1.2, 1.2]

def ao(f, p, n, dirs=20, floor=True, size=1.0):
    """Сколько неба видно из точки: идём по полю расстояний во все стороны."""
    i = np.arange(dirs) + .5; ph = np.arccos(1 - 2 * i / dirs); th = np.pi * (1 + 5 ** .5) * i
    D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], -1).astype(np.float32); tot = np.zeros(len(p)); w = np.zeros(len(p))
    for d in D:
        c = np.maximum((n @ d) + .15, 0); vis = np.ones(len(p))
        for t in (.025, .055, .11, .2, .33):
            t *= size; q = p + n * .012 * size + d * t; dist = f(q)
            if floor: dist = np.minimum(dist, q[:, 2])
            vis = np.minimum(vis, np.clip(dist / (t * .42) + .25, 0, 1))
        tot += c * vis; w += c
    return (tot / np.maximum(w, 1e-6)).astype(np.float32)
q16 = lambda a: np.clip(np.round(a / PR * 32767), -32767, 32767).astype('<i2')
q8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype('i1')
u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype('u1')
root2 = lambda c: np.sqrt(np.clip(c, 0, 1))
class Pack:
    def __init__(s): s.b, s.o = [], 0
    def put(s, a):
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); o = s.o; s.b.append(b); s.o += len(b); return o
    def mesh(s, kind, v, n, c, a, tri, mat=0, w=0, **kw):
        V_ = np.zeros(len(v), np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4)])); V_['p'][:, :3] = q16(v); V_['p'][:, 3] = np.clip(a * 32767, 0, 32767); V_['n'][:, :3] = q8(n); V_['n'][:, 3] = q8(np.broadcast_to(mat, len(v)).astype(np.float32)); V_['c'][:, :3] = u8(root2(c)) if kind != 'sticker' else u8(c); V_['c'][:, 3] = u8(np.broadcast_to(w, len(v)))
        big = len(v) > 65535; return dict(kind=kind, v=s.put(V_), n=len(v), i=s.put(tri.astype('<u4' if big else '<u2').ravel()), ni=int(tri.size), big=big, **kw)
    def save(s, path, head):
        h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4)
        with open(path, 'wb') as fh: fh.write(np.uint32(len(h)).tobytes() + h + b''.join(s.b))
def solid(f, lo, hi, h):
    v, tr, q = grid_mesh(f, lo, hi, h); t = np.concatenate([tr.reshape(-1, 3), q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int64); n = normal(f, v, h * .4)
    for _ in range(2): v = v - n * f(v)[:, None] * .7
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    if (np.cross(b - a, c - a) * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v, t, n

def march(f, p, d):
    p, d = V(*p), unit(V(*d)[None])[0]
    for _ in range(200):
        s = float(f(p[None])[0]); p = p + d * s * .8
        if s < 2e-4: break
    return p
FIT = {  # посадка вещей на каждого героя
    'A': dict(fur=.020, rig=dict(neck=[.40, .56, .47], earz=[.90, 1.0], earx=[.06, .10])),
    'B': dict(fur=.048, rig=dict(neck=[.42, .60, .50], earz=[.93, 1.02], earx=[-1, -.9])),
    'C': dict(fur=.040, rig=dict(neck=[.18, .60, .30], earz=[.82, .94], earx=[.13, .18]))}

def save(path, sc, f, trunk, S, P, N, col, TAG, TOE, rng, EYES, er, L):
    pk = Pack(); parts = []; F = FIT[L['name']]
    for o in sc.objects:
        if o.type != 'MESH': continue
        me = o.data; me.calc_loop_triangles(); k = len(me.vertices); v = np.empty(k * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); nn = np.empty(k * 3, np.float32); me.vertices.foreach_get('normal', nn); nn = nn.reshape(-1, 3)
        t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); M = np.array(o.matrix_world, np.float32); w = v @ M[:3, :3].T + M[:3, 3]; wn = unit(nn @ np.linalg.inv(M[:3, :3]))
        kind = o.name.split('.')[0]
        if kind == 'lid' and (nn * v).sum() < 0: nn = -nn; wn = -wn
        c = np.zeros((k, 3), np.float32)
        if 'c' in me.color_attributes: q = np.empty(k * 4, np.float32); me.color_attributes['c'].data.foreach_get('color', q); c = q.reshape(-1, 4)[:, :3]
        else: c[:] = me.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3]
        local = kind in ('lid', 'eye'); g_ = {'armL': lambda p: arm(p, L, -1), 'armR': lambda p: arm(p, L, 1), 'clawL': lambda p: arm(p, L, -1), 'clawR': lambda p: arm(p, L, 1)}.get(kind, trunk); a = np.maximum(ao(f, w, wn), ao(g_, w, wn) * .86) if kind not in ('eye', 'glint') else np.ones(k, np.float32)
        if kind == 'lid': a = np.maximum(a, .62)
        parts.append(pk.mesh(kind, v if local else w, nn if local else wn, c, a, t.reshape(-1, 3), m=[float(x) for x in M.T.ravel()] if local else None))
    keep = {}; fur = FIT[L['name']]['fur']
    # наклейки: сетка, которая облегает тело
    spots = {'A': ((-.105, .235, .056, .22), (.112, .255, .054, -.20), (.0, .165, .048, .05)), 'B': ((-.115, .285, .062, .2), (.125, .215, .058, -.2), (-.01, .165, .054, .05)), 'C': ((-.165, .345, .062, .22), (.175, .315, .060, -.2), (.005, .235, .054, .05))}[L['name']]
    for x, z, R, an_ in spots:
        c0 = march(f, (x, -.9, z), (0, 1, 0)); n0 = normal(f, c0[None])[0]; X = unit(np.cross(n0, V(0, 0, 1))[None])[0] * -1; Z = np.cross(X, n0) * -1; Z = Z if Z[2] > 0 else -Z; X = X if X[0] > 0 else -X; k = 14
        uu, ww = np.meshgrid(np.linspace(-1, 1, k + 1), np.linspace(-1, 1, k + 1)); uu, ww = uu.ravel(), ww.ravel(); ca, sa = np.cos(an_), np.sin(an_); q = c0 + n0 * .08 + X * ((uu * ca - ww * sa) * R)[:, None] + Z * ((uu * sa + ww * ca) * R)[:, None]
        for _ in range(60): q = q - n0 * f(q.astype(np.float32))[:, None] * .8
        q = q.astype(np.float32); nq = unit(normal(f, q, .02) + n0); q = q + nq * (fur * .42 + .006); j = np.arange(k * (k + 1)).reshape(k, k + 1)[:, :-1].ravel(); t = np.concatenate([np.c_[j, j + 1, j + k + 2], np.c_[j, j + k + 2, j + k + 1]])
        parts.append(pk.mesh('sticker', q, nq, np.c_[uu * .5 + .5, .5 - ww * .5, 0 * uu], np.ones(len(q)), t, .5)); keep['sticker%d' % (len([m for m in parts if m['kind'] == 'sticker']) - 1)] = [*[float(v_) for v_ in c0], R * .98]
    # лоскут, на котором движок рисует рот: повторяет морду, координаты рта — x и z
    MX, MZ0, MZ1, nx, nz = .235, -.165, .105, 40, 34; xx, zz = np.meshgrid(np.linspace(-MX, MX, nx + 1), np.linspace(MZ0, MZ1, nz + 1)); q = np.stack([xx.ravel(), np.full(xx.size, -.55), zz.ravel() + MOUTH['z']], -1).astype(np.float32)
    for _ in range(140): q[:, 1] += np.clip(trunk(q), -.02, .05) * .7
    nq = normal(trunk, q, .006); ys = q[:, 1].copy(); q = q + nq * .005; j = np.arange((nx + 1) * nz).reshape(nz, nx + 1)[:, :-1].ravel(); t = np.concatenate([np.c_[j, j + 1, j + nx + 2], np.c_[j, j + nx + 2, j + nx + 1]])
    parts.append(pk.mesh('mouth', q, nq, np.tile(hexs('#9FBFC9'), (len(q), 1)), ao(trunk, q, nq), t, grid=dict(x=MX, z0=MZ0, z1=MZ1, nx=nx, nz=nz, y=[round(float(v), 4) for v in ys])))
    # волосы: корень, середина и кончик
    K = S.shape[1]; mid = (S[:, (K - 1) // 2] + S[:, K // 2]) / 2; e1, e2 = mid - S[:, 0], S[:, -1] - S[:, 0]; root = S[:, 0]; tag = TAG.astype(np.float32)
    if TOE:
        tp = np.concatenate([t[0] for t in TOE]); tn = np.concatenate([t[1] for t in TOE]); ts = np.concatenate([t[2] for t in TOE]); g = rng.random(len(tp)) < .22; tp, tn, ts = tp[g], tn[g], ts[g]
        root = np.r_[root, ts[:, 0]]; e1 = np.r_[e1, (ts[:, 1] + ts[:, 2]) / 2 - ts[:, 0]]; e2 = np.r_[e2, ts[:, 3] - ts[:, 0]]; N = np.r_[N, tn]; col = np.r_[col, np.tile([[.40, .48, .55]], (len(tp), 1))]; tag = np.r_[tag, np.zeros(len(tp))]
    order = rng.permutation(len(root)); root, e1, e2, N, col = root[order], e1[order], e2[order], N[order], col[order]; tag = tag[order]; A = ao(f, root, N)
    # руки двигаются: их тень на боку запекаем лишь слегка
    for k_, g_ in ((0, trunk), (-1, lambda p: arm(p, L, -1)), (1, lambda p: arm(p, L, 1))):
        m_ = tag == k_; A[m_] = np.maximum(A[m_], ao(g_, root[m_], N[m_]) * .86)
    ln = np.maximum(length(e2), length(e1)) + 1e-6; big = np.where(length(e2) > .014)[0]; gi = big[:640]; G = root[gi]
    idx = np.zeros((len(root), 3), np.uint32); wt = np.zeros((len(root), 3), np.float32)
    for i in range(0, len(root), 4000):
        d = ((root[i:i + 4000, None] - G[None]) ** 2).sum(-1) + .02 * np.maximum(0, .4 - N[i:i + 4000] @ N[gi].T) + 9. * (tag[i:i + 4000, None] != tag[gi][None]); j = np.argpartition(d, 3, 1)[:, :3]; w = 1 / (np.take_along_axis(d, j, 1) + 2e-4); idx[i:i + 4000] = j; wt[i:i + 4000] = w / w.sum(1, keepdims=True)
    H = np.zeros(len(root), np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('a', 'i1', 4), ('b', 'i1', 4), ('c', 'u1', 4), ('g', '<u4'), ('w', 'u1', 4)]))
    H['p'][:, :3] = q16(root); H['p'][:, 3] = (rng.random(len(root)) * 32767).astype(np.int16); H['n'][:, :3] = q8(N); H['n'][:, 3] = q8(tag); H['a'][:, :3] = q8(e1 / ln[:, None]); H['b'][:, :3] = q8(e2 / ln[:, None]); H['w'][:, 3] = np.clip(np.round(ln / .2 * 255), 1, 255)
    H['c'][:, :3] = u8(root2(col)); H['c'][:, 3] = u8(A); H['g'] = idx[:, 0] | idx[:, 1] << 10 | idx[:, 2] << 20; H['w'][:, :3] = np.round(wt * 255)
    gd = np.c_[G, N[gi], length(e2)[gi], tag[gi]].astype('<f4')
    pk.save(path, dict(look=L['name'], parts=parts, hair=dict(o=pk.put(H), n=len(H)), guides=dict(o=pk.put(gd), n=len(gi)), eye=dict(r=float(er)), tusks=[[float(o.matrix_world.translation.x), float(o.matrix_world.translation.y), float(o.matrix_world.translation.z)] for o in sc.objects if o.name.startswith('tusk')], keep=keep, rig=dict(F['rig'], arm=[list(ARM[L['name']][0]), list(ARM[L['name']][1])]))); print('export', L['name'], len(H), 'hair', pk.o // 1024, 'KB')
