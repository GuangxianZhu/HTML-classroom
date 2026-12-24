# -*- coding: utf-8 -*-
"""
汽车模拟器 · 车头车尾和车身外面的饰件（由 build_car.py 调用，B 是 build_car 这个模块本身）

参考老式普通桑塔纳的公开照片做的样子：前盖压着大灯、内凹的横条格栅、包住下巴的黑色大保险杠、绕过车角的转向灯和尾灯、
轮眉、带亮条的防擦条、车窗亮边、一圈圆孔的钢圈。不放任何车标；轴距、车长和真车不一样。

    caps(B, M)    车头 / 车尾立面的平板（车头那块开了一个装灯和格栅的大口）
    trim(B, M)    其余全部饰件
    steel_wheel   钢圈的盘面（圆孔是真的打穿的）
"""
from math import cos, hypot, pi, sin

import bmesh
import carkit as CK
from mathutils import Vector

# 车头的大口：|x| ≤ X_OPEN，下沿 Z_LO，上沿顺着前盖前缘；往里凹 DEEP
X_OPEN, Z_LO, DEEP = 704.0, 672.0, 62.0
X_GRILLE = 392.0                       # 格栅半宽；再往外到 X_OPEN 是大灯
TAIL_Z = (752.0, 938.0)                # 尾灯下沿、上沿
BUMPER_F, BUMPER_R = 500.0, 545.0      # 前后保险杠主体的中心高
BUMPER_H, BUMPER_D, BUMPER_OUT = 184.0, 84.0, 20.0


def _top_z(B, y, x):
    return B.skin_top_z(y, x)


_TOPS, _PATHS = {}, {}                 # 两样反复用、算起来又慢的东西，记下来


def _open_top(B, x):
    """大口上沿：车头立面的上棱往下 13 mm"""
    x = round(min(abs(x), X_OPEN), 1)
    if x not in _TOPS:
        _TOPS[x] = _top_z(B, B.Y_NOSE - 1, x) - 13.0
    return _TOPS[x]


def _quad(bm, pts, mi=0, want=None, smooth=False):
    """want 是希望法线朝的方向"""
    f = bm.faces.new([v if isinstance(v, bmesh.types.BMVert) else bm.verts.new(v) for v in pts])
    f.material_index = mi
    f.smooth = smooth
    f.normal_update()
    if want is not None and f.normal.dot(Vector(want)) < 0:
        f.normal_flip()
    return f


def caps(B, M):
    """外皮在 Y_NOSE / Y_TAIL 处是一圈圆角矩形，用一块平板盖上。车头那块中间挖掉大口"""
    n = B.NSEG * 16
    for nm, y, sgn in (('Panel_NoseCap', B.Y_NOSE, 1), ('Panel_TailCap', B.Y_TAIL, -1)):
        cm = bmesh.new()
        z5 = B.SKIN.xz(y, 5.0)[1]
        ring = [B.SKIN.p(y, k / 16, 1) for k in range(n + 1)]
        for side in (1, -1):
            for a, b in zip(ring, ring[1:]):
                def inner(q):
                    if sgn < 0:                              # 车尾：不开口，全部连到中线
                        return Vector((0, y, q.z))
                    zt = _open_top(B, q.x)
                    if q.z <= Z_LO:                          # 下半块：连到中线
                        return Vector((0, y, q.z))
                    if q.x > X_OPEN:                         # 大口外侧那一条
                        return Vector((X_OPEN, y, min(max(q.z, Z_LO), _open_top(B, X_OPEN))))
                    return Vector((q.x, y, zt))
                pa, pb = inner(a), inner(b)
                q = [a, b, pb, pa]
                keep = [q[0]]
                for v in q[1:]:
                    if (v - keep[-1]).length > .05 and (v - keep[0]).length > .05:
                        keep.append(v)
                if len(keep) < 3:
                    continue
                mi = 1 if (a.z + b.z) / 2 < z5 else 0
                _quad(cm, [(side * v.x, v.y, v.z) for v in keep], mi, (0, sgn, 0))
        bmesh.ops.remove_doubles(cm, verts=cm.verts, dist=.05)
        B.add(nm, cm, [M['paint'], M['trim']], 'shell', ang=20)


# ---------------------------------------------------------------- 绕过车角的灯罩
def _wrap_path(B, z, end):
    """高度 z 处，从车头 / 车尾中线出发、绕过车角往侧面走的俯视轮廓，带累计弧长"""
    if (z, end) in _PATHS:
        return _PATHS[(z, end)]
    P = [Vector((x, y, z)) for x, y in B.plan_path(z, end - (420 if end > 0 else -420), end, n_side=8, n_corner=26, n_face=6)[::-1]]
    acc = [0.0]
    for a, b in zip(P, P[1:]):
        acc.append(acc[-1] + (b - a).length)
    _PATHS[(z, end)] = (P, acc)
    return P, acc


def _at(P, acc, u):
    for i in range(len(P) - 1):
        if u <= acc[i + 1] or i == len(P) - 2:
            t = (u - acc[i]) / ((acc[i + 1] - acc[i]) or 1)
            return P[i].lerp(P[i + 1], t)


def wrap_block(B, bm, u0, u1, z0, z1, end, off, mi=0, flute=0.0, pitch=9.0, nz=7, back=4.0):
    """贴着车头 / 车尾外皮、能绕过车角的一块有厚度的件。u 是从中线量起的弧长。
    flute > 0 时灯面上有一条条竖纹（真灯罩里的配光花纹）；四边有侧壁，一直做到皮下 back 毫米"""
    nu = max(2, int(round((u1 - u0) / pitch / 2)) * 2)
    zs = [z0 + (z1 - z0) * j / (nz - 1) for j in range(nz)]
    paths = [_wrap_path(B, z, end) for z in zs]
    base = [[_at(p, a, u0 + (u1 - u0) * i / nu) for i in range(nu + 1)] for p, a in paths]
    sg = 1 if end > 0 else -1
    N = []
    for j in range(nz):
        row = []
        for i in range(nu + 1):
            i0, i1 = max(i - 2, 0), min(i + 2, nu)
            t = base[j][i1] - base[j][i0]
            v = base[min(j + 1, nz - 1)][i] - base[max(j - 1, 0)][i]
            q = t.cross(v).normalized()
            if q.dot(Vector((base[j][i].x * .3, sg * 400, 0))) < 0:
                q = -q
            row.append(q)
        N.append(row)
    for side in (1, -1):
        def P(j, i, d):
            q = base[j][i] + N[j][i] * d
            return Vector((side * q.x, q.y, q.z))
        top = [[bm.verts.new(P(j, i, off - (flute if i % 2 else 0))) for i in range(nu + 1)] for j in range(nz)]
        for j in range(nz - 1):
            for i in range(nu):
                n = N[j][i]
                _quad(bm, [top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i]], mi, (side * n.x, n.y, n.z), smooth=flute == 0)
        edge = ([(0, i) for i in range(nu + 1)] + [(j, nu) for j in range(1, nz)] + [(nz - 1, i) for i in range(nu - 1, -1, -1)]
                + [(j, 0) for j in range(nz - 2, 0, -1)])
        mid = P(nz // 2, nu // 2, 0)
        for a, b in zip(edge, edge[1:] + edge[:1]):
            c = (P(*a, 0) + P(*b, 0)) / 2
            _quad(bm, [P(*a, off - (flute if a[1] % 2 else 0)), P(*b, off - (flute if b[1] % 2 else 0)), P(*b, -back), P(*a, -back)], mi, c - mid)


def _rect_ring(x0, x1, z0, topf, y, k=1.0, n=8):
    """一圈矩形（上边顺着 topf(x)），按中心缩放 k"""
    xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    pts = [(x, z0) for x in xs] + [(x, topf(x)) for x in xs[::-1]]
    cx, cz = (x0 + x1) / 2, (z0 + topf((x0 + x1) / 2)) / 2
    return [Vector((cx + (x - cx) * k, y, cz + (z - cz) * k)) for x, z in pts]


def _band(bm, r0, r1, mi, want, smooth=False):
    n = len(r0)
    for i in range(n):
        k = (i + 1) % n
        c = (r0[i] + r0[k] + r1[i] + r1[k]) / 4
        _quad(bm, [r0[i], r0[k], r1[k], r1[i]], mi, want(c), smooth)


def front(B, M):
    Y = B.Y_NOSE
    top = lambda x: _open_top(B, x)                                             # noqa: E731
    # 大口的四壁和底：黑色，后面看不穿
    bm = bmesh.new()
    for s in (1, -1):
        a = [Vector((s * q.x, q.y, q.z)) for q in _rect_ring(0, X_OPEN, Z_LO, top, Y + .5, n=14)]
        b = [Vector((q.x, Y - DEEP, q.z)) for q in a]
        for i in range(len(a)):
            k = (i + 1) % len(a)
            if abs(a[i].x) < 1 and abs(a[k].x) < 1:
                continue
            c = (a[i] + a[k]) / 2
            _quad(bm, [a[i], a[k], b[k], b[i]], 0, Vector((s * 350, c.y, 780)) - c)
        _quad(bm, b, 0, (0, 1, 0))
    # 格栅：九根横条，前缘薄、往后斜；后面的黑底看得出深度
    for k in range(9):
        z = Z_LO + 16 + k * (top(X_GRILLE) - Z_LO - 26) / 8.6
        B.rbox(bm, (0, Y - 18, z), (2 * X_GRILLE - 8, 26, 7), 2, 1, 1)
    for x in (-196, 0, 196):                                                    # 三根竖筋
        B.rbox(bm, (x, Y - 27, (Z_LO + top(0)) / 2 - 4), (6, 22, top(0) - Z_LO - 14), 1, 1, 1)
    # 大灯和格栅之间的立边
    for s in (1, -1):
        B.rbox(bm, (s * (X_GRILLE + 4), Y - 16, (Z_LO + top(X_GRILLE)) / 2), (8, 34, top(X_GRILLE) - Z_LO - 1), 1, 0, 1)
    B.add('Grille', bm, [M['seam'], M['plastic']], 'shell', ang=40)
    # 格栅和大灯外面一圈细亮框
    ch = bmesh.new()
    for s in (1, -1):
        o = _rect_ring(0, X_OPEN + 1, Z_LO - 1, lambda x: top(x) + 1, Y + 3, n=14)
        i_ = _rect_ring(0, X_OPEN - 7, Z_LO + 7, lambda x: top(x) - 7, Y + 3, n=14)
        for i in range(len(o)):
            k = (i + 1) % len(o)
            if o[i].x < 1 and o[k].x < 1:
                continue
            q = [Vector((s * v.x, v.y, v.z)) for v in (o[i], o[k], i_[k], i_[i])]
            _quad(ch, q, 0, (0, 1, 0))
            c = (q[0] + q[1]) / 2
            _quad(ch, [q[0], q[1], q[1] - Vector((0, 4, 0)), q[0] - Vector((0, 4, 0))], 0, c - Vector((s * 350, Y, 780)))
            _quad(ch, [q[3], q[2], q[2] - Vector((0, 8, 0)), q[3] - Vector((0, 8, 0))], 0, Vector((s * 350, Y, 780)) - c)
    B.add('Bright_Front', ch, [M['chrome']], 'shell', ang=40)
    # 大灯：反光碗（四圈往里收）→ 灯泡和遮光罩 → 带竖纹的灯面玻璃
    lm, ls = bmesh.new(), bmesh.new()
    x0, x1, z0 = X_GRILLE + 12, X_OPEN - 9, Z_LO + 9
    tp = lambda x: top(x) - 9                                                   # noqa: E731
    cx, cz = (x0 + x1) / 2, (z0 + tp((x0 + x1) / 2)) / 2
    for s in (1, -1):
        rings = []
        for d, k, rd in ((6, 1.0, 0), (20, .97, .15), (33, .88, .5), (44, .70, .9), (52, .45, 1), (55, .22, 1)):
            row = []                                         # 口是方的，越往里越圆
            for q in _rect_ring(x0, x1, z0, tp, Y - d, k, n=16):
                v = Vector((q.x - cx, 0, q.z - cz))
                c = v.normalized() * 118 * k
                v = v.lerp(c, rd) if rd else v
                row.append(Vector((s * (cx + v.x), Y - d, cz + v.z)))
            rings.append(row)
        for a, b in zip(rings, rings[1:]):
            _band(lm, a, b, 0, lambda c: Vector((s * cx, Y + 60, cz)) - c, True)
        _quad(lm, rings[-1], 0, (0, 1, 0))
        B.cyl(lm, (s * cx, Y - 54, cz), (s * cx, Y - 20, cz), 15, 15, 1, seg=18)
        B.cyl(lm, (s * cx, Y - 20, cz), (s * cx, Y - 17, cz), 17, 17, 2, seg=18)
        n = 26
        f0 = []
        for i in range(n + 1):
            x = x0 - 2 + (x1 - x0 + 4) * i / n
            y = Y - 1.5 - (4.0 if i % 2 else 0)
            f0.append((Vector((s * x, y, z0 - 2)), Vector((s * x, y, tp(x) + 2))))
        for a, b in zip(f0, f0[1:]):
            _quad(ls, [a[0], b[0], b[1], a[1]], 0, (0, 1, 0))
    B.add('Lamp_Head', lm, [M['reflector'], M['lamp'], M['chrome']], 'shell', ang=50)
    B.add('Lamp_HeadLens', ls, [M['lens']], 'shell', ang=10)


def bumpers(B, M):
    bp, br = bmesh.new(), bmesh.new()
    for z, end, y_from in ((BUMPER_F, B.Y_NOSE, B.WB + B.ARCH_R + 40), (BUMPER_R, B.Y_TAIL, -B.WB - B.ARCH_R - 40)):
        B.bumper(bp, z, BUMPER_H, BUMPER_D, y_from, end, mi=0, out=BUMPER_OUT, r=16.0)
        # 下唇：比主体缩进去一点，一直包到下巴
        B.bumper(bp, z - BUMPER_H / 2 - 40, 92, 56, y_from, end, mi=0, out=8.0, r=12.0)
        # 亮条：嵌在主体上半截
        B.bumper(br, z + 46, 13, 6, y_from + (6 if end > 0 else -6), end, mi=0, out=BUMPER_OUT + BUMPER_D / 2 + 1.5, r=2.0)
    B.add('Bumpers', bp, [M['trim']], 'shell', ang=50)
    B.add('Bright_Bumper', br, [M['chrome']], 'shell', ang=50)


def side_trim(B, M):
    SK = B.SKIN
    sm, ch, ar = bmesh.new(), bmesh.new(), bmesh.new()

    def run(bm, line, w, h, out, r=3.0, mi=0, step=30):
        L = B.densify(line, step=step, closed=False)
        for sd in (1, -1):
            U = [SK.n(y, s, sd) for y, s in L]
            CK.sweep(bm, [SK.p(y, s, sd) + u * out for (y, s), u in zip(L, U)], U, w, h, r=r, mi=mi, cap=True)
    # 防擦条：黑色橡胶条中间嵌一根亮条，在两道门缝处断开
    for y0, y1 in ((996.0, 65.0), (55.0, -990.0)):
        run(sm, [(y0, 5.0), (y1, 5.0)], 50, 16, 5.0, 5.0)
        run(ch, [(y0 - 4, 5.0), (y1 + 4, 5.0)], 9, 4, 13.6, 1.2)
    # 门把手：黑色底座 + 翻板
    for yc in (190, -975):
        run(sm, [(yc + 70, 5.80), (yc - 70, 5.80)], 40, 5, 1.0, 2.0)
        run(sm, [(yc + 62, 5.84), (yc - 30, 5.84)], 20, 14, 7.0, 4.0, mi=1)
        run(sm, [(yc - 40, 5.80), (yc - 62, 5.80)], 24, 10, 4.0, 4.0, mi=1)
    B.add('Seams', sm, [M['trim'], M['plastic']], 'shell', ang=50)
    # 车窗亮边：腰线一条，车门上缘一圈，后三角窗一圈
    B.ribbon(ch, [(B.Y_DF - 6, B.BELT + .02), (-1086, B.BELT + .02)], 9, 0, off=3.0)
    B.ribbon(ch, B.GH['door_top'][1:], 8, 0, off=2.6)
    q = B.GH['sash_q']
    B.ribbon(ch, q + q[:1], 7, 0, off=2.6)
    B.add('Bright_Side', ch, [M['chrome']], 'shell', ang=50)
    # 轮眉：顺着轮拱的一圈鼓边，车身色
    R = B.ARCH_R + 9
    for yc in (B.WB, -B.WB):
        P = []
        for k in range(61):
            t = pi * (-.06 + 1.12 * k / 60)
            y, z = yc + R * cos(t), B.R_TYRE + R * sin(t)
            w = CK.half_width(SK, y, z)
            low = 262 if (y - yc) * yc < 0 else SK.xz(y, 5.0)[1] - 8      # 靠保险杠那一侧只到车身色的下沿，再往下是黑色护板
            if w is not None and z > low:
                P.append(Vector((w, y, z)))
        for sd in (1, -1):
            pts = [Vector((sd * (q.x + 1.0), q.y, q.z)) for q in P]
            CK.sweep(ar, pts, [Vector((sd, 0, 0))] * len(pts), 24, 20, r=8.0, mi=0, cap=True)
    B.add('Panel_ArchLips', ar, [M['paint']], 'shell', ang=60)


def tail(B, M):
    Y = B.Y_TAIL
    z0, z1 = TAIL_Z
    bk, rd, am, wh = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    wrap_block(B, bk, 318, 962, z0 - 7, z1 + 7, Y, 7.0)                          # 黑色灯座
    wrap_block(B, wh, 326, 432, z0, z1, Y, 13.0, flute=2.2)                     # 倒车灯：白
    wrap_block(B, rd, 438, 706, z0, z1, Y, 13.0, flute=2.2)                     # 尾灯、刹车灯：红
    wrap_block(B, am, 712, 954, z0, z1, Y, 13.0, flute=2.2)                     # 转向灯：琥珀色，绕过车角
    # 两只尾灯之间凹进去的一块黑板，装车牌
    B.rbox(bk, (0, Y - 1, (z0 + z1) / 2), (628, 6, z1 - z0 + 6), 2, 0, 1)
    # 车头两角的转向灯和大灯连成一条，也绕过车角
    top = _open_top(B, X_OPEN)
    wrap_block(B, bk, X_OPEN + 5, 930, Z_LO - 3, top + 1, B.Y_NOSE, 5.0)
    wrap_block(B, am, X_OPEN + 9, 925, Z_LO + 2, top - 4, B.Y_NOSE, 11.0, flute=2.2)
    B.add('Lamp_Housing', bk, [M['seam']], 'shell', ang=40)
    B.add('Lamp_Tail', rd, [M['tail']], 'shell', ang=10)
    B.add('Lamp_Turn', am, [M['amber']], 'shell', ang=10)
    B.add('Lamp_Reverse', wh, [M['lampwhite']], 'shell', ang=10)


def plates(B, M):
    pm = bmesh.new()
    y = B.Y_NOSE + BUMPER_OUT + BUMPER_D / 2
    B.rbox(pm, (0, y + 5.5, BUMPER_F - 22), (440, 3, 110), 2, 0, 1)
    B.rbox(pm, (0, y + 2.5, BUMPER_F - 22), (454, 5, 122), 2, 1, 1)
    # 下唇上的进气口
    B.rbox(pm, (0, B.Y_NOSE + 8 + 28, BUMPER_F - BUMPER_H / 2 - 44), (820, 3, 30), 2, 1, 1)
    zc = sum(TAIL_Z) / 2
    B.rbox(pm, (0, B.Y_TAIL - 8, zc), (440, 3, 132), 2, 0, 1)
    B.add('Plates', pm, [M['plate'], M['seam']], 'shell', ang=50)


def wipers(B, M):
    """两根雨刮，停在前挡下沿，都朝车右倒（左舵车）"""
    bm = bmesh.new()
    SK = B.SKIN

    def at(x, y, d):
        sd = 1 if x >= 0 else -1
        s = _s_of_x(SK, y, abs(x))
        return SK.p(y, s, sd) + SK.n(y, s, sd) * d, SK.n(y, s, sd)
    for xp, xa, xb in ((-430, -560, -60), (150, 20, 520)):
        L = [(xa + (xb - xa) * i / 14, B.Y_WS0 - 42 - 16 * i / 14) for i in range(15)]
        Q = [at(x, y, 7.0) for x, y in L]
        CK.sweep(bm, [q for q, _ in Q], [n for _, n in Q], 7, 12, r=2.0, mi=0)
        a, na = at(xp, B.Y_WS0 - 4, 10.0)
        b, nb = at((xa + xb) / 2, B.Y_WS0 - 50, 17.0)
        CK.sweep(bm, [a, a.lerp(b, .5) + na * 5, b], [na, na, nb], 12, 6, r=2.0, mi=0)
    B.add('Wipers', bm, [M['plastic']], 'shell', ang=50)


def _s_of_x(SK, y, x):
    lo, hi = 9.0, 12.0                                    # x 随 s 单调减
    for _ in range(30):
        m = (lo + hi) / 2
        if SK.xz(y, m)[0] > x:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def trim(B, M):
    front(B, M)
    tail(B, M)
    bumpers(B, M)
    side_trim(B, M)
    plates(B, M)
    wipers(B, M)


# ---------------------------------------------------------------- 钢圈
def steel_wheel(bm, W, mi, mi_dark):
    """冲压钢圈的盘面：外圈凹、中间鼓，12 个圆孔真的打穿。+X 朝车外。
    孔所在那一带是 96 × 4 的极坐标网格，每个孔占 4 × 4 格：里面的面不要，边上 16 个点挪到圆上"""
    seg, holes = 96, 12
    prof = [(0, .60), (30, .60), (36, .57), (62, .52), (84, .54), (104, .62), (119, .635), (128.5, .635), (138, .635), (147.5, .635),
            (157, .635), (168, .60), (178, .66), (186, .80), (192, .80)]
    r_in = 6                                              # 孔带从 prof[6] 到 prof[10]
    rh = 15.5
    per = seg // holes
    V = {}

    def pt(j, k):
        k %= seg
        r, a = prof[j]
        if r == 0:
            k = 0
        if (j, k) not in V:
            t, x = 2 * pi * k / seg, a * W
            u, v = r * cos(t), r * sin(t)
            h, kk = k // per, k % per
            if r_in <= j <= r_in + 4 and 2 <= kk <= 6 and (j in (r_in, r_in + 4) or kk in (2, 6)):
                t0 = 2 * pi * (h * per + 4) / seg         # 孔心
                cu, cv = 138 * cos(t0), 138 * sin(t0)
                du, dv = u - cu, v - cv
                l = hypot(du, dv)
                u, v = cu + du / l * rh, cv + dv / l * rh
            V[(j, k)] = bm.verts.new((x, u, v))
        return V[(j, k)]
    for j in range(len(prof) - 1):
        for k in range(seg):
            kk = k % per
            if r_in <= j < r_in + 4 and 2 <= kk < 6:
                continue
            q = []
            for v in (pt(j, k), pt(j, k + 1), pt(j + 1, k + 1), pt(j + 1, k)):
                if v not in q:
                    q.append(v)
            _quad(bm, q, mi, (1, 0, 0), True)
    # 孔壁：往里 7 mm，看得出钢板厚度
    for h in range(holes):
        loop = ([(r_in, 2 + i) for i in range(5)] + [(r_in + i, 6) for i in range(1, 5)] + [(r_in + 4, 5 - i) for i in range(4)]
                + [(r_in + 3 - i, 2) for i in range(3)])
        vs = [pt(j, h * per + k) for j, k in loop]
        c = sum((v.co for v in vs), Vector()) / 16
        lo = [bm.verts.new(v.co - Vector((8, 0, 0))) for v in vs]
        for i in range(16):
            k = (i + 1) % 16
            m = (vs[i].co + vs[k].co) / 2
            _quad(bm, [vs[i], vs[k], lo[k], lo[i]], mi, c - m, True)
    # 中心的黑色小盖
    ring = [[bm.verts.new((x * W, r * cos(2 * pi * k / 32), r * sin(2 * pi * k / 32))) for k in range(32)] for r, x in ((31, .60), (30, .72), (24, .76))]
    for a, b in zip(ring, ring[1:]):
        for k in range(32):
            c = (a[k].co + b[k].co) / 2
            _quad(bm, [a[k], a[(k + 1) % 32], b[(k + 1) % 32], b[k]], mi_dark, Vector((20, c.y, c.z)), True)
    _quad(bm, ring[-1], mi_dark, (1, 0, 0))
    # 四颗螺栓
    for k in range(4):
        t = pi / 4 + k * pi / 2
        c = (62 * cos(t), 62 * sin(t))
        vs = [[bm.verts.new((x * W, c[0] + 9 * cos(i * pi / 3), c[1] + 9 * sin(i * pi / 3))) for i in range(6)] for x in (.50, .62)]
        for i in range(6):
            m = (vs[0][i].co + vs[0][(i + 1) % 6].co) / 2
            _quad(bm, [vs[0][i], vs[0][(i + 1) % 6], vs[1][(i + 1) % 6], vs[1][i]], mi_dark, m - Vector((m.x, *c)))
        _quad(bm, vs[1], mi_dark, (1, 0, 0))
