# -*- coding: utf-8 -*-
"""
超声波流量计教学模型（原创通用造型，不对应任何厂家具体产品）
- U 形 PFA 检测器：直测量管 + 两端压电换能器。端块里有真的流道：液体出测量管后绕过换能器鼻端，再从下面的接口流走
- 变换器：DIN 导轨盒，正面 LCD + 4 个 LED + 按键，上下两排接线端子
- 配管：3/8" PFA 管、扩口螺母、手动隔膜阀、管夹，全部装在一块 PVC 背板上
网页按名字找的件列在 KEEP 里；其余不动的件最后合并成一个 Static
运行：blender -b -P build_flowmeter.py [-- --no-render]  或   python build_flowmeter.py（需 pip install bpy）
输出：../model/flowmeter.glb  与  ../model/preview.png
单位：米，Blender Z 轴朝上，测量管沿 X 轴，流向 +X
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "..", "model")
os.makedirs(OUT_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------- 材质 ----------------
def mat(name, color, rough=0.5, metal=0.0, alpha=1.0, emit=None, trans=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if "Transmission Weight" in b.inputs:
        b.inputs["Transmission Weight"].default_value = trans
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = 1.0
    return m

M_PFA   = mat("PFA_Milky",   (0.80, 0.82, 0.80), rough=0.38)
M_TUBE  = mat("PFA_Clear",   (0.85, 0.92, 0.95), rough=0.08, alpha=0.35)
M_FLUID = mat("Fluid",       (0.25, 0.58, 0.85), rough=0.05, alpha=0.35)
M_CAP   = mat("Transducer_Cap", (0.030, 0.034, 0.040), rough=0.48)
M_PZT   = mat("PZT_Ceramic", (0.85, 0.45, 0.12), rough=0.4)
M_NUT   = mat("PFA_Nut",     (0.62, 0.68, 0.70), rough=0.42)
M_STEEL = mat("SUS304",      (0.56, 0.57, 0.59), rough=0.36, metal=1.0)
M_SCREW = mat("Screw",       (0.62, 0.62, 0.63), rough=0.25, metal=1.0)
M_BOARD = mat("PVC_Board",   (0.19, 0.23, 0.27), rough=0.62)
M_CASE  = mat("Case_Gray",   (0.50, 0.52, 0.53), rough=0.55)
M_CASE2 = mat("Case_Dark",   (0.10, 0.115, 0.13), rough=0.55)
M_PANEL = mat("Panel_Dark",  (0.022, 0.028, 0.036), rough=0.35)
M_LCD   = mat("LCD",         (0.55, 0.66, 0.50), rough=0.3, emit=(0.10, 0.14, 0.09))
M_LEDR  = mat("LED_Red",     (0.45, 0.05, 0.05), rough=0.2)
M_LEDG  = mat("LED_Green",   (0.05, 0.40, 0.08), rough=0.2)
M_LEDY  = mat("LED_Amber",   (0.50, 0.32, 0.03), rough=0.2)
M_BTN   = mat("Button",      (0.16, 0.19, 0.22), rough=0.55)
M_TERM  = mat("Terminal_Green", (0.02, 0.22, 0.09), rough=0.5)
M_CABLE = mat("Cable",       (0.020, 0.022, 0.026), rough=0.5)
M_WHEEL = mat("Handwheel_Blue", (0.02, 0.12, 0.38), rough=0.42)
M_RAIL  = mat("DIN_Rail",    (0.60, 0.60, 0.58), rough=0.32, metal=1.0)
M_INK   = mat("Print_White", (0.85, 0.88, 0.90), rough=0.7)
M_INKD  = mat("Print_Dark",  (0.03, 0.04, 0.05), rough=0.7)
M_TAG_A = mat("Tag_Green",   (0.02, 0.36, 0.12), rough=0.55)
M_TAG_B = mat("Tag_Orange",  (0.80, 0.22, 0.02), rough=0.55)

def assign(obj, m):
    obj.data.materials.clear()
    obj.data.materials.append(m)
    return obj

KEEP = {"MeasureTube", "PFABody", "Piezo_A", "Piezo_B", "LCD", "LED_H", "LED_L", "LED_ERR", "LED_PULSE",
        "ValveHandle", "Pipe_In", "Pipe_Out", "Fluid"}
mm = 0.001

# ---------------- 造型工具（尺寸参数都用 mm，内部换成 m） ----------------
def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o

def smooth(o, angle=32, weighted=True):
    """按角度分软硬边，再按面积加权法线：倒角发亮，大平面保持平。"""
    me = o.data
    for p in me.polygons: p.use_smooth = True
    activate(o)
    if hasattr(me, "use_auto_smooth"):                 # Blender 4.0 及以前
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(angle)
    else:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    if weighted:
        w = o.modifiers.new("wn", 'WEIGHTED_NORMAL'); w.keep_sharp = True
    for mod in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

def new(name, verts, faces, m, loc=(0, 0, 0), angle=32):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    o.location = [c * mm for c in loc]
    me.materials.append(m)
    return smooth(o, angle) if angle else o

def orient(a, u, v, axis):
    """沿 axis 的坐标 a + 截面坐标 (u, v) → 世界方向"""
    s = -1 if axis[0] == '-' else 1
    return {'X': (s * a, u, v), 'Y': (u, s * a, v), 'Z': (u, v, s * a)}[axis[-1]]

def fillet(pts):
    """折线上的点写成 (a, r, 圆角半径) 就倒圆"""
    out = []
    for i, p in enumerate(pts):
        if len(p) == 2: out.append(p); continue
        P, A, B = Vector(p[:2]), Vector(pts[i - 1][:2]), Vector(pts[(i + 1) % len(pts)][:2])
        d1, d2 = (A - P), (B - P); f = min(p[2], d1.length * 0.49, d2.length * 0.49)
        s, e = P + d1.normalized() * f, P + d2.normalized() * f
        for k in range(5):
            t = k / 4; out.append(tuple(s * (1 - t) ** 2 + P * 2 * t * (1 - t) + e * t * t))
    return out

def lathe(name, prof, loc, axis, m, seg=56, closed=False, angle=32):
    """回转体：prof = [(沿轴位置, 半径[, 圆角])]；closed=True 时截面首尾相接（空心件）"""
    pr = fillet(prof); n = len(pr); V, F = [], []
    for a, r in pr:
        for k in range(seg):
            t = 2 * math.pi * k / seg
            V.append([c * mm for c in orient(a, r * math.cos(t), r * math.sin(t), axis)])
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(seg):
            q = (k + 1) % seg; F.append((i * seg + k, i * seg + q, j * seg + q, j * seg + k))
    me_ok = new(name, V, F, m, loc, 0)
    bm = bmesh.new(); bm.from_mesh(me_ok.data)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-8, edges=bm.edges); bm.to_mesh(me_ok.data); bm.free()
    return smooth(me_ok, angle) if angle else me_ok

def stack(name, outline, layers, loc, axis, m, angle=32):
    """同一个轮廓按 layers = [(沿轴位置, 缩放)] 叠起来：六角、花键握把、压铸倒角"""
    n = len(outline); V, F = [], []
    for a, s in layers:
        V += [[c * mm for c in orient(a, u * s, v * s, axis)] for u, v in outline]
    for i in range(len(layers) - 1):
        for k in range(n):
            q = (k + 1) % n; F.append((i * n + k, i * n + q, (i + 1) * n + q, (i + 1) * n + k))
    F += [tuple(range(n)), tuple(range((len(layers) - 1) * n, len(layers) * n))]
    return new(name, V, F, m, loc, angle)

def ngon(r, n, rot=0.0):
    return [(r * math.cos(rot + 2 * math.pi * k / n), r * math.sin(rot + 2 * math.pi * k / n)) for k in range(n)]

def ribbed(r0, r1, n):
    """一圈防滑筋的轮廓：r0 谷、r1 峰"""
    out = []
    for i in range(n):
        for f, r in ((0.0, r0), (0.38, r0), (0.52, r1), (0.86, r1)):
            t = 2 * math.pi * (i + f) / n; out.append((r * math.cos(t), r * math.sin(t)))
    return out

def rbox(name, size, loc, m, bev=1.0, seg=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=[s * mm for s in size], verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev * mm, segments=seg, profile=0.5, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    o.location = [c * mm for c in loc]; me.materials.append(m)
    return smooth(o, 40)

def boolean(a, b, op):
    mod = a.modifiers.new("b", 'BOOLEAN'); mod.operation = op; mod.solver = 'EXACT'; mod.object = b
    activate(a); bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(b, do_unlink=True)
    return a

def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); objs[0].name = name
    return objs[0]

def pipe(name, pts, r, m, res=10):
    """圆管：每个拐点按 AUTO 手柄走顺"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = r * mm; cu.bevel_resolution = 6; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = [c * mm for c in p]; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cu); scene.collection.objects.link(o)
    cu.materials.append(m); activate(o); bpy.ops.object.convert(target='MESH')
    return smooth(bpy.context.active_object, 60, False)

def bend(a, corner, b, R, n=9):
    """两段直管之间的圆弧弯（四分之一圆），返回一串点"""
    A, C, B = Vector(a), Vector(corner), Vector(b)
    d1, d2 = (A - C).normalized(), (B - C).normalized(); O = C + (d1 + d2) * R
    return [tuple(O - d2 * R * math.cos(t) - d1 * R * math.sin(t)) for t in [math.pi / 2 * i / (n - 1) for i in range(n)]]

def text(name, s, size, loc, m, align='CENTER'):
    """正面（朝 -Y）的印刷字"""
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size * mm; cu.resolution_u = 3
    cu.align_x = align; cu.align_y = 'CENTER'
    o = bpy.data.objects.new(name, cu); scene.collection.objects.link(o)
    o.location = [c * mm for c in loc]; o.rotation_euler = (math.pi / 2, 0, 0); cu.materials.append(m)
    activate(o); bpy.ops.object.convert(target='MESH')
    return bpy.context.active_object

def screw(loc, axis='-Y', r=3.4, h=2.6):
    """内六角圆头螺钉：头上有真的六角坑"""
    x = r * 0.5
    head = stack("Screw", ngon(r, 28), [(-0.5, 1), (h * 0.55, 1), (h * 0.85, 0.93), (h, 0.78)], loc, axis, M_SCREW)
    return [head, stack("Socket", ngon(x, 6), [(h * 0.5, 1), (h + 0.03, 1)], loc, axis, M_CABLE, 0)]

def rrect(w, h, r, n=5):
    out = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n + 1):
            t = math.radians(a0 + 90 * k / n); out.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return out

# ---------------- 检测器（PFA 一体成型） ----------------
# 声程 100 mm：两个换能器鼻端的端面在 x = ±50；测量管内径 8 mm（和 src/main.js 的 LP、RIN 一致）
R_IN, R_OUT = 4.0, 7.2
lathe("MeasureTube", [(-46, R_IN), (46, R_IN), (46, R_OUT), (-46, R_OUT)], (0, 0, 0), 'X', M_TUBE, 64, closed=True)

THREAD = [(-0.6 + k * 0.6, 8.5 + (0.9 if k % 4 in (1, 2) else 0)) for k in range(1, 26)]   # 接口外螺纹
halves, fluid = [], []
for sgn in (-1, 1):
    ax = 'X' if sgn > 0 else '-X'
    # 端块：腔室 r 11，换能器鼻端 r 5.4 伸进腔室，鼻端壁厚 0.7；液体从鼻端四周绕过去
    blk = lathe("PFABody", [(50, 0), (50, 5.4, 0.8), (71, 5.4), (71, 11, 2), (48, 11, 1.5), (48, 4), (46, 4), (46, R_OUT),
                            (47.5, R_OUT, 1), (49, 16.8, 2.5), (74, 16.8, 1), (74, 15), (80, 15), (80, 4.3), (50.7, 4.3), (50.7, 0)],
                (0, 0, 0), ax, M_PFA, 72, angle=0)
    x = 62 * sgn
    boss = lathe("boss", [(12.5, 0), (12.5, 10.2), (19, 10.2, 2), (21, 8.5, 1), (32, 8.5)] + [(32 + a, r) for a, r in THREAD] +
                 [(47.5, 8.5), (52, 6.6), (52, 0)], (x, 0, 0), '-Z', M_PFA, 48, angle=0)
    foot = rbox("foot", (22, 17, 13), (x, 20, 0), M_PFA, 1.2)
    boolean(blk, boss, 'UNION'); boolean(blk, foot, 'UNION')
    boolean(blk, lathe("bore", [(9.5, 0), (9.5, R_IN), (60, R_IN), (60, 0)], (x, 0, 0), '-Z', M_PFA, 40, angle=0), 'DIFFERENCE')
    halves.append(blk)
    # 腔室里的液体
    fluid.append(lathe("Fluid", [(48.1, 0), (48.1, 10.8), (70.8, 10.8), (70.8, 5.6), (49.9, 5.6), (49.9, 0)], (0, 0, 0), ax, M_FLUID, 48))
    # 换能器：压电片贴在鼻端里面，外面是带防滑筋的压盖
    side = "A" if sgn < 0 else "B"
    lathe(f"Piezo_{side}", [(50.7, 0), (50.7, 3.9), (52.3, 3.9), (52.3, 0)], (0, 0, 0), ax, M_PZT, 48)
    lathe("Backing", [(52.3, 0), (52.3, 3.6), (66, 3.6, 0.6), (66, 0)], (0, 0, 0), ax, M_CAP, 32)
    for dy in (-1.2, 1.2):
        pipe("Lead", [(sgn * 66, dy, 0), (sgn * 74, dy * 1.4, 0.8), (sgn * 82, dy * 0.6, 0)], 0.5, M_TAG_B if dy > 0 else M_CABLE, 4)
    lathe("CapRing", [(75.2, 14.6), (75.2, 17.4, 0.6), (78.6, 17.4, 0.6), (78.6, 14.6)], (0, 0, 0), ax, M_STEEL, 64, closed=True)
    stack("Cap", ribbed(15.2, 16.2, 26), [(78.8, 0.95), (79.8, 1), (93, 1), (94.5, 0.95)], (0, 0, 0), ax, M_CAP)
    lathe("CapNose", [(94, 0), (94, 14.2), (97.5, 12.4, 1.2), (99.5, 8, 1), (99.5, 0)], (0, 0, 0), ax, M_CAP)
    lathe("CapTag", [(96.0, 13.35), (97.2, 12.72), (97.4, 12.95), (96.2, 13.6)], (0, 0, 0), ax, M_TAG_A if sgn < 0 else M_TAG_B, closed=True)
    stack("GlandHex", ngon(7.4, 6), [(99, 0.93), (99.8, 1), (103.4, 1), (104.2, 0.93)], (0, 0, 0), ax, M_CAP, 25)
    lathe("GlandDome", [(104, 0), (104, 6.2), (107.5, 6.0, 2), (109.5, 4, 1), (109.5, 0)], (0, 0, 0), ax, M_CAP)
    lathe("Boot", [(109, 0), (109, 3.9)] + [(110 + k, 3.8 - k * 0.09 - (0.5 if k % 2 else 0)) for k in range(11)] + [(121, 2.6), (121, 0)], (0, 0, 0), ax, M_CABLE, 28)
    # 扩口螺母
    stack("Nut", ribbed(11.0, 11.9, 18), [(47.5, 0.94), (48.5, 1), (60, 1), (61, 0.95)], (x, 0, 0), '-Z', M_NUT)
    lathe("NutTail", [(60.5, 0), (60.5, 10.4), (65, 9.2, 1.5), (68, 6.2, 1), (68, 0)], (x, 0, 0), '-Z', M_NUT)
body = join("PFABody", halves)
smooth(body, 30)

# ---------------- 配管 ----------------
R_PIPE, R_BORE, ZP = 4.76, 3.2, -112.0
IN = [(-62, 0, -60), (-62, 0, -72)] + bend((-62, 0, -60), (-62, 0, ZP), (-140, 0, ZP), 26) + [(-120, 0, ZP), (-146, 0, ZP)]
IN2 = [(-194, 0, ZP), (-215, 0, ZP), (-246, 0, ZP)]
OUT = [(62, 0, -60), (62, 0, -72)] + bend((62, 0, -60), (62, 0, ZP), (140, 0, ZP), 26) + [(140, 0, ZP), (220, 0, ZP), (322, 0, ZP)]
join("Pipe_In", [pipe("Pipe_In", IN, R_PIPE, M_TUBE, 6), pipe("p2", IN2, R_PIPE, M_TUBE, 4)])
pipe("Pipe_Out", OUT, R_PIPE, M_TUBE, 6)
fluid += [pipe("f1", [(-62, 0, -10.8), (-62, 0, -40)] + IN, R_BORE, M_FLUID, 6), pipe("f2", IN2, R_BORE, M_FLUID, 4),
          pipe("f3", [(62, 0, -10.8), (62, 0, -40)] + OUT, R_BORE, M_FLUID, 6)]
join("Fluid", fluid)

# ---------------- 手动隔膜阀（网页里转手轮 = 改流量） ----------------
VX, VZ = -170.0, ZP
rbox("ValveBody", (27, 27, 22), (VX, 0, VZ), M_PFA, 3)
for s, ax in ((-1, '-X'), (1, 'X')):
    lathe("ValveEnd", [(12, 0), (12, 8.8, 0.5), (16, 8.8), (16, 7.6), (19, 7.6), (19, 0)], (VX, 0, VZ), ax, M_PFA)
    stack("ValveNut", ribbed(9.6, 10.4, 16), [(16.5, 0.94), (17.3, 1), (24, 1), (25, 0.95)], (VX, 0, VZ), ax, M_NUT)
    lathe("ValveNutTail", [(24.5, 0), (24.5, 9.2), (28, 8, 1.2), (30, 5.6), (30, 0)], (VX, 0, VZ), ax, M_NUT)
stack("BonnetPlate", rrect(29, 29, 4), [(11, 0.97), (11.8, 1), (16, 1), (17, 0.96)], (VX, 0, VZ), 'Z', M_CASE2)
for sx in (-1, 1):
    for sy in (-1, 1): screw((VX + sx * 10.7, sy * 10.7, VZ + 17), 'Z', 2.3, 1.8)
lathe("Bonnet", [(16, 0), (16, 9.5), (19, 9.5, 1), (20, 8.2, 0.5), (27, 7.6, 1.5), (28.5, 5), (28.5, 0)], (VX, 0, VZ), 'Z', M_PFA)
lathe("Stem", [(28, 0), (28, 2.6), (33, 2.6), (33, 0)], (VX, 0, VZ), 'Z', M_STEEL)
# 手轮：八瓣握把 + 一条白色指示线，转了多少一眼看得出来
lobes = []
for k in range(128):
    t = 2 * math.pi * k / 128; r = 15.6 + 1.5 * max(-0.55, math.cos(8 * t)); lobes.append((r * math.cos(t), r * math.sin(t)))
hub = stack("ValveHandle", lobes, [(32, 0.90), (33.4, 0.985), (35, 1), (41, 1), (42.6, 0.985), (43.8, 0.92)], (VX, 0, VZ), 'Z', M_WHEEL)
top = lathe("HandleTop", [(43.7, 0), (43.7, 9.5), (44.6, 9.2, 0.4), (44.6, 7), (44.0, 6.4), (44.0, 0)], (VX, 0, VZ), 'Z', M_WHEEL)
mark = rbox("HandleMark", (6.2, 1.5, 0.5), (VX + 11.9, 0, VZ + 43.8), M_INK, 0.1, 1)
join("ValveHandle", [hub, top, mark])

# ---------------- 背板、安装板、管夹 ----------------
YB = 36.0     # 背板正面
rbox("BackBoard", (522, 8, 262), (38, YB + 4, -27), M_BOARD, 1.5)
for x in (-209, 285):
    for z in (-144, 90): screw((x, YB, z), '-Y', 4.2, 3)
plate = stack("BasePlate", rrect(236, 74, 6), [(0, 0.998), (0.3, 1), (2.7, 1), (3, 0.998)], (0, 31.5, 0), '-Y', M_STEEL)
for x in (-108, 108):
    for z in (-28, 28):
        screw((x, 28.5, z)); lathe("Spacer", [(0, 0), (0, 4), (4.6, 4), (4.6, 0)], (x, YB, z), '-Y', M_STEEL, 24)
for x in (-62, 62):      # 压住检测器固定脚的压板
    for dz in (-1, 1):
        rbox("Clamp", (16, 5, 7), (x, 25.8, dz * 10.8), M_STEEL, 0.8); screw((x, 23.3, dz * 11), '-Y', 2.6, 2)
for x in (-95, 105, 262):            # 管夹：立柱 + 抱箍
    rbox("ClipPost", (11, YB - 4.5, 9), (x, 4 + (YB - 4.5) / 2, ZP), M_CASE2, 1)
    lathe("ClipRing", [(-5.5, 4.9), (5.5, 4.9), (5.5, 7.6, 0.8), (-5.5, 7.6, 0.8)], (x, 0, ZP), 'X', M_CASE2, 40, closed=True)
rbox("ValvePost", (18, YB - 12, 16), (VX, 12 + (YB - 12) / 2, VZ), M_CASE2, 1.2)

# ---------------- 变换器（DIN 导轨盒，中间高两头低） ----------------
CX = 205.0
# 35 mm 帽形导轨
hat = [(-17.5, 0), (-12.5, 0), (-12.5, 6.5), (12.5, 6.5), (12.5, 0), (17.5, 0), (17.5, 1), (13.5, 1), (13.5, 7.5), (-13.5, 7.5), (-13.5, 1), (-17.5, 1)]
V = [(xx * mm, (YB - 7.5 + y) * mm, z * mm) for xx in (CX - 60, CX + 62) for z, y in hat]; n = len(hat)
new("DINRail", V, [(k, (k + 1) % n, (k + 1) % n + n, k + n) for k in range(n)] + [tuple(range(n)), tuple(range(n, 2 * n))], M_RAIL, angle=30)
for x in (CX - 52, CX - 41, CX + 41, CX + 52):
    stack("RailSlot", rrect(8, 4.6, 2.2), [(0, 1), (0.08, 1)], (x, YB - 1.0, 0), '-Y', M_PANEL, 0)
rbox("CaseBase", (56, 36, 104), (CX, 10, 2), M_CASE, 1.8)              # y -8 .. 28
rbox("CaseSeam", (56.3, 0.7, 104.3), (CX, 4, 2), M_CASE2, 0)
rbox("CaseNose", (56, 20, 76), (CX, -15, 2.5), M_CASE, 2.2)            # y -25 .. -5
for s in (-1, 1):
    for k in range(7):
        rbox("Vent", (0.5, 14, 2.0), (CX + s * 27.95, 15, -26 + k * 9), M_PANEL, 0)
rbox("RailClip", (14, 5, 6), (CX, 27, -53), M_CASE2, 0.8)
stack("FrontPanel", rrect(51, 71, 2.5), [(0, 1), (0.8, 1), (1.0, 0.995)], (CX, -24.9, 2.5), '-Y', M_PANEL)   # 正面 y = -25.9
frame = stack("LCDFrame", rrect(48, 32, 1.6), [(0, 1), (0.7, 1), (1.1, 0.985)], (CX, -25.8, 20), '-Y', M_CASE2)
# LCD：web 端会把它换成 canvas 动态贴图
bpy.ops.mesh.primitive_plane_add(size=1, location=(CX * mm, -0.02696, 0.020), rotation=(math.pi/2, 0, 0))
lcd = bpy.context.active_object; lcd.name = "LCD"; lcd.scale = (0.044, 0.028, 1)
bpy.ops.object.transform_apply(scale=True); assign(lcd, M_LCD)
# 4 个 LED：上限报警 / 下限报警 / 错误 / 脉冲
for i, (nm, m, s) in enumerate((("LED_H", M_LEDR, "HI"), ("LED_L", M_LEDY, "LO"), ("LED_ERR", M_LEDR, "ERR"), ("LED_PULSE", M_LEDG, "PULSE"))):
    x = CX - 16.5 + i * 11
    lathe("LEDBezel", [(0, 1.9), (0, 2.9), (0.7, 2.7, 0.3), (0.7, 1.9)], (x, -25.8, -5), '-Y', M_CASE2, 32, closed=True)
    lathe(nm, [(0, 0), (0, 1.9), (0.6, 1.9, 0.4), (1.5, 1.0, 0.5), (1.7, 0)], (x, -25.8, -5), '-Y', m, 28)
    text("LEDText", s, 2.7, (x, -25.95, -10.4), M_INK)
for i, s in enumerate(("SET", "", "")):
    x = CX - 14 + i * 14
    stack(f"Button_{i}", rrect(11, 8, 2), [(0, 1), (0.9, 1), (1.5, 0.93)], (x, -25.8, -20), '-Y', M_BTN)
    if s: text("BtnText", s, 3.2, (x, -27.36, -20), M_INK)
    else: stack("BtnArrow", ngon(2.1, 3, math.pi / 2 * (1 if i == 1 else -1)), [(0, 1), (0.06, 1)], (x, -27.32, -20 - (0.4 if i == 1 else -0.4)), '-Y', M_INK, 0)
text("Brand", "ULTRASONIC FLOW MONITOR", 2.35, (CX, -25.95, -29.5), M_INK)
# 上下两排端子：绿色插拔端子，每位一颗一字螺钉和一个进线口
for zc, sg in ((47.5, 1), (-43.0, -1)):
    rbox("Terminal", (50, 13, 11.5), (CX, -13, zc), M_TERM, 0.6, 2)
    for k in range(8):
        x = CX - 21 + k * 6
        lathe("TermScrew", [(-0.6, 0), (-0.6, 1.9), (0.25, 1.9, 0.2), (0.25, 0)], (x, -19.5, zc), '-Y', M_SCREW, 20)
        rbox("TermSlot", (3.0, 0.5, 0.6), (x, -19.62, zc), M_CABLE, 0)
        rbox("TermHole", (3.6, 4.6, 0.3), (x, -13, zc + sg * 5.7), M_PANEL, 0)

# ---------------- 电缆 ----------------
# 换能器 → 变换器上排端子；线头分成两芯，一根色环标 A / B
def lead(x0, z0, x1, z1, tag):
    for dx, m in ((-3, M_CABLE), (3, M_INK)):
        pipe("Core", [(x0, -13, z0), (x0 + (x1 + dx - x0) * 0.6, -13, (z0 + z1) / 2), (x1 + dx, -13, z1)], 0.9, m, 5)
    lathe("Sleeve", [(-1, 0), (-1, 3.1), (6, 3.1, 0.8), (6, 0)], (x0, -13, z0), 'Z', tag, 24)
pipe("Cable_A", [(-116, 0, 0), (-134, 0, 5), (-146, 6, 34), (-120, 12, 68), (-60, 14, 80), (60, 14, 82), (140, 6, 83), (176, -9, 80), (187, -13, 66)], 2.5, M_CABLE)
pipe("Cable_B", [(116, 0, 0), (132, 0, 4), (146, 0, 26), (158, -2, 62), (180, -8, 88), (203, -13, 84), (208, -13, 66)], 2.5, M_CABLE)
lead(187, 62, 187, 52.5, M_TAG_A); lead(208, 62, 208, 52.5, M_TAG_B)
for x in (-60, 60):                     # 背板上的线卡
    rbox("CableClip", (9, 20, 4), (x, 27, 85.5 if x > 0 else 84), M_CASE2, 0.8)
    lathe("CableClipRing", [(-4, 2.4), (4, 2.4), (4, 4.6, 0.6), (-4, 4.6, 0.6)], (x, 14, 82 if x > 0 else 80), 'X', M_CASE2, 28, closed=True)
for k, m in enumerate((M_TAG_B, M_INK, M_CABLE, M_TAG_A)):    # 输出：四根芯线并成一根去 PLC
    pipe("OutCore", [(CX - 9 + 6 * k, -13, -48.5), (CX - 9 + 6 * k, -13, -53), (CX + (k - 1.5) * 1.6, -13, -62)], 0.9, m, 5)
pipe("Cable_Out", [(CX, -13, -60), (CX + 1, -13, -70), (CX + 18, -10, -86), (CX + 60, -6, -90), (322, -6, -90)], 3.0, M_CABLE)
lathe("SleeveOut", [(0, 0), (0, 3.7, 0.6), (8, 3.7, 0.6), (8, 0)], (CX, -13, -60), '-Z', M_CASE2, 24)

# 不动的件按材质合并，网页少很多次绘制
rest = [o for o in scene.collection.objects if o.type == 'MESH' and o.name not in KEEP]
for o in rest: o.data = o.data.copy() if o.data.users > 1 else o.data
join("Static", rest)
missing = [k for k in KEEP if k not in scene.objects]
assert not missing, missing
print("三角面", sum(len(p.vertices) - 2 for o in scene.objects for p in o.data.polygons), "物体", len(scene.objects))

# ---------------- 导出 GLB ----------------
glb = os.path.join(OUT_DIR, "flowmeter.glb")
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_apply=True, export_yup=True)
print("GLB:", glb, os.path.getsize(glb), "bytes")

# ---------------- 预览渲染 ----------------
if "--no-render" not in sys.argv:
    world = bpy.data.worlds.new("W"); scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.80, 0.86, 0.95, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.45
    for loc, e, size in (((-0.45, -0.75, 0.70), 16, 0.35), ((0.75, -0.60, 0.10), 5, 0.6)):
        bpy.ops.object.light_add(type='AREA', location=loc)
        lt = bpy.context.active_object; lt.data.energy = e; lt.data.size = size
        lt.rotation_euler = (Vector((0.03, 0, -0.03)) - lt.location).to_track_quat('-Z', 'Y').to_euler()
    b = scene.objects["PFABody"].data.materials[0].node_tree.nodes["Principled BSDF"]
    b.inputs["Alpha"].default_value = 0.55              # 预览图里让本体半透，看得见流道
    bpy.ops.object.camera_add(location=(-0.10, -0.92, 0.20))
    cam = bpy.context.active_object; scene.camera = cam
    cam.rotation_euler = (Vector((0.036, 0, -0.026)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 57
    scene.view_settings.view_transform = 'Standard'
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 48; scene.cycles.max_bounces = 5
    scene.cycles.use_denoising = False                  # 有的 Blender 没编进降噪器，直接多采样
    scene.render.resolution_x, scene.render.resolution_y = 900, 560
    scene.render.filepath = os.path.join(OUT_DIR, "preview.png")
    bpy.ops.render.render(write_still=True)
    print("PNG:", scene.render.filepath)
