"""GPIO 教学开发板：纯脚本建模。

虚构的一块小板：一颗 8 引脚端口的教学芯片 T8，P0~P5 各接一个电阻和 LED，
P6 留空（悬空测试点），P7 接一个按键到地。尺寸单位 mm，导出时缩到 0.1。

用法（二选一）：
    blender -b --factory-startup -P blender/build_board.py -- --out blender/out
    pip install bpy && python blender/build_board.py --out blender/out

网页靠物体名字找零件，改名字要同步改 web/src/stage.js：
    TRACE_n  引脚 n 的走线（网页按电平上色）
    LEG_n    芯片上引脚 n 的管脚
    LED_n    LED n 的发光帽
    BTN_cap  按键帽（网页里按下时下沉）
    PAD_6    P6 的悬空测试点
"""
import sys, os, math, argparse
import bpy
import bmesh
from mathutils import Matrix, Vector

S = 0.1  # mm -> 场景单位

# ---- 版面参数（mm，板中心为原点，板面 z = 0） ----
PCB_W, PCB_H, PCB_T = 64.0, 40.0, 1.6
CHIP = (-8.0, 2.0)          # 芯片中心
CHIP_SIZE, CHIP_T = 12.0, 1.5
LEG_PITCH = 1.4
LEG_TIP_X = CHIP[0] + CHIP_SIZE / 2 + 1.2
RES_X, LED_X, GND_X = 12.0, 19.0, 25.0
LED_Y = [14.0, 8.8, 3.6, -1.6, -6.8, -12.0]
VIA_X = {0: 1.5, 1: 3.0, 2: 7.0, 3: 5.8, 4: 4.6, 5: 3.4, 6: 2.2, 7: 1.0}   # 每条走线拐弯的 x，错开不交叉
BTN = (-8.0, -13.5)
PAD6 = (2.2, -17.0)
TRACE_W, TRACE_T = 0.55, 0.06


def leg_y(n):
    return CHIP[1] + 4.9 - LEG_PITCH * n


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metallic=0.0, rough=0.5, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = 0.0
    return m


class Builder:
    """往一个 bmesh 里堆基本体，最后变成一个物体。"""

    def __init__(self):
        self.bm = bmesh.new()

    def _new(self, fn):
        """fn 往临时 bmesh 里造形，造完并进来（这样倒角只影响自己）"""
        t = bmesh.new()
        fn(t)
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        me = bpy.data.meshes.new("t")
        t.to_mesh(me)
        t.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        return self

    def box(self, cx, cy, cz, sx, sy, sz, bev=0.0, seg=2):
        def f(t):
            bmesh.ops.create_cube(t, size=1.0)
            bmesh.ops.scale(t, vec=(sx, sy, sz), verts=t.verts)
            if bev:
                bmesh.ops.bevel(t, geom=t.edges[:], offset=bev, segments=seg, profile=0.5, affect="EDGES")
            bmesh.ops.translate(t, vec=(cx, cy, cz), verts=t.verts)
        return self._new(f)

    def cyl(self, cx, cy, cz, r, h, seg=28, r2=None):
        def f(t):
            bmesh.ops.create_cone(t, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
            bmesh.ops.translate(t, vec=(cx, cy, cz), verts=t.verts)
        return self._new(f)

    def dome(self, cx, cy, cz, rx, ry, rz):
        """半椭球：只留 z >= cz 的一半"""
        def f(t):
            bmesh.ops.create_uvsphere(t, u_segments=28, v_segments=14, radius=1.0)
            bmesh.ops.bisect_plane(t, geom=t.verts[:] + t.edges[:] + t.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
            bmesh.ops.scale(t, vec=(rx, ry, rz), verts=t.verts)
            bmesh.ops.translate(t, vec=(cx, cy, cz), verts=t.verts)
        return self._new(f)

    def loft(self, rings, caps=True, closed=False):
        """rings: 点数相同的若干圈三维点，依次连成面；closed 时首尾两圈也连上"""
        def f(t):
            V = [[t.verts.new(q) for q in r] for r in rings]
            n = len(rings[0])
            for a in range(len(V) if closed else len(V) - 1):
                b = (a + 1) % len(V)
                for q in range(n):
                    t.faces.new((V[a][q], V[a][(q + 1) % n], V[b][(q + 1) % n], V[b][q]))
            if caps and not closed:
                t.faces.new(V[0])
                t.faces.new(V[-1])
        return self._new(f)

    def ring(self, cx, cy, z0, z1, r0, r1, seg=40):
        """垫圈：内半径 r0，外半径 r1"""
        def c(r, z):
            return [(cx + r * math.cos(2 * math.pi * q / seg), cy + r * math.sin(2 * math.pi * q / seg), z) for q in range(seg)]
        return self.loft([c(r0, z0), c(r1, z0), c(r1, z1), c(r0, z1)], closed=True)

    def plate(self, cx, cy, w, h, rad, layers, n=6):
        """圆角矩形按 layers = [(z, 每边内缩)] 叠起来"""
        return self.loft([[(cx + x, cy + y, z) for x, y in rrect(w - 2 * d, h - 2 * d, max(rad - d, 0.02), n)] for z, d in layers])

    def gull(self, px, py, dx, dy, z0, w=0.42, th=0.16, out=1.2):
        """鸥翼脚：从封装侧面 (px, py, z0) 出来，下弯，平贴焊盘。(dx, dy) 是朝外的单位向量"""
        mid = [(-0.3, z0), (out * 0.22, z0), (out * 0.38, z0 - 0.1), (out * 0.50, 0.24), (out * 0.62, 0.14), (out * 1.02, 0.14)]
        rings = []
        for q, (a, z) in enumerate(mid):
            a0, z_0 = mid[max(q - 1, 0)]
            a1, z_1 = mid[min(q + 1, len(mid) - 1)]
            L = math.hypot(a1 - a0, z_1 - z_0)
            na, nz = -(z_1 - z_0) / L * th / 2, (a1 - a0) / L * th / 2
            rings.append([(px + dx * (a + sg * na) - dy * sw * w / 2, py + dy * (a + sg * na) + dx * sw * w / 2, z + sg * nz)
                          for sg, sw in ((1, -1), (1, 1), (-1, 1), (-1, -1))])
        return self.loft(rings)

    def done(self, name, mat, smooth=False, angle=35):
        bmesh.ops.scale(self.bm, vec=(S, S, S), verts=self.bm.verts)
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(name, me)
        ob.data.materials.append(mat)
        bpy.context.scene.collection.objects.link(ob)
        shade(ob, 80 if smooth else angle)
        return ob


def rrect(w, h, r, n=6):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for q in range(n + 1):
            t = math.radians(a0 + 90 * q / n)
            out.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return out


def shade(ob, angle):
    """按角度分软硬边 + 面积加权法线：小倒角发亮，大平面保持平"""
    me = ob.data
    for p in me.polygons:
        p.use_smooth = True
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    if hasattr(me, "use_auto_smooth"):      # Blender 4.0 及以前
        me.use_auto_smooth, me.auto_smooth_angle = True, math.radians(angle)
    else:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    w = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
    w.keep_sharp = True
    for md in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)


def hseg(b, x0, x1, y, z):
    b.box((x0 + x1) / 2, y, z, abs(x1 - x0) + TRACE_W, TRACE_W, TRACE_T)


def vseg(b, x, y0, y1, z):
    b.box(x, (y0 + y1) / 2, z, TRACE_W, abs(y1 - y0) + TRACE_W, TRACE_T)


def text_mesh(items, name, mat):
    """items: (文字, x, y, 字高)。文字转成网格后合并成一个物体。"""
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    for s, x, y, size in items:
        cu = bpy.data.curves.new("t", type="FONT")
        cu.body, cu.size, cu.align_x, cu.align_y = s, size * S, "CENTER", "CENTER"
        ob = bpy.data.objects.new("t", cu)
        bpy.context.scene.collection.objects.link(ob)
        dg.update()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        me.transform(Matrix.Translation(Vector((x * S, y * S, 0.03 * S))))
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(cu)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def build():
    M = dict(
        mask=material("solder_mask", (0.004, 0.040, 0.052), 0.0, 0.42),
        fr4=material("fr4_edge", (0.30, 0.25, 0.11), 0.0, 0.75),
        copper=material("trace", (0.010, 0.085, 0.105), 0.1, 0.40),
        faint=material("trace_faint", (0.006, 0.062, 0.078), 0.1, 0.42),
        chip=material("chip", (0.018, 0.019, 0.022), 0.0, 0.62),
        mark=material("laser_mark", (0.42, 0.43, 0.44), 0.0, 0.8),
        metal=material("metal", (0.62, 0.63, 0.65), 1.0, 0.30),
        tin=material("solder", (0.56, 0.57, 0.60), 1.0, 0.36),
        gold=material("gold", (0.80, 0.55, 0.20), 1.0, 0.30),
        ceramic=material("ceramic", (0.72, 0.72, 0.68), 0.0, 0.55),
        res=material("resistor", (0.018, 0.018, 0.022), 0.0, 0.45),
        cap=material("capacitor", (0.36, 0.23, 0.12), 0.0, 0.5),
        tant=material("tantalum", (0.72, 0.42, 0.05), 0.0, 0.5),
        white=material("led_body", (0.80, 0.80, 0.77), 0.0, 0.55),
        green=material("led_mark", (0.02, 0.30, 0.10), 0.0, 0.6),
        silk=material("silk", (0.80, 0.83, 0.82), 0.0, 0.8),
        plastic=material("black_plastic", (0.022, 0.022, 0.025), 0.0, 0.5),
        btn=material("btn_cap", (0.035, 0.035, 0.040), 0.0, 0.42),
        nylon=material("nylon", (0.70, 0.71, 0.69), 0.0, 0.55),
        hole=material("hole", (0.01, 0.01, 0.01), 0.0, 0.9),
    )
    HX, HY, HR = PCB_W / 2 - 3.2, PCB_H / 2 - 3.2, 1.6
    corners = [(sx * HX, sy * HY) for sx in (-1, 1) for sy in (-1, 1)]

    # 板子：圆角、四个真的孔；侧面露出 FR4 基材
    pcb = Builder().plate(0, 0, PCB_W, PCB_H, 3.0, [(-PCB_T, 0), (0, 0)], 8).done("PCB", M["fr4"])
    pcb.data.materials.append(M["mask"])
    cut = Builder()
    for x, y in corners:
        cut.cyl(x, y, -0.8, HR, 4, 40)
    cut = cut.done("cut", M["fr4"])
    md = pcb.modifiers.new("holes", "BOOLEAN")
    md.operation, md.solver, md.object = "DIFFERENCE", "EXACT", cut
    bpy.context.view_layer.objects.active = pcb
    bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.data.objects.remove(cut)
    for p in pcb.data.polygons:
        p.material_index = 1 if abs(p.normal.z) > 0.9 else 0
    shade(pcb, 35)

    # 安装孔：镀金焊环、尼龙柱、十字盘头螺钉
    b, post, scr, slot = Builder(), Builder(), Builder(), Builder()
    for x, y in corners:
        b.ring(x, y, -0.02, 0.05, HR - 0.02, 2.75)
        post.loft([[(x + r * math.cos(math.pi / 3 * q), y + r * math.sin(math.pi / 3 * q), z) for q in range(6)]
                   for z, r in ((-9.0, 2.5), (-8.8, 2.75), (-PCB_T - 0.2, 2.75), (-PCB_T, 2.5))])
        scr.loft([[(x + r * math.cos(math.pi / 16 * q), y + r * math.sin(math.pi / 16 * q), z) for q in range(32)]
                  for z, r in ((0.05, 2.15), (0.6, 2.15), (1.0, 1.95), (1.3, 1.5), (1.42, 0.9))])
        slot.box(x, y, 1.38, 1.7, 0.36, 0.14).box(x, y, 1.38, 0.36, 1.7, 0.14)
    b.done("HOLE_RINGS", M["gold"])
    post.done("STANDOFFS", M["nylon"])
    scr.done("SCREWS", M["metal"])
    slot.done("SCREW_SLOTS", M["hole"])

    # 芯片本体：上下两半带拔模斜度，一脚旁边有圆坑
    cx, cy = CHIP
    H = CHIP_SIZE
    zt = CHIP_T + 0.1
    Builder().plate(cx, cy, H, H, 0.35, [(0.12, 0.22), (0.72, 0.0), (0.88, 0.0), (zt - 0.06, 0.20), (zt, 0.27)], 3).done("CHIP", M["chip"], angle=20)
    Builder().ring(cx - 4.5, cy + 4.5, zt, zt + 0.02, 0.42, 0.56, 32).done("CHIP_DOT", M["mark"])
    b, pads = Builder(), Builder()
    for i in range(8):
        o = 4.9 - LEG_PITCH * i
        for px, py, dx, dy in ((cx - H / 2, cy + o, -1, 0), (cx + o, cy + H / 2, 0, 1), (cx + o, cy - H / 2, 0, -1), (cx + H / 2, cy + o, 1, 0)):
            if dx < 1:
                b.gull(px, py, dx, dy, 0.80)
            pads.box(px + dx * 1.05, py + dy * 1.05, 0.03, 1.1 if dx else 0.62, 1.1 if dy else 0.62, 0.05)
    b.done("LEGS_OTHER", M["metal"])

    # 八个 GPIO 管脚 + 走线（四边那几圈共用同一种脚）
    for n in range(8):
        y = leg_y(n)
        Builder().gull(cx + H / 2, y, 1, 0, 0.80).done(f"LEG_{n}", M["metal"])
        t = Builder()
        z = TRACE_T / 2
        vx = VIA_X[n]
        hseg(t, LEG_TIP_X - 0.3, vx, y, z)
        if n <= 5:
            ty = LED_Y[n]
            vseg(t, vx, y, ty, z)
            hseg(t, vx, RES_X - 1.4, ty, z)          # 到电阻
            hseg(t, RES_X + 1.4, LED_X - 1.5, ty, z)  # 电阻到 LED
        elif n == 6:
            vseg(t, vx, y, PAD6[1] + 1.2, z)
        else:
            vseg(t, vx, y, BTN[1], z)
            hseg(t, BTN[0] + 3.6, vx, BTN[1], z)
        mat = M["copper"].copy()
        mat.name = f"trace_{n}"
        t.done(f"TRACE_{n}", mat)

    # 贴片件：白瓷基片 + 黑釉 + 两头包锡；焊盘上有一坨斜的焊锡
    b_cer, b_res, b_tin, b_white, b_gmark = Builder(), Builder(), Builder(), Builder(), Builder()
    b_cap, b_gnd = Builder(), Builder()

    def chip2(x, y, L, W, T, body, vertical=False, glaze=None):
        """两端子贴片件：body 是本体 Builder，端头和焊锡进 b_tin"""
        def B(b, dx, z, sx, sy, sz, bev=0.0):
            b.box(x + (0 if vertical else dx), y + (dx if vertical else 0), z, sy if vertical else sx, sx if vertical else sy, sz, bev)
        B(body, 0, 0.08 + T / 2, L - 0.1, W - 0.06, T - 0.06, 0.03)
        if glaze:
            B(glaze, 0, 0.08 + T, L - 0.95, W - 0.1, 0.05, 0.02)
        for sg in (-1, 1):
            B(b_tin, sg * (L / 2 - 0.22), 0.08 + T / 2, 0.44, W, T, 0.07)
            B(pads, sg * (L / 2 + 0.12), 0.03, 1.0, W + 0.3, 0.05)
            r = []                                    # 焊锡：外高内低的三角坡
            for w in (-W / 2 + 0.05, W / 2 - 0.05):
                r.append([(sg * (L / 2 - 0.02), w, 0.05), (sg * (L / 2 + 0.46), w, 0.05), (sg * (L / 2 + 0.16), w, 0.05 + T * 0.24), (sg * (L / 2 - 0.02), w, 0.05 + T * 0.66)])
            b_tin.loft([[(x + (-q[1] if vertical else q[0]), y + (q[0] if vertical else q[1]), q[2]) for q in rr] for rr in r])

    marks = []
    for n in range(6):
        y = LED_Y[n]
        chip2(RES_X, y, 2.6, 1.4, 0.55, b_cer, glaze=b_res)
        marks.append(("331", RES_X, y, 0.85))
        # LED：白色反射杯 + 透明胶体（LED_n 就是胶体），阴极一头有绿点
        chip2(LED_X, y, 3.1, 1.7, 0.42, b_white)
        b_white.ring(LED_X, y, 0.45, 0.80, 0.80, 0.98, 32)
        b_gmark.box(LED_X + 0.0, y - 1.35, 0.03, 0.9, 0.16, 0.04).box(LED_X + 1.05, y, 0.52, 0.14, 1.1, 0.04)
        hseg(b_gnd, LED_X + 1.5, GND_X, y, TRACE_T / 2)
        lm = material(f"led_{n}", (0.62, 0.52, 0.40), 0.0, 0.12, emit=(1.0, 0.35, 0.08))
        Builder().dome(LED_X, y, 0.5, 0.82, 0.80, 0.72).done(f"LED_{n}", lm, smooth=True)
    vseg(b_gnd, GND_X, LED_Y[0], -17.0, TRACE_T / 2)
    # 按键另一端到地
    hseg(b_gnd, -20.0, BTN[0] - 3.6, BTN[1], TRACE_T / 2)
    vseg(b_gnd, -20.0, BTN[1], -17.0, TRACE_T / 2)
    hseg(b_gnd, -20.0, GND_X, -17.9, TRACE_T / 2)
    vseg(b_gnd, GND_X, -17.0, -17.9, TRACE_T / 2)
    gm = M["copper"].copy()
    gm.name = "trace_gnd"
    b_gnd.done("TRACE_GND", gm)

    # P6 悬空测试点：焊环 + 过孔
    px, py = PAD6[0], PAD6[1] + 1.2
    Builder().ring(px, py, 0.0, 0.10, 0.42, 1.05).done("PAD_6", M["gold"])
    b_hole = Builder().cyl(px, py, 0.02, 0.43, 0.04)

    # 按键：黑塑料座 + 冲压铁盖（四角铆点）+ 圆柱帽 + 四只弯脚
    bx, by = BTN
    Builder().plate(bx, by, 6.0, 6.0, 0.5, [(0.15, 0.1), (0.3, 0), (1.55, 0), (1.62, 0.05)], 3).done("BTN_base", M["plastic"])
    b = Builder().plate(bx, by, 5.9, 5.9, 0.5, [(1.62, 0), (1.80, 0), (1.88, 0.08)], 4).ring(bx, by, 1.86, 1.98, 1.95, 2.25)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.gull(bx + sx * 3.0, by + sy * 2.2, sx, 0, 0.75, w=0.75, th=0.2, out=1.3)
            pads.box(bx + sx * 4.0, by + sy * 2.2, 0.03, 1.5, 1.1, 0.05)
            b_res.dome(bx + sx * 2.35, by + sy * 2.35, 1.86, 0.36, 0.36, 0.16)
    b.done("BTN_cover", M["metal"])
    b = Builder()
    seg = 40
    b.loft([[(bx + r * math.cos(2 * math.pi * q / seg), by + r * math.sin(2 * math.pi * q / seg), z) for q in range(seg)]
            for z, r in ((1.0, 1.75), (2.95, 1.75), (3.12, 1.70), (3.2, 1.55), (3.16, 1.2), (3.13, 0.5))])
    b.done("BTN_cap", M["btn"])

    # USB-C 座：冲压不锈钢壳，里面是空的，中间有舌片和触点
    ux, uy, uw, uh, uz = -PCB_W / 2 - 1.0, 4.0, 9.0, 3.2, 1.72

    def oval(x, w, h):
        return [(x, uy + a, uz + c) for a, c in rrect(w, h, h / 2 - 0.02, 8)]
    b = Builder().loft([oval(ux, uw, uh), oval(ux + 7.4, uw, uh), oval(ux + 7.4, 0.6 + uw - uh, 0.6), oval(ux + 7.4, 0.5 + uw - uh, 0.5),
                        oval(ux + 6.6, uw - 0.6, uh - 0.6), oval(ux, uw - 0.6, uh - 0.6)], closed=True)
    for sy in (-1, 1):
        for dx in (1.9, 6.0):
            b.box(ux + dx, uy + sy * 4.62, 0.45, 1.3, 0.3, 1.0, 0.08)
            pads.box(ux + dx, uy + sy * 4.75, 0.03, 2.0, 1.2, 0.05)
    b.done("USB", M["metal"])
    b = Builder().box(ux + 3.9, uy, uz, 5.4, 6.7, 0.7, 0.12).loft([oval(ux + 6.3, uw - 0.62, uh - 0.62), oval(ux + 6.7, uw - 0.62, uh - 0.62)])
    b.done("USB_TONGUE", M["plastic"])
    b = Builder()
    for q in range(12):
        b.box(ux + 3.0, uy - 2.75 + q * 0.5, uz + 0.36, 3.0, 0.24, 0.04)
        pads.box(ux + 7.75, uy - 2.75 + q * 0.5, 0.05, 0.9, 0.28, 0.08)
    b.done("USB_PINS", M["gold"])

    # 晶振：HC-49 铁壳，跑道形，有一圈翻边
    xx, xy = -21.0, -6.0

    def stadium(w, h, z):
        return [(xx + a, xy + c, z) for a, c in rrect(w, h, h / 2 - 0.02, 10)]
    Builder().box(xx, xy, 0.35, 7.8, 3.9, 0.5, 0.12).done("XTAL_BASE", M["plastic"])
    Builder().loft([stadium(7.4, 3.4, 0.6), stadium(7.4, 3.4, 0.85), stadium(6.7, 2.7, 0.95), stadium(6.7, 2.7, 2.5), stadium(6.4, 2.4, 2.78), stadium(5.9, 1.9, 2.86)]).done("XTAL", M["metal"])
    for sg in (-1, 1):
        pads.box(xx + sg * 3.9, xy, 0.03, 1.9, 1.2, 0.05)
        b_tin.box(xx + sg * 4.2, xy, 0.14, 1.0, 0.7, 0.18, 0.05)

    # 稳压片 SOT-223（USB 的 5 V 变 3.3 V）、两只钽电容、去耦电容、调试排针
    rx, ry = -20.6, 12.4
    Builder().plate(rx, ry, 6.5, 3.5, 0.2, [(0.1, 0.12), (0.8, 0), (0.95, 0), (1.62, 0.16), (1.7, 0.24)], 2).done("REG", M["chip"], angle=20)
    b = Builder().gull(rx, ry + 1.75, 0, 1, 0.88, w=3.0, th=0.24, out=1.6)
    pads.box(rx, ry + 3.1, 0.03, 3.5, 1.5, 0.05)
    for q in (-2.3, 0, 2.3):
        b.gull(rx + q, ry - 1.75, 0, -1, 0.88, w=0.72, th=0.24, out=1.6)
        pads.box(rx + q, ry - 3.1, 0.03, 1.1, 1.5, 0.05)
    b.done("REG_PINS", M["metal"])
    b_tant = Builder()
    for x, y in ((-26.4, 13.0), (-14.9, 13.4)):
        b_tant.box(x, y, 0.95, 1.9, 3.3, 1.7, 0.12)
        b_res.box(x, y + 1.25, 1.80, 1.86, 0.42, 0.03)
        for sg in (-1, 1):
            b_tin.box(x, y + sg * 1.70, 0.45, 1.4, 0.22, 0.75, 0.05)
            pads.box(x, y + sg * 1.9, 0.03, 1.7, 1.1, 0.05)
    b_tant.done("TANTALUM", M["tant"])
    for x, y, v in ((-8.0, 12.0, False), (-3.4, 12.0, False), (-17.6, 1.2, True), (-17.6, -2.6, True), (-28.8, -6.0, True), (-14.6, -9.4, False)):
        chip2(x, y, 1.9, 1.1, 0.75, b_cap, vertical=v)
    b_cap.done("CAPS", M["cap"])
    b, g = Builder(), Builder()
    for q in range(4):
        x = -4.0 + q * 2.54
        b.plate(x, 17.0, 2.5, 2.5, 0.45, [(0.05, 0.05), (0.2, 0), (2.3, 0), (2.45, 0.1)], 1)
        g.box(x, 17.0, 4.6, 0.62, 0.62, 7.8, 0.12, 1)
    b.done("HEADER", M["plastic"])
    g.done("HEADER_PINS", M["gold"])

    # 暗走线和过孔：只补画面，颜色压得比 8 根信号线低，不会被当成信号
    f = Builder()
    z = 0.02
    for q in range(4):                                                    # 芯片上边 → 调试排针
        x0, x1, ym = cx + 4.9 - LEG_PITCH * q, -4.0 + (3 - q) * 2.54, 13.9 - 0.75 * (3 - q)
        f.box(x0, (cy + 7.0 + ym) / 2, z, 0.28, ym - cy - 7.0, 0.04).box((x0 + x1) / 2, ym, z, abs(x1 - x0) + 0.28, 0.28, 0.04).box(x1, (ym + 15.8) / 2, z, 0.28, 15.8 - ym, 0.04)
    for q, yy in enumerate((3.4, 4.6)):                                    # USB 差分线 → 芯片左边
        f.box((ux + 8.0 + cx - 7.0) / 2, yy, z, cx - 7.0 - ux - 8.0, 0.28, 0.04)
    f.box(-24.4, 7.9, z, 0.9, 3.0, 0.04).box(-23.6, 9.0, z, 1.8, 0.9, 0.04)   # 5 V
    f.box(-18.3, 8.4, z, 0.9, 2.6, 0.04).box(-16.4, 7.4, z, 4.4, 0.9, 0.04)   # 3.3 V
    for sg, yy in ((-1, -7.9), (1, -4.1)):                                  # 晶振两脚
        f.box(xx + sg * 3.9, (xy + yy) / 2, z, 0.28, abs(yy - xy), 0.04)
    f.done("TRACES_FAINT", M["faint"])
    b = Builder()
    for x, y in ((-29.5, -2.5), (-29.5, -9.5), (-24.5, -12.5), (-15.5, 8.6), (28.6, 9.5), (28.6, 3.0), (28.6, -3.5), (28.6, -10.0), (-14.5, -17.0), (12.0, -15.0), (18.0, -15.0)):
        b.ring(x, y, 0.0, 0.05, 0.2, 0.42, 20)
        b_hole.cyl(x, y, 0.015, 0.21, 0.03, 16)
    b.done("VIAS", M["gold"])
    b_hole.done("HOLES", M["hole"])

    b_cer.done("RES_CERAMIC", M["ceramic"])
    b_res.done("RESISTORS", M["res"])
    b_white.done("LED_BODIES", M["white"])
    b_gmark.done("LED_MARKS", M["green"])
    b_tin.done("SMD_PADS", M["tin"])
    pads.done("PADS", M["tin"])

    # 丝印：元件外框 + 位号
    b = Builder()

    def frame(x, y, w, h, t=0.14):
        for sg in (-1, 1):
            b.box(x, y + sg * h / 2, 0.025, w + t, t, 0.03).box(x + sg * w / 2, y, 0.025, t, h + t, 0.03)
    frame(bx, by, 6.6, 6.6)
    frame(-4.0 + 3.81, 17.0, 10.6, 3.0)
    frame(xx, xy, 11.4, 4.5)
    b.done("SILK_LINES", M["silk"])
    items = [("GPIO DEMO BOARD", 14.6, 17.4, 1.7), ("USB", -28.0, -1.9, 1.3), ("3V3", -20.6, 17.2, 1.0),
             ("P6", px + 2.6, py, 1.6), ("P7  KEY", bx - 1.4, by + 4.9, 1.2),
             ("Y1  8 MHz", xx, xy - 3.2, 1.0), ("DEBUG", -8.0, 17.0, 1.0), ("GND", GND_X + 3.2, -6.8, 1.3)]
    for n in range(6):
        items.append((f"P{n}", (RES_X + LED_X) / 2, LED_Y[n] + 1.6, 1.5))
        items.append((f"R{n + 1}", RES_X - 2.4, LED_Y[n] + 1.35, 0.9))
        items.append((f"D{n + 1}", LED_X + 3.0, LED_Y[n] + 1.2, 0.9))
    text_mesh(items, "SILK", M["silk"])
    chip_txt = text_mesh([("T8", cx, cy + 0.9, 3.4), ("8-BIT GPIO", cx, cy - 2.0, 1.1), ("DEMO 01", cx, cy - 3.6, 1.0)], "CHIP_TXT", M["mark"])
    chip_txt.location.z = zt * S - 0.001
    t = text_mesh(marks, "RES_TXT", M["silk"])
    t.location.z = 0.655 * S
    t = text_mesh([("33", rx, ry, 1.5)], "REG_TXT", M["mark"])
    t.location.z = 1.69 * S
    t = text_mesh([("8.000", xx, xy, 1.3)], "XTAL_TXT", M["chip"])
    t.location.z = 2.85 * S


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "out"))
    a = ap.parse_args(argv)
    os.makedirs(a.out, exist_ok=True)
    reset()
    build()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.abspath(a.out), "board.blend"), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(os.path.abspath(a.out), "board.glb"),
                              export_format="GLB", export_apply=True, export_yup=True)
    names = sorted(o.name for o in bpy.data.objects)
    print("objects:", len(names), names)


if __name__ == "__main__":
    main()
