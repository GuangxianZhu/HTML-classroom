# -*- coding: utf-8 -*-
"""双叉臂前悬架：一键生成 .blend。
用法：blender -b --factory-startup -P blender/build_suspension.py -- [输出目录，默认 blender/out]
只用 Blender 自带的 Python 和 numpy，不需要装任何包。Blender 5.1 及以上。
"""
import sys, os, json, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, bpy
from mathutils import Matrix
argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0]) if argv else os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True)
import parts as P
S = P.S; MM = .001; T = 80

# ---------- 材质：颜色(线性), 金属度, 粗糙度, 起伏(尺度 1/m, 强度), 清漆 ----------
MAT = dict(
    alu_forged=((.56, .57, .58), 1, .40, (900, .10), 0), alu_cast=((.42, .425, .43), 1, .56, (700, .35), 0),
    alu_black=((.035, .036, .04), .8, .38, (1500, .04), 0), steel=((.50, .49, .47), 1, .30, None, 0), steel_black=((.045, .045, .048), .75, .46, (900, .12), 0),
    zinc=((.60, .585, .53), 1, .33, None, 0), chrome=((.78, .78, .79), 1, .10, None, 0), disc=((.50, .495, .485), 1, .30, None, 0),
    disc_hat=((.27, .265, .26), .9, .58, (800, .2), 0), shield=((.30, .30, .30), .9, .5, (500, .08), 0), caliper=((.42, .012, .010), 0, .34, (900, .05), .8),
    friction=((.06, .055, .05), .1, .9, (2500, .5), 0), rubber=((.016, .016, .017), 0, .62, (1500, .06), 0), foam=((.50, .40, .16), 0, .85, (2500, .4), 0),
    plastic=((.02, .02, .022), 0, .45, (2500, .05), 0), wheel=((.40, .41, .43), .9, .28, None, .7), tire=((.018, .018, .0185), 0, .78, (1800, .10), 0),
    tire_text=((.028, .028, .029), 0, .6, None, 0), spring=((.012, .075, .28), .1, .36, (900, .03), .6), damper_body=((.55, .55, .54), 1, .27, None, 0),
    chassis=((.028, .030, .034), .3, .48, (900, .12), .15), pad=((.22, .23, .24), .8, .5, (400, .08), 0), floor=((.30, .31, .33), 0, .7, None, 0))


def make_mat(k):
    c, me, ro, bump, coat = MAT[k]; m = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12
    if bump:
        tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); bp = nt.nodes.new('ShaderNodeBump')
        nz.inputs['Scale'].default_value = bump[0]; nz.inputs['Detail'].default_value = 3; bp.inputs['Strength'].default_value = bump[1]; bp.inputs['Distance'].default_value = .0006
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if k == 'disc':      # 摩擦面：车削/制动形成的同心纹
        ge = nt.nodes.new('ShaderNodeTexCoord'); ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; sp = nt.nodes.new('ShaderNodeSeparateXYZ'); cb = nt.nodes.new('ShaderNodeCombineXYZ'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '1D'
        nz.inputs['Scale'].default_value = 900; mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .2; mr.inputs['To Max'].default_value = .46
        su = nt.nodes.new('ShaderNodeVectorMath'); su.operation = 'SUBTRACT'; su.inputs[1].default_value = tuple((P.WC-S.h['LBJ'])*MM)
        nt.links.new(ge.outputs['Object'], su.inputs[0]); nt.links.new(su.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs['X'], cb.inputs['X']); nt.links.new(sp.outputs['Z'], cb.inputs['Y']); nt.links.new(cb.outputs[0], ln.inputs[0])
        nt.links.new(ln.outputs['Value'], nz.inputs['W']); nt.links.new(nz.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs[0], b.inputs['Roughness'])
        b.inputs['Anisotropic'].default_value = .5
    m.diffuse_color = (*[min(1, x**.6) for x in c], 1); m.metallic = me; m.roughness = ro
    return m


mats = {k: make_mat(k) for k in MAT}
print('建模中…'); PARTS, DEFORM = P.build_all(); print('几何完成 %.1fs' % (time.time()-t0))
scn = bpy.context.scene; scn.name = '双叉臂前悬架'; scn.unit_settings.system = 'METRIC'; scn.unit_settings.length_unit = 'MILLIMETERS'
GN = dict(arm='1 上下叉臂', knuckle='2 转向节', damper='3 弹簧减震器', brake='4 刹车', wheel='5 车轮', tire='6 轮胎', steer='7 转向拉杆', chassis='8 副车架', pad='9 试验台托盘', floor='10 背景')
cols = {}
for k, n in GN.items(): cols[k] = bpy.data.collections.new(n); scn.collection.children.link(cols[k])
ctl_col = bpy.data.collections.new('0 控制'); scn.collection.children.link(ctl_col)

# ---------- 总控：选中它，在 N 面板 > 条目/物体属性 > 自定义属性 里拖动 ----------
ctrl = bpy.data.objects.new('跳动控制', None); ctrl.empty_display_type = 'SINGLE_ARROW'; ctrl.empty_display_size = .15; ctrl.location = (0, 1.02, .317); ctl_col.objects.link(ctrl)
ctrl['bump_mm'] = 0.0; ctrl.id_properties_ui('bump_mm').update(min=-80.0, max=80.0, soft_min=-80.0, soft_max=80.0, step=1, precision=1, description='轮心跳动量 mm，上跳为正')
PROP = '["bump_mm"]'


def drive(owner, path, idx, xs, ys):
    """纯曲线驱动器（不含 Python 表达式，打开文件无需允许脚本）"""
    fc = owner.driver_add(path, idx) if idx is not None else owner.driver_add(path)
    for m in list(fc.modifiers): fc.modifiers.remove(m)
    d = fc.driver; d.type = 'AVERAGE'; v = d.variables.new(); v.name = 'b'; v.type = 'SINGLE_PROP'; v.targets[0].id = ctrl; v.targets[0].data_path = PROP
    while fc.keyframe_points: fc.keyframe_points.remove(fc.keyframe_points[0])
    fc.keyframe_points.add(len(xs)); co = np.empty(2*len(xs)); co[0::2] = xs; co[1::2] = ys; fc.keyframe_points.foreach_set('co', co)
    for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    fc.extrapolation = 'CONSTANT'; fc.update()


TR = np.arange(-T, T+1, 1.0); ST = [S.solve(t) for t in TR]; MS = [S.matrices(s) for s in ST]; LOW = [P.tire_low(t) for t in TR]; low0 = P.tire_low(0)
for m, l in zip(MS, LOW): q = np.eye(4); q[2, 3] = l; m['pad'] = q
PIV = dict(chassis=np.zeros(3), lca=S.h['LCA_R'], uca=S.h['UCA_R'], knuckle=S.h['LBJ'], tierod=S.h['TI'], damper_lo=S.h['DL'], damper_up=S.h['DT'], pad=np.zeros(3))
BN = dict(chassis='运动体_车身(固定)', lca='运动体_下叉臂', uca='运动体_上叉臂', knuckle='运动体_转向节+车轮', tierod='运动体_转向拉杆', damper_lo='运动体_减震器筒', damper_up='运动体_活塞杆', pad='运动体_托盘')
bodies = {}
for b, pv in PIV.items():
    e = bpy.data.objects.new(BN[b], None); e.empty_display_size = .03; e.rotation_mode = 'QUATERNION'; ctl_col.objects.link(e); bodies[b] = e
    if b == 'chassis': continue
    loc = np.array([m[b][:3, :3]@pv+m[b][:3, 3] for m in MS])*MM; qs = []
    for m in MS:
        q = Matrix(m[b][:3, :3].tolist()).to_quaternion(); q = np.array(q[:]); qs.append(-q if qs and q@qs[-1] < 0 else q)
    qs = np.array(qs)
    for i in range(3): drive(e, 'location', i, TR, loc[:, i])
    if b != 'pad':
        for i in range(4): drive(e, 'rotation_quaternion', i, TR, qs[:, i])


def to_obj(name, v, f, mat, body, group, n=None, sharp=35):
    me = bpy.data.meshes.new(name); pv = PIV[body]; me.from_pydata(((v-pv)*MM).tolist(), [], f); me.materials.append(mats[mat]); me.validate(clean_customdata=False)
    me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    if n is not None and len(n) == len(me.vertices): me.normals_split_custom_set_from_vertices(n.tolist())
    else: me.set_sharp_from_angle(angle=np.radians(sharp))
    ob = bpy.data.objects.new(name, me); ob.parent = bodies[body]; cols[group].objects.link(ob); ob['body'] = body; ob['group'] = group; ob['mat'] = mat; return ob


for p in PARTS: to_obj(p['name'], p['v'], p['f'], p['mat'], p['body'], p['group'], p['n'], p['sharp'])
KT = np.arange(-T, T+1, 5.0)
for d in DEFORM:
    loc = []
    for t in KT:
        s = S.solve(t); M = S.matrices(s); w = d['fn'](M, s); R, o = M[d['body']][:3, :3], M[d['body']][:3, 3]; loc.append((w-o)@R)
    i0 = int(np.argmin(abs(KT))); ob = to_obj(d['name'], loc[i0], d['f'], d['mat'], d['body'], d['group'], None, 60); ob.shape_key_add(name='0'); ob['deform'] = 1
    for i, t in enumerate(KT):
        if i == i0: continue
        k = ob.shape_key_add(name='%+d' % t); k.data.foreach_set('co', ((loc[i]-PIV[d['body']])*MM).ravel().astype(np.float32)); ys = np.zeros(len(KT)); ys[i] = 1; drive(k, 'value', None, KT, ys)

# 硬点标记（方便量杆长）
for k, b in dict(LCA_F='chassis', LCA_R='chassis', UCA_F='chassis', UCA_R='chassis', TI='chassis', DT='chassis', LBJ='knuckle', UBJ='knuckle', TO='knuckle', WC='knuckle', DL='lca').items():
    e = bpy.data.objects.new('硬点_'+k, None); e.empty_display_type = 'SPHERE'; e.empty_display_size = .008; e.parent = bodies[b]; e.location = (S.h[k]-PIV[b])*MM; ctl_col.objects.link(e); e.hide_render = True
for b in bodies.values(): b.hide_set(False); b.empty_display_size = .001

# ---------- 动画：空格播放一个上跳/下落循环 ----------
scn.frame_start, scn.frame_end = 1, 120; scn.render.fps = 30
for fr in range(1, 122, 5): ctrl['bump_mm'] = float(80*np.sin(2*np.pi*(fr-1)/120)); ctrl.keyframe_insert(PROP, frame=fr)
scn.frame_set(1)

# ---------- 场景：摄影棚 ----------
def area(name, loc, tgt, size, power, col=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = col; o = bpy.data.objects.new(name, l); o.location = loc; d = Matrix.Identity(3); import mathutils
    o.rotation_euler = (mathutils.Vector(tgt)-mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); ctl_col.objects.link(o); return o
area('主光', (1.6, 2.0, 2.2), (0, .55, .35), 1.2, 80, (1, .97, .93)); area('轮廓光', (-1.9, .9, 1.5), (0, .55, .35), .9, 55, (.88, .94, 1)); area('补光', (1.2, -.9, 1.0), (0, .45, .4), 1.4, 48)
wd = bpy.data.worlds.new('棚'); scn.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.55, .6, .67, 1); bg.inputs[1].default_value = .38
pr = [(-2.6, -.32)]+[(3.2+1.6*np.sin(t), -.32+1.6*(1-np.cos(t))) for t in np.linspace(0, np.pi/2, 24)]+[(4.8, 6.)]
def sweep_floor():      # 无缝背景：地面 + 圆弧 + 墙，绕竖轴回转
    V, F, n = [(0, .4, -.32)], [], 96; rs = pr[1:]
    for r_, z_ in rs: V += [(r_*np.cos(2*np.pi*k/n), r_*np.sin(2*np.pi*k/n)+.4, z_) for k in range(n)]
    F += [(0, 1+k, 1+(k+1) % n) for k in range(n)]
    for i in range(len(rs)-1): F += [(1+i*n+k, 1+(i+1)*n+k, 1+(i+1)*n+(k+1) % n, 1+i*n+(k+1) % n) for k in range(n)]
    return np.array(V)*1000, F
fv, ff = sweep_floor(); ob = to_obj('地面', fv, ff, 'floor', 'chassis', 'floor', None, 60)
def cam(name, loc, tgt, lens):
    import mathutils
    c = bpy.data.cameras.new(name); c.lens = lens; c.clip_start = .02; o = bpy.data.objects.new(name, c); o.location = loc; o.rotation_euler = (mathutils.Vector(tgt)-mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); ctl_col.objects.link(o); return o
c1 = cam('相机_内侧前', (1.26, -.46, .86), (-.02, .56, .30), 44); cam('相机_外侧', (1.2, 2.15, .75), (0, .6, .28), 47); cam('相机_正前', (2.4, .52, .34), (0, .54, .28), 66); scn.camera = c1
scn.render.engine = 'CYCLES'; scn.cycles.samples = 96; scn.cycles.use_denoising = True; scn.render.resolution_x, scn.render.resolution_y = 1280, 800; scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Medium High Contrast'
for o in bpy.data.objects: o.select_set(False)
ctrl.select_set(True); bpy.context.view_layer.objects.active = ctrl
for scr in bpy.data.screens:        # 打开即为材质预览、对准模型、侧栏展开
    for ar in scr.areas:
        if ar.type == 'VIEW_3D':
            sp = ar.spaces.active; sp.shading.type = 'MATERIAL'; sp.clip_start = .01; sp.show_region_ui = True; r3 = sp.region_3d; r3.view_location = (0, .56, .30); r3.view_distance = 2.1; r3.view_rotation = c1.rotation_euler.to_quaternion()
txt = bpy.data.texts.new('使用说明'); txt.write('选中「跳动控制」，在 3D 视图按 N > 条目 > 属性，拖动 bump_mm（-80 ~ +80 mm，上跳为正）。\n空格播放一个完整跳动循环。播放动画会覆盖手动拖动的值；想长期固定某个值，先删掉 bump_mm 的关键帧。\n')
blend = os.path.join(OUT, 'double_wishbone.blend'); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True); print('已保存', blend, '%.1f MB' % (os.path.getsize(blend)/1e6), '%.1fs' % (time.time()-t0))
