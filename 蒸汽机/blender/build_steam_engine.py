"""
蒸汽机美术模型 —— Blender 程序化建模脚本
==========================================
用法（命令行，后台运行）：
    blender --background --factory-startup --python build_steam_engine.py

输出（写到本脚本上一级目录）：
    model/steam_engine.glb      glTF 模型（web/build.mjs 打包进网页）
    blender/steam_engine.blend  Blender 工程文件（只留在本机，不进仓库）
    preview/blender.jpg         EEVEE 预览渲染

坐标约定（Blender, Z 轴向上，单位米）：
    曲轴轴线沿 Y，位于 (0, y, H)；活塞行程线沿 X，位于 z=H, y=0；
    气缸在 -X 一侧，飞轮在 +Y 一侧，锅炉在 -Y 一侧。
动画部件以独立物体导出，原点放在各自的转轴/铰点：
    Crankshaft（曲轴+飞轮）、ConRod（连杆）、Crosshead（十字头+活塞杆）、
    Governor（离心调速器）、GaugeNeedle（压力表指针）
"""
import bpy
import bmesh
import os
import math
from math import pi, sin, cos, radians
from mathutils import Matrix, Vector, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODEL_DIR = os.path.join(ROOT, "model")
os.makedirs(MODEL_DIR, exist_ok=True)

# ---------------------------------------------------------------- 主要尺寸
H = 1.30          # 曲轴中心高度
R = 0.30          # 曲柄半径（行程 0.6m）
L = 1.40          # 连杆长度
X_CH0 = R - L     # θ=0 时十字头销 X 坐标
CYL_X = -2.70     # 气缸中心 X
FLY_Y = 0.65      # 飞轮中心 Y
GOV = (-1.55, -0.32)       # 调速器立柱位置
BOILER = (-2.70, -2.30)    # 锅炉中心
GAUGE_C = (CYL_X, 0.285, 2.20)  # 压力表盘中心

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COLL = scene.collection

# ---------------------------------------------------------------- 材质
def _set(node, name, value):
    try:
        node.inputs[name].default_value = value
    except Exception:
        pass


def make_mat(name, col, metal=0.0, rough=0.5, coat=0.0, emit=None, emit_strength=0.0,
             transmission=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = m.node_tree.nodes.get("Principled BSDF")
    _set(b, "Base Color", (*col, 1.0))
    _set(b, "Metallic", metal)
    _set(b, "Roughness", rough)
    if coat:
        _set(b, "Coat Weight", coat)
        _set(b, "Coat Roughness", 0.15)
    if emit:
        _set(b, "Emission Color", (*emit, 1.0))
        _set(b, "Emission Strength", emit_strength)
    if transmission:
        _set(b, "Transmission Weight", transmission)
        _set(b, "IOR", 1.5)
    if alpha < 1.0:
        _set(b, "Alpha", alpha)
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
    return m


BRASS = make_mat("Brass", (0.80, 0.56, 0.24), 1.0, 0.28)
COPPER = make_mat("Copper", (0.78, 0.40, 0.26), 1.0, 0.32)
STEEL = make_mat("Steel", (0.78, 0.78, 0.80), 1.0, 0.16)
IRON = make_mat("CastIron", (0.09, 0.085, 0.08), 0.75, 0.62)
GREEN = make_mat("PaintGreen", (0.035, 0.14, 0.085), 0.0, 0.40, coat=0.6)
RED = make_mat("PaintRed", (0.30, 0.025, 0.02), 0.0, 0.40, coat=0.6)
WOOD = make_mat("Wood", (0.22, 0.09, 0.035), 0.0, 0.45, coat=0.5)
STONE = make_mat("Stone", (0.19, 0.18, 0.165), 0.0, 0.90)
GLASS = make_mat("Glass", (0.95, 0.97, 1.0), 0.0, 0.05, transmission=1.0, alpha=0.25)
FACE = make_mat("GaugeFace", (0.88, 0.82, 0.66), 0.0, 0.55)
BLACK = make_mat("Black", (0.02, 0.02, 0.02), 0.3, 0.4)
FIRE = make_mat("Fire", (1.0, 0.35, 0.05), 0.0, 0.8, emit=(1.0, 0.38, 0.08), emit_strength=8.0)
LAMP = make_mat("LampGlow", (1.0, 0.75, 0.4), 0.0, 0.5, emit=(1.0, 0.72, 0.38), emit_strength=12.0)
PLATE = make_mat("Nameplate", (0.80, 0.60, 0.30), 1.0, 0.35)

# ---------------------------------------------------------------- 网格工具
def mesh_from(verts, faces, name="part", recalc=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [list(f) for f in faces])
    me.update()
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(me)
        bm.free()
    return me


def smooth(me, angle=40):
    try:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=radians(angle))
    except Exception:
        for p in me.polygons:
            p.use_smooth = True


def lathe(profile, segs=40, closed=False, sweep=2 * pi):
    """绕 Z 轴旋转 profile[(r, z), ...] 生成回转体。"""
    full = abs(sweep - 2 * pi) < 1e-6
    n_ring = segs if full else segs + 1
    verts, rings = [], []
    for r, z in profile:
        if r < 1e-7:
            verts.append((0.0, 0.0, z))
            rings.append([len(verts) - 1] * n_ring)
        else:
            base = len(verts)
            for s in range(n_ring):
                a = sweep * s / segs
                verts.append((r * cos(a), r * sin(a), z))
            rings.append(list(range(base, base + n_ring)))
    faces = []
    n = len(rings)
    pairs = [(i, i + 1) for i in range(n - 1)]
    if closed:
        pairs.append((n - 1, 0))
    for i, j in pairs:
        A, B = rings[i], rings[j]
        steps = segs
        for s in range(steps):
            t = (s + 1) % n_ring
            f = []
            for v in (A[s], A[t], B[t], B[s]):
                if v not in f:
                    f.append(v)
            if len(f) >= 3:
                faces.append(f)
    return verts, faces


def cyl_prof(r, z0, z1, b=0.008):
    b = min(b, r * 0.3, (z1 - z0) * 0.3)
    return [(0, z0), (r - b, z0), (r, z0 + b), (r, z1 - b), (r - b, z1), (0, z1)]


def ring_prof(ri, ro, z0, z1, b=0.004):
    b = min(b, (ro - ri) * 0.3, (z1 - z0) * 0.3)
    return [(ri, z0), (ro - b, z0), (ro, z0 + b), (ro, z1 - b), (ro - b, z1), (ri, z1)]


def circle_prof(cr, rr, n=12):
    return [(cr + rr * cos(2 * pi * i / n), rr * sin(2 * pi * i / n)) for i in range(n)]


def box_mesh(sx, sy, sz, bevel=0.0, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    if bevel > 0:
        try:
            bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=bevel, segments=segs,
                            profile=0.5, affect="EDGES", clamp_overlap=True)
        except TypeError:
            bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=bevel, segments=segs,
                            profile=0.5, vertex_only=False, clamp_overlap=True)
    me = bpy.data.meshes.new("box")
    bm.to_mesh(me)
    bm.free()
    return me


def sphere_mesh(r, segs=16, rings=10):
    prof = [(r * sin(pi * i / rings), -r * cos(pi * i / rings)) for i in range(rings + 1)]
    v, f = lathe(prof, segs)
    return mesh_from(v, f)


AX_X = Euler((0, pi / 2, 0))     # 局部 Z -> 世界 +X
AX_Y = Euler((-pi / 2, 0, 0))    # 局部 Z -> 世界 +Y
AX_Z = Euler((0, 0, 0))


class Group:
    """把多个零件合并为一个多材质网格物体。"""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def add(self, me, mat, loc=(0, 0, 0), rot=AX_Z, scale=(1, 1, 1), angle=40):
        if isinstance(rot, (tuple, list)):
            rot = Euler(rot)
        M = Matrix.LocRotScale(Vector(loc), rot, Vector(scale))
        me.transform(M)
        smooth(me, angle)
        if mat not in self.mats:
            self.mats.append(mat)
        idx = self.mats.index(mat)
        n0 = len(self.bm.faces)
        self.bm.from_mesh(me)
        self.bm.faces.ensure_lookup_table()
        for f in self.bm.faces[n0:]:
            f.material_index = idx
        bpy.data.meshes.remove(me)

    # 便捷方法 ------------------------------------------------------
    def lathe(self, prof, mat, loc=(0, 0, 0), rot=AX_Z, segs=40, closed=False, scale=(1, 1, 1), angle=40,
              sweep=2 * pi):
        v, f = lathe(prof, segs, closed, sweep)
        self.add(mesh_from(v, f), mat, loc, rot, scale, angle)

    def box(self, size, mat, loc, rot=AX_Z, bevel=0.01, angle=40):
        self.add(box_mesh(*size, bevel=bevel), mat, loc, rot, angle=angle)

    def sphere(self, r, mat, loc, segs=16, rings=10, scale=(1, 1, 1)):
        self.add(sphere_mesh(r, segs, rings), mat, loc, scale=scale)

    def torus(self, R_, r_, mat, loc, rot=AX_Z, segs=48, minor=12):
        self.lathe(circle_prof(R_, r_, minor), mat, loc, rot, segs=segs, closed=True, angle=60)

    def rod(self, p0, p1, r, mat, segs=24, b=0.004, prof=None):
        p0, p1 = Vector(p0), Vector(p1)
        d = p1 - p0
        length = d.length
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        pr = prof(length) if prof else cyl_prof(r, 0, length, b)
        self.lathe(pr, mat, p0, q.to_euler(), segs=segs)

    def bolt_ring(self, center, rot, ring_r, n, z, mat=STEEL, br=0.018, bh=0.02, phase=0.0):
        """在局部 XY 平面上环形排布六角螺栓（局部 Z 为朝外方向）。"""
        rot = rot if isinstance(rot, Euler) else Euler(rot)
        Rm = rot.to_matrix().to_4x4()
        for i in range(n):
            a = 2 * pi * i / n + phase
            lp = Vector((ring_r * cos(a), ring_r * sin(a), z))
            wp = Vector(center) + (Rm @ lp)
            # 六角头
            v, f = lathe(cyl_prof(br, 0, bh, 0.003), 6)
            self.add(mesh_from(v, f), mat, wp, rot, angle=30)
            # 螺柱圆顶
            v, f = lathe([(br * 0.55, bh), (br * 0.45, bh + 0.008), (0, bh + 0.011)], 8)
            self.add(mesh_from(v, f), mat, wp, rot, angle=60)

    def rivets(self, center, radius, z, n, mat, rr=0.011, phase=0.0):
        cx, cy = center
        for i in range(n):
            a = 2 * pi * i / n + phase
            self.sphere(rr, mat, (cx + radius * cos(a), cy + radius * sin(a), z), segs=8, rings=5)

    def build(self, pivot=(0, 0, 0)):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        pv = Vector(pivot)
        me.transform(Matrix.Translation(-pv))
        ob = bpy.data.objects.new(self.name, me)
        ob.location = pv
        COLL.objects.link(ob)
        return ob


# ================================================================ 静态机架 FRAME
F = Group("Frame")

# --- 石基座 + 木台面
F.box((6.8, 3.2, 0.16), STONE, (-1.0, 0.15, 0.08), bevel=0.02)
F.box((6.5, 2.9, 0.14), WOOD, (-1.0, 0.15, 0.23), bevel=0.012)
for sx in (-1, 1):  # 木台面黄铜包角线
    F.rod((-4.25, 0.15 + sx * 1.452, 0.295), (2.25, 0.15 + sx * 1.452, 0.295), 0.01, BRASS, segs=10)
for sx in (-4.252, 2.252):
    F.rod((sx, -1.3, 0.295), (sx, 1.6, 0.295), 0.01, BRASS, segs=10)

# --- 床身（铸铁、维多利亚绿漆）
F.box((4.0, 0.94, 0.06), IRON, (-1.475, 0, 0.33), bevel=0.012)
F.box((3.9, 0.84, 0.28), GREEN, (-1.475, 0, 0.46), bevel=0.03)
for sy in (-1, 1):
    F.rod((-3.40, sy * 0.423, 0.585), (0.45, sy * 0.423, 0.585), 0.011, BRASS, segs=10)
    F.rod((-3.40, sy * 0.423, 0.375), (0.45, sy * 0.423, 0.375), 0.009, BRASS, segs=10)
F.box((3.96, 0.9, 0.03), GREEN, (-1.475, 0, 0.61), bevel=0.012)
# 床身侧面嵌板 + 角铆钉
panel_x = {1: (-3.0, -0.55), -1: (-3.0, -1.8, -0.55)}
for sy, xs in panel_x.items():
    for px in xs:
        F.box((0.62, 0.012, 0.15), IRON, (px, sy * 0.422, 0.48), bevel=0.004)
        for dx in (-0.28, 0.28):
            for dz in (-0.055, 0.055):
                F.sphere(0.011, BRASS, (px + dx, sy * 0.429, 0.48 + dz), segs=8, rings=5)
# 铭牌底框（正面，铭牌本体单独导出）
F.box((1.30, 0.012, 0.20), BRASS, (-1.80, 0.423, 0.48), bevel=0.004)
for dx in (-0.6, 0.6):
    F.sphere(0.012, BRASS, (-1.80 + dx, 0.432, 0.48), segs=8, rings=5)

# --- 气缸座
F.box((0.95, 0.62, 0.42), GREEN, (CYL_X, 0, 0.61 + 0.21), bevel=0.03)
F.box((1.02, 0.68, 0.04), IRON, (CYL_X, 0, 0.63), bevel=0.01)

# --- 气缸（沿 X）
cyl_c = (CYL_X, 0, H)
F.lathe(cyl_prof(0.34, -0.45, 0.45, 0.01), WOOD, cyl_c, AX_X, segs=48)              # 木质保温包层
for off in (-0.30, 0.0, 0.30):                                                       # 黄铜箍
    F.lathe(ring_prof(0.335, 0.353, off - 0.018, off + 0.018), BRASS, cyl_c, AX_X, segs=48, closed=True)
for x0, x1 in ((-0.50, -0.43), (0.43, 0.50)):                                        # 法兰
    F.lathe(cyl_prof(0.42, x0, x1, 0.008), GREEN, cyl_c, AX_X, segs=48)
F.bolt_ring((CYL_X - 0.50, 0, H), Euler((0, -pi / 2, 0)), 0.385, 12, 0.0)           # 后法兰螺栓（朝 -X）
F.bolt_ring((CYL_X + 0.50, 0, H), AX_X, 0.385, 12, 0.0)                              # 前法兰螺栓（朝 +X）
# 后缸盖（抛光钢圆顶）
F.lathe([(0, -0.17), (0.10, -0.165), (0.22, -0.14), (0.31, -0.09), (0.36, -0.04), (0.37, 0.0), (0, 0.0)],
        STEEL, (CYL_X - 0.50, 0, H), AX_X, segs=48, angle=50)
F.lathe(cyl_prof(0.07, -0.20, -0.16, 0.01), BRASS, (CYL_X - 0.50, 0, H), AX_X, segs=24)
# 前缸盖 + 填料函
F.lathe([(0, 0), (0.37, 0), (0.37, 0.03), (0.30, 0.06), (0.16, 0.085), (0.0, 0.085)],
        STEEL, (CYL_X + 0.50, 0, H), AX_X, segs=48, angle=50)
F.lathe(cyl_prof(0.075, 0.06, 0.20), BRASS, (CYL_X + 0.50, 0, H), AX_X, segs=32)
F.lathe(cyl_prof(0.11, 0.17, 0.215), BRASS, (CYL_X + 0.50, 0, H), AX_X, segs=32)
F.bolt_ring((CYL_X + 0.715, 0, H), AX_X, 0.09, 2, 0.0, br=0.013, bh=0.015, phase=pi / 2)

# 汽室
F.box((0.70, 0.42, 0.28), GREEN, (CYL_X, 0, H + 0.46), bevel=0.025)
F.box((0.78, 0.50, 0.04), IRON, (CYL_X, 0, H + 0.62), bevel=0.012)
for i in range(5):
    for sy in (-0.21, 0.21):
        F.bolt_ring((CYL_X - 0.32 + i * 0.16, sy, H + 0.64), AX_Z, 0.0, 1, 0.0, br=0.016, bh=0.018)
# 汽室侧面检修盖
F.box((0.40, 0.02, 0.16), BRASS, (CYL_X, 0.215, H + 0.46), bevel=0.006)
F.box((0.40, 0.02, 0.16), BRASS, (CYL_X, -0.215, H + 0.46), bevel=0.006)
# 润滑油杯（汽室顶）
lub = (CYL_X - 0.25, 0.12, H + 0.64)
F.lathe([(0, 0), (0.035, 0), (0.035, 0.03), (0.025, 0.05), (0.05, 0.07), (0.055, 0.17), (0.04, 0.19),
         (0.012, 0.2), (0.015, 0.24), (0, 0.25)], BRASS, lub, segs=24, angle=50)
F.lathe(cyl_prof(0.045, 0.085, 0.155), GLASS, lub, segs=24)

# 排水旋塞
for dx in (-0.35, 0.35):
    x = CYL_X + dx
    F.rod((x, 0, H - 0.30), (x, 0, H - 0.47), 0.014, BRASS, segs=12)
    F.lathe(cyl_prof(0.026, 0, 0.04), BRASS, (x, 0, H - 0.43), segs=12)
    F.rod((x, 0, H - 0.41), (x, 0.09, H - 0.43), 0.007, STEEL, segs=8)

# --- 十字头滑道
gx0, gx1 = -2.20, -1.02
gxc, glen = (gx0 + gx1) / 2, gx1 - gx0
F.box((glen, 0.40, 0.04), STEEL, (gxc, 0, H + 0.14), bevel=0.006)
F.box((glen, 0.40, 0.04), STEEL, (gxc, 0, H - 0.14), bevel=0.006)
post_h = H + 0.16 - 0.62
for px in (-2.15, -1.07):
    for py in (-0.19, 0.19):
        F.box((0.06, 0.06, post_h), GREEN, (px, py, 0.62 + post_h / 2), bevel=0.01)
        F.bolt_ring((px, py, H + 0.16), AX_Z, 0.0, 1, 0.0, br=0.016, bh=0.016)
web_h = H - 0.16 - 0.62
F.box((glen - 0.08, 0.10, web_h), GREEN, (gxc, 0, 0.62 + web_h / 2), bevel=0.012)
F.box((glen - 0.04, 0.22, 0.03), IRON, (gxc, 0, 0.635), bevel=0.008)

# --- 主轴承座（曲柄两侧）
for sy in (-0.22, 0.22):
    ph = H - 0.12 - 0.62
    F.box((0.42, 0.12, ph), GREEN, (0, sy, 0.62 + ph / 2), bevel=0.02)
    F.box((0.36, 0.14, 0.22), BRASS, (0, sy, H), bevel=0.02)
    F.box((0.44, 0.15, 0.05), IRON, (0, sy, H + 0.12), bevel=0.012)
    for dx in (-0.17, 0.17):
        F.bolt_ring((dx, sy, H + 0.145), AX_Z, 0.0, 1, 0.0, br=0.016, bh=0.02)
    cup = (0, sy, H + 0.145)
    F.lathe([(0, 0), (0.02, 0), (0.02, 0.03), (0.04, 0.05), (0.04, 0.12), (0.03, 0.14), (0.008, 0.15),
             (0.01, 0.18), (0, 0.185)], BRASS, cup, segs=20, angle=50)
    F.lathe(cyl_prof(0.034, 0.055, 0.11), GLASS, cup, segs=20)

# 外侧轴承座（飞轮外侧，立在台面上）
oy = 1.08
ph = H - 0.12 - 0.30
F.box((0.46, 0.16, ph), GREEN, (0, oy, 0.30 + ph / 2), bevel=0.02)
F.box((0.62, 0.30, 0.05), IRON, (0, oy, 0.325), bevel=0.012)
F.box((0.36, 0.15, 0.22), BRASS, (0, oy, H), bevel=0.02)
F.box((0.44, 0.16, 0.05), IRON, (0, oy, H + 0.12), bevel=0.012)
for dx in (-0.17, 0.17):
    F.bolt_ring((dx, oy, H + 0.145), AX_Z, 0.0, 1, 0.0, br=0.016, bh=0.02)
    F.bolt_ring((dx * 1.5, oy, 0.35), AX_Z, 0.0, 1, 0.0, br=0.018, bh=0.02)

# --- 蒸汽管路：汽室 -> 节流阀 -> 弯头 -> 锅炉
px, py = CYL_X, 0.0
F.lathe(cyl_prof(0.10, 0, 0.05), BRASS, (px, py, H + 0.64), segs=24)
F.rod((px, py, H + 0.66), (px, py, 2.55), 0.06, COPPER, segs=28)
for z in (2.38,):
    F.lathe(cyl_prof(0.095, -0.025, 0.025), BRASS, (px, py, z), segs=28)
    F.bolt_ring((px, py, z + 0.025), AX_Z, 0.075, 6, 0.0, br=0.011, bh=0.012)
# 节流阀
tv = (px, py, 2.0)
F.lathe([(0, -0.14), (0.07, -0.14), (0.07, -0.11), (0.11, -0.07), (0.12, 0), (0.11, 0.07), (0.07, 0.11),
         (0.07, 0.14), (0, 0.14)], BRASS, tv, segs=32, angle=50)
F.rod((px + 0.08, py, 2.0), (px + 0.26, py, 2.0), 0.02, STEEL, segs=12)
F.lathe(cyl_prof(0.045, 0, 0.08), BRASS, (px + 0.08, py, 2.0), AX_X, segs=20)
hw = (px + 0.27, py, 2.0)
F.torus(0.13, 0.014, RED, hw, AX_X, segs=40, minor=10)
for k in range(5):
    a = 2 * pi * k / 5
    F.rod(hw, (hw[0], hw[1] + 0.13 * cos(a), hw[2] + 0.13 * sin(a)), 0.009, RED, segs=8)
F.lathe(cyl_prof(0.03, -0.02, 0.03), BRASS, hw, AX_X, segs=16)
# 弯头球 + 水平管
elbow = (px, py, 2.55)
F.sphere(0.085, COPPER, elbow, segs=24, rings=14)
F.lathe(ring_prof(0.055, 0.092, -0.12, -0.08), BRASS, elbow, segs=24, closed=True)
F.lathe(ring_prof(0.055, 0.092, -0.12, -0.08), BRASS, elbow, AX_Y, segs=24, closed=True)
F.rod(elbow, (px, BOILER[1] + 0.66, 2.55), 0.06, COPPER, segs=28)
for y in (-0.65, -1.20):
    F.lathe(cyl_prof(0.095, -0.025, 0.025), BRASS, (px, y, 2.55), AX_Y, segs=28)
    F.bolt_ring((px, y + 0.025, 2.55), AX_Y, 0.075, 6, 0.0, br=0.011, bh=0.012)
F.lathe(cyl_prof(0.12, -0.03, 0.03), BRASS, (px, BOILER[1] + 0.70, 2.55), AX_Y, segs=28)
# 压力表支管 + 表壳
F.rod((px, 0.05, GAUGE_C[2]), (px, 0.23, GAUGE_C[2]), 0.022, BRASS, segs=14)
F.lathe([(0, 0), (0.17, 0), (0.18, 0.012), (0.18, 0.05), (0.17, 0.055), (0.155, 0.055), (0.15, 0.05),
         (0.15, 0.04), (0, 0.04)], BRASS, (px, 0.23, GAUGE_C[2]), AX_Y, segs=48, angle=50)
F.torus(0.165, 0.012, BRASS, (px, 0.285, GAUGE_C[2]), AX_Y, segs=48, minor=10)

# --- 调速器立柱（静态部分）
gx, gy = GOV
F.box((0.24, 0.20, 0.10), IRON, (gx, gy, 0.67), bevel=0.015)
F.lathe([(0, 0), (0.09, 0), (0.09, 0.03), (0.06, 0.06), (0.045, 0.12), (0.035, 0.80), (0.05, 0.84),
         (0.055, 0.88), (0.04, 0.9), (0.04, 0.93), (0, 0.93)], GREEN, (gx, gy, 0.72), segs=28, angle=50)
F.torus(0.05, 0.01, BRASS, (gx, gy, 0.80), segs=24, minor=8)
F.torus(0.04, 0.01, BRASS, (gx, gy, 1.38), segs=24, minor=8)
F.lathe(cyl_prof(0.075, 0, 0.06), BRASS, (gx, gy, 1.60), segs=28)

# --- 锅炉
bx, by = BOILER
F.lathe([(0, 0), (0.82, 0), (0.82, 0.06), (0.75, 0.10), (0.75, 0.70), (0.79, 0.72), (0.79, 0.78), (0, 0.78)],
        IRON, (bx, by, 0), segs=56, angle=50)
F.lathe(cyl_prof(0.69, 0.76, 2.52, 0.01), COPPER, (bx, by, 0), segs=56)
for z in (0.92, 1.52, 2.12, 2.46):
    F.lathe(ring_prof(0.686, 0.705, z - 0.035, z + 0.035), BRASS, (bx, by, 0), segs=56, closed=True)
    F.rivets((bx, by), 0.706, z, 40, BRASS, rr=0.011)
F.lathe([(0.70, 2.50), (0.68, 2.60), (0.58, 2.74), (0.40, 2.84), (0.20, 2.88), (0, 2.89)],
        COPPER, (bx, by, 0), segs=56, angle=50)
# 烟囱
F.lathe([(0, 2.80), (0.26, 2.80), (0.26, 2.86), (0.17, 2.94), (0.15, 3.02), (0.15, 4.40), (0.18, 4.44),
         (0.22, 4.52), (0.22, 4.56), (0.19, 4.60), (0.13, 4.60), (0.13, 4.50), (0, 4.50)],
        IRON, (bx, by, 0), segs=40, angle=50)
F.lathe(ring_prof(0.148, 0.165, 3.60, 3.66), BRASS, (bx, by, 0), segs=40, closed=True)
# 炉门（朝向 +X+Y 45°）
phi = radians(45)
nrm = Vector((cos(phi), sin(phi), 0))
door = Vector((bx, by, 0.40)) + nrm * 0.75
F.box((0.42, 0.06, 0.34), IRON, door, Euler((0, 0, phi - pi / 2)), bevel=0.02)
F.box((0.34, 0.03, 0.26), IRON, door + nrm * 0.03, Euler((0, 0, phi - pi / 2)), bevel=0.01)
for k in range(4):
    F.box((0.22, 0.02, 0.022), FIRE, door + nrm * 0.045 + Vector((0, 0, -0.08 + k * 0.05)),
          Euler((0, 0, phi - pi / 2)), bevel=0.0)
F.rod(door + nrm * 0.05 + Vector((0, 0, 0.1)), door + nrm * 0.12 + Vector((0, 0, 0.1)), 0.012, BRASS, segs=10)
F.sphere(0.025, BRASS, door + nrm * 0.13 + Vector((0, 0, 0.1)), segs=12, rings=8)
# 水位计（朝向视角 60°）
wphi = radians(70)
wn = Vector((cos(wphi), sin(wphi), 0))
wb = Vector((bx, by, 0)) + wn * 0.76
for z in (1.05, 1.60):
    F.rod(wb - wn * 0.08 + Vector((0, 0, z)), wb + Vector((0, 0, z)), 0.018, BRASS, segs=12)
    F.lathe(cyl_prof(0.035, -0.04, 0.04), BRASS, wb + Vector((0, 0, z)), segs=16)
F.rod(wb + Vector((0, 0, 1.09)), wb + Vector((0, 0, 1.56)), 0.018, GLASS, segs=16)
for a in (-1, 1):
    F.rod(wb + Vector((0, 0, 1.09)) + Vector((-wn.y, wn.x, 0)) * 0.03 * a,
          wb + Vector((0, 0, 1.56)) + Vector((-wn.y, wn.x, 0)) * 0.03 * a, 0.006, BRASS, segs=8)
# 安全阀
sv = (bx + 0.32, by + 0.10, 2.78)
F.lathe([(0, 0), (0.07, 0), (0.07, 0.03), (0.04, 0.06), (0.035, 0.2), (0.05, 0.22), (0.05, 0.26),
         (0.02, 0.28), (0, 0.29)], BRASS, sv, segs=24, angle=50)
F.box((0.42, 0.025, 0.025), STEEL, (sv[0] + 0.18, sv[1], sv[2] + 0.25), bevel=0.004)
F.sphere(0.045, IRON, (sv[0] + 0.38, sv[1], sv[2] + 0.22), segs=16, rings=10)
F.rod((sv[0] + 0.38, sv[1], sv[2] + 0.25), (sv[0] + 0.38, sv[1], sv[2] + 0.22), 0.004, STEEL, segs=6)

# --- 煤气灯柱 ×2
LAMPS = [(1.95, 1.42), (-3.95, 1.42)]
for lx, ly in LAMPS:
    F.lathe([(0, 0), (0.14, 0), (0.14, 0.04), (0.09, 0.08), (0.05, 0.16), (0.03, 0.30), (0.025, 1.60),
             (0.04, 1.64), (0.04, 1.70), (0.06, 1.74), (0.08, 1.78), (0, 1.78)],
            IRON, (lx, ly, 0.30), segs=24, angle=50)
    for z in (0.50, 1.10, 1.60):
        F.torus(0.03, 0.008, BRASS, (lx, ly, 0.30 + z), segs=20, minor=8)
    F.lathe([(0, 2.06), (0.06, 2.06), (0.12, 2.10), (0.13, 2.13), (0.04, 2.16), (0.02, 2.22), (0, 2.24)],
            BRASS, (lx, ly, 0.30), segs=28, angle=50)
    F.lathe([(0.075, 1.78), (0.10, 1.82), (0.12, 1.92), (0.11, 2.02), (0.06, 2.07)],
            GLASS, (lx, ly, 0.30), segs=28)
    F.sphere(0.045, LAMP, (lx, ly, 0.30 + 1.92), segs=16, rings=10)
    for k in range(4):
        a = pi / 4 + k * pi / 2
        F.rod((lx + 0.07 * cos(a), ly + 0.07 * sin(a), 2.08), (lx + 0.12 * cos(a), ly + 0.12 * sin(a), 2.40),
              0.006, BRASS, segs=6)

frame = F.build((0, 0, 0))

# ================================================================ 曲轴 + 飞轮
C = Group("Crankshaft")
C.rod((0, -0.46, H), (0, 1.24, H), 0.065, STEEL, segs=28)
for y0 in (-0.09, 0.09):
    C.lathe(cyl_prof(0.13, -0.022, 0.022), STEEL, (0, y0, H), AX_Y, segs=32)
    C.lathe(cyl_prof(0.095, -0.022, 0.022), STEEL, (R, y0, H), AX_Y, segs=32)
    C.box((R, 0.044, 0.17), STEEL, (R / 2, y0, H), bevel=0.01)
    # 平衡块
    C.box((0.20, 0.044, 0.34), IRON, (-0.11, y0, H), bevel=0.02)
    C.lathe(cyl_prof(0.17, -0.022, 0.022), IRON, (-0.16, y0, H), AX_Y, segs=32)
C.rod((R, -0.115, H), (R, 0.115, H), 0.05, STEEL, segs=24)
# 飞轮
fl = (0, FLY_Y, H)
C.lathe(cyl_prof(0.17, -0.125, 0.125, 0.012), IRON, fl, AX_Y, segs=40)
for z in (-0.125, 0.125):
    C.lathe(ring_prof(0.10, 0.18, z - 0.012, z + 0.012), BRASS, fl, AX_Y, segs=40, closed=True)
C.lathe([(0.80, -0.09), (0.905, -0.09), (0.92, -0.075), (0.92, 0.075), (0.905, 0.09), (0.80, 0.09),
         (0.78, 0.065), (0.775, 0.0), (0.78, -0.065)], RED, fl, AX_Y, segs=96, closed=True, angle=35)
C.lathe(ring_prof(0.905, 0.928, -0.072, 0.072, 0.006), STEEL, fl, AX_Y, segs=96, closed=True)
for z in (-0.092, 0.092):
    C.torus(0.855, 0.009, BRASS, (0, FLY_Y + z, H), AX_Y, segs=96, minor=8)
for k in range(8):
    b_ = 2 * pi * k / 8 + pi / 8
    C.lathe([(0, 0.15), (0.055, 0.15), (0.05, 0.25), (0.036, 0.70), (0.042, 0.79), (0, 0.79)],
            RED, fl, Euler((0, b_, 0)), segs=20, scale=(1.0, 0.62, 1.0), angle=50)
    # 辐条中段黄铜饰环
    C.lathe(cyl_prof(0.05, 0.44, 0.47), BRASS, fl, Euler((0, b_, 0)), segs=20,
            scale=(1.0, 0.68, 1.0))
# 调速器驱动皮带轮 + 轴端盖
C.lathe([(0, -0.045), (0.19, -0.045), (0.205, -0.03), (0.21, 0), (0.205, 0.03), (0.19, 0.045), (0, 0.045)],
        BRASS, (0, -0.37, H), AX_Y, segs=48, angle=45)
C.lathe(cyl_prof(0.09, -0.04, 0.0), BRASS, (0, -0.42, H), AX_Y, segs=28)
C.lathe(cyl_prof(0.09, 0.0, 0.04), BRASS, (0, 1.20, H), AX_Y, segs=28)
crank = C.build((0, 0, H))

# ================================================================ 连杆
D = Group("ConRod")
le = Vector((X_CH0, 0, H))
D.lathe([(0, 0.07), (0.032, 0.07), (0.042, 0.30), (0.05, L - 0.30), (0.055, L - 0.13), (0, L - 0.13)],
        STEEL, le, AX_X, segs=24, scale=(1.0, 0.75, 1.0), angle=50)
D.lathe(cyl_prof(0.075, -0.05, 0.05), STEEL, le, AX_Y, segs=28)
D.lathe(ring_prof(0.042, 0.06, -0.055, 0.055), BRASS, le, AX_Y, segs=24, closed=True)
be = Vector((R, 0, H))
D.box((0.20, 0.10, 0.25), BRASS, be, bevel=0.02)
D.lathe(cyl_prof(0.10, -0.05, 0.05), BRASS, be, AX_Y, segs=32)
D.box((0.06, 0.12, 0.27), IRON, be + Vector((-0.12, 0, 0)), bevel=0.01)
for dz in (-1, 1):
    D.rod(be + Vector((-0.04, 0, dz * 0.12)), be + Vector((-0.04, 0, dz * 0.16)), 0.016, STEEL, segs=6)
D.lathe([(0, 0), (0.015, 0), (0.015, 0.03), (0.03, 0.05), (0.03, 0.09), (0.008, 0.1), (0, 0.11)],
        BRASS, be + Vector((-0.07, 0, 0.125)), segs=16, angle=50)
conrod = D.build(tuple(le))

# ================================================================ 十字头 + 活塞杆
X = Group("Crosshead")
X.box((0.16, 0.17, 0.20), STEEL, le, bevel=0.015)
for dz in (-0.10, 0.10):
    X.box((0.20, 0.30, 0.04), BRASS, le + Vector((0, 0, dz)), bevel=0.008)
X.lathe(cyl_prof(0.04, -0.11, 0.11), STEEL, le, AX_Y, segs=20)
for sy in (-1, 1):
    X.lathe(cyl_prof(0.05, 0, 0.012), BRASS, le + Vector((0, sy * 0.11, 0)), AX_Y if sy > 0 else Euler((pi / 2, 0, 0)),
            segs=6)
X.rod(le, le + Vector((-1.30, 0, 0)), 0.035, STEEL, segs=24)
X.lathe(cyl_prof(0.058, 0, 0.05, 0.004), STEEL, le + Vector((-0.13, 0, 0)), AX_X, segs=6)
X.lathe(cyl_prof(0.33, -0.05, 0.05), IRON, le + Vector((-1.30, 0, 0)), AX_X, segs=32)
crosshead = X.build(tuple(le))

# ================================================================ 离心调速器（旋转部分）
G = Group("Governor")
gz = 1.66
g0 = Vector((gx, gy, gz))
G.rod(g0, g0 + Vector((0, 0, 0.42)), 0.018, STEEL, segs=12)
G.lathe([(0, 0.40), (0.035, 0.40), (0.04, 0.43), (0.03, 0.46), (0.012, 0.48), (0.035, 0.50), (0.035, 0.53),
         (0.01, 0.57), (0, 0.58)], BRASS, g0, segs=20, angle=50)
G.lathe(ring_prof(0.018, 0.04, 0.08, 0.13), BRASS, g0, segs=20, closed=True)
top = g0 + Vector((0, 0, 0.40))
collar = g0 + Vector((0, 0, 0.105))
for s in (-1, 1):
    a = radians(38)
    ball = top + Vector((s * 0.30 * sin(a), 0, -0.30 * cos(a)))
    G.rod(top, ball, 0.011, STEEL, segs=10)
    mid = top + (ball - top) * 0.5
    G.rod(collar + Vector((s * 0.04, 0, 0)), mid, 0.008, STEEL, segs=8)
    G.sphere(0.068, BRASS, ball, segs=24, rings=16)
    G.sphere(0.014, STEEL, mid, segs=10, rings=6)
governor = G.build(tuple(g0))

# ================================================================ 压力表盘 / 指针 / 铭牌 / 表玻璃
def disc_with_uv(name, radius, center, segs=64):
    """在 XZ 平面、法线朝 +Y 的圆盘，平面 UV（从 +Y 方向看左右不镜像）。"""
    verts = [(0, 0, 0)] + [(radius * cos(2 * pi * i / segs), 0, radius * sin(2 * pi * i / segs)) for i in range(segs)]
    faces = [(0, 1 + (i + 1) % segs, 1 + i) for i in range(segs)]
    me = mesh_from(verts, faces, name, recalc=False)
    uv = me.uv_layers.new(name="UVMap")
    for lp in me.loops:
        co = me.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = (0.5 - co.x / (2 * radius), 0.5 + co.z / (2 * radius))
    me.transform(Matrix.Translation(Vector(center)))
    return me


def plane_with_uv(name, w, h, center):
    verts = [(-w / 2, 0, -h / 2), (-w / 2, 0, h / 2), (w / 2, 0, h / 2), (w / 2, 0, -h / 2)]
    me = mesh_from(verts, [(0, 1, 2, 3)], name, recalc=False)
    uv = me.uv_layers.new(name="UVMap")
    for lp in me.loops:
        co = me.vertices[lp.vertex_index].co
        uv.data[lp.index].uv = (0.5 - co.x / w, 0.5 + co.z / h)
    me.transform(Matrix.Translation(Vector(center)))
    return me


def single_obj(name, me, mat, origin=(0, 0, 0)):
    me.materials.append(mat)
    me.transform(Matrix.Translation(-Vector(origin)))
    ob = bpy.data.objects.new(name, me)
    ob.location = origin
    COLL.objects.link(ob)
    return ob


# 检查法线方向是否朝 +Y（若反向则翻转）
def ensure_normal(me, want=Vector((0, 1, 0))):
    me.update()
    if me.polygons[0].normal.dot(want) < 0:
        for p in me.polygons:
            p.flip()
        me.update()


gface_me = disc_with_uv("GaugeFace", 0.15, GAUGE_C)
ensure_normal(gface_me)
gauge_face = single_obj("GaugeFace", gface_me, FACE, GAUGE_C)

N = Group("GaugeNeedle")
nc = Vector((GAUGE_C[0], GAUGE_C[1] + 0.006, GAUGE_C[2]))
N.box((0.008, 0.004, 0.125), BLACK, nc + Vector((0, 0, 0.05)), bevel=0.0)
N.box((0.014, 0.004, 0.035), BLACK, nc + Vector((0, 0, -0.02)), bevel=0.0)
N.lathe(cyl_prof(0.012, 0, 0.012), BRASS, nc, AX_Y, segs=16)
needle = N.build(tuple(nc))

glass_me = disc_with_uv("GaugeGlass", 0.152, (GAUGE_C[0], GAUGE_C[1] + 0.026, GAUGE_C[2]))
ensure_normal(glass_me)
gauge_glass = single_obj("GaugeGlass", glass_me, GLASS)

plate_me = plane_with_uv("Nameplate", 1.22, 0.16, (-1.80, 0.4305, 0.48))
ensure_normal(plate_me)
nameplate = single_obj("Nameplate", plate_me, PLATE)

MODEL = [frame, crank, conrod, crosshead, governor, gauge_face, needle, gauge_glass, nameplate]

# ================================================================ 导出 GLB
for ob in bpy.data.objects:
    ob.select_set(ob in MODEL)
bpy.context.view_layer.objects.active = frame
glb_path = os.path.join(MODEL_DIR, "steam_engine.glb")
bpy.ops.export_scene.gltf(filepath=glb_path, export_format="GLB", use_selection=True,
                          export_apply=True, export_yup=True)
print("[steam] exported", glb_path, os.path.getsize(glb_path) // 1024, "KB")

# ================================================================ 预览渲染场景（不导出）
floor_me = box_mesh(30, 30, 0.02)
floor_me.transform(Matrix.Translation((0, 0, -0.01)))
floor_me.materials.append(make_mat("Floor", (0.06, 0.045, 0.035), 0.0, 0.6))
floor = bpy.data.objects.new("Floor", floor_me)
COLL.objects.link(floor)
wall_me = box_mesh(30, 0.2, 10)
wall_me.transform(Matrix.Translation((0, -4.2, 5)))
wall_me.materials.append(make_mat("Wall", (0.16, 0.07, 0.045), 0.0, 0.85))
wall = bpy.data.objects.new("Wall", wall_me)
COLL.objects.link(wall)


def add_light(name, kind, loc, rot, energy, color, size=1.0):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = color
    if kind == "AREA":
        ld.size = size
    elif kind in ("POINT", "SPOT"):
        ld.shadow_soft_size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = rot
    COLL.objects.link(lo)
    return lo


AIM = Vector((-1.2, -0.3, 1.2))


def aimed(lo):
    lo.rotation_euler = (AIM - lo.location).to_track_quat("-Z", "Y").to_euler()


aimed(add_light("Key", "AREA", Vector((3.5, 5.5, 5.5)), Euler(), 1800, (1.0, 0.80, 0.58), 2.5))
aimed(add_light("Fill", "AREA", Vector((-5.5, 5.0, 2.5)), Euler(), 500, (0.75, 0.82, 1.0), 4.0))
aimed(add_light("Rim", "AREA", Vector((-3.0, -3.5, 5.0)), Euler(), 900, (0.6, 0.75, 1.0), 2.0))
for lx, ly in LAMPS:
    add_light("Gas", "POINT", (lx, ly, 2.22), Euler(), 120, (1.0, 0.65, 0.3), 0.1)
add_light("Firebox", "POINT", (bx + 1.0, by + 1.0, 0.45), Euler(), 150, (1.0, 0.4, 0.1), 0.2)

world = bpy.data.worlds.new("World")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs["Color"].default_value = (0.03, 0.022, 0.016, 1)
    bg.inputs["Strength"].default_value = 1.0

cam_d = bpy.data.cameras.new("Cam")
cam_d.lens = 40
cam = bpy.data.objects.new("Cam", cam_d)
COLL.objects.link(cam)
cam.location = (4.6, 6.6, 3.1)
target = Vector((-1.2, -0.3, 1.45))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        scene.render.engine = eng
        break
    except Exception:
        continue
try:
    scene.eevee.taa_render_samples = 48
except Exception:
    pass
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
except Exception:
    pass
scene.render.resolution_x = 1600
scene.render.resolution_y = 900
scene.render.image_settings.file_format = "JPEG"
scene.render.use_stamp = False
for a in dir(scene.render):
    if a.startswith("use_stamp_"):
        setattr(scene.render, a, False)   # 图片里不写文件路径
scene.render.filepath = os.path.join(ROOT, "preview", "blender.jpg")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "steam_engine.blend"))
try:
    bpy.ops.render.render(write_still=True)
    print("[steam] preview rendered")
except Exception as e:
    print("[steam] preview render failed:", e)
