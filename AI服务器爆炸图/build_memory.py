# -*- coding: utf-8 -*-
"""
显存对比模型：左边一块 RTX 5090（GDDR7），右边放大服务器里的一块 GPU 模组（H200，HBM3E）。

由 build_ai_server.py 调用，也可以单独跑：
    blender --background --factory-startup --python build_memory.py -- [输出目录]
输出 memory.glb，只给网页的“显存对比”模式用，不进 ai_server.glb。

坐标（mm）：+Z 向上，-Y 朝读者；两块板的上表面都在 Z = 0；A 侧（5090）中心 XA，B 侧（H200）中心 XB。
两边是同一个比例。只有厚度例外：HBM 叠层和中介层的厚度画大了约 2.3 倍（实物约 0.75 mm），不然看不出分层。

节点 extras：
    side  A / B
    grp   cooler（跟“拆散热器”走） / fan（还会转） / board / mem / vrm
    sect  1 = 完整件，剖开时隐藏；cut 1 = 剖切件，剖开时显示
    lay   叠层里的第几层（“拉开叠层”按它往上抬）
    cn / tip  点选时的名字和说明
布局参考公开的板卡照片和规格：GB202 封装 63 × 56、芯片 24 × 31，16 颗显存按左 5 右 5 上 4 下 2 排；
H200 为 6 栋 HBM3E、每栋 8 层。元件细节是示意。
"""
import json
import os
import random
import sys
from math import cos, pi, sin

import bpy  # 必须先于 bmesh 导入
import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_ai_server as K   # noqa: E402  造型工具（boxf / rod / text / extrude ...）

XA, XB = -105.0, 92.0
COOL_X = -130.0          # 5090 散热器中心（和小电路板错开一点）
NONE = -1e9
OBJ = []


def add(name, bm, mats, bevel=0.0, pivot=None, smooth=34, **extras):
    me = bpy.data.meshes.new(name)
    if pivot is not None:
        bmesh.ops.translate(bm, vec=-Vector(pivot), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    K.shade(me, smooth)
    if bevel > 0:
        md = ob.modifiers.new('Bevel', 'BEVEL')
        md.width, md.segments, md.limit_method = bevel, 2, 'ANGLE'
        md.angle_limit = .87
    me.transform(Matrix.Scale(K.MM, 4)) if bevel <= 0 else None
    if bevel > 0:                         # 倒角按毫米算完再缩放
        dg = bpy.context.evaluated_depsgraph_get()
        new = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
        ob.modifiers.clear()
        ob.data = new
        new.transform(Matrix.Scale(K.MM, 4))
    if pivot is not None:
        ob.location = Vector(pivot) * K.MM
    for k, v in extras.items():
        ob[k] = v
    OBJ.append(ob)
    return ob


class Clip:
    """只留 y >= yc 的盒子和圆柱：剖切件和完整件用同一段代码建"""
    def __init__(self, bm, yc=NONE):
        self.bm, self.yc = bm, yc

    def box(self, lo, hi, mi):
        if hi[1] <= self.yc + 1e-6:
            return
        K.boxf(self.bm, (lo[0], max(lo[1], self.yc), lo[2]), hi, mi)

    def cyl(self, x, y, r, z0, z1, mi, seg=12):
        if y - r < self.yc:
            return
        K.cyl(self.bm, r, z0, z1, mi, seg=seg, cx=x, cy=y)


def half_col(bm, x, y, r, z0, z1, mi, seg=6):
    """切面上露出来的半根圆柱：平面贴在 y，鼓出来的一半朝 -Y"""
    lo, hi = [], []
    for k in range(seg + 1):
        a = pi + pi * k / seg
        lo.append(bm.verts.new((x + r * cos(a), y + r * sin(a) * .55, z0)))
        hi.append(bm.verts.new((x + r * cos(a), y + r * sin(a) * .55, z1)))
    for k in range(seg):
        bm.faces.new((lo[k], lo[k + 1], hi[k + 1], hi[k])).material_index = mi
    bm.faces.new(hi).material_index = mi
    bm.faces.new(lo[::-1]).material_index = mi


def materials():
    P = K.principled
    M = K.make_materials()
    M.update(
        pcb_blk=P('C_PCB_Black', '#15191b', 0, .42), tr_blk=P('C_Trace', '#3d5a50', .1, .42),
        shroud=P('C_Shroud', '#2a2d31', .45, .42), trim=P('C_Trim', '#8b9096', .5, .3),
        fanb=P('C_Fan', '#1c1e21', 0, .38), gdie=P('C_GpuDie', '#56607f', .4, .14),
        mold=P('C_Mold', '#17181b', 0, .5), cutmold=P('C_MoldCut', '#33363c', 0, .7),
        dram=P('C_Dram', '#7f97c4', .15, .35), dram2=P('C_DramAlt', '#a3b7dc', .15, .35),
        bank=P('C_Bank', '#5f78a8', .15, .4), logic=P('C_BaseDie', '#8a6fb8', .15, .35),
        tsv=P('C_TSV', '#e08a3c', .35, .3), bump=P('C_Bump', '#d9dde2', .4, .3),
        ipos=P('C_InterposerCut', '#58b0b8', .1, .4), subcut=P('C_SubstrateCut', '#4f8a5f', 0, .6),
        hs_die=P('C_HbmTop', '#343a46', .3, .22))
    return M


# ================================================================ A：RTX 5090
MEMZ = (0.0, 1.45)
HALF_X, HALF_Y = 31.5, 28.0          # GB202 封装 63 × 56


def mem_sites():
    """16 颗 GDDR7（封装 14 × 12）：左 5、右 5、上 4、下 2。返回 (x, y, 是否横放)"""
    out = []
    for s in (-1, 1):
        for k in range(5):
            out.append((XA + s * (HALF_X + 9.5), (k - 2) * 15.4, False))
    for k in range(4):
        out.append((XA + (k - 1.5) * 15.4, HALF_Y + 10, True))
    for s in (-1, 1):
        out.append((XA + s * 15.4, -HALF_Y - 10, True))
    return out


def card_board(M):
    rnd = random.Random(5090)
    bm = bmesh.new()
    x0, x1, y0, y1 = XA - 76, XA + 76, -56.0, 58.0
    K.extrude(bm, [K.chamfer([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 3, True)], -1.6, 0, 0)
    K.boxf(bm, (XA - 62, y0 - 19, -1.6), (XA + 27, y0 + .1, 0), 0)              # PCIe 金手指
    for k in range(82):
        x = XA - 60 + k * 1.05
        if 11 <= k <= 12:
            continue
        K.boxf(bm, (x, y0 - 18.6, -.02), (x + .72, y0 - 9.6, .05), 1)
    for px in (x0 + 5, x1 - 5):                                                  # 四根铜柱
        for py in (y0 + 5, y1 - 5):
            K.cyl(bm, 2.4, -7.2, -1.6, 1, seg=16, cx=px, cy=py)
    # 显存到 GPU 的走线：每颗画 10 根做样子
    for x, y, flat in mem_sites():
        for k in range(10):
            o = (k - 4.5) * 1.05
            if flat:
                s = 1 if y > 0 else -1
                p = [(x + o, y - s * 5), (x + o * .8, s * (HALF_Y + 1.6)), (x + o * .8, s * (HALF_Y - 1))]
            else:
                s = 1 if x > XA else -1
                yy = max(-HALF_Y + 2, min(HALF_Y - 2, y * .8 + o * .75))
                p = [(x - s * 5, y + o), (XA + s * (HALF_X + 1.4), yy), (XA + s * (HALF_X - 1), yy)]
            K.polyline(bm, p, .32, .01, 2)
    # 小阻容
    for _ in range(420):
        x, y = rnd.uniform(x0 + 3, x1 - 3), rnd.uniform(y0 + 3, y1 - 3)
        if abs(x - XA) < 51 and abs(y) < 45:
            continue
        w, h = rnd.choice(((1.0, .5), (.5, 1.0), (1.6, .8)))
        K.boxf(bm, (x - w / 2, y - h / 2, 0), (x + w / 2, y + h / 2, .45), rnd.choice((3, 4, 4)))
    K.text(bm, 'GDDR7  512-bit', 3.2, XA - 60, 51, .02, 5)
    K.boxf(bm, (XA + 40, 46, 0), (XA + 62, 57, 9), 6)                             # 12V-2x6 供电口
    for i in range(6):
        for j in range(2):
            K.boxf(bm, (XA + 42 + i * 3.1, 48 + j * 4, 9), (XA + 44.2 + i * 3.1, 50.6 + j * 4, 9.05), 1)
    add('A_Board', bm, [M['pcb_blk'], M['gold'], M['tr_blk'], M['cap'], M['inductor'], M['silk'], M['plastic']],
        side='A', grp='board', cn='RTX 5090 电路板', tip='显存一颗颗焊在这块板上，信号要在板子里走 2～4 厘米才到 GPU。位宽 512 位，已经把 GPU 四周占满了。')

    bm = bmesh.new()                                                             # 供电
    for s in (-1, 1):
        for col in range(2):
            for k in range(8):
                x, y = XA + s * (59 + col * 10.5), -46 + k * 12.2
                if s > 0 and y > 36 or y + 5 > 57:
                    continue
                K.boxf(bm, (x - 4, y - 4, 0), (x + 4, y + 4, 4.6), 0)
    add('A_VRM', bm, [M['inductor']], bevel=.5, side='A', grp='vrm', cn='供电电感', tip='把 12 V 降到 1 V 左右送给 GPU。整卡功耗 575 W。')

    bm = bmesh.new()
    K.boxf(bm, (XA - HALF_X, -HALF_Y, .35), (XA + HALF_X, HALF_Y, 1.8), 0)
    r = lambda w, h: K.rect(XA - w, -h, XA + w, h)
    K.extrude(bm, [r(HALF_X, HALF_Y), r(HALF_X - 4.5, HALF_Y - 4.5)[::-1]], 1.8, 2.5, 1)
    for k in range(14):
        for s in (-1, 1):
            K.boxf(bm, (XA - 21 + k * 3.1, s * 20.5 - .5, 1.8), (XA - 19.4 + k * 3.1, s * 20.5 + .5, 2.3), 2)
    add('A_Package', bm, [M['substrate'], M['stiffener'], M['cap']], side='A', grp='board', cn='GPU 封装基板',
        tip='5090 的封装里只有 GPU 一块芯片，显存全在外面的电路板上，所以普通封装就够了。')
    bm = bmesh.new()
    K.boxf(bm, (XA - 12, -15.5, 1.8), (XA + 12, 15.5, 2.65), 0)
    K.text(bm, 'GB202', 4, XA, 0, 2.65, 1, h=.02)
    add('A_Die', bm, [M['gdie'], M['chip_mark']], side='A', grp='board', cn='GPU 芯片 GB202',
        tip='面积约 750 mm²，和 H200 的 814 mm² 差不多大。算力芯片一样大，差别在显存怎么接。')

    tip = '一颗 2 GB，32 根数据线，每根每秒跑 28 Gb。16 颗合起来 32 GB、512 位、1792 GB/s。'
    for n, (x, y, flat) in enumerate(mem_sites(), 1):
        w, h = (6.0, 7.0) if flat else (7.0, 6.0)
        w, h = h, w
        bm = bmesh.new()
        K.boxf(bm, (x - w, y - h, .3), (x + w, y + h, MEMZ[1]), 0)
        K.boxf(bm, (x - w, y - h, .22), (x + w, y + h, .52), 1)
        K.text(bm, 'GDDR7', 2.1, x, y + .8, MEMZ[1], 2, h=.02)
        K.text(bm, '2GB 28G', 1.4, x, y - 2.6, MEMZ[1], 2, h=.02)
        last = dict(sect=1) if n == 15 else {}
        add(f'A_MEM_{n}', bm, [M['mold'], M['substrate'], M['chip_mark']], side='A', grp='mem', cn='GDDR7 显存颗粒', tip=tip, **last)
        if n == 15:
            gddr_cut(M, x, y, w, h)


def gddr_cut(M, x, y, w, h):
    """剖开的一颗 GDDR7：只有一层 DRAM"""
    kw = dict(side='A', grp='mem', cut=1)
    bm = bmesh.new()
    c = Clip(bm, y)
    c.box((x - w, y - h, .22), (x + w, y + h, .52), 0)
    for k in range(3):
        c.box((x - w + .2, y - .015, .27 + k * .09), (x + w - .2, y + h - .1, .29 + k * .09), 1)
        K.boxf(bm, (x - w + .2, y - .015, .27 + k * .09), (x + w - .2, y, .29 + k * .09), 1)
    for k in range(17):
        half_col(bm, x - w + .6 + k * (2 * w - 1.2) / 16, y, .22, 0, .22, 2)
    add('A_S_Sub', bm, [M['subcut'], M['copper'], M['bump']], lay=0, cn='颗粒的小基板', tip='把芯片的接点转接到底下的锡球，锡球焊在显卡电路板上。', **kw)
    bm = bmesh.new()
    c = Clip(bm, y)
    dz = (.62, .86)
    c.box((x - 4.6, y - 4.9, dz[0]), (x + 4.6, y + 4.9, dz[1]), 0)
    for k in range(24):
        half_col(bm, x - 4.2 + k * 8.4 / 23, y, .07, .52, dz[0], 1)
    for i in range(6):
        for j in range(3):
            xx = x - 4.3 + i * 1.47
            c.box((xx, y + .25 + j * 1.55, dz[1]), (xx + 1.25, y + 1.55 + j * 1.55, dz[1] + .02), 2)
    add('A_S_Die', bm, [M['dram'], M['bump'], M['bank']], lay=1, cn='GDDR7 里唯一的一层 DRAM', tip='一颗 GDDR7 里只有一层 DRAM 芯片，32 根数据线从底下出去。结构简单，所以便宜、好散热、坏了只损失一颗。', **kw)
    bm = bmesh.new()
    c = Clip(bm, y)
    c.box((x - w, y - h, dz[1] + .03), (x + w, y + h, MEMZ[1]), 0)
    for s in (-1, 1):
        a, b = sorted((x + s * 4.65, x + s * w))
        c.box((a, y - h, .52), (b, y + h, dz[1] + .03), 0)
    c.box((x - w, y + 4.95, .52), (x + w, y + h, dz[1] + .03), 0)
    add('A_S_Mold', bm, [M['cutmold']], lay=2, cn='黑色塑封', tip='保护芯片用的树脂壳。', **kw)


def blade_mesh(bm, mi, n=7, r0=17.0, r1=54.5):
    R, S = 9, 6
    for b in range(n):
        base = 2 * pi * b / n
        grid = [[], []]
        for side in (0, 1):
            for i in range(R + 1):
                u = i / R
                r = r0 + (r1 - r0) * u
                row = []
                for j in range(S + 1):
                    v = j / S
                    a = base + .55 * u ** 1.4 + v * (.86 - .22 * u)
                    z = 25.5 - (10.5 - 3 * u) * v - 1.6 * sin(pi * v) - side * 1.1
                    row.append(bm.verts.new((r * cos(a), r * sin(a), z)))
                grid[side].append(row)
        t, d = grid
        fs = []
        for i in range(R):
            for j in range(S):
                fs.append(bm.faces.new((t[i][j], t[i + 1][j], t[i + 1][j + 1], t[i][j + 1])))
                fs.append(bm.faces.new((d[i][j], d[i][j + 1], d[i + 1][j + 1], d[i + 1][j])))
            fs.append(bm.faces.new((t[i][0], d[i][0], d[i + 1][0], t[i + 1][0])))
            fs.append(bm.faces.new((t[i][S], t[i + 1][S], d[i + 1][S], d[i][S])))
        for j in range(S):
            fs.append(bm.faces.new((t[0][j], t[0][j + 1], d[0][j + 1], d[0][j])))
            fs.append(bm.faces.new((t[R][j], d[R][j], d[R][j + 1], t[R][j + 1])))
        for f in fs:
            f.material_index = mi


def card_cooler(M):
    cx, W, D = COOL_X, 152.0, 68.5
    kw = dict(side='A', grp='cooler', cn='RTX 5090 散热器', tip='双槽厚、两个大风扇。它同时压着 GPU 和周围 16 颗显存，显存自己也发热。')
    bm = bmesh.new()
    fx = (cx - 90, cx + 90)
    out = K.rrect(W, D, 9, 8, cx, 0)
    K.extrude(bm, [out] + [K.circle(x, 0, 58.5, 64)[::-1] for x in fx], 27, 31, 0)
    inn = K.rrect(W - 3, D - 3, 7, 8, cx, 0)
    K.extrude(bm, [out, inn[::-1]], .4, 27, 0)
    g0, g1 = XA - 63.5, XA + 28.5                                               # 下半截侧壁给金手指留缺口
    def from_front(loop):                                                       # 从前边右端开始，逆时针走到前边左端
        i = max(range(len(loop)), key=lambda k: (-round(loop[k][1], 3), loop[k][0]))
        return loop[i:] + loop[:i]
    K.extrude(bm, [[(g1, -D)] + from_front(out) + [(g0, -D), (g0, -D + 3)] + from_front(inn)[::-1] + [(g1, -D + 3)]], -7, .4, 0)
    for x in fx:                                                                # 风扇口的亮圈
        K.extrude(bm, [K.circle(x, 0, 60.5, 64), K.circle(x, 0, 58.5, 64)[::-1]], 31, 31.8, 1)
    K.extrude(bm, [[(cx - 24, 66), (cx + 24, 66), (cx + 9, 6), (cx + 9, -6), (cx + 24, -66), (cx - 24, -66), (cx - 9, -6), (cx - 9, 6)]], 31, 31.9, 1)
    K.text(bm, 'RTX 5090', 7, cx, 52, 31.9, 2)
    K.text(bm, '32GB GDDR7', 4.4, cx, -56, 31.9, 2)
    add('A_Shroud', bm, [M['shroud'], M['trim'], M['ink']], bevel=.5, **kw)
    bm = bmesh.new()
    for x in fx:                                                                # 风扇底下的鳍片
        K.fins(bm, x - 58, x + 56, -64, 64, 9.6, 13, 2.6, .45, 0)
    K.fins(bm, cx - 31, cx + 31, -64, 64, 10, 26, 2.6, .45, 0)
    K.boxf(bm, (XA - 50, -44, 2.8), (XA + 50, 45, 9.6), 1)
    for k in range(6):
        K.rod(bm, 1.7, cx - 146, cx + 146, 2, 'X', (0, -45 + 18 * k, 11.4), seg=12)
    add('A_Fins', bm, [M['alu'], M['nickel'], M['copper']], **kw)
    bm = bmesh.new()                                                            # 挡板 + 视频口
    x = cx - W - 1.2
    K.boxf(bm, (x - 1, -60, -7), (x, 62, 31), 0)
    for y in (-40, -18, 4):
        K.boxf(bm, (x - 1.2, y, 3), (x - .9, y + 16, 8.5), 1)
    K.boxf(bm, (x - 1.2, 27, 3), (x - .9, 42, 8.5), 1)
    for k in range(20):
        K.boxf(bm, (x - 1.2, -56 + k * 5.8, 14), (x - .9, -53 + k * 5.8, 27), 1)
    add('A_Bracket', bm, [M['nickel'], M['hole']], **kw)
    for i, x in enumerate(fx, 1):
        bm = bmesh.new()
        blade_mesh(bm, 0)
        K.rev(bm, [(0, 14), (17.5, 14), (17.5, 25), (15, 27.6), (0, 28)], 0, 'Z', (0, 0, 0), seg=40)
        K.extrude(bm, [K.circle(0, 0, 57, 64), K.circle(0, 0, 54, 64)[::-1]], 15, 25, 0)
        K.disk(bm, 9, (0, 0, 28), 'Z', 1)
        ob = add(f'A_Fan_{i}', bm, [M['fanb'], M['trim']], **{**kw, 'grp': 'fan'})
        ob.location = Vector((x, 0, 0)) * K.MM


# ================================================================ B：H200 模组
YC = -11.0                           # 剖切面：正好切过前排两栋 HBM 的中心
SX, SY = 19.5, 11.0                  # 6 栋 HBM 的位置
Z_SUB, Z_IP, Z_TOP = (.45, 2.0), (2.1, 2.42), 4.2
Z_D0 = 2.5
BASE_T, GAP, DR_T = .2, .045, .1425  # 底层逻辑芯片 / 微凸点间隙 / 每层 DRAM，合计正好到 Z_TOP


def layer_z(k):
    """第 k 层 DRAM（1～8）的底面"""
    return Z_D0 + BASE_T + GAP + (k - 1) * (DR_T + GAP)


TIP_STACK = '一栋 24 GB：1 层逻辑底片 + 8 层 DRAM，1024 根数据线，每根每秒约 6.25 Gb。6 栋一共 6144 位、4.8 TB/s（总共开放 141 GB）。'
TIP_IP = '一整片硅。GPU 和 6 栋 HBM 都坐在它上面，几千根线在里面走，每根只有几微米宽。普通电路板做不出这么密的线，HBM 必须靠它。'
TIP_TSV = '从上到下打穿每层芯片的铜柱（硅通孔）。8 层 DRAM 靠它连成一栋，数据像坐电梯一样到底层。实物有几千根、每根只有几微米粗，这里放大并只画了几十根。'


def module(M, yc):
    cut = yc > NONE
    sfx, flag = ('__cut', dict(cut=1)) if cut else ('', dict(sect=1))
    yc = YC if cut else NONE
    x = XB
    bm = bmesh.new()                                                            # 载板
    c = Clip(bm, yc)
    c.box((x - 39, -70.5, -2.4), (x + 39, 70.5, 0), 0)
    for dy in (-40, 40):
        c.box((x - 29, dy - 5, -4.9), (x + 29, dy + 5, -2.4), 2)
    for dx in (-36, 36):
        for dy in (-66, 66):
            if dy > yc:
                K.cyl(bm, 2.4, -7.2, -2.4, 1, seg=16, cx=x + dx, cy=dy)
                K.rev(bm, [(1.6, 0), (3.2, 0), (3.2, .1), (1.6, .1)], 1, 'Z', (x + dx, dy, 0), seg=16, closed=True)
    rnd = random.Random(200)
    for _ in range(150):
        px, py = rnd.uniform(x - 37, x + 37), rnd.uniform(-68, 68)
        if abs(px - x) < 31.5 and abs(py) < 31.5 or py < yc + 1:
            continue
        c.box((px - .5, py - .3, 0), (px + .5, py + .3, .45), 4)
    if 66 > yc:
        K.text(bm, 'H200 SXM5', 4.5, x - 18, 66, 0, 3)
    if cut:
        for k in range(9):
            K.boxf(bm, (x - 38.8, YC - .02, -2.2 + k * .25), (x + 38.8, YC, -2.12 + k * .25), 5)
    add('B_Board' + sfx, bm, [M['pcb_dark'], M['gold'], M['slot_black'], M['silk'], M['inductor'], M['copper']], side='B', grp='board',
        cn='SXM5 载板', tip='显存不在这块板上。板子只管供电和对外的 NVLink、PCIe。', **flag)

    bm = bmesh.new()                                                            # 供电
    for s in (-1, 1):
        for row in range(2):
            y = s * (40 + 12 * row)
            if y < yc:
                continue
            for k in range(8):
                xx = x - 31.5 + 9 * k
                K.boxf(bm, (xx - 3.6, y - 3.6, 0), (xx + 3.6, y + 3.6, 3.9), 0)
    add('B_VRM' + sfx, bm, [M['inductor']], bevel=.4, side='B', grp='vrm', cn='供电电感', tip='把电压降到 1 V 左右送给 GPU 和 HBM。整块模组 700 W。', **flag)

    bm = bmesh.new()                                                            # 封装基板 + 加强框 + 锡球
    c = Clip(bm, yc)
    c.box((x - 30, -30, Z_SUB[0]), (x + 30, 30, Z_SUB[1]), 0 if not cut else 4)
    if cut:
        c.box((x - 30, -30, Z_SUB[1] - .01), (x + 30, 30, Z_SUB[1] + .005), 0)
    for lo, hi in (((x - 30, -30), (x - 27, 30)), ((x + 27, -30), (x + 30, 30)), ((x - 27, 27), (x + 27, 30)), ((x - 27, -30), (x + 27, -27))):
        c.box((*lo, Z_SUB[1]), (*hi, 3.7), 1)
    for k in range(12):
        for y in (-23.5, 22):
            c.box((x - 24 + 4 * k, y, Z_SUB[1]), (x - 22.4 + 4 * k, y + 1.4, 2.6), 2)
    if cut:
        for k in range(49):
            half_col(bm, x - 28.8 + k * 1.2, YC, .42, 0, Z_SUB[0], 3)
        for k in range(6):
            K.boxf(bm, (x - 29.8, YC - .02, .6 + k * .24), (x + 29.8, YC, .66 + k * .24), 5)
        for k in range(28):
            half_col(bm, x - 25.6 + k * 1.9, YC, .1, .6, 1.86, 5)
    else:
        c.box((x - 29.5, -29.5, 0), (x + 29.5, 29.5, Z_SUB[0]), 2)
    add('B_Substrate' + sfx, bm, [M['substrate'], M['stiffener'], M['cap'], M['bump'], M['subcut'], M['copper']], side='B', grp='board',
        cn='封装基板', tip='GPU、HBM、中介层封好以后整块焊到载板上，出厂后没法单独换显存。', **flag)

    bm = bmesh.new()                                                            # 硅中介层
    c = Clip(bm, yc)
    c.box((x - 26, -17.5, Z_IP[0]), (x + 26, 17.5, Z_IP[1]), 0)
    if cut:
        for k in range(100):
            half_col(bm, x - 25.7 + k * .52, YC, .13, Z_SUB[1], Z_IP[0], 1, 5)
            half_col(bm, x - 25.7 + k * .52, YC, .035, Z_IP[0], Z_IP[1] - .11, 2, 4)
        for s in (-1, 1):                                                       # HBM ↔ GPU 的细线
            for k in range(4):
                a, b = sorted((x + s * (6 + k * 1.2), x + s * (21.5 - k * .8)))
                K.boxf(bm, (a, YC - .02, Z_IP[1] - .09 + k * .022), (b, YC, Z_IP[1] - .079 + k * .022), 2)
        for k in range(130):
            px = x - 25 + k * .388
            if 13 < abs(px - x) < 14:
                continue
            half_col(bm, px, YC, .06, Z_IP[1], Z_D0, 1, 4)
    add('B_Interposer' + sfx, bm, [M['ipos'] if cut else M['interposer'], M['bump'], M['tsv']], side='B', grp='board', cn='硅中介层', tip=TIP_IP, **flag)

    bm = bmesh.new()                                                            # GPU 芯片
    c = Clip(bm, yc)
    c.box((x - 13, -15.7, Z_D0), (x + 13, 15.7, Z_TOP), 0)
    K.text(bm, 'GH100', 4, x, 2, Z_TOP, 1, h=.02)
    add('B_Die' + sfx, bm, [M['gdie'], M['chip_mark']], side='B', grp='board', cn='GPU 芯片 GH100', tip='814 mm²，800 亿个晶体管。左右两边紧贴着 HBM，中间只隔 1 毫米左右。', **flag)

    n = 0
    for sx in (-1, 1):
        for sy in (-1, 0, 1):
            n += 1
            front = sy == -1
            if cut != front and cut:
                continue
            fl = flag if front else {}
            if cut:
                stack_cut(M, x + sx * SX, sx > 0)
            else:
                stack_full(M, n, x + sx * SX, sy * SY, fl)


def stack_full(M, n, cx, cy, fl):
    bm = bmesh.new()
    K.boxf(bm, (cx - 5.5, cy - 5, Z_D0), (cx + 5.5, cy + 5, Z_TOP), 0)
    for k in range(1, 9):
        z = layer_z(k) - GAP / 2
        K.boxf(bm, (cx - 5.53, cy - 5.03, z - .015), (cx + 5.53, cy + 5.03, z + .015), 1)
    K.text(bm, 'HBM3E', 1.9, cx, cy + .4, Z_TOP, 1, h=.02)
    K.text(bm, '24GB', 1.6, cx, cy - 2.4, Z_TOP, 1, h=.02)
    add(f'B_HBM_{n}', bm, [M['hs_die'], M['chip_mark']], side='B', grp='mem', cn='HBM3E 叠层', tip=TIP_STACK, **fl)


TSV_N, TSV_P = 20, .3


def stack_cut(M, cx, split):
    """切开的一栋。split=True 时每层单独成件，网页里能一层层拉开"""
    kw = dict(side='B', grp='mem', cut=1)
    mats = [M['dram'], M['dram2'], M['bank'], M['tsv'], M['bump'], M['logic']]
    tx = [cx + (i - (TSV_N - 1) / 2) * TSV_P for i in range(TSV_N)]
    shared = None if split else bmesh.new()

    def slab(bm, z, t, mi, k):
        c = Clip(bm, YC)
        c.box((cx - 5.5, YC - 5, z), (cx + 5.5, YC + 5, z + t), mi)
        for px in tx:
            half_col(bm, px, YC, .06, z, z + t, 3, 5)
            if k:
                half_col(bm, px, YC, .085, z - GAP, z, 4, 5)
        for px in (cx - 4.9, cx - 4.2, cx + 4.2, cx + 4.9):                       # 两边的供电通孔
            half_col(bm, px, YC, .06, z, z + t, 3, 5)
        if k < 8 or split:                                                       # 芯片上表面：存储阵列 + 中间一排通孔
            for sx in (-1, 1):
                for i in range(2):
                    for j in range(4):
                        a = cx + sx * (3.35 + i * 1.05)
                        c.box((a - .46, YC + .2 + j * 1.2, z + t), (a + .46, YC + 1.25 + j * 1.2, z + t + .008), 2)
            for i in range(6):
                c.box((cx - 2.75 + i * .95, YC + 1.6, z + t), (cx - 1.95 + i * .95, YC + 4.9, z + t + .008), 2)
            for px in tx:
                for j in range(4):
                    c.box((px - .06, YC + .15 + j * .32, z + t), (px + .06, YC + .27 + j * .32, z + t + .02), 3)

    bm = shared or bmesh.new()
    slab(bm, Z_D0, BASE_T, 5, 0)
    if split:
        add('B_S_Base', bm, mats, lay=0, cn='底层逻辑芯片（Base Die）', tip='不存数据，负责收发：把 8 层 DRAM 的数据汇总，从 1024 根线送进中介层。', **kw)
    for k in range(1, 9):
        bm = shared or bmesh.new()
        slab(bm, layer_z(k), DR_T, k % 2, k)
        if split:
            add(f'B_S_D{k}', bm, mats, lay=k, cn=f'DRAM 第 {k} 层', tip='每层 3 GB，磨到只有几十微米厚。橙色的小柱子是 TSV：' + TIP_TSV, **kw)
    if shared:
        add('B_S_Left', shared, mats, cn='HBM3E 叠层（剖开）', tip=TIP_STACK, **kw)


def module_sink(M):
    x, z0, z1 = XB, 4.25, 144.0
    bm = bmesh.new()
    K.boxf(bm, (x - 47, -79, z0), (x + 47, 79, z0 + 7), 0)
    K.boxf(bm, (x - 47, -79, z0 + 7), (x + 47, 79, z0 + 9), 4)
    K.fins(bm, x - 46.5, x + 46.5, -77, 77, z0 + 9, z1 - 3, 2.9, .5, 1)
    for y in (-79, 71):
        K.boxf(bm, (x - 47, y, z1 - 3), (x + 47, y + 8, z1), 4)
    K.boxf(bm, (x - 47.2, -12, z1 - 1.5), (x + 47.2, 12, z1 + .3), 3)
    for hx in (-30, -10, 10, 30):
        for s in (-1, 1):
            pts = [Vector((x + hx, s * 60, z0 + 4)), Vector((x + hx, s * 70, z0 + 30)), Vector((x + hx, s * 72, z1 - 20))]
            K.sweep(bm, K.catmull(pts, 5), 3, 0, sides=10)
    K.text(bm, 'H200', 10, x, 0, z1 + .3, 5)
    add('B_Sink', bm, [M['copper'], M['alu'], M['nickel'], M['nv'], M['alu_dark'], M['print_w']], side='B', grp='cooler',
        cn='H200 散热器', tip='和服务器里的是同一个：铜底 + 热管 + 高鳍片，风由机箱前面的风扇墙吹。')


def build(path):
    K.reset()
    OBJ.clear()
    M = materials()
    card_board(M)
    card_cooler(M)
    module(M, NONE)
    module(M, YC)
    module_sink(M)
    spec = dict(xa=XA, xb=XB, mem=[[x, y] for x, y, _ in mem_sites()], cutmem=14, hbm=[SX, SY], yc=YC, ztop=Z_TOP, zd0=Z_D0, lay=DR_T + GAP)
    OBJ[0]['spec'] = json.dumps(spec)
    for ob in bpy.context.scene.objects:
        ob.select_set(ob in OBJ)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_extras=True,
                              export_yup=True, export_texcoords=False, export_animations=False, export_cameras=False, export_lights=False)
    tris = 0
    for ob in OBJ:
        ob.data.calc_loop_triangles()
        tris += len(ob.data.loop_triangles)
    print(f'[OK] memory.glb: {len(OBJ)} objects, {tris} triangles, {os.path.getsize(path) / 1e6:.1f} MB')


if __name__ == '__main__':
    build(os.path.join(K.OUT, 'memory.glb'))
