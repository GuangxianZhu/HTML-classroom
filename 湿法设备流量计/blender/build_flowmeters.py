#!/usr/bin/env python3
"""半导体湿法设备里的流量计：纯脚本建模。

一个 .blend / .glb 里放 10 个独立模型（每个一个 ROOT_ 空物体）：
  ROOT_bench  虚构的湿法清洗台 + 药液调配柜，标出每种流量计装在哪
  ROOT_us     管内式超声波（轴向声路，PFA 机身，两端换能器）
  ROOT_usc    夹装式超声波（夹在 PFA 管外，V 字声路）
  ROOT_vor    卡门涡街（PFA 机身，梯形发生体，下游插一根封着压电片的探头）
  ROOT_pad    叶轮式（切向射流冲叶轮，叶片里嵌磁铁，霍尔元件在壁外数脉冲）
  ROOT_flt    浮子式（锥形 PFA 管，浮子 + 导杆，刻度板，下限报警开关）
  ROOT_dp     差压式（PFA 机身里的孔板 + 两个隔膜压力传感器）
  ROOT_thm    热式质量流量控制器 MFC（N2 用：旁路毛细管 + 两个绕组 + 层流元件 + 压电阀）
  ROOT_cor    科里奥利质量流量计（PFA 双 U 管、驱动器、两个拾振器）
  ROOT_mag    电磁流量计（PFA 内衬、上下励磁线圈、左右电极）

用法（二选一）：
  blender -b --factory-startup -P blender/build_flowmeters.py -- --out blender/out [--render]
  pip install bpy && python blender/build_flowmeters.py --out blender/out [--render]

坐标：流量计里流向 +X，Z 向上，Y 进深；y<0 的一半切掉（剖切面朝向观察者），单位米。
塑料切面是橙色、金属切面是暗红色；切下来的前半边留成 cover=1 的物体，网页里“合上外壳”时显示。
x_ 开头和机台的件只为写实，导出前按材质合并；铭牌、屏幕是空白薄板，字由网页画（PLATES）。
预览图用 snapshot.mjs 从网页截；--render 另出一套 Cycles 检查图 cycles_*.jpg，铭牌上没有字。
外形参考公开专利和产品资料里的通用结构，尺寸是教学示意，不对应任何一家厂商的产品；
传感毛细管、换能器等小零件为了看得见做了放大。
"""
import argparse
import json
import math
import os
import sys

import bpy
import bmesh  # bpy 之后才能导入
from mathutils import Matrix, Vector

# ---------- 材质 ----------
#  名称            基色(sRGB)  金属  粗糙  不透明度  自发光
MATS = {
    "pfa":        ("#CFD3CD", 0.0, 0.30, 1.0, 0),
    "pfa_clear":  ("#D7EAEE", 0.0, 0.10, 0.34, 0),
    "ptfe":       ("#DDDDD6", 0.0, 0.55, 1.0, 0),
    "pvdf":       ("#E3BE7A", 0.0, 0.42, 1.0, 0),
    "nut":        ("#A9B7BC", 0.0, 0.40, 1.0, 0),
    "case":       ("#8B969E", 0.0, 0.45, 1.0, 0),
    "case_dark":  ("#3A434A", 0.1, 0.50, 1.0, 0),
    "paint":      ("#3E6F8E", 0.2, 0.42, 1.0, 0),
    "pcb":        ("#2C6B4B", 0.1, 0.50, 1.0, 0),
    "chip":       ("#1D2125", 0.2, 0.40, 1.0, 0),
    "screen":     ("#0E2A33", 0.0, 0.25, 1.0, 0),
    "led_g":      ("#46E08A", 0.0, 0.50, 1.0, 5),
    "led_a":      ("#FFB23E", 0.0, 0.50, 1.0, 5),
    "piezo":      ("#BDB6A6", 0.6, 0.35, 1.0, 0),
    "backing":    ("#4B4541", 0.1, 0.80, 1.0, 0),
    "wedge":      ("#C99B4F", 0.0, 0.35, 1.0, 0),
    "steel":      ("#B9C0C6", 0.95, 0.30, 1.0, 0),
    "steel_dark": ("#5C656C", 0.85, 0.45, 1.0, 0),
    "copper":     ("#B86B3D", 1.0, 0.35, 1.0, 0),
    "ferrite":    ("#33383D", 0.3, 0.60, 1.0, 0),
    "mag_n":      ("#C9473C", 0.3, 0.40, 1.0, 0),
    "mag_s":      ("#3F6EC4", 0.3, 0.40, 1.0, 0),
    "sapphire":   ("#8DB7E0", 0.0, 0.05, 0.70, 0),
    "ceramic":    ("#E5E1D5", 0.0, 0.50, 1.0, 0),
    "electrode":  ("#DADEE1", 1.0, 0.16, 1.0, 0),
    "wire_r":     ("#C2452F", 0.0, 0.50, 1.0, 0),
    "rubber":     ("#22262A", 0.0, 0.80, 1.0, 0),
    "tick":       ("#20262B", 0.0, 0.60, 1.0, 0),
    "accent":     ("#E8742E", 0.0, 0.45, 1.0, 0),
    "heat":       ("#FF7A3A", 0.0, 0.50, 1.0, 2),
    "quartz":     ("#D3ECF3", 0.0, 0.05, 0.20, 0),
    "water":      ("#2A86C8", 0.0, 0.08, 0.28, 0),
    "wafer":      ("#6A5C96", 1.0, 0.12, 1.0, 0),
    "panel":      ("#BCC4C7", 0.0, 0.55, 1.0, 0),
    "panel_grey": ("#7C878E", 0.0, 0.55, 1.0, 0),
    "plinth":     ("#2F363B", 0.2, 0.60, 1.0, 0),
    "pipe":       ("#E6EAE4", 0.0, 0.30, 1.0, 0),
    "band_diw":   ("#3D8FD6", 0.0, 0.50, 1.0, 0),
    "band_chem":  ("#E0A23A", 0.0, 0.50, 1.0, 0),
    "band_n2":    ("#4CB27F", 0.0, 0.50, 1.0, 0),
    "band_ret":   ("#7E8A94", 0.0, 0.50, 1.0, 0),
    "band_cds":   ("#C9603E", 0.0, 0.50, 1.0, 0),
    "pump":       ("#55788A", 0.2, 0.45, 1.0, 0),
    "valve":      ("#2F5F86", 0.2, 0.45, 1.0, 0),
    "board":      ("#46525B", 0.0, 0.62, 1.0, 0),      # 安装背板
    "cable":      ("#1B1F23", 0.0, 0.55, 1.0, 0),
    "bezel":      ("#15191D", 0.0, 0.40, 1.0, 0),
    "term":       ("#3E8F5A", 0.0, 0.45, 1.0, 0),      # 接线端子
    "key":        ("#D5DADD", 0.0, 0.50, 1.0, 0),
    "airtube":    ("#2E77BF", 0.0, 0.40, 1.0, 0),
    "gold":       ("#D6A94A", 1.0, 0.30, 1.0, 0),
    "estop":      ("#D23A2E", 0.0, 0.40, 1.0, 0),
    "yellow":     ("#E3B32E", 0.0, 0.45, 1.0, 0),
    "plate":      ("#E9ECEB", 0.0, 0.55, 1.0, 0),      # 铭牌：字由网页画
    "light":      ("#F4FAFF", 0.0, 0.50, 1.0, 3),
    "clear":      ("#CFE3EA", 0.0, 0.08, 0.16, 0),     # 透明 PVC 视窗
    "cut_p":      ("#B4633A", 0.0, 0.78, 1.0, 0),      # 剖切面：塑料
    "cut_m":      ("#6C2C27", 0.0, 0.74, 1.0, 0),      # 剖切面：金属
}

# 剖切面换色：看得出哪里是切开的
SECT = {"pfa": "cut_p", "ptfe": "cut_p", "nut": "cut_p", "case": "cut_p", "case_dark": "cut_p",
        "steel": "cut_m", "steel_dark": "cut_m", "paint": "cut_m"}
# 包在里面的件，合上外壳也看不见，不留前半边
NO_COVER = {"piezo", "backing", "pcb", "chip", "sapphire", "ceramic", "ferrite", "rubber", "wedge", "copper",
            "electrode", "water", "term", "gold", "pvdf", "wire_r"}
PLATES = {}    # 铭牌上的字，网页用画布画

ROOTS = ["bench", "us", "usc", "vor", "pad", "flt", "dp", "thm", "cor", "mag"]
# .blend 里一字排开；网页里各自归零、一次只显示一个
ROOT_POS = {"bench": (0.0, 1.6, 0.0)}
for i, r in enumerate(ROOTS[1:]):
    ROOT_POS[r] = (-1.4 + 0.35 * i, 0.0, 0.25)

SPEC = {}      # 给网页用的尺寸、动画参数
PATHS = {}     # 流体粒子路径：[[x, y, z, 半径], ...]
PINS = {}      # 标注
VIEWS = {}     # 默认机位


def srgb(hexstr):
    h = hexstr.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c]


def build_materials():
    out = {}
    for name, (col, metal, rough, alpha, emit) in MATS.items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        c = srgb(col)
        b.inputs["Base Color"].default_value = (*c, 1)
        b.inputs["Metallic"].default_value = metal
        b.inputs["Roughness"].default_value = rough
        b.inputs["Alpha"].default_value = alpha
        if emit:
            key = "Emission Color" if "Emission Color" in b.inputs else "Emission"
            b.inputs[key].default_value = (*c, 1)
            if "Emission Strength" in b.inputs:
                b.inputs["Emission Strength"].default_value = emit
        if alpha < 1:
            for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
                if hasattr(m, attr):
                    try:
                        setattr(m, attr, val)
                    except (TypeError, ValueError):
                        pass
        out[name] = m
    return out


# ---------- 基本体：每个都是一个临时物体，坐标就是所属模型的局部坐标 ----------
def link(o):
    if not o.users_collection:
        bpy.context.scene.collection.objects.link(o)
    return o


def park(o):
    """暂时移出场景。每次布尔都要重算整个场景，几百个件留在里面会慢几十倍。"""
    for c in list(o.users_collection):
        c.objects.unlink(o)
    return o


def from_bm(bm, name="tmp"):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))


def orient(p0, p1):
    """局部 Z 轴沿 p0→p1，原点在 p0。"""
    p0, p1 = Vector(p0), Vector(p1)
    z = p1 - p0
    L = z.length
    z.normalize()
    ref = Vector((0, 0, 1)) if abs(z.z) < 0.9 else Vector((1, 0, 0))
    x = ref.cross(z).normalized()
    y = z.cross(x)
    M = Matrix((x, y, z)).transposed().to_4x4()
    M.translation = p0
    return M, L


def ext(p0, p1, e):
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0).normalized()
    return tuple(p0 - d * e), tuple(p1 + d * e)


def Box(x0, x1, y0, y1, z0, z1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    M = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return from_bm(bm)


def RBox(x0, x1, y0, y1, z0, z1, b=0.0012, seg=2):
    """倒圆的盒子。"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    d = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    bmesh.ops.scale(bm, vec=d, verts=bm.verts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(b, min(d) * 0.45), segments=seg, profile=0.5, affect="EDGES")
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    return from_bm(bm)


def NutObj(p0, p1, R, hole, ribs=14):
    """花键握把的接头螺母：前段带棱，尾巴收圆。hole=0 时是实心。"""
    M, L = orient(p0, p1)
    layers = [(0.0, 0.93, 1), (0.05, 1.0, 1), (0.60, 1.0, 1), (0.66, 0.92, 1), (0.68, 0.86, 0), (0.86, 0.82, 0), (0.95, 0.74, 0), (1.0, 0.66, 0)]
    bm = bmesh.new()
    rows = []
    for f, k, rib in layers:
        row = []
        for i in range(ribs):
            for u, lo in ((0.0, 1), (0.36, 1), (0.50, 0), (0.86, 0)):
                a = 2 * math.pi * (i + u + 0.13) / ribs
                r = max(R * k * (0.925 if (lo and rib) else 1.0), hole * 1.06)
                row.append(bm.verts.new(M @ Vector((r * math.cos(a), r * math.sin(a), f * L))))
        rows.append(row)
    n = ribs * 4
    for A, B in zip(rows, rows[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((A[j], A[k], B[k], B[j]))
    bm.faces.new(rows[0][::-1])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(bm)
    if hole:
        a, b = ext(p0, p1, 0.001)
        boolean(o, [Cyl(a, b, hole, seg=32)])
    return o


def curve(pts, n=8):
    """经过所有点的光滑曲线，画电缆用。"""
    P_ = [Vector(p) for p in pts]
    P_ = [P_[0] * 2 - P_[1]] + P_ + [P_[-1] * 2 - P_[-2]]
    out = []
    for i in range(1, len(P_) - 2):
        a, b, c, d = P_[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out + [tuple(P_[-2])]


def bends(pts, R, n=5):
    """折线的拐角换成圆弧。"""
    P_ = [Vector(p) for p in pts]
    out = [tuple(P_[0])]
    for a, c, b in zip(P_, P_[1:], P_[2:]):
        d1, d2 = a - c, b - c
        f = min(R, d1.length * 0.49, d2.length * 0.49)
        s, e = c + d1.normalized() * f, c + d2.normalized() * f
        for k in range(n + 1):
            t = k / n
            w = 0.7071
            q = (1 - t) ** 2 + 2 * w * t * (1 - t) + t * t
            out.append(tuple((s * (1 - t) ** 2 + c * 2 * w * t * (1 - t) + e * t * t) / q))
    return out + [tuple(P_[-1])]


def Cyl(p0, p1, r, r2=None, seg=40):
    M, L = orient(p0, p1)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                          radius2=r if r2 is None else r2, depth=L, matrix=M @ Matrix.Translation((0, 0, L / 2)))
    return from_bm(bm)


def Lathe(prof, p0, p1, seg=48):
    """把 (r, h) 轮廓绕 p0→p1 轴转一圈。首尾 r=0 时是实心体，否则当闭合环处理。"""
    M, _ = orient(p0, p1)
    bm = bmesh.new()
    n = len(prof)
    open_ = prof[0][0] == 0 and prof[-1][0] == 0
    rings = []
    for (r, h) in prof:
        if r == 0:
            rings.append([bm.verts.new(M @ Vector((0, 0, h)))])
        else:
            rings.append([bm.verts.new(M @ Vector((r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), h)))
                          for j in range(seg)])
    pairs = [(i, i + 1) for i in range(n - 1)] + ([] if open_ else [(n - 1, 0)])
    for a, b in pairs:
        A, B = rings[a], rings[b]
        for j in range(seg):
            k = (j + 1) % seg
            if len(A) == 1 and len(B) == 1:
                continue
            if len(A) == 1:
                bm.faces.new((A[0], B[k], B[j]))
            elif len(B) == 1:
                bm.faces.new((A[j], A[k], B[0]))
            else:
                bm.faces.new((A[j], A[k], B[k], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(bm)


def Prism(poly, a0, a1, plane="xz"):
    """平面多边形拉伸。plane='xz'：多边形在 XZ 面内、沿 Y 从 a0 拉到 a1；'xy'：沿 Z。"""
    bm = bmesh.new()
    def P(u, v, w):
        return (u, w, v) if plane == "xz" else (u, v, w)
    lo = [bm.verts.new(P(u, v, a0)) for u, v in poly]
    hi = [bm.verts.new(P(u, v, a1)) for u, v in poly]
    n = len(poly)
    caps = [bm.faces.new(lo), bm.faces.new(hi)]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.triangulate(bm, faces=caps)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(bm)


def Tube(p0, p1, ri, ro, seg=40):
    o = Cyl(p0, p1, ro, seg=seg)
    a, b = ext(p0, p1, 0.0005)
    return boolean(o, [Cyl(a, b, ri, seg=seg)])


def Poly(pts, r, seg=20, caps=True, uv=False):
    """沿折线扫圆截面，转角斜接。uv=True 时 u 沿长度 0→1（网页着色器用）。"""
    P_ = [Vector(p) for p in pts]
    rings, prev_u = [], None
    lens = [0.0]
    for i in range(1, len(P_)):
        lens.append(lens[-1] + (P_[i] - P_[i - 1]).length)
    for i, p in enumerate(P_):
        d0 = (P_[i] - P_[i - 1]).normalized() if i else (P_[1] - P_[0]).normalized()
        d1 = (P_[i + 1] - P_[i]).normalized() if i < len(P_) - 1 else d0
        t = (d0 + d1).normalized()
        if prev_u is None:
            ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            prev_u = ref.cross(t).normalized()
        u = (prev_u - t * prev_u.dot(t)).normalized()
        w = t.cross(u)
        s = 1 / max(0.3, d0.dot(t))
        rings.append([tuple(p + (u * math.cos(2 * math.pi * a / seg) * s + w * math.sin(2 * math.pi * a / seg)) * r) for a in range(seg)])
        prev_u = u
    v = [q for ring in rings for q in ring]
    f = []
    for i in range(len(rings) - 1):
        for a in range(seg):
            b = (a + 1) % seg
            f.append((i * seg + a, i * seg + b, (i + 1) * seg + b, (i + 1) * seg + a))
    if caps:
        f.append(tuple(reversed(range(seg))))
        f.append(tuple((len(rings) - 1) * seg + a for a in range(seg)))
    me = bpy.data.meshes.new("poly")
    me.from_pydata(v, [], f)
    me.update()
    if uv:
        L = lens[-1]
        uvl = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                uvl.data[li].uv = (lens[vi // seg] / L, (vi % seg) / seg)
    return link(bpy.data.objects.new("poly", me))


def arc(c, r, a0, a1, n, plane="xz"):
    out = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        if plane == "xz":
            out.append((c[0] + r * math.cos(a), c[1], c[2] + r * math.sin(a)))
        else:
            out.append((c[0] + r * math.cos(a), c[1] + r * math.sin(a), c[2]))
    return out


def boolean(o, cutters, op="DIFFERENCE"):
    for x in [o] + list(cutters):
        link(x)
    for c in cutters:
        m = o.modifiers.new("b", "BOOLEAN")
        m.operation = op
        m.solver = "EXACT"
        m.object = c
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data
    o.modifiers.clear()
    o.data = me
    bpy.data.meshes.remove(old)
    for c in cutters:
        bpy.data.objects.remove(c, do_unlink=True)
    return o


def merge(objs):
    bm = bmesh.new()
    for o in objs:
        bm.from_mesh(o.data)
    for o in objs:
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.meshes.remove(me)
    return from_bm(bm)


def shell(x0, x1, y0, y1, z0, z1, t):
    """空心盒子（外壳），外面倒圆。"""
    return boolean(RBox(x0, x1, y0, y1, z0, z1, t * 1.4), [Box(x0 + t, x1 - t, y0 + t, y1 - t, z0 + t, z1 - t)])


# ---------- 部件登记 ----------
PARTS = []


def part(root, name, mat, o, cut="half", smooth=38, cover=False):
    """cut: 'half' 切掉 y<0；('half', y0) 指定剖切面；'quarter' 切掉 y<0 且 z>0；None 不切。"""
    if cover:                                             # 只在“合上外壳”时出现
        cut = None
    park(o)
    PARTS.append(dict(root=root, name=name, mat=mat, obj=o, cut=cut, smooth=smooth, cover=cover))
    return o


def deco(root, mat, *objs):
    """只为写实的外观件：不剖，同模型同材质的合成一个物体。"""
    for o in objs:
        part(root, "x_deco", mat, o, cut=None)


def screw(root, p, d=(0, -1, 0), r=0.0016, mat="steel"):
    """内六角螺钉头，p 是安装面上的点，d 朝外。"""
    p, d = Vector(p), Vector(d).normalized()
    q = lambda k: tuple(p + d * k)
    deco(root, mat, Lathe([(0, -0.0002), (r, -0.0002), (r, r * 0.8), (r * 0.85, r), (0, r)], q(0), q(1), seg=18))
    deco(root, "rubber", Cyl(q(r * 0.9), q(r * 1.03), r * 0.48, seg=6))


def plate(root, name, x0, x1, y0, y1, z0, z1, lines):
    """铭牌：薄板，字在网页里画。lines 第一行是大字，写成 '>' 开头的画流向箭头。"""
    PLATES[name] = lines
    part(root, name, "plate", Box(x0, x1, y0, y1, z0, z1), cut=None, cover=y1 < 0)      # 贴在前脸上的跟着外壳走


EXT = {}       # 每个模型两端再接一段透明 PFA 管


def port(root, name, p0, p1, ri, ro, nut_r, mat="pfa", nut_mat="nut", nut_frac=(0.30, 1.05), seg=6, more=0.034, liquid=True):
    """接管 + 接头螺母 + 一段外接管。p0 在机身面上，p1 是管端。"""
    part(root, name + "_tube", mat, Tube(p0, p1, ri, ro))
    a = Vector(p0).lerp(Vector(p1), nut_frac[0])
    b = Vector(p0).lerp(Vector(p1), nut_frac[1])
    if seg == 6 and nut_mat == "steel":
        nut = Cyl(tuple(a), tuple(b), nut_r, seg=6)
        aa, bb = ext(tuple(a), tuple(b), 0.001)
        boolean(nut, [Cyl(aa, bb, ro * 1.01)])
    else:
        nut = NutObj(tuple(a), tuple(b), nut_r, ro * 1.01)
    part(root, name + "_nut", nut_mat, nut)
    # 机身上的凸台
    d = (Vector(p1) - Vector(p0)).normalized()
    c = Vector(p0) + d * ((Vector(p1) - Vector(p0)).length * nut_frac[0] * 0.8)
    part(root, name + "_boss", mat, Tube(tuple(Vector(p0) - d * 0.0002), tuple(c), ro * 1.005, nut_r * 0.86))
    if more:
        e = Vector(p1) + d * more
        part(root, "x_ext", "steel" if mat == "steel" else "pfa_clear", Tube(p1, tuple(e), ri, ro * 0.985, seg=28), cut=None)
        if liquid:
            part(root, "x_extliq", "water", Cyl(p1, tuple(e), ri * 0.97, seg=24), cut=None)
        EXT.setdefault(root, more)


def liquid(root, name, objs, y0=0.0010, mode="half"):
    """流道里的液体。剖面比零件略靠后，被挡住的地方不会闪。"""
    o = objs[0]
    if objs[1:]:
        boolean(o, objs[1:], "UNION")
    part(root, name, "water", o, cut=(mode, y0))


def gland(root, p, d, r=0.0036):
    """电缆锁头：六角座 + 圆帽。"""
    p, d = Vector(p), Vector(d).normalized()
    q = lambda k: tuple(p + d * k)
    deco(root, "bezel", Cyl(q(0), q(r * 0.9), r * 1.3, seg=6),
         Lathe([(0, r * 0.9), (r * 1.1, r * 0.9), (r * 1.05, r * 1.8), (r * 0.8, r * 2.2), (0, r * 2.2)], q(0), q(1), seg=20))


def cable(root, pts, r=0.0021, mat="cable"):
    deco(root, mat, Poly(curve(pts), r, seg=10))


def board_parts(root, x0, x1, y0, y1, z, y_front=0.0012):
    """电路板上的元件，都放在剖切面后面。z 是板面高度。"""
    w = x1 - x0
    h = y1 - y_front
    for i in range(int(w / 0.0075)):
        x = x0 + 0.004 + i * 0.0075
        k = i % 4
        if k == 0:
            deco(root, "chip", RBox(x - 0.0022, x + 0.0022, y_front + h * 0.45, y_front + h * 0.45 + 0.004, z, z + 0.0012, 0.0002, 1))
            deco(root, "steel", *[Box(x - 0.0019 + j * 0.00125, x - 0.0015 + j * 0.00125, y_front + h * 0.45 - 0.0008, y_front + h * 0.45, z, z + 0.0005) for j in range(4)])
        elif k == 1:
            deco(root, "steel", Cyl((x, y_front + h * 0.62, z), (x, y_front + h * 0.62, z + 0.0046), 0.0016, seg=16))
            deco(root, "bezel", Cyl((x, y_front + h * 0.62, z), (x, y_front + h * 0.62, z + 0.0006), 0.0019, seg=16))
        elif k == 2:
            for j in range(3):
                deco(root, "wedge", Box(x - 0.0006, x + 0.0006, y_front + h * (0.25 + 0.2 * j), y_front + h * (0.25 + 0.2 * j) + 0.0008, z, z + 0.0006))
        else:
            deco(root, "copper", Tube((x, y_front + h * 0.5, z), (x, y_front + h * 0.5, z + 0.0018), 0.0007, 0.0018, seg=18))


def panel_face(root, x0, x1, y0, y1, z, led=True, key_n=3):
    """朝上的操作面：黑框 + 屏 + 按键 + 指示灯 + 四角螺钉。只用剖切面后面的一半。"""
    yb, yt = 0.0016, y1 - 0.0032
    w = x1 - x0
    sx0, sx1 = x0 + w * 0.10, x0 + w * 0.56
    deco(root, "bezel", RBox(sx0 - 0.0015, sx1 + 0.0015, yb - 0.0008, yt + 0.0008, z - 0.0004, z + 0.0008, 0.0004, 1))
    part(root, root + "_screen", "screen", Box(sx0, sx1, yb, yt, z + 0.0008, z + 0.0010), cut=None)
    for i in range(key_n):
        x = sx1 + 0.0045 + i * min(0.0062, w * 0.075)
        deco(root, "key", RBox(x - 0.0020, x + 0.0020, yb + 0.001, yb + 0.005, z - 0.0004, z + 0.0010, 0.0005, 2))
    if led:
        x = sx1 + 0.0045
        part(root, root + "_led", "led_g", Cyl((x, yt - 0.0016, z), (x, yt - 0.0016, z + 0.0007), 0.0010, seg=14), cut=None)
        deco(root, "led_a", Cyl((x + 0.005, yt - 0.0016, z), (x + 0.005, yt - 0.0016, z + 0.0005), 0.0010, seg=14))


def head(root, x0, x1, y0, y1, z0, z1, t=0.0015, mat="case", screen=True, led=True, pcb=True, cable_side=1):
    """电子部分：外壳（带分型线）+ 电路板 + 顶面操作面 + 端子 + 电缆。"""
    part(root, root + "_head", mat, shell(x0, x1, y0, y1, z0, z1, t))
    zs = z0 + (z1 - z0) * 0.72                          # 上盖和下壳之间的密封条
    e = 0.0004
    part(root, root + "_gasket", "bezel", boolean(RBox(x0 - e, x1 + e, y0 - e, y1 + e, zs, zs + 0.0011, 0.0004, 1), [Box(x0 + t / 2, x1 - t / 2, y0 + t / 2, y1 - t / 2, zs - 0.01, zs + 0.01)]))
    zp = z0 + (z1 - z0) * 0.45
    if pcb:
        part(root, root + "_pcb", "pcb", Box(x0 + t + 0.002, x1 - t - 0.002, y0 + t + 0.002, y1 - t - 0.002, zp, zp + 0.0016))
        board_parts(root, x0 + 0.006, x1 - 0.016, y0, y1 - 0.004, zp + 0.0016)
        for x in (x0 + 0.006, x1 - 0.006):              # 支柱
            deco(root, "gold", Cyl((x, y1 - 0.005, z0 + t), (x, y1 - 0.005, zp), 0.0013, seg=6))
        for i in range(4):                              # 接线端子
            x = x1 - 0.0145 + i * 0.0028
            deco(root, "term", RBox(x - 0.0013, x + 0.0013, 0.0012, 0.0062, zp + 0.0016, zp + 0.0068, 0.0003, 1))
            deco(root, "steel", Cyl((x, 0.0037, zp + 0.0066), (x, 0.0037, zp + 0.0070), 0.0009, seg=10))
    if screen:
        panel_face(root, x0, x1, y0, y1, z1, led)
        for x in (x0 + 0.0032, x1 - 0.0032):
            screw(root, (x, y1 - 0.0032, z1), (0, 0, 1), 0.0012)
    s = cable_side
    xc = x1 if s > 0 else x0
    zc = z0 + (zs - z0) * 0.5
    yc = min(y1 * 0.45, 0.007)
    gland(root, (xc, yc, zc), (s, 0, 0))
    cable(root, [(xc + s * 0.006, yc, zc), (xc + s * 0.016, yc, zc), (xc + s * 0.026, yc + 0.006, zc + 0.010), (xc + s * 0.028, yc + 0.012, zc + 0.034)])


def mount(root, x, z, yb, clips=(), arms=()):
    """安装背板 + 管夹 + 连到机身的支架。clips=[(x, z, 管半径)]，arms=[(x0, x1, z0, z1, y0)]。"""
    deco(root, "board", RBox(x[0], x[1], yb, yb + 0.006, z[0], z[1], 0.0012))
    m = 0.007
    for sx in (x[0] + m, x[1] - m):
        for sz in (z[0] + m, z[1] - m):
            screw(root, (sx, yb, sz), (0, -1, 0), 0.0024)
    for cx, cz, r in clips:
        deco(root, "case_dark", Tube((cx - 0.004, 0, cz), (cx + 0.004, 0, cz), r * 1.0, r + 0.0026, seg=28),
             RBox(cx - 0.004, cx + 0.004, r + 0.0008, yb + 0.0005, cz - 0.0042, cz + 0.0042, 0.0006))
        screw(root, (cx, -(r + 0.0026) + 0.0004, cz), (0, -1, 0), 0.0012)
    for x0, x1, z0, z1, y0 in arms:
        deco(root, "steel", RBox(x0, x1, y0, yb + 0.0004, z0, z1, 0.0006))


# ======================================================================
# 1. 管内式超声波：声音沿管轴走，换能器装在测量管两端
# ======================================================================
def build_us():
    R = "us"
    ri, rb = 0.004, 0.0105
    xe, xb = 0.0555, 0.050      # 测量管内腔半长、支管位置
    zp = -0.030                  # 进出口高度
    body = Cyl((-0.061, 0, 0), (0.061, 0, 0), rb)
    for s in (-1, 1):
        boolean(body, [Cyl((s * xb, 0, 0.0), (s * xb, 0, zp - 0.0085), 0.0085),
                       Cyl((s * xb, 0, zp), (s * 0.072, 0, zp), 0.0085)], "UNION")
    cutters = [Cyl((-xe, 0, 0), (xe, 0, 0), ri)]
    for s in (-1, 1):
        cutters += [Cyl((s * xb, 0, 0.002), (s * xb, 0, zp - ri), ri), Cyl((s * xb, 0, zp), (s * 0.075, 0, zp), ri)]
    part(R, "us_body", "pfa", boolean(body, cutters))
    for s, tag in ((-1, "a"), (1, "b")):
        cup = Tube((s * 0.061, 0, 0), (s * 0.0745, 0, 0), 0.0052, 0.0078)
        cup = boolean(cup, [Cyl((s * 0.0738, 0, 0), (s * 0.0755, 0, 0), 0.0078)], "UNION")
        part(R, f"us_cup_{tag}", "pfa", cup)
        part(R, f"us_pzt_{tag}", "piezo", Cyl((s * 0.0612, 0, 0), (s * 0.0632, 0, 0), 0.0047))
        part(R, f"us_backing_{tag}", "backing", Cyl((s * 0.0632, 0, 0), (s * 0.0722, 0, 0), 0.0047))
        part(R, f"us_wire_{tag}", "wire_r", Poly([(s * 0.0690, 0.0008, 0.003), (s * 0.0690, 0.0008, 0.0115), (s * 0.058, 0.0008, 0.0235)], 0.0006, seg=8), cut=None)
        port(R, f"us_port_{tag}", (s * 0.072, 0, zp), (s * 0.099, 0, zp), ri, 0.0064, 0.0105)
    k = 0.97
    liquid(R, "us_liquid", [Cyl((-xe, 0, 0), (xe, 0, 0), ri * k)] + [Cyl((s * xb, 0, 0), (s * xb, 0, zp - ri * 0.9), ri * k) for s in (-1, 1)]
           + [Cyl((s * xb, 0, zp), (s * 0.099, 0, zp), ri * k) for s in (-1, 1)])
    case = shell(-0.081, 0.081, -0.019, 0.019, -0.045, 0.036, 0.0018)
    case = boolean(case, [Cyl((-0.09, 0, zp), (-0.075, 0, zp), 0.0067), Cyl((0.075, 0, zp), (0.09, 0, zp), 0.0067)])
    part(R, "us_case", "case", case)
    part(R, "us_gasket", "bezel", boolean(RBox(-0.0815, 0.0815, -0.0195, 0.0195, 0.0205, 0.0217, 0.0004, 1), [Box(-0.0801, 0.0801, -0.0181, 0.0181, 0.01, 0.03)]))
    part(R, "us_pcb", "pcb", Box(-0.066, 0.066, -0.015, 0.015, 0.0235, 0.0251))
    board_parts(R, -0.062, 0.046, -0.015, 0.015, 0.0251)
    for i in range(5):
        x = 0.049 + i * 0.0030
        deco(R, "term", RBox(x - 0.0014, x + 0.0014, 0.0012, 0.0068, 0.0251, 0.0310, 0.0003, 1))
        deco(R, "steel", Cyl((x, 0.004, 0.0308), (x, 0.004, 0.0313), 0.0009, seg=10))
    panel_face(R, -0.081, 0.081, -0.019, 0.019, 0.036)
    for x in (-0.0765, 0.0765):
        screw(R, (x, 0.0145, 0.036), (0, 0, 1), 0.0014)
    for s in (-1, 1):                                    # 压住换能器的端盖和弹簧垫
        part(R, f"us_cap_{s}", "steel", Lathe([(0, 0.0), (0.0074, 0.0), (0.0074, 0.0022), (0, 0.0022)], (s * 0.0746, 0, 0), (s * 0.0756, 0, 0)))
        for y, z in ((0.0045, 0.006), (0.0045, -0.006)):
            screw(R, (s * 0.0768, y, z), (s, 0, 0), 0.0010)
        deco(R, "pfa", RBox(s * 0.030 - 0.004, s * 0.030 + 0.004, 0.0085, 0.0178, -0.007, 0.007, 0.0008))   # 机身托架
    gland(R, (0.064, 0.009, 0.036), (0, 0, 1), 0.0042)
    cable(R, [(0.064, 0.009, 0.044), (0.064, 0.010, 0.054), (0.070, 0.016, 0.064), (0.092, 0.022, 0.070), (0.110, 0.0235, 0.064)])
    plate(R, "us_plate", -0.052, 0.006, -0.0194, -0.0189, -0.030, -0.006, ["超声波流量计", "时间差式 · PFA 流道", ">流向"])
    mount(R, (-0.128, 0.128), (-0.066, 0.058), 0.027, [(s * 0.119, zp, 0.0064) for s in (-1, 1)], [(-0.045, -0.025, -0.020, 0.010, 0.0186), (0.025, 0.045, -0.020, 0.010, 0.0186)])
    SPEC[R] = dict(a=[-xe, 0, 0], b=[xe, 0, 0], L=2 * xe, ri=ri, label="管内式超声波")
    PATHS[R] = [[[-0.099, 0, zp, ri], [-xb, 0, zp, ri], [-xb, 0, 0, ri], [xb, 0, 0, ri], [xb, 0, zp, ri], [0.099, 0, zp, ri]]]
    PINS[R] = [("pzt_a", "上游换能器", (-0.0622, 0, 0.0)), ("pzt_b", "下游换能器", (0.0622, 0, 0.0)),
               ("tube", "测量管（PFA）", (0.0, 0.004, ri + 0.001)), ("window", "端壁也是声窗", (0.058, 0.004, -0.006)),
               ("pcb", "计时电路", (0.02, 0.006, 0.0265)), ("port", "进口", (-0.09, 0, zp))]
    VIEWS[R] = dict(target=(0, 0.004, -0.004), dir=(0.18, -1, 0.42), dist=0.30)


# ======================================================================
# 2. 夹装式超声波：夹在管外，V 字声路（声波在对面管壁反射一次）
# ======================================================================
def build_usc():
    R = "usc"
    ri, ro = 0.0048, 0.00635
    part(R, "usc_tube", "pfa", Tube((-0.13, 0, 0), (0.13, 0, 0), ri, ro))
    liquid(R, "usc_liquid", [Cyl((-0.13, 0, 0), (0.13, 0, 0), ri * 0.97)])
    hd = shell(-0.048, 0.048, -0.016, 0.016, 0.0052, 0.033, 0.0016)
    hd = boolean(hd, [Box(-0.045, 0.045, -0.0138, 0.0138, 0.0045, 0.0075), Cyl((-0.06, 0, 0), (0.06, 0, 0), ro + 0.0002)])
    part(R, "usc_head", "case", hd)
    jaw = boolean(RBox(-0.034, 0.034, -0.016, 0.016, -0.017, -0.0045), [Cyl((-0.06, 0, 0), (0.06, 0, 0), ro + 0.0002)])
    part(R, "usc_jaw", "case_dark", jaw)
    for sx in (-1, 1):
        part(R, f"usc_screw_{sx}", "steel", Cyl((sx * 0.027, 0.011, -0.019), (sx * 0.027, 0.011, 0.012), 0.0018, seg=16), cut=None)
    # 楔块：声束在楔块和管壁里斜着走，进管后到底部反射，再斜着回到另一只换能器
    a = 0.012
    d = Vector((a, 0, -2 * ri)).normalized()
    tvec = Vector((-d.z, 0, d.x))  # 斜面方向
    for s, tag in ((-1, "a"), (1, "b")):
        ent = Vector((s * a, 0, ro))
        dd = Vector((-s * d.x * -1, 0, d.z)) if s < 0 else Vector((-d.x, 0, d.z))
        # dd：从楔块指向管子的方向（a 侧向右下，b 侧向左下）
        dd = Vector((d.x, 0, d.z)) if s < 0 else Vector((-d.x, 0, d.z))
        P = ent - dd * 0.0145
        tt = Vector((-dd.z, 0, dd.x))
        e1, e2 = P - tt * 0.0072, P + tt * 0.0072
        if s < 0:
            poly = [(-0.035, 0.0066), (-0.0065, 0.0066), (-0.0065, 0.0215), (max(e1.x, e2.x), max(e1.z, e2.z)),
                    (min(e1.x, e2.x), min(e1.z, e2.z)), (-0.035, 0.0098)]
        else:
            poly = [(0.0065, 0.0066), (0.035, 0.0066), (0.035, 0.0098), (max(e1.x, e2.x), min(e1.z, e2.z)),
                    (min(e1.x, e2.x), max(e1.z, e2.z)), (0.0065, 0.0215)]
        part(R, f"usc_wedge_{tag}", "wedge", Prism(poly, -0.0095, 0.0095))
        part(R, f"usc_pzt_{tag}", "piezo", Cyl(tuple(P), tuple(P - dd * 0.0019), 0.0045))
        part(R, f"usc_backing_{tag}", "backing", Cyl(tuple(P - dd * 0.0019), tuple(P - dd * 0.0075), 0.0045))
    part(R, "usc_pcb", "pcb", Box(-0.042, 0.042, -0.012, 0.012, 0.0262, 0.0278))
    board_parts(R, -0.040, 0.030, -0.012, 0.012, 0.0278)
    panel_face(R, -0.048, 0.048, -0.016, 0.016, 0.033)
    for x in (-0.0445, 0.0445):
        screw(R, (x, 0.0125, 0.033), (0, 0, 1), 0.0012)
    for sx in (-1, 1):
        screw(R, (sx * 0.027, 0.011, 0.0330), (0, 0, 1), 0.0022)
        deco(R, "steel", Cyl((sx * 0.027, 0.011, -0.0205), (sx * 0.027, 0.011, -0.0170), 0.0032, seg=6))
    for s, tag in ((-1, "a"), (1, "b")):
        part(R, f"usc_wire_{tag}", "wire_r", Poly(curve([(s * 0.0255, 0.0008, 0.0215), (s * 0.024, 0.0008, 0.0245), (s * 0.018, 0.0008, 0.0262)]), 0.0005, seg=8), cut=None)
    gland(R, (0.048, 0.006, 0.020), (1, 0, 0), 0.0036)
    cable(R, [(0.055, 0.006, 0.020), (0.068, 0.006, 0.021), (0.082, 0.012, 0.030), (0.088, 0.017, 0.044)])
    plate(R, "usc_plate", -0.034, 0.010, -0.0164, -0.0159, 0.011, 0.028, ["夹装式超声波", "不切管 · 两侧螺钉夹紧", ">流向"])
    mount(R, (-0.118, 0.118), (-0.032, 0.050), 0.026, [(-0.090, 0, ro), (0.098, 0, ro)], [(-0.012, 0.012, -0.015, -0.007, 0.0155)])
    SPEC[R] = dict(p1=[-a, 0, ri], refl=[0, 0, -ri], p2=[a, 0, ri], ri=ri, ro=ro, label="夹装式超声波")
    PATHS[R] = [[[-0.13, 0, 0, ri], [0.13, 0, 0, ri]]]
    PINS[R] = [("pzt_a", "换能器 A", (-0.024, 0, 0.016)), ("pzt_b", "换能器 B", (0.024, 0, 0.016)),
               ("wedge", "楔块：让声束斜着进管", (-0.016, 0.004, 0.009)), ("refl", "管底反射点", (0, 0.003, -ri)),
               ("tube", "原有的 PFA 管，不用切开", (-0.075, 0.003, ro)), ("jaw", "夹具", (0.0, 0.004, -0.012))]
    VIEWS[R] = dict(target=(0, 0.004, 0.006), dir=(0.15, -1, 0.35), dist=0.29)


# ======================================================================
# 3. 卡门涡街：梯形发生体后面交替甩出旋涡，薄壁后的压电片数频率
# ======================================================================
def build_vor():
    R = "vor"
    rb = 0.007
    xs, d = -0.0138, 0.0040
    body = RBox(-0.05, 0.05, -0.016, 0.016, -0.016, 0.016)
    liquid(R, "vor_liquid", [Cyl((-0.076, 0, 0), (0.076, 0, 0), rb * 0.97)])
    xsen = 0.009
    boolean(body, [Cyl((-0.06, 0, 0), (0.06, 0, 0), rb), Cyl((xsen, 0, 0.004), (xsen, 0, 0.02), 0.0030)])
    part(R, "vor_body", "pfa", body)
    poly = [(xs - 0.0022, -d / 2), (xs + 0.0028, -0.0008), (xs + 0.0028, 0.0008), (xs - 0.0022, d / 2)]
    part(R, "vor_shedder", "pvdf", Prism(poly, -0.0076, 0.0076))
    # 检测探头：从垂直安装孔插进去，尖端伸进发生体下游的流里，压电片封在 PFA 套里（参考 SMC US9360354）
    probe = Cyl((xsen, 0, 0.0035), (xsen, 0, 0.0175), 0.0026, seg=32)
    probe = boolean(probe, [Cyl((xsen, 0, 0.0158), (xsen, 0, 0.0175), 0.0045, seg=32)], "UNION")
    probe = boolean(probe, [Cyl((xsen, 0, 0.0050), (xsen, 0, 0.019), 0.0015, seg=24)])
    part(R, "vor_probe", "ptfe", probe)
    part(R, "vor_pzt", "piezo", Box(xsen - 0.0011, xsen + 0.0011, -0.0004, 0.0004, 0.0052, 0.0128))
    part(R, "vor_seal", "pvdf", Lathe([(0.0026, 0.0095), (0.0031, 0.0098), (0.0031, 0.0106), (0.0026, 0.0109)], (xsen, 0, 0), (xsen, 0, 1), seg=32))
    part(R, "vor_wire", "wire_r", Poly([(xsen, 0.0002, 0.0128), (xsen, 0.0002, 0.0195), (0.0, 0.0008, 0.026)], 0.0004, seg=8), cut=None)
    head(R, -0.046, 0.046, -0.016, 0.016, 0.016, 0.040)
    for s, tag in ((-1, "a"), (1, "b")):
        port(R, f"vor_port_{tag}", (s * 0.05, 0, 0), (s * 0.076, 0, 0), rb, 0.0095, 0.0145)
    for x in (-0.043, 0.043):                            # 机身和表头用长螺钉拉在一起
        for y in (0.0115,):
            screw(R, (x, y, -0.016), (0, 0, -1), 0.0018)
    plate(R, "vor_plate", -0.040, -0.002, -0.0164, -0.0159, -0.012, 0.010, ["卡门涡街流量计", "没有转动件", ">流向"])
    mount(R, (-0.118, 0.118), (-0.036, 0.060), 0.027, [(s * 0.100, 0, 0.0095) for s in (-1, 1)], [(-0.035, -0.015, -0.010, 0.010, 0.0155), (0.015, 0.035, -0.010, 0.010, 0.0155)])
    SPEC[R] = dict(xs=xs, d=d, D=2 * rb, xsen=xsen, label="卡门涡街")
    PATHS[R] = [[[-0.076, 0, 0, rb], [0.076, 0, 0, rb]]]
    PINS[R] = [("shedder", "旋涡发生体", (xs, 0.0, d / 2 + 0.001)), ("probe", "检测探头：尖端伸进流里", (xsen, 0.0, 0.0040)), ("pzt", "压电片（封在 PTFE 套里）", (xsen, 0.0, 0.0115)),
               ("bore", "测量通道", (0.036, 0.003, -rb)), ("pcb", "数频率的电路", (0.02, 0.006, 0.030))]
    VIEWS[R] = dict(target=(0, 0.004, 0.006), dir=(0.15, -1, 0.40), dist=0.27)


# ======================================================================
# 4. 叶轮式：切向射流冲叶轮，叶片里嵌磁铁，霍尔元件隔着壁数脉冲
# ======================================================================
def build_pad():
    R = "pad"
    rc, zj, rj = 0.020, -0.0135, 0.0035
    body = RBox(-0.034, 0.034, -0.012, 0.012, -0.034, 0.030)
    liquid(R, "pad_liquid", [Cyl((0, -0.0083, 0), (0, 0.0083, 0), rc * 0.985), Cyl((-0.060, 0, zj), (0.060, 0, zj), rj * 0.97)])
    boolean(body, [Cyl((0, -0.0085, 0), (0, 0.0085, 0), rc), Cyl((0, -0.02, 0), (0, -0.008, 0), 0.0190),   # 后一个是前脸的观察窗
                   Cyl((-0.06, 0, zj), (-0.008, 0, zj), rj),
                   Cyl((0.008, 0, zj), (0.06, 0, zj), rj), Cyl((0, 0, 0.0215), (0, 0, 0.033), 0.0032),
                   Cyl((0, 0.0085 - 0.001, 0), (0, 0.0108, 0), 0.0029)])
    part(R, "pad_body", "pfa", body)
    # 转子：轮毂 + 6 片叶片，两片叶片里嵌磁铁；整个转子不切，方便看清楚
    hub = Cyl((0, -0.006, 0), (0, 0.006, 0), 0.0042)
    blades = []
    for i in range(6):
        a = 2 * math.pi * i / 6
        ca, sa = math.cos(a), math.sin(a)
        q = [(0.0035, -0.0008), (0.0178, -0.0008), (0.0178, 0.0008), (0.0035, 0.0008)]
        poly = [(x * ca - y * sa, x * sa + y * ca) for x, y in q]
        blades.append(Prism(poly, -0.0058, 0.0058))
    rotor = boolean(hub, blades, "UNION")
    rotor = boolean(rotor, [Cyl((0, -0.01, 0), (0, 0.01, 0), 0.0012)])
    part(R, "pad_rotor", "pvdf", rotor, cut=None)
    for i, mat in ((0, "mag_n"), (3, "mag_s")):
        a = 2 * math.pi * i / 6
        c = (0.0130 * math.cos(a), 0, 0.0130 * math.sin(a))
        part(R, f"pad_magnet_{i}", mat, Cyl((c[0], -0.0024, c[2]), (c[0], 0.0024, c[2]), 0.0016, seg=20), cut=None)
    part(R, "pad_shaft", "ceramic", Cyl((0, -0.0082, 0), (0, 0.0105, 0), 0.0011, seg=16), cut=None)
    part(R, "pad_bearing", "sapphire", Tube((0, 0.0076, 0), (0, 0.0106, 0), 0.00115, 0.0028, seg=24), cut=None)
    part(R, "pad_hall", "chip", Box(-0.0016, 0.0016, -0.0012, 0.0012, 0.0217, 0.0229), cut=None)
    part(R, "pad_hall_leg", "steel", Box(-0.0010, 0.0010, -0.0003, 0.0003, 0.0229, 0.0318), cut=None)
    head(R, -0.034, 0.034, -0.012, 0.012, 0.030, 0.050)
    for s, tag in ((-1, "a"), (1, "b")):
        port(R, f"pad_port_{tag}", (s * 0.034, 0, zj), (s * 0.060, 0, zj), rj, 0.0060, 0.0095)
    # 前盖：透明窗 + 压圈 + 一圈螺钉，合上外壳时才看得见
    part(R, "pad_window", "clear", Cyl((0, -0.0135, 0), (0, -0.0119, 0), 0.0205, seg=48), cover=True)
    part(R, "pad_frontring", "case_dark", Tube((0, -0.0155, 0), (0, -0.0119, 0), 0.0200, 0.0262, seg=56), cover=True)
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        part(R, f"pad_fs{i}", "steel", Cyl((0.0232 * math.cos(a), -0.0170, 0.0232 * math.sin(a)), (0.0232 * math.cos(a), -0.0154, 0.0232 * math.sin(a)), 0.0014, seg=14), cover=True)
    # 磁铁外面再包一层：叶片端头的加厚
    plate(R, "pad_plate", -0.020, 0.020, -0.0124, -0.0119, 0.0325, 0.0415, ["叶轮式流量计", "霍尔脉冲输出"])
    mount(R, (-0.104, 0.104), (-0.048, 0.066), 0.024, [(s * 0.084, zj, 0.0060) for s in (-1, 1)], [(-0.024, -0.010, -0.028, 0.020, 0.0115), (0.010, 0.024, -0.028, 0.020, 0.0115)])
    SPEC[R] = dict(rc=rc, zj=zj, rj=rj, rtip=0.0178, rmag=0.0130, blades=6, magnets=2, label="叶轮式")
    PATHS[R] = [[[-0.060, 0, zj, rj], [-0.010, 0, zj, rj], [0.010, 0, zj, rj], [0.060, 0, zj, rj]]]
    SPEC[R]["swirl"] = [list(p) + [0.003] for p in arc((0, 0, 0), 0.0105, -90, 270, 36)]
    PINS[R] = [("rotor", "叶轮（PVDF）", (-0.008, -0.004, 0.012)), ("magnet", "嵌在叶片里的磁铁", (0.013, -0.003, 0.0)),
               ("hall", "霍尔元件（壁外）", (0, 0.0, 0.0225)), ("jet", "进口射流冲叶片下沿", (-0.022, 0.0, zj)),
               ("bearing", "蓝宝石轴承", (0, 0.009, 0.0025)), ("chamber", "叶轮室", (0.016, 0.004, 0.012))]
    VIEWS[R] = dict(target=(0, 0.002, 0.008), dir=(0.12, -1, 0.30), dist=0.28)


# ======================================================================
# 5. 浮子式：锥形管里浮子停在力平衡的高度
# ======================================================================
def build_flt():
    R = "flt"
    z0, z1, r0, r1, ro = -0.075, 0.075, 0.0055, 0.0095, 0.0135
    part(R, "flt_tube", "pfa_clear", Lathe([(r0, z0), (ro, z0), (ro, z1), (r1, z1)], (0, 0, 0), (0, 0, 1), seg=56))
    zi, zo = -0.086, 0.086
    liquid(R, "flt_liquid", [Lathe([(0, z0 - 0.014), (r0 * 0.97, z0 - 0.014), (r0 * 0.97, z0), (r1 * 0.98, z1), (r1 * 0.98, z1 + 0.014), (0, z1 + 0.014)], (0, 0, 0), (0, 0, 1), seg=40),
           Cyl((-0.044, 0, zi), (0, 0, zi), 0.0039), Cyl((0, 0, zo), (0.044, 0, zo), 0.0039)])
    blk = RBox(-0.017, 0.017, -0.017, 0.017, -0.097, z0)
    boolean(blk, [Cyl((-0.04, 0, zi), (0, 0, zi), 0.004), Cyl((0, 0, zi - 0.004), (0, 0, z0 + 0.001), r0)])
    part(R, "flt_block_lo", "pfa", blk)
    blk = RBox(-0.017, 0.017, -0.017, 0.017, z1, 0.097)
    boolean(blk, [Cyl((0, 0, z1 - 0.001), (0, 0, zo + 0.004), r1), Cyl((0, 0, zo), (0.04, 0, zo), 0.004)])
    part(R, "flt_block_hi", "pfa", blk)
    part(R, "flt_rod", "ptfe", Cyl((0, 0, -0.090), (0, 0, 0.090), 0.0010, seg=16), cut=None)
    zr = -0.068
    prof = [(0.0013, -0.007), (0.0030, -0.0075), (0.0046, -0.0025), (0.0050, 0.0012), (0.0050, 0.0022), (0.0032, 0.0040), (0.0013, 0.0040)]
    part(R, "flt_float", "ptfe", Lathe([(r, h + zr) for r, h in prof], (0, 0, 0), (0, 0, 1), seg=40), cut=None)
    part(R, "flt_float_edge", "accent", Lathe([(0.00495, zr + 0.0012), (0.00512, zr + 0.0012), (0.00512, zr + 0.0022), (0.00495, zr + 0.0022)],
                                               (0, 0, 0), (0, 0, 1), seg=40), cut=None)
    part(R, "flt_stop", "ptfe", Tube((0, 0, -0.0765), (0, 0, -0.0748), 0.0011, 0.0034, seg=24), cut=None)
    part(R, "flt_scale", "panel_grey", Box(-0.0135, 0.0135, 0.0172, 0.0192, z0, z1), cut=None)
    for i in range(13):
        z = -0.060 + i * 0.010
        w = 0.0075 if i % 2 == 0 else 0.0045
        part(R, f"flt_tick_{i}", "tick", Box(-w, w, 0.0164, 0.0172, z - 0.0004, z + 0.0004), cut=None)
    part(R, "flt_rail", "case_dark", Box(0.0140, 0.0175, 0.003, 0.016, z0, z1), cut=None)
    part(R, "flt_switch", "case_dark", RBox(0.0140, 0.0235, -0.004, 0.010, -0.036, -0.024), cut=None)
    part(R, "flt_switch_led", "led_a", Box(0.0235, 0.0242, -0.002, 0.002, -0.032, -0.028), cut=None)
    port(R, "flt_port_a", (-0.017, 0, zi), (-0.044, 0, zi), 0.004, 0.0064, 0.0105)
    port(R, "flt_port_b", (0.017, 0, zo), (0.044, 0, zo), 0.004, 0.0064, 0.0105)
    for z0_, z1_ in ((z0, z0 + 0.009), (z1 - 0.009, z1)):   # 锥管两端的锁紧环
        part(R, f"flt_lock_{z0_}", "nut", NutObj((0, 0, z0_ if z0_ < 0 else z1_), (0, 0, z1_ if z0_ < 0 else z0_), 0.0168, ro * 1.005, ribs=20))
    for sx in (-1, 1):                                   # 拉杆，把上下两块拉在一起
        deco(R, "steel", Cyl((sx * 0.0145, 0.0135, z0 - 0.001), (sx * 0.0145, 0.0135, z1 + 0.001), 0.0016, seg=14))
        screw(R, (sx * 0.0125, 0.0125, 0.097), (0, 0, 1), 0.0020)
    gland(R, (0.0235, 0.004, -0.0345), (1, 0, 0), 0.0022)
    cable(R, [(0.028, 0.004, -0.0345), (0.040, 0.005, -0.036), (0.050, 0.014, -0.050), (0.052, 0.021, -0.070)], 0.0014)
    deco(R, "yellow", RBox(-0.0125, -0.0095, 0.0155, 0.0166, -0.032, -0.028, 0.0003, 1))   # 报警点标记
    plate(R, "flt_plate", -0.015, 0.015, -0.0174, -0.0169, 0.079, 0.093, ["浮子式流量计", "不用电 · 看高度"])
    mount(R, (-0.064, 0.064), (-0.118, 0.118), 0.026, [(-0.058, zi, 0.0064), (0.058, zo, 0.0064)], [(-0.010, 0.010, -0.093, -0.079, 0.0165), (-0.010, 0.010, 0.079, 0.093, 0.0165)])
    # 闭合轮廓绕一圈求体积（含中心导杆孔那条边，孔自动扣掉）
    vol = 0.0
    for (ra, ha), (rb_, hb) in zip(prof, prof[1:] + prof[:1]):
        vol += math.pi * (hb - ha) * (ra * ra + ra * rb_ + rb_ * rb_) / 3
    vol = abs(vol)
    SPEC[R] = dict(z0=z0, z1=z1, r0=r0, r1=r1, rf=0.0050, rrod=0.0010, zrest=zr, zmax=0.062, vol=vol, rho_f=2150,
                   switch_z=-0.030, ticks=[-0.060 + i * 0.010 for i in range(13)], label="浮子式")
    PATHS[R] = [[[-0.044, 0, zi, 0.004], [0, 0, zi, 0.004], [0, 0, z0, r0], [0, 0, z1, r1], [0, 0, zo, 0.004], [0.044, 0, zo, 0.004]]]
    PINS[R] = [("float", "浮子（读上沿）", (0.006, 0, zr + 0.002)), ("tube", "锥形 PFA 管：越往上越粗", (-0.012, 0.0, 0.03)),
               ("rod", "导杆", (0.0, 0.0, 0.045)), ("switch", "下限报警开关", (0.024, 0.004, -0.030)), ("scale", "刻度", (-0.011, 0.0164, 0.06))]
    VIEWS[R] = dict(target=(0, 0.004, 0.0), dir=(0.22, -1, 0.18), dist=0.51)


# ======================================================================
# 6. 差压式：孔板前后两个隔膜压力传感器
# ======================================================================
def build_dp():
    R = "dp"
    rb, ro_ = 0.005, 0.0013
    xt = 0.026
    body = RBox(-0.060, 0.060, -0.016, 0.016, -0.016, 0.012)
    liquid(R, "dp_liquid", [Cyl((-0.086, 0, 0), (-0.0016, 0, 0), rb * 0.97), Cyl((0.0016, 0, 0), (0.086, 0, 0), rb * 0.97), Cyl((-0.003, 0, 0), (0.003, 0, 0), ro_ * 0.96, seg=24)]
           + [Cyl((s * xt, 0, 0), (s * xt, 0, 0.0089), 0.0021, seg=24) for s in (-1, 1)])
    cut = [Cyl((-0.07, 0, 0), (0.07, 0, 0), rb), Cyl((-0.0016, 0, 0), (0.0016, 0, 0), 0.0073)]
    for s in (-1, 1):
        cut += [Cyl((s * xt, 0, 0), (s * xt, 0, 0.0095), 0.0022), Cyl((s * xt, 0, 0.0085), (s * xt, 0, 0.02), 0.0086)]
    part(R, "dp_body", "pfa", boolean(body, cut))
    part(R, "dp_orifice", "pvdf", Tube((-0.0015, 0, 0), (0.0015, 0, 0), ro_, 0.0072))
    for s, tag in ((-1, "a"), (1, "b")):
        x = s * xt
        part(R, f"dp_diaphragm_{tag}", "sapphire", Cyl((x, 0, 0.0090), (x, 0, 0.0098), 0.0083))
        sb = boolean(Cyl((x, 0, 0.0098), (x, 0, 0.0262), 0.0083), [Cyl((x, 0, 0.0097), (x, 0, 0.0235), 0.0062)])
        part(R, f"dp_sensor_{tag}", "ceramic", sb)
        part(R, f"dp_gauge_{tag}", "chip", Box(x - 0.003, x + 0.003, -0.002, 0.002, 0.0098, 0.0106))
        part(R, f"dp_seal_{tag}", "rubber", Tube((x, 0, 0.0086), (x, 0, 0.0091), 0.0060, 0.0083))
        port(R, f"dp_port_{tag}", (s * 0.060, 0, 0), (s * 0.086, 0, 0), rb, 0.0075, 0.012)
    head(R, -0.060, 0.060, -0.016, 0.016, 0.012, 0.040)
    for s in (-1, 1):                                    # 传感器引线和压紧螺母
        part(R, f"dp_wire_{s}", "wire_r", Poly(curve([(s * xt, 0.0006, 0.0104), (s * xt + 0.002, 0.0006, 0.018), (s * xt, 0.0006, 0.0245)]), 0.0005, seg=8), cut=None)
        part(R, f"dp_lock_{s}", "steel", Tube((s * xt, 0, 0.0122), (s * xt, 0, 0.0160), 0.0084, 0.0108))
        for y in (0.012,):
            screw(R, (s * 0.053, y, -0.016), (0, 0, -1), 0.0018)
    plate(R, "dp_plate", -0.022, 0.022, -0.0164, -0.0159, -0.012, 0.008, ["差压式流量计", "孔板 + 两只压力传感器", ">流向"])
    mount(R, (-0.128, 0.128), (-0.036, 0.060), 0.027, [(s * 0.110, 0, 0.0075) for s in (-1, 1)], [(-0.045, -0.025, -0.012, 0.006, 0.0155), (0.025, 0.045, -0.012, 0.006, 0.0155)])
    D, dd = 2 * rb, 2 * ro_
    SPEC[R] = dict(xt=xt, D=D, d=dd, beta=dd / D, label="差压式")
    PATHS[R] = [[[-0.086, 0, 0, rb], [-0.004, 0, 0, rb], [-0.0015, 0, 0, ro_ * 1.05], [0.0015, 0, 0, ro_ * 1.0],
                 [0.006, 0, 0, ro_ * 1.25], [0.018, 0, 0, rb * 0.85], [0.030, 0, 0, rb], [0.086, 0, 0, rb]]]
    PINS[R] = [("orifice", "孔板（节流）", (0.0, 0.0, ro_ + 0.002)), ("p1", "上游压力传感器", (-xt, 0, 0.0115)),
               ("p2", "下游压力传感器", (xt, 0, 0.0115)), ("diaphragm", "蓝宝石隔膜：只有它碰药液", (-xt + 0.006, 0.002, 0.0094)),
               ("tap", "取压孔", (xt, 0.0, 0.006))]
    VIEWS[R] = dict(target=(0, 0.004, 0.006), dir=(0.15, -1, 0.40), dist=0.31)


# ======================================================================
# 7. 热式质量流量控制器（N2）：旁路毛细管 + 两个绕组 + 层流元件 + 压电阀
# ======================================================================
def build_thm():
    R = "thm"
    zc, rc = -0.011, 0.0038
    xs, xo = 0.039, 0.0445       # 阀座、出口孔
    xi_t, xo_t = -0.040, 0.012   # 毛细管取气点、回气点
    zcap = 0.012
    body = RBox(-0.062, 0.062, -0.012, 0.012, -0.022, 0.0, 0.0008)
    cut = [Cyl((-0.075, 0, zc), (xs, 0, zc), rc), Cyl((xs, 0, zc - rc), (xs, 0, 0.001), 0.0012),
           Cyl((xo, 0, zc - rc), (xo, 0, 0.001), 0.0012), Cyl((xo - 0.0012, 0, zc), (0.075, 0, zc), rc),
           Cyl((xs, 0, -0.0012), (xs, 0, 0.002), 0.0080),
           Cyl((xi_t, 0, zc), (xi_t, 0, 0.001), 0.0009), Cyl((xo_t, 0, zc), (xo_t, 0, 0.001), 0.0009)]
    part(R, "thm_body", "steel", boolean(body, cut))
    lfe = Cyl((-0.028, 0, zc), (0.004, 0, zc), rc - 0.0001)
    holes = [Cyl((-0.03, 0, zc), (0.006, 0, zc), 0.0009, seg=16)]
    for i in range(6):
        a = math.pi / 6 + i * math.pi / 3
        holes.append(Cyl((-0.03, 0.0021 * math.cos(a), zc + 0.0021 * math.sin(a)), (0.006, 0.0021 * math.cos(a), zc + 0.0021 * math.sin(a)), 0.0009, seg=16))
    part(R, "thm_lfe", "steel_dark", boolean(lfe, holes))
    # 阀
    vb = boolean(Box(0.026, 0.054, -0.012, 0.012, 0.0, 0.0095), [Cyl((xs, 0, -0.001), (xs, 0, 0.0045), 0.0080), Cyl((xs, 0, 0.004), (xs, 0, 0.01), 0.0030)])
    part(R, "thm_valve_block", "steel", vb)
    part(R, "thm_diaphragm", "steel", Cyl((xs, 0, 0.0040), (xs, 0, 0.0052), 0.0079))
    part(R, "thm_plug", "steel_dark", Cyl((xs, 0, 0.0014), (xs, 0, 0.0040), 0.0021, seg=24))
    part(R, "thm_plunger", "steel_dark", Cyl((xs, 0, 0.0052), (xs, 0, 0.0085), 0.0028, seg=24))
    # 压电叠堆：通电伸长几十微米，隔着金属隔膜把阀芯压向阀座（参考 Horiba US8219329）
    for i in range(14):
        z = 0.0088 + i * 0.00155
        part(R, f"thm_stack_{i}", "piezo" if i % 2 == 0 else "electrode", Cyl((xs, 0, z), (xs, 0, z + 0.00155), 0.0052, seg=32))
    hs = boolean(Cyl((xs, 0, 0.0095), (xs, 0, 0.0335), 0.0090), [Cyl((xs, 0, 0.0094), (xs, 0, 0.0318), 0.0068)])
    part(R, "thm_stack_case", "steel_dark", hs)
    # 传感毛细管（放大画）：取一小股气，绕两组线圈
    cap_pts = [(xi_t, 0, -0.004), (xi_t, 0, zcap), (xo_t, 0, zcap), (xo_t, 0, -0.004)]
    capo = Poly(cap_pts, 0.0008, seg=24)
    capi = Poly([(xi_t, 0, -0.0046), (xi_t, 0, zcap), (xo_t, 0, zcap), (xo_t, 0, -0.0046)], 0.00052, seg=24)
    part(R, "thm_capillary", "steel", boolean(capo, [capi]))
    part(R, "thm_heat", "heat", Poly([(xi_t + 0.004, 0, zcap), (xo_t - 0.004, 0, zcap)], 0.00046, seg=16, uv=True), cut=None)
    xm = -0.014
    coils = [(xm - 0.0085, xm - 0.0012), (xm + 0.0012, xm + 0.0085)]
    for i, (a, b) in enumerate(coils):
        part(R, f"thm_winding_{'ud'[i]}", "copper", Lathe([(0.00082, a), (0.00165, a), (0.00165, b), (0.00082, b)], (0, 0, zcap), (1, 0, zcap), seg=32))
    part(R, "thm_sensor_cover", "steel_dark", shell(-0.050, 0.020, -0.010, 0.010, 0.0, 0.021, 0.0012))
    part(R, "thm_cover", "case", shell(-0.064, 0.064, -0.0135, 0.0135, -0.0005, 0.068, 0.0012))
    part(R, "thm_pcb", "pcb", Box(-0.060, 0.060, -0.011, 0.011, 0.040, 0.0416))
    part(R, "thm_chip", "chip", Box(-0.020, -0.004, -0.004, 0.006, 0.0416, 0.0432))
    board_parts(R, -0.002, 0.056, -0.011, 0.011, 0.0416)
    part(R, "thm_dsub", "steel", RBox(-0.030, 0.012, -0.0062, 0.0062, 0.068, 0.0690, 0.0004, 1), cut=None)
    part(R, "thm_dsub_shell", "steel", boolean(RBox(-0.020, 0.002, -0.0045, 0.0045, 0.069, 0.0750, 0.0012), [RBox(-0.0193, 0.0013, -0.0038, 0.0038, 0.0700, 0.0770, 0.0010)]), cut=None)
    part(R, "thm_dsub_in", "bezel", Box(-0.0190, 0.0010, -0.0036, 0.0036, 0.0690, 0.0742), cut=None)
    for i in range(9):
        x = -0.0175 + i * 0.00211
        deco(R, "gold", Cyl((x, 0.0012 if i % 2 else -0.0012, 0.0740), (x, 0.0012 if i % 2 else -0.0012, 0.0747), 0.00045, seg=8))
    for x in (-0.0255, 0.0075):
        deco(R, "steel", Cyl((x, 0, 0.069), (x, 0, 0.0735), 0.0021, seg=6))
    deco(R, "key", *[Cyl((0.026 + i * 0.006, 0.004, 0.068), (0.026 + i * 0.006, 0.004, 0.0688), 0.0018, seg=16) for i in range(2)])
    for s, tag in ((-1, "u"), (1, "d")):
        part(R, f"thm_lead_{tag}", "wire_r", Poly(curve([(-0.014 + s * 0.007, 0.0008, zcap + 0.0016), (-0.014 + s * 0.009, 0.0008, 0.024), (-0.014 + s * 0.006, 0.0008, 0.0400)]), 0.0005, seg=8), cut=None)
    part(R, "thm_stack_wire", "wire_r", Poly(curve([(xs, 0.0008, 0.0335), (xs + 0.003, 0.0008, 0.037), (xs + 0.001, 0.0008, 0.0402)]), 0.0005, seg=8), cut=None)
    for x in (-0.056, 0.056):
        screw(R, (x, 0.0060, -0.022), (0, 0, -1), 0.0018)
    for x in (0.0285, 0.0495):
        screw(R, (x, 0.0085, 0.0095), (0, 0, 1), 0.0012)
    plate(R, "thm_plate", -0.050, 0.016, -0.0139, -0.0134, 0.012, 0.050, ["质量流量控制器", "N₂ · 10 SLM（示例）", ">流向"])
    mount(R, (-0.122, 0.122), (-0.040, 0.086), 0.022, [], [(-0.050, -0.030, -0.018, -0.004, 0.0115), (0.030, 0.050, -0.018, -0.004, 0.0115)])
    part(R, "thm_led", "led_g", Box(0.040, 0.045, 0.003, 0.008, 0.068, 0.0692), cut=None)
    for s, tag in ((-1, "a"), (1, "b")):
        port(R, f"thm_port_{tag}", (s * 0.062, 0, zc), (s * 0.090, 0, zc), 0.0030, 0.0048, 0.0098, mat="steel", nut_mat="steel", nut_frac=(0.22, 0.62), more=0.030, liquid=False)
    SPEC[R] = dict(zc=zc, rc=rc, cap=[list(p) for p in cap_pts], zcap=zcap, xm=xm, coils=coils, xs=xs,
                   heat=[xi_t + 0.004, xo_t - 0.004], lfe=[-0.028, 0.004], label="热式 MFC")
    PATHS[R] = [[[-0.090, 0, zc, rc], [-0.030, 0, zc, rc], [0.006, 0, zc, rc], [xs, 0, zc, rc * 0.9], [xs, 0, 0.0005, 0.0011],
                 [xo, 0, 0.0005, 0.0011], [xo, 0, zc, 0.0012], [0.090, 0, zc, rc]],
                [[xi_t, 0, zc, 0.0004], [xi_t, 0, zcap, 0.0004], [xo_t, 0, zcap, 0.0004], [xo_t, 0, zc, 0.0004]]]
    PINS[R] = [("cap", "传感毛细管（放大画）", (xi_t, 0.0, 0.006)), ("coil_u", "上游绕组", (coils[0][0] + 0.003, 0, zcap + 0.0018)),
               ("coil_d", "下游绕组", (coils[1][1] - 0.003, 0, zcap + 0.0018)), ("lfe", "层流元件（主流走这里）", (-0.012, 0.0, zc + rc)),
               ("valve", "压电阀（叠堆推隔膜）", (xs + 0.0055, 0.0, 0.022)), ("seat", "阀座", (xs, 0, 0.0012)), ("pcb", "控制电路", (0.03, 0.006, 0.0418))]
    VIEWS[R] = dict(target=(0, 0.004, 0.018), dir=(0.15, -1, 0.35), dist=0.31)


# ======================================================================
# 8. 科里奥利：双 U 管反相振动，有流量时两条腿的相位错开
# ======================================================================
def build_cor():
    R = "cor"
    xl, yt, za, rr = 0.024, 0.0095, -0.072, 0.024
    zt = 0.012
    man = RBox(-0.042, 0.042, -0.020, 0.020, 0.0, 0.026)
    cut = []
    for s in (-1, 1):
        cut += [Cyl((s * 0.07, 0, zt), (s * xl, 0, zt), 0.0040), Cyl((s * xl, -yt - 0.002, zt), (s * xl, yt + 0.002, zt), 0.0032)]
        for ty in (-yt, yt):
            cut.append(Cyl((s * xl, ty, zt), (s * xl, ty, -0.002), 0.0028))
    part(R, "cor_manifold", "pfa", boolean(man, cut))
    U = [(-xl, 0, 0.002)] + arc((0, 0, za), rr, 180, 360, 28) + [(xl, 0, 0.002)]
    U[1] = (-xl, 0, za)
    for tag, ty in (("A", -yt), ("B", yt)):
        pts = [(x, ty, z) for x, _, z in U]
        o = Poly(pts, 0.0031, seg=24)
        if tag == "A":
            boolean(o, [Poly(pts, 0.0021, seg=24)])
            part(R, f"cor_tube{tag}", "pfa", o, cut=("half", ty))
        else:
            part(R, f"cor_tube{tag}", "pfa", o, cut=None)
        for s in (-1, 1):
            part(R, f"cor_node{tag}_{s}", "pvdf", Box(s * xl - 0.006, s * xl + 0.006, ty - 0.0045 if tag == "A" else ty - 0.0045,
                                                         ty + 0.0045, -0.0135, -0.0115), cut=None)
    liquid(R, "cor_tubeA_liquid", [Poly([(x, -yt, z) for x, _, z in U], 0.00205, seg=16)], y0=-yt + 0.0009)
    liquid(R, "cor_liquid", [Cyl((s * 0.068, 0, zt), (s * xl, 0, zt), 0.0039) for s in (-1, 1)])
    zap = za - rr
    # 驱动器在 U 管底部；拾振器在两条腿上。线圈装在 A 管，磁铁装在 B 管
    def pair(name, x, z):
        part(R, f"cor_{name}_coilA", "copper", Cyl((x, -yt + 0.0031, z), (x, -0.0004, z), 0.0034, seg=24), cut=None)
        part(R, f"cor_{name}_magB", "mag_n", Cyl((x, 0.0006, z), (x, yt - 0.0029, z), 0.0018, seg=20), cut=None)
    pair("drv", 0.0, zap)
    zpo = -0.052
    pair("poIn", -xl, zpo)
    pair("poOut", xl, zpo)
    part(R, "cor_case", "case", shell(-0.050, 0.050, -0.024, 0.024, -0.112, 0.0005, 0.0015))
    head(R, -0.036, 0.036, -0.020, 0.020, 0.026, 0.056)
    for s, tag in ((-1, "a"), (1, "b")):
        port(R, f"cor_port_{tag}", (s * 0.042, 0, zt), (s * 0.068, 0, zt), 0.0040, 0.0064, 0.0110)
    for x in (-0.046, 0.046):                             # 下罩壳法兰和螺钉
        part(R, f"cor_ear_{x}", "case", RBox(x - 0.010, x + 0.010, -0.0245, 0.0245, -0.0012, 0.0022, 0.0006))
        screw(R, (x + math.copysign(0.0065, x), 0.018, 0.0022), (0, 0, 1), 0.0018)
    for s in (-1, 1):                                    # 拾振器引线沿罩壳壁往上走
        part(R, f"cor_wire_{s}", "wire_r", Poly(curve([(s * xl, -0.0005, zpo + 0.003), (s * (xl + 0.010), 0.003, zpo + 0.012), (s * 0.0445, 0.010, -0.030), (s * 0.0445, 0.012, -0.004)]), 0.0006, seg=8), cut=None)
    plate(R, "cor_plate", -0.030, 0.030, -0.0244, -0.0239, -0.060, -0.030, ["科里奥利流量计", "直接测质量和密度", ">流向"])
    mount(R, (-0.112, 0.112), (-0.124, 0.070), 0.032, [(s * 0.092, zt, 0.0064) for s in (-1, 1)], [(-0.034, -0.014, 0.004, 0.022, 0.0195), (0.014, 0.034, 0.004, 0.022, 0.0195)])
    SPEC[R] = dict(xl=xl, yt=yt, za=za, rr=rr, zap=zap, znode=-0.0125, zpo=zpo, label="科里奥利")
    UA = [[x, -yt, z, 0.0019] for x, _, z in U]
    UB = [[x, yt, z, 0.0019] for x, _, z in U]
    PATHS[R] = [[[-0.068, 0, zt, 0.004], [-xl, -yt, zt, 0.0019]] + UA + [[xl, -yt, zt, 0.0019], [0.068, 0, zt, 0.004]],
                [[-0.068, 0, zt, 0.004], [-xl, yt, zt, 0.0019]] + UB + [[xl, yt, zt, 0.0019], [0.068, 0, zt, 0.004]]]
    PINS[R] = [("drv", "驱动器（让管子振起来）", (0.0, -0.004, zap - 0.004)), ("poIn", "进口侧拾振器", (-xl - 0.004, -0.004, zpo)),
               ("poOut", "出口侧拾振器", (xl + 0.004, -0.004, zpo)), ("tube", "测量管：一对 PFA U 管", (-0.036, -yt, -0.08)),
               ("node", "节点板：振动从这里往下才有", (xl + 0.007, -0.002, -0.0125)), ("manifold", "分流块", (-0.03, 0.0, 0.020))]
    VIEWS[R] = dict(target=(0, 0.0, -0.035), dir=(0.30, -1, 0.30), dist=0.44)


# ======================================================================
# 9. 电磁：上下线圈产生磁场，导电液体切割磁场，左右电极上出电压
# ======================================================================
def build_mag():
    R = "mag"
    Ri = 0.0125
    tube = Tube((-0.050, 0, 0), (0.050, 0, 0), 0.0145, 0.0160)
    liner = Tube((-0.0595, 0, 0), (0.0595, 0, 0), Ri, 0.0145)
    for s in (-1, 1):
        liner = boolean(liner, [Tube((s * 0.058, 0, 0), (s * 0.0595, 0, 0), 0.0130, 0.026)], "UNION")
    ecut = [Cyl((0, -0.03, 0), (0, 0.03, 0), 0.0017, seg=16)]
    part(R, "mag_tube", "steel", boolean(tube, [Cyl((0, -0.03, 0), (0, 0.03, 0), 0.0017, seg=16)]), cut="quarter")
    part(R, "mag_liner", "pfa", boolean(liner, ecut), cut="quarter")
    for s, tag in ((-1, "a"), (1, "b")):
        fl = Tube((s * 0.050, 0, 0), (s * 0.058, 0, 0), 0.0145, 0.036)
        holes = [Cyl((s * 0.045, 0.029 * math.cos(a), 0.029 * math.sin(a)), (s * 0.063, 0.029 * math.cos(a), 0.029 * math.sin(a)), 0.003, seg=16)
                 for a in (math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4)]
        part(R, f"mag_flange_{tag}", "steel", boolean(fl, holes), cut="quarter")
    for s, tag in ((1, "top"), (-1, "bot")):
        sh = Tube((-0.030, 0, 0), (0.030, 0, 0), 0.0166, 0.0226)
        sh = boolean(sh, [Box(-0.04, 0.04, -0.04, 0.04, -0.04 if s > 0 else 0.0, 0.0 if s > 0 else 0.04),
                          Box(-0.04, 0.04, -0.04, -0.0135, -0.04, 0.04), Box(-0.04, 0.04, 0.0135, 0.04, -0.04, 0.04)])
        sh = boolean(sh, [Box(-0.022, 0.022, -0.0068, 0.0068, -0.03, 0.03)])
        part(R, f"mag_coil_{tag}", "copper", sh, cut="quarter")
        core = Tube((-0.020, 0, 0), (0.020, 0, 0), 0.0162, 0.0232)
        core = boolean(core, [Box(-0.03, 0.03, -0.04, 0.04, -0.04 if s > 0 else 0.0, 0.0 if s > 0 else 0.04),
                              Box(-0.03, 0.03, -0.04, -0.0060, -0.04, 0.04), Box(-0.03, 0.03, 0.0060, 0.04, -0.04, 0.04)])
        part(R, f"mag_core_{tag}", "ferrite", core, cut="quarter")
    part(R, "mag_yoke", "steel_dark", Tube((-0.036, 0, 0), (0.036, 0, 0), 0.0262, 0.0290), cut="quarter")
    for s, tag in ((-1, "a"), (1, "b")):
        e = Cyl((0, s * 0.0120, 0), (0, s * 0.0215, 0), 0.0015, seg=20)
        e = boolean(e, [Cyl((0, s * 0.0121, 0), (0, s * 0.0131, 0), 0.0027, seg=24)], "UNION")
        part(R, f"mag_electrode_{tag}", "electrode", e, cut="quarter")
        part(R, f"mag_ewire_{tag}", "wire_r", Poly([(0.0, s * 0.0215, 0), (0.0, s * 0.0245, 0.0), (0.0, s * 0.0245, 0.026), (0.0, s * 0.006, 0.034)], 0.0006, seg=8), cut="quarter")
    part(R, "mag_case", "paint", Tube((-0.040, 0, 0), (0.040, 0, 0), 0.0305, 0.0322), cut="quarter")
    part(R, "mag_neck", "paint", Cyl((0, 0, 0.0318), (0, 0, 0.0382), 0.012), cut="quarter")
    head(R, -0.026, 0.026, -0.022, 0.022, 0.038, 0.066)
    liquid(R, "mag_liquid", [Cyl((-0.0600, 0, 0), (0.0600, 0, 0), Ri * 0.975)], y0=0.0010, mode="quarter")
    for s, tag in ((-1, "a"), (1, "b")):                  # 对接的管法兰、垫片、四根螺栓、外接管
        part(R, f"mag_gasket_{tag}", "rubber", Tube((s * 0.0596, 0, 0), (s * 0.0612, 0, 0), 0.0130, 0.0250), cut="quarter")
        cf = Tube((s * 0.0612, 0, 0), (s * 0.0700, 0, 0), 0.0130, 0.036)
        cf = boolean(cf, [Tube((s * 0.0690, 0, 0), (s * 0.0800, 0, 0), 0.0130, 0.0200)], "UNION")
        part(R, f"mag_mate_{tag}", "nut", cf, cut="quarter")
        for a in (3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4, math.pi / 4):
            y, z = 0.029 * math.cos(a), 0.029 * math.sin(a)
            bolt = [Cyl((s * 0.0445, y, z), (s * 0.0760, y, z), 0.0026, seg=14), Cyl((s * 0.0462, y, z), (s * 0.0500, y, z), 0.0050, seg=6),
                    Cyl((s * 0.0708, y, z), (s * 0.0746, y, z), 0.0050, seg=6), Cyl((s * 0.0700, y, z), (s * 0.0708, y, z), 0.0058, seg=20)]
            if y < 0 < z:                                 # 这一根在切掉的那一角，合上外壳才出现
                part(R, f"mag_bolt_{tag}", "steel", merge(bolt), cover=True)
            else:
                deco(R, "steel", *bolt)
        part(R, f"mag_cap_{tag}", "paint", Tube((s * 0.0385, 0, 0), (s * 0.0400, 0, 0), 0.0161, 0.0306), cut="quarter")   # 外壳端盖
        part(R, "x_ext", "pfa_clear", Tube((s * 0.0800, 0, 0), (s * 0.112, 0, 0), Ri, 0.0160, seg=36), cut=None)
        part(R, "x_extliq", "water", Cyl((s * 0.0600, 0, 0), (s * 0.112, 0, 0), Ri * 0.97, seg=32), cut=None)
    deco(R, "steel", Cyl((0.020, 0.018, 0.0335), (0.020, 0.018, 0.0385), 0.0022, seg=6))
    SPEC[R] = dict(D=2 * Ri, Ri=Ri, coil=[0.0166, 0.0226], ex=0.0, label="电磁式")
    PATHS[R] = [[[-0.112, 0, 0, Ri], [0.112, 0, 0, Ri]]]
    PINS[R] = [("coil", "励磁线圈（上下各一个）", (0.024, -0.010, 0.020)), ("electrode", "电极（左右各一个）", (0.0, -0.0128, -0.0018)),
               ("liner", "PFA 内衬：管子本身不导电", (-0.042, -0.009, -0.0105)), ("yoke", "磁轭：让磁力线回去", (-0.030, -0.018, -0.020)),
               ("flange", "法兰", (0.054, -0.026, -0.010))]
    VIEWS[R] = dict(target=(0, 0.0, 0.004), dir=(0.40, -1, 0.55), dist=0.30)


# ======================================================================
# 10. 虚构的湿法清洗台：标出每种流量计一般装在哪
# ======================================================================
BENCH_METERS = {}


def B(mat, *objs):
    """机台上的件：不剖，最后按材质合并。"""
    for o in objs:
        part("bench", "b", mat, o, cut=None, smooth=40)


def unv(p, d):
    return tuple(Vector(p) + Vector(d))


def pipe(name, pts, r, mat="pipe", band=None, sup=True):
    """配管：圆弧弯头 + 拐角两边的接头螺母 + 流体色环。"""
    B(mat, Poly(bends(pts, r * 3.2), r, seg=14))
    P_ = [Vector(p) for p in pts]
    nutm = "steel_dark" if mat == "steel" else "nut"
    for i in range(1, len(P_) - 1):
        for q in (P_[i - 1], P_[i + 1]):
            d = q - P_[i]
            if d.length < r * 13:
                continue
            d.normalize()
            a = P_[i] + d * r * 3.3
            B(nutm, Cyl(tuple(a), tuple(a + d * r * 1.7), r * 1.75, seg=12), Cyl(tuple(a + d * r * 1.7), tuple(a + d * r * 2.5), r * 1.55, r * 1.2, seg=12))
    if band:
        for a, b in zip(P_, P_[1:]):
            L = (b - a).length
            n = int(L / 0.24)
            d = (b - a).normalized()
            for i in range(n):
                c = a.lerp(b, (i + 0.5) / max(n, 1))
                B(band, Cyl(tuple(c - d * 0.011), tuple(c + d * 0.011), r * 1.12, seg=14))


def clampx(x, y, z, r, yw):
    """把水平管固定到后墙的管夹：抱箍 + 支臂。"""
    B("case_dark", Tube((x - 0.006, y, z), (x + 0.006, y, z), r, r + 0.005, seg=20))
    B("steel", Box(x - 0.005, x + 0.005, y + r + 0.003, yw, z - 0.002, z + 0.002))


def pvalve(c, axis="x", s=1.0, cap="valve", up=(0, 0, 1), body="pfa"):
    """气动隔膜阀：阀体 + 执行器 + 盖 + 两根气管 + 两侧螺母。"""
    c, u = Vector(c), Vector(up)
    a = {"x": Vector((1, 0, 0)), "y": Vector((0, 1, 0)), "z": Vector((0, 0, 1))}[axis]
    q = lambda k: tuple(c + u * k * s)
    h = 0.021 * s
    B(body, RBox(c.x - h, c.x + h, c.y - h, c.y + h, c.z - h * 0.8, c.z + h * 0.8, 0.003 * s))
    for k in (-1, 1):
        B("nut", NutObj(tuple(c + a * k * h), tuple(c + a * k * h * 2.1), 0.0165 * s, 0, ribs=10))
    B("steel_dark", Cyl(q(0.016), q(0.022), 0.024 * s, seg=28))
    B("panel", Lathe([(0, 0.022), (0.023, 0.022), (0.023, 0.052), (0.0205, 0.056), (0, 0.056)] if s == 1.0 else
                     [(0, 0.022 * s), (0.023 * s, 0.022 * s), (0.023 * s, 0.052 * s), (0.0205 * s, 0.056 * s), (0, 0.056 * s)], tuple(c), tuple(c + u), seg=28))
    B(cap, Cyl(q(0.056), q(0.063), 0.0185 * s, seg=24))
    B("yellow", Cyl(q(0.063), q(0.070), 0.005 * s, seg=12))
    w = a.cross(u) if abs(a.dot(u)) < 0.5 else Vector((1, 0, 0))
    w = w if w.y <= 0 else -w
    for k in (0.031, 0.046):
        p = c + u * k * s
        B("steel", Cyl(tuple(p + w * 0.022 * s), tuple(p + w * 0.034 * s), 0.0042 * s, seg=6))


def airline(pts, r=0.0028):
    B("airtube", Poly(curve(pts, 6), r, seg=8))


def housing(c, z0, z1, r, cap="valve"):
    """滤芯壳：带竖棱的筒 + 大螺母 + 圆顶盖 + 排气口 + 压差接口。"""
    x, y = c
    h = z1 - z0
    B("pfa", Lathe([(0, z0), (r * 0.80, z0), (r * 0.96, z0 + r * 0.2), (r * 0.96, z1 - 0.02), (0, z1 - 0.02)], (x, y, 0), (x, y, 1), seg=36))
    for i in range(18):
        a = 2 * math.pi * i / 18
        B("pfa", Cyl((x + r * 0.95 * math.cos(a), y + r * 0.95 * math.sin(a), z0 + r * 0.3), (x + r * 0.95 * math.cos(a), y + r * 0.95 * math.sin(a), z1 - 0.045), r * 0.045, seg=6))
    B(cap, NutObj((x, y, z1 - 0.045), (x, y, z1 + 0.004), r * 1.22, 0, ribs=18))
    B("pfa", Lathe([(0, z1 + 0.004), (r * 0.8, z1 + 0.004), (r * 0.72, z1 + 0.016), (r * 0.3, z1 + 0.024), (0, z1 + 0.024)], (x, y, 0), (x, y, 1), seg=32))
    B("nut", Cyl((x, y, z1 + 0.024), (x, y, z1 + 0.040), 0.009, seg=8), Cyl((x + r * 0.5, y, z1 + 0.012), (x + r * 0.5, y, z1 + 0.030), 0.006, seg=8))
    B("steel", RBox(x - r * 1.05, x + r * 1.05, y + r * 0.6, y + r * 1.15, z0 + h * 0.3, z0 + h * 0.3 + 0.012, 0.002))


def frame(x0, x1, y0, y1, z0, z1, t=0.022, mat="panel_grey"):
    """方管框架的前立柱、上下横梁。"""
    for x in (x0, x1 - t):
        B(mat, RBox(x, x + t, y0, y0 + t, z0, z1, 0.002))
    for z in (z0, z1 - t):
        B(mat, RBox(x0, x1, y0, y0 + t, z, z + t, 0.002))


def feet(xs, ys):
    for x in xs:
        for y in ys:
            B("steel", Cyl((x, y, -0.036), (x, y, 0.004), 0.009, seg=14))
            B("rubber", Cyl((x, y, -0.045), (x, y, -0.034), 0.030, 0.022, seg=24))


def mini(kind, label, c, axis="x", size=1.0, band="band_diw", note=""):
    """机台图里的流量计：测量体 + 两侧螺母 + 带屏的表头 + 电缆。"""
    cx, cy, cz = c
    s = size * 1.15
    X = axis == "x"
    # 局部 (沿管 a, 进深 b, 离开管的高度 h) → 世界
    def G(a0, a1, b0, b1, h0, h1, bev=0.003):
        k = (cx + a0 * s, cx + a1 * s, cy + b0 * s, cy + b1 * s, cz + h0 * s, cz + h1 * s) if X else \
            (cx + h0 * s, cx + h1 * s, cy + b0 * s, cy + b1 * s, cz + a0 * s, cz + a1 * s)
        return RBox(*k, bev * s)
    def W(a, b, h):
        return (cx + a * s, cy + b * s, cz + h * s) if X else (cx + h * s, cy + b * s, cz + a * s)
    B("pfa", G(-0.045, 0.045, -0.026, 0.026, -0.024, 0.022))
    for k in (-1, 1):
        B("nut", NutObj(W(k * 0.045, 0, 0), W(k * 0.076, 0, 0), 0.021 * s, 0, ribs=12))
    B("bezel", G(-0.041, 0.041, -0.027, 0.027, 0.022, 0.026, 0.001))
    B("case", G(-0.044, 0.044, -0.030, 0.030, 0.026, 0.068, 0.005))
    B("bezel", G(-0.034, 0.012, -0.0312, -0.029, 0.034, 0.060, 0.0008))
    part("bench", f"bm_{kind}_screen", "screen", G(-0.030, 0.008, -0.0318, -0.0310, 0.038, 0.056, 0.0001), cut=None)
    B(band, G(0.018, 0.036, -0.0315, -0.029, 0.048, 0.060, 0.0008))
    for i in range(3):
        B("key", G(0.0185 + i * 0.0065, 0.0235 + i * 0.0065, -0.0318, -0.029, 0.036, 0.042, 0.0006))
    for a in (-0.040, 0.040):
        for h in (0.030, 0.064):
            p = W(a, -0.030, h)
            B("steel", Cyl(p, unv(p, (0, -0.0015, 0)), 0.0022 * s, seg=10))
    q = W(0.044, 0.010, 0.046) if X else W(-0.044, 0.010, 0.046)
    d = Vector((1, 0, 0)) if X else Vector((0, 0, -1))
    B("bezel", Cyl(q, tuple(Vector(q) + d * 0.016), 0.0075 * s, seg=6))
    q = Vector(q) + d * 0.014
    B("cable", Poly(curve([tuple(q), tuple(q + d * 0.03), tuple(q + d * 0.045 + Vector((0, 0.05, 0.02))), (q.x + d.x * 0.05, 0.60, q.z + d.z * 0.05 + 0.04)], 6), 0.0036, seg=8))
    BENCH_METERS[kind] = dict(label=label, pos=list(W(0, 0, 0.074)) if X else list(W(0.048, 0, 0.047)), note=note)


def cassette(x0, x1, y, z, r, n):
    """花篮 + 晶圆。"""
    for s in (-1, 1):
        B("pvdf", RBox(x0 - 0.012, x1 + 0.012, y + s * r * 0.80 - 0.004, y + s * r * 0.80 + 0.004, z, z + r * 0.95, 0.002))
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            B("pvdf", Box(x - 0.0012, x + 0.0012, y + s * r * 0.80 - (0.012 if s > 0 else 0.0), y + s * r * 0.80 + (0.0 if s > 0 else 0.012), z + 0.015, z + r * 0.93))
    for x in (x0 - 0.012, x1 + 0.006):
        B("pvdf", RBox(x, x + 0.006, y - r * 0.80, y + r * 0.80, z + r * 0.30, z + r * 0.62, 0.002), RBox(x, x + 0.006, y - r * 0.80, y + r * 0.80, z, z + r * 0.12, 0.002))
    B("wafer", *[Lathe([(0, -0.0006), (r - 0.0006, -0.0006), (r, 0), (r - 0.0006, 0.0006), (0, 0.0006)], (x0 + (x1 - x0) * (i + 0.5) / n, y, z + r + 0.012), (x0 + 9, y, z + r + 0.012), seg=48) for i in range(n)])


def build_bench():
    R = "bench"
    # ---------- 机柜 ----------
    B("plinth", RBox(-0.92, 0.92, 0.02, 0.66, 0.0, 0.05, 0.004))
    feet((-0.86, 0.0, 0.86), (0.07, 0.60))
    B("panel_grey", Box(-0.90, 0.90, 0.635, 0.65, 0.05, 1.55))                        # 后墙（深一点，白管子才看得清）
    for x in (-0.905, 0.89):
        B("panel", RBox(x, x + 0.015, 0.0, 0.65, 0.05, 0.78, 0.002), RBox(x, x + 0.015, 0.40, 0.65, 0.78, 1.50, 0.002))
        B("clear", Box(x + 0.003, x + 0.011, 0.09, 0.40, 0.80, 1.50))                  # 侧视窗
        B("panel", RBox(x, x + 0.015, 0.075, 0.095, 0.78, 1.50, 0.002))
    frame(-0.905, 0.905, 0.0, 0.65, 0.05, 0.775)
    B("steel_dark", boolean(RBox(-0.885, 0.885, 0.02, 0.635, 0.052, 0.085, 0.003), [Box(-0.875, 0.875, 0.03, 0.625, 0.058, 0.1)]))   # 接漏盘
    B("yellow", RBox(-0.42, -0.36, 0.08, 0.12, 0.060, 0.076, 0.003))                  # 漏液传感器
    B("cable", Poly(curve([(-0.36, 0.10, 0.068), (-0.30, 0.16, 0.064), (-0.28, 0.40, 0.064), (-0.29, 0.62, 0.10), (-0.29, 0.625, 0.30)]), 0.003, seg=8))
    # 台面：中间给槽让位，两边是沥水孔
    deck = RBox(-0.905, 0.905, -0.005, 0.65, 0.765, 0.782, 0.003)
    holes = []
    for x0, x1 in ((-0.78, -0.34), (0.34, 0.86)):
        n = int((x1 - x0) / 0.04)
        holes += [Box(x0 + i * 0.04, x0 + i * 0.04 + 0.022, 0.03, 0.085, 0.75, 0.80) for i in range(n)]
    B("panel", boolean(deck, [merge(holes)]))
    B("panel_grey", RBox(-0.905, 0.905, -0.012, -0.004, 0.755, 0.800, 0.002))          # 台面前沿挡水边
    # 排风：后墙下沿一排百叶
    B("panel", RBox(-0.88, 0.88, 0.600, 0.637, 0.80, 0.90, 0.003))
    B("bezel", *[Box(-0.86 + i * 0.043, -0.86 + i * 0.043 + 0.028, 0.5985, 0.602, 0.815, 0.885) for i in range(40)])
    # 上罩：风机过滤单元 + 灯 + 上推式视窗
    B("panel", RBox(-0.915, 0.915, 0.07, 0.655, 1.50, 1.545, 0.004), RBox(-0.80, 0.80, 0.14, 0.62, 1.545, 1.64, 0.006))
    B("bezel", *[Box(-0.76 + i * 0.080, -0.76 + i * 0.080 + 0.060, 0.22 + j * 0.055, 0.22 + j * 0.055 + 0.028, 1.6395, 1.6415) for i in range(19) for j in range(6)])
    B("light", RBox(-0.70, 0.70, 0.12, 0.16, 1.490, 1.501, 0.003))
    B("clear", Box(-0.885, 0.885, 0.082, 0.088, 1.30, 1.50))
    B("steel", RBox(-0.885, 0.885, 0.076, 0.094, 1.292, 1.306, 0.003), RBox(-0.12, 0.12, 0.060, 0.070, 1.312, 1.322, 0.003))
    B("panel_grey", Cyl((-0.55, 0.52, 1.545), (-0.55, 0.52, 1.80), 0.075, seg=32), Cyl((-0.55, 0.52, 1.70), (-0.55, 0.52, 1.715), 0.084, seg=32))
    for i, m in enumerate(("led_g", "led_a", "estop")):                                 # 三色灯
        B(m, Cyl((0.84, 0.20, 1.60 + i * 0.038), (0.84, 0.20, 1.634 + i * 0.038), 0.021, seg=24))
    B("steel", Cyl((0.84, 0.20, 1.545), (0.84, 0.20, 1.60), 0.010, seg=14))
    B("bezel", Cyl((0.84, 0.20, 1.714), (0.84, 0.20, 1.722), 0.022, seg=24))
    # ---------- 槽 ----------
    B("quartz", shell(-0.24, 0.24, 0.12, 0.48, 0.80, 1.215, 0.008))
    teeth = []                                                                        # 锯齿形溢流口
    for i in range(24):
        teeth += [(-0.24 + i * 0.02, 1.213), (-0.23 + i * 0.02, 1.226)]
    saw = teeth + [(0.24, 1.213), (0.24, 1.205), (-0.24, 1.205)]
    B("quartz", Prism(saw, 0.120, 0.128), Prism(saw, 0.472, 0.480))
    B("pfa_clear", boolean(RBox(-0.30, 0.30, 0.06, 0.54, 0.79, 1.165, 0.004), [Box(-0.29, 0.29, 0.07, 0.53, 0.80, 1.2)]))
    rim = boolean(RBox(-0.315, 0.315, 0.045, 0.555, 1.155, 1.172, 0.003), [Box(-0.289, 0.289, 0.071, 0.529, 1.1, 1.2)])
    B("ptfe", rim, boolean(RBox(-0.335, 0.335, 0.025, 0.575, 0.782, 0.800, 0.003), [Box(-0.24, 0.24, 0.12, 0.48, 0.7, 0.9)]))
    for x in (-0.305, 0.0, 0.305):
        for y in (0.052, 0.548):
            B("ptfe", RBox(x - 0.010, x + 0.010, y - 0.008, y + 0.008, 0.80, 1.156, 0.003))
    B("water", Box(-0.231, 0.231, 0.129, 0.471, 0.809, 1.216))
    B("water", boolean(Box(-0.289, 0.289, 0.071, 0.529, 0.801, 0.93), [Box(-0.241, 0.241, 0.119, 0.481, 0.79, 0.95)]))
    B("quartz", Box(-0.232, 0.232, 0.128, 0.472, 0.84, 0.846))
    B("wafer", *[Lathe([(0, -0.0006), (0.1494, -0.0006), (0.15, 0), (0.1494, 0.0006), (0, 0.0006)], (x, 0.30, 1.01), (x + 1, 0.30, 1.01), seg=56) for x in [-0.144 + 0.012 * i for i in range(25)]])
    for y, z in ((0.20, 0.895), (0.40, 0.895), (0.30, 0.862)):                         # 带槽的石英托梁
        B("quartz", RBox(-0.215, 0.215, y - 0.007, y + 0.007, z - 0.012, z, 0.002))
    B("ptfe", Cyl((0.262, 0.50, 0.83), (0.262, 0.50, 1.24), 0.007, seg=14), Cyl((-0.262, 0.50, 0.83), (-0.262, 0.50, 1.24), 0.007, seg=14))   # 温度计、液位管
    B("bezel", RBox(0.248, 0.276, 0.486, 0.514, 1.24, 1.275, 0.003), RBox(-0.276, -0.248, 0.486, 0.514, 1.24, 1.275, 0.003))
    B("cable", Poly(curve([(0.262, 0.50, 1.275), (0.262, 0.52, 1.31), (0.30, 0.60, 1.34), (0.32, 0.633, 1.42)]), 0.003, seg=8), Poly(curve([(-0.262, 0.50, 1.275), (-0.262, 0.52, 1.31), (-0.30, 0.60, 1.34), (-0.32, 0.633, 1.42)]), 0.003, seg=8))
    # 右边：待机漂洗槽（盖着盖）；左边：花篮
    B("pfa", boolean(RBox(0.42, 0.80, 0.14, 0.50, 0.782, 1.00, 0.006), [Box(0.435, 0.785, 0.155, 0.485, 0.80, 1.1)]))
    B("ptfe", boolean(RBox(0.405, 0.815, 0.125, 0.515, 0.985, 1.005, 0.003), [Box(0.435, 0.785, 0.155, 0.485, 0.9, 1.1)]))
    B("clear", RBox(0.415, 0.607, 0.135, 0.505, 1.006, 1.014, 0.002), RBox(0.613, 0.805, 0.135, 0.505, 1.006, 1.014, 0.002))
    B("steel", *[Cyl((x, 0.27, 1.020), (x, 0.37, 1.020), 0.005, seg=10) for x in (0.585, 0.635)])
    B("water", Box(0.436, 0.784, 0.156, 0.484, 0.801, 0.955))
    cassette(-0.665, -0.445, 0.33, 0.784, 0.15, 17)
    # 搬送臂：后墙横轨 + 滑座 + 立柱 + 夹爪
    B("steel", RBox(-0.86, 0.86, 0.606, 0.636, 1.385, 1.435, 0.003))
    B("steel_dark", Box(-0.86, 0.86, 0.600, 0.607, 1.392, 1.400), Box(-0.86, 0.86, 0.600, 0.607, 1.420, 1.428))
    B("case", RBox(0.52, 0.68, 0.560, 0.602, 1.350, 1.470, 0.006))
    B("panel", RBox(0.575, 0.625, 0.505, 0.560, 1.10, 1.480, 0.005))
    B("case", RBox(0.565, 0.635, 0.30, 0.520, 1.290, 1.335, 0.006))
    for y in (0.215, 0.425):
        B("pvdf", RBox(0.49, 0.71, y - 0.006, y + 0.006, 1.075, 1.300, 0.003), RBox(0.49, 0.71, y - 0.006 + (0.012 if y < 0.3 else -0.012), y + 0.006 + (0.012 if y < 0.3 else -0.012), 1.075, 1.090, 0.002))
    B("steel", Cyl((0.60, 0.20, 1.300), (0.60, 0.44, 1.300), 0.010, seg=16))
    # 操作屏（挂在右前立柱上）、急停
    B("case_dark", RBox(0.625, 0.885, 0.020, 0.052, 1.055, 1.270, 0.006))
    B("steel", Cyl((0.86, 0.052, 1.16), (0.86, 0.085, 1.16), 0.014, seg=16))
    PLATES["b_hmi"] = ["#hmi"]
    part(R, "b_hmi", "plate", Box(0.640, 0.830, 0.0180, 0.0200, 1.075, 1.255), cut=None)
    B("yellow", Cyl((0.857, 0.020, 1.095), (0.857, 0.016, 1.095), 0.019, seg=24))
    B("estop", Lathe([(0, 0), (0.008, 0), (0.008, 0.008), (0.014, 0.010), (0.013, 0.017), (0, 0.019)], (0.857, 0.016, 1.095), (0.857, -1, 1.095), seg=24))
    B("key", *[Cyl((0.857, 0.020, 1.15 + i * 0.035), (0.857, 0.014, 1.15 + i * 0.035), 0.009, seg=18) for i in range(3)])
    # 后墙：电磁阀岛、线槽
    B("panel", RBox(-0.86, 0.86, 0.590, 0.636, 0.690, 0.740, 0.003))
    B("bezel", *[Box(-0.85 + i * 0.05, -0.85 + i * 0.05 + 0.006, 0.588, 0.592, 0.696, 0.734) for i in range(34)])
    B("case_dark", RBox(0.00, 0.40, 0.580, 0.636, 0.235, 0.255, 0.003))
    for i in range(10):
        x = 0.020 + i * 0.038
        B("case", RBox(x - 0.015, x + 0.015, 0.575, 0.636, 0.258, 0.345, 0.003))
        B("led_g" if i % 3 else "led_a", Box(x - 0.004, x + 0.004, 0.5735, 0.576, 0.330, 0.336))
        B("steel", Cyl((x, 0.576, 0.285), (x, 0.560, 0.285), 0.006, seg=6), Cyl((x, 0.576, 0.310), (x, 0.560, 0.310), 0.006, seg=6))
        if i % 2 == 0:
            airline([(x, 0.562, 0.285), (x, 0.52, 0.28), (x + 0.02, 0.50, 0.22), (x + 0.10, 0.54, 0.17), (0.44, 0.60, 0.16 + i * 0.006)])

    # ---------- 管路 ----------
    diw = [(-0.92, 0.22, 0.58), (0.0, 0.22, 0.58), (0.0, 0.22, 0.70), (0.0, 0.30, 0.70), (0.0, 0.30, 0.842)]
    pipe("b_diw", diw, 0.0105, band="band_diw")
    mini("us", "超声波（DIW 主供水）", (-0.42, 0.22, 0.58), band="band_diw", note="DIW 不导电、要零颗粒：常用超声波或卡门涡街")
    housing((-0.62, 0.22), 0.505, 0.700, 0.044)
    pvalve((-0.735, 0.22, 0.58), "x")
    pvalve((-0.085, 0.22, 0.58), "x")
    airline([(-0.735, 0.185, 0.611), (-0.735, 0.15, 0.62), (-0.70, 0.16, 0.70), (-0.68, 0.40, 0.73), (-0.68, 0.59, 0.72)])
    airline([(-0.085, 0.185, 0.611), (-0.085, 0.15, 0.62), (-0.06, 0.16, 0.68), (-0.05, 0.40, 0.72), (-0.05, 0.59, 0.72)])
    ca = [(-0.92, 0.22, 0.42), (-0.24, 0.22, 0.42), (-0.24, 0.22, 0.58)]
    pipe("b_chemA", ca, 0.007, band="band_chem")
    mini("dp", "差压式流量控制器（药液 A）", (-0.50, 0.22, 0.42), size=0.85, band="band_chem", note="小流量、要能调：孔板 + 两个压力传感器 + 阀")
    pvalve((-0.36, 0.22, 0.42), "x", 0.85, cap="yellow")
    airline([(-0.36, 0.19, 0.446), (-0.36, 0.16, 0.45), (-0.33, 0.20, 0.52), (-0.32, 0.45, 0.66), (-0.32, 0.59, 0.71)])
    cb = [(-0.92, 0.34, 0.32), (-0.16, 0.34, 0.32), (-0.16, 0.34, 0.50), (-0.16, 0.22, 0.50), (-0.16, 0.22, 0.58)]
    pipe("b_chemB", cb, 0.007, band="band_chem")
    B("case", RBox(-0.392, -0.288, 0.312, 0.368, 0.330, 0.372, 0.005))
    B("bezel", RBox(-0.378, -0.332, 0.3105, 0.314, 0.338, 0.364, 0.001))
    part(R, "bm_usc_screen", "screen", Box(-0.374, -0.336, 0.3098, 0.3106, 0.342, 0.360), cut=None)
    B("key", *[RBox(-0.323 + i * 0.010, -0.316 + i * 0.010, 0.3098, 0.314, 0.342, 0.349, 0.001) for i in range(3)])
    B("case_dark", RBox(-0.376, -0.304, 0.312, 0.368, 0.294, 0.311, 0.003))
    B("steel", *[Cyl((x, 0.326, 0.288), (x, 0.326, 0.336), 0.003, seg=10) for x in (-0.366, -0.314)])
    B("cable", Poly(curve([(-0.288, 0.35, 0.350), (-0.26, 0.36, 0.352), (-0.23, 0.45, 0.42), (-0.22, 0.60, 0.60)]), 0.0034, seg=8))
    BENCH_METERS["usc"] = dict(label="夹装式超声波（药液 B）", pos=[-0.34, 0.34, 0.376], note="管子不用切开，夹上去就能测")
    pvalve((-0.56, 0.34, 0.32), "x", 0.85, cap="yellow")
    # 喷淋支路
    sh = [(-0.80, 0.22, 0.58), (-0.80, 0.12, 0.58), (-0.80, 0.12, 1.32), (-0.30, 0.12, 1.32), (-0.30, 0.30, 1.32), (0.26, 0.30, 1.32)]
    pipe("b_shower", sh, 0.007, band="band_diw")
    for x in [-0.22 + 0.055 * i for i in range(9)]:
        B("pvdf", Cyl((x, 0.30, 1.322), (x, 0.30, 1.302), 0.0085, seg=8), Cyl((x, 0.30, 1.302), (x, 0.30, 1.288), 0.0065, 0.003, seg=12))
    mini("pad", "叶轮式（喷淋支路）", (-0.80, 0.12, 0.68), axis="z", size=0.8, band="band_diw", note="便宜、读数直观，但有转动件")
    # 常流排放
    bl = [(-0.68, 0.22, 0.58), (-0.68, 0.22, 0.20), (-0.68, 0.10, 0.20), (-0.68, 0.10, 0.52), (-0.56, 0.10, 0.52), (-0.56, 0.10, 0.12),
          (-0.56, 0.45, 0.12), (0.80, 0.45, 0.12), (0.80, 0.45, 0.0)]
    pipe("b_bleed", bl, 0.006, band="band_ret")
    B("pfa_clear", Tube((-0.68, 0.10, 0.285), (-0.68, 0.10, 0.455), 0.012, 0.018, seg=28))
    B("accent", Lathe([(0, 0), (0.005, 0), (0.0105, 0.012), (0.0105, 0.018), (0.006, 0.024), (0, 0.024)], (-0.68, 0.10, 0.335), (-0.68, 0.10, 0.4), seg=24))
    for z0, z1 in ((0.252, 0.285), (0.455, 0.488)):
        B("pfa", RBox(-0.704, -0.656, 0.076, 0.124, z0, z1, 0.004))
    B("nut", NutObj((-0.68, 0.10, 0.283), (-0.68, 0.10, 0.302), 0.024, 0.0182, 16), NutObj((-0.68, 0.10, 0.457), (-0.68, 0.10, 0.438), 0.024, 0.0182, 16))
    B("steel", *[Cyl((x, 0.118, 0.28), (x, 0.118, 0.46), 0.0025, seg=8) for x in (-0.7, -0.66)])
    B("panel", Box(-0.694, -0.666, 0.119, 0.122, 0.30, 0.44))
    B("tick", *[Box(-0.690, -0.678 if i % 2 else -0.672, 0.1175, 0.1192, 0.31 + i * 0.012, 0.3115 + i * 0.012) for i in range(11)])
    BENCH_METERS["flt"] = dict(label="浮子式（常流排放）", pos=[-0.68, 0.08, 0.24], note="不用电，一眼看出在流")
    # 循环回路
    ci = [(0.27, 0.48, 0.79), (0.27, 0.48, 0.55), (0.53, 0.48, 0.55), (0.53, 0.48, 0.24)]
    co = [(0.63, 0.48, 0.16), (0.74, 0.48, 0.16), (0.74, 0.48, 0.40), (0.74, 0.40, 0.40), (0.74, 0.40, 0.66), (0.12, 0.40, 0.66),
          (0.12, 0.30, 0.66), (0.12, 0.30, 0.842)]
    pipe("b_circ_in", ci, 0.0115, band="band_ret")
    pipe("b_circ_out", co, 0.0115, band="band_ret")
    # 磁力泵：电机（散热筋、风扇罩、接线盒）+ 泵头，轴沿 X
    y, z = 0.44, 0.165
    B("steel_dark", RBox(0.32, 0.66, 0.37, 0.51, 0.075, 0.088, 0.003), RBox(0.36, 0.50, 0.385, 0.495, 0.088, 0.115, 0.004))
    B("pump", Cyl((0.36, y, z), (0.50, y, z), 0.052, seg=36))
    for i in range(20):
        a = 2 * math.pi * i / 20
        f = Vector((0, math.cos(a), math.sin(a)))
        c = Vector((0.43, y, z)) + f * 0.055
        b = RBox(-0.062, 0.062, -0.006, 0.006, -0.0015, 0.0015, 0.0008, 1)
        b.data.transform(Matrix.Translation(c) @ Matrix.Rotation(a, 4, "X"))
        B("pump", b)
    B("pump", RBox(0.40, 0.46, y - 0.030, y + 0.030, z + 0.050, z + 0.086, 0.004))
    B("case_dark", Lathe([(0, 0.0), (0.045, 0.0), (0.056, 0.012), (0.056, 0.030), (0, 0.030)], (0.330, y, z), (1, y, z), seg=36))
    B("case_dark", Lathe([(0, 0.0), (0.060, 0.0), (0.066, 0.006), (0.066, 0.024), (0, 0.024)], (0.500, y, z), (1, y, z), seg=36))
    B("pvdf", Lathe([(0, 0.024), (0.064, 0.024), (0.064, 0.056), (0.054, 0.070), (0.026, 0.074), (0.026, 0.100), (0, 0.100)], (0.500, y, z), (1, y, z), seg=36))
    for i in range(8):
        a = 2 * math.pi * i / 8
        B("steel", Cyl((0.555, y + 0.057 * math.cos(a), z + 0.057 * math.sin(a)), (0.562, y + 0.057 * math.cos(a), z + 0.057 * math.sin(a)), 0.006, seg=6))
    B("nut", NutObj((0.53, 0.48, 0.262), (0.53, 0.48, 0.225), 0.024, 0, 12), NutObj((0.612, y, z), (0.575, y, z), 0.030, 0, 12))
    B("pipe", Poly(bends([(0.595, y, z), (0.635, y, z), (0.635, 0.48, 0.16)], 0.02), 0.0115, seg=14))
    B("cable", Poly(curve([(0.40, y + 0.01, z + 0.07), (0.36, y + 0.02, z + 0.08), (0.33, 0.52, 0.30), (0.34, 0.60, 0.50), (0.34, 0.62, 0.70)]), 0.0055, seg=10))
    # 管道加热器：不锈钢筒 + 端盖 + 接线头
    B("steel", Lathe([(0, 0.200), (0.034, 0.200), (0.038, 0.206), (0.038, 0.352), (0.034, 0.358), (0, 0.358)], (0.74, 0.48, 0), (0.74, 0.48, 1), seg=36))
    B("steel_dark", *[Tube((0.74, 0.48, z0), (0.74, 0.48, z0 + 0.012), 0.036, 0.043, seg=36) for z0 in (0.215, 0.330)])
    B("bezel", RBox(0.776, 0.822, 0.455, 0.505, 0.285, 0.345, 0.004))
    B("cable", Poly(curve([(0.80, 0.48, 0.345), (0.80, 0.49, 0.38), (0.82, 0.55, 0.46), (0.82, 0.61, 0.68)]), 0.005, seg=8))
    housing((0.74, 0.40), 0.425, 0.620, 0.046)
    pvalve((0.24, 0.40, 0.66), "x", 1.0, cap="band_ret")
    airline([(0.24, 0.365, 0.691), (0.24, 0.33, 0.70), (0.27, 0.34, 0.735), (0.28, 0.50, 0.745), (0.28, 0.59, 0.725)])
    mini("vor", "卡门涡街（循环回路）", (0.46, 0.40, 0.66), band="band_ret", note="没有转动件，热液也能用")
    # N2
    n2 = [(0.92, 0.18, 0.42), (0.20, 0.18, 0.42), (0.20, 0.18, 0.835), (-0.20, 0.18, 0.835)]
    pipe("b_n2", n2, 0.0045, mat="steel", band="band_n2")
    mini("thm", "热式 MFC（N2 鼓泡）", (0.60, 0.18, 0.42), size=0.75, band="band_n2", note="气体按质量计：热式最常见")
    B("steel", Cyl((0.42, 0.18, 0.405), (0.42, 0.18, 0.435), 0.012, seg=8), Cyl((0.42, 0.18, 0.435), (0.42, 0.18, 0.462), 0.004, seg=10), Cyl((0.42, 0.18, 0.488), (0.42, 0.158, 0.488), 0.027, seg=32))
    B("plate", Cyl((0.42, 0.1575, 0.488), (0.42, 0.157, 0.488), 0.024, seg=32))
    B("tick", Prism([(0.4185, 0.480), (0.4215, 0.480), (0.4345, 0.501)], 0.1562, 0.1568))
    B("gold", Cyl((0.80, 0.18, 0.42), (0.80, 0.18, 0.47), 0.016, seg=20), Cyl((0.80, 0.18, 0.47), (0.80, 0.18, 0.505), 0.020, 0.013, seg=20))   # 减压阀
    B("bezel", Cyl((0.80, 0.18, 0.505), (0.80, 0.18, 0.530), 0.015, seg=16))
    # 排液
    pipe("b_drain", [(-0.12, 0.40, 0.80), (-0.12, 0.40, 0.25), (-0.12, 0.45, 0.25), (-0.12, 0.45, 0.12)], 0.0115, band="band_ret")
    pvalve((-0.12, 0.40, 0.42), "z", 1.1, cap="estop", up=(-1, 0, 0))
    for x, yy, zz, r in ((-0.52, 0.22, 0.58, 0.0105), (-0.20, 0.22, 0.58, 0.0105), (-0.76, 0.22, 0.42, 0.007), (-0.76, 0.34, 0.32, 0.007), (-0.22, 0.34, 0.32, 0.007),
                         (0.62, 0.40, 0.66, 0.0115), (0.16, 0.40, 0.66, 0.0115), (0.28, 0.18, 0.42, 0.0045), (0.72, 0.18, 0.42, 0.0045), (-0.30, 0.45, 0.12, 0.006), (0.20, 0.45, 0.12, 0.006)):
        clampx(x, yy, zz, r, 0.637)

    # ---------- 药液调配柜（厂务侧）：科里奥利 + 电磁 ----------
    X0 = 1.05
    B("plinth", RBox(X0, X0 + 0.55, 0.02, 0.66, 0.0, 0.05, 0.004))
    feet((X0 + 0.05, X0 + 0.50), (0.07, 0.60))
    B("panel_grey", Box(X0, X0 + 0.55, 0.635, 0.65, 0.05, 1.55))
    B("panel", RBox(X0 + 0.535, X0 + 0.55, 0.0, 0.65, 0.05, 1.55, 0.002), RBox(X0 - 0.002, X0 + 0.552, 0.0, 0.65, 1.50, 1.56, 0.004))
    B("clear", Box(X0, X0 + 0.006, 0.03, 0.63, 0.08, 1.49))
    frame(X0, X0 + 0.55, 0.0, 0.65, 0.05, 1.51)
    B("steel_dark", boolean(RBox(X0 + 0.02, X0 + 0.53, 0.025, 0.63, 0.052, 0.090, 0.003), [Box(X0 + 0.03, X0 + 0.52, 0.035, 0.62, 0.058, 0.1)]))
    B("panel_grey", Cyl((X0 + 0.40, 0.48, 1.56), (X0 + 0.40, 0.48, 1.74), 0.055, seg=32), Cyl((X0 + 0.40, 0.48, 1.66), (X0 + 0.40, 0.48, 1.672), 0.062, seg=32))
    c = (1.32, 0.38)
    B("pfa_clear", Lathe([(0, 0.860), (0.060, 0.862), (0.150, 0.900), (0.150, 1.285), (0, 1.285)], (c[0], c[1], 0), (c[0], c[1], 1), seg=48))
    B("water", Lathe([(0, 0.866), (0.058, 0.868), (0.146, 0.904), (0.146, 1.12), (0, 1.12)], (c[0], c[1], 0), (c[0], c[1], 1), seg=48))
    B("ptfe", Lathe([(0, 1.285), (0.166, 1.285), (0.166, 1.303), (0.150, 1.310), (0.060, 1.322), (0, 1.322)], (c[0], c[1], 0), (c[0], c[1], 1), seg=48),
      Tube((c[0], c[1], 1.262), (c[0], c[1], 1.284), 0.150, 0.166, seg=48))
    for i in range(12):
        a = 2 * math.pi * (i + 0.5) / 12
        p = (c[0] + 0.158 * math.cos(a), c[1] + 0.158 * math.sin(a))
        B("steel", Cyl((*p, 1.252), (*p, 1.318), 0.004, seg=10), Cyl((*p, 1.303), (*p, 1.312), 0.008, seg=6))
    B("steel", Tube((c[0], c[1], 0.905), (c[0], c[1], 0.925), 0.151, 0.168, seg=48))        # 支撑环 + 四条腿 + 层板
    for sx in (-1, 1):
        for sy in (-1, 1):
            B("steel", RBox(c[0] + sx * 0.135 - 0.009, c[0] + sx * 0.135 + 0.009, c[1] + sy * 0.135 - 0.009, c[1] + sy * 0.135 + 0.009, 0.70, 0.920, 0.002))
    B("panel", boolean(RBox(X0 + 0.02, X0 + 0.535, 0.22, 0.635, 0.688, 0.702, 0.003), [Cyl((c[0], c[1], 0.6), (c[0], c[1], 0.8), 0.04)]))
    B("pfa_clear", Cyl((1.155, 0.27, 0.925), (1.155, 0.27, 1.25), 0.008, seg=16))            # 液位管 + 四个液位开关
    B("ptfe", *[Cyl((1.155, 0.27, zz), (1.215, 0.31, zz), 0.005, seg=10) for zz in (0.930, 1.245)])
    for i, zz in enumerate((0.96, 1.04, 1.12, 1.20)):
        B("bezel", RBox(1.143, 1.167, 0.250, 0.284, zz, zz + 0.022, 0.003))
        B("led_g" if i < 3 else "led_a", Box(1.151, 1.159, 0.2485, 0.2505, zz + 0.008, zz + 0.014))
    cc = [(1.62, 0.18, 0.55), (1.20, 0.18, 0.55), (1.20, 0.18, 1.36), (1.32, 0.18, 1.36), (1.32, 0.38, 1.36), (1.32, 0.38, 1.30)]
    pipe("c_conc", cc, 0.007, band="band_cds")
    mini("cor", "科里奥利（原液按质量配）", (1.42, 0.18, 0.55), size=0.85, band="band_cds", note="直接测质量和密度：配比最准")
    B("case", RBox(1.390, 1.450, 0.150, 0.210, 0.445, 0.528, 0.006))                          # 下面的 U 管罩壳
    pvalve((1.285, 0.18, 0.55), "x", 0.9, cap="band_cds")
    pvalve((1.20, 0.18, 0.80), "z", 0.9, cap="band_cds", up=(0, -1, 0))
    cd = [(1.32, 0.38, 0.86), (1.32, 0.38, 0.25), (1.10, 0.38, 0.25), (1.10, 0.66, 0.25)]
    pipe("c_out", cd, 0.0115, band="band_cds")
    pvalve((1.32, 0.38, 0.62), "z", 1.0, cap="band_cds", up=(1, 0, 0))
    mini("mag", "电磁式（稀释后的药液）", (1.22, 0.38, 0.25), size=0.85, band="band_cds", note="导电的药液可以用；纯水不行")
    B("steel", *[Cyl((x, 0.38, 0.25), (x + 0.006, 0.38, 0.25), 0.034, seg=32) for x in (1.168, 1.266)])
    cw = [(1.62, 0.30, 1.42), (1.42, 0.30, 1.42), (1.42, 0.38, 1.42), (1.42, 0.38, 1.30)]
    pipe("c_diw", cw, 0.0105, band="band_diw")
    pvalve((1.52, 0.30, 1.42), "x", 0.9)
    # 原液桶 + 接头 + 电控盒
    B("pump", Lathe([(0, 0.092), (0.098, 0.092), (0.105, 0.100), (0.105, 0.175), (0.109, 0.180), (0.105, 0.185), (0.105, 0.300), (0.109, 0.305), (0.105, 0.310), (0.105, 0.400), (0.090, 0.418), (0, 0.418)],
                     (1.47, 0.42, 0), (1.47, 0.42, 1), seg=40))
    B("nut", NutObj((1.47, 0.42, 0.418), (1.47, 0.42, 0.455), 0.026, 0, 14))
    B("airtube", Poly(curve([(1.47, 0.42, 0.45), (1.47, 0.42, 0.50), (1.50, 0.40, 0.58), (1.55, 0.36, 0.62)]), 0.0065, seg=10))
    part(R, "b_drum", "plate", Box(1.430, 1.510, 0.3125, 0.3145, 0.215, 0.275), cut=None)
    PLATES["b_drum"] = ["原液", "腐蚀性药液 · 示意"]
    B("case", RBox(1.46, 1.57, 0.590, 0.636, 0.76, 1.10, 0.004))
    B("bezel", *[Box(1.475, 1.555, 0.588, 0.591, 0.78 + i * 0.05, 0.782 + i * 0.05) for i in range(6)])
    # 机台铭牌
    part(R, "b_name", "plate", Box(-0.16, 0.16, 0.0675, 0.0695, 1.505, 1.540), cut=None)
    PLATES["b_name"] = ["湿法清洗台（虚构）"]
    part(R, "b_name2", "plate", Box(1.21, 1.44, -0.0025, -0.0005, 1.512, 1.548), cut=None)
    PLATES["b_name2"] = ["药液调配柜（虚构）"]

    SPEC[R] = dict(meters=BENCH_METERS, label="湿法清洗台")
    PATHS[R] = [dict(fluid="diw", pts=diw, rate=1.0), dict(fluid="chem", pts=ca, rate=0.35), dict(fluid="chem", pts=cb, rate=0.35),
                dict(fluid="diw", pts=sh, rate=0.6), dict(fluid="diw", pts=bl[:6], rate=0.2), dict(fluid="ret", pts=ci + co, rate=1.0),
                dict(fluid="n2", pts=n2, rate=1.4), dict(fluid="cds", pts=cc, rate=0.4), dict(fluid="cds", pts=cd, rate=0.6),
                dict(fluid="diw", pts=cw, rate=0.5)]
    PINS[R] = [(k, v["label"], tuple(v["pos"])) for k, v in BENCH_METERS.items()] + [
        ("tank", "处理槽：DIW 从槽底往上涌", (0.0, 0.12, 1.22)), ("pump", "循环泵", (0.44, 0.38, 0.25)), ("filter", "过滤器", (0.74, 0.355, 0.62)),
        ("cds", "药液调配柜（厂务侧）", (1.32, 0.23, 1.30))]
    VIEWS[R] = dict(target=(0.34, 0.30, 0.74), dir=(0.06, -1, 0.40), dist=4.5)


# ---------- 收尾 ----------
def cut_box(mode, y0=0.0):
    if mode == "quarter":
        return Box(-1, 1, -1, y0, 0.0, 1)
    return Box(-1, 1, -1, y0, -1, 1)


def set_smooth(me, deg):
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if hasattr(me, "set_sharp_from_angle"):
        me.set_sharp_from_angle(angle=math.radians(deg))
    else:                                                 # Blender 4.0
        me.use_auto_smooth = True
        me.auto_smooth_angle = math.radians(deg)


def finalize(mats):
    roots = {}
    for r in ROOTS:
        e = bpy.data.objects.new("ROOT_" + r, None)
        link(e)
        e.location = ROOT_POS[r]
        roots[r] = e
    objs = {r: [] for r in ROOTS}
    groups = {}                                           # 不动的外观件按材质合并，少几百个物体

    def done(o, p, cover, planes=()):
        me = o.data
        if len(me.polygons) == 0:
            bpy.data.objects.remove(o, do_unlink=True)
            return
        me.materials.clear()
        me.materials.append(mats[p["mat"]])
        sect = SECT.get(p["mat"])
        idx = [0] * len(me.polygons)
        if planes and sect:
            for i, f in enumerate(me.polygons):
                if any(abs(f.normal[ax]) > 0.999 and abs(f.center[ax] - v) < 3e-6 for ax, v in planes):
                    idx[i] = 1
            if any(idx):
                me.materials.append(mats[sect])
        me.polygons.foreach_set("material_index", idx)
        set_smooth(me, p["smooth"])
        park(o)
        o.name = f"{p['name']}__{p['mat']}" + ("__cover" if cover else "")
        me.name = o.name
        o.parent = roots[p["root"]]
        o["part"] = p["name"]
        if cover:
            o["cover"] = 1
        objs[p["root"]].append(o)

    for p in PARTS:
        o = p["obj"]
        c = p["cut"]
        if c:
            mode, y0 = (c, 0.0) if isinstance(c, str) else c
            planes = [(1, y0)] + ([(2, 0.0)] if mode == "quarter" else [])
            if p["mat"] not in NO_COVER:
                h = link(bpy.data.objects.new("half", o.data.copy()))
                done(boolean(h, [cut_box(mode, y0)], "INTERSECT"), p, True, ())
            done(boolean(o, [cut_box(mode, y0)]), p, False, planes)
        elif (p["root"] == "bench" and p["mat"] not in ("plate", "screen")) or p["name"].startswith("x_"):
            groups.setdefault((p["root"], p["mat"], p["smooth"]), []).append(o)
        else:
            done(o, p, p["cover"])
    for (r, m, sm), os_ in groups.items():
        done(merge(os_), dict(root=r, name="x_deco", mat=m, smooth=sm), False)
    for os_ in objs.values():
        for o in os_:
            link(o)
    return roots, objs


def keyframe_demo(objs):
    """.blend 里留一段动画：叶轮转、浮子升降、U 管振动（放大）。"""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, 120
    for o in objs["pad"]:
        if o["part"].startswith(("pad_rotor", "pad_magnet")):
            o.rotation_euler = (0, 0, 0)
            o.keyframe_insert("rotation_euler", frame=1)
            o.rotation_euler = (0, -4 * math.pi, 0)
            o.keyframe_insert("rotation_euler", frame=120)
            for fc in (o.animation_data.action.fcurves if hasattr(o.animation_data.action, "fcurves") else []):
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
    for o in objs["flt"]:
        if o["part"].startswith("flt_float"):
            base = o.location.copy()
            for f, dz in ((1, 0.0), (60, 0.08), (120, 0.0)):
                o.location = base + Vector((0, 0, dz))
                o.keyframe_insert("location", frame=f)
            o.location = base


def export_glb(path):
    kw = dict(filepath=path, export_format="GLB", use_selection=False, export_apply=False, export_yup=True,
              export_extras=True, export_animations=False, export_cameras=False, export_lights=False,
              export_tangents=False, export_normals=True, export_texcoords=True)
    bpy.ops.export_scene.gltf(**kw)


SAMPLES, RES = 40, (1280, 720)


def add_lights(scale=1.0, center=(0, 0, 0)):
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(o, do_unlink=True)
    c = Vector(center)
    for name, off, en, size in (("key", (-0.6, -1.4, 1.3), 120, 1.2), ("fill", (1.3, -0.9, 0.4), 36, 1.4), ("rim", (0.2, 1.4, 1.0), 45, 1.0)):
        l = bpy.data.lights.new(name, "AREA")
        l.energy, l.size = en * 0.3 * scale * scale, size * scale
        o = bpy.data.objects.new(name, l)
        o.location = c + Vector(off) * scale
        d = c - o.location
        o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.collection.objects.link(o)


def render_all(out_dir, roots, objs):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 88
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (.05, .06, .07, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = .35
    sc.world = w
    cd = bpy.data.cameras.new("cam")
    cd.clip_start = 0.002
    co = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = RES
    for r in ROOTS:
        for rr, os_ in objs.items():
            for o in os_:
                o.hide_render = rr != r or "cover" in o
        v = VIEWS[r]
        t = Vector(ROOT_POS[r]) + Vector(v["target"])
        d = Vector(v["dir"]).normalized()
        cam = t + d * v["dist"]
        co.location = cam
        co.rotation_euler = (t - cam).to_track_quat("-Z", "Y").to_euler()
        cd.lens = {"bench": 40, "flt": 32}.get(r, 50)
        add_lights(scale=v["dist"] * 1.3, center=t)
        sc.render.filepath = os.path.join(out_dir, f"cycles_{r}.jpg")
        bpy.ops.render.render(write_still=True)
        print("rendered", r, flush=True)


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "out"))
    ap.add_argument("--render", action="store_true")
    ap.add_argument("--only", default="", help="只渲染这些模型，逗号分隔")
    ap.add_argument("--samples", type=int, default=40)
    ap.add_argument("--res", default="1280x720")
    return ap.parse_args(argv)


def main():
    global SAMPLES, RES, ROOTS
    args = parse()
    SAMPLES = args.samples
    RES = tuple(int(v) for v in args.res.split("x"))
    out_dir = os.path.abspath(args.out)
    os.makedirs(out_dir, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = build_materials()
    import time
    t0 = time.time()
    for fn in (build_bench, build_us, build_usc, build_vor, build_pad, build_flt, build_dp, build_thm, build_cor, build_mag):
        fn()
        print("built", fn.__name__, len(PARTS), f"{time.time() - t0:.0f}s", flush=True)
    for r, L in EXT.items():                              # 粒子路线两头跟着外接管延长
        for pa in PATHS[r]:
            if abs(pa[0][0]) > 0.04:
                a, b = pa[0], pa[-1]
                pa.insert(0, [a[0] + math.copysign(L, a[0])] + list(a[1:]))
                pa.append([b[0] + math.copysign(L, b[0])] + list(b[1:]))
    roots, objs = finalize(mats)
    export_glb(os.path.join(out_dir, "flowmeters.glb"))
    keyframe_demo(objs)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "flowmeters.blend"), compress=True)
    def r4(v):
        if isinstance(v, float):
            return round(v, 5) if abs(v) >= 1e-3 or v == 0 else float(f"{v:.4g}")
        if isinstance(v, (list, tuple)):
            return [r4(x) for x in v]
        if isinstance(v, dict):
            return {k: r4(x) for k, x in v.items()}
        return v
    spec = dict(SPEC=r4(SPEC), PATHS=r4(PATHS), PINS={k: [[a, b, r4(list(c))] for a, b, c in v] for k, v in PINS.items()},
                VIEWS=r4(VIEWS), ROOT_POS=ROOT_POS, PLATES=PLATES)
    with open(os.path.join(out_dir, "spec.json"), "w", encoding="utf-8") as fp:
        json.dump(spec, fp, ensure_ascii=False, indent=1)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for os_ in objs.values() for o in os_)
    print(f"objects={sum(len(v) for v in objs.values())} tris={tris}")
    if args.render:
        if args.only:
            keep = args.only.split(",")
            ROOTS = [r for r in ROOTS if r in keep]
        render_all(out_dir, roots, objs)


main()
