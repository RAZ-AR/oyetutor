"""Вещи на лицо: десять пар очков, маска, визор и монокль. Всё сразу в координатах героя.

Общая схема: каждая оправа живёт на своей изогнутой «плоскости лица» (класс Face). Плоскость сама ищет место перед
бровью и щеками конкретного героя, поэтому шерсть вещь не глотает. Рисунок оправы задаётся в 2D (u вбок, v вверх от
центра глаза) и выдавливается с фаской; дужки — ленты, которые идут вдоль головы и уходят в шерсть."""
import numpy as np
from shape import *
from items import hexl, paint, torus, rbox

CLOTH, LEATHER, PLASTIC, GLOW, METAL = 0, .25, .5, .75, 1
F32 = np.float32

# ---------------------------------------------------------------- посадка
def march(f, p, d):
    p, d = V(*p), V(*d); d = d / np.linalg.norm(d)
    for _ in range(200):
        s = float(f(p[None])[0]); p = p + d * s * .8
        if s < 2e-4: break
    return p
def default_ctx(L):
    """То же, что даёт сборка: чтобы модуль жил сам по себе."""
    f = lambda p: body(p, L); er = EYE['r'] * L['eye'] * 1.02
    y = float(march(f, (EYE['x'], -.45, EYE['z']), (0, 1, 0))[1]) + er * .30
    return dict(f=f, trunk=lambda p: body(p, L, arms=False), eyes=(EYE['x'], y, EYE['z']), er=er, march=lambda p, d: march(f, p, d),
                fur={'A': .020, 'B': .048, 'C': .040}[L['name']], top=march(f, (0, .01, 1.4), (0, 0, -1)))
def ysurf(ctx, x, z):
    """Насколько вперёд выступает голова в точках (x, z)."""
    q = np.stack([np.abs(x), np.full(len(x), -.62), z], -1).astype(F32)
    for _ in range(150): q[:, 1] += np.clip(ctx['trunk'](q), -.02, .05) * .8
    return q[:, 1]
def xside(ctx, y, z, lv=0.):
    q = np.stack([np.full(len(y), .55), y, np.broadcast_to(z, len(y))], -1).astype(F32)
    for _ in range(150): q[:, 0] -= np.clip(ctx['trunk'](q) - lv, -.02, .05) * .8
    return q[:, 0]
def widest(ctx, z0, z1, lv=0.): return max(float(xside(ctx, np.linspace(-.12, .16, 9), z, lv).max()) for z in np.linspace(z0, z1, 4))
def flat(ctx): return .004 + ctx['fur'] * .22      # примятая шерсть под вещью

class Face:
    """Изогнутая плоскость y = y0 + c·x² + k·(z - zc). Координаты: u = |x|, v от центра глаза, w поперёк (минус — наружу)."""
    def __init__(s, ctx, c, t, lo=-.07, hi=.062, xm=.17, tilt=(-.10, .34), clear=None):
        s.c, s.z = c, ctx['eyes'][2]; clear = flat(ctx) * .5 if clear is None else clear
        x = np.linspace(0, xm, 12); X, Z = [a.ravel() for a in np.meshgrid(x, np.linspace(lo, hi, 14))]; Y = ysurf(ctx, X, Z + s.z) - c * X * X; g = Y < .0
        up, dn = Y[g & (Z > .3 * hi)].min(), Y[g & (Z < .5 * lo)].min(); s.k = float(np.clip((up - dn) / (.72 * (hi - lo)), *tilt))
        s.y0 = float((Y - s.k * Z)[g].min()) - t - clear
        ey = ctx['eyes'][1] - ctx['er'] * 1.12; s.y0 = min(s.y0, ey - t - .004)
    def y(s, u, v): return s.y0 + s.c * u * u + s.k * v
    def __call__(s, p):
        u, v = np.abs(p[..., 0]), p[..., 2] - s.z; return u, v, (p[..., 1] - s.y(u, v)) / np.sqrt(1 + s.k ** 2 + (2 * s.c * np.minimum(u, .3)) ** 2)
    def at(s, u, v, w=0.): return (u, s.y(u, v) + w, s.z + v)
    def box(s, um, v0, v1, w0=-.04, w1=.03):
        ys = [s.y(u, v) for u in (0, um) for v in (v0, v1)]; return ((-um, min(ys) + w0, s.z + v0), (um, max(ys) + w1, s.z + v1))

# ---------------------------------------------------------------- 2D
def spline(pts, n=9, closed=True):
    P = np.array(pts, float); m = len(P); out = []
    for i in range(m if closed else m - 1):
        a, b, c, d = (P[(i + j) % m] if closed else P[min(max(i + j, 0), m - 1)] for j in (-1, 0, 1, 2)); t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(out + ([] if closed else [P[-1:]]))
def poly(u, v, P, closed=True):
    """Знаковое расстояние до многоугольника (или до ломаной)."""
    sh = u.shape; q = np.stack([u.ravel(), v.ravel()], -1).astype(F32); P = np.asarray(P, F32); A, B = (P, np.roll(P, -1, 0)) if closed else (P[:-1], P[1:]); E = B - A; EE = (E * E).sum(-1) + 1e-12; out = np.empty(len(q), F32)
    for i in range(0, len(q), 16384):
        r = q[i:i + 16384, None] - A; h = np.clip((r * E).sum(-1) / EE, 0, 1); d = np.sqrt((((r - E * h[..., None]) ** 2).sum(-1)).min(1))
        if closed:
            y = q[i:i + 16384, 1:2]; x = q[i:i + 16384, :1]; c = (A[:, 1] > y) != (B[:, 1] > y); xi = A[:, 0] + (y - A[:, 1]) * E[:, 0] / np.where(np.abs(E[:, 1]) < 1e-9, 1e-9, E[:, 1]); d = np.where((c & (x < xi)).sum(1) % 2 == 1, -d, d)
        out[i:i + 16384] = d
    return out.reshape(sh)
def seg(u, v, a, b, r=0., r2=None):
    dx, dy = b[0] - a[0], b[1] - a[1]; h = np.clip(((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return np.hypot(u - a[0] - h * dx, v - a[1] - h * dy) - mix(r, r if r2 is None else r2, h)
def rect(u, v, u0, u1, v0, v1, r=0.):
    a, b = np.abs(u - (u0 + u1) / 2) - (u1 - u0) / 2 + r, np.abs(v - (v0 + v1) / 2) - (v1 - v0) / 2 + r; return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
def ext(d2, w, t, r):
    """Выдавить контур на ±t со скруглением r."""
    a, b = d2 + r, np.abs(w) - t + r; return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
def near(w, lim, d2):
    """Считать дорогой 2D-контур только рядом с плоскостью."""
    out = np.abs(w).astype(F32) - lim * .7; m = np.abs(w) < lim
    if m.any(): out[m] = d2(m)
    return out
def lens(F, s2, um, v0, v1, col, alpha, bulge=.006, t=.0036, h=.0052, w0=0.):
    """Стекло: тонкая линза чуть выпуклая вперёд. s2(u, v) — расстояние до края стекла."""
    def f(p):
        u, v, w = F(p)
        def g(m): s = s2(u[m], v[m]); return smax(s, np.abs(w[m] - w0 + bulge * (1 - (1 - np.clip(-s / .05, 0, 1)) ** 2)) - t, .004)
        return near(w - w0, .024, g)
    def c(p):
        u, v, _ = F(p); q = col(p, u, v); return q
    return dict(f=f, col=c, box=F.box(um, v0, v1, -.03 + w0, .02 + w0), h=h, alpha=alpha)
def glint(F, lines, um, v0, v1, w=-.0125, alpha=.55, h=.0036, right=True):
    """Блик на стекле: косые светлые штрихи, одинаково на обеих линзах (свет один — поэтому не зеркально)."""
    def f(p):
        u, v, d = F(p); s = np.full(u.shape, 9., F32)
        for a, b, r, cx in lines: s = np.minimum(s, seg(p[..., 0], v, (a[0] + cx, a[1]), (b[0] + cx, b[1]), r))
        return smax(s, np.abs(d - w) - .0030, .002)
    return dict(f=f, col=lambda p: paint(p, ('#FFFFFF', PLASTIC)), box=F.box(um, v0, v1, -.03, .01), h=h, alpha=alpha)
GOLD = '#FFAE3A'
def solid_(f, col, box, h, m=PLASTIC):
    """Деталь одного цвета: у каждой краски своя сетка, поэтому границы цветов чёткие."""
    return dict(f=f, col=col if callable(col) else (lambda p: paint(p, (col, m))), box=box, h=h)
def snap(parts):
    """Узлы сетки кладём симметрично относительно x = 0, чтобы парные вещи были одинаковы слева и справа."""
    for q in parts:
        (a, b, c), (d, e, g) = q['box']; h = q['h']
        if abs(a + d) < 1e-5: n = np.ceil(d / h); q['box'] = ((-n * h, b, c), (n * h + h * .01, e, g))
    return parts
def grad(v, *stops):
    """Плавная окраска по высоте: (высота, цвет, материал)."""
    s = sorted(stops, key=lambda q: q[0]); z = [q[0] for q in s]; C = np.array([[*hexl(q[1]), q[2]] for q in s]); return np.stack([np.interp(v, z, C[:, i]) for i in range(4)], -1).astype(F32)

# ---------------------------------------------------------------- дужки
class Temple:
    """Дужка: лента от петли a = (u, v) вдоль головы; у конца ныряет в шерсть."""
    def __init__(s, ctx, F, a, hz=.009, tx=.0055, dz=-.004, lift=.55, end=.105, w=0., hz2=None):
        ax, ay, az = F.at(*a, w); s.z0, s.z1, s.hz, s.hz2, s.tx, s.y0, s.end = az, az + dz, hz, hz if hz2 is None else hz2, tx, ay, end; fur = ctx['fur']
        Y = np.array([ay + .11, ay + .17, (ay + .17) * .35 + end * .65 - .02, end - .012, end + .012]); Y[0] = min(Y[0], -.10 if ay > -.32 else ay + .13); X = xside(ctx, Y, (s.z0 + s.z1) / 2) + np.array([fur * lift + .004, fur * lift + .003, fur * lift * .7, .000, -.022])
        X = np.maximum(X, [ax * 1.0, 0, 0, 0, 0]); s.P = spline(np.c_[np.r_[ax, X], np.r_[ay, Y]], 8, False); s.x1 = float(s.P[:, 0].max())
    def f(s, p, hz=None, tx=None, r=None):
        u, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; t = np.clip((y - s.y0) / (s.end - s.y0), 0, 1); H = mix(s.hz, s.hz2, t) if hz is None else hz; T = s.tx if tx is None else tx; r = min(T, s.hz) * .8 if r is None else r
        g = (np.abs(z - mix(s.z0, s.z1, t)) < .05) & (u > s.P[:, 0].min() - .04); d = np.full(u.shape, .04, F32)
        if g.any():
            e = poly(u[g], y[g], s.P, False); a, b = e - T + r, np.abs(z[g] - mix(s.z0, s.z1, t[g])) - (H if np.isscalar(H) else H[g]) + r; d[g] = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
        return d
    def v(s, p): return p[..., 2] - mix(s.z0, s.z1, np.clip((p[..., 1] - s.y0) / (s.end - s.y0), 0, 1))
def wrap_box(F, T, v0, v1, w0=-.04, pad=.014):
    um = T.x1 + pad; lo, hi = F.box(.2, v0, v1, w0); return ((-um, lo[1], F.z + v0), (um, T.end + .03, F.z + v1))
def pads(L, ctx, r=.115, x=.115, top=.02):
    """Где примять шерсть: под каждой линзой и на переносице."""
    e = ctx['eyes']; y = float(ysurf(ctx, np.array([x]), np.array([e[2] + .055]))[0]); y0 = float(ysurf(ctx, np.array([0.]), np.array([e[2] + .05]))[0])
    return [[x, y, e[2] + top, r], [-x, y, e[2] + top, r], [0, y0, e[2] + .035, .075]]

# ================================================================ 1. умные круглые очки
def glasses(L, ctx):
    k = ctx['er'] / .0571; F = Face(ctx, .95, .0105); cx, cv, Ri, Ro = .108, .003, .063 * k, .0850 * (k * .5 + .5)
    br = spline([(-.034, .022), (0, .040), (.034, .022)], 8, False); T = Temple(ctx, F, (cx + Ro + .006, .034), .0125, .0072, -.006, hz2=.0095)
    s2 = lambda u, v: np.hypot(u - cx, v - cv); ru, rv = cx + Ro * .925, .033
    def f(p):
        u, v, w = F(p)
        def g(m):
            U, W, V_ = u[m], w[m], v[m]; r = s2(U, V_); d = np.maximum(r - Ro, Ri + .002 - r); d = smin(d, poly(U, V_, br, False) - .0105, .014); d = smin(d, seg(U, V_, (cx + Ro * .86, .030), (cx + Ro + .008, .034), .0145), .010)
            return ext(d, W, .0105, .0050)
        return smin(near(w, .035, g), T.f(p), .004)
    def ring(p): u, v, w = F(p); r = s2(u, v); return ext(np.maximum(r - Ri - .0052, Ri - .0008 - r), w + .0012, .0118, .0022)                        # янтарный внутренний слой
    def studs(p):
        u, v, w = F(p); d = np.maximum(ext(rect(u, v, ru - .0085, ru + .0085, rv - .0042, rv + .0042, .004), w + .0100, .0036, .0020), -np.inf)
        y = p[..., 1] - T.y0; b = np.maximum(T.f(p, hz=.0142, tx=.0090, r=.004), np.abs(y - .052) - .0052); return np.minimum(d, b)
    B = wrap_box(F, T, -Ro - .012, Ro + .016)
    return ([solid_(f, '#14151B', B, .0036), solid_(ring, '#F08A12', F.box(cx + Ri + .012, -Ri - .01, Ri + .016), .0036), solid_(studs, GOLD, (B[0][:2] + (F.z + .010,), (B[1][0], T.y0 + .07, F.z + .056)), .0033, METAL),
            lens(F, lambda u, v: s2(u, v) - Ri - .003, cx + Ri + .02, -Ri - .01, Ri + .016, lambda p, u, v: paint(p, ('#CFE9F7', PLASTIC)), .16),
            glint(F, [((-.044, .018), (-.018, .044), .0062, s * cx) for s in (-1, 1)] + [((-.044, .001), (-.034, .011), .0040, s * cx) for s in (-1, 1)], .19, -.02, .065)])

# ================================================================ 2. маска героя
def mirror(P): return P + [(-a, b) for a, b in P[::-1] if a > 1e-9]
def mask(L, ctx):
    ex, ey, ez = ctx['eyes']; er = ctx['er']; tr = ctx['trunk']; off = flat(ctx) + .006; k = er / .0571; y1 = float(ysurf(ctx, np.array([.195]), np.array([ez + .02]))[0]) + .01
    # заглаженная голова: глазницы залиты, чтобы ткань шла ровно
    def base(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); return smin(tr(m), ell(m, (ex + .004, ey + .012, ez), (.098, er * .98, .078), 2.2), .05)
    def uv(p): t = p[..., 1] - y1; return np.abs(p[..., 0]) + .5 * (t + np.sqrt(t * t + .0006)) - .5 * np.maximum(0, .02 - np.abs(t)) * 0, p[..., 2] - ez       # развёртка: сбоку u идёт назад вдоль головы
    up = spline([(0, .036), (.026, .057), (.080, .075), (.150, .080), (.215, .098), (.280, .139)], 6, False); dn = spline([(.324, .080), (.284, .030), (.240, -.012), (.192, -.046), (.140, -.069), (.088, -.069), (.048, -.052), (.024, -.018), (0, -.004)], 6, False)
    out = np.array(mirror([tuple(q) for q in np.concatenate([up, spline([(.280, .139), (.292, .135), (.270, .098), (.260, .078), (.324, .080)], 3, False)[1:-1], dn])])); hole = spline([(ex + a * k, b * k) for a, b in ((-.062, -.012), (-.040, .034), (.010, .050), (.052, .048), (.084, .036), (.070, -.010), (.032, -.044), (-.018, -.047), (-.050, -.036))], 7)
    zs = ez + .070; rid = spline([(.016, .014), (.060, .062), (.120, .068), (.190, .064), (.262, .108)], 6, False)
    def shell(p, g2, lim=.03):
        b = base(p); d = np.maximum(np.abs(b - off).astype(F32) - .016, .02); m = (np.abs(b - off) < lim) & (p[..., 1] < .10) & (np.abs(p[..., 2] - ez) < .17)
        if m.any(): u, v = uv(p[m]); d[m] = g2(u, v, b[m] - off)
        return d
    def cloth(p):
        def g(u, v, B):
            so = poly(u, v, out) - .003; s = np.maximum(so, -poly(u, v, hole)); r = poly(u, v, rid, False); return ext(s, B - .0018 * np.exp(-(r / .011) ** 2) * ss(0, -.012, so), .0050, .0030)
        return shell(p, g)
    def strap(p):
        z = p[..., 2] - zs + .10 * np.maximum(p[..., 1] - .02, 0); b = base(p); u, _ = uv(p); return np.maximum(np.hypot(np.maximum(np.abs(z) - .0110 + .0022, 0), np.maximum(np.abs(b - off * .8) - .0018, 0)) - .0034 + .0012 * np.exp(-(z / .0025) ** 2) * (b > off * .8), .262 - u)
    def trim(p):
        def g(u, v, B): so, sh = poly(u, v, out) - .003, poly(u, v, hole); a = np.maximum(so - .0018, -sh - .0018); lim = .0074 + .012 * ss(.040, .028, sh - so); return ext(np.maximum(a, np.minimum(-so, sh) - lim), B - .0018, .0068, .0032)
        return shell(p, g)
    def gem(p):
        def g(u, v, B): c = np.maximum(np.abs(v - .040 - u * .95 + .012) - .0072, u - .034); return ext(c, B - .0050, .0070, .0025)
        return shell(p, g)
    x1 = widest(ctx, ez - .10, ez + .10, off) + .034; yf = float(ysurf(ctx, np.tile([0, .06, .12, .18], 8), np.repeat(np.linspace(ez - .08, ez + .09, 8), 4)).min()) - off - .050
    c1 = lambda p: grad(p[:, 2] - ez, (-.06, '#3E16C9', LEATHER), (.02, '#6420F0', LEATHER), (.12, '#A62BFF', LEATHER))
    return ([solid_(cloth, c1, ((-x1, yf, ez - .085), (x1, .11, ez + .160)), .0061), solid_(strap, '#2A1670', ((-x1, y1 - .10, ez + .01), (x1, .34, ez + .115)), .0068, LEATHER), solid_(trim, '#1D0F52', ((-x1, yf, ez - .085), (x1, .11, ez + .160)), .0060, LEATHER), solid_(gem, '#FFB01F', ((-.05, yf - .01, ez), (.05, yf + .13, ez + .09)), .0034, PLASTIC)])

# ================================================================ 3. бумажные 3D-очки
def cinema3d(L, ctx):
    k = ctx['er'] / .0571; F = Face(ctx, .60, .005, xm=.18); U0, U1, v0, v1 = .030, .176, -.053 * k, .053 * k; X1 = .205; V0, V1 = v0 - .0245, v1 + .0245
    notch = [(0, -.012), (.014, -.020), (.026, V0 + .012), (.034, V0 - .02), (-.034, V0 - .02), (-.026, V0 + .012), (-.014, -.020)]; T = Temple(ctx, F, (X1 - .004, .012), .024, .0042, .0, lift=.7, hz2=.012)
    def shape(u, v):
        d = rect(u, v, -X1, X1, V0, V1, .016); d = smax(d, -poly(u, v, notch) , .010); return d, rect(u, v, U0, U1, v0, v1, .012)
    def f(p):
        u, v, w = F(p)
        def g(m):
            o, i = shape(u[m], v[m]); W = w[m]; d = ext(np.maximum(o, -i), W, .0050, .0014); return smin(d, ext(np.maximum(np.maximum(-i, i - .0085), o + .002), W + .0040, .0042, .0014), .001)      # вторая проклейка вокруг окна
        return smin(near(w, .022, g), T.f(p, r=.0014), .003)
    def col(p):
        u, v, w = F(p); o, i = shape(u, v); front = (w < -.002) & (u < X1 + .001) & (w > -.02); c = paint(p, ('#FFF3DC', CLOTH)); left = p[:, 0] < 0
        strip = front & ((v > v1 + .0092) | (v < v0 - .0092) | (u > X1 - .0075)); c[strip] = np.r_[hexl('#1B2350'), CLOTH]
        per = strip & (np.abs(((p[:, 0] / .0200) % 1) - .5) < .22) & (u < X1 - .012) & (np.abs(np.where(v > 0, v - V1 + .0074, v - V0 - .0074)) < .0034); c[per] = np.r_[hexl('#FFF3DC'), CLOTH]
        s = T.v(p); side = (p[:, 1] - F.y(u, v) > .012) & (u > .18); c[side & (np.abs(s) < .0065)] = np.r_[hexl('#1B2350'), CLOTH]; return c
    def lc(p, u, v): return paint(p, ('#FF1E2D', PLASTIC), (p[:, 0] > 0, '#00C8F0', PLASTIC))
    return ([dict(f=f, col=col, box=wrap_box(F, T, V0 - .008, V1 + .008, -.025), h=.0035),
            lens(F, lambda u, v: rect(u, v, U0 - .004, U1 + .004, v0 - .004, v1 + .004, .012), X1, v0 - .016, v1 + .016, lc, .46, bulge=0, t=.0028, h=.0050, w0=.001),
            glint(F, [((-.05, -.012), (-.004, .034), .0070, s * .103) for s in (-1, 1)] + [((-.024, -.020), (.020, .024), .0032, s * .103) for s in (-1, 1)], .19, -.035, .05, w=-.0045, alpha=.32)])

# ================================================================ 4. авиаторы
def aviator(L, ctx):
    k = ctx['er'] / .0571; F = Face(ctx, 1.15, .007); P = spline([(.024, .030), (.052, .050), (.105, .059), (.165, .053), (.193, .030), (.190, -.012), (.163, -.052), (.118, -.071), (.072, -.058), (.040, -.022)], 8); P[:, 1] *= np.where(P[:, 1] > 0, k, 1)
    T = Temple(ctx, F, (.203, .036), .0062, .0046, .0, hz2=.0055); b1 = spline([(-.030, .018), (0, .027), (.030, .018)], 7, False); b2 = spline([(-.060, .051), (0, .058), (.060, .051)], 7, False)
    def f(p):
        u, v, w = F(p)
        def g(m):
            U, V_, W = u[m], v[m], w[m]; s = poly(U, V_, P); d = np.hypot(s, W) - .0066; d = np.minimum(d, np.hypot(np.maximum(np.abs(s) - .0005, 0), W + .0035) - .0040)
            d = smin(d, np.hypot(poly(U, V_, b1, False), W + .002) - .0052, .006); d = smin(d, np.hypot(poly(U, V_, b2, False), W + .002) - .0056, .005)
            d = smin(d, ext(rect(U, V_, .188, .209, .026, .046, .004), W, .0068, .003), .003); d = np.minimum(d, ell(np.stack([U - .199, W + .0066, V_ - .036], -1), (0, 0, 0), (.0046, .0026, .0046)))
            return np.minimum(d, ell(np.stack([U - .027, W - .008, V_ + .012], -1), (0, 0, 0), (.0062, .0085, .0125)))
        return smin(near(w, .03, g), T.f(p), .003)
    def col(p):
        u, v, w = F(p); dy = p[:, 1] - F.y(u, v); return paint(p, (GOLD, METAL), ((np.abs(u - .027) < .0075) & (np.abs(v + .012) < .014) & (w > .0045), '#F7E6D8', PLASTIC), ((dy > .13) & (u > .2), '#2A2233', PLASTIC))
    lc = lambda p, u, v: grad(v, (-.072, '#FFB25A', PLASTIC), (-.040, '#F2603F', PLASTIC), (.000, '#7A2B73', PLASTIC), (.050, '#14204E', PLASTIC))
    return ([dict(f=f, col=col, box=wrap_box(F, T, -.085 * k, .075 * k), h=.0029), lens(F, lambda u, v: poly(u, v, P) - .001, .205, -.082 * k, .07 * k, lc, .66, bulge=.009),
            glint(F, [((-.062, -.004), (-.018, .040), .0060, s * .108) for s in (-1, 1)] + [((-.040, -.010), (-.004, .026), .0028, s * .108) for s in (-1, 1)], .19, -.03, .055, w=-.0172, alpha=.50)])

# ================================================================ 5. сердечки
def hearts(L, ctx):
    k = ctx['er'] / .0571; F = Face(ctx, .95, .012); cx, cv = .108, .004; a = -.10; H = np.array([(0, .043), (.018, .062), (.048, .068), (.076, .050), (.083, .020), (.070, -.014), (.042, -.045), (0, -.079)])
    H = spline(np.concatenate([H[:1], H[1:-1], H[-1:], H[1:-1][::-1] * [-1, 1]]), 8); H[np.abs(H[:, 0]) < 1e-9, 0] = 0; H = H * [1.0, k]; H = np.c_[H[:, 0] * np.cos(a) - H[:, 1] * np.sin(a) + cx, H[:, 0] * np.sin(a) + H[:, 1] * np.cos(a) + cv]
    T = Temple(ctx, F, (.196, .034), .0098, .0068, -.004, hz2=.0075)
    def f(p):
        u, v, w = F(p)
        def g(m):
            U, V_, W = u[m], v[m], w[m]; s = poly(U, V_, H); q = np.hypot(np.maximum(np.abs(s - .0035) - .0020, 0), W) - .0105; q = np.hypot(np.maximum(np.abs(s - .0035) - .0028, 0), np.maximum(np.abs(W) - .004, 0)) - .0078
            q = smin(q, np.hypot(poly(U, V_, np.array([(-.03, .030), (0, .034), (.03, .030)]), False), W) - .0098, .008); return q
        d = smin(near(w, .035, g), T.f(p), .006)
        return d
    def heart(p):
        u, v, w = F(p); X, Z = np.abs(u - .1965), v - .036; hs = np.minimum(np.hypot(X - .0050, Z - .0035) - .0070, seg(X, Z, (0, -.0080), (.0058, .0020), .0026, .0056)); return ext(hs, w + .0125, .0046, .0030)
    def col(p):
        u, v, w = F(p); return grad(v, (-.08, '#F5006E', PLASTIC), (.07, '#FF3D9E', PLASTIC))
    lc = lambda p, u, v: grad(v, (-.07, '#FFC1DA', PLASTIC), (.06, '#F0207E', PLASTIC))
    return ([dict(f=f, col=col, box=wrap_box(F, T, -.106 * k, .098 * k), h=.0036), solid_(heart, GOLD, F.box(.22, .012, .060, -.05, .05), .0030, METAL), lens(F, lambda u, v: poly(u, v, H) - .001, .222, -.096 * k, .09 * k, lc, .36),
            glint(F, [((-.050, .012), (-.026, .040), .0070, s * cx) for s in (-1, 1)] + [((-.051, -.006), (-.0505, -.005), .0050, s * cx) for s in (-1, 1)], .19, -.02, .06, alpha=.65)])

# ================================================================ 6. паровые гогглы
def goggles(L, ctx):
    k = ctx['er'] / .0571; F = Face(ctx, .95, .010, clear=flat(ctx) + .004); cx, cv, Ri, Ro = .105, .002, .062 * k, .080 * (k * .6 + .4); tr = ctx['trunk']; fo = flat(ctx) * 1.3 + .004; zs = F.z + .012
    def rg(u, v): return np.hypot(u - cx, v - cv), np.arctan2(v - cv, u - cx)
    ys = -.150 if L['name'] != 'C' else -.200
    def rims(p):
        u, v, w = F(p); r, a = rg(u, v); d = ext(np.maximum(r - Ro, Ri - r), w, .0130, .0040); d = np.maximum(d, -(np.hypot(r - (Ri + Ro) / 2, w + .0155) - .0052))        # канавка на обойме
        kn = .0018 * np.cos(a * 32); d = np.minimum(d, ext(np.maximum(r - Ro - .0040, Ro - .004 - r), w - .001, .0080, .0025) + kn)                                          # накатка
        br = np.hypot(np.maximum(np.abs(v - .012) - .007, 0), w + .001) - .0062; d = smin(d, np.maximum(br, u - .045), .003); d = np.minimum(d, np.maximum(np.hypot(v - .012, w + .003) - .0140, u - .0085) + .0011 * np.cos(np.arctan2(v - .012, w + .003) * 12))   # винт переносицы
        return smin(d, ext(rect(u - cx - Ro + .002, v, -.006, .024, -.018, .036, .006), w - .004, .0060, .0030), .003)
    def rivets(p):
        u, v, w = F(p); r, a = rg(u, v); b8 = np.round(a / (np.pi / 4) - .5) + .5; return np.hypot(np.hypot((a - b8 * np.pi / 4) * (Ri + Ro) / 2, r - (Ri + Ro) / 2), (w + .0125) * 1.25) - .0056
    def soft(p):
        u, v, w = F(p); r, a = rg(u, v); y = p[..., 1]; m = p.copy(); m[..., 0] = u; deep = np.clip(w / .07, 0, 1); d = np.maximum(np.abs(r - (Ri + .009 + .010 * deep)) - .0085, np.maximum(np.maximum(.004 - w, w - .085), -tr(m) - .014))        # кожаная чаша
        g = (np.abs(p[..., 2] - zs) < .06) & (y > ys - .02)
        if g.any():
            q = m[g]; B = tr(q); z = q[..., 2] - zs - .10 * np.maximum(q[..., 1] + .02, 0); H = .0215; st = np.maximum(np.hypot(np.maximum(np.abs(z) - H + .003, 0), np.maximum(np.abs(B - fo) - .0036, 0)) - .0034, ys - q[..., 1])
            d[g] = np.minimum(d[g], st - .0016 * np.exp(-((np.abs(z) - H + .005) / .0035) ** 2))
        return smin(d, link(u, y, p[..., 2]), .004)
    def thread(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); B = tr(m) - fo; z = p[..., 2] - zs - .10 * np.maximum(p[..., 1] + .02, 0); a = np.arctan2(m[..., 0], -p[..., 1]) * .245 / .0165; a = np.abs(a - np.round(a)) * .0165
        return np.maximum(np.hypot(np.hypot(np.abs(z) - .0130, B - .0068), np.maximum(a - .0036, 0)) - .0025, ys + .012 - p[..., 1])
    def buckle(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); B = tr(m) - fo; z = p[..., 2] - zs; y = p[..., 1]; return np.minimum(ext(np.abs(rect(y, z, -.078, -.028, -.028, .028, .008) + .0045) - .0045, B - .0055, .0058, .0025), np.hypot(np.maximum(np.abs(y + .053) - .022, 0), np.hypot(z, B - .0085)) - .0042)
    # кожаный язычок: от проушины до ремня
    q0 = F.at(cx + Ro + .010, .009, .006); Yl = np.array([ys + .006, ys + .030, ys + .050]); Xl = xside(ctx, Yl, zs, fo) + .0008; LP = spline([q0[:2], ((q0[0] + Xl[0]) / 2 + .008, (q0[1] + Yl[0]) / 2 - .004)] + list(zip(Xl, Yl)), 6, False)
    def link(u, y, z):
        d = np.full(u.shape, .04, F32); g = (np.abs(z - zs) < .05) & (u > q0[0] - .05) & (y < ys + .08)
        if g.any(): a, b = poly(u[g], y[g], LP, False) - .0032, np.abs(z[g] - zs + .10 * 0) - .0185; d[g] = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - .0030
        return d
    x1 = widest(ctx, zs - .05, zs + .05, fo) + .034; yb = float(march(tr, (0, .6, zs + .02), (0, -1, 0))[1]) + fo + .05; lo, hi = F.box(.2, -Ro - .034, Ro + .034)
    def leather(p):
        u, v, w = F(p); r, a = rg(u, v); m = p.copy(); m[:, 0] = u; z = p[:, 2] - zs - .10 * np.maximum(p[:, 1] + .02, 0); c = paint(p, ('#8A451D', LEATHER)); c[(r < Ro + .009) & (w < .10) & (u < cx + Ro + .003)] = np.r_[hexl('#4E2611'), LEATHER]
        return c
    lc = lambda p, u, v: grad(v, (-.06, '#FFD27A', PLASTIC), (.06, '#FF9420', PLASTIC)); BR = '#EE943C'
    return ([solid_(rims, BR, F.box(cx + Ro + .032, -Ro - .020, Ro + .020, -.045, .035), .0043, METAL), solid_(soft, leather, ((-x1, lo[1], lo[2]), (x1, yb, hi[2])), .0080), solid_(thread, '#FFE2A8', ((-x1, ys, zs - .04), (x1, yb, zs + .06)), .0041, CLOTH), solid_(buckle, BR, ((-x1 - .01, -.095, zs - .045), (x1 + .01, -.008, zs + .045)), .0046, METAL), solid_(rivets, '#5B3210', F.box(cx + Ro + .01, -Ro - .008, Ro + .008, -.045, .01), .0034, METAL),
            lens(F, lambda u, v: np.hypot(u - cx, v - cv) - Ri - .003, .19, -Ri - .01, Ri + .020, lc, .21, h=.0062, t=.0040, bulge=.012, w0=-.002),
            glint(F, [((-.044, .016), (-.016, .044), .0062, s * cx) for s in (-1, 1)] + [((.030, -.036), (.040, -.026), .0036, s * cx) for s in (-1, 1)], .19, -.045, .06, w=-.0175, alpha=.55)])

# ================================================================ 7. неоновый визор
def visor(L, ctx):
    F = Face(ctx, 1.75, .008, lo=-.055, hi=.062, xm=.19); X1 = .222
    out = [(0, .052), (.060, .056), (.150, .066), (X1, .062), (X1 + .010, .030), (X1 - .004, -.010), (.178, -.050), (.075, -.058), (.040, -.044), (.020, -.016), (0, -.010)]; out = np.array(out + [(-a, b) for a, b in out[-2:0:-1]])
    inn = lambda s: s + .0125
    T = Temple(ctx, F, (X1 - .004, .026), .019, .0060, -.004, lift=.6, hz2=.012)
    def s_(u, v): return poly(u, v, out) - .004
    def f(p):
        u, v, w = F(p)
        def g(m):
            U, V_, W = u[m], v[m], w[m]; s = s_(U, V_); d = ext(np.maximum(s, -inn(s)), W, .0085, .0030); top = ext(np.maximum(np.maximum(s - .004, -(s + .020)), .030 + .10 * U - V_), W + .0025, .0115, .0035); d = smin(d, top, .003)   # козырёк-балка
            return d
        d = near(w, .035, g); a = F.y(X1, .02); y = p[..., 1]; pod = np.maximum(T.f(p, hz=.027, tx=.0115, r=.0040), np.maximum(a + .012 - y, y - a - .075)); return smin(smin(d, T.f(p, r=.0030), .003), pod, .003)
    poly_abs = lambda p: poly(np.abs(p[..., 0]), p[..., 1], T.P, False)
    mid = np.array([(.030, .0585), (.100, .0625), (.188, .0690)])
    def neon(p):
        u, v, w = F(p); s = s_(u, v); return np.maximum(np.hypot(inn(s) - .0015, w + .0058) - .0042, -9)                                                    # неоновая трубка по краю стекла
    def pink(p):
        u, v, w = F(p); y = p[..., 1]; a = F.y(X1, .02); d = np.hypot(poly(u, v, mid, False), w + .0162) - .0050; tv = T.v(p)
        t = np.maximum(np.hypot(np.abs(tv), poly_abs(p) - .0062) - .0042, np.maximum(a + .086 - y, np.where(np.abs(p[..., 0]) < .19, 1., -1.))); return np.minimum(d, t)
    def vents(p):
        y = p[..., 1]; a = F.y(X1, .02); tv = T.v(p); e = poly_abs(p) - .0112; d = np.full(p.shape[:-1], .02, F32)
        for i in range(3): d = np.minimum(d, np.hypot(np.hypot(np.maximum(np.abs(tv) - .013, 0), y - a - .034 - .0125 * i - tv * .4), e) - .0034)
        return np.maximum(d, np.where(np.abs(p[..., 0]) < .19, 1., -1.))
    g2 = lambda p: grad(p[:, 0], (-.20, '#12E6FF', GLOW), (0., '#4F7BFF', GLOW), (.20, '#E12BFF', GLOW))
    def lc(p, u, v): return grad(p[:, 0] * .8 + v, (-.2, '#0A6FA8', PLASTIC), (0., '#1C2A8C', PLASTIC), (.2, '#7A169E', PLASTIC))
    def bars(p):
        u, v, w = F(p); s = inn(s_(u, v)); d = np.full(u.shape, .02, F32)
        for q, r in ((.037, .0030), (.0275, .0025), (.0190, .0021)): d = np.minimum(d, np.maximum(np.abs(v - q) - r, s + .008))
        return smax(d, np.abs(w + .0035) - .0030, .001)
    B = wrap_box(F, T, -.070, .086, -.04, .022); bl = F.box(X1 + .012, -.062, .070)
    return ([solid_(f, '#1A1D33', B, .0046), solid_(neon, g2, bl, .0040), solid_(pink, '#FF12B4', B, .0040, GLOW), solid_(vents, '#25F0FF', B, .0032, GLOW),
            lens(F, lambda u, v: inn(s_(u, v)) - .003, X1 + .018, -.070, .074, lc, .55, bulge=.003, h=.0064, t=.0040), dict(solid_(bars, g2, bl, .0035), alpha=.5)])

# ================================================================ 8. пиксельные очки
def pixel(L, ctx):
    q = .0186; F = Face(ctx, .0, .010, xm=.16, tilt=(0, 0)); 
    # половина рисунка: столбцы 0..11 от носа наружу, строки сверху вниз (1 — оправа, o — стекло, w — блик)
    pic = ['111111111111', '111ooooooo11', '..1oooooo11.', '..1oooooo1..', '...1oooo1...', '....1111....']
    e = F.z; top = e + .058; k = ctx['er'] / .0571
    step_ = lambda i: q * np.floor((i / 10.5) ** 2 * (2.4 if L['name'] != 'C' else 2.0) + .02)          # уступы вглубь — тоже по клеткам
    cubes, glass = [], []
    for j, r in enumerate(pic):
        for i, c in enumerate(r):
            if c in '.': continue
            (glass if c == 'o' else cubes).append(((i + .5) * q, F.y0 + step_(i) + (.004 if c == 'o' else 0), top - (j + .5) * q))
    xe, ye = 11.5 * q, F.y0 + step_(11); xs = xside(ctx, np.arange(1, 16) * q + ye, e + .045) + ctx['fur'] * .5 + .004; xi = 11
    for n in range(15):
        y = ye + (n + 1) * q; want = xs[n] if y < .0 else 0
        if y > .035: break
        while (xi + .5) * q < want - q * .5 and y < -.02: xi += 1; cubes.append(((xi + .5) * q, y - q, top - .5 * q))
        cubes.append(((xi + .5) * q, y, top - .5 * q))
    cubes, glass = np.array(cubes, F32), np.array(glass, F32)
    def cells(p, C, b, r):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); d = np.full(p.shape[:-1], .02, F32); g = m[..., 1] < C[:, 1].max() + .03
        if g.any():
            Q = m[g]; best = np.full(len(Q), 9., F32)
            for c in C:
                w = np.where(np.abs(Q - c).max(-1) < q * 1.3)[0]
                if len(w): best[w] = np.minimum(best[w], rbox(Q[w] - c, b, r))
            d[g] = np.minimum(best, .02)
        return d
    hf = q / 2 + .0004
    def col(p):
        i, j = np.floor(np.abs(p[:, 0]) / q).astype(int), np.floor((top - p[:, 2]) / q).astype(int); return paint(p, ('#0E0F16', PLASTIC), ((i + j) % 2 == 0, '#1C1E2B', PLASTIC))
    yf0, yf1 = float(glass[:, 1].min()), float(glass[:, 1].max())
    hl = []
    for s in (-1, 1):
        for i, j in ((4, 1), (3, 2), (6, 1)): hl.append((((i + .5) * q if s > 0 else -(12.0 - i - .5) * q), F.y0 + step_(i if s > 0 else 11 - i) - .0045, top - (j + .5) * q))
    hl = np.array(hl, F32)
    def fh(p):
        d = np.full(p.shape[:-1], .02, F32)
        for c in hl: d = np.minimum(d, rbox(p - c, (hf, .0050, hf), .0022))
        return d
    x1 = float(cubes[:, 0].max()) + q; z0 = top - 6 * q
    return [dict(f=lambda p: cells(p, cubes, (hf, hf, hf), .0028), col=col, box=((-x1, F.y0 - .016, z0 - .006), (x1, .055, top + .006)), h=.0040),
            dict(f=lambda p: cells(p, glass, (hf, .0045, hf), .0022), col=lambda p: paint(p, ('#101326', PLASTIC)), box=((-.2, yf0 - .012, z0), (.2, yf1 + .012, top)), h=.0044, alpha=.74),
            dict(f=fh, col=lambda p: paint(p, ('#FFFFFF', PLASTIC)), box=((-.2, yf0 - .02, z0), (.2, yf1 + .012, top)), h=.0042, alpha=.80)]

# ================================================================ 9. звёзды
def stars(L, ctx):
    k = ctx['er'] / .0571; F = Face(ctx, .95, .012); cx, cv = .110, -.001; R0, R1 = .112, .066 * k; a = np.pi / 2 - .10 + np.arange(10) * np.pi / 5; R = np.where(np.arange(10) % 2, R1, R0); S = np.c_[cx + R * np.cos(a), cv + R * np.sin(a)]
    T = Temple(ctx, F, (.196, .036), .0098, .0065, -.004, hz2=.0075); rng = np.random.default_rng(4)
    s2 = lambda u, v: poly(u, v, S)
    def flakes(m):
        """Блёстки: в каждой клетке своя плоская чешуйка со своим наклоном — металл мерцает при повороте."""
        q = .00673; c = np.floor(m / q); e = m - (c + .5) * q; n = np.stack([np.modf(np.abs(np.sin(c @ V(*t)) * 4375.85))[0] - .5 for t in ((12.9, 78.2, 37.7), (39.3, 11.1, 83.1), (73.1, 52.2, 9.7))], -1); return (e * n).sum(-1).astype(F32) * .36
    def dust(p):
        c = np.floor(p / .00673); h = np.sin(c @ V(127.1, 311.7, 74.7)) * 43758.5453; return h - np.floor(h)
    def f(p):
        u, v, w = F(p)
        def g(m):
            U, V_, W = u[m], v[m], w[m]; s = s2(U, V_); ro, ri = s - .003, s + .0145; d = ext(smax(ro, -ri, .003), W, .0095, .0035); d = d - .0040 * np.exp(-((s + .0055) / .0045) ** 2) * (W < 0)           # гранёное ребро посередине
            return smin(d, ext(rect(U, V_, -.03, .014, .018, .038, .006), W, .0085, .0035), .006)
        d = smin(near(w, .035, g), T.f(p), .005); m = p.copy(); m[..., 0] = u; return d + flakes(m) * (d < .01)
    def col(p):
        m = p.copy(); m[:, 0] = np.abs(m[:, 0]); h = dust(m); return paint(p, (GOLD, METAL), (h > .72, '#FFD07A', METAL), (h < .16, '#FF9A28', METAL))
    lc = lambda p, u, v: grad(v, (-.07, '#FF7AC8', PLASTIC), (.07, '#6B2BE0', PLASTIC))
    return ([dict(f=f, col=col, box=wrap_box(F, T, -.115, .125), h=.0034), lens(F, lambda u, v: s2(u, v) + .0125, .21, -.09, .10, lc, .34),
            glint(F, [((-.042, .006), (-.020, .030), .0060, s * cx) for s in (-1, 1)], .19, -.02, .055, alpha=.6)])

# ================================================================ 10. монокль
def monocle(L, ctx):
    k = ctx['er'] / .0571; F = Face(ctx, .35, .010, tilt=(-.10, .34)); cx, cv, Ri, Ro = .106, .002, .066 * k, .080 * (k * .7 + .3)
    rg = lambda p: (np.hypot(p[..., 0] - cx, p[..., 2] - F.z - cv), np.arctan2(p[..., 2] - F.z - cv, p[..., 0] - cx)); aq = -.62; hook = (cx + (Ro + .008) * np.cos(aq), cv + (Ro + .008) * np.sin(aq)); wy = lambda p: F(p)[2]
    def f(p):
        r, a = rg(p); w = wy(p); d = np.hypot(np.maximum(np.abs(r - (Ri + Ro) / 2) - .0035, 0), np.maximum(np.abs(w) - .0040, 0)) - .0062; d = smin(d, np.hypot(r - Ro + .0010, w) - .0085 + .0013 * np.cos(a * 52), .002)
        d = smin(d, np.hypot(r - Ri - .0015, w + .0085) - .0036, .002)                                                                                   # внутренний бортик
        g = np.stack([p[..., 0] - cx, p[..., 2] - F.z - cv - Ro - .002], -1); gal = np.maximum(np.hypot(g[..., 0], np.maximum(np.abs(g[..., 1]), 0)) - .016, np.abs(w - .006) - .0045); d = smin(d, gal, .005)               # упор под бровь
        q = p - V(*F.at(*hook)); return np.minimum(d, np.hypot(np.hypot(q[..., 0], q[..., 2]) - .0085, q[..., 1]) - .0032)
    # цепочка: провисает по щеке и уходит за ухо
    h0 = np.array(F.at(hook[0] + .004, hook[1] - .006)); ph = np.linspace(np.arctan2(h0[0], -h0[1]), 1.72, 60); t = (ph - ph[0]) / (ph[-1] - ph[0]); zt = F.z + .010; z = h0[2] + (zt - h0[2]) * t - .33 * t * (1 - t); tr = ctx['trunk']; O = np.stack([np.sin(ph) * .75, -np.cos(ph) * .75, z], -1).astype(F32); D = np.stack([-np.sin(ph), np.cos(ph), 0 * ph], -1).astype(F32)
    for _ in range(150): O = O + D * np.clip(tr(O), -.02, .05)[:, None] * .8
    n = normal(tr, O.astype(F32), .02); lift_ = flat(ctx) + ctx['fur'] * .55 + .004; O = O + n * (lift_ * (1 - .4 * ss(.80, 1, t)))[:, None]; b_ = (1 - ss(0, .16, t))[:, None]; O = O * (1 - b_) + (h0 + (O - O[0]) * 1.0) * b_
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(O, axis=0), axis=1))]; pit = .0172; m_ = int(s[-1] / pit); C = np.stack([np.interp(np.arange(m_) * pit + .004, s, O[:, i]) for i in range(3)], -1); Tn = np.gradient(C, axis=0); Tn /= np.linalg.norm(Tn, axis=1)[:, None]; Nn = np.stack([np.interp(np.arange(m_) * pit, s, n[:, i]) for i in range(3)], -1); Nn -= Tn * (Nn * Tn).sum(-1)[:, None]; Nn /= np.linalg.norm(Nn, axis=1)[:, None]; Bn = np.cross(Tn, Nn)
    def fc(p):
        d = np.full(p.shape[:-1], .02, F32)
        for i in range(m_):
            q = p - C[i].astype(F32); g = (np.abs(q) < .024).all(-1)
            if not g.any(): continue
            Q = q[g]; th = .78 if i % 2 else -.78; X = Bn[i] * np.cos(th) + Nn[i] * np.sin(th); Z = np.cross(Tn[i], X); a_, b, c = Q @ Tn[i].astype(F32), Q @ X.astype(F32), Q @ Z.astype(F32); d[g] = np.minimum(d[g], np.hypot(np.hypot(np.maximum(np.abs(a_) - .0050, 0), b) - .0066, c) - .0028)
        return d
    E = C[-1] + Nn[-1] * .006; X_, Y_, Z_ = Bn[-1], Nn[-1], Tn[-1]
    def stud(p):
        q = p - E.astype(F32); a_, b, c = q @ X_.astype(F32), q @ Y_.astype(F32), q @ Z_.astype(F32); r = np.hypot(a_, c); return np.minimum(np.hypot(np.maximum(r - .0095, 0), b) - .0065, np.hypot(r - .0135, b - .001) - .0040)
    lo, hi = C.min(0) - .016, C.max(0) + .016; bx = F.box(.2, -Ro - .022, Ro + .024)
    return ([dict(f=f, col=lambda p: paint(p, (GOLD, METAL)), box=((cx - Ro - .016, bx[0][1], bx[0][2]), (cx + Ro + .022, bx[1][1], bx[1][2])), h=.0029), dict(f=fc, col=lambda p: paint(p, (GOLD, METAL)), box=(tuple(lo), tuple(hi)), h=.0026), solid_(stud, GOLD, (tuple(E - .028), tuple(E + .028)), .0030, METAL),
            dict(lens(F, lambda u, v: np.hypot(u - cx, v - cv) - Ri - .002, .2, -Ri - .01, Ri + .012, lambda p, u, v: paint(p, ('#BFE6FF', PLASTIC)), .20, bulge=.010), box=((cx - Ri - .01, bx[0][1], F.z - Ri - .01), (cx + Ri + .01, bx[1][1], F.z + Ri + .014))),
            glint(F, [((-.044, .014), (-.014, .044), .0066, cx), ((-.0500, -.0080), (-.0470, -.0045), .0046, cx)], .19, -.02, .062, w=-.0165, alpha=.6)])

def one(L, ctx):
    e = ctx['eyes']; q = pads(L, ctx); return [q[0], q[2]]
def band(L, ctx, hw=.050, up=.03):
    e = ctx['eyes']; return pads(L, ctx, .125) + [] if hw is None else [pads(L, ctx)[0], pads(L, ctx)[1], [0, 0, e[2] + up, -hw]]

def fit(build):
    def go(L, ctx):
        q = build(L, ctx); grow = 1.10 if L['name'] == 'C' else 1.0       # у Колючки глаза и вещи крупнее — сетка тоже
        for a in q: a['h'] *= grow
        return snap(q)
    return go
def item(name, build, keep, icon): return dict(name=name, build=fit(build), keep=keep, attach='head', icon=icon)
ITEMS = {
    'glasses': item('Очки умника', glasses, pads, '<path d="M4 44h10M86 44h10M44 46q6 -7 12 0" stroke="#17181F" stroke-width="7" stroke-linecap="round" fill="none"/><g fill="#CFEAF8" stroke="#17181F" stroke-width="8"><circle cx="28" cy="52" r="18"/><circle cx="72" cy="52" r="18"/></g><g fill="none" stroke="#F08A12" stroke-width="3"><circle cx="28" cy="52" r="13.5"/><circle cx="72" cy="52" r="13.5"/></g><path d="M21 54l9 -9M65 54l9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.85" fill="none"/>'),
    'mask': item('Маска героя', mask, lambda L, c: band(L, c, .034, .045), '<path d="M50 46C58 32 74 34 82 31L97 18L93 34L99 36C95 54 84 72 70 72C59 72 56 62 50 56C44 62 41 72 30 72C16 72 5 54 1 36L7 34L3 18L18 31C26 34 42 32 50 46Z" fill="#6A2BEB" stroke="#1D0F52" stroke-width="4" stroke-linejoin="round"/><path d="M57 55C62 41 76 42 86 44C84 58 77 63 70 63C64 63 60 60 57 55ZM43 55C38 41 24 42 14 44C16 58 23 63 30 63C36 63 40 60 43 55Z" fill="#fff" stroke="#1D0F52" stroke-width="3" stroke-linejoin="round"/><path d="M41 37L50 48L59 37" fill="none" stroke="#FFB01F" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'),
    'cinema3d': item('3D-очки', cinema3d, pads, '<path d="M8 28H92Q96 28 96 32V68Q96 72 92 72H62L55 60H45L38 72H8Q4 72 4 68V32Q4 28 8 28Z" fill="#FFF3DC" stroke="#1B2350" stroke-width="3"/><path d="M8 33.5H93" stroke="#1B2350" stroke-width="5" stroke-dasharray="5 4"/><rect x="11" y="41" width="32" height="24" rx="4" fill="#FF2A38"/><rect x="57" y="41" width="32" height="24" rx="4" fill="#12C4EC"/><path d="M18 58l9 -9M64 58l9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.85" fill="none"/>'),
    'aviator': item('Авиаторы', aviator, pads, '<path d="M12 36C24 30 38 32 45 38C46 56 36 72 25 71C12 70 5 52 12 36Z" fill="#F2603F"/><path d="M88 36C76 30 62 32 55 38C54 56 64 72 75 71C88 70 95 52 88 36Z" fill="#F2603F"/><path d="M12 36C24 30 38 32 45 38C45.5 43 45 48 43 53H9C8 47 9 41 12 36ZM88 36C76 30 62 32 55 38C54.5 43 55 48 57 53H91C92 47 91 41 88 36Z" fill="#3A2A72"/><path d="M12 36C24 30 38 32 45 38C46 56 36 72 25 71C12 70 5 52 12 36ZM88 36C76 30 62 32 55 38C54 56 64 72 75 71C88 70 95 52 88 36ZM36 33Q50 28 64 33M45 45Q50 41 55 45M12 36L3 33M88 36L97 33" fill="none" stroke="#F5AE2E" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 54l9 -9M64 54l9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.85" fill="none"/>'),
    'hearts': item('Очки-сердечки', hearts, pads, '<path d="M44 44h12M8 42H2M92 42h6" stroke="#F5106F" stroke-width="7" stroke-linecap="round"/><path d="M27 72C3 54 4 32 16 31C23 31 27 36 27 40C27 36 31 31 38 31C50 32 51 54 27 72ZM73 72C49 54 50 32 62 31C69 31 73 36 73 40C73 36 77 31 84 31C96 32 97 54 73 72Z" fill="#FFB3D6" stroke="#F5187A" stroke-width="7" stroke-linejoin="round"/><path d="M17 49l9 -9M63 49l9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.85" fill="none"/>'),
    'goggles': item('Паровые гогглы', goggles, lambda L, c: band(L, c, .036, .022), '<path d="M1 42H99V58H1Z" fill="#8A451D"/><path d="M2 46H98M2 54H98" stroke="#FFE2A8" stroke-width="1.8" stroke-dasharray="4 3"/><rect x="42" y="46" width="16" height="8" fill="#D98A22"/><g fill="#FFC45C" stroke="#E39A2E" stroke-width="9"><circle cx="28" cy="50" r="19"/><circle cx="72" cy="50" r="19"/></g><g fill="none" stroke="#5B3210" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="0 14.92"><circle cx="28" cy="50" r="19"/><circle cx="72" cy="50" r="19"/></g><path d="M20 52l9 -9M64 52l9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.85" fill="none"/>'),
    'visor': item('Неоновый визор', visor, pads, '<path d="M4 32L50 37L96 32L98 46L88 68L60 71L55 60H45L40 71L12 68L2 46Z" fill="#1A1D33"/><path d="M10 42H50V53H41L36 64L16 62L8 47Z" fill="#12C9F5"/><path d="M90 42H50V53H59L64 64L84 62L92 47Z" fill="#C52BFF"/><path d="M14 48H86" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/><path d="M12 36L42 39M88 36L58 39" stroke="#FF35C4" stroke-width="3.5" stroke-linecap="round"/>'),
    'pixel': item('Пиксельные очки', pixel, pads, '<path d="M2 36h96v5h-96zM2 41h96v5h-96zM6 46h36v5h-36zM58 46h36v5h-36zM10 51h32v5h-32zM58 51h32v5h-32zM14 56h24v5h-24zM62 56h24v5h-24zM18 61h16v5h-16zM66 61h16v5h-16z" fill="#12131C"/><path d="M18 46h4v-5h4v5h-4v5h-4zM30 41h4v5h-4zM66 46h4v-5h4v5h-4v5h-4zM78 41h4v5h-4z" fill="#fff"/>'),
    'stars': item('Очки-звёзды', stars, pads, '<path d="M46 45h8M8 44H2M92 44h6" stroke="#F5AE2E" stroke-width="6" stroke-linecap="round"/><path d="M25.2 29.1L33.5 41.3L48.2 43.2L39.2 54.9L42 69.5L28 64.5L15 71.6L15.5 56.8L4.6 46.7L18.9 42.5ZM74.8 29.1L81.1 42.5L95.4 46.7L84.5 56.8L85 71.6L72 64.5L58 69.5L60.8 54.9L51.8 43.2L66.5 41.3Z" fill="#A25BEE" stroke="#FFB92E" stroke-width="6.5" stroke-linejoin="round"/><path d="M27 22v7M23.5 25.5h7M91 66v7M87.5 69.5h7" stroke="#FFD97A" stroke-width="2.5" stroke-linecap="round"/><path d="M20 55l9 -9M66 55l9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.85" fill="none"/>'),
    'monocle': item('Монокль', monocle, one, '<path d="M62 62C74 78 86 82 92 58" fill="none" stroke="#F5AE2E" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="5 4.5"/><circle cx="92" cy="54" r="5" fill="#F5AE2E"/><circle cx="42" cy="44" r="28" fill="#CFEAF8" stroke="#F5AE2E" stroke-width="9"/><circle cx="42" cy="44" r="23" fill="none" stroke="#C97F14" stroke-width="2"/><path d="M30 46l9 -9" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.85" fill="none"/>')}
