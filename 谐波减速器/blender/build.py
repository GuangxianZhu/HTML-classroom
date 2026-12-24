"""谐波减速器关节：纯脚本建模。

  blender -b --factory-startup -P blender/build.py -- [--check] [--render [--fast]]

输出 out/harmonic.glb（柔轮、轴承圈、凸轮都按「没压扁的圆」导出，网页里用 gear.deform 同一条公式压成椭圆）、
out/spec.json（齿形折线，网页的平面图和自检用）、out/harmonic.blend（已经压成椭圆、能直接看）。
--check 逐对查零件有没有穿模；--render 出 preview/render_*.jpg（没显卡要十几分钟，加 --fast 出小样）。坐标见 params.json。
"""
import json
import math
import os
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gear  # noqa: E402

P, TAU, RM = gear.P, gear.TAU, gear.RM
OUT = os.path.join(HERE, "out")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
COL = bpy.context.scene.collection
PARTS = {}

MATS = {  # 名字: (颜色, 金属度, 粗糙度)
    "circ": ((.30, .40, .52), 1, .30), "flex": ((.80, .52, .24), 1, .26), "cam": ((.24, .50, .42), 1, .34),
    "race": ((.72, .74, .76), 1, .20), "ball": ((.90, .91, .92), 1, .06), "cage": ((.42, .27, .10), 0, .45),
    "house": ((.10, .11, .125), .7, .42), "alu": ((.62, .64, .66), 1, .36), "bolt": ((.05, .05, .055), .9, .35),
    "motor": ((.035, .038, .042), .3, .42), "shaft": ((.66, .67, .69), 1, .22), "mark": ((.95, .33, .05), 0, .4),
    "arm": ((.82, .83, .82), 0, .38), "seal": ((.04, .04, .045), 0, .6),
}
M = {}
for k, (c, me_, ro) in MATS.items():
    m = bpy.data.materials.new(k)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Metallic"].default_value = me_
    b.inputs["Roughness"].default_value = ro
    M[k] = m


def mesh(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return me


def tube(rings):
    """rings: 每圈 [(r, a)] 或一个半径 + z；首尾相接成一个封闭的环体。各圈点数一样。"""
    n = max(len(r) for r, _ in rings if not np.isscalar(r)) if any(not np.isscalar(r) for r, _ in rings) else 128
    ref = next((r for r, _ in rings if not np.isscalar(r)), [(1, TAU * i / n) for i in range(n)])
    V, F = [], []
    for r, z in rings:
        for i in range(n):
            rr, a = (r, ref[i][1]) if np.isscalar(r) else r[i]
            V.append((rr * math.cos(a), rr * math.sin(a), z))
    k = len(rings)
    for j in range(k):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            c, d = ((j + 1) % k) * n + (i + 1) % n, ((j + 1) % k) * n + i
            F.append((a, b, c, d))
    return V, F


def rev(prof, seg=96):
    """(r, z) 闭合轮廓转一圈；r = 0 的点收成一个极点。"""
    V, F, idx = [], [], []
    for r, z in prof:
        if r < 1e-6:
            idx.append([len(V)] * seg)
            V.append((0, 0, z))
        else:
            idx.append(list(range(len(V), len(V) + seg)))
            V += [(r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), z) for i in range(seg)]
    for j in range(len(prof)):
        a, b = idx[j], idx[(j + 1) % len(prof)]
        for i in range(seg):
            f = []
            for q in (a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]):
                if q not in f:
                    f.append(q)
            if len(f) > 2:
                F.append(tuple(f))
    return V, F


def cyl(r, z0, z1, x=0, y=0, seg=32):
    V, F = rev([(0, z0), (r, z0), (r, z1), (0, z1)][0:4], seg)
    return [(a + x, b + y, c) for a, b, c in V], F


def prism(poly, z0, z1, ch=0.0):
    """平面轮廓拉伸，ch 是两端倒角。"""
    n = len(poly)
    c = Vector((sum(p[0] for p in poly) / n, sum(p[1] for p in poly) / n))
    ins = [tuple(Vector(p) + (c - Vector(p)).normalized() * ch) for p in poly] if ch else poly
    rings = [(ins, z0), (poly, z0 + ch), (poly, z1 - ch), (ins, z1)] if ch else [(poly, z0), (poly, z1)]
    V = [(*p, z) for r, z in rings for p in r]
    F = [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))]
    for j in range(len(rings) - 1):
        F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    return V, F


def join(*items):
    V, F = [], []
    for v, f in items:
        o = len(V)
        V += list(v)
        F += [tuple(i + o for i in q) for q in f]
    return V, F


def rrect(w, h, r, seg=8):
    return [(sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a))
            for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270))
            for a in [math.radians(a0 + 90 * i / seg) for i in range(seg + 1)]]


def part(key, vf, mat, cuts=(), deform=None, spin="fixed", smooth=32):
    o = bpy.data.objects.new(key, mesh(key, *vf))
    COL.objects.link(o)
    if cuts:
        c = bpy.data.objects.new("cut", mesh("cut", *join(*cuts)))
        COL.objects.link(c)
        md = o.modifiers.new("b", "BOOLEAN")
        md.operation, md.object, md.solver = "DIFFERENCE", c, "EXACT"
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        o.modifiers.clear()
        o.data = me
        bpy.data.objects.remove(c)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bad = sum(1 for e in bm.edges if not e.is_manifold)
    bm.free()
    if bad or len(o.data.polygons) < 10:
        raise SystemExit(f"!! {key}: 不封闭的边 {bad}，面数 {len(o.data.polygons)}")
    me = o.data
    me.materials.clear()
    me.materials.append(M[mat])
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if hasattr(me, "use_auto_smooth"):
        me.use_auto_smooth, me.auto_smooth_angle = True, math.radians(smooth)
    else:
        me.set_sharp_from_angle(angle=math.radians(smooth))
    o["part"], o["spin"], o["deform"] = key, spin, deform or ""
    PARTS[key] = o
    return o


def ring_at(n, r, a0=0.0):
    return [(r * math.cos(a0 + TAU * i / n), r * math.sin(a0 + TAU * i / n)) for i in range(n)]


def bolt(x, y, z_seat, z_tip, d, up=1):
    """内六角螺钉：z_seat 是头和零件贴合的面，up 是头朝哪边。"""
    r, hd, hh = d / 2, d * .85, d * .95
    hexr = d * .46
    pr = [(0, z_tip), (r, z_tip), (r, z_seat), (hd, z_seat), (hd, z_seat + up * hh * .85), (hd * .88, z_seat + up * hh), (hexr, z_seat + up * hh), (hexr, z_seat + up * hh * .35), (0, z_seat + up * hh * .35)]
    V, F = rev(pr, 24)
    return [(a + x, b + y, c) for a, b, c in V], F


def holes(pts, d, z0, z1):
    return [cyl(d / 2 + .06, z0, z1, x, y, 24) for x, y in pts]


# ================= 三大件 =================
fx, cp, br, cm, xr = P["flex"], P["circ"], P["bearing"], P["cam"], P["xrb"]
to, zb = gear.flex_outline(), fx["z_bottom"]
A_OUT, A_CASE, A_ARM = ring_at(8, 10.5), ring_at(6, 37.3), ring_at(6, 19.5)
shrink = [(min(r, fx["tip"] - .18), a) for r, a in to]
R1 = 4.0                                                    # 杯底圆角
arc = lambda R, k: (fx["wall_out"] - R1 + R * math.cos(k), zb + R1 - R * math.sin(k))
rings = [(shrink, fx["z_tooth"] + .25), (to, fx["z_tooth"]), (to, -fx["z_tooth"]), (fx["wall_out"], -fx["z_tooth"] - .9)]
zs = np.linspace(-fx["z_tooth"] - 2.4, zb + R1, 7)
rings += [(fx["wall_out"], z) for z in zs]
rings += [arc(R1, k) for k in np.linspace(0, math.pi / 2, 5)[1:]] + [(fx["bore_r"], zb)]
rings += [(fx["bore_r"], zb + 3), (fx["boss_r"], zb + 3), (fx["boss_r"] + .8, zb + 1.2), (fx["boss_r"] + 2.2, zb + .6)]
rings += [arc(R1 - .5, k) if i else (arc(R1 - .5, k)[0], zb + .6) for i, k in enumerate(np.linspace(math.pi / 2, 0, 5)[:-1])]
rings += [(fx["wall_in"], z) for z in zs[::-1]] + [(fx["bore"], -fx["z_tooth"] - .9), (fx["bore"], fx["z_tooth"]), (fx["bore"] + .15, fx["z_tooth"] + .25)]
part("flex", tube(rings), "flex", holes(A_OUT, 4, zb - 1, zb + 5), "flex", "flex")

co = gear.circ_outline()
ce = [(max(r, cp["tip"] + .2), a) for r, a in co]
h = cp["hz"]
part("circ", tube([(ce, h), (co, h - .25), (co, -h + .25), (ce, -h), (cp["od"] - .4, -h), (cp["od"], -h + .4), (cp["od"], h - .4), (cp["od"] - .4, h)]),
     "circ", holes(A_CASE, 4, -h - 1, h + 1), None, "circ")

# 波发生器：凸轮 + 柔性轴承
kw = prism([(4, -1.55), (9.2, -1.55), (9.2, 1.55), (4, 1.55)], -5, 5)
wh = [cyl(3.1, -5, 5, x, y, 32) for x, y in ring_at(2, 14.2)] + [cyl(2.2, -5, 5, x, y, 32) for x, y in ring_at(4, 14.2, math.pi / 2 - .5)[::1] if abs(y) > 8]
cz = cm["hz"]
part("cam", tube([(cm["bore"], cz), (10.5, cz), (11, cz - .5), (17.5, cz - .5), (18, cz), (cm["r"] - .4, cz), (cm["r"], cz - .4), (cm["r"], -cz + .4), (cm["r"] - .4, -cz), (18, -cz), (17.5, -cz + .5), (11, -cz + .5), (10.5, -cz), (cm["bore"], -cz)]),
     "cam", [kw] + wh, "cam", "wave")
tri = lambda s: prism([(s * 20.6, 0), (s * 18.3, 1.5), (s * 18.3, -1.5)][::s], cz + .02, cz + .25)
part("mark", join(tri(1), tri(-1)), "mark", (), "cam", "wave")
bh, rb, gr = br["hz"], br["rb"], br["ball"] + .04


def race(edge, r_flat, sg):
    zc_ = math.sqrt(gr * gr - (edge - rb) ** 2)
    g = [(rb + sg * math.sqrt(gr * gr - z * z), z) for z in np.linspace(-zc_, zc_, 13)]
    return [(r_flat, -bh + .3), (r_flat - sg * .3, -bh), (edge, -bh), *g, (edge, bh), (r_flat - sg * .3, bh), (r_flat, bh - .3)]


part("race_out", tube(race(br["out_edge"], br["out_r"] - .01, 1)), "race", (), "full", "flex")
part("race_in", tube(race(br["in_edge"], br["in_r"] + .01, -1)), "race", (), "full", "wave")
part("ball", rev([(br["ball"] * math.sin(k), -br["ball"] * math.cos(k)) for k in np.linspace(0, math.pi, 17)], 32), "ball", (), "ball", "ball", 60)
nb = br["n"]
prong = []
for i in range(nb):
    a = TAU * (i + .5) / nb
    c, s = math.cos(a), math.sin(a)
    prong.append(prism([(x * c - y * s, x * s + y * c) for x, y in ((24.55, -.5), (25.45, -.5), (25.45, .5), (24.55, .5))], -1.6, 2.6))
part("cage", join(rev([(24.55, 2.5), (25.45, 2.5), (25.45, 3.4), (24.55, 3.4)], 92), *prong), "cage", (), None, "ball")

# ================= 输入：电机 + 轴 =================
part("shaft", join(rev([(0, -5.9), (3.4, -5.9), (3.4, -9), (0, -9)][::-1], 32), rev([(0, -5.9), (9.2, -5.9), (9.2, -4.05), (7 - .03, -4.05), (7 - .03, 13.9), (0, 13.9)], 48),
                    prism([(6.0, -1.5), (9.0, -1.5), (9.0, 1.5), (6.0, 1.5)], -3.4, 3.4)), "shaft", (), None, "wave")
AD = 12.0
part("adapter", rev([(33, h + .01), (cp["od"] - .4, h + .01), (cp["od"], h + .4), (cp["od"], AD - .6), (cp["od"] - .6, AD), (15, AD), (15, 9), (33, 9)], 128), "alu", holes(A_CASE, 4, 0, 20))
mz = AD + .01
part("motor", join(prism(rrect(56, 56, 7), mz + 7, 62, 1.0), rev([(0, 62.02), (25.5, 62.02), (25.5, 75), (24, 77), (0, 77)], 96), prism([(28.02, -9), (37, -9), (37, 9), (28.02, 9)], 46, 60, .8)), "motor")
part("motor_face", prism(rrect(56, 56, 7), mz, mz + 6.98, .4), "alu", [cyl(9.5, 10, 14.2, seg=48)])
part("bolts_case", join(*[bolt(x, y, AD + .01, -14, 4) for x, y in A_CASE]), "bolt")

# ================= 输出：壳体 + 交叉滚子轴承 + 法兰 + 机械臂 =================
od = cp["od"]
part("housing", rev([(33, -h - .01), (od - .4, -h - .01), (od, -h - .4), (od, -16), (od - 1.4, -17), (od - 1.4, -29), (od, -30), (od, -45.1), (38.02, -45.1), (38.02, -33.9), (33, -33.9)], 128), "house", holes(A_CASE, 4, -14.1, 0))
part("retainer", rev([(32.6, -45.12), (od, -45.12), (od, -46.6), (od - .4, -47), (32.6, -47)], 128), "alu")
xz, xh, rp, rl = xr["z"], xr["hz"], xr["rp"], xr["roller"]
vd = (rl + .03) * math.sqrt(2)
part("xrb_out", rev([(rp + .4, xz - xh), (38, xz - xh), (38, xz + xh), (rp + .4, xz + xh), (rp + .4, xz + vd - .4), (rp + vd - .1, xz + .1), (rp + vd - .1, xz - .1), (rp + .4, xz - vd + .4)], 128), "race")
part("xrb_in", rev([(24.02, xz - xh), (rp - .4, xz - xh), (rp - .4, xz - vd + .4), (rp - vd + .1, xz - .1), (rp - vd + .1, xz + .1), (rp - .4, xz + vd - .4), (rp - .4, xz + xh), (24.02, xz + xh)], 128), "race", (), None, "flex")
part("roller", rev([(0, -2.4), (rl - .3, -2.4), (rl, -2.1), (rl, 2.1), (rl - .3, 2.4), (0, 2.4)], 28), "ball", (), "roller", "roller")
part("output", rev([(4, zb - .01), (16, zb - .01), (16.5, zb - 1), (27, zb - 1), (27, xz + xh + .01), (24, xz + xh + .01), (24, xz - xh), (4, xz - xh)], 96), "alu", holes(A_OUT, 4, -42, -20) + holes(A_ARM, 4, -46, -37.9), None, "flex")
part("bolts_out", join(*[bolt(x, y, zb + 3.01, -41.9, 4) for x, y in A_OUT]), "bolt", (), None, "flex")
az = xz - xh - .01
L = 118
pts = [(34 * math.cos(k), 34 * math.sin(k)) for k in np.linspace(math.radians(83), math.radians(277), 40)] + [(L + 19 * math.cos(k), 19 * math.sin(k)) for k in np.linspace(math.radians(-83), math.radians(83), 28)]
part("arm_hub", rev([(8, az), (29, az), (29, az - 3), (8, az - 3)], 96), "alu", holes(A_ARM, 4, -60, -40), None, "flex")
part("arm", prism(pts, az - 13, az - 3.02, 1.2), "arm", [cyl(8, -70, -40, seg=64), cyl(9, -70, -40, L, 0, 64), prism([(48, -11), (90, -9), (90, 9), (48, 11)], az - 14, az - 8)] + holes(A_ARM, 4, -70, -40), None, "flex")
part("arm_ring", rev([(6.5, az - 14), (8.97, az - 14), (8.97, az - 2), (6.5, az - 2)], 48), "mark", (), None, "flex")
PARTS["arm_ring"].data.transform(Matrix.Translation((L, 0, 0)))
part("bolts_arm", join(*[bolt(x, y, az - 13.01, -38, 4, -1) for x, y in A_ARM]), "bolt", (), None, "flex")

json.dump({"flex": [[round(r, 4), round(a, 6)] for r, a in to], "circ": [[round(r, 4), round(a, 6)] for r, a in co],
           "circ_half": [[round(r, 4), round(s, 6)] for r, s in gear.circ_half()], "flex_half": [[round(r, 4), round(q, 5)] for r, q in gear.flex_half(4, 4)],
           "tris": {k: sum(len(q.vertices) - 2 for q in o.data.polygons) for k, o in PARTS.items()}},
          open(os.path.join(OUT, "spec.json"), "w"), ensure_ascii=False)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "harmonic.glb"), export_format="GLB", export_yup=False, export_extras=True,
                          export_animations=False, export_texcoords=False, export_apply=False)
print("glb", os.path.getsize(os.path.join(OUT, "harmonic.glb")) / 1e6, "MB")


# ================= 摆成 theta 时的样子（检查和渲染用） =================
def weight(kind, co_):
    if kind == "flex":
        x = np.clip((co_[:, 2] - fx["z_base"]) / (fx["z_flat"] - fx["z_base"]), 0, 1)
        return x * x * (3 - 2 * x)
    if kind == "cam":
        x = np.clip((np.hypot(co_[:, 0], co_[:, 1]) - 9.5) / 9.0, 0, 1)
        return x * x * (3 - 2 * x)
    return np.ones(len(co_))


BASE = {}
for k, o in PARTS.items():
    c = np.zeros(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", c)
    BASE[k] = c.reshape(-1, 3)


def pose(k, theta):
    o, c = PARTS[k], BASE[k]
    psi = -theta * (gear.ZC - gear.ZF) / gear.ZF
    orb = (theta * 22.8 + psi * 27.2) / 50
    if k == "ball":
        out = []
        for i in range(nb):
            x, y = gear.deform(rb, TAU * i / nb + orb, theta)
            out.append(c + np.array([x, y, 0]))
        return np.concatenate(out)
    if k == "roller":
        out = []
        for i in range(xr["n"]):
            m = Matrix.Rotation(TAU * i / xr["n"], 4, "Z") @ Matrix.Translation((rp, 0, xz)) @ Matrix.Rotation(math.radians(45 if i % 2 else -45), 4, "Y")
            out.append(c @ np.array(m.to_3x3()).T + np.array(m.translation))
        return np.concatenate(out)
    ang = {"fixed": 0, "circ": 0, "flex": psi, "wave": theta, "ball": orb}[o["spin"]]
    r, a = np.hypot(c[:, 0], c[:, 1]), np.arctan2(c[:, 1], c[:, 0]) + ang
    if o["deform"]:
        x, y = gear.deform(r, a, theta, weight(o["deform"], c))
    else:
        x, y = r * np.cos(a), r * np.sin(a)
    return np.stack([x, y, c[:, 2]], 1)


def faces(k):
    f = [tuple(p.vertices) for p in PARTS[k].data.polygons]
    n, rep = len(BASE[k]), {"ball": nb, "roller": xr["n"]}.get(k, 1)
    return [tuple(i + n * j for i in q) for j in range(rep) for q in f]


if "--check" in ARGS:
    FC = {k: faces(k) for k in PARTS}
    total = 0
    for th in (0.0, 0.13, 0.7):
        T = {k: BVHTree.FromPolygons([tuple(v) for v in pose(k, th)], FC[k]) for k in PARTS}
        ks = list(PARTS)
        for i, a in enumerate(ks):
            for b_ in ks[i + 1:]:
                hit = T[a].overlap(T[b_])
                if hit:
                    total += 1
                    print(f"穿模 theta={th}: {a} x {b_}  {len(hit)} 对面")
    # 检查脚本自己灵不灵：柔轮故意多转半个齿，必须报穿模
    c = pose("flex", 0.0)
    q = TAU / gear.ZF / 2
    bad = np.stack([c[:, 0] * math.cos(q) - c[:, 1] * math.sin(q), c[:, 0] * math.sin(q) + c[:, 1] * math.cos(q), c[:, 2]], 1)
    hit = BVHTree.FromPolygons([tuple(v) for v in bad], FC["flex"]).overlap(BVHTree.FromPolygons([tuple(v) for v in pose("circ", 0.0)], FC["circ"]))
    print("故意转错半个齿：", len(hit), "对面相交", "（检查有效）" if hit else "（检查脚本失灵！）")
    print("CHECK", "OK 零穿模" if not total else f"{total} 处")

TH = math.radians(90)
for k, o in PARTS.items():
    v, f = pose(k, TH), faces(k)
    if k in ("ball", "roller"):
        o.data = mesh(k, v, f)
        o.data.materials.append(M["ball"])
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        o.data.use_auto_smooth, o.data.auto_smooth_angle = True, math.radians(32)
    else:
        o.data.vertices.foreach_set("co", v.ravel())
        o.data.update()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "harmonic.blend"), compress=True)
if "--render" in ARGS:
    import render
    render.run(PARTS, os.path.join(HERE, "..", "preview"), "--fast" in ARGS)
