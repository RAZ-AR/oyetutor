"""Проверка сеток без рендера: blender -b -P check_wear.py -- items_head,items_neck A,B,C [id,id]. Дыры, крошки, выход за коробку, NaN."""
import sys, os, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from shape import *
from export import solid
arg = sys.argv[sys.argv.index('--') + 1:]; ids = arg[2].split(',') if len(arg) > 2 else None
def comps(n, t):
    l = np.arange(n); e = np.r_[t[:, :2], t[:, 1:]]
    while True:
        m = np.minimum(l[e[:, 0]], l[e[:, 1]]); k = l.copy(); np.minimum.at(k, e[:, 0], m); np.minimum.at(k, e[:, 1], m); k = k[k]
        if (k == l).all(): a, b = np.unique(l, return_counts=True); return a, b
        l = k
for mod in arg[0].split(','):
    M = importlib.import_module(mod)
    for h in arg[1].split(','):
        L = look(h); ctx = M.default_ctx(L)
        for k in ids or M.ITEMS:
            if k not in M.ITEMS: continue
            tot, bad = 0, []; kp = M.ITEMS[k]['keep'](L, ctx); assert len(kp) <= 3 and all(len(q) == 4 for q in kp)
            for i, p in enumerate(M.ITEMS[k]['build'](L, ctx)):
                (lo, hi) = p['box']; v, t, n = solid(p['f'], lo, hi, p['h']); tot += len(v); c = p['col'](v); e = np.sort(np.r_[t[:, :2], t[:, 1:], t[:, ::2]], 1); u = np.unique(e[e[:, 0] != e[:, 1]], axis=0, return_counts=True)[1]; ci, cs = comps(len(v), t); o = max((np.array(lo) - v).max(), (v - np.array(hi)).max())
                for name, q in (('открытых рёбер', int((u == 1).sum())), ('крошек', int((cs < 24).sum())), ('nan', int((~np.isfinite(np.c_[v, n, c])).sum())), ('вершин вне поля', int((np.abs(p['f'](v)) > p['h'] * .6).sum()))):
                    if q: bad.append('%d:%s %d' % (i, name, q)); bad += [tuple(np.round(v[a], 3).tolist()) + (int(b),) for a, b in zip(ci, cs) if b < 24][:6] if name == 'крошек' else []
                if o > -p['h'] * .2: bad.append('%d:у края %.4f' % (i, o))
                if np.abs(v).max() > 1.2: bad.append('%d:за 1.2' % i)
                if (c[:, 3] % .25).any() or c[:, :3].min() < -1e-4 or c[:, :3].max() > 1.001: bad.append('%d:цвет' % i)
            print('CHECK', h, k, tot, bad, flush=True)
