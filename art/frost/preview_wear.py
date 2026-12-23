"""Примерка вещей в Cycles: blender -b -P preview_wear.py -- items_head A папка [id,id] [front,q] [ширина] [fur]"""
import sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, importlib
from mathutils import Vector
from shape import *
import groom, wear_kit as K
arg = sys.argv[sys.argv.index('--') + 1:]; mod, kind, out = arg[:3]; ids = arg[3].split(',') if len(arg) > 3 and arg[3] != '-' else None; views = (arg[4] if len(arg) > 4 else 'front,q').split(','); W = int(arg[5]) if len(arg) > 5 else 420; FUR = len(arg) > 6 and arg[6] == 'fur'
M = importlib.import_module(mod); L = look(kind); ctx = M.default_ctx(L); os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
lin = lambda h: (*K.hexl(h), 1)
def mat(name, color=None, rough=.5, metal=0, emit=0, sheen=0, attr=False, alpha=1, coat=0):
    m = bpy.data.materials.new(name); b = m.node_tree.nodes['Principled BSDF']; I = b.inputs; I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Sheen Weight'].default_value = sheen; I['Alpha'].default_value = alpha; I['Coat Weight'].default_value = coat
    if color: I['Base Color'].default_value = color
    if attr:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; m.node_tree.links.new(a.outputs[0], I['Base Color'])
        if emit: m.node_tree.links.new(a.outputs[0], I['Emission Color']); I['Emission Strength'].default_value = emit
    return m
MATS = {0: mat('cloth', None, .85, 0, 0, .35, True), .25: mat('leather', None, .42, 0, 0, 0, True), .5: mat('plastic', None, .16, 0, 0, 0, True, coat=.6), .75: mat('glow', None, .4, 0, 1.1, 0, True), 1: mat('metal', None, .24, 1, 0, 0, True)}
def mesh(name, v, t, mats, c=None, mi=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.astype(np.int32).ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t), dtype=np.int32) * 3)
    for m in mats: me.materials.append(m)
    if mi is not None: me.polygons.foreach_set('material_index', mi.astype(np.int32))
    me.update(); me.validate(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if c is not None: a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[c[:, :3], np.ones(len(c))].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def solid(f, lo, hi, h):
    v, tr, q = grid_mesh(f, lo, hi, h); t = np.concatenate([tr.reshape(-1, 3), q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int64); n = normal(f, v, h * .4)
    for _ in range(2): v = v - n * f(v)[:, None] * .7
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    if (np.cross(b - a, c - a) * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v, t, n
def kept(p, keep):
    f = np.ones(len(p)); o = np.ones(len(p))
    for x, y, z, r in keep:
        if r > 0: d = length(p - V(x, y, z)) / r; f = np.minimum(f, .2 + .8 * ss(.82, 1.18, d))
        else: f = np.minimum(f, .25 + .75 * ss(.75, 1.25, np.abs(p[:, 2] - z + .055 * np.maximum(-p[:, 1], 0)) / -r))
    return f
bv, bt, bn = solid(ctx['f'], (-.50, -.42, -.01), (.50, .40, 1.06), .009); R = groom.regions(bv, bn, L)
white = mat('fur', lin('#DDE7EF'), .9, sheen=.6); white2 = mat('skin', None, .7, sheen=.3, attr=True)
if FUR:
    rng = np.random.default_rng(7); P = groom.sample(bv, bt, 110000, rng); Nn = normal(ctx['f'], P); S, ln, rr, fly = groom.strands(P, Nn, L, rng, lift=np.full(len(P), .5) if L['ball'] else None)
    if L['ball']:   # те же крупные прядки, что в scene.py: без них вещи на шаре кажутся обручем
        z_ = (1 - rr['skin']) * (1 - rr['muzzle']) * (1 - rr['lip']) * ss(.12, .2, P[:, 2]); big = rng.random(len(P)) < .8 * z_; p_ = P[big]; cs = p_[rng.random(len(p_)) < 1 / max(1, len(p_) * .052 ** 2 / 2.4)]; CS, *_ = groom.strands(cs, normal(ctx['f'], cs), L, np.random.default_rng(3), lift=np.full(len(cs), 2.2)); CS = cs[:, None] + (CS - CS[:, :1]) * 4.2
        i, d = groom.nearest(p_, cs, .052 * 1.6); u = np.linspace(0, 1, S.shape[1])[None, :, None]; S[big] += (cs[i][:, None] + (p_ - cs[i])[:, None] * .12 + CS[i] - CS[i][:, :1] - S[big]) * .97 * u ** .55 * (d < .052 * 1.6)[:, None, None]
    hm = bpy.data.materials.new('hair'); nt = hm.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); h_ = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); h_.parametrization = 'COLOR'; h_.inputs['Color'].default_value = lin('#E2EBF2'); h_.inputs['Roughness'].default_value = .36; h_.inputs['Radial Roughness'].default_value = .6; nt.links.new(h_.outputs[0], o_.inputs[0])
def ball(c, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=r, location=c); o = bpy.context.object; o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.materials.append(m); return o
ex, ey, ez = ctx['eyes']; er = ctx['er']; em, im, pm = mat('w', lin('#F3EFEA'), .2, coat=1), mat('i', lin('#3FA3D6'), .2, coat=1), mat('p', lin('#05070A'), .1, coat=1)
for s in (-1, 1): ball((s * ex, ey, ez), er, em); ball((s * ex * .97, ey - er * .36, ez), er * .72, im); ball((s * ex * .96, ey - er * .58, ez), er * .54, pm)
nm = mat('nail', lin('#7F8D99'), .5)
for c_, r_ in toes(L): o = ball(c_, 1, nm); o.scale = r_
bg = mat('bg', lin('#6E93A3'), .9); pr = [(-3, 0), (1, 0)] + [(1 + math.sin(a) * .8, .8 - math.cos(a) * .8) for a in np.linspace(0, math.pi / 2, 16)] + [(1.8, 4)]; vs = np.array([(x, y, z) for y, z in pr for x in (-5, 5)]); fs = np.array([t for i in range(len(pr) - 1) for t in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))]); mesh('bg', vs, fs, [bg]); BG = bpy.data.objects['bg']
def area(loc, size, power, color, target=(0, 0, .55)):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = lin(color)[:3]; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
area((1.7, -1.7, 2.2), .8, 50, '#FFF1E2'); area((-2.2, -1.8, .9), 2.2, 16, '#C6E2F0'); area((-1.15, .95, 1.55), .5, 22, '#FFD2A2', (0, 0, .7)); area((1.25, .95, 1.2), .4, 12, '#CDEBFF', (0, 0, .7))
w = bpy.data.worlds.new('w'); sc.world = w; w.node_tree.nodes['Background'].inputs[0].default_value = lin('#9DB6C2'); w.node_tree.nodes['Background'].inputs[1].default_value = .4
head = 'head' in mod; CAM = dict(nf=((0, -4.6, .60), (0, 0, .36), 165), nq=((2.6, -3.75, .80), (0, 0, .36), 165), nb=((-1.6, 4.3, .9), (0, 0, .36), 165), hf=((0, -4.6, .84), (0, 0, .815), 165), hq=((2.6, -3.75, 1.0), (0, 0, .815), 165), hb=((-1.6, 4.3, 1.1), (0, 0, .815), 165), front=((0, -4.6, .72), (0, 0, .545), 118), q=((2.6, -3.75, .95), (0, 0, .545), 118), back=((-1.6, 4.3, 1.0), (0, 0, .545), 118), side=((4.6, -.2, .8), (0, 0, .545), 118), close=((.5, -4.5, .85), (0, 0, .93) if head else (0, 0, .36), 230))
cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 26; co = bpy.data.objects.new('cam', cd); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'METAL'; pf.get_devices()
for d in pf.devices: d.use = d.type == 'METAL'
cy.device = 'GPU'; cy.samples = 40 if not FUR else 64; cy.use_denoising = True; cy.max_bounces = 6; sc.render.resolution_x = W; sc.render.resolution_y = int(W * 1.2); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .45; sc.render.image_settings.file_format = 'PNG'
tmp = []
for k in ids or list(M.ITEMS):
    it = M.ITEMS[k]; t0 = time.time()
    for o in tmp: bpy.data.objects.remove(o)
    tmp = []; total = 0; rep = []; keep = it['keep'](L, ctx)
    for i, pt in enumerate(it['build'](L, ctx)):
        lo, hi = pt['box']; v, t, n = solid(pt['f'], lo, hi, pt['h'])
        if not len(v): print('EMPTY', k, i); continue
        c = pt['col'](v); total += len(v)
        if pt.get('sway') and os.environ.get('WAVE'): v = v + n * (float(os.environ['WAVE']) * pt['sway'](v))[:, None]      # волна ткани из движка: WAVE=-.010 сводит стороны
        edge = min((v - np.array(lo)).min(), (np.array(hi) - v).min()); rep.append(len(v) if edge > pt['h'] * .4 else '%d!edge%.3f' % (len(v), edge)); q = np.round(c[:, 3] * 4).astype(int); mi = q[t].max(1); tmp.append(mesh('item', v, t, [MATS[a] for a in (0, .25, .5, .75, 1)] if pt.get('alpha', 1) == 1 else [mat('glass', None, .05, attr=True, alpha=pt['alpha'])] * 5, c, mi))
        if pt.get('sway'): sw = pt['sway'](v); rep.append('sway %.2f-%.2f' % (sw.min(), sw.max()))
        if v.max() > 1.2 or v.min() < -1.2: rep.append('OUT')
    f = kept(bv, keep); skin = np.maximum(R['skin'], np.maximum(R['lip'], .6 * R['muzzle'])); col = np.array(lin('#DDE7EF')[:3]) * (1 - .55 * skin[:, None]); col = col * (1 - .85 * R['lip'][:, None])
    if not FUR: tmp.append(mesh('body', bv + bn * (ctx['fur'] * .7 * f * (1 - skin))[:, None], bt, [white2], np.c_[col, col[:, :1]]))
    else:
        tmp.append(mesh('body', bv, bt, [white2], np.c_[col * .8, col[:, :1]])); g = kept(P, keep); SS = S[:, :1] + (S - S[:, :1]) * g[:, None, None]; cu = bpy.data.hair_curves.new('fur'); N_, K_ = SS.shape[:2]; cu.add_curves([K_] * N_); cu.attributes['position'].data.foreach_set('vector', SS.astype(np.float32).ravel()); ra = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT'); ra.data.foreach_set('value', np.tile(.0009 * (1 - .8 * np.linspace(0, 1, K_) ** 1.5), N_).astype(np.float32)); cu.materials.append(hm); ho = bpy.data.objects.new('fur', cu); sc.collection.objects.link(ho); tmp.append(ho)
    for vw in views: BG.hide_render = CAM[vw][0][1] > 1; loc, tgt, lens = CAM[vw]; cd.lens = lens; co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{out}/{kind}_{k}_{vw}.png'; bpy.ops.render.render(write_still=True)
    print('ITEM', k, kind, total, rep, round(time.time() - t0, 1), flush=True)
