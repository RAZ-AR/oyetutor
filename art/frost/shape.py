"""Форма Ворчуна: гладкое тело из поля расстояний. H = 1: от пола до кончиков ушей, лицо смотрит в -Y."""
import numpy as np

def V(*a): return np.array(a, dtype=np.float32)
def length(p): return np.sqrt((p * p).sum(-1))
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def ell(p, c, r, e=2.0):
    """Эллипсоид; e > 2 делает его «кирпичнее»."""
    q = np.abs(p - V(*c)) / V(*r)
    k = np.power(np.power(q, e).sum(-1) + 1e-9, 1 / e)
    return (k - 1) * min(r)
def cap(p, a, b, ra, rb):
    a, b = V(*a), V(*b); d = b - a
    h = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return length(p - a - h[..., None] * d) - mix(ra, rb, h)

EYE = dict(x=.103, y=-.182, z=.716, r=.056)
MOUTH = dict(z=.633, w=.182, drop=.026)

def mouth_z(x): return MOUTH['z'] - MOUTH['drop'] * (x / MOUTH['w']) ** 2

def look(name):
    """Три образа одного героя."""
    base = dict(name=name, ears=1, crest=0, arm=1.0, fur=1.0, eye=1.0, bell=0, ball=0, tusk=(1.0, .72))
    if name == 'B': base.update(ears=0, crest=1, fur=2.3, bell=1, tusk=(.6, .6))
    if name == 'C': base.update(ears=2, ball=1, arm=.72, eye=1.12, tusk=(1.0, 0))
    return base

ARM = {  # плечо, кисть, радиусы — рука опущена вдоль тела
    'A': ((.212, .005, .505), (.286, -.030, .245), .056, .070), 'B': ((.262, -.075, .42), (.312, -.135, .215), .050, .060), 'C': ((.318, -.045, .47), (.385, -.135, .305), .050, .057)}
def arm(p, L, side):
    """Рука отдельно от тела: она вращается в плече, а стык прячет шерсть."""
    a, b, ra, rb = ARM[L['name']]; f = lambda v, dx=0, dy=0, dz=0: (side * (v[0] + dx), v[1] + dy, v[2] + dz)
    d = cap(p, f(a), f(b), ra, rb); d = smin(d, ell(p, f(b, .004, -.004, -.012), (rb * 1.02, rb * 1.06, rb * 1.0), 2.2), .03)
    return smin(d, cap(p, f(b, -rb * .55, -rb * .55, .035), f(b, -rb * .80, -rb * .98, -.004), rb * .30, rb * .27), .022)   # большой палец

def body(p, L, arms=True, crease=True):
    """Главная масса без пальцев. p: (..., 3)."""
    m = p.copy(); m[..., 0] = np.abs(m[..., 0]); x, y, z = m[..., 0], m[..., 1], m[..., 2]
    if L['ball']:
        d = ell(p, (0, 0, .47), (.36, .32, .38), 2.15)
        d = smin(d, ell(p, (0, -.13, .60), (.25, .235, .11), 2.2), .10)
        d = smin(d, cap(m, (.12, .0, .13), (.13, -.01, .06), .085, .08), .05)
        brow = ell(p, (0, -.225, .778), (.20, .085, .05), 2.3)
        d = smin(d, brow, .06)
    elif L['bell']:
        w = np.interp(z, [0, .06, .12, .3, .5, .62, .78, .88, .955], [.29, .325, .33, .30, .262, .25, .215, .165, .02]).astype(np.float32)
        q = np.sqrt((x / np.maximum(w, .02)) ** 2 + (y / np.maximum(w * .82, .02)) ** 2)
        d = (q - 1) * w * .75
        d = smax(d, z - .935, .06); d = np.maximum(d, .035 - z)
        d = smin(d, ell(p, (0, -.10, .60), (.215, .17, .105), 2.4), .09)
        d = smin(d, ell(p, (0, -.16, .778), (.215, .10, .055), 2.4), .05)
    else:
        head = ell(p, (0, .0, .715), (.246, .205, .222), 2.5)
        chin = ell(p, (0, -.045, .575), (.262, .215, .118), 2.5)
        head = smin(head, chin, .09)
        # бровь-полка: ниже к середине, выше к краям, нависает над глазами
        q = p.copy(); q[..., 2] = z - .10 * np.maximum(x - .02, 0) ** 1.25; q[..., 1] = y - .55 * x * x
        head = smin(head, ell(q, (0, -.150, .782), (.225, .112, .062), 2.6), .035)
        trunk = ell(p, (0, .01, .30), (.222, .188, .215), 2.5)
        trunk = smin(trunk, ell(p, (0, -.03, .24), (.205, .185, .155), 2.1), .08)       # живот
        d = smin(head, trunk, .035)
        d = smin(d, ell(m, (.124, -.012, .085), (.101, .122, .092), 2.7), .03)
    if L['ears'] == 1:
        # левое ухо чуть загнуто — метка характера
        e = ell(p, (.137, .02, .935), (.062, .046, .063), 2.0)
        e2 = ell(p, (-.147, .008, .925), (.062, .046, .058), 2.0)
        d = smin(d, np.minimum(e, e2), .03)
    if L['ears'] == 2:
        d = smin(d, cap(m, (.17, .02, .80), (.225, .02, .925), .06, .022), .05)
    # глазницы
    s = L['eye']; e = ell(m, (EYE['x'], EYE['y'] - (.125 if L['ball'] else .05), EYE['z']), (.068 * s, .062, .058 * s), 2.0)
    d = smax(d, -e, .03)
    # складка рта: верхняя губа чуть нависает
    fr = ss(-.10, -.17, y) * (1 - ss(MOUTH['w'] - .02, MOUTH['w'] + .012, x))
    dz = z - mouth_z(x)
    if crease: d = d + fr * (.011 * np.exp(-(dz / .0055) ** 2) - .007 * np.exp(-((dz - .017) / .014) ** 2) - .008 * np.exp(-((dz + .020) / .016) ** 2))
    if arms: d = np.minimum(d, np.minimum(arm(p, L, -1), arm(p, L, 1)))
    return d

def toes(L):
    """[(центр, радиусы)] пальцев и ногтей."""
    out = []
    for s in (-1, 1):
        for tx in ((.074, .155) if not L['ball'] else (.09, .165)):
            y = -.118 - (.012 if tx < .1 else 0)
            if L['bell']: y -= .15
            if L['ball']: y += .02
            out.append(((s * tx, y, .029), (.035, .046, .028)))
    return out

def grid_mesh(f, lo, hi, h):
    import openvdb
    n = [int((b - a) / h) + 1 for a, b in zip(lo, hi)]
    ax = [np.arange(k, dtype=np.float32) * h + a for k, a in zip(n, lo)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    D = np.concatenate([f(P[i:i + 16]) for i in range(0, n[0], 16)]).astype(np.float32)
    g = openvdb.FloatGrid(background=1.0); g.copyFromArray(D)
    pts, tris, quads = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    return pts * h + np.array(lo, dtype=np.float32), tris, quads[:, ::-1]

def normal(f, p, e=.002):
    g = np.stack([f(p + V(*(e if i == j else 0 for j in range(3)))) - f(p - V(*(e if i == j else 0 for j in range(3)))) for i in range(3)], -1)
    return g / np.maximum(length(g), 1e-9)[..., None]
