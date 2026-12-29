"""Вещи для браузера: сшиты на героя A, на монстров их пересаживает art/monsters/wear.py. blender -b -P wear.py -- папка [id …]"""
import sys, os, time, gzip
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from shape import *
import export, items_head, items_neck, items_face

out, only = sys.argv[sys.argv.index('--') + 1], sys.argv[sys.argv.index('--') + 2:]
for hero in 'A':
    L = look(hero); os.makedirs(out, exist_ok=True)
    for mod in (items_head, items_neck, items_face):
        ctx = mod.default_ctx(L)
        for id_, it in mod.ITEMS.items():
            if only and id_ not in only: continue
            top = 0; t0 = time.time(); pk = export.Pack(); parts = []
            for p in it['build'](L, ctx):
                v, t, n = export.solid(p['f'], *p['box'], p['h']); top = max(top, float(v[:, 2].max())); c = p['col'](v); lens = p.get('alpha')
                a = np.ones(len(v)) if lens else np.clip(.2 + export.ao(p['f'], v, n, 16, False, .35) * .85, 0, 1) * np.clip(.35 + export.ao(ctx['trunk'], v, n, 12, False, .5) * .8, 0, 1)
                w = p['sway'](v) if p.get('sway') else 0
                parts.append(pk.mesh('item', v, n, c[:, :3], a, t, c[:, 3], w, alpha=lens))
            tmp = f'{out}/{id_}.bin'; pk.save(tmp, dict(attach=it['attach'], top=round(top, 3), keep=[[float(x) for x in k] for k in it['keep'](L, ctx)], parts=parts))
            with open(tmp, 'rb') as a_, gzip.open(tmp + '.gz', 'wb', 9) as b_: b_.write(a_.read())
            os.remove(tmp); print(hero, id_, sum(m['n'] for m in parts), 'вершин', os.path.getsize(tmp + '.gz') // 1024, 'КБ', round(time.time() - t0, 1), 'с', flush=True)
if not only:
    import json; cat = [dict(id=i, slot=slot, name=x['name'], icon=x['icon']) for slot, mod in (('head', items_head), ('neck', items_neck), ('face', items_face)) for i, x in mod.ITEMS.items()]
    open(f'{out}.js', 'w').write('// Собрано art/frost/wear.py. Id хранятся в базе: новые добавлять можно, старые не переименовывать.\nexport const ITEMS = [\n' + ''.join('  ' + json.dumps(c, ensure_ascii=False) + ',\n' for c in cat) + '];\n')
