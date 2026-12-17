# -*- coding: utf-8 -*-
"""把 .blend 里的零件打包成单文件离线网页 ../index.html。用法：blender -b blender/out/double_wishbone.blend -P blender/export_html.py"""
import bpy, sys, os, json, gzip, base64, time, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from suspension_kinematics import Suspension, HP
ROOT = os.path.dirname(HERE); WEB = os.path.join(ROOT, 'web')
t0 = time.time(); S = Suspension(); C = bpy.data.objects['跳动控制']; C.animation_data_clear(); C['bump_mm'] = 0.0; C.update_tag(); bpy.context.view_layer.update()
PIV = dict(chassis=(0, 0, 0), lca=HP['LCA_R'], uca=HP['UCA_R'], knuckle=HP['LBJ'], tierod=HP['TI'], damper_lo=HP['DL'], damper_up=HP['DT'], pad=(0, 0, 0))
obs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('group') != 'floor']
raw = {}
for o in obs:
    me = o.data; me.calc_loop_triangles(); n = len(me.vertices); v = np.empty(n*3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)*1000+np.array(PIV[o['body']])
    T = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('loops', T); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    ln = np.empty(len(me.loops)*3, np.float32); me.corner_normals.foreach_get('vector', ln); raw[o.name] = (v, T, lv, ln.reshape(-1, 3))
# 环境光遮蔽：静止位置对整机做短距离射线；车轮轮胎只遮挡自己
def merged(names):
    V, F, k = [], [], 0
    for nm in names: v, T, lv, _ = raw[nm]; V.append(v); F.append(lv[T].reshape(-1, 3)+k); k += len(v)
    return BVHTree.FromPolygons(np.vstack(V).tolist(), np.vstack(F).tolist())
WH = [o.name for o in obs if o['group'] in ('wheel', 'tire')]; tA = merged([o.name for o in obs if o['group'] not in ('wheel', 'tire', 'pad')]); tW = merged([n for n in WH if not n.startswith('胎侧')]); NR, DIST = 20, 70.
g = np.arange(NR)+.5; ph = np.pi*(1+5**.5)*g; cz = np.sqrt(1-g/NR); DIR = np.c_[np.cos(ph)*np.sqrt(1-cz**2), np.sin(ph)*np.sqrt(1-cz**2), cz]   # 余弦加权
def bake(v, n, tr):
    out = np.ones(len(v)); a = np.where(np.abs(n[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]); e1 = np.cross(n, a); e1 /= np.maximum(np.linalg.norm(e1, axis=1), 1e-9)[:, None]; e2 = np.cross(n, e1); O = v+n*.35; rc = tr.ray_cast
    D = DIR[None, :, 0, None]*e1[:, None]+DIR[None, :, 1, None]*e2[:, None]+DIR[None, :, 2, None]*n[:, None]
    for i, (o, ds) in enumerate(zip(O.tolist(), D.tolist())):
        s = 0.
        for d in ds:
            h = rc(o, d, DIST)[3]
            if h is not None: s += 1-(h/DIST)**.7
        out[i] = 1-s/NR
    return out
blob = bytearray(); parts = []
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for o in obs:
    v, T, lv, ln = raw[o.name]; nv = np.zeros_like(v); np.add.at(nv, lv, ln); nv /= np.maximum(np.linalg.norm(nv, axis=1), 1e-9)[:, None]
    ao = bake(v, nv, tW if o.name in WH else tA) if o['group'] != 'pad' and o['mat'] != 'tire_text' else np.ones(len(v)); p = dict(name=o.name.split('.')[0], body=o['body'], group=o['group'], mat=o['mat'])
    if o.get('deform'):
        K = []; kb = o.data.shape_keys.key_blocks; names = ['0' if t == 0 else '%+d' % t for t in range(-80, 81, 5)]
        for nm in names: q = np.empty(len(v)*3, np.float32); kb[nm].data.foreach_get('co', q); K.append(q.reshape(-1, 3)*1000+np.array(PIV[o['body']]))
        K = np.array(K); lo = K.min((0, 1)); sc = (K.max((0, 1))-lo)/65535; idx = lv[T]; p.update(nv=len(v), keys=[put(np.round((k-lo)/sc).astype('<u2')) for k in K]); aoq = ao
    else:
        nq = np.round(ln*127).astype(np.int8); key = np.c_[lv, nq]; u, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); idx = inv[T]; vi = u[:, 0]; lo = v.min(0); sc = np.maximum((v.max(0)-lo)/65535, 1e-9)
        # 按首次出现重排，压缩率更好
        _, first = np.unique(idx, return_index=True); order = idx[np.sort(first)]; rem = np.full(len(u), -1); rem[order] = np.arange(len(order)); idx = rem[idx]; u, vi = u[order], vi[order]
        p.update(nv=len(order), po=put(np.round((v[vi]-lo)/sc).astype('<u2')), no=put(np.c_[u[:, 1:], np.zeros(len(u), int)].astype(np.int8))); aoq = ao[vi]
    p.update(lo=lo.round(5).tolist(), sc=sc.tolist(), ao=put(np.round(np.clip(aoq, 0, 1)**1.25*255).astype(np.uint8)), ni=len(idx), i32=bool(p['nv'] > 65535)); p['io'] = put(idx.astype('<u4' if p['i32'] else '<u2')); parts.append(p)
import importlib.util, re
src = open(os.path.join(HERE, 'build_suspension.py'), encoding='utf-8').read(); m = re.search(r'^MAT = dict\(.*?\)\)$', src, re.S | re.M); ns = {}; exec(m.group(0), ns)
from suspension_kinematics import np as _np
def low(t):
    s = S.solve(t); n = s['spindle']; y = np.linspace(-96, 96, 97); rr = 317-2.2*(y/80)**2-np.where(abs(y) > 80, 8.5*(np.maximum(abs(y)-80, 0)/16)**1.9, 0); return float(np.min(s['WC'][2]+y*n[2]-rr*np.sqrt(1-n[2]**2)))
meta = dict(hp={k: v.tolist() for k, v in HP.items()}, spindle=S.sp0.tolist(), low=[round(low(t), 4) for t in range(-80, 81)], mat=ns['MAT'], parts=parts)
h = open(os.path.join(WEB, 'template.html'), encoding='utf-8').read(); app = open(os.path.join(WEB, 'app.bundle.js'), encoding='utf-8').read().replace('</script', '<\\/script')
h = h.replace('__META__', json.dumps(meta, ensure_ascii=False, separators=(',', ':'))).replace('__APP__', app).replace('__BIN__', base64.b64encode(gzip.compress(bytes(blob), 9)).decode())
fp = os.path.join(ROOT, 'index.html'); open(fp, 'w', encoding='utf-8').write(h); print('已生成', fp, '%.1f MB' % (os.path.getsize(fp)/1e6), '三角面 %d' % sum(p['ni']//3 for p in parts), '%.0fs' % (time.time()-t0))
