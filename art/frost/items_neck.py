"""Вещи на шею и грудь. Ложатся по полю тела: ctx['trunk'] — тело без рук."""
import numpy as np
from wear_kit import *

def sheet(p, L, ctx, off, th, d2):
    """Ткань на груди: 2D-форма d2 спереди, прижатая к телу на высоте off."""
    b = ctx['trunk'](p) - off - lie(L, ctx, p[..., 2]); d = ext(d2, b, th, min(th, .004) * .9); return np.maximum(d, p[..., 1])
def orient(T, N): B = np.cross(T, N); return np.stack([T, N, B], 1).astype(np.float32)     # вдоль, наружу, поперёк
def resample(P, n):
    Q = np.r_[P, P[:1]]; s = np.r_[0, np.cumsum(length(np.diff(Q, axis=0)))]; u = np.linspace(0, s[-1], n, endpoint=False); return np.stack([np.interp(u, s, Q[:, i]) for i in range(3)], -1), s[-1]
def drop(L, z): return z + {'A': 0, 'B': .015, 'C': .045}[L['name']]
def F0(L): return {'A': 1.0, 'B': 1.08, 'C': 1.10}[L['name']]

# ============ медаль
def b_medal(L, ctx):
    F = chest(L, ctx, dz=-.010, s=1.24); o, M, s = F; q = o + M[:, 2] * .070 * s; off = ctx['fur'] * .30 + .006; k = L['name']
    SP, SN = strapline(L, ctx, q + V(.010, 0, 0), q - V(.010, 0, 0), {'A': .455, 'B': .462, 'C': .520}[k], {'A': 1.0, 'B': .90, 'C': .78}[k], off); W = .0245
    def rib(p): return ribbon(p, SP, SN, W, .0052)[0]
    def rc(p): d = np.abs(ribbon(p, SP, SN, W, .0052)[1]); return Coat(p, '#1FA7A0', LEATHER).lay(ss(.0190, .0145, d), '#FFF6E6').lay(ss(.0125, .0080, d), '#F0503C').c
    def disc(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = np.hypot(x, z); an = np.arctan2(x, z); d = ext(r - .0575 - .0022 * np.cos(an * 24), y, .0075, .004); d = smin(d, np.hypot(r - .0505, y + .007) - .0050, .002)
        for sx in (-1, 1):   # лавровый венок
            for k in range(6): t = .45 + k * .42; c = (np.sin(t) * .0385 * sx, -np.cos(t) * .0385); u, w = (x - c[0]), (z - c[1]); q = t * sx + PI / 2 * 0 + .55 * sx; U, W = u * np.cos(q) + w * np.sin(q), -u * np.sin(q) + w * np.cos(q); d = smin(d, ell(np.stack([U, y + .0078, W], -1), (0, 0, 0), (.0100, .0048, .0052)), .0015)
        d = smin(d, ext(star5(x, z - .002, .0265, .50), y + .006, .0070, .004), .0012); bail = np.maximum(np.hypot(np.hypot(x, z - .066) - .0125, y) - .0045, -9); return np.minimum(d, bail)
    def dc(p): r = np.hypot(p[:, 0], p[:, 2]); return Coat(p, GOLD, METAL).lay(ss(.046, .044, r) * ss(-.0095, -.0075, p[:, 1]) * .55, '#B4540A').lay(on(star5(p[:, 0], p[:, 2] - .002, .0265, .50)) * (p[:, 1] < -.0095), '#FFC55A').c
    lo, hi = SP.min(0) - .035, SP.max(0) + .035
    return [part(disc, dc, ((-.066, -.020, -.066), (.066, .014, .088)), .0036, F), part(rib, rc, (lo, hi), {'A': .0044, 'B': .0048, 'C': .0054}[k])]

# ============ бабочка
def b_bowtie(L, ctx):
    z = {'A': .412, 'B': .452, 'C': .478}[L['name']]; p0 = vmarch(ctx['trunk'], [(0, -.8, z)], [(0, 1, 0)])[0]; F = face(p0 + V(0, -1, 0) * (ctx['fur'] * .4 + .020), (0, -1, .05), 0, 1.10 * F0(L)); off = ctx['fur'] * .3; nf = neck(L, ctx)
    def f(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); x, y, z = m[..., 0], m[..., 1], m[..., 2]; h = np.interp(x, [0, .02, .05, .09, .125, .15], [.016, .024, .043, .060, .064, .058]).astype(np.float32); t = np.interp(x, [0, .03, .07, .11, .15], [.014, .018, .027, .026, .016]).astype(np.float32)
        k = np.power(np.abs(z / h) ** 2.6 + np.abs(y / t) ** 2.2 + 1e-9, 1 / 2.4); d = (k - 1) * np.minimum(h, t) * .85; d = smax(d, x - .132 - .010 * np.cos(z * 60), .010); a = np.arctan2(z, x + .01)
        d = d + (.0060 * np.exp(-((a - .22) / .06) ** 2) + .0060 * np.exp(-((a + .22) / .06) ** 2) + .003 * np.exp(-(a / .06) ** 2)) * ss(.018, .04, x) * ss(.115, .06, x); d = smax(d, -ell(m, (.140, .0, 0), (.026, .013, .046)), .005)
        q = p - V(0, -.008, 0); kn = rbox(q, (.021, .024, .026), .014) + .0022 * np.cos(q[..., 0] * 330) * ss(.03, .01, np.abs(q[..., 2])); return smin(d, kn, .003)
    def col(p):
        m = np.abs(p[:, 0]); c = Coat(p, '#2B50E8', LEATHER); kn = (m < .0245) & (np.abs(p[:, 2]) < .029); st = .0375; u, w = m / st, p[:, 2] / st; k = np.round(w); du = (u + .5 * (k % 2)) % 1 - .5; r = np.hypot(du, w - k) * st; c.lay(ss(.0098, .0074, r) * (~kn) * (p[:, 1] < .004), '#FFFFFF'); a = np.arctan2(p[:, 2], m + .01); return c.lay((np.exp(-((np.abs(a) - .22) / .06) ** 2)) * ss(.02, .04, m) * ss(.11, .06, m) * .45, '#14257F').lay(kn * .55, '#1B35B4').c
    def band(p): return np.hypot(np.maximum(np.abs(p[..., 2] - neck_z(L, p[..., 1])) - .010, 0), nf(p) - off - .004) - .0070
    x = .42
    return [part(f, col, ((-.155, -.045, -.078), (.155, .034, .078)), .0042, F), part(band, solid_col('#1B35B4', LEATHER), ((-x, -.42, .30), (x, .42, .68)), .0085)]

# ============ цепь со звездой
def link(p, a, b, r, tw):
    c, s = np.cos(tw), np.sin(tw); x, y, z = p[..., 0], p[..., 1] * c + p[..., 2] * s, -p[..., 1] * s + p[..., 2] * c; return np.hypot(np.hypot(np.maximum(np.abs(x) - a, 0), z) - b, y) - r
def b_chain(L, ctx):
    k = F0(L); zf = {'A': .375, 'B': .410, 'C': .430}[L['name']]; P, N, _ = loop(L, ctx, zf, ctx['fur'] * .30 + .013, 240, 1.3); n = int(round(length(np.diff(np.r_[P, P[:1]], axis=0)).sum() / (.0425 * k))); n += n % 2; P, _ = resample(P, n); N = normal(ctx['trunk'], P, .02); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= length(T)[:, None]; N -= T * (N * T).sum(-1)[:, None]; N /= length(N)[:, None]
    S = [orient(T[i], N[i]) for i in range(n)]
    def f(p): return near(p, [(P[i], .042 * k, lambda q, i=i: link((q - V(*P[i])) @ S[i] / k, .0130, .0170, .0074, .85 if i % 2 else -.45) * k) for i in range(n)], .03)
    i0 = int(np.argmin(P[:, 2] + 9 * (P[:, 1] > 0))); C = V(0, P[i0][1], P[i0][2] - .074 * k); b = float(ctx['trunk'](C[None])[0]); nn = normal(ctx['trunk'], C[None], .02)[0]; C = C + nn * (ctx['fur'] * .3 + .012 - b); nn = np.array([0, nn[1], nn[2] * .4]); Fs = face(C, nn / np.linalg.norm(nn), 0, k)
    def st(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; d2 = star5(x, z, .058, .52); d = ext(d2, y, .0100 + .010 * np.clip(-d2 / .026, 0, 1), .004) - .0015; d = smin(d, np.maximum(np.abs(d2 + .010) - .0030, np.abs(y + .012) - .008), .002); return np.minimum(d * .85, np.hypot(np.hypot(y, z - .066) - .0125, x) - .0052)
    def sc(p): d2 = star5(p[:, 0], p[:, 2], .058, .52); return Coat(p, GOLD, METAL).lay(ss(-.014, -.016, d2) * (p[:, 1] < -.004), '#FF4D6D', PLASTIC).c
    X = np.abs(P).max(0) + .03; return [part(f, solid_col(GOLD, METAL), ((-X[0], P[:, 1].min() - .03, P[:, 2].min() - .03), (X[0], P[:, 1].max() + .03, P[:, 2].max() + .03)), {'A': .0056, 'B': .0060, 'C': .0066}[L['name']]), part(st, sc, ((-.066, -.030, -.060), (.066, .022, .090)), .0040, Fs)]

# ============ плащ
def b_cape(L, ctx):
    k = L['name']; zt = {'A': .505, 'B': .510, 'C': .625}[k]; zb = .035; nz, na = 44, 61; Z = np.linspace(zt, zb, nz); A = np.linspace(-1, 1, na); cyc = {'A': .02, 'B': 0, 'C': 0}[k]
    lim = lambda z: mix(1.05, 1.55, ss(zt - .01, zt - .17, z))                         # угол от спины до края
    TH = A * 1.95; D = np.stack([np.sin(TH), np.cos(TH), 0 * TH], -1); R = np.zeros((nz, na))
    G = lambda p: smin(ctx['f'](p), p[..., 2] * 0 + 9, .01)
    for i, z in enumerate(Z): P = D * .75; P[:, 1] += cyc; P[:, 2] = z; Q = vmarch(ctx['f'], P, -D, 70); R[i] = np.clip(((Q - V(0, cyc, 0)) * D).sum(-1), 0, .5)   # между ног луч пролетает насквозь
    R = np.maximum.accumulate(R, 0); t = ss(zt, zb, Z); R = R + ctx['fur'] * .35 + .012 + ({'A': .080, 'B': .105, 'C': .070}[k] * t + .010)[:, None] * mix(.75, 1, np.abs(np.sin(TH)))[None]
    for _ in range(4): R[:, 1:-1] = (R[:, :-2] + 2 * R[:, 1:-1] + R[:, 2:]) / 4; R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
    R = R + (.018 * t ** .8)[:, None] * np.cos(TH * 8.0)[None]; R = R.astype(np.float32)
    gz, ga = np.gradient(R, (zt - zb) / (nz - 1), 3.9 / (na - 1)); G = (1 / np.sqrt(1 + gz ** 2 + (ga / np.maximum(R, .1)) ** 2)).astype(np.float32)      # радиус -> расстояние поперёк ткани
    def co(p):
        x, y, z = p[..., 0], p[..., 1] - cyc, p[..., 2]; r = np.hypot(x, y); a = np.arctan2(x, y); u = np.clip((a / 1.95 + 1) / 2 * (na - 1), 0, na - 1.001); v = np.clip((zt - z) / (zt - zb) * (nz - 1), 0, nz - 1.001); i, j = v.astype(int), u.astype(int); v, u = v - i, u - j
        q = lambda T: (T[i, j] * (1 - u) + T[i, j + 1] * u) * (1 - v) + (T[i + 1, j] * (1 - u) + T[i + 1, j + 1] * u) * v
        return (r - q(R)) * q(G), np.abs(a), z, r
    sway = lambda p: ss(zt - .06, zb + .02, p[..., 2])
    # движок качает каждую сторону ткани вдоль её нормали на ±.010: полутолщина внизу должна быть больше, иначе изнанка проступит
    half = lambda z: .0085 + .0060 * ss(zt - .06, zb + .02, z)
    def edges(p):
        d, a, z, r = co(p); hem = zb + .012 + .010 * np.cos(a * 8.0); k = (lim(z + .004) - lim(z - .004)) / .008 * r; return d, np.maximum((a - lim(z)) * r / np.sqrt(1 + k * k), np.maximum(hem - z, z - zt)), z
    def f(p): d, e, z = edges(p); return smax(np.abs(d) - half(z), e + .005, .006) * .9
    def col(p): d, e, z = edges(p); return Coat(p, '#6A2FE0').lay(d < 0, '#FF9A3D').shade(.86 + .14 * ss(.03, .5, z)).c
    def trim(p): d, e, z = edges(p); return ext(np.abs(e + .011) - .0145, d, half(z) + .0042, .0080) * .9      # кайма отдельной деталью: край ровный
    # воротник-стойка и перемычка на груди
    nk = neck_z(L, 0.); nf = neck(L, ctx)
    def collar(p):
        b = nf(p); a = np.arctan2(np.abs(p[..., 0]), p[..., 1]); z = p[..., 2]; z0 = neck_z(L, p[..., 1]); fr = ss(1.6, 2.7, a); d = ext(np.abs(z - z0 - .004) - mix(.030, .022, fr), b - ctx['fur'] * .30 - .014, .0085, .005); return smin(d, np.hypot(b - ctx['fur'] * .30 - .014, np.abs(z - z0 - .004) - mix(.030, .022, fr)) - .0100, .003)
    def cc(p): z = p[:, 2] - neck_z(L, p[:, 1]) - .004; a = np.arctan2(np.abs(p[:, 0]), p[:, 1]); fr = ss(1.6, 2.7, a); return Coat(p, '#6A2FE0').lay(ss(-.012, -.002, np.abs(z) - mix(.030, .022, fr)), '#FFC23A', LEATHER).c
    zc = {'A': .424, 'B': .458, 'C': .470}[k]; p0 = vmarch(ctx['trunk'], [(0, -.8, zc)], [(0, 1, 0)])[0]; Fs = face(p0 + V(0, -1, 0) * (ctx['fur'] * .3 + .034), (0, -1, .06), 0, F0(L))
    def clasp(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; d2 = star5(x, z, .052, .56) - .004; d = ext(np.hypot(x, z) - .046, y - .006, .007, .004); s_ = ext(d2, y, .010 + .011 * np.clip(-d2 / .03, 0, 1), .004); return np.minimum(d, s_ * .85)
    def clc(p): d2 = star5(p[:, 0], p[:, 2], .052, .56) - .004; return Coat(p, '#12B5A6', PLASTIC).lay(on(d2 - .002) * (p[:, 1] < -.0015), GOLD, METAL).c
    X = float(R.max()) + .03
    return [part(f, col, ((-X, -.20, .010), (X, X, zt + .025)), {'A': .0112, 'B': .0124, 'C': .0134}[k], sway=sway), part(trim, solid_col('#FFC23A', LEATHER), ((-X, -.20, .005), (X, X, zt + .025)), {'A': .0076, 'B': .0082, 'C': .0092}[k], sway=sway), part(collar, cc, ((-.42, -.44, nk - .15), (.42, .42, nk + .13)), {'A': .0068, 'B': .0082, 'C': .0092}[k]), part(clasp, clc, ((-.064, -.030, -.060), (.064, .018, .068)), .0040, Fs)]

# ============ шарф
def b_scarf(L, ctx):
    k = L['name']; off = ctx['fur'] * .25 + .018; zc = {'A': .000, 'B': .0, 'C': .0}[k]; W = .043 * F0(L); PL, TE, CR = '#7A2A6E', '#17918F', '#FFE9C2'
    def knit(u, v, s=.0215): w = np.abs((v / s) % 1 - .5) * 2; return np.abs(((u / s * .8 + w * .55) % 1) - .5) * 2, w      # петли «ёлочкой»
    nf = neck(L, ctx)
    def rng(p):
        b = nf(p); a = ang(p); wob = .008 * np.sin(a * 3 + .6); z = p[..., 2] - neck_z(L, p[..., 1]) - wob - .004; return b, a, z
    def f1(p):
        b, a, z = rng(p); d = np.hypot(np.maximum(np.abs(z) - .016, 0), np.maximum(np.abs(b - off) - .006, 0)) - .024; g = z + .012 * np.sin(a * 2 + .5); d = d + .0052 * np.exp(-(g / .0055) ** 2); r = np.hypot(p[..., 0], p[..., 1]); u, w = knit(a * .26, z); return d + .0046 * (1 - u) + .0016 * w
    def c1(p):
        b, a, z = rng(p); s = (a * .26 / .052); t = np.abs(s % 2 - 1); c = Coat(p, PL).lay(ss(.46, .54, t), TE).lay(ss(.09, .06, np.abs(t - .5)), CR); u, w = knit(a * .26, z); return c.shade(.62 + .38 * u).c
    z0 = {'A': .432, 'B': .466, 'C': .480}[k]; TL = [(.070, .255, .10, .0), (.004, .180, -.14, .012)]       # (x узла, длина, наклон, выше соседа)
    def tl(p, i):
        x0, ln, sl, up = TL[i]; u = z0 - .02 - p[..., 2]; w = p[..., 0] - x0 - sl * u - .010 * np.sin(u * 20 + i); return u, w, ln * F0(L)
    def f2(p):
        b = ctx['trunk'](p); d = np.full(p.shape[:-1], 9., np.float32)
        for i in (0, 1):
            u, w, ln = tl(p, i); up = TL[i][3]; bb = b - off - .004 - (.014 if i == 0 else 0) - .006 * ss(.05, .2, u) - lie(L, ctx, p[..., 2]); h = .039 * F0(L) + .05 * u * .3; body_ = ext(np.maximum(np.abs(w) - h, np.maximum(u - ln, -u)), bb, .0100, .008); q, wv = knit(u, w); body_ = body_ + .0040 * (1 - q) + .0014 * wv
            fk = np.abs((w / (h / 3.5) + .5) % 1 - .5) * (h / 3.5); fr = np.maximum(np.hypot(fk, bb) - .0052, np.maximum(np.abs(w) - h, np.maximum(ln - .006 - u, u - ln - .032 + .004 * np.cos(w * 200)))) ; d = np.minimum(d, np.minimum(body_, fr))
        kn = smax(oval(p[..., 0] - .042, p[..., 2] - z0 + .008, .050 * F0(L), .040 * F0(L)), np.abs(b - off - .014) - .020, .014) + .0030 * np.cos((p[..., 0] * .8 + p[..., 2]) * 330) * 1.0; return np.maximum(np.minimum(d, kn), p[..., 1]) * .9
    def c2(p):
        c = Coat(p, PL); b = ctx['trunk'](p) - off - lie(L, ctx, p[..., 2])
        for i in (1, 0):
            u, w, ln = tl(p, i); h = .039 * F0(L) + .05 * u * .3 + .006; m = (np.abs(w) < h) & (u > 0) & ((b > .013) if i == 0 else (np.abs(w) < h)); s = (u + .02) / .046; t = np.abs(s % 2 - 1); q, wv = knit(u, w); sub = Coat(p, PL).lay(ss(.46, .54, t), TE).lay(ss(.10, .07, np.abs(t - .5)), CR).lay(ss(ln - .010, ln - .006, u), CR).shade(.66 + .34 * q); c.c[m] = sub.c[m]
        kn = (((p[:, 0] - .042) / (.054 * F0(L))) ** 2 + ((p[:, 2] - z0 + .008) / (.044 * F0(L))) ** 2 < 1) & (b > .020); c.c[kn] = Coat(p, TE).shade(.85 + .15 * np.cos((p[:, 0] * .8 + p[:, 2]) * 330)).c[kn]; return c.c
    x = .43; ll = .30 * F0(L)
    return [part(f1, c1, ((-x - .04, -.48, neck_z(L, -.36) - .07), (x + .04, .48, neck_z(L, .36) + .07)), {'A': .0066, 'B': .0072, 'C': .0080}[k]), part(f2, c2, ((-.14, -.49, z0 - ll - .03), (.20, -.04, z0 + .07)), {'A': .0052, 'B': .0056, 'C': .0060}[k], sway=lambda p: ss(z0 - .05, z0 - .24, p[..., 2]))]

# ============ воротничок и галстук
def b_tie(L, ctx):
    k = L['name']; s = F0(L); z0 = {'A': .436, 'B': .470, 'C': .486}[k]; off = ctx['fur'] * .28 + .004; ln = .245 * s; nf = neck(L, ctx)
    def band(p): b = nf(p); z = p[..., 2] - neck_z(L, p[..., 1]) - .006; d = ext(np.abs(z) - .022, b - off - .006, .0070, .004); return d
    def bc(p): z = p[:, 2] - neck_z(L, p[:, 1]) - .006; return Coat(p, '#D3E4FF').lay(ss(-.010, -.016, z), '#A9C8FA').c
    wing = np.array([(.006, .020), (.098, .034), (.118, -.004), (.072, -.060)]) * s
    def w2(p): return poly2(np.abs(p[..., 0]), p[..., 2] - z0, wing)
    def wings(p): m = np.abs(p[..., 0]); return sheet(p, L, ctx, off + .016 + .004 * ss(.02, .08, m), .0060, w2(p))
    def wc(p): e = w2(p); return Coat(p, '#D3E4FF').lay(line(e + .0090, .0019), '#5B8DEF').c
    def bl(p):
        u = z0 - .012 - p[..., 2]; h = np.interp(u, [0, .03, ln - .045, ln], [.016, .021, .040, .001]).astype(np.float32) * s; return np.maximum((np.abs(p[..., 0]) - h) * .88, np.maximum(-u, u - ln)), u
    def blade(p): e, u = bl(p); b = np.abs(p[..., 0]); return sheet(p, L, ctx, off + .012 + .004 * (1 - b / .04), .0075, e)
    def bcol(p): e, u = bl(p); st = (p[:, 0] * .8 + p[:, 2]) / .066; t = np.abs(st % 1 - .5); return Coat(p, '#1D2230', LEATHER).lay(ss(.17, .13, t), '#17B3A6').c
    kn = np.array([(-.030, .014), (.030, .014), (.017, -.038), (-.017, -.038)]) * s
    def knot(p): e = poly2(p[..., 0], p[..., 2] - z0 + .004, kn) - .004; return sheet(p, L, ctx, off + .020, .0145, e) + .0030 * np.exp(-((p[..., 0] * .9 + (p[..., 2] - z0 + .006) * .5) / .004) ** 2)
    zc = z0 - .012 - ln * .52
    def clip(p): x = p[..., 0]; return sheet(p, L, ctx, off + .022, .0060, np.maximum(np.abs(x - .004) - .034 * s, np.abs(p[..., 2] - zc) - .0068))
    def star(p): return sheet(p, L, ctx, off + .026, .0070, star5(p[..., 0], p[..., 2] - zc, .0145 * s, .5) - .001)
    x = .43
    return [part(band, bc, ((-x, -.46, neck_z(L, -.36) - .04), (x, .45, neck_z(L, .36) + .05)), .0072), part(lambda p: np.minimum(wings(p), 9), wc, ((-.14 * s, -.47, z0 - .075), (.14 * s, -.03, z0 + .05)), .0048), part(blade, bcol, ((-.055 * s, -.47, z0 - ln - .03), (.055 * s, -.03, z0)), .0044),
            part(knot, solid_col('#1D2230', LEATHER), ((-.045 * s, -.48, z0 - .06), (.045 * s, -.05, z0 + .03)), .0046), part(lambda p: np.minimum(clip(p), star(p)), lambda p: Coat(p, '#D9E2EC', METAL).lay(on(star5(p[:, 0], p[:, 2] - zc, .0145 * s, .5) - .002) * (ctx['trunk'](p) - lie(L, ctx, p[:, 2]) > off + .0288), GOLD, METAL).c, ((-.045 * s, -.48, zc - .025), (.045 * s, -.05, zc + .025)), .0036)]
def poly2(x, z, P):
    d = np.full(x.shape, 9., np.float32); s = np.ones(x.shape, np.float32)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; e = b - a; wx, wz = x - a[0], z - a[1]; t = np.clip((wx * e[0] + wz * e[1]) / (e @ e), 0, 1); d = np.minimum(d, (wx - e[0] * t) ** 2 + (wz - e[1] * t) ** 2); c1, c2, c3 = z >= a[1], z < b[1], e[0] * wz > e[1] * wx; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)

# ============ бандана
def b_bandana(L, ctx):
    k = L['name']; s = F0(L); z0 = {'A': .440, 'B': .472, 'C': .488}[k]; off = ctx['fur'] * .28 + .006; X = {'A': .205, 'B': .225, 'C': .245}[k]; tip = z0 - .245 * s; nf = neck(L, ctx); tri = np.array([(-X, z0 - .010), (X, z0 - .010), (0, tip)])
    def e2(p): return poly2(p[..., 0], p[..., 2] + 0 * p[..., 0], tri)
    def fold(p): x, z = p[..., 0], p[..., 2]; m = np.abs(x); t = np.clip((z - tip) / (z0 - tip), 0, 1); return (.0075 * np.sin((m - .55 * (z - tip)) * 62) * ss(.15, .9, t) * ss(.02, .06, m) + .010 * t)
    def cloth(p): e = e2(p); d = sheet(p, L, ctx, off + .004 + fold(p), .0055, e); b = ctx['trunk'](p) - off - .004 - fold(p) - lie(L, ctx, p[..., 2]); return np.minimum(d, np.maximum(np.hypot(b, e + .004) - .0075, p[..., 1])) * .85
    def roll(p): b = nf(p); a = ang(p); z = p[..., 2] - neck_z(L, p[..., 1]) - .008; d = np.hypot(np.maximum(np.abs(z) - .012, 0), b - off - .014) - .0175; return d + .0042 * np.sin(z * 210 + a * 9) * .7
    def pais(p):
        x, z = np.abs(p[:, 0]), p[:, 2]; e = e2(p); c = Coat(p, '#E3263C'); W_, D_ = '#FFF7EC', '#8C0E22'
        c.lay(ss(-.034, -.031, e) * ss(-.012, -.015, e) * 0, W_).lay(line(e + .013, .0017), W_).lay(line(e + .034, .0015), W_); r = ((x * .7 + z) / .021) % 1 - .5; c.lay(ss(.0052, .0036, np.hypot(r * .021 / 1.25, e + .0235)) , W_)
        m = ss(-.036, -.040, e); drops = [(0, tip + .082, .023, 0.), (.054, z0 - .078, .026, .55), (.0, z0 - .064, .015, 3.14)]
        for cx, cz, R, an in drops:
            cx, cz, R = cx * s, cz, R * s; u, w = x - cx, z - cz; U, W2 = u * np.cos(an) - w * np.sin(an), u * np.sin(an) + w * np.cos(an); U = U - .35 * np.maximum(W2, 0) ** 2 / R * (1 if cx else 0); d = np.hypot(U, np.maximum(W2, 0) * .52 + np.minimum(W2, 0)) - R * (1 - .42 * np.clip(W2 / (1.6 * R), 0, 1)); c.lay(line(d + .0012, .0019) * m, W_); c.lay(ss(-.45 * R, -.45 * R - .003, d) * m, W_); c.lay(line(d + .30 * R, .0012) * m * .8, '#FFB3A8')
        for cx, cz in ((.022, z0 - .118), (.094, z0 - .080), (.108, z0 - .058)): c.lay(ss(.0078, .0050, np.hypot(x - cx * s, z - cz)) * m, W_)
        f_ = np.sin((x - .55 * (z - tip)) * 62) * ss(.02, .06, x); return c.shade(.90 + .10 * f_).c
    def rc(p): z = p[:, 2] - neck_z(L, p[:, 1]) - .008; a = ang(p); g = .5 + .5 * np.sin(z * 210 + a * 9); return Coat(p, '#E3263C').lay(g ** 3 * .6, '#8C0E22').lay(ss(.8, .95, np.sin(a * 34)) * (1 - g) * ss(.012, .008, np.abs(z)), '#FFF7EC').c
    yb = float(vmarch(ctx['trunk'], [(0, .8, neck_z(L, .2))], [(0, -1, 0)])[0][1]); zb = neck_z(L, yb) + .008; Fk = frame((0, yb + off + .024, zb), 0, 0, PI, s)
    def knot(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); u = m - V(.012, 0, -.006); a, L_ = .75, .085; U, W2 = u[..., 0] * np.sin(a) - u[..., 2] * np.cos(a), u[..., 0] * np.cos(a) + u[..., 2] * np.sin(a); t = np.maximum(np.maximum(np.abs(W2) - (.008 + .26 * U), np.abs(u[..., 1] - .006 * np.sin(U * 50)) - .0060), np.maximum(-U, U - L_ + .5 * np.abs(W2))) * .75; return smin(t, ell(p, (0, -.004, 0), (.024, .018, .021)), .006)
    x = .43
    return [part(cloth, pais, ((-X - .02, -.47, tip - .02), (X + .02, -.01, z0 + .035)), .0048), part(roll, rc, ((-x - .02, -.48, neck_z(L, -.36) - .05), (x + .02, .47, neck_z(L, .36) + .07)), .0082), part(knot, solid_col('#E3263C'), ((-.10, -.030, -.10), (.10, .022, .04)), .0060, Fk)]

# ============ амулет
def b_amulet(L, ctx):
    F = chest(L, ctx, dz=-.010, s=1.20); o, M, s = F; k = L['name']; tp = o + M[:, 2] * .070 * s; P, N, a = loop(L, ctx, float(tp[2]), ctx['fur'] * .3 + .008, 200, 1.6); P[np.argmin(np.abs(a))] = tp; g = ss(.35, 0, np.abs(a))[:, None]; P[:, 1] = P[:, 1] * (1 - g[:, 0]) + np.minimum(P[:, 1], tp[1]) * g[:, 0]
    P, ln = resample(P, 130)
    def cord(p): return tube(p, np.r_[P, P[:1]], .0068, relief=lambda al, q: .0018 * np.sin(al * 420 + 1.0 * np.arctan2(q[:, 2] * 0 + 1, q[:, 0] * 0 + 1)))
    def cc(p): return Coat(p, '#6B3A1E', LEATHER).lay(ss(.2, 1, np.sin(tube(p, np.r_[P, P[:1]], .0068, 1)[1] * 420)) * .5, '#A8693A').c
    def setg(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = np.hypot(x, z); an = np.arctan2(x, z); d = ext(np.abs(r - .0490) - .0125, y, .0085, .004); d = smin(d, np.hypot(r - .0600, y + .004) - .0052, .002); d = smin(d, np.hypot(r - .0385, y + .006) - .0048, .002); rn = np.abs(((an / (2 * PI) * 12) % 1) - .5); d = d + .0030 * ss(.10, .06, np.abs(rn - .22)) * line(r - .0492, .0062) * (y < 0)
        for i in range(4): t = i * PI / 2 + PI / 4; d = smin(d, cap(p, (.050 * np.sin(t), -.008, .050 * np.cos(t)), (.029 * np.sin(t), -.0215, .029 * np.cos(t)), .0072, .0046), .002)
        d = np.maximum(d, -9); return np.minimum(d, np.hypot(np.hypot(x, z - .070) - .0115, y) - .0046)
    def sc(p): r = np.hypot(p[:, 0], p[:, 2]); an = np.arctan2(p[:, 0], p[:, 2]); rn = np.abs(((an / (2 * PI) * 12) % 1) - .5); return Coat(p, '#E8943A', METAL).lay(ss(.12, .07, np.abs(rn - .22)) * line(r - .0492, .0070) * (p[:, 1] < -.003), '#0E5A3C', LEATHER).c
    def gm(p): return gem(p - V(0, -.004, 0), .0370, .0370, .024)
    def gc(p): r = np.hypot(p[:, 0], p[:, 2]); q = np.abs(np.sin(np.arctan2(p[:, 0], p[:, 2]) * 4)); return Coat(p, '#0A9A42', GLOW).lay(ss(.020, .004, r) * .4, '#8CFF9E').lay(ss(.028, .034, r), '#078A45').lay(ss(.93, 1, q) * ss(.017, .022, r) * .6, '#B6FFC6').c
    X = np.abs(P).max(0) + .02
    return [part(cord, cc, ((-X[0], P[:, 1].min() - .02, P[:, 2].min() - .02), (X[0], P[:, 1].max() + .02, P[:, 2].max() + .02)), .0066), part(setg, sc, ((-.072, -.034, -.072), (.072, .016, .092)), .0036, F), part(gm, gc, ((-.044, -.036, -.044), (.044, .014, .044)), .0032, F)]

# ============ ретрокамера
def b_camera(L, ctx):
    k = L['name']; s = F0(L); z = {'A': .318, 'B': .345, 'C': .372}[k]; pf = vmarch(ctx['trunk'], [(0, -.8, z), (.07, -.8, z - .03), (.07, -.8, z + .03)], [(0, 1, 0)] * 3); y = float(pf[:, 1].min()); F = face((0, y - ctx['fur'] * .3 - .034 * s, z), (0, -1, .05), .0, s)
    def bodyf(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; m = np.abs(x); d = rbox(p, (.092, .030, .050), .014); d = smin(d, np.maximum(rbox(p - V(0, 0, .050), (.034, .024, .020), .008), -9), .004); d = d + .0016 * line(np.abs(z + .008) - .030, .0022)
        gr = (np.abs(z + .008) < .027) * (y < -.02) * (m > .046); d = d + .0009 * np.sin(x * 700) * np.sin(z * 700) * gr; d = smax(d, -rbox(p - V(0, -.030, .054), (.020, .008, .011), .003), .002); d = smax(d, -rbox(p - V(-.066, -.032, .036), (.015, .006, .0085), .003), .002); return d
    def bcol(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; c = Coat(p, '#D5DCE4', METAL); c.lay(ss(.032, .030, np.abs(z + .008)), '#C2482B', LEATHER); c.lay((np.maximum(np.abs(x) - .019, np.abs(z - .054) - .010) < 0) & (y < -.018), '#CFEFFF', PLASTIC); return c.lay((np.maximum(np.abs(x + .066) - .014, np.abs(z - .036) - .0075) < 0) & (y < -.022), '#1C2233', PLASTIC).c
    def lens(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2] + .008; r = np.hypot(x, z); an = np.arctan2(x, z); d = ext(r - .0440, y + .036, .010, .003); d = np.minimum(d, ext(r - .0385 + .0014 * np.cos(an * 30) * ss(-.050, -.054, y), y + .052, .017, .004)); d = smax(d, -(np.maximum(r - .0290, y + .058)), .003); return smin(d, np.hypot(r - .0335, y + .069) - .0045, .002)
    def lc(p): r = np.hypot(p[:, 0], p[:, 2] + .008); y = p[:, 1]; return Coat(p, '#232838', PLASTIC).lay(y > -.0475, '#D5DCE4', METAL).lay(line(r - .0335, .0045) * (y < -.066), '#D5DCE4', METAL).lay((y > -.0555) & (y < -.050) & (r > .034), GOLD, METAL).c
    def glass(p): return ell(p - V(0, -.052, -.008), (0, 0, 0), (.0300, .0135, .0300))
    def gc(p): x, z = p[:, 0], p[:, 2] + .008; r = np.hypot(x, z); c = Coat(p, '#141A3A', PLASTIC).lay(ss(.029, .020, r), '#2B3FA8').lay(ss(.018, .010, r), '#7B35C9').lay(ss(.0085, .005, r), '#0C0F22'); return c.lay(ss(.0075, .005, np.hypot(x + .011, z - .012)), '#FFFFFF').lay(ss(.0045, .0028, np.hypot(x - .010, z + .011)), '#A9E4FF').c
    def knobs(p):
        def cyl(cx, r, z0, z1, n=0): q = p - V(cx, 0, 0); rr = np.hypot(q[..., 0], q[..., 1]); return ext(rr - r + (.0010 * np.cos(np.arctan2(q[..., 0], q[..., 1]) * 18) if n else 0), q[..., 2] - (z0 + z1) / 2, (z1 - z0) / 2, .003)
        d = np.minimum(cyl(.062, .0150, .045, .060, 1), cyl(-.060, .0120, .045, .058, 1)); m = p.copy(); m[..., 0] = np.abs(m[..., 0]); return np.minimum(np.minimum(d, cyl(.062, .0085, .055, .068)), torus(m - V(.094, 0, .030), .0095, .0042, 1))
    def kc(p): return Coat(p, '#D5DCE4', METAL).lay((np.hypot(p[:, 0] - .062, p[:, 1]) < .0095) & (p[:, 2] > .0605), '#FF3B30', PLASTIC).c
    o, M, s_ = F; lug = lambda q: o + M @ (np.array(q) * s_); zt = {'A': .478, 'B': .480, 'C': .560}[k]
    # ремень: от ушек вверх по груди и вокруг шеи
    SP, SN = strapline(L, ctx, lug((.094, 0, .040)), lug((-.094, 0, .040)), zt - .03, {'A': 1.05, 'B': .95, 'C': .85}[k], ctx['fur'] * .3 + .006)
    def strap(p): return ribbon(p, SP, SN, .0125, .0050)[0]
    def stc(p): w = ribbon(p, SP, SN, .0125, .0050)[1]; return Coat(p, '#7A4222', LEATHER).lay(line(np.abs(w) - .0088, .0012), '#F0C48A').c
    X = np.abs(SP).max(0) + .025
    return [part(bodyf, bcol, ((-.100, -.040, -.060), (.100, .038, .078)), .0044, F), part(lens, lc, ((-.050, -.080, -.058), (.050, -.018, .042)), .0040, F), part(glass, gc, ((-.034, -.070, -.042), (.034, -.034, .026)), .0034, F), part(knobs, kc, ((-.112, -.022, .012), (.112, .022, .074)), .0036, F),
            part(strap, stc, ((-X[0], SP[:, 1].min() - .025, SP[:, 2].min() - .025), (X[0], SP[:, 1].max() + .025, SP[:, 2].max() + .025)), .0064)]

# ============ цветочная гирлянда
def b_lei(L, ctx):
    k = F0(L); zf = {'A': .325, 'B': .345, 'C': .365}[L['name']]; P, N, a = loop(L, ctx, zf, ctx['fur'] * .3 + .012, 240, 1.25); per = length(np.diff(np.r_[P, P[:1]], axis=0)).sum(); n = int(round(per / (.0600 * k))); n += n % 2; P, _ = resample(P, n); N = normal(ctx['trunk'], P, .03); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= length(T)[:, None]; N -= T * (N * T).sum(-1)[:, None]; N /= length(N)[:, None]
    M = [orient(T[i], N[i]) for i in range(n)]; COL = [('#FF5C9E', '#C2185B'), ('#FFC233', '#F07F13'), ('#FF7B45', '#D43D1A'), ('#FFFFFF', '#FF9CC4'), ('#A45CF0', '#6A28B8')]; i0 = int(np.argmin(np.abs(P[:, 0]) + 9 * (P[:, 1] > 0)))
    def loc(q, i): t = (q - V(*P[i])) @ M[i] / k; e = min((i - i0) % n, (i0 - i) % n); an = np.arctan2(t[..., 0], t[..., 2]) + e * .9; return t[..., 1], np.hypot(t[..., 0], t[..., 2]), an, e
    def flw(q, i):
        y, r, an, e = loc(q, i); c = np.abs(np.cos(an * 2.5)); R = .021 + .0215 * c ** .62; y = y - .004 - 5.5 * np.maximum(r - .008, 0) ** 2 * 1.4 + .003 * (1 - c) * ss(.01, .03, r); d = np.maximum((r - R) * .8, np.abs(y) - .0052 + .0014 * np.exp(-((1 - c) / .06) ** 2)); d = d + .0012 * line(1 - c, .02, .03) * ss(.01, .02, r)
        return smin(d, np.sqrt((r / .0088) ** 2 + ((y - .006) / .0095) ** 2) * .0088 - .0088, .002) * k * .8
    f = lambda p: near(p, [(P[i], .046 * k, lambda q, i=i: flw(q, i)) for i in range(n)], .03)
    def col(p):
        D = ((p[:, None] - P[None].astype(np.float32)) ** 2).sum(-1); c = np.zeros((len(p), 4), np.float32)
        best = np.full(len(p), 9.)
        for i in range(n):
            m = np.where(D[:, i] < (.055 * k) ** 2)[0]
            if not len(m): continue
            d = np.abs(flw(p[m], i)); w = d < best[m]; m = m[w]; best[m] = d[w]; y, r, an, e = loc(p[m], i); A, B = COL[(e + 0) % 5]; c[m] = Coat(p[m], A).lay(ss(.024, .008, r) * .85, B).lay(line(1 - np.abs(np.cos(an * 2.5)), .015, .03) * ss(.01, .02, r) * ss(.04, .03, r) * .5, B).lay(ss(.0100, .0085, r), '#FFE45C' if A != '#FFC233' else '#FFF3B8').c
        return c
    def leaves(p):
        js = []
        for i in range(n):
            c = (P[i] + P[(i + 1) % n]) / 2; m = orient(T[i], N[i])
            def g(q, c=c, m=m):
                t = (q - V(*c)) @ m / k; z = np.abs(t[..., 2]) - .030; x = t[..., 0]; w = .0135 * np.sqrt(np.clip(1 - (z / .024) ** 2, 0, 1)); return np.maximum((np.abs(x) - w) * .8, np.maximum(np.abs(t[..., 1] + .003 + 6 * x * x - .15 * z) - .0052, np.abs(z) - .024)) * k * .8
            js.append((c, .056 * k, g))
        return near(p, js, .03)
    X = np.abs(P).max(0) + .055 * k; bx = ((-X[0], P[:, 1].min() - .05, P[:, 2].min() - .06), (X[0], P[:, 1].max() + .05, P[:, 2].max() + .06))
    return [part(f, col, bx, .0066), part(leaves, lambda p: Coat(p, '#2FA84F').lay(mottled(p, 90) * .4, '#17753A').c, bx, .0078)]

def ks(L, ctx, r): z, s = CHEST[L['name']]; p = vmarch(ctx['trunk'], [(0, -.8, z)], [(0, 1, 0)])[0]; return [[*map(float, p), r * s]]
def I(name, build, keep, icon, attach='body'): return dict(name=name, build=build, attach=attach, keep=keep, icon=icon)
ST = lambda cx, cy, r, f: '<path d="M' + 'L'.join('%.1f %.1f' % (cx + (r if i % 2 == 0 else r * .46) * np.sin(i * PI / 5), cy - (r if i % 2 == 0 else r * .46) * np.cos(i * PI / 5)) for i in range(10)) + 'z" fill="%s"/>' % f
ITEMS = {
    'medal': I('Золотая медаль', b_medal, lambda L, c: ks(L, c, .085) + neck_keep(L, .035, .01), '<path d="M18 4h22l18 40-16 8z" fill="#1FA7A0"/><path d="M82 4H60L42 44l16 8z" fill="#F0503C"/><circle cx="50" cy="66" r="28" fill="#F59A1B"/><circle cx="50" cy="66" r="21" fill="#FFC34D"/>' + ST(50, 66, 16, '#E07A10')),
    'bowtie': I('Галстук-бабочка', b_bowtie, lambda L, c: neck_keep(L, .055), '<path d="M46 50Q24 20 8 24q-6 26 0 52 16 4 38-26zM54 50q22-30 38-26 6 26 0 52-16 4-38-26z" fill="#2B50E8"/><g fill="#fff"><circle cx="18" cy="38" r="4"/><circle cx="18" cy="60" r="4"/><circle cx="31" cy="49" r="4"/><circle cx="82" cy="38" r="4"/><circle cx="82" cy="60" r="4"/><circle cx="69" cy="49" r="4"/></g><rect x="41" y="38" width="18" height="24" rx="7" fill="#1B35B4"/>'),
    'chain': I('Цепь со звездой', b_chain, lambda L, c: neck_keep(L, .035) + ks(L, c, .06), '<path d="M14 6q4 48 36 48T86 6" fill="none" stroke="#B4600A" stroke-width="7"/><path d="M14 6q4 48 36 48T86 6" fill="none" stroke="#FFA726" stroke-width="15" stroke-dasharray="10 5"/>' + ST(50, 72, 26, '#FFB52E') + ST(50, 73, 13, '#FF4D6D')),
    'cape': I('Плащ героя', b_cape, lambda L, c: neck_keep(L, .042), '<path d="M30 18h40l24 72q-11-6-22 0t-22 0-22 0-22 0z" fill="#6A2FE0"/><path d="M36 24h28l12 62H24z" fill="#FF7A2F"/><path d="M24 12q26 12 52 0l2 14q-28 12-56 0z" fill="#6A2FE0" stroke="#FFC23A" stroke-width="4"/><circle cx="50" cy="28" r="13" fill="#12B5A6"/>' + ST(50, 28, 13, '#FFC23A'), 'cloth'),
    'scarf': I('Шарф юного мага', b_scarf, lambda L, c: neck_keep(L, .052) + ks(L, c, .10), '<path d="M50 40h20l6 48H52z" fill="#7A2A6E"/><path d="M52 54h20l1 12H52zM53 76h22l1 8H53z" fill="#17918F"/><path d="M52 90h24" stroke="#FFE9C2" stroke-width="6" stroke-dasharray="4 3"/><rect x="10" y="16" width="80" height="28" rx="14" fill="#7A2A6E"/><path d="M26 16h14v28H26zM58 16h14v28H58z" fill="#17918F"/><path d="M24 16v28M42 16v28M56 16v28M74 16v28" stroke="#FFE9C2" stroke-width="3"/>', 'cloth'),
    'tie': I('Галстук агента', b_tie, lambda L, c: neck_keep(L, .042) + ks(L, c, .075), '<path d="M42 26h16l8 48-16 20-16-20z" fill="#1D2230"/><path d="M38 60l24-16 2 10-27 18zM35 78l29-20 1 8-24 18z" fill="#17B3A6"/><path d="M40 14h20l-4 18H44z" fill="#2B3247"/><path d="M42 12L16 8l-2 18 20 20zM58 12l26-4 2 18-20 20z" fill="#DDEBFF" stroke="#5B8DEF" stroke-width="3" stroke-linejoin="round"/>'),
    'bandana': I('Бандана', b_bandana, lambda L, c: neck_keep(L, .042) + ks(L, c, .11), '<path d="M6 26h88L50 94z" fill="#E3263C"/><path d="M18 34h64L50 82z" fill="none" stroke="#FFF7EC" stroke-width="3" stroke-dasharray="5 4"/><path d="M50 40q12 12 0 24-12-12 0-24z" fill="#FFF7EC"/><circle cx="34" cy="44" r="4" fill="#FFF7EC"/><circle cx="66" cy="44" r="4" fill="#FFF7EC"/><rect x="4" y="14" width="92" height="16" rx="8" fill="#B5152B"/>'),
    'amulet': I('Изумрудный амулет', b_amulet, lambda L, c: ks(L, c, .085) + neck_keep(L, .025), '<path d="M14 4q6 36 36 38Q80 40 86 4" fill="none" stroke="#6B3A1E" stroke-width="6"/><circle cx="50" cy="64" r="31" fill="#E8943A"/><circle cx="50" cy="64" r="21" fill="#0E8A4A"/><path d="M50 46l13 6 5 12-5 12-13 6-13-6-5-12 5-12z" fill="#19D467"/><path d="M50 52l8 4 3 8-11-3-11 3 3-8z" fill="#B6FFC6"/>'),
    'camera': I('Ретрокамера', b_camera, lambda L, c: ks(L, c, .115) + neck_keep(L, .025), '<path d="M14 40Q18 6 50 6t36 34" fill="none" stroke="#7A4222" stroke-width="6"/><rect x="8" y="36" width="84" height="54" rx="9" fill="#D5DCE4"/><rect x="36" y="28" width="28" height="14" rx="4" fill="#D5DCE4"/><rect x="8" y="50" width="84" height="28" fill="#C2482B"/><circle cx="50" cy="64" r="21" fill="#232838"/><circle cx="50" cy="64" r="13" fill="#2B3FA8"/><circle cx="50" cy="64" r="6" fill="#7B35C9"/><circle cx="45" cy="58" r="4" fill="#fff"/><circle cx="78" cy="34" r="5" fill="#FF3B30"/>'),
    'lei': I('Цветочная гирлянда', b_lei, lambda L, c: neck_keep(L, .045) + ks(L, c, .08), '<path d="M12 10q2 74 38 74t38-74" fill="none" stroke="#2FA84F" stroke-width="10"/>' + ''.join('<g fill="%s">%s</g><circle cx="%d" cy="%d" r="4.500" fill="#FFE45C"/>' % (c, ''.join('<circle cx="%.1f" cy="%.1f" r="7"/>' % (x + 8 * np.sin(j * 1.2566), y - 8 * np.cos(j * 1.2566)) for j in range(5)), x, y) for x, y, c in ((14, 20, '#FF7B45'), (20, 48, '#FFC233'), (34, 72, '#A45CF0'), (50, 82, '#FF5C9E'), (66, 72, '#A45CF0'), (80, 48, '#FFC233'), (86, 20, '#FF7B45')))),
}
