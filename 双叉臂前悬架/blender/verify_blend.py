# -*- coding: utf-8 -*-
"""重开 .blend，在任意(非采样)跳动量下从场景里实测杆长、铰点重合度。用法：blender -b blender/out/double_wishbone.blend -P blender/verify_blend.py"""
import bpy, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from suspension_kinematics import Suspension, HP
C = bpy.data.objects['跳动控制']; C.animation_data_clear(); S = Suspension(); rng = np.random.default_rng(1)
P = lambda k: np.array(bpy.data.objects['硬点_'+k].matrix_world.translation)*1000
BN = dict(lca='运动体_下叉臂', uca='运动体_上叉臂', tierod='运动体_转向拉杆', damper_lo='运动体_减震器筒')
PV = dict(lca='LCA_R', uca='UCA_R', tierod='TI', damper_lo='DL')
at = lambda b, k: np.array(bpy.data.objects[BN[b]].matrix_world)[:3, :3]@(np.array(HP[k])-HP[PV[b]])+np.array(bpy.data.objects[BN[b]].matrix_world.translation)*1000
rods = [('LBJ', 'LCA_F'), ('LBJ', 'LCA_R'), ('UBJ', 'UCA_F'), ('UBJ', 'UCA_R'), ('LBJ', 'UBJ'), ('LBJ', 'TO'), ('TO', 'TI')]
L0 = {r: np.linalg.norm(np.array(HP[r[0]])-HP[r[1]]) for r in rods}; eL = eJ = eW = 0; zz = []
for t in [-80, 80, 0, *rng.uniform(-80, 80, 60)]:
    C['bump_mm'] = float(t); C.update_tag(); bpy.context.view_layer.update()
    eL = max(eL, *(abs(np.linalg.norm(P(a)-P(b))-L0[a, b]) for a, b in rods))
    eJ = max(eJ, *(np.linalg.norm(at(b, k)-P(k)) for b, k in (('lca', 'LBJ'), ('uca', 'UBJ'), ('tierod', 'TO'), ('lca', 'DL'))))
    eW = max(eW, abs(P('WC')[2]-317-t)); zz.append(P('WC')[2]-317)
print('实测轮心行程 %.2f ~ %.2f mm' % (min(zz), max(zz))); print('63 个位置：杆长最大变化 %.4f mm，铰点最大错位 %.4f mm，跳动量误差 %.4f mm' % (eL, eJ, eW))
