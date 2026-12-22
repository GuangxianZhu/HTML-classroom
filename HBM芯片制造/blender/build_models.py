# 产品模型：内存条、处理器封装、两种芯片的剖开角、两种芯片表面、存储格子。
# 单位：mm（存储格子那组示意尺寸）。x 右，y 往里，z 向上。
# 用法：blender -b --factory-startup -P build_models.py -- --out out
#   或：python build_models.py --out out
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

# ---------------------------------------------------------------- 1 内存条：133.35 x 31.25 x 1.27
def dimm():
    g = group('G_dimm'); W, H, T = 133.35, 31.25, 1.27
    nx, nw, nh = 4.0, 1.5, 4.2                  # 防呆缺口（偏离中心）
    pts = [(-W/2, 0), (nx - nw/2, 0), (nx - nw/2, nh), (nx + nw/2, nh), (nx + nw/2, 0), (W/2, 0),
           (W/2, 12), (W/2 - 1.3, 12.6), (W/2 - 1.3, 14.6), (W/2, 15.2), (W/2, H), (-W/2, H),
           (-W/2, 15.2), (-W/2 + 1.3, 14.6), (-W/2 + 1.3, 12.6), (-W/2, 12)]
    Part('dimm_pcb', 'mask', g).poly(pts, 0, T).done(0.08)
    f = Part('dimm_fingers', 'gold', g)
    n, pitch = 144, 0.85
    for i in range(n):
        x = (i - (n - 1) / 2) * pitch
        if abs(x - nx) < nw / 2 + 0.35: continue
        for z in (T + 0.012, -0.012): f.box(0.55, 2.9, 0.03, x, 1.75, z)
    f.done()
    xs = [-56, -43.5, -31, -18.5, 18.5, 31, 43.5, 56]
    chips, ink = Part('dimm_chips', 'epoxy', g), Part('dimm_ink', 'mark', g)
    for x in xs:
        chips.box(10, 11, 1.0, x, 18.6, T + 0.68)
        ink.cyl(0.35, 0.012, x - 4.0, 14.2, T + 1.186, 18)
        for k, w in enumerate((5.6, 4.4, 5.0)): ink.box(w, 0.55, 0.012, x - 2.8 + w/2, 20.6 - k * 1.5, T + 1.186)
    chips.done(0.12); ink.done()
    b = Part('dimm_balls', 'solder', g)
    for x in xs:
        for i in range(-4, 5, 1): b.ball(0.2, x + i * 0.95, 13.6, T + 0.1, 0.8, 10); b.ball(0.2, x + i * 0.95, 23.6, T + 0.1, 0.8, 10)
    b.done(smooth=True)
    p = Part('dimm_pmic', 'epoxy', g)
    p.box(5, 5, 0.8, 0, 22.5, T + 0.42).box(2, 3, 0.7, 7.2, 22, T + 0.36)
    for x in (-7.4, -11.0): p.box(2.6, 2.6, 1.1, x, 23.4, T + 0.56)
    p.done(0.08)
    body, ends = Part('dimm_caps', 'ceramic', g), Part('dimm_capends', 'tin', g)
    def smd(x, y, rz=0, l=1.0, w=0.5):
        body.box(l * 0.56, w, 0.45, x, y, T + 0.235, rz)
        for s in (-1, 1):
            ends.box(l * 0.22, w * 1.02, 0.47, x + s * l * 0.39 * math.cos(rz), y + s * l * 0.39 * math.sin(rz), T + 0.24, rz)
    for x in xs:
        for k in range(5): smd(x - 4 + k * 2, 26.6)
        for k in range(6): smd(x - 4 + k * 1.6, 9.2, math.pi/2, 0.8, 0.4)
    for k in range(6): smd(-7 + k * 2.8, 17.6, 0, 1.2, 0.7)
    for k in range(5): smd(-6 + k * 2.8, 27.6, 0, 1.0, 0.5)
    body.done(); ends.done()
    t, v = Part('dimm_traces', 'trace', g), Part('dimm_vias', 'gold', g)   # 数据线：金手指 -> 电阻 -> 芯片
    def run(x0, y0, x1, y1, w=0.14):              # 45 度折线
        d = x1 - x0; ym = (y0 + y1) / 2 - abs(d) / 2
        t.box(w, ym - y0 + w/2, 0.014, x0, (y0 + ym) / 2, T + 0.006)
        if abs(d) > 1e-3: t.box(abs(d) * 1.4142 + w * 0.6, w, 0.014, (x0 + x1) / 2, ym + abs(d) / 2, T + 0.006, math.copysign(math.pi/4, d))
        t.box(w, y1 - ym - abs(d), 0.014, x1, (y1 + ym + abs(d)) / 2, T + 0.006)
    for x in xs:
        for k in range(12):
            run(x - 4.7 + k * 0.85, 3.3, x - 4.0 + k * 0.727, 8.7)
            t.box(0.12, 2.6, 0.014, x - 4.0 + k * 0.727, 11.2, T + 0.006)
        for k in range(7):
            v.cyl(0.17, 0.02, x - 4.4 + k * 1.45, 25.2, T + 0.008, 12); v.cyl(0.17, 0.02, x - 3.7 + k * 1.45, 28.3, T + 0.008, 12)
    for r in range(5): t.box(112, 0.13, 0.014, 0, 28.9 + r * 0.32, T + 0.006)   # 顶上的地址 / 命令线
    for k in range(9): v.cyl(0.3, 0.02, -8 + k * 2, 12.2, T + 0.008, 16)
    t.done(); v.done()
    lab = Part('dimm_silk', 'white', g)
    for x in xs:
        for sx in (-1, 1):
            lab.box(0.08, 0.9, 0.01, x + sx * 5.35, 23.9, T + 0.006).box(0.08, 0.9, 0.01, x + sx * 5.35, 13.4, T + 0.006)
    lab.done()
    return g

# ---------------------------------------------------------------- 2 处理器封装：GPU + 6 颗 HBM
def package():
    g = group('G_package'); W, D = 60, 52
    s = Part('pkg_subst', 'subst', g).box(W, D, 0.5, 0, 0, -0.25).done(0.06); Part('pkg_core', 'core', g).box(W - 0.04, D - 0.04, 0.6, 0, 0, -0.8).done(); Part('pkg_subst2', 'subst', g).box(W, D, 0.4, 0, 0, -1.3).done(0.05)
    st = Part('pkg_frame', 'nickel', g); w = 4.2
    st.box(W - 1, w, 0.9, 0, D/2 - w/2 - 0.5, 0.45).box(W - 1, w, 0.9, 0, -D/2 + w/2 + 0.5, 0.45)
    st.box(w, D - 1 - 2*w, 0.9, W/2 - w/2 - 0.5, 0, 0.45).box(w, D - 1 - 2*w, 0.9, -W/2 + w/2 + 0.5, 0, 0.45)
    st.done(0.06)
    Part('pkg_interposer', 'interposer', g).box(48, 37, 0.1, 0, 0, 0.13).done()
    Part('pkg_gpu', 'silicon', g).box(24, 33, 0.775, 0, 0, 0.6).done(0.03)
    h = Part('pkg_hbm', 'epoxy_cut', g); t = Part('pkg_hbmtop', 'dram', g)
    for x in (-18, 18):
        for y in (-12, 0, 12):
            h.box(11, 11, 0.76, x, y, 0.59); t.box(10.4, 10.4, 0.03, x, y, 0.975)
    h.done(0.03); t.done()
    mm = Part('pkg_mold', 'epoxy', g)
    for x in (-18, 18): mm.box(11.6, 35.4, 0.70, x, 0, 0.53)
    mm.done(0.03)
    uf = Part('pkg_underfill', 'glue', g)
    uf.poly([(-25, -19.5), (25, -19.5), (25, 19.5), (-25, 19.5)], 0.0, 0.09).done(0.04)
    fid = Part('pkg_marks', 'gold', g)
    for x in (-23.2, 23.2):
        for y in (-22.0, 22.0): pass
    for k in range(60):
        a = -22.5 + k * 0.763; fid.cyl(0.11, 0.016, a, -20.95, 0.006, 8); fid.cyl(0.11, 0.016, a, 20.95, 0.006, 8)
    fid.done()
    gg = Part('pkg_gpuedge', 'plate', g).box(24.5, 33.5, 0.10, 0, 0, 0.23).done()
    b, e = Part('pkg_caps', 'ceramic', g), Part('pkg_capends', 'tin', g)
    for x in (-24.6, 24.6):
        for k in range(11):
            y = -15 + k * 3.0
            b.box(0.5, 0.56, 0.45, x, y, 0.23); e.box(0.52, 0.2, 0.47, x, y - 0.38, 0.235).box(0.52, 0.2, 0.47, x, y + 0.38, 0.235)
    for y in (-20.0, 20.0):
        for k in range(17):
            x = -20 + k * 2.5
            b.box(0.56, 0.5, 0.45, x, y, 0.23); e.box(0.2, 0.52, 0.47, x - 0.38, y, 0.235).box(0.2, 0.52, 0.47, x + 0.38, y, 0.235)
    b.done(); e.done()
    ball = Part('pkg_balls', 'solder', g)
    for i in range(-22, 23):
        for y in (-D/2 + 1.6, -D/2 + 2.8): ball.ball(0.32, i * 1.25, y, -1.7, 0.8, 8)
    ball.done(smooth=True)
    return g

# ---------------------------------------------------------------- 3 内存条上一颗芯片，前面切开（x 宽 3.2 的一角）
W3 = 3.2
def chip_cut():
    g = group('G_chipcut'); D = 2.4
    Part('chip_subst', 'subst', g).box(W3, D, 0.05, 0, D/2, 0.225).done()
    Part('chip_core', 'core', g).box(W3, D, 0.10, 0, D/2, 0.15).done()
    Part('chip_subst2', 'subst', g).box(W3, D, 0.05, 0, D/2, 0.075).done()
    Part('chip_die', 'dram', g).box(W3 * 0.80, D - 0.25, 0.20, -W3 * 0.10, (D - 0.25)/2, 0.42).done()
    cu = Part('chip_cu', 'copper', g)
    for i in range(9): cu.box(0.22, 0.008, 0.012, -1.4 + i * 0.35, -0.001, 0.222); cu.box(0.26, 0.008, 0.012, -1.3 + i * 0.33, -0.001, 0.078)
    for i in range(6): cu.box(0.05, 0.008, 0.13, -1.25 + i * 0.5, -0.001, 0.15)
    for i in range(4): cu.box(0.30, 0.008, 0.016, -1.2 + i * 0.8, -0.001, 0.056)
    cu.done()
    be = Part('chip_beol', 'plate', g).box(W3 * 0.80, D - 0.25, 0.012, -W3 * 0.10, (D - 0.25)/2 - 0.002, 0.326).done()
    b = Part('chip_bumps', 'copper', g)
    for i in range(8): b.cyl(0.035, 0.07, -1.45 + i * 0.13, 0.0, 0.285, 14)
    b.done(smooth=False)
    m = Part('chip_mold', 'epoxy_cut', g)
    m.box(W3 * 0.80, D, 0.03, -W3 * 0.10, D/2 + 0.004, 0.265)
    m.box(W3, D, 0.43, 0, D/2 + 0.004, 0.735)
    m.box(W3 * 0.10, D, 0.27, W3 * 0.45, D/2 + 0.004, 0.385)
    m.done()
    Part('chip_top', 'epoxy', g).box(W3, D, 0.012, 0, D/2, 0.956).done()
    s = Part('chip_balls', 'solder', g)
    for i in range(4):
        for j in range(3): s.ball(0.21, -1.2 + i * 0.8, 0.3 + j * 0.8, -0.09, 0.82, 18)
    s.done(smooth=True)
    return g

# ---------------------------------------------------------------- 4 HBM 的一角：底座 + 16 层，总高 0.775
def hbm_cut():
    g = group('G_hbmcut'); D, BT, DT, GP = 2.4, 0.060, 0.030, 0.010
    w = W3 * 0.86; cx = -(W3 - w) / 2
    Part('hbm_base', 'base', g).box(W3, D, BT, 0, D/2, BT/2).done()
    a, b, glue = Part('hbm_dramA', 'dram', g), Part('hbm_dramB', 'dram2', g), Part('hbm_glue', 'glue', g)
    tsv, bump = Part('hbm_tsv', 'copper', g), Part('hbm_bumps', 'solder', g)
    xs = [-1.30 + i * 0.055 for i in range(26)]
    beol = Part('hbm_beol', 'plate', g)
    for x in xs: tsv.cyl(0.0065, BT, x, 0, BT/2, 12)
    beol.box(W3, 0.004, 0.007, 0, -0.001, BT - 0.0035)
    z = BT
    for i in range(16):
        glue.box(w, D - 0.12, GP, cx, (D - 0.12)/2, z + GP/2)
        for x in xs: bump.cyl(0.0105, GP, x, 0, z + GP/2, 12)
        z += GP
        t = DT if i < 15 else 0.775 - z
        (a if i % 2 else b).box(w, D - 0.12, t, cx, (D - 0.12)/2, z + t/2)
        if i < 15:
            for x in xs: tsv.cyl(0.0065, t, x, 0, z + t/2, 12)
        beol.box(w, 0.004, 0.005, cx, -0.001, z + 0.0025)
        z += t
    a.done(); b.done(); glue.done(); beol.done(); tsv.done(smooth='auto'); bump.done(smooth='auto')
    m = Part('hbm_mold', 'epoxy_cut', g)
    m.box(W3 - w, D, 0.775 - BT, W3/2 - (W3 - w)/2, D/2, BT + (0.775 - BT)/2)
    m.box(w, 0.12, 0.775 - BT, cx, D - 0.06, BT + (0.775 - BT)/2)
    m.done()
    s = Part('hbm_ubumps', 'solder', g)
    for i in range(28):
        for j in range(10): s.cyl(0.022, 0.03, -1.5 + i * 0.111, 0.05 + j * 0.24, -0.015, 10)
    s.done()
    return g

# ---------------------------------------------------------------- 5 芯片表面：bank 小方块
def die(name, W, D, nx, ny, spine, tsv):
    g = group(name)
    Part(name[2:] + '_si', 'silicon', g).box(W, D, 0.10, 0, 0, -0.05).done()
    b, p = Part(name[2:] + '_bank', 'bank', g), Part(name[2:] + '_periph', 'periph', g)
    half = (D - spine - 0.5) / 2; px, py = (W - 0.4) / nx, half / (ny / 2)
    for i in range(nx):
        for j in range(ny):
            x = -W/2 + 0.2 + px * (i + .5)
            y = (spine/2 + py * (j - ny//2 + .5)) if j >= ny//2 else -(spine/2 + py * (j + .5))
            for q in range(4 if ny == 4 else 2):
                m2 = 4 if ny == 4 else 2; h = py * 0.90 / m2
                b.box(px * 0.88, h * 0.90, 0.03, x, y - py * 0.45 + h * (q + .5), 0.015)
            p.box(px * 0.90, py * 0.92, 0.008, x, y, 0.004)
    if tsv:
        t = Part(name[2:] + '_tsv', 'copper', g)
        for i in range(64):
            for j in range(9): t.cyl(0.038, 0.05, -W/2 + 0.55 + i * (W - 1.1)/63, (j - 4) * 0.15, 0.022, 8)
        t.done()
    else:
        for i in range(44): p.box(0.10, 0.10, 0.02, -W/2 + 0.45 + i * (W - 0.9)/43, 0.16, 0.012).box(0.10, 0.10, 0.02, -W/2 + 0.45 + i * (W - 0.9)/43, -0.16, 0.012)
    p.box(W - 0.3, 0.05, 0.012, 0, spine/2 - 0.06, 0.006).box(W - 0.3, 0.05, 0.012, 0, -spine/2 + 0.06, 0.006)
    b.done(); p.done()
    return g

# ---------------------------------------------------------------- 6 存储格子：每格一个晶体管 + 一个电容
def cells():
    g = group('G_cells'); PX, PY, NX, NY = 1.0, 0.86, 7, 5
    W, D = NX * PX, NY * PY
    Part('cell_si', 'si_cell', g).box(W, D, 1.1, 0, 0, -0.55).done()
    ox, wl = Part('cell_oxide', 'oxide', g), Part('cell_wl', 'wordline', g)
    for i in range(NX):                               # 字线埋在硅里，前面能看到断面
        x = -W/2 + PX * (i + .5)
        wl.box(0.26, D + 0.02, 0.42, x - 0.27, 0, -0.33)
        ox.box(0.30, D + 0.012, 0.16, x - 0.27, 0, -0.05)
    wl.done(); ox.done()
    bl, pl = Part('cell_bl', 'bitline', g), Part('cell_plug', 'plug', g)
    for j in range(NY):
        y = -D/2 + PY * (j + .5)
        bl.box(W, 0.20, 0.26, 0, y - 0.24, 0.17)
        for i in range(NX): pl.cyl(0.16, 0.46, -W/2 + PX * (i + .5) + 0.12, y + 0.10, 0.23, 14)
    bl.done(); pl.done()
    H = 4.6
    sti = Part('cell_sti', 'oxide', g)
    for j in range(NY + 1): sti.box(W + 0.004, 0.14, 0.62, 0, max(-D/2 + 0.07, min(D/2 - 0.07, -D/2 + PY * j - 0.02)), -0.31)
    sti.done()
    net = Part('cell_net', 'oxide', g)            # 撑住细高电容的网
    for z in (2.1, 3.9):
        for j in range(NY): net.box(W, 0.09, 0.09, 0, -D/2 + PY * (j + .5) + 0.10, z)
        for i in range(NX): net.box(0.09, D - 0.3, 0.09, -W/2 + PX * (i + .5) + 0.12, 0.1, z)
    net.done()
    for sel in (0, 1):
        c = Part('cell_cap_sel' if sel else 'cell_cap', 'cap', g)
        for i in range(NX):
            for j in range(NY):
                if (i == 3 and j == 0) != bool(sel): continue
                c.cyl(0.30, H, -W/2 + PX * (i + .5) + 0.12, -D/2 + PY * (j + .5) + 0.10, 0.46 + H/2, 22, 0.33)
        o = c.done()
        for p in o.data.polygons: p.use_smooth = abs(p.normal.z) < 0.5
    return g

dimm(); package(); chip_cut(); hbm_cut()
die('G_dieddr', 8.0, 9.0, 8, 4, 0.9, False)
die('G_diehbm', 11.0, 10.0, 16, 16, 1.7, True)
cells()
save('models')
