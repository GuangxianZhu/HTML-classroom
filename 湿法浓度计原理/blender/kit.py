# -*- coding: utf-8 -*-
"""
浓度计模型的造型工具。尺寸参数都用 mm，1 个 Blender 单位 = 100 mm。
坐标约定：X 向右，Z 向上，-Y 朝观众；剖切面一般是 y = 0，前半边切掉。
每个造型函数返回物体；label 是网页里悬停显示的中文名，没有 label 的件并进“其余零件”。
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_GLB = os.path.join(HERE, "..", "site", "models")
OUT_IMG = os.path.join(HERE, "..", "site", "img")
U = 0.01
FRAMES = 72
MATS, SECT = {}, {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.render.fps = 24
    MATS.clear(); SECT.clear(); _materials()

def mat(name, color, rough=0.5, metal=0.0, alpha=1.0, emit=None, emit_s=1.0, sect=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if alpha < 1 and hasattr(m, 'blend_method'): m.blend_method = 'BLEND'     # 新版 Blender 看 Alpha 值自动判断
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = emit_s
    MATS[name] = m
    if sect: SECT[name] = sect
    return m

def _materials():
    # 剖面颜色：塑料一种、金属一种，看得出是“切开的面”
    mat("切面_塑料", (0.80, 0.42, 0.20), 0.75)
    mat("切面_金属", (0.50, 0.095, 0.07), 0.7)
    P, S = "切面_塑料", "切面_金属"
    mat("PTFE", (0.80, 0.81, 0.79), 0.42, sect=P)                 # 白色氟树脂
    mat("PFA管", (0.80, 0.86, 0.88), 0.22, alpha=0.34)
    mat("螺母", (0.60, 0.67, 0.70), 0.42, sect=P)
    mat("PEEK", (0.42, 0.29, 0.16), 0.5, sect=P)
    mat("药液", (0.06, 0.30, 0.70), 0.08, alpha=0.5)
    mat("石英", (0.62, 0.82, 0.92), 0.04, alpha=0.38)
    mat("玻璃", (0.78, 0.88, 0.90), 0.04, alpha=0.26)
    mat("蓝宝石", (0.42, 0.60, 0.90), 0.03, alpha=0.42)
    mat("不锈钢", (0.58, 0.59, 0.61), 0.30, 1.0, sect=S)
    mat("螺钉", (0.62, 0.62, 0.63), 0.24, 1.0)
    mat("铝", (0.66, 0.67, 0.69), 0.42, 1.0, sect=S)
    mat("黑色阳极氧化", (0.035, 0.038, 0.044), 0.42, 0.3, sect=S)
    mat("黑色树脂", (0.028, 0.030, 0.035), 0.5, sect=P)
    mat("橡胶", (0.018, 0.018, 0.020), 0.7)
    mat("仪表外壳", (0.50, 0.53, 0.55), 0.5, sect=P)
    mat("烤漆", (0.70, 0.73, 0.74), 0.45, sect=S)
    mat("面板", (0.022, 0.028, 0.036), 0.35)
    mat("屏", (0.012, 0.035, 0.055), 0.12, emit=(0.01, 0.04, 0.07))
    mat("屏字", (0.55, 0.95, 1.0), 0.5, emit=(0.45, 0.90, 1.0), emit_s=1.0)
    mat("印字白", (0.85, 0.88, 0.90), 0.7)
    mat("印字黑", (0.03, 0.035, 0.04), 0.7)
    mat("背板", (0.17, 0.21, 0.25), 0.62)
    mat("电缆", (0.020, 0.022, 0.026), 0.5)
    mat("红线", (0.55, 0.04, 0.03), 0.5)
    mat("铜线", (0.72, 0.30, 0.12), 0.32, 1.0)
    mat("铁氧体", (0.055, 0.055, 0.062), 0.6)
    mat("电路板", (0.015, 0.16, 0.075), 0.45)
    mat("芯片", (0.022, 0.022, 0.026), 0.45)
    mat("金", (0.85, 0.60, 0.20), 0.28, 1.0)
    mat("陶瓷", (0.78, 0.75, 0.68), 0.55)
    mat("压电陶瓷", (0.80, 0.42, 0.10), 0.4)
    mat("铂", (0.80, 0.79, 0.76), 0.16, 1.0)
    mat("银", (0.88, 0.88, 0.90), 0.22, 1.0)
    mat("绿灯", (0.04, 0.45, 0.10), 0.3, emit=(0.05, 0.9, 0.15), emit_s=0.8)
    mat("蓝键", (0.03, 0.14, 0.40), 0.45)

def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o

def tag(o, label="", desc=""):
    if label: o["label"] = label
    if desc: o["desc"] = desc
    return o

def mesh(name, verts, faces, m, label="", desc="", fix=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces)
    if fix:
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(MATS[m])
    return tag(o, label, desc)

def frame_of(axis):
    """axis：'X' '-X' 'Y' '-Y' 'Z' '-Z' 或任意方向向量 → (沿轴, u, v) 三个单位向量"""
    if isinstance(axis, str):
        s = -1 if axis[0] == '-' else 1
        a = {'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[axis[-1]]
        a = Vector(a) * s
    else: a = Vector(axis).normalized()
    ref = Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))
    u = (ref.cross(a)).normalized() if abs(a.z) < 0.9 else ref - a * ref.dot(a)
    u.normalize(); return a, u, a.cross(u).normalized()

def fillet(pts):
    """折线上的点写成 (a, r, 圆角半径) 就倒圆"""
    out = []
    for i, p in enumerate(pts):
        if len(p) == 2: out.append(tuple(p)); continue
        P, A, B = Vector(p[:2]), Vector(pts[i - 1][:2]), Vector(pts[(i + 1) % len(pts)][:2])
        d1, d2 = A - P, B - P; f = min(p[2], d1.length * 0.49, d2.length * 0.49)
        s, e = P + d1.normalized() * f, P + d2.normalized() * f
        for k in range(4):
            t = k / 3; out.append(tuple(s * (1 - t) ** 2 + P * 2 * t * (1 - t) + e * t * t))
    return out

def lathe(name, prof, loc, axis, m, label="", desc="", seg=48, closed=False):
    """回转体：prof = [(沿轴位置, 半径[, 圆角])]；首尾半径为 0 是实心，closed=True 是空心环"""
    pr = fillet(prof); n = len(pr); a, u, v = frame_of(axis); L = Vector(loc); V, F = [], []
    for s, r in pr:
        for k in range(seg):
            t = 2 * math.pi * (k + 0.37) / seg          # 错开一点，剖切面不会正好穿过一排顶点
            V.append((L + a * s + u * r * math.cos(t) + v * r * math.sin(t)) * U)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(seg):
            q = (k + 1) % seg; F.append((i * seg + k, i * seg + q, j * seg + q, j * seg + k))
    return mesh(name, V, F, m, label, desc)

def disc(name, r, a0, a1, loc, axis, m, label="", desc="", seg=48, ch=0.0):
    p = [(a0, 0), (a0, r, ch), (a1, r, ch), (a1, 0)] if ch else [(a0, 0), (a0, r), (a1, r), (a1, 0)]
    return lathe(name, p, loc, axis, m, label, desc, seg)

def ring(name, r0, r1, a0, a1, loc, axis, m, label="", desc="", seg=48, ch=0.0):
    q = (ch,) if ch else ()
    return lathe(name, [(a0, r0), (a0, r1, *q), (a1, r1, *q), (a1, r0)], loc, axis, m, label, desc, seg, True)

def oring(name, R, r, a, loc, axis, m="橡胶", label="", desc=""):
    return cut(lathe(name, [(a + r * math.cos(t), R + r * math.sin(t)) for t in [2 * math.pi * k / 10 for k in range(10)]],
                     loc, axis, m, label, desc, 40, True))

def stack(name, outline, layers, loc, axis, m, label="", desc=""):
    """同一个轮廓按 layers = [(沿轴位置, 缩放)] 叠起来：六角、花键握把、薄板"""
    n = len(outline); a, u, v = frame_of(axis); L = Vector(loc); V, F = [], []
    for s, k in layers: V += [(L + a * s + u * p * k + v * q * k) * U for p, q in outline]
    for i in range(len(layers) - 1):
        for k in range(n):
            q = (k + 1) % n; F.append((i * n + k, i * n + q, (i + 1) * n + q, (i + 1) * n + k))
    F += [tuple(range(n)), tuple(range((len(layers) - 1) * n, len(layers) * n))]
    return mesh(name, V, F, m, label, desc)

def ngon(r, n, rot=0.0):
    return [(r * math.cos(rot + 2 * math.pi * k / n), r * math.sin(rot + 2 * math.pi * k / n)) for k in range(n)]

def ribbed(r0, r1, n):
    out = []
    for i in range(n):
        for f, r in ((0.0, r0), (0.38, r0), (0.52, r1), (0.86, r1)):
            t = 2 * math.pi * (i + f) / n; out.append((r * math.cos(t), r * math.sin(t)))
    return out

def rbox(name, x, y, z, m, label="", desc="", bev=1.0, seg=2, rot=None):
    """x / y / z 都是 (起, 止)；rot = 绕 Y 轴转的角度（度），绕自己的中心"""
    c = Vector(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2)) * U
    s = [abs(b - a) * U for a, b in (x, y, z)]
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev * U, min(s) * 0.45), segments=seg, profile=0.5, affect='EDGES')
    if rot: bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(rot), 3, 'Y'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(MATS[m])
    return tag(o, label, desc)

def extrude_y(name, poly, y0, y1, m, label="", desc=""):
    """XZ 平面里的多边形沿 Y 拉伸"""
    n = len(poly); V = [Vector((x, y0, z)) * U for x, z in poly] + [Vector((x, y1, z)) * U for x, z in poly]
    F = [tuple(range(n)), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, (k + 1) % n + n, k + n) for k in range(n)]
    return mesh(name, V, F, m, label, desc)

def curve(pts, n=8):
    """经过所有点的光滑曲线（Catmull-Rom）"""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]

def bends(pts, R, closed=False, n=8):
    """折线，拐角换成半径 R 的圆弧"""
    P = [Vector(p) for p in pts]; N = len(P); out = []
    for i, c in enumerate(P):
        if not closed and i in (0, N - 1): out.append(c); continue
        d1, d2 = (P[i - 1] - c), (P[(i + 1) % N] - c); f = min(R, d1.length * .499, d2.length * .499)
        s, e = c + d1.normalized() * f, c + d2.normalized() * f
        for k in range(n + 1):
            t = k / n; w = 0.7071          # 有理二次曲线，直角弯时就是圆弧
            q = (1 - t) ** 2 + 2 * w * t * (1 - t) + t * t
            out.append((s * (1 - t) ** 2 + c * 2 * w * t * (1 - t) + e * t * t) / q)
    return out

def sweep(name, pts, r, m, label="", desc="", seg=16, closed=False):
    """沿一串点扫出圆棒"""
    P = [Vector(p) for p in pts]
    P = [p for i, p in enumerate(P) if i == 0 or (p - P[i - 1]).length > 1e-4]
    if closed and (P[0] - P[-1]).length < 1e-4: P.pop()
    n = len(P); T = []
    for i in range(n):
        a, b = (P[i - 1], P[(i + 1) % n]) if closed else (P[max(0, i - 1)], P[min(n - 1, i + 1)])
        T.append((b - a).normalized())
    u = frame_of(T[0])[1]; V, F = [], []
    for i in range(n):
        u = (u - T[i] * u.dot(T[i])).normalized(); w = T[i].cross(u)
        V += [(P[i] + (u * math.cos(2 * math.pi * k / seg) + w * math.sin(2 * math.pi * k / seg)) * r) * U for k in range(seg)]
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(seg):
            q = (k + 1) % seg; F.append((i * seg + k, i * seg + q, j * seg + q, j * seg + k))
    if not closed: F += [tuple(range(seg)), tuple(range((n - 1) * seg, n * seg))]
    return mesh(name, V, F, m, label, desc)

def rod(name, a, b, r, m, label="", desc="", seg=14, r2=None):
    a, b = Vector(a), Vector(b); L = (b - a).length
    return lathe(name, [(0, 0), (0, r), (L, r if r2 is None else r2), (L, 0)], a, b - a, m, label, desc, seg)

def ball(name, r, loc, m, label="", desc="", seg=18):
    o = lathe(name, [(-r * math.cos(math.pi * k / 10), r * math.sin(math.pi * k / 10)) for k in range(11)], (0, 0, 0), 'Z', m, label, desc, seg)
    o.location = Vector(loc) * U; return o

def helix(R, pitch, turns, z0, n=20):
    return [(R * math.cos(2 * math.pi * k / n), R * math.sin(2 * math.pi * k / n), z0 + pitch * k / n) for k in range(int(turns * n) + 1)]

def text(s, size, loc, m="印字白", align='CENTER', label="", desc=""):
    """朝 -Y 的印刷字"""
    cu = bpy.data.curves.new("t", 'FONT'); cu.body = s; cu.size = size * U; cu.resolution_u = 2
    cu.align_x = align; cu.align_y = 'CENTER'
    t = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t, do_unlink=True)
    me.transform(Matrix.Translation(Vector(loc) * U) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    o = bpy.data.objects.new("字", me); bpy.context.scene.collection.objects.link(o)
    me.materials.clear(); me.materials.append(MATS[m]); return tag(o, label, desc)

# ---------------------------------------------------------------- 布尔和剖切
def _bool(a, b, op):
    mod = a.modifiers.new("b", 'BOOLEAN'); mod.operation = op; mod.solver = 'EXACT'; mod.object = b
    activate(a); bpy.ops.object.modifier_apply(modifier=mod.name)

def clean(o):
    """布尔之后清掉重合点和零面积面，不然算法线时可能卡死"""
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.dissolve_degenerate(bm, dist=2e-5, edges=bm.edges)
    bm.to_mesh(o.data); bm.free(); return o

def minus(a, *bs):
    for b in bs: _bool(a, b, 'DIFFERENCE'); bpy.data.objects.remove(b, do_unlink=True)
    return clean(a)

def plus(a, *bs):
    for b in bs: _bool(a, b, 'UNION'); bpy.data.objects.remove(b, do_unlink=True)
    return a

def cut(o, y=0.0, box=None):
    """剖开：切掉 y < 给定值的前半边（或 box 指定的区域），切面换成剖面色。
    切下来的那块留成 cover = 1 的物体，网页里点“合上外壳”时显示。"""
    B = 5000; bx = box or ((-B, B), (-B, y), (-B, B)); base = o.data.materials[0].name
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c)
    k1 = rbox("k", *bx, "切面_塑料", bev=0); k2 = rbox("k", *bx, "切面_塑料", bev=0)
    minus(o, k1); _bool(c, k2, 'INTERSECT'); bpy.data.objects.remove(k2, do_unlink=True)
    clean(c)
    planes = [(i, v * U) for i in range(3) for v in bx[i] if abs(v) < B]
    for q in (o, c):
        me = q.data; me.materials.clear(); me.materials.append(MATS[base]); me.materials.append(MATS[SECT.get(base, base)])
        for p in me.polygons:
            p.material_index = int(any(all(abs(me.vertices[i].co[ax] - v) < 2e-5 for i in p.vertices) for ax, v in planes))
    if not len(o.data.polygons): raise RuntimeError("剖切后是空的：" + o.name)
    if max(max(abs(k) for k in v.co) for v in o.data.vertices) > 20: raise RuntimeError("轮廓没闭合，剖切面跑飞了：" + o.name)
    if len(c.data.polygons): c["cover"] = 1
    else: bpy.data.objects.remove(c, do_unlink=True)
    return o

def cover(*objs):
    for o in objs: o["cover"] = 1

# ---------------------------------------------------------------- 通用零件
def screw(loc, axis='-Y', r=3.0, label=""):
    h = r * 0.8
    stack("螺钉", ngon(r, 20), [(-0.5, 1), (h * 0.6, 1), (h, 0.82)], loc, axis, "螺钉", label)
    stack("六角坑", ngon(r * 0.5, 6), [(h * 0.5, 1), (h + 0.04, 1)], loc, axis, "橡胶", label)

def nut(loc, axis, r, label="接头螺母", desc="扩口式氟树脂接头，拧紧后靠管口的喇叭面密封"):
    """氟树脂接头螺母：从 loc 沿 axis 往外，r 是管子外半径"""
    R = r * 1.95
    stack("螺母", ribbed(R * .93, R, 16), [(0, .94), (1, 1), (r * 1.7, 1), (r * 1.7 + 1, .95)], loc, axis, "螺母", label, desc)
    e = r * 1.7
    lathe("螺母尾", [(e, 0), (e, R * .86), (e + r * .5, R * .78, 1), (e + r * .95, r * 1.25, .8), (e + r * .95, 0)], loc, axis, "螺母", label, desc)

def pipe(pts, r, r_in, label="配管（PFA）", desc="耐腐蚀的氟树脂管，半透明，看得见里面的药液", liquid="药液", ldesc="被测的药液（颜色为示意）", seg=28):
    sweep("管", pts, r, "PFA管", label, desc, seg)
    if liquid: sweep("管内液", pts, r_in, "药液", liquid, ldesc, seg)

def board(x, z, y, label="安装背板", desc="硬 PVC 板，把传感器和变送器装成一体"):
    rbox("背板", x, (y, y + 8), z, "背板", label, desc, 1.5)
    for sx in (x[0] + 12, x[1] - 12):
        for sz in (z[0] + 12, z[1] - 12): screw((sx, y, sz), '-Y', 4, label)

def clip(x, z, r, yb, axis='Z'):
    """背板伸出来的管夹"""
    d = {'Z': ((x - 5, x + 5), (z - 5, z + 5)), 'X': ((x - 5, x + 5), (z - 5, z + 5))}[axis]
    rbox("管夹座", d[0], (r * .9, yb), d[1], "黑色树脂", "管夹", "把配管固定在背板上")
    ring("管夹", r + .1, r + 3, -5.5, 5.5, (x, 0, z), axis, "黑色树脂", "管夹", ch=.6)

def gland(loc, axis, r=5):
    stack("锁头", ngon(r * 1.35, 6), [(0, .94), (.8, 1), (r, 1), (r + .8, .94)], loc, axis, "黑色树脂")
    lathe("锁头帽", [(r, 0), (r, r * 1.15), (r * 1.9, r, 1), (r * 2.2, r * .55), (r * 2.2, 0)], loc, axis, "黑色树脂")

def cable(pts, r=2.6, m="电缆", label="信号电缆"):
    sweep("电缆", curve(pts), r, m, label, "把传感器信号送到变送器" if m == "电缆" else "", 10)

CONV = "把传感器信号换算成浓度并显示，同时输出 4–20 mA 等信号给设备控制器（数值为示例）"
def converter(cx, cz, yb, lines, title, w=92, h=104, d=44):
    """变送器：背面贴着 y = yb 的板。lines = [(大字, 单位)…]。返回底部三个锁头的出线点"""
    L = "变送器 / 显示单元"; y0 = yb - d
    rbox("变送器底壳", (cx - w / 2, cx + w / 2), (y0 + 12, yb), (cz - h / 2, cz + h / 2), "仪表外壳", L, CONV, 3, 3)
    rbox("变送器密封缝", (cx - w / 2 + .8, cx + w / 2 - .8), (y0 + 10.5, y0 + 13), (cz - h / 2 + .8, cz + h / 2 - .8), "橡胶", L, "", 0)
    rbox("变送器上盖", (cx - w / 2, cx + w / 2), (y0, y0 + 11), (cz - h / 2, cz + h / 2), "仪表外壳", L, CONV, 3, 3)
    for sx in (-1, 1):
        for sz in (-1, 1): screw((cx + sx * (w / 2 - 6), y0, cz + sz * (h / 2 - 6)), '-Y', 2.4, L)
    rbox("面膜", (cx - w / 2 + 10, cx + w / 2 - 10), (y0 - .5, y0 + 1), (cz - h / 2 + 10, cz + h / 2 - 10), "面板", L, CONV, .4, 1)
    sw, z1 = w - 28, cz + h / 2 - 15; sh = h * .42; z0 = z1 - sh
    rbox("屏框", (cx - sw / 2 - 1.5, cx + sw / 2 + 1.5), (y0 - 1.3, y0), (z0 - 1.5, z1 + 1.5), "黑色树脂", L, "", .5, 1)
    rbox("屏", (cx - sw / 2, cx + sw / 2), (y0 - 1.5, y0), (z0, z1), "屏", "浓度显示", "显示换算后的读数（数值为示例）", 0)
    n = len(lines); step = sh / (n + .15)
    for i, (big, unit) in enumerate(lines):
        z = z1 - step * (i + .57); s = min(15.5, step * .72, sw * .62 / max(1, len(big) * .56))
        text(big, s, (cx + sw * .12, y0 - 1.6, z), "屏字", 'RIGHT', "浓度显示")
        text(unit, min(s * .56, sw * .29 / max(1, len(unit) * .62)), (cx + sw * .17, y0 - 1.6, z - s * .1), "屏字", 'LEFT', "浓度显示")
    text(title, min(5, (w - 26) / len(title) / .62), (cx, y0 - .6, z0 - 7), "印字白", label=L)
    zb = cz - h / 2 + 17
    for i in range(4):
        x = cx + (i - 1.5) * sw / 4.1
        rbox("按键", (x - 5.6, x + 5.6), (y0 - 2, y0), (zb - 3.6, zb + 3.6), "蓝键" if i == 3 else "仪表外壳", L, "", .9)
    disc("电源灯", 1.6, 0, 1.2, (cx - sw / 2 + 2, y0 - .4, zb + 8.5), '-Y', "绿灯", L, seg=16)
    out = []
    for i in (-1, 0, 1):
        p = (cx + i * w * .28, yb - d * .42, cz - h / 2); gland(p, '-Z', 5); out.append((p[0], p[1], p[2] - 11))
    return out

def pt100(tip, axis, depth, head=22, label="测温元件（Pt100）", desc=""):
    """带螺纹座的铠装测温元件：tip 是尖端，沿 axis 往外 depth 处出工件表面。返回出线点"""
    lathe("测温杆", [(0, 0), (0, 2.2, 1.2), (depth + 2, 2.2), (depth + 2, 0)], tip, axis, "不锈钢", label, desc, 20)
    stack("测温六角", ngon(6.6, 6), [(depth, .94), (depth + .8, 1), (depth + 6, 1), (depth + 6.8, .94)], tip, axis, "不锈钢", label, desc)
    lathe("测温头", [(depth + 6, 0), (depth + 6, 4.4), (depth + head - 6, 4.4, .6), (depth + head - 5, 3), (depth + head, 2.2), (depth + head, 0)], tip, axis, "不锈钢", label, desc, 28)
    return tuple(Vector(tip) + frame_of(axis)[0] * (depth + head - 1))

def pcb(x, z, y, label="信号处理电路板", desc="放大、滤波、模数转换，把微弱信号变成数字", seed=1):
    """竖着的电路板，元件朝 -Y"""
    import random
    rnd = random.Random(seed); w, h = x[1] - x[0], z[1] - z[0]
    rbox("板", x, (y, y + 1.6), z, "电路板", label, desc, .2, 1)
    for sx in (x[0] + 3, x[1] - 3):
        for sz in (z[0] + 3, z[1] - 3): disc("孔环", 1.7, 0, .25, (sx, y, sz), '-Y', "金", label, seg=16)
    cx, cz, s = x[0] + w * .42, z[0] + h * .52, min(w, h) * .19
    rbox("芯片", (cx - s, cx + s), (y - 1.9, y - .3), (cz - s, cz + s), "芯片", label, "", .3, 1)
    for k in range(7):
        t = -s * .82 + k * s * 1.64 / 6
        for sg in (-1, 1):
            rbox("脚", (cx + sg * s, cx + sg * (s + 1.3)), (y - .6, y), (cz + t - .3, cz + t + .3), "螺钉", label, "", 0)
            rbox("脚", (cx + t - .3, cx + t + .3), (y - .6, y), (cz + sg * s, cz + sg * (s + 1.3)), "螺钉", label, "", 0)
    for _ in range(int(w * h / 130) + 5):
        px, pz = rnd.uniform(x[0] + 6, x[1] - 6), rnd.uniform(z[0] + 4, z[1] - 4)
        if abs(px - cx) < s + 4 and abs(pz - cz) < s + 4: continue
        k = rnd.random()
        if k < .75: rbox("贴片", (px - 1.1, px + 1.1), (y - .9, y), (pz - .6, pz + .6), rnd.choice(("陶瓷", "芯片", "芯片")), label, "", .12, 1)
        else: lathe("电容", [(0, 0), (0, 2), (3.6, 2, .4), (3.6, 0)], (px, y, pz), '-Y', "铝", label, "", 16)

# ---------------------------------------------------------------- 动画
def animate(o, fn, prop="location"):
    """fn(0..1) → mm 坐标（或角度）；逐帧打关键帧，首尾相接"""
    o["anim"] = 1
    for f in range(1, FRAMES + 2):
        v = fn((f - 1) / FRAMES)
        if prop == "location": o.location = Vector(v) * U
        else: o.rotation_euler = v
        o.keyframe_insert(data_path=prop, frame=f)

def along(pts):
    """把一条折线变成 t(0..1) → 点"""
    P = [Vector(p) for p in pts]; D = [0]
    for a, b in zip(P, P[1:]): D.append(D[-1] + (b - a).length)
    def f(t):
        s = (t % 1.0) * D[-1]
        for i in range(len(P) - 1):
            if s <= D[i + 1]: return P[i].lerp(P[i + 1], (s - D[i]) / max(1e-9, D[i + 1] - D[i]))
        return P[-1]
    return f

# ---------------------------------------------------------------- 合并、导出、渲染
def _smooth(o, angle=33):
    me = o.data; activate(o)
    for p in me.polygons: p.use_smooth = True
    if hasattr(me, "use_auto_smooth"):
        me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(angle)
    else: bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    w = o.modifiers.new("wn", 'WEIGHTED_NORMAL'); w.keep_sharp = True
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

def finish():
    """同名零件并成一个物体（动画件不并），再统一算法线"""
    groups = {}
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH' or o.get("anim") or o.parent: continue
        groups.setdefault((o.get("label", ""), int(o.get("cover", 0))), []).append(o)
    for (lab, cov), g in groups.items():
        desc = next((o["desc"] for o in g if o.get("desc")), "")
        bpy.ops.object.select_all(action='DESELECT')
        for o in g: o.select_set(True)
        bpy.context.view_layer.objects.active = g[0]
        if len(g) > 1: bpy.ops.object.join()
        o = g[0]; o.name = (lab or "其余零件") + ("_盖" if cov else "")
        if desc: o["desc"] = desc
    for o in bpy.context.scene.objects:
        if o.type == 'MESH': _smooth(o)

def slim(path):
    """瘦身：法线改成 8 位、坐标舍到 0.005 mm（压缩率高很多）、去掉用不上的贴图坐标。只用 numpy"""
    import json, struct
    import numpy as np
    raw = open(path, "rb").read(); n = struct.unpack_from("<I", raw, 12)[0]
    J = json.loads(raw[20:20 + n]); B = raw[28 + n:]; out = bytearray(); views = []; seen = {}
    CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    pos, nor, idx, keep = set(), set(), set(), set()
    for me in J["meshes"]:
        for p in me["primitives"]:
            for k in [k for k in p["attributes"] if k not in ("POSITION", "NORMAL")]: del p["attributes"][k]
            pos.add(p["attributes"]["POSITION"]); nor.add(p["attributes"]["NORMAL"]); idx.add(p["indices"])
    for a in J.get("animations", []):
        for q in a["samplers"]: keep |= {q["input"], q["output"]}
    use = sorted(pos | nor | idx | keep); remap = {a: i for i, a in enumerate(use)}; acc = []
    for a in use:
        A = J["accessors"][a]; v = J["bufferViews"][A["bufferView"]]; c = NC[A["type"]]
        d = np.frombuffer(B, CT[A["componentType"]], A["count"] * c, v.get("byteOffset", 0) + A.get("byteOffset", 0)).reshape(-1, c)
        view = {"buffer": 0}
        if a in pos:
            d = (np.round(d.astype(np.float64) * 20000) / 20000).astype(np.float32); A["min"], A["max"] = d.min(0).tolist(), d.max(0).tolist(); view["target"] = 34962
        elif a in nor:
            d = np.concatenate([np.round(np.clip(d, -1, 1) * 127), np.zeros((len(d), 1))], 1).astype(np.int8)
            A["componentType"], A["normalized"] = 5120, True; A.pop("min", 0); A.pop("max", 0); view["target"] = 34962; view["byteStride"] = 4
        elif a in idx:
            view["target"] = 34963
        b = d.tobytes()
        while len(out) % 4: out.append(0)
        view["byteOffset"], view["byteLength"] = len(out), len(b); out += b
        A.pop("byteOffset", 0); A["bufferView"] = len(views); views.append(view); acc.append(A)
    for me in J["meshes"]:
        for p in me["primitives"]: p["attributes"] = {k: remap[v] for k, v in p["attributes"].items()}; p["indices"] = remap[p["indices"]]
    for a in J.get("animations", []):
        for q in a["samplers"]: q["input"], q["output"] = remap[q["input"]], remap[q["output"]]
    while len(out) % 4: out.append(0)
    J["accessors"], J["bufferViews"], J["buffers"] = acc, views, [{"byteLength": len(out)}]
    for m in J["materials"]:                    # 去掉折射率 / 高光扩展，网页用便宜一档的着色器
        ex = {k: v for k, v in m.pop("extensions", {}).items() if k == "KHR_materials_emissive_strength"}
        if ex: m["extensions"] = ex
    J["extensionsUsed"] = [k for k in J.get("extensionsUsed", []) if k not in ("KHR_materials_ior", "KHR_materials_specular")]
    for k in ("extensionsUsed", "extensionsRequired"): J[k] = sorted(set(J.get(k, [])) | {"KHR_mesh_quantization"})
    j = json.dumps(J, ensure_ascii=False, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(out)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(out), b"BIN\0") + bytes(out))

def export(name, view, render=True, look=None):
    finish(); sc = bpy.context.scene; os.makedirs(OUT_GLB, exist_ok=True)
    sc.frame_set(1); tri = sum(len(p.vertices) - 2 for o in sc.objects if o.type == 'MESH' for p in o.data.polygons)
    path = os.path.join(OUT_GLB, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_extras=True, export_animations=True, export_yup=True,
                              export_animation_mode="ACTIONS", export_force_sampling=True)
    slim(path)
    print("OK", name, "三角面", tri, "物体", len(sc.objects), os.path.getsize(path) // 1024, "KB", flush=True)
    if render: _render(name, view)

def _render(name, view):
    from bpy_extras.object_utils import world_to_camera_view as w2c
    sc = bpy.context.scene; os.makedirs(OUT_IMG, exist_ok=True)
    P = []
    for o in sc.objects:
        if o.get("cover"): o.hide_render = True
        elif o.type == 'MESH': P += [o.matrix_world @ v.co for v in list(o.data.vertices)[::7]]
    mn, mx = (Vector(f(p[i] for p in P) for i in range(3)) for f in (min, max))
    ctr, size = (mn + mx) / 2, (mx - mn).length
    cd = bpy.data.cameras.new("cam"); cd.lens = 62; cam = bpy.data.objects.new("cam", cd); sc.collection.objects.link(cam); sc.camera = cam
    d = Vector(view).normalized(); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = 1000, 640
    dist = size * 2
    for _ in range(8):          # 居中 + 占满画面
        cam.location = ctr + d * dist; bpy.context.view_layer.update()
        q = [w2c(sc, cam, p) for p in P]; x0, x1, y0, y1 = min(p.x for p in q), max(p.x for p in q), min(p.y for p in q), max(p.y for p in q)
        fw = dist * 36 / 62; M = cam.matrix_world.to_3x3()
        ctr = ctr + M @ Vector((((x0 + x1) / 2 - .5) * fw, ((y0 + y1) / 2 - .5) * fw * .64, 0)); dist *= max(x1 - x0, y1 - y0) / .93
    for loc, e, s in (((-.7, -1.1, 1.3), 62, .5), ((1.2, -.9, .3), 16, .9), ((.2, .5, 1.5), 22, .8)):
        ld = bpy.data.lights.new("l", 'AREA'); ld.energy = e * size ** 2; ld.size = s * size
        lo = bpy.data.objects.new("l", ld); sc.collection.objects.link(lo); lo.location = ctr + Vector(loc) * size
        lo.rotation_euler = (ctr - lo.location).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (.82, .87, .94, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .55
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(os.environ.get("SAMPLES", 96))
    sc.cycles.use_denoising = bool(getattr(bpy.app.build_options, "openimagedenoise", False))
    sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 24; sc.cycles.caustics_reflective = False
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.render.filepath = os.path.join(OUT_IMG, name + ".png"); bpy.ops.render.render(write_still=True)
    print("PNG", name, flush=True)
