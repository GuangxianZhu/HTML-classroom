# 机台模型（原创外形，示意）：刻蚀腔、电镀槽、磨床、探针台、键合机、模封压机、切割机。
# 单位 mm，晶圆直径 300。前面（-y）切开一块，能看到里面。会动的件各是一个空物体，原点在转轴 / 移动基准上：
#   etch_plasma / plate_head / grind_wheel / grind_chuck / probe_stage / bond_head / mold_upper / saw_blade / saw_stage
# 用法：blender -b --factory-startup -P build_machines.py -- --out out    或 python build_machines.py --out out
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

CUT = dict(a0=-22, a1=202)                  # 留下的角度，前面 136 度切开
DX, DY = 12.8, 11.0                         # 一颗 HBM 底座的大小
def grid_dies(R=146):
    out = []
    for i in range(-13, 14):
        for j in range(-15, 16):
            x, y = i * (DX + 0.6), j * (DY + 0.6)
            if math.hypot(abs(x) + DX/2, abs(y) + DY/2) < R: out.append((x, y))
    return out
DIES = grid_dies()

def wafer(name, g, z, thick=0.775, up=1, tiles=True):
    Part(name, 'wafer', g).lathe([(0, 0), (149.5, 0), (150, thick * .3), (150, thick * .7), (149.5, thick), (0, thick)], 0, 0, z, seg=128).done(smooth='auto')
    if tiles:
        t = Part(name + '_dies', 'wafer_die', g); s = Part(name + '_lines', 'copper', g)
        zz = z + thick + 0.05 if up > 0 else z - 0.05
        for x, y in DIES:
            t.box(DX, DY / 2 - 0.6, 0.10, x, y + DY/4 + 0.2, zz).box(DX, DY / 2 - 0.6, 0.10, x, y - DY/4 - 0.2, zz)
            s.box(DX * 0.9, 0.5, 0.10, x, y, zz)
        t.done(); s.done()

def frame_box(p, w, d, h, t, z):            # 型材框
    for sx in (-1, 1):
        for sy in (-1, 1): p.box(t, t, h, sx * (w - t)/2, sy * (d - t)/2, z + h/2)
    for zz in (z + t/2, z + h - t/2):
        for sy in (-1, 1): p.box(w - 2*t, t, t, 0, sy * (d - t)/2, zz)
        for sx in (-1, 1): p.box(t, d - 2*t, t, sx * (w - t)/2, 0, zz)

# ---------------------------------------------------------------- 刻蚀腔
def etch():
    g = group('M_etch')
    w = Part('etch_wall', 'alu', g)
    w.ring(222, 250, 0, 168, **CUT).ring(222, 268, 168, 184, **CUT).disc(250, -18, 0, **CUT)
    w.done(1.2, 'auto')
    Part('etch_liner', 'alumina', g).ring(214, 221, 6, 160, **CUT).done(0.5, 'auto')
    b = Part('etch_bolts', 'steel', g).bolts(18, 259, 4.4, 5, 184, a0=-18, a1=198).bolts(10, 176, 4, 5, 341, a0=0, a1=360)
    # 顶上的陶瓷筒和线圈
    q = Part('etch_dome', 'quartz', g).ring(163, 172, 190, 322, **CUT).done(0.8, 'auto')
    lid = Part('etch_lid', 'alu', g).ring(150, 268, 184, 191, **CUT).disc(188, 322, 341, **CUT); lid.done(1.2, 'auto')
    c = Part('etch_coil', 'copper', g)
    pts = []
    for i in range(0, 5 * 48 + 1):
        a = math.radians(-60 + i * 7.5); pts.append((190 * math.cos(a), 190 * math.sin(a), 208 + i * 0.41))
    c.tube(pts, 5.2, 12)
    c.tube([pts[0], (pts[0][0] + 46, pts[0][1] - 10, 208), (pts[0][0] + 60, pts[0][1] - 8, 260), (pts[0][0] + 60, pts[0][1] - 8, 352)], 5.2, 12)
    c.done(smooth=True)
    post = Part('etch_posts', 'white', g)
    for a in (20, 90, 160): 
        for r in range(6): post.box(26, 12, 10, 190 * math.cos(math.radians(a)), 190 * math.sin(math.radians(a)), 216 + r * 20 - 8, math.radians(a))
    post.done(0.6)
    # 喷淋头和气管
    s = Part('etch_shower', 'alu_dark', g).disc(120, 300, 316, **CUT); s.done(0.8, 'auto')
    h = Part('etch_holes', 'steel', g)
    for r in range(1, 9):
        for k in range(r * 6):
            a = 2 * math.pi * k / (r * 6); h.cyl(1.5, 1.4, r * 13.5 * math.cos(a), r * 13.5 * math.sin(a), 299.5, 8)
    h.done()
    p1 = Part('etch_gasA', 'steel', g).tube([(-18, 0, 341), (-18, 0, 392), (-30, 10, 410), (-120, 60, 414), (-250, 90, 414)], 6.5, 14)
    p2 = Part('etch_gasB', 'accent', g).tube([(18, 0, 341), (18, 0, 380), (30, 14, 396), (110, 80, 400), (-60, 170, 400), (-250, 150, 400)], 6.5, 14)
    p1.done(smooth=True); p2.done(smooth=True)
    b.cyl(12, 18, -18, 0, 350, 6).cyl(12, 18, 18, 0, 350, 6); b.done(0.4)
    # 静电卡盘
    Part('etch_ped', 'alu', g).disc(70, 0, 40).disc(150, 40, 66).done(1.2, 'auto')
    Part('etch_chuck', 'ceramic_w', g).disc(146, 66, 74).done(0.6, 'auto')
    Part('etch_edge', 'quartz', g).ring(152, 178, 62, 77).done(0.8, 'auto')
    Part('etch_bellow', 'steel', g).lathe([(74, 2)] + [(74 + (9 if k % 2 else 0), 2 + k * 3) for k in range(13)] + [(72, 38), (72, 2)], seg=48).done(smooth='auto')
    ch = Part('etch_cool', 'tape', g)
    for r in (40, 75, 110, 140): ch.ring(r - 4, r + 4, 48, 56, **CUT)
    ch.done()
    wafer('etch_wafer', g, 74)
    # 抽气口和分子泵、观察窗、底架
    t = Part('etch_pump', 'alu_dark', g).cyl(78, 26, 0, 150, -32, 48).cyl(66, 110, 0, 150, -100, 48); t.done(1.2, 'auto')
    f = Part('etch_fins', 'steel', g)
    for k in range(9): f.ring(66, 71, -140 + k * 10, -136 + k * 10, 0, 150, seg=48)
    f.done(smooth='auto')
    Part('etch_port', 'steel', g).cyl(34, 26, -238, 90, 96, 32).done(0.8, 'auto')
    fr = Part('etch_base', 'alu_dark', g).box(620, 500, 14, 0, 10, -26); fr.done(1.5)
    pl = group('etch_plasma', g, (0, 0, 190))
    Part('etch_glow', 'glass', pl).lathe([(0, -100), (120, -100), (170, -80), (176, -30), (156, 0), (150, 80), (120, 106), (0, 106)], seg=64).done(smooth='auto')

# ---------------------------------------------------------------- 电镀槽：晶圆正面朝下
def plating():
    g = group('M_plate')
    Part('plate_tank', 'pvdf', g).ring(236, 252, 0, 214, **CUT).disc(252, -14, 0, **CUT).done(1.2, 'auto')
    Part('plate_cup', 'pvdf', g).ring(176, 186, 22, 186, **CUT).disc(186, 12, 22, **CUT).done(1.0, 'auto')
    Part('plate_rim', 'white', g).ring(172, 190, 184, 191, **CUT).done(0.8, 'auto')
    Part('plate_anode', 'copper', g).disc(158, 34, 50, **CUT).done(0.8, 'auto')
    a = Part('plate_anodeholes', 'black', g)
    for r in range(1, 9):
        for k in range(r * 6):
            t = 2 * math.pi * k / (r * 6); x, y = r * 17.6 * math.cos(t), r * 17.6 * math.sin(t)
            if y > -abs(x) * 0.36: a.cyl(3, 1, x, y, 50.4, 12)
    a.done()
    Part('plate_membrane', 'white', g).ring(160, 176, 74, 80, **CUT).done(0.4, 'auto')
    d = Part('plate_diff', 'pvdf', g).disc(172, 104, 110, **CUT); d.done(0.4, 'auto')
    Part('plate_liquid', 'liquid', g).disc(175.5, 51, 178, **CUT).done(0, 'auto')
    Part('plate_overflow', 'liquid', g).ring(187, 235, 2, 60, **CUT).done(0, 'auto')
    p = Part('plate_pipes', 'pvdf', g)
    p.tube([(-300, 120, 60), (-230, 90, 40), (-120, 50, 5), (-60, 20, -30), (0, 0, -34), (0, 0, 14)], 13, 16)
    p.tube([(300, 120, -40), (240, 90, -36), (215, 80, -20), (211, 78, 6)], 13, 16); p.done(smooth=True)
    cable = Part('plate_cable', 'accent', g).tube([(150, 80, 40), (170, 90, 10), (200, 110, -34), (300, 180, -38)], 5, 12); cable.done(smooth=True)
    Part('plate_base', 'alu_dark', g).box(640, 520, 14, 0, 10, -56).done(1.5)
    ft = Part('plate_feet', 'steel', g)
    for x in (-190, 190):
        for y in (40, 170): ft.cyl(16, 38, x, y, -32, 24)
    ft.done(0.6, 'auto')
    # 头部：夹具 + 晶圆，整体能转能升降
    h = group('plate_head', g, (0, 0, 182))
    Part('plate_ring', 'black', h).ring(146, 166, -3, 16).done(1.0, 'auto')
    c = Part('plate_contacts', 'steel', h)
    for k in range(72):
        t = 2 * math.pi * k / 72; c.box(9, 2.2, 1.4, 148 * math.cos(t), 148 * math.sin(t), -3.4, t)
    c.done()
    wafer('plate_wafer', h, -2, up=-1)
    Part('plate_back', 'alu', h).disc(140, 2, 14).disc(60, 14, 40).disc(26, 40, 176).done(1.2, 'auto')
    b = Part('plate_bolts', 'steel', h).bolts(12, 100, 4.5, 5, 14).bolts(6, 46, 3.6, 4, 40); b.done(0.3)
    hub = Part('plate_motor', 'alu_dark', g)
    hub.cyl(62, 96, 0, 0, 372, 48).box(150, 110, 26, 0, 40, 308).box(120, 40, 440, 0, 214, 160); hub.done(1.6, 'auto')
    r = Part('plate_rails', 'steel', g).box(12, 10, 380, -34, 190, 180).box(12, 10, 380, 34, 190, 180); r.done(0.5)
    Part('plate_arm', 'alu', g).box(110, 170, 24, 0, 110, 334).done(1.2)

# ---------------------------------------------------------------- 磨床：杯形砂轮的齿正好扫过晶圆中心
def grinder():
    g = group('M_grind'); OX = 142
    Part('grind_bed', 'alu_dark', g).box(860, 560, 60, 70, 20, -76).done(3)
    Part('grind_tray', 'steel', g).ring(196, 226, -46, -12, seg=96).disc(226, -50, -44, seg=96).done(1.0, 'auto')
    c = group('grind_chuck', g)
    Part('grind_table', 'alu', c).disc(186, -40, -14, seg=96).ring(158, 176, -14, -3, seg=96).done(1.0, 'auto')
    Part('grind_porous', 'ceramic_w', c).disc(157, -14, -2.6, seg=96).done(0.4, 'auto')
    Part('grind_carrier', 'glass', c).disc(151, -2.6, 0.6, seg=96).done(0.2, 'auto')
    Part('grind_glue', 'tape', c).disc(150, 0.6, 1.3, seg=96).done(0, 'auto')
    Part('grind_wafer', 'wafer', c).disc(150, 1.3, 3.2, seg=128).done(0.2, 'auto')
    Part('grind_bolts2', 'steel', c).bolts(16, 167, 3.6, 3, -3).done(0.3)
    w = group('grind_wheel', g, (OX, 0, 3.2))
    Part('grind_cup', 'alu', w).lathe([(40, 34), (150, 34), (150, 6), (138, 6), (132, 22), (40, 22)], seg=96).done(0.8, 'auto')
    t = Part('grind_teeth', 'grit', w)
    for k in range(36):
        a = 2 * math.pi * k / 36; t.box(6, 21, 7, 144 * math.cos(a), 144 * math.sin(a), 3.5, a)
    t.done(0.5)
    Part('grind_flange', 'steel', w).disc(92, 34, 52).disc(58, 52, 74).done(1.0, 'auto')
    Part('grind_bolts', 'steel', w).bolts(8, 76, 5, 6, 52).bolts(12, 120, 3.6, 4, 34).done(0.3)
    s = Part('grind_spindle', 'alu', g).cyl(84, 190, OX, 0, 178, 64).cyl(96, 26, OX, 0, 96, 64).cyl(70, 60, OX, 0, 302, 48); s.done(1.8, 'auto')
    fins = Part('grind_fins', 'alu_dark', g)
    for k in range(8): fins.ring(84, 92, 130 + k * 14, 136 + k * 14, OX, 0, seg=64)
    fins.done(0.4, 'auto')
    Part('grind_column', 'white', g).box(210, 130, 430, OX, 210, 169).box(180, 90, 130, OX, 116, 190).done(4)
    Part('grind_rail', 'steel', g).box(16, 14, 300, OX - 64, 138, 170).box(16, 14, 300, OX + 64, 138, 170).done(0.6)
    # 冷却水嘴、测厚探头
    Part('grind_nozzle', 'steel', g).tube([(20, 240, 60), (4, 170, 60), (-4, 110, 44), (-2, 74, 22)], 6, 14).tube([(300, 200, 40), (300, 90, 34), (282, 40, 18)], 6, 14).done(smooth=True)
    p = Part('grind_gauge', 'black', g).box(26, 60, 26, -210, 40, 40).box(20, 20, 90, -210, 62, -4); p.done(1.2)
    Part('grind_probe', 'accent', g).tube([(-200, 30, 40), (-150, 12, 34), (-112, 2, 24), (-108, 0, 4)], 3.4, 12).tube([(-200, 46, 40), (-178, 40, 30), (-166, 36, 0)], 3.4, 12).done(smooth=True)

# ---------------------------------------------------------------- 探针台
def prober():
    g = group('M_probe')
    Part('probe_base', 'alu_dark', g).box(560, 520, 30, 0, 20, -120).done(2.5)
    Part('probe_railx', 'steel', g).box(500, 18, 14, 0, -110, -98).box(500, 18, 14, 0, 130, -98).done(0.6)
    st = group('probe_stage', g)
    Part('probe_carr', 'alu', st).box(300, 300, 24, 0, 10, -80).cyl(60, 50, 0, 0, -48, 48).done(2, 'auto')
    Part('probe_chuck', 'gold', st).disc(156, -24, -4, seg=96).done(0.8, 'auto')
    gr = Part('probe_grooves', 'black', st)
    for r in (152.5,): gr.ring(r, r + 1.4, -4.1, -3.9, seg=96)
    gr.done()
    wafer('probe_wafer', st, -4)
    # 探针卡固定不动：圆板、加强环、下面一方块探针
    Part('probe_card', 'mask', g).ring(26, 122, 34, 40, a0=-15, a1=195, seg=96).done(0.4, 'auto')
    Part('probe_stiff', 'steel', g).ring(66, 84, 40, 52, a0=-15, a1=195, seg=96).done(0.8, 'auto')
    pads = Part('probe_pads', 'gold', g)
    for r in (96, 104, 112):
        for k in range(70):
            a = math.radians(-10 + 200 * k / 69); pads.box(4.4, 1.6, 0.6, r * math.cos(a), r * math.sin(a), 40.2, a)
    pads.done()
    comp, ce = Part('probe_comp', 'ceramic', g), Part('probe_relay', 'epoxy', g)
    for k in range(22):
        a = math.radians(-6 + 192 * k / 21); comp.box(5, 2.6, 2.2, 46 * math.cos(a), 46 * math.sin(a), 41, a); ce.box(8, 5, 4, 57 * math.cos(a), 57 * math.sin(a), 42, a)
    comp.done(0.1); ce.done(0.2)
    Part('probe_head', 'ceramic_w', g).box(34, 30, 12, 0, 0, 26).box(26, 22, 14, 0, 0, 14).done(0.6)
    n = Part('probe_needles', 'gold', g)
    for i in range(20):
        for j in range(3): n.cyl(0.16, 10, -5.7 + i * 0.6, (j - 1) * 0.9, 2.2, 6, 0.24)
    n.done()
    tr = Part('probe_tester', 'white', g).ring(132, 196, 58, 150, a0=0, a1=180, seg=96); tr.done(2, 'auto')
    Part('probe_frame', 'alu', g).ring(118, 240, 24, 34, a0=-12, a1=192, seg=96).done(1.0, 'auto')
    leg = Part('probe_legs', 'alu_dark', g)
    for x in (-215, 215): leg.box(34, 34, 130, x, 170, -40).box(34, 34, 130, x, 20, -40)
    leg.done(1.4)
    Part('probe_cam', 'black', g).box(40, 60, 34, -150, -60, 64).cyl(13, 40, -150, -60, 30, 32).done(1, 'auto')
    Part('probe_cable', 'black', g).tube([(-60, 175, 150), (-70, 190, 200), (-100, 230, 230), (-120, 300, 210)], 9, 14).tube([(60, 175, 150), (70, 190, 200), (100, 230, 230), (120, 300, 210)], 9, 14).done(smooth=True)

# ---------------------------------------------------------------- 键合机：左边取片，右边叠
def bonder():
    g = group('M_bond')
    Part('bond_table', 'alu_dark', g).box(860, 500, 40, 0, 10, -44).done(3)
    # 右：底座晶圆，上面是叠到一半的小方块
    Part('bond_heater', 'alu', g).disc(168, -24, -6, 200, 0, seg=96).done(1.0, 'auto')
    bw = group('bond_base', g, (200, 0, 0)); wafer('bond_wafer', bw, -6)
    a, b, c = Part('bond_stackA', 'dram', bw), Part('bond_stackB', 'dram2', bw), Part('bond_stackC', 'copper', bw)
    for n, (x, y) in enumerate(DIES):
        if (x, y) == (0, 0) or y < -0.1 or (abs(y) < 0.1 and x > 0): continue
        for k in range(8): (a if k % 2 else b).box(DX - 1.6, DY - 1.2, 0.34, x, y, -5.0 + k * 0.46)
        c.box(DX - 3, 0.7, 0.05, x, y, -5.0 + 7 * 0.46 + 0.2)
    a.done(); b.done(); c.done()
    # 左：切好的芯片贴在蓝膜上，钢圈绷着
    fr = group('bond_ring', g, (-200, 0, 0))
    Part('bond_frame', 'steel', fr).ring(174, 200, -8, -5, seg=96).done(0.4, 'auto')
    Part('bond_tape', 'tape', fr).disc(176, -8.2, -7.6, seg=96).done(0, 'auto')
    d, l = Part('bond_dies', 'wafer_die', fr), Part('bond_dielines', 'copper', fr)
    for n, (x, y) in enumerate(DIES):
        if y > 60 and (n * 7) % 5 < 4: continue
        d.box(DX - 1.0, DY - 0.8, 0.5, x, y, -7.3); l.box(DX - 2.4, 0.5, 0.06, x, y, -7.03)
    d.done(0.06); l.done()
    # 龙门和键合头
    gt = Part('bond_gantry', 'white', g).box(860, 70, 70, 0, 190, 210).box(50, 70, 270, -400, 190, 40).box(50, 70, 270, 400, 190, 40); gt.done(3)
    Part('bond_rail', 'steel', g).box(780, 10, 14, 0, 152, 226).box(780, 10, 14, 0, 152, 194).done(0.6)
    h = group('bond_head', g, (200, 0, 0))
    Part('bond_slide', 'alu', h).box(90, 26, 100, 0, 134, 210).box(70, 130, 30, 0, 66, 214).done(1.6)
    Part('bond_body', 'alu_dark', h).box(56, 56, 120, 0, 0, 160).cyl(22, 40, 0, 0, 84, 40).done(2, 'auto')
    Part('bond_hot', 'heater', h).box(26, 24, 8, 0, 0, 50).done(0.6)
    Part('bond_iso', 'ceramic_w', h).box(30, 28, 10, 0, 0, 60).done(0.6)
    Part('bond_tool', 'steel', h).box(18, 16, 14, 0, 0, 39).box(13, 11, 30, 0, 0, 17.2).done(0.5)
    Part('bond_die', 'wafer_die', h).box(DX - 1.6, DY - 1.2, 0.5, 0, 0, 1.9).done()
    Part('bond_hose', 'black', h).tube([(18, 0, 60), (44, 4, 70), (60, 20, 130), (50, 60, 220), (40, 120, 262)], 4, 12).tube([(-18, 0, 60), (-44, 4, 70), (-60, 20, 130), (-50, 60, 220), (-40, 120, 262)], 4, 12).done(smooth=True)
    cam = Part('bond_cam', 'black', h).box(26, 34, 60, 58, 20, 130).cyl(9, 26, 58, 20, 88, 24); cam.done(1, 'auto')

# ---------------------------------------------------------------- 模封压机
def mold():
    g = group('M_mold')
    Part('mold_bed', 'alu_dark', g).box(520, 460, 56, 0, 0, -86).done(3)
    Part('mold_low', 'steel', g).box(440, 400, 46, 0, 0, -33).done(2)
    col = Part('mold_cols', 'steel', g)
    for x in (-222, 222):
        for y in (-196, 196): col.cyl(17, 430, x, y, 150, 32)
    col.done(0.8, 'auto')
    Part('mold_crown', 'white', g).box(520, 460, 60, 0, 0, 390).done(4)
    Part('mold_oring', 'black', g).ring(176, 182, -10, -6, seg=96).done(0.6, 'auto')
    w = group('mold_work', g); wafer('mold_wafer', w, -9)
    a, b = Part('mold_stackA', 'dram', w), Part('mold_stackB', 'dram2', w)
    for x, y in DIES:
        for k in range(8): (a if k % 2 else b).box(DX - 1.6, DY - 1.2, 0.34, x, y, -8.0 + k * 0.46)
    a.done(); b.done()
    u = group('mold_upper', g)
    Part('mold_plate', 'alu', u).box(440, 400, 50, 0, 0, 60).done(2)
    Part('mold_chase', 'steel', u).ring(158, 186, -4, 35, a0=-22, a1=202, seg=96).disc(186, 24, 36, a0=-22, a1=202, seg=96).done(0.8, 'auto')
    ht = Part('mold_heat', 'heater', u)
    for y in (-150, -90, -30, 30, 90, 150): ht.cyl(9, 1, -1000, y, 60, 6)
    ht.bm.clear()
    for x in (-160, -96, -32, 32, 96, 160): ht.box(20, 3, 20, x, -200, 60)
    ht.done(0.6)
    Part('mold_ram', 'steel', u).cyl(70, 280, 0, 0, 225, 64).done(1.2, 'auto')
    bush = Part('mold_bush', 'gold', u)
    for x in (-222, 222):
        for y in (-196, 196): bush.ring(18, 30, 30, 90, x, y, seg=32)
    bush.done(0.8, 'auto')
    Part('mold_vac', 'steel', g).tube([(230, 40, -30), (290, 40, -30), (320, 60, -10), (330, 160, 0)], 11, 16).done(smooth=True)

# ---------------------------------------------------------------- 切割机
def saw():
    g = group('M_saw')
    Part('saw_bed', 'alu_dark', g).box(640, 520, 40, 0, 0, -56).done(3)
    s = group('saw_stage', g)
    Part('saw_table', 'ceramic_w', s).disc(160, -30, -9, seg=96).done(0.8, 'auto')
    Part('saw_frame', 'steel', s).ring(178, 202, -9, -6, seg=96).done(0.4, 'auto')
    Part('saw_tape', 'tape', s).disc(180, -9.2, -8.6, seg=96).done(0, 'auto')
    m, t = Part('saw_cubes', 'epoxy_cut', s), Part('saw_tops', 'dram', s)
    for x, y in DIES:
        m.box(DX + 0.05, DY + 0.05, 4.4, x, y, -6.4); t.box(DX - 1.6, DY - 1.2, 0.06, x, y, -4.18)
    m.done(); t.done()
    h = group('saw_blade', g, (0.0, 5.8, 22))              # 转轴沿 y
    bl = Part('saw_disc', 'grit', h); bl.ring(12, 28, -0.25, 0.25, seg=96)
    fl = Part('saw_flange', 'steel', h); fl.ring(0.1, 22, -3.2, -0.4, seg=64).ring(0.1, 22, 0.4, 3.2, seg=64).bolts(6, 15, 1.8, 1.6, 3.2)
    for p in (bl, fl):
        for v in p.bm.verts: x, y, z = v.co; v.co = Vector((x, z, y))
        bmesh.ops.recalc_face_normals(p.bm, faces=p.bm.faces[:])
    bl.done(0, 'auto'); fl.done(0.3, 'auto')
    sp = Part('saw_spindle', 'alu', g); sp.cyl(34, 190, 0, 0, 0, 48).cyl(24, 20, 0, 0, -102, 48)
    for v in sp.bm.verts: x, y, z = v.co; v.co = Vector((x, z + 125, y + 34))
    bmesh.ops.recalc_face_normals(sp.bm, faces=sp.bm.faces[:]); sp.done(1.2, 'auto')
    Part('saw_mount', 'white', g).box(110, 150, 110, 0, 150, 116).box(560, 70, 80, 0, 240, 130).done(3)
    Part('saw_nozzle', 'steel', g).tube([(-40, 60, 60), (-52, 20, 40), (-44, 2, 12), (-24, 4, 0)], 3.6, 12).tube([(40, 60, 60), (52, 20, 40), (44, 2, 12), (24, 4, 0)], 3.6, 12).done(smooth=True)
    Part('saw_guard', 'glass', g).box(76, 3, 34, 0, 16, 40).done(0.6)

etch(); plating(); grinder(); prober(); bonder(); mold(); saw()
save('machines')
