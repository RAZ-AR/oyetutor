"""Три монстра из полей расстояний. Рост около 1, лицо в -Y, Z вверх, L — слева на экране (x < 0).
D Громыч — овцебык с руками гориллы · E Жужа — лягушка с тремя глазами на стебельках · F Пик — птенец-циклоп с ушами летучей мыши."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../frost'))
import numpy as np
from shape import V, length, ss, mix, smin, smax, cap
from groom import unit

def hexl(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def noise(p, s, seed=0, n=5):
    r = np.random.default_rng(seed); out = 0
    for _ in range(n): w = r.normal(0, s, 3); out = out + np.sin(p @ w.astype(np.float32) + r.uniform(0, 6))
    return out / n ** .5 * .8
def ell(p, c, r, e=2.0):
    """Точнее обычного: делим на длину градиента, поэтому сплющенные формы не раздуваются в сглаживании."""
    q = (p - V(*c)) / V(*r); a = np.abs(q); k = np.power(np.power(a, e).sum(-1) + 1e-9, 1 / e); g = np.power(a / k[..., None], e - 1) / V(*r); return (k - 1) / np.maximum(length(g), 1e-3) * np.minimum(1, .5 + .5 * k)

# Кусок: (группа, кость, функция, материал, сглаживание внутри группы). Материал: 0 кожа, 1 рог, 2 коготь, 3 мокрый нос
class Body:
    def __init__(s): s.items, s.joints, s.eyes, s.teeth = [], [], [], []
    def bone(s, name, parent, at): s.joints.append((name, parent, tuple(float(v) for v in at)))
    def add(s, group, bone, f, k=.05, mat=0): s.items.append((group, bone, f, mat, k))
    def tube(s, group, bones, pts, rs, k=.03, mat=0):
        for i, (a, b) in enumerate(zip(pts, pts[1:])): s.add(group, bones[min(i, len(bones) - 1)], (lambda a, b, x, y: lambda p: cap(p, a, b, x, y))(a, b, rs[i], rs[i + 1]), k, mat)
    def field(s, p, want=False, gk=None):
        gk = gk or {}; groups = {}; D = []
        for g, b, f, m, k in s.items:
            d = f(p); D.append(d); groups[g] = d if g not in groups else smin(groups[g], d, k)
        out = None
        for g, d in groups.items(): out = d if out is None else smin(out, d, s.gk.get(g, .02))
        return (out, np.stack(D, -1)) if want else out

def hand(B, S, wrist, r, dirs, thumb, L=(.05, .045), fr=.02, claw=None):
    """Ладонь, пальцы из двух фаланг и большой палец. dirs — точки костяшек и направления."""
    g = 'arm' + S
    for (o, d) in dirs + [thumb]:
        a = V(*wrist) + V(*o); d = unit(V(*d)[None])[0]; b = a + d * L[0]; bend = unit((d + V(0, -.25, -.12))[None])[0]; c = b + bend * L[1]
        B.tube(g, ['hand' + S, 'fing' + S], [a, b, c], [fr * 1.05, fr * .98, fr * .95], .016)
        if claw: B.tube('claw' + S, ['fing' + S], [c + bend * fr * .2 + V(0, -fr * .25, 0), c + bend * claw + V(0, -fr * .1, 0)], [fr * .62, fr * .16], .01, 2)

def gromych():
    B = Body(); B.gk = dict(horn=.004, nose=.012, clawL=.003, clawR=.003, nail=.003, armL=.07, armR=.07, legL=.06, legR=.06)
    B.bone('root', None, (0, 0, 0)); B.bone('hips', 'root', (0, 0, .22)); B.bone('chest', 'hips', (0, .03, .42)); B.bone('head', 'chest', (0, .00, .58))
    t = 'trunk'
    B.add(t, 'T', lambda p: ell(p, (0, .015, .40), (.285, .245, .27), 2.2), .05)
    B.add(t, 'T', lambda p: ell(p, (0, .055, .675), (.335, .245, .235), 2.15), .20)          # горб и плечи
    B.add(t, 'head', lambda p: ell(p, (0, -.075, .745), (.220, .200, .185), 2.1), .12)       # лоб
    B.add(t, 'head', lambda p: ell(p, (0, -.215, .560), (.205, .150, .125), 2.35), .07)      # морда
    B.add(t, 'head', lambda p: ell(p, (0, -.235, .475), (.150, .110, .070), 2.2), .06)       # подбородок вперёд
    B.add('nose', 'head', lambda p: ell(p, (0, -.345, .640), (.080, .056, .052), 2.2), .03, 3)
    for s, S in ((-1, 'L'), (1, 'R')):
        B.bone('arm' + S, 'chest', (s * .285, .03, .67)); B.bone('fore' + S, 'arm' + S, (s * .420, .035, .445)); B.bone('hand' + S, 'fore' + S, (s * .450, -.045, .215)); B.bone('fing' + S, 'hand' + S, (s * .452, -.075, .125))
        B.tube('arm' + S, ['arm' + S, 'fore' + S], [(s * .270, .03, .68), (s * .420, .035, .445), (s * .450, -.040, .225)], [.115, .080, .083], .05)
        B.add('arm' + S, 'hand' + S, lambda p, s=s: ell(p, (s * .452, -.060, .170), (.074, .088, .078), 2.3), .04)
        hand(B, S, (s * .452, -.060, .145), .07, [((s * .012, -.062, -.018), (s * .02, -.30, -1)), ((s * .026, -.012, -.030), (s * .10, -.05, -1)), ((s * .016, .040, -.022), (s * .06, .16, -1))], ((-s * .045, -.045, .010), (-s * .45, -.75, -.60)), (.045, .040), .0285, .032)
        B.bone('thigh' + S, 'hips', (s * .150, .01, .235)); B.bone('shin' + S, 'thigh' + S, (s * .172, -.015, .135)); B.bone('foot' + S, 'shin' + S, (s * .178, .0, .060))
        B.tube('leg' + S, ['thigh' + S, 'shin' + S], [(s * .148, .01, .25), (s * .172, -.010, .135), (s * .178, .005, .070)], [.125, .100, .088], .05)
        B.add('leg' + S, 'foot' + S, lambda p, s=s: ell(p, (s * .185, -.045, .045), (.098, .135, .050), 2.3), .05)
        for i, (x, y, r) in enumerate(((.112, -.150, .034), (.180, -.176, .038), (.250, -.146, .034))):
            B.add('leg' + S, 'foot' + S, lambda p, s=s, x=x, y=y, r=r: ell(p, (s * x, y, .036), (r, r * 1.15, .035)), .018); B.add('nail', 'foot' + S, lambda p, s=s, x=x, y=y, r=r: ell(p, (s * x, y - r * .92, .044), (r * .60, r * .55, r * .42)), .003, 2)
        # закрученные рога овцебыка: растут изо лба вниз и загибаются вверх
        a = np.linspace(0, 1, 9); ang = np.radians(100 - 250 * a); R = mix(.105, .070, a); pts = [(s * (.262 + .20 * u * .55 + r * np.cos(q) * .82), .010 - .085 * u, .800 + r * np.sin(q)) for u, q, r in zip(a, ang, R)]
        B.tube('horn', ['head'], pts, list(mix(.056, .010, a ** 1.15)), .012, 1)
    B.tube('trunk', ['tail1', 'tail2'], [(0, .17, .26), (.02, .32, .20), (.05, .39, .27)], [.070, .036, .042], .04)
    B.bone('tail1', 'hips', (0, .22, .24)); B.bone('tail2', 'tail1', (.02, .32, .20))
    B.eyes = [dict(c=(-.092, -.232, .742), r=.082, bone='head', n=(-.16, -1, .02)), dict(c=(.094, -.236, .738), r=.070, bone='head', n=(.16, -1, .02))]
    B.ramp = [(.26, .44), (.52, .70)]; B.mouth = dict(z=.527, K=.150, x0=0); B.lo, B.hi = (-.62, -.50, -.02), (.62, .50, 1.02)
    # ряд, место вдоль рта, ширина, длина, наклон, наружу
    B.teeth = [('dn', -.62, .050, .098, -.10, 1), ('dn', .60, .040, .066, .14, 1), ('up', -.26, .046, .044, 0, 0), ('up', .05, .050, .048, .03, 0), ('up', .34, .040, .040, -.04, 0), ('dn', -.20, .038, .030, .05, 0), ('dn', .12, .036, .034, -.04, 0)]
    return B

def zhuzha():
    B = Body(); B.gk = {**{k + S: .045 for k in ('arm', 'brm') for S in 'LR'}, 'legL': .05, 'legR': .05, 'claw': .003, 'fin': .02, 'nail': .003}
    B.bone('root', None, (0, 0, 0)); B.bone('hips', 'root', (0, 0, .20)); B.bone('chest', 'hips', (0, 0, .34)); B.bone('head', 'chest', (0, .02, .46)); t = 'trunk'
    B.add(t, 'T', lambda p: ell(p, (0, -.005, .285), (.215, .195, .185), 2.1), .05)          # животик
    B.add(t, 'T', lambda p: ell(p, (0, .01, .44), (.165, .145, .12), 2.1), .10)
    B.add(t, 'head', lambda p: ell(p, (0, -.035, .575), (.268, .195, .125), 2.25), .11)      # широкая лягушачья голова
    B.add(t, 'head', lambda p: ell(p, (0, -.125, .520), (.205, .110, .085), 2.2), .06)
    for s in (-1, 1): B.add(t, 'head', lambda p, s=s: ell(p, (s * .205, -.085, .545), (.075, .080, .070)), .06)     # щёки
    # стебельки с глазами
    E = [(0, -.060, .885, .092), (-.205, -.070, .770, .074), (.212, -.070, .790, .064)]; base = [(0, -.02, .66), (-.125, -.025, .640), (.130, -.025, .645)]; mid = [(0, .005, .770), (-.200, -.02, .690), (.205, -.02, .700)]
    for i, (e, b, q) in enumerate(zip(E, base, mid)):
        B.bone(f'stalk{i}', 'head', b); B.bone(f'eye{i}', f'stalk{i}', q)
        B.tube(t, [f'stalk{i}', f'eye{i}'], [b, q, (e[0] * .985, e[1] + e[3] * .45, e[2] - e[3] * .55)], [.048, .036, .042], .035)
        B.add(t, f'eye{i}', lambda p, e=e: ell(p, (e[0], e[1] + e[3] * .30, e[2] - .002), (e[3] * 1.10, e[3] * 1.0, e[3] * 1.10)), .03)
        B.eyes.append(dict(c=e[:3], r=e[3], bone=f'eye{i}', n=((0, -1, -.05), (-.22, -1, -.03), (.22, -1, -.03))[i]))
    for s, S in ((-1, 'L'), (1, 'R')):
        for g, sh, el, wr, r in (('arm', (.160, .0, .435), (.300, .02, .400), (.385, -.045, .300), .034), ('brm', (.175, .0, .310), (.285, .01, .245), (.345, -.055, .165), .031)):
            q = lambda v: (s * v[0], v[1], v[2]); n = 'fore' if g == 'arm' else 'grof'; h = 'hand' if g == 'arm' else 'dnah'; f = 'fing' if g == 'arm' else 'gnif'
            B.bone(g + S, 'chest' if g == 'arm' else 'hips', q(sh)); B.bone(n + S, g + S, q(el)); B.bone(h + S, n + S, q(wr)); B.bone(f + S, h + S, q((wr[0] + .012, wr[1] - .025, wr[2] - .045)))
            B.tube(g + S, [g + S, n + S], [q(sh), q(el), q(wr)], [r * 1.25, r * .95, r * .82], .03); B.add(g + S, h + S, lambda p, c=q((wr[0] + .010, wr[1] - .012, wr[2] - .022)): ell(p, c, (.042, .044, .040)), .025)
            for o, d in (((.012, -.036, -.018), (.10, -.55, -.85)), ((.026, -.008, -.030), (.35, -.10, -1)), ((.014, .024, -.026), (.15, .40, -1)), ((-.024, -.030, .0), (-.75, -.70, -.35))):
                a = V(*wr) + V(*o); d = unit(V(*d)[None])[0]; b = a + d * .036; c = b + d * .026
                B.tube(g + S, [h + S, f + S], [q(a), q(b), q(c)], [.0155, .0125, .0150], .012); B.add(g + S, f + S, lambda p, c=q(c): ell(p, c, (.0205, .0205, .0205)), .012)   # присоски
        B.bone('thigh' + S, 'hips', (s * .115, .0, .185)); B.bone('shin' + S, 'thigh' + S, (s * .160, -.030, .110)); B.bone('foot' + S, 'shin' + S, (s * .150, .0, .042))
        B.tube('leg' + S, ['thigh' + S, 'shin' + S], [(s * .110, .0, .195), (s * .160, -.025, .110), (s * .150, .005, .040)], [.082, .056, .040], .035); B.add('leg' + S, 'foot' + S, lambda p, s=s: ell(p, (s * .165, -.055, .026), (.062, .090, .028), 2.2), .035)
        for x, y in ((.105, -.140), (.172, -.165), (.236, -.130)): B.add('leg' + S, 'foot' + S, lambda p, s=s, x=x, y=y: ell(p, (s * x, y, .027), (.031, .034, .027)), .022)
    T = [(0, .13, .22), (.06, .27, .13), (.17, .34, .10), (.29, .33, .15), (.345, .29, .245), (.300, .27, .310), (.245, .27, .285)]
    for i in range(4): B.bone(f'tail{i + 1}', f'tail{i}' if i else 'hips', T[i])
    B.tube(t, ['tail1', 'tail2', 'tail3', 'tail4'], T, [.090, .062, .046, .036, .029, .023, .020], .03)
    for i, (y, z, r) in enumerate(((.125, .650, .034), (.160, .575, .040), (.150, .490, .040), (.165, .400, .040), (.195, .315, .038), (.205, .235, .032))): B.add('fin', 'T' if z < .5 else 'head', lambda p, y=y, z=z, r=r: ell(p, (0, y + .012, z), (.018, r * 1.35, r * 1.05)), .02, 1)
    B.ramp = [(.22, .36), (.42, .52)]; B.mouth = dict(z=.515, K=.176, x0=0); B.lo, B.hi = (-.50, -.32, -.02), (.50, .46, 1.02)
    B.teeth = [('up', -.14, .052, .042, .0, 0), ('up', .20, .044, .034, .04, 0), ('up', -.54, .034, .028, -.05, 0), ('up', .58, .030, .024, .05, 0), ('dn', .40, .038, .034, .06, 0), ('dn', -.34, .034, .026, .0, 0)]
    return B

def pik():
    B = Body(); B.gk = dict(armL=.03, armR=.03, legL=.02, legR=.02, earL=.03, earR=.03, nail=.003, tuft=.02)
    B.bone('root', None, (0, 0, 0)); B.bone('hips', 'root', (0, 0, .30)); B.bone('chest', 'hips', (0, 0, .42)); B.bone('head', 'chest', (0, .02, .46)); t = 'trunk'
    B.add(t, 'T', lambda p: ell(p, (0, .0, .515), (.245, .220, .225), 2.05), .05); B.add(t, 'T', lambda p: ell(p, (0, .01, .390), (.190, .170, .135), 2.05), .12)
    B.add(t, 'head', lambda p: ell(p, (0, -.160, .378), (.135, .072, .064), 2.1), .05)
    for s, S in ((-1, 'L'), (1, 'R')):
        # уши-паруса: тонкая чаша с загнутым краем
        A = [(s * .150, .03, .655), (s * .275, .035, .775), (s * .400, .02, .895)]; B.bone('ear' + S, 'head', A[0]); B.bone('ear2' + S, 'ear' + S, A[1])
        def ear(p, s=s):
            a, b = V(s * .135, .03, .620), V(s * .430, .01, .935); d = b - a; L = float(length(d)); d = d / L; q = p - a; h = q @ d; w = unit(np.cross(d, V(0, 1, 0))[None])[0]; u = q @ w * s; v = q[..., 1] - .012
            H = np.clip(h / L, 0, 1); W = .118 * np.power(np.sin(np.pi * np.clip(H * .86 + .13, 0, 1)), .8); W = np.where(u > 0, W * .9, W * 1.12); dish = .30 * (u ** 2) / .1 - .030 * np.sin(np.pi * H) - .03 * H; e = np.sqrt((u / np.maximum(W, .008)) ** 2 + ((h / L - .5) / .53) ** 8); a_ = (e - 1) * np.maximum(W, .02) * .75; b_ = np.abs(v + dish) - mix(.024, .009, H)
            return smax(a_, b_, .022) * .8
        B.add('ear' + S, 'E' + S, ear, .02)
        B.bone('arm' + S, 'chest', (s * .205, -.03, .415)); B.bone('fore' + S, 'arm' + S, (s * .305, -.025, .345)); B.bone('hand' + S, 'fore' + S, (s * .345, -.090, .255)); B.bone('fing' + S, 'hand' + S, (s * .352, -.112, .215))
        q = lambda v: (s * v[0], v[1], v[2]); B.tube('arm' + S, ['arm' + S, 'fore' + S], [q((.185, -.03, .425)), q((.305, -.025, .345)), q((.345, -.09, .255))], [.030, .0215, .0205], .02); B.add('arm' + S, 'hand' + S, lambda p, s=s: ell(p, (s * .350, -.100, .235), (.032, .036, .032)), .02)
        for o, d in (((.004, -.028, -.012), (.0, -.6, -.8)), ((.018, -.004, -.022), (.3, .0, -1)), ((-.020, -.018, .002), (-.7, -.7, -.3))):
            a = V(.350, -.100, .235) + V(*o); d = unit(V(*d)[None])[0]; B.tube('arm' + S, ['hand' + S, 'fing' + S], [q(a), q(a + d * .034), q(a + d * .062)], [.0165, .0150, .0145], .012)
        # птичьи ноги: колено назад не гнём, просто тонкие и длинные
        B.bone('thigh' + S, 'hips', (s * .085, .01, .295)); B.bone('shin' + S, 'thigh' + S, (s * .110, -.025, .165)); B.bone('foot' + S, 'shin' + S, (s * .105, .015, .040))
        B.tube('leg' + S, ['thigh' + S, 'shin' + S], [(s * .085, .01, .295), (s * .110, -.022, .165), (s * .105, .015, .040)], [.036, .0255, .0225], .02); B.add('leg' + S, 'shin' + S, lambda p, s=s: ell(p, (s * .110, -.026, .165), (.031, .031, .030)), .02)
        for x, y in ((.045, -.110), (.112, -.150), (.180, -.105)):
            B.tube('leg' + S, ['foot' + S], [(s * .107, .0, .026), (s * x, y, .020)], [.027, .021], .02); B.add('leg' + S, 'foot' + S, lambda p, s=s, x=x, y=y: ell(p, (s * x, y, .024), (.029, .033, .024)), .016); B.add('nail', 'foot' + S, lambda p, s=s, x=x, y=y: ell(p, (s * (x * 1.02), y - .032, .026), (.012, .018, .010)), .003, 2)
        B.tube('leg' + S, ['foot' + S], [(s * .105, .01, .024), (s * .100, .075, .018)], [.024, .018], .02)
    B.bone('tail1', 'hips', (0, .16, .34)); B.bone('tail2', 'tail1', (0, .27, .30)); B.bone('tail3', 'tail2', (0, .36, .38)); B.tube(t, ['tail1', 'tail2', 'tail3'], [(0, .12, .38), (0, .27, .30), (0, .37, .37), (0, .40, .48)], [.040, .022, .018, .034], .03)
    B.eyes = [dict(c=(0, -.140, .575), r=.120, bone='head', n=(0, -1, .02))]
    B.ramp = [(.30, .40), (.40, .52)]; B.mouth = dict(z=.382, K=.112, x0=.0); B.lo, B.hi = (-.60, -.32, -.02), (.60, .50, 1.06)
    B.teeth = [('up', -.30, .034, .028, 0, 0), ('up', .10, .030, .024, .05, 0), ('up', .46, .022, .018, -.04, 0), ('dn', .58, .024, .036, .1, 1)]
    return B

HEROES = dict(D=gromych, E=zhuzha, F=pik)
