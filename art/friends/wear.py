"""Примерка: вещи сшиты на прежнего героя (art/monsters/wear), здесь они пересаживаются на круглых малышей. Blender не нужен.
python art/friends/wear.py [snezhok mila] [id …] — кладёт в public/pet/items; Мила и Уголёк делят одно тело. После правки тел в forms.js запустить снова.
Шляпы садятся на макушку, украшения заново огибают тело, очки ложатся по глазам, дужки обходят голову.
Считаем в старых мерках: рост 1, лицо в −Y, Z вверх. В файл уходят мерки приложения: рост 2, Y вверх, лицо в +Z."""
import gzip, json, os, subprocess, sys, tempfile, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../frost'))
from groom import unit
from shape import V, body, look, ss
from scipy.ndimage import gaussian_filter1d, map_coordinates
SRC = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4)]); VERT = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4), ('w', 'u1', 4)])
FAR = 3.2   # столько в единице int16; столько же стоит в public/pet/body.js
out3 = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], -1)

class Shape:
    """Корпус из public/pet/forms.js: расстояние до поверхности, нормаль и кости (таз, грудь, голова)."""
    def __init__(s, dir_, id_, part='core'):
        s.m = json.load(open(f'{dir_}/{id_}.json')); s.D = np.fromfile(f'{dir_}/{id_}-{part}.f32', '<f4').reshape(s.m['n'])
    def __call__(s, p): q = (np.stack([p[..., 0], p[..., 2], -p[..., 1]]) * 2 - np.array(s.m['lo']).reshape(3, *[1] * (p.ndim - 1))) / s.m['step']; return map_coordinates(s.D, q, order=1, mode='nearest') / 2
    def normal(s, p, e=.02): return unit(np.stack([s(p + V(*np.eye(3)[i] * e)) - s(p - V(*np.eye(3)[i] * e)) for i in range(3)], -1))
    def front(s, x, z):
        p = np.array([[x, -.68, z]], np.float32)
        for _ in range(200): p[:, 1] += np.clip(s(p), -.02, .05) * .8
        return p[0]
    def weights(s, p):
        y = p[:, 2] * 2; h = ss(*s.m['split'], y); c = ss(s.m['pelvis'] - .3, s.m['chest'] + .45, y) * (1 - h); w = np.round(np.stack([1 - c - h, c, h, h * 0], -1) * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); return w.astype('u1')

def read(path):
    raw = gzip.open(path).read(); n = int(np.frombuffer(raw, '<u4', 1)[0]); return json.loads(raw[4:4 + n]), raw, 4 + n
def source(id_):
    h, raw, b = read(f'{HERE}/../monsters/wear/{id_}.bin.gz'); out = []
    for m in h['parts']:
        v = np.frombuffer(raw, SRC, m['n'], b + m['v']); t = np.frombuffer(raw, '<u4' if m['big'] else '<u2', m['ni'], b + m['i']).reshape(-1, 3).astype(int)
        out.append(dict(p=v['p'][:, :3] / 32767 * 1.2, a=v['p'][:, 3].copy(), n=v['n'][:, :3] / 127., m=v['n'][:, 3].copy(), c=v['c'].copy(), t=t, alpha=m.get('alpha')))
    return h, out
# ---------- шея: высота над линией шеи и отступ от тела переносятся с одного тела на другое
AZ = np.linspace(-np.pi, np.pi, 181); ZZ = np.arange(0, 1.06, .01)
class Neck:
    """Туловище в координатах «угол, высота». line — высота линии спереди, по бокам и сзади: под рот и над плечами."""
    def __init__(s, f, line, drape=.55, solid=False):
        r = np.arange(.62, 0, -.005, dtype=np.float32); A, Z, R = np.meshgrid(AZ, ZZ, r, indexing='ij'); q = np.stack([R * np.sin(A), -R * np.cos(A), Z], -1).astype(np.float32); D = np.concatenate([f(q[i:i + 20]) for i in range(0, len(q), 20)]); hit = D < 0; T = np.where(hit.any(-1), r[hit.argmax(-1)], .02)
        u = np.abs(AZ); s.z = np.where(u < np.pi / 2, line[0] + (line[1] - line[0]) * ss(0, np.pi / 2, u), line[1] + (line[2] - line[1]) * ss(np.pi / 2, np.pi, u))
        if solid:
            for i in range(len(AZ)): k = min(len(ZZ) - 1, int(s.z[i] / .01)); T[i, k:] = T[i, k]     # выше шеи голова не считается
        for k in range(len(ZZ) - 2, -1, -1): T[:, k] = np.maximum(T[:, k], T[:, k + 1] - drape * .01)     # ткань не заворачивается под живот
        T = gaussian_filter1d(gaussian_filter1d(T[:-1], 2.5, axis=0, mode='wrap'), 1.5, axis=1); s.T = np.r_[T, T[:1]]
    @staticmethod
    def at(T, a, z): return map_coordinates(T, [(a + np.pi) / (2 * np.pi) * (len(AZ) - 1), np.clip(z / .01, 0, len(ZZ) - 1)], order=1, mode='nearest')
    def line(s, a): return np.interp(a, AZ, s.z)
    def R(s, a, z): return s.at(s.T, a, z)
def oldneck(): L = look('A'); return Neck(lambda p: body(p, L, arms=False), (.447 - .15 * .16, .447, .447 + .15 * .16), solid=True)
def neck_map(N, O, k, tall, lift):
    """Бант и медаль спереди сохраняют ширину, а лента за ними растягивается вокруг тела."""
    near = tall * O.R(np.zeros(1), O.line(np.zeros(1)))[0] / N.R(np.zeros(1), N.line(np.zeros(1)))[0]; u = np.linspace(0, np.pi, 400); w = ss(.5, 1.5, u); d = near + (1 - near) * np.pi / np.trapezoid(w, u) * w; ang = np.r_[0, np.cumsum((d[1:] + d[:-1]) / 2 * np.diff(u))]; ang *= np.pi / ang[-1]
    def go(p):
        a = np.arctan2(p[:, 0], -p[:, 1]); r = np.hypot(p[:, 0], p[:, 1]); h = p[:, 2] - O.line(a); off = r - O.R(a, p[:, 2]); a = np.sign(a) * np.interp(np.abs(a), u, ang); z = N.line(a) + h * tall; R = N.R(a, z) + off * k + lift; return np.stack([R * np.sin(a), -R * np.cos(a), z], -1)
    return go

# ---------- лицо: очки растянуты под расстояние между глазами, линзы повёрнуты по поверхности
EX, EZ = .103, .716
def turn(n): a = np.arctan2(n[0], -n[1]); c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def face_map(f, plane, lift):
    F = f.m['face']; k = F['gap'] / 2 / EX; spots = [f.front(s * F['gap'] / 2, F['y'] / 2) for s in (-1, 1)]; N = [f.normal(c[None])[0] for c in spots]; end = -.02      # дужка кончается сбоку, там, где было бы ухо
    def spot(i, p): n = N[i] * .6 + V(0, -.4, 0); n = unit(n[None])[0]; q = (p - [(-EX, EX)[i], plane, EZ]) * k; return spots[i] + n * lift + q @ turn(n).T
    def go(p):
        far = max(.06, FARY - plane); back = np.maximum(0, p[:, 1] - plane - .02) * ss(EX + .02, EX + .06, np.abs(p[:, 0])); p0 = p.copy(); p0[:, 1] -= back; u = ss(-EX * .35, EX * .35, p[:, 0])[:, None]; q = spot(0, p0) * (1 - u) + spot(1, p0) * u
        s = back / (far - .02); q[:, 1] += np.where(s > 0, s * (end - spots[0][1] + lift), 0)
        side = np.stack([np.full(len(q), .66), q[:, 1], q[:, 2]], -1).astype(np.float32)
        for _ in range(120): side[:, 0] -= np.clip(f(side), -.02, .05) * .8
        thick = np.abs(p[:, 0]) - np.interp(p[:, 1], YS, XIN); x = np.maximum(side[:, 0], 0) + .012 + np.clip(thick, 0, .05) * k; w = ss(.0, .12, s); q[:, 0] = np.sign(q[:, 0]) * np.where(s > 0, np.abs(q[:, 0]) * (1 - w) + np.maximum(x, np.abs(q[:, 0]) * 0) * w, np.abs(q[:, 0])); return q
    YS = XIN = None; FARY = 0
    def fit(front):
        nonlocal YS, XIN, FARY
        far = front[np.abs(front[:, 0]) > EX + .05]; FARY = front[:, 1].max(); YS = np.linspace(front[:, 1].min(), FARY + 1e-3, 24); XIN = np.array([np.abs(far[np.abs(far[:, 1] - y) < .012][:, 0]).min(initial=.3) for y in YS]); return go
    return fit, spot

# ---------- посадка на каждого
FIT = {  # шляпа: место, масштаб, наклон назад · шея: линия спереди, сбоку, сзади, отступ, длина · наклейки: x, z, размер
 'snezhok': dict(hat=((0, .0, .915), 1.6, .05), neck=(.435, .565, .63), k=1.4, tall=1.65, stick=[(-.180, .425, .165), (.175, .440, .160), (.0, .315, .150)]),
 'mila': dict(hat=((0, .0, .915), 1.6, .05), neck=(.355, .485, .56), k=1.4, tall=1.55, stick=[(-.205, .270, .150), (.200, .280, .145), (.0, .195, .130)]),
}
def head_map(place, k, back, z0=.885):
    c, s = np.cos(-back), np.sin(-back); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); return lambda p: V(*place) + ((p - [0, 0, z0]) * k) @ R.T

def phones(f):
    """Чашки ложатся на бока у глаз, дужка идёт над макушкой и не касается её."""
    k, zc = 1.35, f.m['face']['y'] / 2 + .01; X0 = float(np.linspace(.68, 0, 700)[np.argmax(f(np.stack([np.linspace(.68, 0, 700), np.zeros(700), np.full(700, zc)], -1)) < 0)]); z1 = zc + (.827 - .757) * k; T = np.linspace(-1.7, 1.7, 120); r = np.linspace(.8, .1, 700)
    away = np.array([r[np.argmax(f(np.stack([r * np.sin(t), r * 0, z1 + r * np.cos(t)], -1)) < 0)] for t in T]) + .02 + (.09 * k - .02) * ss(.9, 1.6, np.abs(T))
    def pad(p): x, y, z = p.T; return np.stack([np.sign(x) * (X0 - .004 + (np.abs(x) - .223) * k), (y + .06) * k, zc + (z - .757) * k], -1)
    def band(p):
        x, y, z = p.T; t = np.arctan2(x / .3, (z - .827) / .135); d = np.hypot(x, z - .827) * (1 - 1 / np.maximum(np.hypot(x / .3, (z - .827) / .135), .2)); R = np.interp(t, T, away) + d * k; return np.stack([R * np.sin(t), (y + .06) * k, z1 + R * np.cos(t)], -1)
    return pad, band

def normals(go, p, n):
    t = unit(np.cross(n, np.where(np.abs(n[:, 2:]) < .9, [[0, 0, 1.]], [[1., 0, 0]]))); s = np.cross(n, t); e = 4e-4; N = np.cross(go(p + t * e) - go(p - t * e), go(p + s * e) - go(p - s * e)); return unit(N * np.sign((np.cross(t, s) * n).sum(-1, keepdims=True)))

def dress(hero, f, full, O, out, only=()):
    F = FIT[hero]; N = Neck(f, F['neck']); os.makedirs(f'{out}/{hero}', exist_ok=True)
    def save(id_, parts, **kw):
        blob, at, rows = [], [0], []
        def put(a): r = a.tobytes(); r += b'\0' * (-len(r) % 4); o = at[0]; blob.append(r); at[0] += len(r); return o
        for q in parts:
            v = np.zeros(len(q['p']), VERT); v['p'][:, :3] = np.round(out3(q['p']) * 2 / FAR * 32767); v['p'][:, 3] = q['a']; v['n'][:, :3] = np.round(out3(q['n']) * 127); v['n'][:, 3] = q['m']; v['c'] = q['c']; v['w'] = f.weights(q['p']); big = len(v) > 65535
            rows.append({k: x for k, x in dict(v=put(v), i=put(q['t'].astype('<u4' if big else '<u2')), ni=int(q['t'].size), big=big, alpha=q.get('alpha')).items() if x is not None})
        j = json.dumps(dict(parts=rows, **kw)).encode(); j += b' ' * (-len(j) % 4); gz = gzip.compress(np.uint32(len(j)).tobytes() + j + b''.join(blob), 9, mtime=0); open(f'{out}/{hero}/{id_}.bin.gz', 'wb').write(gz); print(hero, id_, len(gz) // 1024, 'КБ', kw, flush=True)
    for id_ in [g[:-7] for g in sorted(os.listdir(f'{HERE}/../monsters/wear'))]:
        if only and id_ not in only: continue
        src, parts = source(id_); slot = 'neck' if src['attach'] in ('body', 'cloth') else 'face' if len(src['keep']) >= 2 and id_ != 'headphones' else 'head'; top = 0
        if slot == 'neck':
            tall = F['tall'] * {'bandana': .8, 'tie': .85, 'scarf': .85}.get(id_, 1)     # длинное не должно волочиться
            if id_ == 'cape': tall = (N.z[0] - .06) / (.478 - min(q['p'][:, 2].min() for q in parts))     # подол чуть выше пола
            go = neck_map(N, O, .6 if id_ == 'cape' else F['k'], tall, .004)
        elif slot == 'head': go = head_map(*F['hat'])
        else:
            front = np.concatenate([q['p'] for q in parts]); plane = float(np.median(front[np.abs(np.abs(front[:, 0]) - EX) < .07, 1])); fit, spot = face_map(f, plane, .028); go = (lambda p: spot(1, p)) if id_ == 'monocle' else fit(front)
        if id_ == 'headphones': pad, band = phones(f)
        fits = [(band if q['p'][:, 2].max() > .9 else pad) if id_ == 'headphones' else go for q in parts]; done = [dict(q, p=g(q['p']), n=normals(g, q['p'], q['n'])) for q, g in zip(parts, fits)]
        # top — верх шляпы, wide — ширина, axis — сколько вещи над самой макушкой: оттуда растёт сердечко
        P = np.concatenate([q['p'] for q in done]); axis = P[np.hypot(P[:, 0], P[:, 1]) < .035][:, 2]; hat = slot == 'head'
        save(id_, done, slot=slot, cloth=src['attach'] == 'cloth', top=round(float(P[:, 2].max()) * 2, 3) if hat else 0, axis=round(float(axis.max(initial=0)) * 2, 3) if hat else 0, wide=round(float(np.abs(P[:, 0]).max()) * 4, 3) if hat else 0)
    if not only or 'stickers' in only:
        for i, (x, z, size) in enumerate(F['stick']):
            c = full.front(x, z)[None]; n = full.normal(c)[0]; a = (.12, -.10, .06)[i]; r = unit(np.cross(n, [0, 0, 1])[None])[0]; r = r if r[0] > 0 else -r; u = np.cross(r, n) * np.sign(np.cross(r, n)[2]); r, u = r * np.cos(a) + u * np.sin(a), u * np.cos(a) - r * np.sin(a); M = 14
            U, W = np.meshgrid(np.linspace(0, 1, M + 1), np.linspace(0, 1, M + 1)); p = (c + n * .05 + ((U.ravel() - .5) * size)[:, None] * r + ((.5 - W.ravel()) * size)[:, None] * u).astype(np.float32)
            for _ in range(80): p -= n * np.clip(full(p) - .006, -.02, .03)[:, None] * .7
            k = np.arange((M + 1) ** 2).reshape(M + 1, -1); q0, q1, q2, q3 = (s.ravel() for s in (k[:-1, :-1], k[:-1, 1:], k[1:, :-1], k[1:, 1:])); C = np.zeros((len(p), 4), 'u1'); C[:, 0], C[:, 1] = np.round(U.ravel() * 255), np.round(W.ravel() * 255)
            save(f'sticker{i}', [dict(p=p, a=np.full(len(p), 32000), n=full.normal(p), m=np.full(len(p), 64), c=C, t=np.concatenate([np.stack([q0, q2, q1], -1), np.stack([q1, q2, q3], -1)]))], slot='stickers', top=0, axis=0, wide=0)
if __name__ == '__main__':
    a = sys.argv[1:]; t = time.time(); O = oldneck()
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['node', f'{HERE}/build.mjs', 'field', d], check=True)
        for h in [x for x in a if x in FIT] or FIT: dress(h, Shape(d, h), Shape(d, h, 'all'), O, f'{HERE}/../../public/pet/items', [x for x in a if x not in FIT])
    print(round(time.time() - t), 'с')
