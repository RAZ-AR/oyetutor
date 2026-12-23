"""Общие детали для вещей: посадка на героя, локальные системы координат, 2D-знаки, ленты, мягкая раскраска."""
import numpy as np
from shape import *
from items import hexl, torus, rbox
GOLD = '#FF9E1B'
CLOTH, LEATHER, PLASTIC, GLOW, METAL = 0, .25, .5, .75, 1
PI = np.pi

# ---------- герой
def skull_look(L): return dict(L, ears=0)
def default_ctx(L):
    f = lambda p: body(p, L); er = EYE['r'] * L['eye'] * 1.02; ex, ez = EYE['x'], EYE['z']
    def march(p, d):
        p = np.array(p, np.float32); d = np.array(d, np.float32); d /= np.linalg.norm(d)
        for _ in range(200):
            s = float(f(p[None])[0]); p = p + d * s * .8
            if s < 2e-4: break
        return p
    ey = march((ex, -.6, ez), (0, 1, 0))[1] + er * .30
    return dict(f=f, trunk=lambda p: body(p, L, arms=False), eyes=(ex, float(ey), ez), er=er, march=march, fur={'A': .020, 'B': .048, 'C': .040}[L['name']], top=march((0, 0, 1.4), (0, 0, -1)))
def vmarch(f, P, D, n=140):
    P = np.array(P, np.float32); D = np.array(D, np.float32); D = D / length(D)[..., None]
    for _ in range(n): P = P + D * (f(P) * .8)[..., None]
    return P
def ears(p, L):
    """Поле одних ушей: под прорези в шапках."""
    m = p.copy(); m[..., 0] = np.abs(m[..., 0])
    if L['ears'] == 1: return np.minimum(ell(p, (.137, .02, .935), (.062, .046, .063)), ell(p, (-.147, .008, .925), (.062, .046, .058)))
    if L['ears'] == 2: return cap(m, (.17, .02, .80), (.225, .02, .925), .06, .022)
    return np.full(p.shape[:-1], 9., np.float32)

# ---------- координаты
def frame(o, side=0, pitch=0, yaw=0, s=1.0):
    """Мир -> вещь. side: наклон к плечу, pitch: вперёд (+), yaw: поворот вокруг верха."""
    cs, ss_, cp, sp, cy, sy = np.cos(side), np.sin(side), np.cos(pitch), np.sin(pitch), np.cos(yaw), np.sin(yaw)
    Ry = np.array([[cs, 0, ss_], [0, 1, 0], [-ss_, 0, cs]]); Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]); Rz = np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]])
    return V(*o), (Ry @ Rx @ Rz).astype(np.float32), float(s)
def face(o, n, tilt=0, s=1.0):
    """Вещь лежит на поверхности: лицо (-Y) по нормали n."""
    y = -np.array(n, float) / np.linalg.norm(n); z = np.array([0, 0, 1.]); z -= y * (z @ y); z /= np.linalg.norm(z); x = np.cross(y, z); c, k = np.cos(tilt), np.sin(tilt)
    return V(*o), np.stack([c * x + k * z, y, c * z - k * x], 1).astype(np.float32), float(s)
def part(f, col, box, h, F=None, **kw):
    """Деталь в своих координатах -> деталь в координатах героя."""
    lo, hi = np.array(box[0], float), np.array(box[1], float)
    if F is None: return dict(f=f, col=col, box=(tuple(lo), tuple(hi)), h=h, **kw)
    o, R, s = F; K = np.array([[(lo, hi)[i >> j & 1][j] for j in range(3)] for i in range(8)]) * s @ R.T + o; to = lambda p: ((p - o) @ R / s).astype(np.float32)
    if 'sway' in kw: g = kw['sway']; kw['sway'] = lambda p: g(to(p))
    return dict(f=lambda p: f(to(p)) * s, col=lambda p: col(to(p)), box=(tuple(K.min(0)), tuple(K.max(0))), h=h * s, **kw)
def polar(p, th, R):
    """Знак на ободе: th от лба вправо, наружу = -Y."""
    c, s = np.cos(th), np.sin(th); return np.stack([p[..., 0] * c + p[..., 1] * s, R - (p[..., 0] * s - p[..., 1] * c), p[..., 2]], -1)
def squash(p, e): q = p.copy(); q[..., 1] = q[..., 1] / e; return q
def ang(p): return np.arctan2(p[..., 0], -p[..., 1])
def near(p, jobs, far=.06):
    """min по многим мелким деталям: [(центр, радиус, поле)], каждая считается только рядом с собой."""
    sh = p.shape[:-1]; q = p.reshape(-1, 3); d = np.full(len(q), 9., np.float32)
    for c, r, f in jobs:
        e = length(q - V(*c)) - r; m = e < far; lo = e + .002; d = np.where(m, d, np.minimum(d, np.maximum(lo, far * .5)))
        if m.any(): i = np.where(m)[0]; d[i] = np.minimum(d[i], f(q[i]))
    return d.reshape(sh)

# ---------- 2D-знаки (x вправо, z вверх)
def star5(x, z, R, k=.46):
    ax, az = .809016994, -.587785252; x = np.abs(x); t = 2 * np.maximum(x * ax + z * az, 0); x, z = x - t * ax, z - t * az
    t = 2 * np.maximum(-x * ax + z * az, 0); x, z = x + t * ax, z - t * az; x = np.abs(x); z = z - R; bx, bz = k * -az, k * ax - 1
    h = np.clip((x * bx + z * bz) / (bx * bx + bz * bz), 0, R); return np.hypot(x - bx * h, z - bz * h) * np.sign(z * bx - x * bz)
def moon(x, z, R, a=.45): return np.maximum(np.hypot(x, z) - R, R * .82 - np.hypot(x - R * a, z - R * .12))
def oval(x, z, a, b): return (np.hypot(x / a, z / b) - 1) * min(a, b)
def seg(x, z, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; t = np.clip(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return np.hypot(x - a[0] - t * dx, z - a[1] - t * dz), t
def paw(x, z, R):
    m = np.abs(x); d = smin(oval(m, z + .30 * R, .52 * R, .40 * R), oval(m - .26 * R, z + .48 * R, .27 * R, .22 * R), .15 * R)
    return np.minimum(d, np.minimum(oval(m - .235 * R, z - .50 * R, .19 * R, .27 * R), oval((m - .66 * R) * .94 + (z - .16 * R) * .34, (z - .16 * R) * .94 - (m - .66 * R) * .34, .17 * R, .25 * R)))
def bone(x, z, a, L_, r):
    u, w = x * np.cos(a) + z * np.sin(a), np.abs(-x * np.sin(a) + z * np.cos(a)); u = np.abs(u); return smin(np.maximum(w - r * .62, u - L_), np.hypot(u - L_, w - r * .72) - r * .95, r * .5)
def ext(d, y, t, r=.002):
    """Вытянуть 2D-форму на толщину ±t с фаской r."""
    a, b = d + r, np.abs(y) - t + r; return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - r
def gem(p, a, b, t):
    """Огранённый камень лицом в -Y: овал a×b, высота t."""
    q = np.stack([p[..., 0] / a, p[..., 1] / t, p[..., 2] / b], -1); d = -q[..., 1] - .82
    for k in range(8):
        c, s = np.cos(k * PI / 4 + PI / 8), np.sin(k * PI / 4 + PI / 8); u = q[..., 0] * c + q[..., 2] * s; d = np.maximum(d, np.maximum(u - .93, u * .74 - q[..., 1] * .74 - .985))
    return np.maximum(d, q[..., 1] - .6) * min(a, b, t)
def tube(p, pts, r, k=0, relief=None):
    """Шнур по ломаной; relief(расстояние вдоль, угол) добавляет витьё."""
    pts = np.asarray(pts, np.float32); s = np.r_[0, np.cumsum(length(np.diff(pts, axis=0)))]; sh = p.shape[:-1]; q = p.reshape(-1, 3); d = np.full(len(q), 9., np.float32); al = np.zeros(len(q), np.float32); r = np.broadcast_to(np.asarray(r, np.float32), (len(pts),))
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; ab = b - a; h = np.clip(((q - a) @ ab) / max(ab @ ab, 1e-9), 0, 1); e = length(q - a - h[:, None] * ab) - (r[i] + (r[i + 1] - r[i]) * h); m = e < d; d = np.where(m, e, d); al = np.where(m, s[i] + h * (s[i + 1] - s[i]), al)
    if relief is not None: d = d + relief(al, q)
    return (d.reshape(sh), al.reshape(sh)) if k else d.reshape(sh)
def curve(P, n=40, closed=False):
    """Гладкая кривая через точки (Катмулл-Ром)."""
    P = np.array(P, float); P = np.r_[P[-1:], P, P[:2]] if closed else np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]; m = len(P) - 3; u = np.linspace(0, m, n, endpoint=not closed); i = np.minimum(u.astype(int), m - 1); t = (u - i)[:, None]; a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)

# ---------- раскраска: слои с мягким краем в половину шага сетки
class Coat:
    def __init__(s, p, h, m=0): s.p = p; s.c = np.tile(np.r_[hexl(h), m].astype(np.float32), (len(p), 1))
    def lay(s, k, h, m=None):
        k = np.clip(np.asarray(k, np.float32), 0, 1)[:, None]; s.c[:, :3] += (hexl(h).astype(np.float32) - s.c[:, :3]) * k
        if m is not None: s.c[:, 3] = np.where(k[:, 0] > .5, m, s.c[:, 3])
        return s
    def shade(s, k): s.c[:, :3] *= np.asarray(k, np.float32)[:, None]; return s
def on(d, w=.0025): return ss(w, -w, d)          # внутри 2D-формы
def line(d, r, w=.002): return ss(r + w, r - w, np.abs(d))
def solid_col(h, m=0): return lambda p: Coat(p, h, m).c
def stitch(u, step, k=.55): return ss(k + .12, k - .12, np.abs((u / step) % 1 - .5) * 2)
def mottled(p, s=60): return .5 + .25 * (np.sin(p[:, 0] * s + 2 * np.sin(p[:, 2] * s * .7)) + np.sin(p[:, 1] * s * 1.3 + 2 * np.sin(p[:, 0] * s * .6 + 1)))

# ---------- посадка
HAT = {'A': (.158, .92, .885, 1.0), 'B': (.156, .90, .884, 1.0), 'C': (.160, .90, .852, 1.05)}   # радиус тульи, сжатие по Y, высота посадки, масштаб
def hat(L, side=0, pitch=0, yaw=0, dz=0): _, _, z, s = HAT[L['name']]; return frame((0, 0, z + dz), side, pitch, yaw, s)
def hat_keep(L, dz=-.015, r=.19): _, _, z, s = HAT[L['name']]; return [[0, 0, z + dz, r * s]]
def neck_z(L, y):
    a, b = {'A': (.447, .15), 'B': (.472, .08), 'C': (.535, .20)}[L['name']]; return a + b * y
def rise(L, ctx, a): return ctx['fur'] * {'A': 0, 'B': .25, 'C': .32}[L['name']] * ss(.45, 1.2, np.abs(a))      # сбоку и сзади шерсть не примята: вещь лежит выше
def neck(L, ctx, n=180):
    """Отступ от шеи по горизонтали: в щели под подбородком поле тела сплющено, а круговой замер — нет."""
    a = np.linspace(-PI, PI, n, endpoint=False); D = np.stack([np.sin(a), -np.cos(a), 0 * a], -1); P = D * .7; P[:, 2] = {'A': .447, 'B': .472, 'C': .535}[L['name']]
    for _ in range(3): Q = vmarch(ctx['trunk'], P, -D, 90); P = D * .7; P[:, 2] = neck_z(L, Q[:, 1])
    R = np.hypot(Q[:, 0], Q[:, 1]) + rise(L, ctx, a); k = np.array([1, 2, 3, 2, 1]) / 9; R = np.convolve(np.r_[R[-2:], R, R[:2]], k, 'valid'); a, R = np.r_[a, PI], np.r_[R, R[:1]]
    return lambda p: ((np.hypot(p[..., 0], p[..., 1]) - np.interp(ang(p), a, R)) * .96).astype(np.float32)
def neck_keep(L, half=.045, dz=0): z = {'A': .428, 'B': .460, 'C': .478}[L['name']]; return [[0, 0, z + dz, -half]]
def lie(L, ctx, z): return ctx['fur'] * {'A': .15, 'B': .45, 'C': .40}[L['name']] * ss(.05, .15, neck_z(L, -.2) - z)      # ниже шеи шерсть пышнее
CHEST = {'A': (.330, 1.0), 'B': (.345, 1.08), 'C': (.375, 1.08)}   # центр подвески, масштаб
def chest(L, ctx, dz=0, off=None, s=1.0, up=.35):
    z, k = CHEST[L['name']]; p = vmarch(ctx['trunk'], [(0, -.8, z + dz)], [(0, 1, 0)])[0]; n = normal(ctx['trunk'], p[None], .02)[0]; n = np.array([0, n[1], n[2] * up]); n /= np.linalg.norm(n)
    return face(p + n * (ctx['fur'] * .30 + .004 if off is None else off), n, 0, k * s)
def loop(L, ctx, zf, off, n=160, sharp=1.5, zb=None):
    """Замкнутая линия украшения вокруг шеи: спереди опускается до zf. Точки и нормали."""
    a = np.linspace(-PI, PI, n, endpoint=False); w = ((1 + np.cos(a)) / 2) ** sharp; top = {'A': .478, 'B': .478, 'C': .560}[L['name']] if zb is None else zb; z = top + (zf - top) * w; D = np.stack([np.sin(a), -np.cos(a), 0 * a], -1); P = D * .8; P[:, 2] = z
    P = vmarch(ctx['trunk'], P, -D); N = normal(ctx['trunk'], P, .02); return P + N * (off + rise(L, ctx, a))[:, None], N, a
def over(L, F, off=None, blur=2):
    """Высота черепа под шляпой в координатах шляпы: поля ложатся на голову, а не режут её."""
    if off is None: off = {'A': .014, 'B': .036, 'C': .034}[L['name']]
    o, R, s = F; S = skull_look(L); n = 41; a = np.linspace(-.36, .36, n); X, Y = np.meshgrid(a, a, indexing='ij'); q = np.stack([X, Y, 0 * X + .30], -1).reshape(-1, 3); W = (q @ R.T * s + o).astype(np.float32); d = (R @ np.array([0, 0, -1.])).astype(np.float32); t = np.zeros(len(W), np.float32)
    for _ in range(90): t = np.minimum(t + body(W + d * t[:, None], S, arms=False) * .8, .75)
    H = (.30 - t / s).reshape(n, n).astype(np.float32); H = np.where(H < -.2, -.2, H)
    st = .75 * .72 / (n - 1)      # поля спадают с головы не круче 37°
    for _ in range(24): G = np.pad(H, 1, 'edge'); H = np.maximum.reduce([H, G[:-2, 1:-1] - st, G[2:, 1:-1] - st, G[1:-1, :-2] - st, G[1:-1, 2:] - st, G[:-2, :-2] - st * 1.41, G[2:, 2:] - st * 1.41, G[:-2, 2:] - st * 1.41, G[2:, :-2] - st * 1.41])
    for _ in range(blur): G = np.pad(H, 1, 'edge'); H = np.maximum(H, (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:] + 4 * H) / 8)
    def f(x, y):
        u, v = np.clip((x + .36) / .72 * (n - 1), 0, n - 1.001), np.clip((y + .36) / .72 * (n - 1), 0, n - 1.001); i, j = u.astype(int), v.astype(int); u, v = u - i, v - j; return ((H[i, j] * (1 - v) + H[i, j + 1] * v) * (1 - u) + (H[i + 1, j] * (1 - v) + H[i + 1, j + 1] * v) * u + off).astype(np.float32)
    return f
DOME = {'A': ((0, .0, .862), (.224, .200)), 'B': ((0, .0, .864), (.196, .180)), 'C': ((0, .0, .840), (.206, .200))}   # низ купола: центр, радиусы
def dome_field(L, H, e=2.2, grow=0): (c, (a, b)) = DOME[L['name']]; return lambda p: ell(p, c, (a + grow, b + grow, H), e)
def strapline(L, ctx, e1, e2, zt, a0, off):
    """Ремень от точек e1 (справа) и e2 (слева) вверх по груди и вокруг шеи: ломаная и нормали."""
    P, N, a = loop(L, ctx, zt, off, 160, 1.0); k = np.abs(a) > a0; Q, an = P[k], a[k]; Q = np.r_[Q[an > 0], Q[an < 0]]
    def web(p, q):
        t = np.linspace(0, 1, 16)[:, None]; W = (np.asarray(p) * (1 - t) + np.asarray(q) * t).astype(np.float32); b = ctx['trunk'](W); n = normal(ctx['trunk'], W, .02); return W + n * np.maximum(off - b, 0)[:, None]
    S = np.r_[web(e1, Q[0])[:-1], Q, web(Q[-1], e2)[1:]].astype(np.float32); return S, normal(ctx['trunk'], S, .03)
def ribbon(p, S, N, w, th):
    """Плоская лента по ломаной. Поле и координата поперёк."""
    sh = p.shape[:-1]; q = p.reshape(-1, 3); d = np.full(len(q), 9., np.float32); wv = np.zeros(len(q), np.float32)
    for i in range(len(S) - 1):
        ab = S[i + 1] - S[i]; L_ = np.linalg.norm(ab)
        if L_ < 1e-6: continue
        T = ab / L_; n = N[i] - T * (N[i] @ T); n /= np.linalg.norm(n) + 1e-9; B = np.cross(T, n); v = q - S[i]; k = np.flatnonzero(np.abs(v).max(-1) < L_ + w + .06)
        if not len(k): continue
        v = v[k]; v = v - np.clip(v @ T, 0, L_)[:, None] * T; e = ext(np.maximum(np.abs(v @ B) - w, np.abs(v @ T) - .004), v @ n, th, th * .6); m = e < d[k]; d[k[m]] = e[m]; wv[k[m]] = (v @ B)[m]
    return np.minimum(d, .06).reshape(sh), wv.reshape(sh)
