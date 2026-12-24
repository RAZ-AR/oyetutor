"""Кадр в Blender Cycles: blender -b -P scene.py -- A out.png [N волос] [ширина] [сэмплы] [камера] [joy]"""
import sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Matrix, Vector
from shape import *
import groom
arg = sys.argv[sys.argv.index('--') + 1:]
kind, out = arg[0], arg[1]
NH, W, SPP = int(arg[2]) if len(arg) > 2 else 260000, int(arg[3]) if len(arg) > 3 else 640, int(arg[4]) if len(arg) > 4 else 64
cam_name = arg[5] if len(arg) > 5 else 'front'
L = look(kind); rng = np.random.default_rng(7); t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene

def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)) + (1,)
def mat(name, color, rough=.5, sss=0, spec=.5, coat=0, sheen=0, attr=None):
    m = bpy.data.materials.new(name); b = m.node_tree.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = color; I['Roughness'].default_value = rough; I['Specular IOR Level'].default_value = spec
    if sss: I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (1, .5, .4); I['Subsurface Scale'].default_value = .02
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .02; I['Sheen Weight'].default_value = sheen
    if attr:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = attr; m.node_tree.links.new(a.outputs[0], I['Base Color'])
    return m
def mesh(name, v, f, m, colors=None):
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist() if hasattr(v, 'tolist') else v, [], f.tolist() if hasattr(f, 'tolist') else f); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(m)
    if colors is not None:
        a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[colors, np.ones(len(colors))].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.update(); return o
def ellipsoid(name, c, r, m, rot=None, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1); o = bpy.context.object; o.name = name
    o.matrix_world = Matrix.Translation(c) @ (rot or Matrix()) @ Matrix.Diagonal((*r, 1)); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.materials.append(m); return o

# ---------- тело и руки
LIVE = cam_name == 'export'   # для приложения рот не вылеплен: его рисует движок
f = lambda p: body(p, L, crease=not LIVE)
trunk = lambda p: body(p, L, arms=False, crease=not LIVE)
C = lambda h: np.array(lin(h)[:3]); skin = mat('skin', lin('#9FBFC9'), .55, .25, .3, sheen=.3, attr='c')
def limb(name, g, lo, hi):
    v, tr, q = grid_mesh(g, lo, hi, .009 if LIVE else .0045); tris = np.concatenate([tr.reshape(-1, 3), q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int64)
    a, b, c = v[tris[:, 0]], v[tris[:, 1]], v[tris[:, 2]]; n = normal(g, v)
    if (np.cross(b - a, c - a) * n[tris[:, 0]]).sum(-1).mean() < 0: tris = tris[:, ::-1]
    R = groom.regions(v, n, L)
    if LIVE: R['lip'] = R['lip'] * 0
    under = C('#A9BECC')[None] * np.ones((len(v), 1)); under = under * (1 - R['skin'][:, None]) + C('#9FBFC9') * R['skin'][:, None]
    ex = np.hypot((np.abs(v[:, 0]) - EYE['x']) / 1.12, v[:, 2] - EYE['z']) / (EYE['r'] * L['eye']); fold = (1 - ss(.95, 1.25, ex)) * R['skin']; under = under * (1 - .55 * fold[:, None]) + C('#4F7280') * .55 * fold[:, None]
    under = under * (1 - .8 * R['lip'][:, None]) + C('#3A2630') * .8 * R['lip'][:, None]
    mesh(name, v, tris, skin, under); return v, tris, length(np.cross(b - a, c - a)).sum()
lift_ = .5 if L['ball'] else None
def clump(g, S, P, N, size, strength, rng, L, tight=1.4, fly=None, scale=1.0):
    cs = P[rng.random(len(P)) < 1 / max(1, len(P) * size ** 2 / (2.4 * AREA))]; CN = normal(g, cs); CS, *_ = groom.strands(cs, CN, L, np.random.default_rng(3), lift=None if lift_ is None else np.full(len(cs), 2.2))
    if scale != 1: CS = cs[:, None] + (CS - CS[:, :1]) * scale
    i, d = groom.nearest(P, cs, size * 1.6); u = np.linspace(0, 1, S.shape[1])[None, :, None]; rel = CS[i] - CS[i][:, :1]
    w = strength * u ** tight * (1 if fly is None else (1 - .85 * fly)[:, None, None])
    off = (P - cs[i])[:, None]; target = cs[i][:, None] + off * .12 + rel
    ok = (d < size * 1.6)[:, None, None]; return S + (target - S) * w * ok, i, cs
def fur(g, v, tris, count, tag, rng):
    P = groom.sample(v, tris, count, rng); Nn = normal(g, P); keep = P[:, 2] > .012
    for c_, r_ in toes(L): keep &= length((P - V(*c_)) / V(*r_)) > 1.02
    if tag and not LIVE: keep &= trunk(P) > -.012      # на картинке волосы внутри тела не нужны, а живая лапа поднимется и покажет их
    P, Nn = P[keep], Nn[keep]; S, ln, r, fly = groom.strands(P, Nn, L, rng, lift=None if lift_ is None else np.full(len(P), lift_), live=LIVE)
    if L['ball']:
        zone = (1 - r['skin']) * (1 - r['muzzle']) * (1 - r['lip']) * ss(.12, .2, P[:, 2]); big = (rng.random(len(P)) < .8 * zone)
        S2, i, cs = clump(g, S[big], P[big], Nn[big], .052 if not tag else .036, .97, rng, L, .55, None, 4.2 if not tag else 3.0); S[big] = S2
        S, i, _ = clump(g, S, P, Nn, .008, .35, rng, L)
    else:
        sz = .024 if L['bell'] else .0125
        S, i0, _ = clump(g, S, P, Nn, sz, .62 if L['bell'] else .55, rng, L, 1.2, fly); S, i, _ = clump(g, S, P, Nn, sz * .42, .55, rng, L, 1.5, fly)
    return S, P, Nn, r['crown'], np.random.default_rng(5).random(i.max() + 1)[i], np.full(len(P), tag)
tv, tt, ta = limb('body', trunk, (-.50, -.46, -.01), (.50, .40, 1.06)); sets = [(trunk, tv, tt, ta, 0)]
for s_ in (-1, 1):
    g = (lambda s_: lambda p: arm(p, L, s_))(s_); v_, t_, a_ = limb('armL' if s_ < 0 else 'armR', g, (min(.05 * s_, .52 * s_), -.32, .08), (max(.05 * s_, .52 * s_), .12, .62)); sets.append((g, v_, t_, a_, s_))
total = sum(x[3] for x in sets); AREA = 1.0
parts_ = [fur(g, v_, t_, int(NH * a_ / total), tag, rng) for g, v_, t_, a_, tag in sets]
S, P, Nn, crown, shade, TAG = (np.concatenate([x[i] for x in parts_]) for i in range(6))
print('hair', len(S), round(time.time() - t0, 1))
N, K = S.shape[:2]
cu = bpy.data.hair_curves.new('fur'); cu.add_curves([K] * N)
cu.attributes['position'].data.foreach_set('vector', S.astype(np.float32).ravel())
u = np.linspace(0, 1, K); wd = .00062 * (1.25 if L['bell'] else 1); rad = (wd * rng.uniform(.7, 1.2, N))[:, None] * (1 - .82 * u[None] ** 1.5)
ra = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT'); ra.data.foreach_set('value', rad.astype(np.float32).ravel())
root, mid, tip, grey = C('#8FA3B3'), C('#DCE6EE'), C('#F5F9FC'), C('#CFC8C4')
g = (rng.random(N) < .10)[:, None]; m1 = np.where(g, grey, mid) * (.90 + .16 * shade[:, None]); cr = crown[:, None] * .35; m1 = m1 * (1 - cr) + C('#CFEAF6') * cr
if L['ball']: tip = C('#CFEBF8')
uu = u[None, :, None]; col = root + (m1[:, None] - root) * ss(0, .45, uu); col = col + (tip - col) * ss(.55, 1, uu) * .8
ca = cu.attributes.new('c', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([col, np.ones((N, K, 1))], -1).astype(np.float32).ravel())
hm = bpy.data.materials.new('hair'); nt = hm.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); h = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'c'
h.parametrization = 'COLOR'; nt.links.new(at.outputs['Color'], h.inputs['Color']); h.inputs['Roughness'].default_value = .34; h.inputs['Radial Roughness'].default_value = .55; h.inputs['Coat'].default_value = .15 if 'Coat' in h.inputs else 0; h.inputs['Random Roughness'].default_value = .2; nt.links.new(h.outputs[0], o_.inputs[0])
cu.materials.append(hm); ho = bpy.data.objects.new('fur', cu); sc.collection.objects.link(ho)

for c_, r_ in toes(L):
    m_ = 5000; d_ = groom.unit(rng.normal(0, 1, (m_, 3)).astype(np.float32)); pp = V(*c_) + d_ * V(*r_); nn = groom.unit(d_ / V(*r_)); ok = (pp[:, 2] > .004) & ~((d_[:, 1] < -.72) & (d_[:, 2] < .25)); pp, nn = pp[ok], nn[ok]
    TOE = globals().setdefault('TOE', [])
    dn = groom.unit(np.stack([0 * pp[:, 0], 0 * pp[:, 0] - 1, 0 * pp[:, 0] - .5], -1)); uu_ = np.linspace(0, 1, 4)[None, :, None]; SS = pp[:, None] + (nn[:, None] * .5 * uu_ + dn[:, None] * uu_ ** 1.5 + rng.normal(0, .12, (len(pp), 1, 3)) * uu_) * .0095
    TOE.append((pp, nn, SS))
    cu2 = bpy.data.hair_curves.new('toefur'); cu2.add_curves([4] * len(pp)); cu2.attributes['position'].data.foreach_set('vector', SS.astype(np.float32).ravel()); ra2 = cu2.attributes.get('radius') or cu2.attributes.new('radius', 'FLOAT', 'POINT'); ra2.data.foreach_set('value', np.tile([.0005, .0005, .0004, .0001], len(pp)).astype(np.float32))
    c2 = cu2.attributes.new('c', 'FLOAT_COLOR', 'POINT'); c2.data.foreach_set('color', np.tile([*C('#A9B7C2'), 1], len(pp) * 4).astype(np.float32)); cu2.materials.append(hm); sc.collection.objects.link(bpy.data.objects.new('toefur', cu2))
# ---------- глаза, веки, клыки, пальцы
def eye_mat():
    m = mat('eye', lin('#EFEBE7'), .25, .1, .5, coat=1); nt = m.node_tree; b = nt.nodes['Principled BSDF']; g = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Object'], s.inputs[0])
    def math_(op, a, b_=None, v=None):
        k = nt.nodes.new('ShaderNodeMath'); k.operation = op; nt.links.new(a, k.inputs[0]); 
        if b_ is not None: nt.links.new(b_, k.inputs[1])
        if v is not None: k.inputs[1].default_value = v
        return k.outputs[0]
    ax = math_('ADD', math_('MULTIPLY', s.outputs[0], s.outputs[0]), math_('MULTIPLY', s.outputs[2], s.outputs[2])); rad = math_('SQRT', ax); front = math_('LESS_THAN', s.outputs[1], v=0)
    rp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(rad, rp.inputs[0]); e = rp.color_ramp.elements
    e[0].position = 0; e[0].color = lin('#05070A'); e[1].position = 1; e[1].color = lin('#EFEBE7')
    for pos, h_ in ((.405, '#05070A'), (.43, '#1B5C86'), (.52, '#58B7E4'), (.60, '#3FA3D6'), (.655, '#0B2A3F'), (.685, '#0B2A3F'), (.715, '#EFEBE7')):
        k = e.new(pos); k.color = lin(h_)
    ang = nt.nodes.new('ShaderNodeMath'); ang.operation = 'ARCTAN2'; nt.links.new(s.outputs[0], ang.inputs[0]); nt.links.new(s.outputs[2], ang.inputs[1])
    no = nt.nodes.new('ShaderNodeTexNoise'); no.noise_dimensions = '2D'; cb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(math_('MULTIPLY', ang.outputs[0], v=7), cb.inputs[0]); nt.links.new(rad, cb.inputs[1]); nt.links.new(cb.outputs[0], no.inputs[0]); no.inputs['Scale'].default_value = 1.4
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'OVERLAY'; mx.inputs['Factor'].default_value = .7; nt.links.new(rp.outputs[0], mx.inputs['A']); nt.links.new(no.outputs[0], mx.inputs['B'])
    inr = math_('LESS_THAN', rad, v=.69); fx = nt.nodes.new('ShaderNodeMix'); fx.data_type = 'RGBA'; nt.links.new(math_('MULTIPLY', inr, front), fx.inputs['Factor']); nt.links.new(rp.outputs[0], fx.inputs['A']); nt.links.new(mx.outputs['Result'], fx.inputs['B']); nt.links.new(fx.outputs['Result'], b.inputs['Base Color']); return m
em, lm, tm = eye_mat(), mat('lid', lin('#A9C4CE'), .5, .3, .3, sheen=.5), mat('tusk', lin('#EEF0EE'), .28, .3, .5, coat=.4)
er = EYE['r'] * L['eye'] * 1.02; yoff = {'A': 0, 'B': -.012, 'C': -.105}[kind]
def surf_y(x, z):
    y = -.45
    for _ in range(80):
        d = float(f(V(x, y, z)[None])[0]); y += d * .8
        if d < 1e-4: break
    return y
for s in (-1, 1):
    ey = surf_y(s * EYE['x'], EYE['z']) + er * .30; c = (s * EYE['x'], ey, EYE['z'])
    EC = c; look_ = Matrix.Rotation(math.radians(-s * 5), 4, 'Z') @ Matrix.Rotation(math.radians(1), 4, 'X'); ellipsoid('eye', c, (er, er, er), em, look_, 96)
    gl = bpy.data.materials.get('glint') or mat('glint', lin('#FFFFFF')); gl.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.6; gl.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1)
    for gx, gz, gr in ((.30, .06, .0085), (-.26, -.36, .0036)):
        gy = -math.sqrt(1 - gx * gx - gz * gz); ellipsoid('glint', tuple(np.array(c) + np.array((gx, gy, gz)) * er * 1.002), (gr, .0012, gr * 1.12), gl, Matrix.Rotation(math.asin(gx), 4, 'Z') @ Matrix.Rotation(-math.asin(gz), 4, 'X'), 24)
    for up in (1, 0):
        cover, tilt = (.22, -s * 7) if up else (-.80, s * 3)
        th = np.linspace(0, math.pi / 2, 24); ph = np.linspace(0, 2 * math.pi, 65)[:-1]; vs = []; r1 = er * 1.075
        prof = [(r1 * math.sin(t), r1 * math.cos(t)) for t in th] + [(r1 * 1.0, -er * .035), (er * 1.03, -er * .05), (er * 1.004, -er * .02), (er * 1.004, er * .1)]
        for a_, h_ in prof: vs += [(a_ * math.cos(t), a_ * math.sin(t), h_) for t in ph]
        fs = [(i_ * 64 + j, i_ * 64 + (j + 1) % 64, (i_ + 1) * 64 + (j + 1) % 64, (i_ + 1) * 64 + j) for i_ in range(len(prof) - 1) for j in range(64)]
        o = mesh('lid', vs, fs, lm); flip = Matrix.Rotation(math.pi, 4, 'Y') if not up else Matrix()
        o.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(math.radians(tilt), 4, 'Y') @ Matrix.Rotation(-math.asin(cover), 4, 'X') @ flip
for s, k in ((-1, L['tusk'][0]), (1, L['tusk'][1])):
    if not k: continue
    x = s * .128; z = mouth_z(.128); y = surf_y(x, z - .012); h_ = .040 * k; vs, fs = [], []; seg = 24
    for i_ in range(13):
        t = i_ / 12; rr = .0165 * (1 - t ** 2.2) ** .62 * (.8 + .2 * k); vs += [(rr * math.cos(a_), rr * .85 * math.sin(a_) - .006 * t, h_ * t - .010) for a_ in np.linspace(0, 2 * math.pi, seg, endpoint=False)]
    fs = [(i_ * seg + j, i_ * seg + (j + 1) % seg, (i_ + 1) * seg + (j + 1) % seg, (i_ + 1) * seg + j) for i_ in range(12) for j in range(seg)]
    o = mesh('tusk', vs, fs, tm); o.matrix_world = Matrix.Translation((x, y - .004, z)) @ Matrix.Rotation(math.radians(-s * 5), 4, 'Y')
tom, nm = mat('toe', lin('#93A2AD'), .9, .15, .1, sheen=.6), mat('nail', lin('#4A5866'), .38, 0, .5, coat=.25)
for c_, r_ in toes(L):
    ellipsoid('toe', c_, r_, tom); ellipsoid('nail', (c_[0], c_[1] - r_[1] * .70, c_[2] - .008), (.0165, .0165, .0125), nm)
ha = ARM[kind][1]; hr = ARM[kind][3]
for s in (-1, 1):   # когти на концах пальцев
    for dx, dy, dz in ((-.80, -1.02, -.24), (-.32, -.86, -.62), (.22, -.72, -.80)): ellipsoid('clawL' if s < 0 else 'clawR', (s * (ha[0] + dx * hr), ha[1] + dy * hr, ha[2] + dz * hr), (.010, .012, .013), nm, seg=16)

if cam_name == 'export':
    import export; export.save(out, sc, f, trunk, S, P, Nn, m1, TAG, TOE, rng, EC, er, L)
    sys.exit()
# ---------- фон и свет
bgm = mat('bg', lin('#5F8393'), .9, 0, .1); pr = [(-3.0, 0), (1.0, 0)] + [(1.0 + math.sin(a_) * .8, .8 - math.cos(a_) * .8) for a_ in np.linspace(0, math.pi / 2, 16)] + [(1.8, 4)]
vs = [(x, y, z) for y, z in pr for x in (-5, 5)]; mesh('bg', vs, [(2 * i_, 2 * i_ + 1, 2 * i_ + 3, 2 * i_ + 2) for i_ in range(len(pr) - 1)], bgm)
def area(name, loc, size, power, color, target=(0, 0, .55)):
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = power; l.color = lin(color)[:3]; o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
area('key', (1.7, -1.5, 2.2), .7, 54, '#FFF1E2'); area('catch', (1.6, -1.95, 1.32), .42, 5, '#FFFFFF', (0, 0, .72)); area('fill', (-2.2, -1.8, .8), 2.2, 9, '#B6DDF0'); area('rimL', (-1.15, .95, 1.55), .5, 24, '#FFD2A2', (0, 0, .7)); area('rimR', (1.25, .95, 1.2), .4, 12, '#CDEBFF', (0, 0, .7))
for o in sc.objects:
    if o.name.startswith('rim'): o.data.spread = math.radians(50)
w = bpy.data.worlds.new('w'); sc.world = w; w.node_tree.nodes['Background'].inputs[0].default_value = lin('#7C9CAA'); w.node_tree.nodes['Background'].inputs[1].default_value = .26
cams = dict(front=((0, -4.6, .62), (0, 0, .505), 127, 1.25), side=((2.5, -3.85, .85), (0, 0, .505), 127, 1.25), face=((.35, -4.3, .80), (0, 0, .70), 190, 1.0))
loc, tgt, lens, asp = cams[cam_name]; cd = bpy.data.cameras.new('cam'); cd.lens = lens; cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 26; co = bpy.data.objects.new('cam', cd); co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'METAL'; pf.get_devices()
for d in pf.devices: d.use = d.type == 'METAL'
cy.device = 'GPU'; cy.samples = SPP; cy.use_denoising = True; cy.max_bounces = 14; cy.transparent_max_bounces = 16; cy.transmission_bounces = 10; cy.glossy_bounces = 8; cy.diffuse_bounces = 4
sc.render.resolution_x = W; sc.render.resolution_y = int(W * asp); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .55
sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', round(time.time() - t0, 1))
