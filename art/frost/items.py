"""Аксессуары: такие же поля расстояний, как у героя. Лицо вещи смотрит в -Y, верх в +Z."""
import numpy as np
from shape import *

def hexl(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
CLOTH, PLASTIC, METAL = 0, .5, 1
def paint(p, base, *rules):
    c = np.tile(np.r_[hexl(base[0]), base[1]], (len(p), 1)).astype(np.float32)
    for mask, h, m in rules: c[mask] = np.r_[hexl(h), m]
    return c
def torus(p, R, r, axis=1):
    q = np.delete(p, axis, -1); return np.hypot(length(q) - R, p[..., axis]) - r
def rbox(p, b, r):
    q = np.abs(p) - V(*b) + r; return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r

def flower(p):
    d = np.full(p.shape[:-1], 9., np.float32)
    for i in range(6):
        a = i * np.pi / 3; q = p.copy(); X = p[..., 0] * np.cos(a) + p[..., 2] * np.sin(a); Z = -p[..., 0] * np.sin(a) + p[..., 2] * np.cos(a); q[..., 0], q[..., 2] = X, Z; q[..., 1] = p[..., 1] + 3.2 * X * np.maximum(X, 0) - .006
        d = smin(d, ell(q, (.040, 0, 0), (.030, .008, .023)) + .0012 * np.cos(Z * 420) * ss(.02, .05, X), .004)
    return smin(d, ell(p, (0, -.010, 0), (.020, .015, .020)), .003)
def flower_col(p):
    r = np.hypot(p[:, 0], p[:, 2]); return paint(p, ('#FF8FC7', CLOTH), (r < .03, '#FF6BB0', CLOTH), (r < .0195, '#FFC933', CLOTH))
