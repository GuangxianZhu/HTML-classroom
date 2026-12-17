# -*- coding: utf-8 -*-
"""穿模检查。用法：blender -b blender/out/double_wishbone.blend -P blender/check_clearance.py
对相对运动的每一对零件，在 -80~+80 mm 每 5 mm 做一次三角面相交检测，并给出最近距离。只用 Blender 自带模块。"""
import bpy, sys, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Matrix
import math
C = bpy.data.objects['跳动控制']; C.animation_data_clear()
ROT = {'轮毂', '车轮螺柱', '刹车盘帽部', '刹车盘摩擦环', '刹车盘风道筋', '轮辋', '轮辐', '车轮螺母', '轮毂盖', '气门嘴', '轮胎', '胎侧环线', '胎侧文字'}
base = lambda n: n.split('.')[0]
obs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('group') != 'floor']
bid = {o.name: ('spin' if base(o.name) in ROT else 'def_'+o.name if o.get('deform') else o['body']) for o in obs}
STEP = 5


def geom(dg, spin=0.):
    out = {}
    for o in obs:
        e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); v = np.empty(n*3); me.vertices.foreach_get('co', v); v = np.c_[v.reshape(-1, 3), np.ones(n)]; w = (v@np.array(o.matrix_world).T)[:, :3]*1000
        out[o.name] = (w, [tuple(p.vertices) for p in me.polygons]); e.to_mesh_clear()
    return out


def tree(g): return BVHTree.FromPolygons(g[0].tolist(), g[1], epsilon=0.0)


hits, pairs, nchk = {}, {}, 0
for t in range(-80, 81, STEP):
    C['bump_mm'] = float(t); C.update_tag(); bpy.context.view_layer.update(); G = geom(bpy.context.evaluated_depsgraph_get()); TR = {}; names = list(G)
    lo = {n: G[n][0].min(0) for n in names}; hi = {n: G[n][0].max(0) for n in names}
    for i, a in enumerate(names):
        for b in names[i+1:]:
            if bid[a] == bid[b]: continue
            if {bid[a], bid[b]} == {'knuckle', 'spin'} and t != 0: continue       # 两者相对位置与跳动无关
            nchk += 1
            if (lo[a]-hi[b] > 0).any() or (lo[b]-hi[a] > 0).any(): continue
            for n in (a, b):
                if n not in TR: TR[n] = tree(G[n])
            ov = TR[a].overlap(TR[b])
            if ov: hits.setdefault((a, b), []).append((t, len(ov)))
print('检查了 %d 个(零件对×位置)，相交的零件对：%d' % (nchk, len(hits)))
for k, v in sorted(hits.items(), key=lambda x: -len(x[1])): print('  ✗', k[0], bid[k[0]], '×', k[1], bid[k[1]], v[:3], '…%d 个位置' % len(v))

# ---------- 包含检查：表面不相交但一个零件整个埋在另一个实体里 ----------
C['bump_mm'] = 0.0; C.update_tag(); bpy.context.view_layer.update(); G = geom(bpy.context.evaluated_depsgraph_get()); names = list(G); TR = {n: tree(G[n]) for n in names}; inside = []
from mathutils import Vector
def winding(tr, p, d):
    """沿 d 射出，按面法向累加 +1/-1，>0 表示在实体内"""
    w, o = 0, Vector(p)
    for _ in range(60):
        h, n, i, dist = tr.ray_cast(o, d)
        if h is None: break
        w += 1 if n.dot(d) > 0 else -1; o = h+d*1e-3
    return w
for i, a in enumerate(names):
    for b in names:
        if a == b or bid[a] == bid[b] or (a, b) in hits or (b, a) in hits: continue
        if (G[a][0].min(0) < G[b][0].min(0)).any() or (G[a][0].max(0) > G[b][0].max(0)).any(): continue
        vs = G[a][0][::max(1, len(G[a][0])//5)]; k = sum(sum(winding(TR[b], p, Vector(d).normalized()) > 0 for d in ((.31, .52, .79), (-.6, .33, -.71), (.2, -.9, .37))) >= 2 for p in vs)
        if k: inside.append((a, b, k, len(vs)))
print('被整体埋入的零件对：%d' % len(inside), inside)
# ---------- 车轮转动时轮辐与卡钳的间隙 ----------
wc = np.array(bpy.data.objects['硬点_WC'].matrix_world.translation)*1000; ax = None
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from suspension_kinematics import Suspension
ax = Suspension().sp0; bad = 0
for k in range(24):
    R = np.array(Matrix.Rotation(2*math.pi/5*k/24, 3, Vector(ax))); 
    for n in names:
        if bid[n] != 'spin' or base(n) in ('轮胎', '胎侧文字', '胎侧环线'): continue
        tr = BVHTree.FromPolygons(((G[n][0]-wc)@R.T+wc).tolist(), G[n][1])
        for m in names:
            if bid[m] in ('knuckle',) and tr.overlap(TR[m]): bad += 1; print('  ✗ 转动干涉', n, m, k) if bad < 8 else None
print('车轮自转 24 个角度的干涉：%d' % bad)
ok = not hits and not inside and not bad; print('结论：', '通过，零穿模' if ok else '有干涉')
if bpy.app.background and '--strict' in sys.argv and not ok: sys.exit(1)
