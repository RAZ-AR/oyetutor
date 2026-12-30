"""Примерка: вещи сшиты на прежнего героя (art/monsters/wear), здесь они пересаживаются на монстров. Blender не нужен.
python art/monsters/wear.py public/pet/items [D E F] [id …] — после каждой пересборки модели: маска шерсти привязана к её волосам.
Шляпы переезжают целиком, украшения заново огибают шею, очки собираются по числу глаз: одна, две или три линзы."""
import gzip, json, os, sys, time
from shapes import *
from build import Grid, weights, q16, q8, u8, VERT, HAIR, PR
from shape import body, look
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4)])

def read(path):
    raw = gzip.open(path).read(); n = int(np.frombuffer(raw, '<u4', 1)[0]); return json.loads(raw[4:4 + n]), raw, 4 + n
def source(id_):
    h, raw, b = read(f'{HERE}/wear/{id_}.bin.gz'); out = []
    for m in h['parts']:
        v = np.frombuffer(raw, SRC, m['n'], b + m['v']); t = np.frombuffer(raw, '<u4' if m['big'] else '<u2', m['ni'], b + m['i']).reshape(-1, 3).astype(int)
        out.append(dict(p=v['p'][:, :3] / 32767 * 1.2, a=v['p'][:, 3].copy(), n=v['n'][:, :3] / 127., m=v['n'][:, 3].copy(), c=v['c'].copy(), t=t, alpha=m.get('alpha')))
    return h, out
def clip(P, d):
    """Оставить часть сетки, где d >= 0: рёбра режутся точно по границе, поэтому половинки очков сходятся без щели."""
    t = P['t']; s = d >= 0; k = s[t].sum(1); whole = t[k == 3]; keys = ('p', 'a', 'n', 'm', 'c'); new, tri, seen = {q: [] for q in keys}, [], {}
    def cut(i, j):
        key = (min(i, j), max(i, j))
        if key not in seen:
            seen[key] = len(d) + len(seen); f = d[key[0]] / (d[key[0]] - d[key[1]])
            for q in keys: new[q].append((P[q][key[0]] * (1 - f) + P[q][key[1]] * f))
        return seen[key]
    for T in t[(k == 1) | (k == 2)]:
        i = int(np.argmax(s[T] if s[T].sum() == 1 else ~s[T])); a, b, c = T[i], T[(i + 1) % 3], T[(i + 2) % 3]; ab, ac = cut(a, b), cut(a, c)
        tri += [(a, ab, ac)] if s[a] else [(ab, b, c), (ab, c, ac)]
    O = {q: np.concatenate([P[q], np.array(new[q]).reshape(-1, *P[q].shape[1:]).astype(P[q].dtype)]) for q in keys}; t = np.concatenate([whole, np.array(tri, int).reshape(-1, 3)]); u, i = np.unique(t, return_inverse=True)
    return dict({q: O[q][u] for q in keys}, t=i.reshape(-1, 3), alpha=P['alpha'])

# ---------- шея: высота над линией шеи и отступ от тела переносятся с одного тела на другое
AZ = np.linspace(-np.pi, np.pi, 181); ZZ = np.arange(0, 1.06, .01)
class Neck:
    """Туловище без рук и головы в координатах «угол, высота». line = (высота, наклон): z = a + b·y."""
    def __init__(s, f, line, drape=.55, least=0):
        r = np.arange(.62, 0, -.005, dtype=np.float32); A, Z, R = np.meshgrid(AZ, ZZ, r, indexing='ij'); q = np.stack([R * np.sin(A), -R * np.cos(A), Z], -1).astype(np.float32); D = np.concatenate([f(q[i:i + 20]) for i in range(0, len(q), 20)]); hit = D < 0; T = np.where(hit.any(-1), r[hit.argmax(-1)], .02); T = np.maximum(T, least)
        s.z = np.full(len(AZ), line[0])
        for _ in range(12): s.z = .5 * s.z + .5 * (line[0] - line[1] * np.cos(AZ) * s.at(T, AZ, s.z))
        s.z = gaussian_filter1d(s.z[:-1], 3, mode='wrap'); s.z = np.r_[s.z, s.z[:1]]
        for i in range(len(AZ)): k = min(len(ZZ) - 1, int(s.z[i] / .01)); T[i, k:] = T[i, k]     # выше шеи голова не считается
        for k in range(len(ZZ) - 2, -1, -1): T[:, k] = np.maximum(T[:, k], T[:, k + 1] - drape * .01)     # ткань не заворачивается под живот
        T = gaussian_filter1d(gaussian_filter1d(T[:-1], 2.5, axis=0, mode='wrap'), 1.5, axis=1); s.T = np.r_[T, T[:1]]
    @staticmethod
    def at(T, a, z): return map_coordinates(T, [(a + np.pi) / (2 * np.pi) * (len(AZ) - 1), np.clip(z / .01, 0, len(ZZ) - 1)], order=1, mode='nearest')
    def line(s, a): return np.interp(a, AZ, s.z)
    def R(s, a, z): return s.at(s.T, a, z)
OLD = None
def neck_map(N, k, tall, lift):
    global OLD
    if OLD is None: L = look('A'); OLD = Neck(lambda p: body(p, L, arms=False), (.447, .15))
    def go(p):
        a = np.arctan2(p[:, 0], -p[:, 1]); r = np.hypot(p[:, 0], p[:, 1]); h = p[:, 2] - OLD.line(a); off = r - OLD.R(a, p[:, 2]); z = N.line(a) + h * tall; R = N.R(a, z) + off * k + lift; return np.stack([R * np.sin(a), -R * np.cos(a), z], -1)
    return go

# ---------- лицо: цепочка линз. x вдоль цепочки, у каждого глаза свой размер, поворот и кость
EX, EZ, HALF = .103, .716, .070
def turn(n): a = np.arctan2(n[0], -n[1]); c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def pieces(P, n):
    """Половинки исходных очков, сдвинутые так, чтобы линз стало n."""
    x = P['p'][:, 0]; sh = lambda Q, d: dict(Q, p=Q['p'] + [d, 0, 0])
    if n == 2: return [P]
    if n == 1: return [sh(clip(P, -EX - x), EX), sh(clip(P, x - EX), -EX)]
    L, R = clip(P, -x), clip(P, x); return [sh(L, -EX), sh(clip(R, EX - R['p'][:, 0]), -EX), sh(clip(L, L['p'][:, 0] + EX), EX), sh(R, EX)]
class Face:
    def __init__(s, B, f, size, plane, round_):
        E = sorted(B.eyes, key=lambda e: e['c'][0]); s.E, s.f, s.y, s.round = E, f, plane, round_; s.X = {1: [0], 2: [-EX, EX], 3: [-2 * EX, 0, 2 * EX]}[len(E)]; s.k = [e['r'] * size for e in E]
    def spot(s, i, p):
        e = s.E[i]; n = unit(V(*e['n'])[None])[0]; q = p - [s.X[i], s.y, EZ]; return V(*e['c']) + n * (e['r'] * 1.16 + .006) + q @ turn(n).T * s.k[i]
    def mixed(s, p):
        """К какой линзе относится точка: у перемычки переход плавный."""
        W = np.zeros((len(p), len(s.X)))
        if len(s.X) == 1: W[:] = 1; return W
        W[:, 0] = 1
        for i in range(1, len(s.X)): m = (s.X[i] + s.X[i - 1]) / 2; g = EX - HALF; u = ss(m - g, m + g, p[:, 0])[:, None]; W *= 1 - u; W[:, i] = u[:, 0]
        return W
    def side(s, y, z):
        q = np.stack([np.full(len(y), .6), y, z], -1).astype(np.float32)
        for _ in range(120): q[:, 0] -= np.clip(s.f(q), -.02, .05) * .8
        return np.maximum(q[:, 0], 0)
    def go(s, arms):
        W = s.mixed; ys, xin = arms
        def f(p):
            w = W(p); q = sum(w[:, i:i + 1] * s.spot(i, p) for i in range(len(s.X)))
            if s.round:      # дужки обходят голову, а у Громыча сразу уходят под рога
                back = ss(s.y + .02, s.y + .10, p[:, 1]); k = s.k[0]; inner = np.abs(q[:, 0]) - k * (np.abs(p[:, 0]) - (s.X[-1] - EX) - np.interp(p[:, 1], ys, xin)); push = back * np.maximum(0, s.side(q[:, 1], q[:, 2]) + .008 - inner); q[:, 0] += np.sign(q[:, 0]) * push
            return q
        return f

# ---------- посадка на каждого
OPEN = {'crown', 'headphones', 'bow', 'bow-blue', 'bow-yellow', 'flower'}      # из-под них шерсть торчит
FIT = {  # шляпа: место, масштаб, наклон назад, кость · шея: линия, отступы, длина, над шерстью · очки: размер линзы · наклейки: x, z, размер
 'D': dict(hat=((0, -.055, .880), 1.08, .10, 'head'), neck=(.527, .66), k=1.1, tall=1.0, lift=.022, lens=14.6, stick=[(-.120, .300, .142), (.122, .315, .136), (.005, .205, .126)]),
 'E': dict(hat=((0, -.045, .930), .70, .06, 'eye0'), neck=(.440, .16), k=.95, tall=.92, lift=.001, lens=15.2, stick=[(-.082, .325, .094), (.086, .300, .092), (.0, .195, .086)]),
 'F': dict(hat=((0, .035, .705), 1.0, .20, 'head'), neck=(.405, .56), least=.195, k=1.0, tall=.85, lift=.004, lens=14.2, stick=[(-.300, .800, .125), (.305, .815, .120), (.180, .425, .105)]),
}
OWN = {  # отдельная посадка: (hero, вещь) → место, масштаб (число или по осям), наклон
 ('D', 'headphones'): ((0, -.02, .800), (1.18, 1.0, .92), 0, 'head', .72), ('E', 'headphones'): ((0, .055, .580), (1.10, 1, .62), .0, 'head', .72), ('F', 'headphones'): ((0, -.045, .555), (1.02, .95, .92), 0, 'head', .72),
}
def head_map(place, k, back):
    c, s = np.cos(-back), np.sin(-back); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); return lambda p, z0=.885: V(*place) + ((p - [0, 0, z0]) * np.asarray(k)) @ R.T

def normals(go, p, n):
    t = unit(np.cross(n, np.where(np.abs(n[:, 2:]) < .9, [[0, 0, 1.]], [[1., 0, 0]]))); s = np.cross(n, t); e = 4e-4; N = np.cross(go(p + t * e) - go(p - t * e), go(p + s * e) - go(p - s * e)); return unit(N * np.sign((np.cross(t, s) * n).sum(-1, keepdims=True)))

def dress(hero, out, only=()):
    B, F = HEROES[hero](), FIT[hero]; names = {j[0]: i for i, j in enumerate(B.joints)}; ones = lambda n, b: (np.tile([names[b], 0, 0, 0], (n, 1)).astype('u1'), np.tile([255, 0, 0, 0], (n, 1)).astype('u1')); os.makedirs(f'{out}/{hero}', exist_ok=True)
    full = Grid(B, .008); T = HEROES[hero](); T.items = [q for q in T.items if q[0] in ('trunk', 'nose') and not q[1].startswith(('tail', 'stalk', 'eye'))]; trunk = Grid(T, .008); N = Neck(trunk, F['neck'], least=F.get('least', 0))
    h, raw, b0 = read(f'{out}/../{hero}.bin.gz'); roots = lens = None
    if 'hair' in h: H = np.frombuffer(raw, HAIR, h['hair']['n'], b0 + h['hair']['o']); roots, lens = H['p'][:, :3] / 32767 * PR, H['gw'][:, 3] / 255 * .2
    def save(id_, parts, fur=None, **kw):
        blob, at = [], [0]
        def put(a): r = a.tobytes(); r += b'\0' * (-len(r) % 4); o = at[0]; blob.append(r); at[0] += len(r); return o
        rows = []
        for q in parts:
            v = np.zeros(len(q['p']), VERT); v['p'][:, :3] = q16(q['p']); v['p'][:, 3] = q['a']; v['n'][:, :3] = q8(q['n']); v['n'][:, 3] = q['m']; v['c'] = q['c']; v['b'], v['w'] = q['bw']; big = len(v) > 65535; rows.append({k: x for k, x in dict(v=put(v), n=len(v), i=put(q['t'].astype('<u4' if big else '<u2')), ni=int(q['t'].size), big=big, alpha=q.get('alpha'), sticker=q.get('sticker')).items() if x is not None})
        head = dict(parts=rows, **kw)
        if roots is not None:      # шерсть под вещью примята, а рядом не выше вещи
            d, _ = cKDTree(np.concatenate([q['p'] for q in parts])).query(roots, distance_upper_bound=.2); f = np.clip((np.minimum(d, .3) - (.022 if kw['slot'] == 'stickers' else .006)) * 1.25 / lens, .16, 1)
            if fur is not None: f = np.minimum(f, fur(roots))
            head['fur'] = put(np.round(f * 255).astype('u1'))
        j = json.dumps(head).encode(); j += b' ' * (-len(j) % 4); gz = gzip.compress(np.uint32(len(j)).tobytes() + j + b''.join(blob), 9, mtime=0); open(f'{out}/{hero}/{id_}.bin.gz', 'wb').write(gz); print(hero, id_, len(gz) // 1024, 'КБ', flush=True)
    ids = [f[:-7] for f in sorted(os.listdir(f'{HERE}/wear'))]
    for id_ in ids:
        if only and id_ not in only: continue
        src, parts = source(id_); slot = 'neck' if src['attach'] in ('body', 'cloth') else 'face' if len(src['keep']) >= 2 and id_ != 'headphones' else 'head'; done = []; fur = None; top = 0
        if slot == 'neck':
            tall = F['tall']
            if id_ == 'cape': low = min(q['p'][:, 2].min() for q in parts); tall = (N.line(0.) * 0 + N.z[0] - .055) / (.478 - low)     # подол чуть выше пола
            go = neck_map(N, F['k'], tall, F['lift'])
            for q in parts:
                P = go(q['p']); w = ss(*B.ramp[0], P[:, 2]); a = np.round(w * 255).astype('u1'); bw = (np.tile([names['chest'], names['hips'], 0, 0], (len(P), 1)).astype('u1'), np.stack([a, 255 - a, a * 0, a * 0], -1)); done.append(dict(q, p=P, n=normals(go, q['p'], q['n']), bw=bw))
        elif slot == 'head':
            place, k, back, bone, z0 = OWN.get((hero, id_), (*F['hat'], .885)); g = head_map(place, k, back); go = lambda p: g(p, z0)
            for q in parts: done.append(dict(q, p=go(q['p']), n=normals(go, q['p'], q['n']), bw=ones(len(q['p']), bone)))
            top = max(float(q['p'][:, 2].max()) for q in done)
            if id_ not in OPEN: r = .165 * k; fur = lambda p: np.where((np.hypot(p[:, 0] - place[0], p[:, 1] - place[1]) < r) & (p[:, 2] > place[2] - .10), .12, 1)
        else:
            front = np.concatenate([q['p'] for q in parts]); near = np.abs(np.abs(front[:, 0]) - EX) < HALF; plane = float(np.median(front[near, 1])); U = Face(B, trunk, F['lens'], plane, hero == 'F'); one = id_ == 'monocle'
            far = front[np.abs(front[:, 0]) > EX + .05]; ys = np.linspace(front[:, 1].min(), front[:, 1].max() + 1e-3, 24); xin = np.array([np.abs(far[np.abs(far[:, 1] - y) < .012][:, 0]).min(initial=.3) for y in ys]); go = U.go((ys, xin))
            if one: i = len(U.X) - 1; d = [U.X[i] - EX, 0, 0]; go = lambda p, i=i: U.spot(i, p + d)
            for q in parts:
                for s in [q] if one else pieces(q, len(U.X)):
                    if len(U.X) == 3 and not one: s = clip(s, plane + .045 - s['p'][:, 1])     # на стебельках дужкам держаться не за что
                    if not len(s['t']): continue
                    if one: bw = ones(len(s['p']), U.E[i]['bone'])
                    else: w = np.round(U.mixed(s['p']) * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); w = np.pad(w, ((0, 0), (0, 4 - w.shape[1]))); bw = (np.tile([names[e['bone']] for e in U.E] + [0] * (4 - len(U.E)), (len(w), 1)).astype('u1'), w.astype('u1'))
                    done.append(dict(s, p=go(s['p']), n=normals(go, s['p'], s['n']), bw=bw))
        save(id_, done, fur, slot=slot, cloth=src['attach'] == 'cloth', top=round(top, 3))
    if not only or 'stickers' in only:
        parts = []
        for i, (x, z, size) in enumerate(F['stick']):
            c = np.array([[x, -.6, z]], np.float32)
            for _ in range(200): c[:, 1] += np.clip(full(c), -.02, .05) * .8
            n = full.normal(c, .02)[0]; a = (.12, -.10, .06)[i]; r = unit(np.cross(n, [0, 0, 1])[None])[0] * -1; r = r if r[0] > 0 else -r; u = np.cross(r, n) * np.sign(np.cross(r, n)[2]); r, u = r * np.cos(a) + u * np.sin(a), u * np.cos(a) - r * np.sin(a); M = 14
            U, W = np.meshgrid(np.linspace(0, 1, M + 1), np.linspace(0, 1, M + 1)); p = c + n * .05 + ((U.ravel() - .5) * size)[:, None] * r + ((.5 - W.ravel()) * size)[:, None] * u; p = p.astype(np.float32)
            for _ in range(80): p -= n * np.clip(full(p) - .004, -.02, .03)[:, None] * .7
            k = np.arange((M + 1) ** 2).reshape(M + 1, -1); q0, q1, q2, q3 = (s.ravel() for s in (k[:-1, :-1], k[:-1, 1:], k[1:, :-1], k[1:, 1:])); C = np.zeros((len(p), 4), 'u1'); C[:, 0], C[:, 1] = np.round(U.ravel() * 255), np.round(W.ravel() * 255)
            parts.append(dict(p=p, a=np.full(len(p), 32000), n=np.tile(n, (len(p), 1)) * .4 + full.normal(p, .015) * .6, m=np.full(len(p), 64), c=C, t=np.concatenate([np.stack([q0, q2, q1], -1), np.stack([q1, q2, q3], -1)]), bw=weights(B, p, names), sticker=i))
        # маска шерсти у каждой наклейки своя: клеят и по одной
        for q in parts: save(f'sticker{q["sticker"]}', [q], slot='stickers', top=0)
if __name__ == '__main__':
    a = sys.argv[2:]; t = time.time()
    for h in [x for x in a if x in HEROES] or HEROES: dress(h, sys.argv[1], [x for x in a if x not in HEROES])
    print(round(time.time() - t), 'с')
