"""Головные уборы. Каждая вещь — список деталей в координатах героя; своя деталь — свой шаг сетки."""
import numpy as np
from wear_kit import *

# ============ корона
def b_crown(L, ctx):
    F = hat(L, .09, .02, dz={'A': .030, 'B': .024, 'C': .006}[L['name']]); R0, e = .148, .92; N = 8
    top = lambda a: .062 + .060 * np.abs(np.cos(a * N / 2)) ** 1.6 + .024 * np.exp(-(a / .32) ** 2)
    rad = lambda z: R0 + .20 * z + .9 * np.maximum(z - .03, 0) ** 2
    def wall(p):
        q = squash(p, e); a = ang(q); z = q[..., 2]; r = np.hypot(q[..., 0], q[..., 1]) - rad(z); T = top(a)
        d = smax(np.abs(r) - .0055, (z - T) * .62, .004); d = np.maximum(d, -z)
        d = smin(d, np.hypot(r, (z - T) * .62) - .0068, .003)                                   # бортик по зубцам
        for zz, rr in ((.004, .0105), (.046, .0072)): d = smin(d, np.hypot(r, z - zz) - rr + .0012 * np.cos(a * 60), .003)
        return d
    def wcol(p):
        q = squash(p, e); a = ang(q); r = np.hypot(q[:, 0], q[:, 1]) - rad(q[:, 2]); z = q[:, 2]; c = Coat(p, GOLD, METAL)
        c.lay(ss(.004, -.002, r) * ss(.050, .056, z) * ss(-.004, -.012, z - top(a)) * .5, '#C67A12'); c.lay(ss(.0075, .003, np.abs(r)) * ss(.008, .016, z) * ss(.046, .040, z) * .55, '#D08A1C'); return c.c
    def orbs(p):
        js = []
        for i in range(N):
            a = i * 2 * PI / N; T = top(a) + .008; r = rad(T); R = .0135 if i else .017; c = (r * np.sin(a), -r * np.cos(a) * e, T); js.append((c, .02, lambda q, c=c, R=R: length(q - V(*c)) - R))
        return near(p, js)
    def gems(p):
        js = []
        for i in range(N * 2):
            a = i * PI / N; k = (1.35, 1.35) if i == 0 else (1, 1) if i % 2 == 0 else (.62, .62); z = .025; r = rad(z) + .002; c = (r * np.sin(a), -r * np.cos(a) * e, z)
            js.append((c, .024, lambda q, a=a, k=k, r=r: gem(polar(squash(q, e), a, r) - V(0, 0, .025), .0168 * k[0], .0142 * k[1], .014)))
        return near(p, js)
    def gcol(p):
        i = np.round(ang(squash(p, e)) / (PI / N)).astype(int) % (N * 2); c = Coat(p, '#E11D48', PLASTIC); c.lay(i % 4 == 2, '#0EA5E9'); c.lay(i % 2 == 1, '#FFF3D6'); return c.c
    def velvet(p):
        q = squash(p, e); a = ang(q); r = np.hypot(q[..., 0], q[..., 1]); return np.maximum(ell(q, (0, 0, .030), (R0 - .008, R0 - .008, .098), 2.3) + .010 * np.abs(np.cos(a * 4)) ** 6 * ss(0, .06, r) - .003, .004 - q[..., 2])
    def vcol(p): a = ang(squash(p, e)); return Coat(p, '#A01F72').lay(np.abs(np.cos(a * 4)) ** 6 * .7, '#4F0E45').lay(ss(.07, .12, p[:, 2]) * .35, '#C23B96').c
    B = R0 + .05
    return [part(wall, wcol, ((-B, -B, -.012), (B, B, .172)), .0052, F), part(orbs, solid_col('#FFB94A', METAL), ((-B, -B, .06), (B, B, .192)), .0046, F), part(gems, gcol, ((-B, -B, 0), (B, B, .055)), .0036, F), part(velvet, vcol, ((-B, -B, -.012), (B, B, .15)), .0095, F)]

# ============ шапочка выпускника
def b_cap(L, ctx):
    Fb = hat(L, -.09, .30, dz=.132); s = Fb[2]; S = skull_look(L); o, R, _ = Fb; z0 = HAT[L['name']][2]
    def board(p):
        c = np.sqrt(.5); u, w = (p[..., 0] - p[..., 1]) * c, (p[..., 0] + p[..., 1]) * c; q = np.stack([u, w, p[..., 2] + .10 * (u ** 2 + w ** 2)], -1); d = rbox(q, (.168, .168, .0085), .005)
        ed = np.maximum(np.abs(u), np.abs(w)); d = smin(d, np.hypot(np.maximum(ed - .164, 0) + np.minimum(ed - .164, 0), q[..., 2]) - .0098, .002); return d - .0010 * line(ed, .0025) * 0 + .0016 * line(ed - .140, .0018, .002)
    def bcol(p):
        c = np.sqrt(.5); u, w = (p[:, 0] - p[:, 1]) * c, (p[:, 0] + p[:, 1]) * c; ed = np.maximum(np.abs(u), np.abs(w)); return Coat(p, '#1D2B73').lay(ss(.1545, .1575, ed), '#F7BE3C', LEATHER).lay(line(ed - .140, .0016), '#5B70D6').c
    def base(p):
        q = squash(p, .92); r = np.hypot(q[..., 0], q[..., 1]); z = q[..., 2]; rr = .150 + .10 * -(z + .03) * .5; d = smax(r - rr, np.maximum(z - .004, -.150 - z), .008); return smin(d, np.hypot(r - rr - .001, z + .134) - .0095, .004)
    def cocol(p): return Coat(p, '#1E2A68').lay(ss(-.118, -.124, p[:, 2]), '#F7BE3C', LEATHER).c
    e0 = np.array([.165, -.060, .010]); P = curve([(0, 0, .014), (.06, -.030, .0165), (.13, -.052, .013), (.172, -.066, .007), (.186, -.071, -.012), (.187, -.072, -.050)], 26)
    def cord(p):
        d = tube(p, P, .0056, relief=lambda s_, q: .0012 * np.sin(s_ * 480)); d = smin(d, ell(p, (0, 0, .010), (.019, .019, .012)), .003); t = p - V(.187, -.072, -.05); z = t[..., 2]; r = np.hypot(t[..., 0], t[..., 1])
        d = smin(d, np.maximum(length(t - V(0, 0, -.004)) - .0165, -1), .002); w = np.interp(z, [-.105, -.05, -.026, -.018], [.0225, .0175, .012, .009]).astype(np.float32)
        ta = smax(r - w + .0018 * np.cos(np.arctan2(t[..., 0], t[..., 1]) * 10), np.maximum(z + .016, -.100 - z), .004) * .85; return np.minimum(d, ta)
    def ccol(p): z = p[:, 2] + .05; a = np.arctan2(p[:, 0] - .187, p[:, 1] + .072); m = (p[:, 0] > .15) & (z < -.02); return Coat(p, '#FFC83D', LEATHER).lay(m * (.5 + .5 * np.cos(a * 10)) * .55, '#D98A12').lay(m * line(z + .029, .0035), '#F05A28').c
    return [part(board, bcol, ((-.262, -.262, -.038), (.262, .262, .018)), .0060, Fb), part(base, cocol, ((-.18, -.17, -.160), (.18, .17, .012)), .0080, Fb), part(cord, ccol, ((-.025, -.105, -.16), (.215, .025, .030)), .0036, Fb)]

# ============ атласный бант
def bow_at(L, ctx):
    S = lambda p: body(p, skull_look(L))
    if L['name'] == 'C': p = vmarch(S, [(.115, -.12, 1.3)], [(0, 0, -1)])[0]; return p + V(0, -.02, .070), V(.05, -1, .10)   # шар: бант стоит на макушке
    p = vmarch(S, [(*{'A': (.115, -.8, .905), 'B': (.095, -.8, .890)}[L['name']],)], [(0, 1, 0)])[0]; n = normal(S, p[None], .02)[0]; return p + n * (ctx['fur'] * .5 + .022), n + V(.05, -.9, 0)
def b_bow(L, ctx):
    F = face(*bow_at(L, ctx), .30)
    def lobes(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); x, y, z = m[..., 0], m[..., 1], m[..., 2]; z = z - .10 * x * 1.0 + 1.1 * x * x; y = y + .22 * x; x_ = np.maximum(x, 0)
        h = np.interp(x_, [0, .02, .05, .09, .125, .15, .17], [.018, .027, .049, .071, .079, .073, .06]).astype(np.float32); t = np.interp(x_, [0, .03, .07, .11, .15, .17], [.016, .024, .038, .043, .034, .025]).astype(np.float32)
        k = np.sqrt((z / h) ** 2 + (y / t) ** 2 + 1e-9); d = (k - 1) * np.minimum(h, t) * .85; d = smax(d, x + 1.6 * z * z - .158, .016)
        a = np.arctan2(z, x + .012); d = d + (.0075 * np.exp(-((a - .16) / .055) ** 2) + .0065 * np.exp(-((a + .20) / .05) ** 2) + .004 * np.exp(-((a - .40) / .05) ** 2) + .004 * np.exp(-((a + .42) / .05) ** 2)) * ss(.018, .05, x) * ss(.150, .09, x)   # складки от узла
        d = smax(d, -ell(np.stack([x, y, z], -1), (.166, .002, 0), (.050, .020, .052)), .007)                                                 # петля пустая внутри
        return d
    def tails(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); x, y, z = m[..., 0], m[..., 1] - .008, m[..., 2]; a = .50; u = (x - .004) * np.sin(a) - z * np.cos(a); w = (x - .004) * np.cos(a) + z * np.sin(a) + .10 * u * np.sin(u * 22)
        y = y + .026 + .16 * u - .010 * np.sin(u * 38) + .004 * np.cos(w * 90); d = np.maximum(np.maximum(np.abs(w) - (.013 + .21 * u), np.abs(y) - .0052), np.maximum(-u, u - .140 + .75 * np.abs(np.abs(w) * 0 + np.maximum(.034 - np.abs(w), 0)) * 1.0)); return d * .72 - .001
    def knot(p):
        q = p - V(0, -.012, 0); return rbox(q, (.026, .030, .031), .020) + .0028 * np.cos(q[..., 0] * 300) * ss(.034, .01, np.abs(q[..., 2]))
    f = lambda p: smin(lobes(p), knot(p), .003)
    def lc(p):
        m = np.abs(p[:, 0]); z = p[:, 2] - .10 * m + 1.1 * m * m; a = np.arctan2(z, m + .012); c = Coat(p, '#E8213E', LEATHER); fo = sum(np.exp(-((a - b) / w) ** 2) for b, w in ((.16, .07), (-.20, .065), (.40, .05), (-.42, .05))) * ss(.02, .05, m) * ss(.15, .09, m)
        kn = ss(.031, .027, m) * (np.abs(p[:, 2]) < .034); c.lay(fo * .55 * (1 - kn), '#A00E2A'); ins = ss(.0, -.004, ell(np.stack([m, p[:, 1] + .22 * m, z], -1), (.166, .002, 0), (.052, .0215, .054))); c.lay(ins * .85, '#8E0A25'); c.lay(kn * .5, '#C9142F'); return c.c
    def tc(p):
        m = np.abs(p[:, 0]); a = .50; u = (m - .004) * np.sin(a) - p[:, 2] * np.cos(a); w = (m - .004) * np.cos(a) + p[:, 2] * np.sin(a) + .10 * u * np.sin(u * 22); return Coat(p, '#D21A37', LEATHER).lay(ss(.05, .01, u) * .5, '#8E0A25').c
    return [part(f, lc, ((-.185, -.085, -.095), (.185, .060, .095)), .0050, F), part(tails, tc, ((-.150, -.080, -.165), (.150, .020, .014)), .0046, F)]

# ============ шляпа волшебника
def b_wizard(L, ctx):
    F = hat(L, -.05, .04, dz=.012); e = .94; up = over(L, F); C = curve([(0, 0, -.01), (-.004, 0, .06), (-.018, .0, .13), (-.034, 0, .195), (-.008, 0, .246), (.045, 0, .262), (.098, -.004, .240), (.128, -.006, .196)], 60); s = np.r_[0, np.cumsum(length(np.diff(C, axis=0)))]
    rr = np.interp(s, [0, .07, .14, .20, .26, .32, s[-1]], [.158, .124, .093, .070, .050, .032, .012])
    def cone(p, k=0):
        q = squash(p, e); d, al = tube(q, C, rr, 1); w = .0036 * (np.sin(al * 92) * ss(.09, .15, al) + .8 * np.sin(q[..., 2] * 55 + 1 + q[..., 0] * 22) * ss(.27, .20, al)) * ss(.05, .1, al); d = np.maximum((d + w) * .85, -.012 - q[..., 2]); return (d, al) if k else d
    def ccol(p):
        d, al = cone(p, 1); w = np.sin(al * 92) * ss(.09, .15, al); return Coat(p, '#3B2AA8').lay(ss(.14, .40, al), '#8A3BD6').lay(ss(.3, 1, w) * .45, '#1E1466').c
    def brim(p):
        q = squash(p, e); r = np.hypot(q[..., 0], q[..., 1]); a = ang(q); z = q[..., 2] - smax(-.034 * ss(.15, .30, r) - .020 * np.cos(a * 2) * ss(.16, .29, r) + .009 * np.sin(a * 5 + .6) * ss(.2, .29, r), up(p[..., 0], p[..., 1]), .03); Rb = .285
        d = smax(np.abs(z) - .0078, r - Rb, .005); d = np.maximum(d, .125 - r); return smin(d, np.hypot(r - Rb, z) - .0092, .003) * .9
    def bcol(p):
        q = squash(p, e); r = np.hypot(q[:, 0], q[:, 1]); return Coat(p, '#33239A').lay(ss(.274, .278, r), '#F7BE3C', LEATHER).lay(line(r - .255, .0024), '#6E5BE0').lay(line(r - .185, .02, .02) * .3, '#1E1466').c
    def belt(p):
        q = squash(p, e); r = np.hypot(q[..., 0], q[..., 1]); z = q[..., 2]; R0 = .154 - .46 * np.maximum(z, 0); d = ext(np.abs(z - .038) - .019, r - R0 - .009, .0085, .003)
        b = polar(q, 0, .160); y = b[..., 1] + .013; x_, z_ = b[..., 0], b[..., 2] - .038; o_ = np.maximum(np.abs(x_) - .036, np.abs(z_) - .029); fr = ext(np.abs(o_ + .0055) - .0065, y - .30 * z_ * .8, .0065, .003); pin = ext(np.maximum(np.abs(z_) - .0045, np.abs(x_ + .013) - .024), y - .001, .0055, .002)
        return np.minimum(d, np.minimum(fr, pin))
    def becol(p):
        q = squash(p, e); y = polar(q, 0, .160); z = q[:, 2] - .038; o_ = np.maximum(np.abs(y[:, 0]) - .036, np.abs(z) - .029); m = ((o_ > -.0125) & (o_ < .003) | (np.abs(z) < .0060) & (y[:, 0] < .0135) & (y[:, 0] > -.040) & (y[:, 1] < -.0125)) & (y[:, 1] < -.004) & (y[:, 1] > -.05); return Coat(p, '#7A3F1D', LEATHER).lay(line(np.abs(z) - .0125, .0020, .003), '#E8B878').lay(m, GOLD, METAL).c
    marks = [(-.050, .104, .031, 'm'), (.036, .128, .025, 's'), (.074, .078, .014, 's'), (-.070, .162, .016, 's'), (.004, .186, .018, 's'), (-.010, .234, .012, 's'), (.050, .256, .012, 's'), (-.104, .066, .012, 's')]
    fld = lambda p: cone(p)
    P0 = vmarch(fld, [(x, -.4, z) for x, z, *_ in marks], [(0, 1, 0)] * len(marks)); P1 = vmarch(fld, [(x, .4, z) for x, z in ((.0, .09), (.06, .13), (-.07, .10))], [(0, -1, 0)] * 3)
    def stars(p):
        js = []
        for (x, z, R, k), c in zip(marks, P0):
            n = normal(fld, c[None], .02)[0]; o, M, _ = face(c, n, .25 if k == 's' else .5)
            js.append((c, R + .006, lambda q, o=o, M=M, R=R, k=k: (lambda u: ext((star5(u[..., 0], u[..., 2], R) if k == 's' else moon(u[..., 0], u[..., 2], R)), u[..., 1], .010, .003) - .001)((q - o) @ M)))
        for c in P1: n = normal(fld, c[None], .02)[0]; o, M, _ = face(c, n, .2); js.append((c, .03, lambda q, o=o, M=M: ext(star5(((q - o) @ M)[..., 0], ((q - o) @ M)[..., 2], .022), ((q - o) @ M)[..., 1], .010, .003)))
        return near(p, js, .03)
    tip = C[-1] * V(1, e, 1); sh = tip + V(.004, -.006, -.040)
    def charm(p): t = p - sh; return np.minimum(ext(star5(t[..., 0], t[..., 2], .029, .52), t[..., 1], .011, .006) - .002, tube(p, [tip, sh + V(0, 0, .025)], .0042))
    return [part(cone, ccol, ((-.18, -.17, -.022), (.18, .17, .305)), .0084, F), part(brim, bcol, ((-.305, -.29, -.080), (.305, .29, .050)), .0086, F), part(belt, becol, ((-.185, -.195, -.004), (.185, .175, .080)), .0056, F),
            part(stars, solid_col('#FFCB3A', LEATHER), ((-.15, -.17, .04), (.12, .17, .285)), .0040, F), part(charm, lambda p: Coat(p, '#FFE27A', GLOW).lay(p[:, 2] > sh[2] + .031, GOLD, METAL).c, (sh - V(.036, .02, .036), sh + V(.036, .022, .052)), .0036, F)]

# ============ треуголка
def b_pirate(L, ctx):
    F = hat(L, .07, .05, dz=.002); deg = np.array([0, 25, 50, 72, 88, 100, 118, 140, 160, 180]); fine = np.linspace(0, 180, 181)
    def smooth(v): y = np.interp(fine, deg, v); k = np.ones(19) / 19; yy = np.r_[y[18:0:-1], y, y[-2:-20:-1]]; return np.convolve(np.convolve(yy, k, 'same'), k, 'same')[18:-18]
    Rt = smooth([.196, .202, .226, .268, .310, .292, .238, .206, .222, .250]); Ht = smooth([.186, .165, .118, .088, .084, .080, .098, .108, .098, .088]); Bt = smooth([-.012, -.008, .006, .028, .044, .036, .012, -.002, .004, .010])
    look_ = lambda a, T: np.interp(np.abs(a) * 180 / PI, fine, T).astype(np.float32)
    def bits(p): a = ang(p); r = np.hypot(p[..., 0], p[..., 1]); z = p[..., 2]; H, B, R = look_(a, Ht), look_(a, Bt), look_(a, Rt); t = np.clip((z - B) / (H - B), 0, 1.1); return a, r - R * (.80 + .20 * ss(-.15, .75, t)), z, H, B
    def bowl(p):
        a, r, z, H, B = bits(p); out = smax(r, np.maximum((z - H) * .8, B - z), .012); d = np.maximum(out, -np.maximum(r + .017, B + .017 - z)) * .78; return d
    def bcol(p): a, r, z, H, B = bits(p); return Coat(p, '#2B2433').lay((r < -.008) * .6, '#6B1730').c
    def trim(p): a, r, z, H, B = bits(p); return (np.hypot(r + .006, (z - H) * .85) - .0105 + .0020 * np.sin(a * 78 + z * 260)) * .8
    def dome(p): return smax(ell(p, (0, .01, 0), (.160, .150, .150), 2.4), -.01 - p[..., 2], .01)
    def emblem(p, k=0):
        a, r, z, H, B = bits(p); x, zz = p[..., 0] / 1.15, (z - .092) / 1.15; A = paw(x, zz - .008, .044); b = np.minimum(bone(x, zz + .004, .50, .068, .0110), bone(x, zz + .004, -.50, .068, .0110)); b = np.maximum(b, .0055 - A); d = np.where(p[..., 1] < 0, np.maximum(ext(np.minimum(A, b), r, .0105, .004), -.2), 1.); return d * .85
    def quill(p):
        o = V(-.155, -.045, .070); t = p - o; Cq = curve([(0, 0, -.02), (-.030, .012, .06), (-.075, .03, .125), (-.142, .05, .165), (-.205, .06, .160)], 24); d, al = tube(t, Cq, .0045, 1); s_ = al / .32
        i = np.minimum((np.clip(s_, 0, 1) * 23).astype(int), 22); T = Cq[i + 1] - Cq[i]; T = T / length(T)[..., None]; q = t - Cq[i]; Bn = np.stack([-T[..., 2], 0 * T[..., 0], T[..., 0]], -1); w = (q * Bn).sum(-1); n_ = q[..., 1]; u = (q * T).sum(-1)
        W = .046 * np.clip(s_ * 5, 0, 1) ** .7 * np.clip((1.02 - s_) * 3.2, 0, 1) ** .6; barb = .0035 * np.abs(np.sin((al - np.abs(w) * .7) * 170)); v = np.maximum(np.hypot(np.maximum(np.abs(w) - W + barb, 0), np.maximum(np.abs(q[..., 1] + .25 * np.abs(w)) - .004, 0)) - .0035, np.maximum(u - .02, np.where(i == 0, -u - .004, -1))) * .75
        return np.minimum(d, v), al, w
    def qcol(p): d, al, w = quill(p); return Coat(p, '#E32636').lay(ss(.12, .34, al), '#FF8A3D').lay(ss(.7, 1, np.abs(np.sin((al - np.abs(w) * .7) * 85))) * .35, '#9E1027').lay(line(w, .0045), '#FFE9C7').c
    return [part(bowl, bcol, ((-.325, -.225, -.03), (.325, .28, .205)), .0100, F), part(trim, solid_col(GOLD, METAL), ((-.335, -.225, .05), (.335, .275, .212)), .0060, F), part(dome, solid_col('#2B2433'), ((-.17, -.15, -.02), (.17, .17, .16)), .0140, F),
            part(emblem, solid_col('#FFF4DC', LEATHER), ((-.105, -.235, .015), (.105, -.11, .175)), .0036, F), part(lambda p: quill(p)[0], qcol, ((-.450, -.100, .012), (-.080, .072, .325)), .0050, F)]

# ============ шапка сыщика
def b_detective(L, ctx):
    k = L['name']; zc = DOME[k][0][2]; HH = {'A': .168, 'B': .160, 'C': .150}[k]; dm = dome_field(L, HH, 2.15); top = zc + HH; ax, ay = DOME[k][1]; cut = lambda p: zc - p[..., 2]; up = over(L, frame((0, 0, zc)))
    def dome(p):
        a = ang(p); r = np.hypot(p[..., 0], p[..., 1]); d = smax(dm(p), cut(p), .008); g = np.abs(((a / (2 * PI) * 6 + .5) % 1) - .5) * 2 * PI / 6 * r; return d + .0034 * np.exp(-(g / .0045) ** 2) * ss(.01, .05, r)
    def tweed(p, seams=True, hi=0):
        a = ang(p); r = np.hypot(p[:, 0], p[:, 1]); u = np.where(np.abs(p[:, 1]) > np.abs(p[:, 0]) * .9, p[:, 0], p[:, 1]) ; w = p[:, 2] + .55 * r; c = Coat(p, '#C89A5E'); st = .046
        A, B = np.abs((u / st + .5) % 1 - .5) * st, np.abs((w / st) % 1 - .5) * st; c.lay(ss(.0125, .0095, A) * .45, '#6E4524').lay(ss(.0125, .0095, B) * .45, '#6E4524'); c.lay(ss(.0125, .0095, A) * ss(.0125, .0095, B) * .55, '#4A2C15')
        A2, B2 = np.abs((u / st) % 1 - .5) * st, np.abs((w / st + .5) % 1 - .5) * st; c.lay(np.maximum(line(A2, .0010, .0018), line(B2, .0010, .0018)) * .8, '#1F8A8A'); c.shade(1 + .10 * np.sin(p[:, 0] * 700) * np.sin(p[:, 2] * 700 + p[:, 1] * 500))
        if seams: g = np.abs(((a / (2 * PI) * 6 + .5) % 1) - .5) * 2 * PI / 6 * r; c.lay(ss(.005, .002, g) * .6 * ss(.01, .04, r), '#4A2C15')
        return c.c
    def peak(p):
        m = p.copy(); y = np.abs(m[..., 1]); r_ = ay * .93; D = .125; x = p[..., 0]; z = p[..., 2] - zc - smax(.010 - .34 * np.maximum(y - r_ + .03, 0) - 1.3 * x * x * np.clip((y - .1) * 6, 0, 1), up(x, p[..., 1]), .02); lim = y - (r_ + D * np.sqrt(np.clip(1 - (x / (ax * .88)) ** 2, 0, 1)) * 1.0) ; d = smax(np.maximum(lim * .7, np.abs(x) - ax * .88), np.abs(z) - .0085, .008); d = np.maximum(d, ay * .62 - y); return d * .85
    def pcol(p):
        c = tweed(p, False); y = np.abs(p[:, 1]); r_ = ay * .93; E = y - (r_ + .125 * np.sqrt(np.clip(1 - (p[:, 0] / (ax * .88)) ** 2, 0, 1))); C2 = Coat(p, '#000000'); C2.c = c; return C2.lay(ss(-.012, -.009, E), '#7A4A24', LEATHER).c
    def flaps(p):
        m = np.abs(p[..., 0]); d = dm(p) - .0125; t = np.clip((p[..., 2] - zc) / (top + .02 - zc), 0, 1); w = ay * mix(.60, .17, t ** 1.5); s_ = np.maximum(np.abs(p[..., 1] - .005) - w, zc + .004 - p[..., 2]); s_ = np.maximum(s_, .010 - m); return smax(np.abs(d) - .0085, s_ * .8, .008)
    def fcol(p):
        t = np.clip((p[:, 2] - zc) / (top + .02 - zc), 0, 1); w = ay * mix(.60, .17, t ** 1.5); C2 = Coat(p, '#8A5528'); C2.c = tweed(p + V(.02, .015, .01), False); C2.shade(np.full(len(p), .80)); E = np.maximum(np.abs(p[:, 1] - .005) - w, zc + .004 - p[:, 2]); return C2.lay(ss(-.013, -.010, E), '#7A4A24', LEATHER).c
    zt = float(vmarch(dm, [(0, 0, 1.4)], [(0, 0, -1)])[0][2])
    Fk = frame((0, -.020, zt + .024), 0, .10, 0, 1.12)
    def rib(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); x, z = m[..., 0] - .042, m[..., 2] - .010 - .12 * (m[..., 0]); lp = np.abs(np.hypot(x / 1.45, z / .82) - .0225) * .95; d = np.hypot(lp, np.maximum(np.abs(m[..., 1]) - .010, 0)) - .0048
        tl = tube(m, curve([(.004, -.004, -.002), (.035, -.012, -.006), (.066, -.016, -.022), (.080, -.018, -.045)], 12), .0068); return smin(np.minimum(d, tl), ell(p, (0, -.002, .002), (.016, .017, .015)), .003)
    return [part(dome, tweed, ((-.24, -.22, zc - .012), (.24, .24, top + .02)), .0084), part(peak, pcol, ((-.23, -.36, zc - .100), (.23, .36, zc + .06)), .0078), part(flaps, fcol, ((-.26, -.16, zc - .014), (.26, .17, top + .04)), .0080), part(rib, solid_col('#1F8A8A', LEATHER), ((-.095, -.036, -.058), (.095, .022, .046)), .0038, Fk)]

# ============ снэпбэк козырьком вбок
def b_snapback(L, ctx):
    k = L['name']; zc = DOME[k][0][2]; HH = {'A': .156, 'B': .150, 'C': .140}[k]; dm = dome_field(L, HH, 2.35); ax, ay = DOME[k][1]; yaw = .62; cut = lambda p: zc - p[..., 2]
    a_ = lambda p: np.arctan2(p[..., 0], -p[..., 1]) - yaw
    def g6(p): r = np.hypot(p[..., 0], p[..., 1]); return np.abs(((a_(p) / (2 * PI) * 6 + .5) % 1) - .5) * 2 * PI / 6 * r, r
    def dome(p):
        g, r = g6(p); E = ears(p, L); d = smax(dm(p), cut(p), .006) + .0030 * np.exp(-(g / .004) ** 2) * ss(.01, .05, r) - .0016 * line(g - .012, .0030, .003) * ss(.03, .05, r)
        rim = np.hypot(dm(p), E - .010) - .0075; d = smin(d, rim, .003); return np.minimum(d, ell(p, (0, 0, zt), (.019, .019, .011)))
    zt = float(vmarch(dm, [(0, 0, 1.4)], [(0, 0, -1)])[0][2])
    def dcol(p):
        g, r = g6(p); a = (a_(p) + PI) % (2 * PI) - PI; E = ears(p, L); c = Coat(p, '#12B5A6').lay(ss(PI / 3 + .012, PI / 3 - .012, np.abs(a)), '#FFF6E5'); c.lay(ss(.0045, .002, g) * .55 * ss(.01, .04, r), '#0A5F66')
        c.lay(ss(.0185, .0165, np.hypot(dm(p), E - .010) + .006) * (E > -.004), '#0B6E75'); c.lay(ss(zc + .016, zc + .013, p[:, 2]), '#0B6E75'); return c.lay(length(p - V(0, 0, zt)) < .022, '#FF5A3C').c
    rv = 1 / np.sqrt((np.sin(yaw) / ax) ** 2 + (np.cos(yaw) / ay) ** 2); Fv = frame((np.sin(yaw) * rv * .72, -np.cos(yaw) * rv * .72, zc + .006), .0, -.02, yaw, 1.0); W = .152; D = .225
    def vz(p): return p[..., 2] - (.022 - 1.9 * p[..., 0] ** 2 * np.clip(1.1 + p[..., 1] * 1.2, .5, 1)) - .10 * p[..., 1] * -1 * 0
    def lim(p): q = np.stack([p[..., 0] / W, np.minimum(p[..., 1], 0) / D], -1); return (np.power(np.power(np.abs(q), 2.7).sum(-1) + 1e-9, 1 / 2.7) - 1) * W
    def visor(p): d = smax(lim(p), np.abs(vz(p)) - .0085, .005); r = sum(line(lim(p) + k_, .0022, .003) for k_ in (.016, .034, .052)); return (np.maximum(d, p[..., 1] - .03) + .0012 * r) * .85
    def vcol(p): e = lim(p); c = Coat(p, '#FF5A3C').lay(ss(-.0050, -.0068, vz(p)), '#FFC93C'); c.lay(sum(line(e + k_, .0022, .003) for k_ in (.016, .034, .052)) * (vz(p) > 0) * .55, '#FFB08F'); return c.c
    # нашивка-молния на белой панели
    pc = vmarch(dm, [(np.sin(yaw) * .6, -np.cos(yaw) * .6, zc + (zt - zc) * .52)], [(-np.sin(yaw), np.cos(yaw), 0)])[0]; Fp = face(pc, normal(dm, pc[None], .02)[0], 0, {'A': 1.0, 'B': 1.0, 'C': .92}[k])
    def bolt(x, z): P = np.array([(.006, .034), (-.020, -.004), (-.003, -.004), (-.009, -.034), (.021, .007), (.003, .007), (.014, .034)]); return poly(x, z, P)
    def patch(p): o, M, s_ = Fp; w = (p @ M.T) * s_ + o; y = dm(w) / s_; return np.minimum(ext(np.hypot(p[..., 0], p[..., 2]) - .044, y, .0055, .003), ext(bolt(p[..., 0], p[..., 2]), y, .0105, .003))
    def patcol(p): r = np.hypot(p[:, 0], p[:, 2]); return Coat(p, '#6D3BE0').lay(ss(.0375, .040, r), '#FFC93C').lay(on(bolt(p[:, 0], p[:, 2]) - .001), '#FFD93C').c
    Fs = frame((np.sin(yaw) * .001, 0, zc)); 
    def strap(p):   # застёжка сзади
        a = (a_(p) + 2 * PI) % (2 * PI) - PI; d = dm(p) - .004; r = np.hypot(p[..., 0], p[..., 1]); z = p[..., 2] - zc - .014; s_ = ext(np.maximum(np.abs(a) * r - .062, np.abs(z) - .010), d, .0065, .003); x = a * r; return smin(s_, np.hypot(np.hypot(x - np.clip(np.round(x / .02), -2, 2) * .02, z), d - .006) - .0065, .002)
    return [part(dome, dcol, ((-.26, -.24, zc - .012), (.26, .24, zt + .02)), .0066), part(visor, vcol, ((-.168, -.245, -.050), (.165, .035, .05)), .0062, Fv), part(patch, patcol, ((-.055, -.035, -.055), (.055, .045, .055)), .0033, Fp), part(strap, solid_col('#FFC93C', PLASTIC), ((-.29, .02, zc - .018), (.09, .29, zc + .046)), .0046)]
def poly(x, z, P):
    """Многоугольник: точное расстояние."""
    d = np.full(x.shape, 9., np.float32); s = np.ones(x.shape, np.float32)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; e = b - a; wx, wz = x - a[0], z - a[1]; t = np.clip((wx * e[0] + wz * e[1]) / (e @ e), 0, 1); d = np.minimum(d, (wx - e[0] * t) ** 2 + (wz - e[1] * t) ** 2); c1, c2, c3 = z >= a[1], z < b[1], e[0] * wz > e[1] * wx; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)

# ============ панама
def b_bucket(L, ctx):
    F = hat(L, .06, .04, dz=.012); e = .92; up = over(L, F)
    prof = lambda r: np.where(r < .150, 0, 0)
    def H(p):
        q = squash(p, e); r = np.hypot(q[..., 0], q[..., 1]); z = q[..., 2]; a = ang(q); cr = smax(r - (.176 - .22 * np.maximum(z, 0)), z - .118 + .2 * r * r, .022); cr = np.maximum(cr, -.004 - z)
        zz = z - smax(-.60 * (r - .170) - .004 * np.sin(a * 6 + .7) * ss(.18, .26, r), up(p[..., 0], p[..., 1]), .03); br = smax(np.abs(zz) * .857 - .0075, np.maximum(r - .262, .150 - r), .005); br = smin(br, np.hypot(r - .260, zz * .857) - .0092, .003); return cr, br, r, z, zz, a
    def f(p): cr, br, r, z, zz, a = H(p); d = smin(cr, br, .012); d = np.minimum(d, 9) + .0024 * np.exp(-((zz - .010) / .004) ** 2) * (r < .19); rr = sum(line(r - k, .0026, .003) for k in (.200, .219, .238)); return (d + .0016 * rr * (r > .185)) * .9
    fl = [(.05, .070, 1.15), (.66, .088, .9), (-.60, .054, .95), (1.18, .050, 1.05), (-1.15, .088, .9), (1.8, .080, .95), (-1.85, .045, 1), (2.45, .046, 1), (-2.5, .085, .95), (3.14, .060, 1.1)]
    def dais(p):
        js = []; q0 = squash(p, e)
        for a, z, s in fl:
            R = .176 - .22 * z + .001; c = (R * np.sin(a), -R * np.cos(a) * e, z)
            def g(q, a=a, z=z, s=s, R=R):
                t = polar(squash(q, e), a, R) - V(0, 0, z); t[..., 1] = t[..., 1] - 1.9 * t[..., 0] ** 2 - .2 * t[..., 2]; t = t / s; b = np.arctan2(t[..., 0], t[..., 2]); r = np.hypot(t[..., 0], t[..., 2]); pet = r - (.0215 + .0125 * np.abs(np.cos(b * 3.5)) ** .7); return smin(ext(pet, t[..., 1], .0065, .003), ell(t, (0, -.006, 0), (.0115, .0085, .0115)), .002) * s * .9
            js.append((c, .040 * s, g))
        return near(p, js, .03)
    def dcol(p):
        m = np.full(len(p), 9.); q0 = squash(p, e)
        for a, z, s in fl: t = polar(q0, a, .176 - .22 * z) - V(0, 0, z); r = np.hypot(t[:, 0], t[:, 2]) / s; m = np.where(np.abs(t[:, 1]) < .05, np.minimum(m, r), m)
        return Coat(p, '#FFFFFF').lay(ss(.019, .013, m) * .35, '#FFD9A0').lay(ss(.0122, .0108, m), '#FF8A1F').c
    def col(p):
        cr, br, r, z, zz, a = H(p); c = Coat(p, '#FFB400'); rr = sum(line(r - k, .0022, .0034) for k in (.200, .219, .238)) * (r > .185); c.lay(rr * .9, '#FFF3C4'); c.lay(ss(.2535, .2565, r), '#EF6C2F'); c.lay(np.exp(-((zz - .010) / .005) ** 2) * (r < .185) * .5, '#D98A00'); return c.lay((zz < -.004) * (r < .252) * (r > .182) * .9, '#EF6C2F').c
    return [part(f, col, ((-.28, -.262, -.090), (.28, .262, .150)), .0076, F), part(dais, dcol, ((-.20, -.19, -.004), (.20, .19, .140)), .0046, F)]

# ============ шляпа искателя приключений
def b_adventurer(L, ctx):
    F = hat(L, -.08, .05, dz=.008); e = .90; up = over(L, F)
    def crown(p):
        q = squash(p, e); r = np.hypot(q[..., 0], q[..., 1]); z = q[..., 2]; d = smax(r - (.163 - .17 * np.maximum(z, 0) - .9 * np.maximum(z - .11, 0) ** 1.3), z - .178 + .8 * np.maximum(-p[..., 1] - .03, 0) ** 1.4, .035); d = np.maximum(d, -.004 - z)
        d = smax(d, -ell(p, (0, .005, .190), (.036, .125, .046)), .030); m = p.copy(); m[..., 0] = np.abs(m[..., 0]); return smax(d, -ell(m, (.118, -.118, .140), (.052, .055, .060)), .035) + .0010 * np.sin(p[..., 0] * 43 + np.sin(p[..., 2] * 37)) * ss(.03, .08, z)
    def bz(p): x, y = p[..., 0], p[..., 1] / e; r = np.hypot(x, y); k = ss(.15, .29, r); return smax(up(x, y * e), k * (.052 * (x / .28) ** 2 - .034 * np.maximum(-y / .28, 0) ** 1.5 - .012 * np.maximum(y / .28, 0)) + .004 * np.sin(ang(p) * 3 + 1) * k, .03)
    def brim(p): q = squash(p, e); r = np.hypot(q[..., 0], q[..., 1]); z = p[..., 2] - bz(p); d = smax(np.abs(z) - .0074, np.maximum(r - .278, .13 - r), .005); return smin(d, np.hypot(r - .276, z) - .0086, .002) * .9
    def fcol(p): m = mottled(p, 34); r = np.hypot(p[:, 0], p[:, 1] / e); z = p[:, 2]; return Coat(p, '#9A6234').lay(m * .35, '#6F4322').lay(ss(.12, .17, z) * .35, '#C08A54').c
    def brc(p): r = np.hypot(p[:, 0], p[:, 1] / e); c = Coat(p, '#94592C').lay(mottled(p, 34) * .35, '#6F4322'); return c.lay(ss(.267, .270, r), '#5A3217', LEATHER).lay(line(r - .258, .0014) * stitch(ang(p), .045), '#E3B57C').c
    def band(p):
        q = squash(p, e); r = np.hypot(q[..., 0], q[..., 1]); z = q[..., 2] - .026; a = ang(q); R0 = .163 - .17 * q[..., 2]; d = ext(np.abs(z) - .0185, r - R0 - .002, .0085, .003); w = np.abs(((a * 12 / PI) % 1) - .5); d = d - .0024 * line(np.abs(z) - 0, .006, .003) * ss(.42, .34, w)      # плетёная вставка
        return d
    def bacol(p): q = squash(p, e); z = q[:, 2] - .026; a = ang(q); w = np.abs(((a * 12 / PI) % 1) - .5); return Coat(p, '#4A2712', LEATHER).lay(mottled(p, 80) * .3, '#7A4A28').lay(line(z, .006) * ss(.42, .36, w), '#D9A566').lay(line(np.abs(z) - .0135, .0012) * stitch(a, .05), '#E3B57C').c
    th = .50; Rb = .163 - .17 * .03 + .012
    def compass(p):
        t = polar(squash(p, e), th, Rb) - V(0, 0, .030); t[..., 1] -= .17 * t[..., 2] * -1 * 0; r = np.hypot(t[..., 0], t[..., 2]); d = smax(r - .034, np.abs(t[..., 1]) - .008, .003); d = smin(d, np.hypot(r - .031, t[..., 1] + .008) - .0062, .002); x, z = (t[..., 0] + t[..., 2]) * .7071, (t[..., 2] - t[..., 0]) * .7071; nd = np.abs(x) / .0068 + np.abs(z) / .022 - 1; return np.minimum(d, ext(nd * .0062, t[..., 1] + .011, .0045, .001))
    def cc(p):
        t = polar(squash(p, e), th, Rb) - V(0, 0, .030); r = np.hypot(t[:, 0], t[:, 2]); x, z = (t[:, 0] + t[:, 2]) * .7071, (t[:, 2] - t[:, 0]) * .7071; f = (r < .0262) & (t[:, 1] < -.004); nd = np.abs(x) / .0075 + np.abs(z) / .0235 - 1; c = Coat(p, GOLD, METAL).lay(f, '#FFF3D6', PLASTIC); c.lay(f * line(r - .0215, .0009) , '#7A4A24'); return c.lay(f * (nd < 0) * (z > 0), '#E5332A', PLASTIC).lay(f * (nd < 0) * (z <= 0), '#25324A', PLASTIC).c
    def feath(p):
        o = V(.150, -.040, .040) ; t = p - o; Cq = curve([(0, .0, -.01), (.018, .012, .05), (.045, .026, .10), (.080, .040, .135)], 14); d, al = tube(t, Cq, .0038, 1); i = np.minimum((np.clip(al / .175, 0, 1) * 13).astype(int), 12); T = Cq[i + 1] - Cq[i]; T = T / length(T)[..., None]; q = t - Cq[i]; w = q[..., 0] * -T[..., 2] + q[..., 2] * T[..., 0]; s_ = al / .172; W = .021 * np.clip(s_ * 4, 0, 1) ** .8 * np.clip((1.02 - s_) * 2.6, 0, 1) ** .7; u = (q * T).sum(-1); bn = q[..., 1] - T[..., 1] * u
        return np.minimum(d, np.maximum(np.where(i == 0, -u - .004, -1), np.maximum(np.where(i == 12, u - .016, -1), np.hypot(np.maximum(np.abs(w) - W + .002 * np.abs(np.sin((al - np.abs(w)) * 210)), 0), np.maximum(np.abs(bn) - .003, 0)) - .0032)) * .8), al, w
    def fc(p): d, al, w = feath(p); return Coat(p, '#14A39A').lay(ss(.10, .16, al), '#F4F1E4').lay(line(al - .10, .005, .003), '#0D5E66').lay(line(w, .0030), '#FFF3D6').c
    return [part(crown, fcol, ((-.18, -.16, -.012), (.18, .16, .195)), .0085, F), part(brim, brc, ((-.295, -.265, -.065), (.295, .265, .085)), .0084, F), part(band, bacol, ((-.19, -.17, -.002), (.19, .17, .055)), .0052, F), part(compass, cc, ((.03, -.21, -.012), (.14, -.10, .072)), .0032, F), part(lambda p: feath(p)[0], fc, ((.105, -.075, .005), (.285, .035, .206)), .0036, F)]

# ============ наушники
def b_headphones(L, ctx):
    S = skull_look(L); sk = lambda p: body(p, dict(S), arms=False); k = L['name']; zc = {'A': .752, 'B': .735, 'C': .700}[k]; yc = {'A': -.045, 'B': -.055, 'C': -.085}[k]; g = ctx['fur'] * .35
    px = float(vmarch(sk, [(.7, yc, zc)], [(-1, 0, 0)])[0][0]); n = np.array([1, -.40, .05]); n /= np.linalg.norm(n); C0 = np.array([px, yc, zc]) + n * (g + .010)
    Y = n; Z = np.array([0, 0, 1.]) - Y * Y[2]; Z /= np.linalg.norm(Z); X = np.cross(Z, Y); M = np.stack([X, Y, Z], 1).astype(np.float32)
    def loc(p): m = p.copy(); m[..., 0] = np.abs(m[..., 0]); t = (m - V(*C0)) @ M; return t[..., 0], t[..., 1], t[..., 2]
    def cup(p):
        x, y, z = loc(p); r = np.hypot(x, z / 1.10); d = smax(r - .084, np.maximum(y - .068, .022 - y), .016); d = smax(d, -np.maximum(r - .058, .062 - y), .003); d = smin(d, np.maximum(r - .052, np.abs(y - .058) - .010), .002); return smin(d, np.hypot(r - .075, y - .064) - .0055, .002)
    def cucol(p): x, y, z = loc(p); r = np.hypot(x, z / 1.10); c = Coat(p, '#6A35D9', PLASTIC).lay(ss(.056, .066, y) * ss(.064, .066, r) * (r < .083), GOLD, METAL); return c.lay((r < .0585) & (y > .045), '#2A1758', PLASTIC).c
    def pad(p): x, y, z = loc(p); r = np.hypot(x, z / 1.10); a = np.arctan2(x, z); return np.hypot(np.maximum(np.abs(r - .058) - .012, 0), np.maximum(np.abs(y - .010) - .004, 0)) - .0185 + .0016 * np.abs(np.sin(a * 9)) ** 8
    def led(p): x, y, z = loc(p); r = np.hypot(x, z / 1.10); return np.minimum(np.hypot(r - .0530, y - .069) - .0062, ext(paw(x, z, .036), y - .069, .0075, .003))
    # дуга: перед ушами, над макушкой
    a = np.linspace(0, PI / 2, 15); T = float(vmarch(sk, [(0, yc, 1.4)], [(0, 0, -1)])[0][2]) + ctx['fur'] * .5 + .018; zb = zc + .085; xb = C0[0] + n[0] * .046; H = [(xb * np.cos(t) ** .62, yc + (C0[1] - yc) * np.cos(t), zb + (T - zb) * np.sin(t) ** .80) for t in a]; H = np.array(H, np.float32)
    # дуга не должна резать череп
    d0 = sk(H); H = H + normal(sk, H, .03) * np.maximum(.020 + g * .5 - d0, 0)[:, None]; H[-1, 0] = 0; H = curve(H, 30); H[-1, 0] = 0
    def arc(p, wy, th):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); q = m.reshape(-1, 3); d = np.full(len(q), 9., np.float32); al = d.copy()
        for i in range(len(H) - 1):
            a_, b_ = H[i][[0, 2]], H[i + 1][[0, 2]]; e = b_ - a_; u = q[:, [0, 2]] - a_; t = np.clip(u @ e / max(e @ e, 1e-9), 0, 1); v = np.hypot(*(u - t[:, None] * e).T); w = v < d; d = np.where(w, v, d); al = np.where(w, (i + t) / (len(H) - 1), al)
        d, al = d.reshape(m.shape[:-1]), al.reshape(m.shape[:-1]); y = np.abs(m[..., 1] - yc); return ext(y - wy, d, th, min(th, wy) * .75), al, y
    def band(p): d, al, y = arc(p, .031, .0105); pd, al2, _ = arc(p + V(0, 0, .010), .025, .013); return smin(np.maximum(d, 0 * d - 9), np.maximum(pd, (.42 - al2) * .3) + .0022 * np.abs(np.sin(al2 * 44)) ** 6, .003)
    def bacol(p): d, al, y = arc(p, .031, .0105); pd, al2, _ = arc(p + V(0, 0, .010), .025, .013); c = Coat(p, '#6A35D9', PLASTIC).lay(line(y - .021, .0022) * (d < .003), GOLD, METAL); return c.lay((pd < d - .001) & (al2 > .40), '#2A1758', LEATHER).c
    def arm_(p):
        m = p.copy(); m[..., 0] = np.abs(m[..., 0]); A = H[0]; q = V(*C0) + n * .045; Bp = np.array([q[0], q[1], q[2]]); o = []
        for s in (-1, 1): o.append(tube(m, np.array([A + V(0, s * .018, .012), A + V(.004, s * .040, -.012), Bp + M[:, 0] * s * .080 + V(0, 0, .040), Bp + M[:, 0] * s * .090]), .0068))
        return smin(np.minimum(*o), np.minimum(length((m - V(*(Bp + M[:, 0] * .090))) @ M / V(1, 1, 1)) - .0125, length(m - V(*(Bp - M[:, 0] * .090))) - .0125), .004)
    X1 = C0[0] + .12; bx = ((-X1, C0[1] - .12, zc - .12), (X1, C0[1] + .13, zc + .12)); zt = float(H[-1][2])
    return [part(cup, cucol, bx, .0056), part(pad, solid_col('#33206B', LEATHER), bx, .0066), part(led, lambda p: Coat(p, '#19E3D3', GLOW).c, bx, .0040), part(band, bacol, ((-X1, yc - .05, zc), (X1, yc + .05, zt + .035)), .0054), part(arm_, solid_col(GOLD, METAL), ((-X1 - .02, C0[1] - .14, zc - .05), (X1 + .02, C0[1] + .14, zc + .16)), .0050)]

def keep_bow(L, ctx): p, _ = bow_at(L, ctx); return [[float(p[0]), float(p[1]) + .02, float(p[2]) - .02, .105]]
def keep_phones(L, ctx):
    k = L['name']; zc = {'A': .752, 'B': .735, 'C': .700}[k]; yc = {'A': -.045, 'B': -.055, 'C': -.085}[k]; x = float(vmarch(lambda p: body(p, skull_look(L), arms=False), [(.7, yc, zc)], [(-1, 0, 0)])[0][0]); t = {'A': .937, 'B': .935, 'C': .852}[k]
    return [[x, yc, zc, .090], [-x, yc, zc, .090], [0, yc, t + .02, .110]]
def dyed(c):
    """Тот же бант из другого атласа: складки и тени остаются."""
    c = hexl(c).astype(np.float32)
    def go(L, ctx):
        P = b_bow(L, ctx)
        for q in P:
            def col(p, was=q['col']): v = was(p); lo = v[:, :3].min(1, keepdims=True) * .5; return np.concatenate([np.clip(lo + (v[:, :1] / .80) * c * (1 - lo), 0, 1), v[:, 3:]], 1)
            q['col'] = col
        return P
    return go
def b_flower(L, ctx):
    from items import flower, flower_col
    o, n = bow_at(L, ctx); return [part(flower, flower_col, ((-.082, -.035, -.082), (.082, .035, .082)), .0026, face(o, n, .2, 1.45))]
def I(name, build, keep, icon): return dict(name=name, build=build, attach='head', keep=keep, icon=icon)
kh = lambda L, ctx: hat_keep(L)
ITEMS = {
    'crown': I('Корона', b_crown, kh, '<path d="M22 60Q50 34 78 60z" fill="#8B1E6B"/><path d="M14 34l16 18 20-32 20 32 16-18-7 46H21z" fill="#F4B731"/><rect x="19" y="68" width="62" height="14" rx="5" fill="#D98A12"/><circle cx="14" cy="31" r="6" fill="#FFD873"/><circle cx="50" cy="18" r="7" fill="#FFD873"/><circle cx="86" cy="31" r="6" fill="#FFD873"/><ellipse cx="50" cy="75" rx="8" ry="6" fill="#E11D48"/><circle cx="31" cy="75" r="4" fill="#0EA5E9"/><circle cx="69" cy="75" r="4" fill="#0EA5E9"/>'),
    'cap': I('Шапочка выпускника', b_cap, kh, '<path d="M26 50v20q24 16 48 0V50z" fill="#1E2A68"/><path d="M4 42L50 20l46 22-46 23z" fill="#26357F" stroke="#F7BE3C" stroke-width="4" stroke-linejoin="round"/><path d="M50 42l34 8v20" fill="none" stroke="#FFC83D" stroke-width="4"/><path d="M78 68h12l3 20H75z" fill="#FFC83D"/>'),
    'bow': I('Атласный бант', b_bow, keep_bow, '<path d="M46 56L28 90l12-3 6 8 8-36zM54 56l18 34-12-3-6 8-8-36z" fill="#B5122E"/><path d="M48 48Q20 14 8 26t2 44q14 8 38-14zM52 48Q80 14 92 26t-2 44q-14 8-38-14z" fill="#E8213E"/><path d="M40 48L18 40M40 54L20 60M60 48l22-8M60 54l20 6" stroke="#A00E2A" stroke-width="4" stroke-linecap="round"/><rect x="40" y="40" width="20" height="24" rx="8" fill="#C9142F"/>'),
    'bow-blue': I('Синий бант', dyed('#3E7BFA'), keep_bow, '<path d="M46 56L28 90l12-3 6 8 8-36zM54 56l18 34-12-3-6 8-8-36z" fill="#1F45B8"/><path d="M48 48Q20 14 8 26t2 44q14 8 38-14zM52 48Q80 14 92 26t-2 44q-14 8-38-14z" fill="#3E7BFA"/><path d="M40 48L18 40M40 54L20 60M60 48l22-8M60 54l20 6" stroke="#A00E2A" stroke-width="4" stroke-linecap="round"/><rect x="40" y="40" width="20" height="24" rx="8" fill="#2B5BDB"/>'),
    'bow-yellow': I('Жёлтый бант', dyed('#F7B90F'), keep_bow, '<path d="M46 56L28 90l12-3 6 8 8-36zM54 56l18 34-12-3-6 8-8-36z" fill="#C98200"/><path d="M48 48Q20 14 8 26t2 44q14 8 38-14zM52 48Q80 14 92 26t-2 44q-14 8-38-14z" fill="#F7B90F"/><path d="M40 48L18 40M40 54L20 60M60 48l22-8M60 54l20 6" stroke="#A00E2A" stroke-width="4" stroke-linecap="round"/><rect x="40" y="40" width="20" height="24" rx="8" fill="#E09A00"/>'),
    'flower': I('Цветок', b_flower, keep_bow, '<g fill="#FF8FC7"><circle cx="74" cy="50" r="17"/><circle cx="62" cy="71" r="17"/><circle cx="38" cy="71" r="17"/><circle cx="26" cy="50" r="17"/><circle cx="38" cy="29" r="17"/><circle cx="62" cy="29" r="17"/></g><circle cx="50" cy="50" r="15" fill="#FFC933"/>'),
    'wizard': I('Шляпа волшебника', b_wizard, kh, '<path d="M22 72Q36 40 40 18q18-14 40 14-14-8-22-4 10 20 20 44z" fill="#3B2AA8"/><ellipse cx="50" cy="76" rx="46" ry="12" fill="#33239A" stroke="#F7BE3C" stroke-width="4"/><path d="M25 64q25 10 50 0l2 9q-27 10-54 0z" fill="#7A3F1D"/><rect x="42" y="62" width="16" height="14" rx="2" fill="none" stroke="#FFC53A" stroke-width="4"/><path d="M50 32l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#FFD452"/><circle cx="81" cy="38" r="6" fill="#FFE27A"/>'),
    'pirate': I('Капитанская треуголка', b_pirate, kh, '<path d="M26 44Q10 30 6 8q22 4 30 30z" fill="#E32636"/><path d="M4 66Q26 58 34 34q16-16 32 0 8 24 30 32-20 20-46 20T4 66z" fill="#2B2433" stroke="#F7BE3C" stroke-width="5" stroke-linejoin="round"/><path d="M32 72l36-16M32 56l36 16" stroke="#FFF4DC" stroke-width="5" stroke-linecap="round"/><g fill="#FFF4DC"><ellipse cx="50" cy="65" rx="9" ry="7"/><circle cx="40" cy="54" r="4"/><circle cx="47" cy="49" r="4"/><circle cx="54" cy="49" r="4"/><circle cx="61" cy="54" r="4"/></g>'),
    'detective': I('Шапка сыщика', b_detective, kh, '<path d="M16 66Q16 26 50 26t34 40z" fill="#C89A5E"/><path d="M34 32v34M50 26v40M66 32v34M18 52h64M26 38h48" stroke="#6E4524" stroke-width="4"/><path d="M4 74q12-14 46-12 34-2 46 12-22-6-46-6T4 74z" fill="#7A4A24"/><path d="M50 24Q36 6 30 14t20 10Q64 6 70 14T50 24z" fill="#1F8A8A"/>'),
    'snapback': I('Снэпбэк', b_snapback, kh, '<path d="M12 64Q10 24 46 24t38 40z" fill="#12B5A6"/><path d="M36 64Q36 30 50 24q26 4 34 40z" fill="#FFF6E5"/><path d="M52 62h34q14 2 12 12-22-6-50-2z" fill="#FF5A3C"/><circle cx="60" cy="46" r="12" fill="#6D3BE0"/><path d="M62 37l-8 11h5l-2 8 9-12h-5l3-7z" fill="#FFD93C"/><circle cx="46" cy="23" r="4" fill="#FF5A3C"/>'),
    'bucket': I('Панама с ромашками', b_bucket, kh, '<path d="M24 58l8-32q18-8 36 0l8 32z" fill="#FFC629"/><path d="M24 54q26 8 52 0l20 22q-46 16-92 0z" fill="#FFB400" stroke="#EF6C2F" stroke-width="4" stroke-linejoin="round"/><g fill="#fff"><circle cx="44" cy="36" r="5"/><circle cx="54" cy="36" r="5"/><circle cx="57" cy="45" r="5"/><circle cx="49" cy="50" r="5"/><circle cx="41" cy="45" r="5"/></g><circle cx="49" cy="42" r="5" fill="#FF8A1F"/><path d="M16 72q34 10 68 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 4"/>'),
    'adventurer': I('Шляпа искателя', b_adventurer, kh, '<path d="M26 62l6-36q10-10 18 0 8-10 18 0l6 36z" fill="#9A6234"/><path d="M25 52q25 8 50 0l1 12H24z" fill="#4A2712"/><path d="M2 60q22 8 48 6 26 2 48-6-14 24-48 22Q16 84 2 60z" fill="#94592C"/><circle cx="66" cy="58" r="8" fill="#FFF3D6" stroke="#E0A33A" stroke-width="4"/><path d="M66 52l2.500 6-2.500 6-2.500-6z" fill="#E5332A"/>'),
    'headphones': I('Диджейские наушники', b_headphones, keep_phones, '<path d="M18 60Q14 14 50 14t32 46" fill="none" stroke="#6A35D9" stroke-width="10"/><path d="M27 34q8-13 23-13t23 13" fill="none" stroke="#FFC93C" stroke-width="3"/><rect x="24" y="48" width="12" height="38" rx="6" fill="#33206B"/><rect x="64" y="48" width="12" height="38" rx="6" fill="#33206B"/><rect x="8" y="46" width="20" height="42" rx="9" fill="#6A35D9"/><rect x="72" y="46" width="20" height="42" rx="9" fill="#6A35D9"/><circle cx="18" cy="67" r="6" fill="#35F0E0"/><circle cx="82" cy="67" r="6" fill="#35F0E0"/>'),
}
