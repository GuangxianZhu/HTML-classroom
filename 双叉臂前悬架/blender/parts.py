# -*- coding: utf-8 -*-
"""全部零件的几何。按设计位置的世界坐标(mm)建模，add(名字, 运动体, 显示组, 材质, 网格)"""
import numpy as np
from meshkit import *
from suspension_kinematics import Suspension, HP

S = Suspension(); H = S.h; Z = np.array([0, 0, 1.]); X = np.array([1., 0, 0]); Y = np.array([0, 1., 0])
n_ax = S.sp0                                   # 车轴方向（外指）
W = np.column_stack([unit(X-(X@n_ax)*n_ax), n_ax, np.cross(unit(X-(X@n_ax)*n_ax), n_ax)])   # 车轮坐标 (x, s, z)
WC = H['WC']; to_w = lambda p: (p-WC)@W; wp = lambda x, s, z: WC+W@np.array([x, s, z], float)
da = unit(H['DT']-H['DL'])                     # 减震器轴线
R_TIRE = 317.0
PARTS, DEFORM = [], []


def add(name, body, group, mat, mesh, sharp=35):
    v, f = mesh[0], mesh[1]; PARTS.append(dict(name=name, body=body, group=group, mat=mat, v=np.asarray(v), f=f, n=mesh[2] if len(mesh) > 2 else None, sharp=sharp))


# ============ 球头 ============
BALL, CAV, HTOP = 15.0, 16.4, 9.0


def ball_stud(c, d, nut_at, boss_r):
    """球销：球心 c，方向 d 指向转向节锥孔"""
    r = BALL; a = np.linspace(PI, np.arccos(np.sqrt(1-(7.2/r)**2)), 18)
    prof = [(r*np.sin(t), r*np.cos(t)) for t in a]; prof[0] = (0, -r)
    prof += [(7.2, 23), (8.4, 25), (6.6, nut_at), (5.8, nut_at+.5), (5.8, nut_at+15), (5, nut_at+16), (0, nut_at+16)]
    return join(lathe(prof, c, d, 32, rounded=False), nut(np.asarray(c)+d*nut_at, d, 11.5))


def socket_cut(p, c, d):
    """球窝内腔：球腔 + 喇叭口"""
    q = p-np.asarray(c); s = q@d; r = np.linalg.norm(q-s[:, None]*d, axis=1)
    return np.minimum(np.linalg.norm(q, axis=1)-CAV, np.maximum((r-13.4-(s-7)*.35)*.94, 5-s))


def arm_sdf(F, R, B, stud, legs, webs, t, pocket, rib, bush_r, bush_h, bore, hous_r, extra=None, k=14):
    """锻造 A 形臂：平面轮廓拉伸 + 上下减重槽 + 衬套座 + 球窝座"""
    F, R, B = map(np.asarray, (F, R, B)); ax = unit(F-R); w = unit(np.cross(ax, (B-R)-((B-R)@ax)*ax)); w = w*np.sign(w[2]); v = np.cross(w, ax)
    pr = lambda q: ((q-B)@ax, (q-B)@v)

    def f(p):
        x, y = pr(p); s = (p-B)@w
        d2 = length(x, y)-(hous_r+1)
        arms = sunion([seg2(x, y, pr(a), pr(b), ra, rb) for a, b, ra, rb in legs], 26)
        if webs: arms = smin(arms, sunion([seg2(x, y, pr(a), pr(b), ra, rb) for a, b, ra, rb in webs], 10), 34)
        prof = smin(d2, arms, 30)
        body = combine([prof, np.abs(s)-t], 3.5)
        # 减重槽：向内偏移 rib，离球窝和衬套留实体
        keep = np.minimum(np.minimum(length(x, y)-(hous_r+7), length(*(a-b for a, b in zip((x, y), pr(F))))-bush_r-9),
                          length(*(a-b for a, b in zip((x, y), pr(R))))-bush_r-9)
        pk = smax(arms+rib, -keep, 8)
        body = smax(body, -combine([pk, (t-pocket)-np.abs(s)], 2.5), 3)
        for c in (F, R): body = smin(body, cyl(p, c, ax, bush_r, -bush_h, bush_h, 1.6), 9)
        top = stud
        body = smin(body, cyl(p, B, top, hous_r, -CAV-3.2, HTOP, 2), 7)
        if extra: body = extra(p, body)
        for c in (F, R): body = smax(body, -cyl(p, c, ax, bore, -80, 80, .1), 1.2)
        body = smax(body, -cyl(p, B, top, hous_r+9, HTOP, HTOP+40, 1), 1)
        return smax(body, -socket_cut(p, B, top), .8)
    return f


def bushing(c, ax, bore, hl, body, tag, size=12, ear=0):
    """橡胶衬套：橡胶随臂转动，内钢套和螺栓固定在支架上"""
    sl = size/2+3.2
    add(tag+'衬套橡胶', body, 'arm', 'rubber', lathe([(sl+.15, -hl-1), (bore-.2, -hl-1, 1.5), (bore+2.2, -hl-3.2, 1), (bore+2.2, -hl-.3), (bore-.15, -hl-.3), (bore-.15, hl+.3), (bore+2.2, hl+.3), (bore+2.2, hl+3.2, 1), (bore-.2, hl+1, 1.5), (sl+.15, hl+1)], c, ax, 48))
    add(tag+'衬套内管', 'chassis', 'chassis', 'zinc', lathe([(size/2+.1, -hl-5.5), (sl, -hl-5.5, .6), (sl, hl+5.5, .6), (size/2+.1, hl+5.5)], c, ax, 32))
    b0 = np.asarray(c)-ax*(hl+5.5+8.2); add(tag+'螺栓', 'chassis', 'chassis', 'zinc', join(bolt(b0, ax, size, 2*hl+11+16.4+20), nut(np.asarray(c)+ax*(hl+5.5+8.2), ax, size)))


LF, LR, LB = H['LCA_F'], H['LCA_R'], H['LBJ']; UF, UR, UB = H['UCA_F'], H['UCA_R'], H['UBJ']; DL, DT = H['DL'], H['DT']
L_STUD = Z.copy(); al, au = S.al, S.au
nu = unit(np.cross(au, (UB-UR)-((UB-UR)@au)*au)); nu = nu*np.sign(nu[2]); U_STUD = -nu
T_STUD = Z.copy()


def build_lca():
    wm = lambda x, y: np.array([x, y, 176-(y-355)*11/345])
    ears = []
    def extra(p, d):
        for s in (-1, 1):
            e = cyl(p, DL+X*s*25.5, X, 16.5, -5.5, 5.5, 1.5); foot = rbox(p, DL+np.array([s*25.5, 0, -20]), (5.5, 16.5, 20), rd=2)
            d = smin(d, smin(e, foot, 1), 7)
        d = np.maximum(d, -cyl(p, DL, X, 20, -20, 20, .5))       # 叉槽
        d = smax(d, -cyl(p, DL, X, 6.2, -60, 60, .1), .6)
        return d
    f = arm_sdf(LF, LR, LB, L_STUD, [(LF, LB, 15, 19), (LR, LB, 16, 20)], [(wm(62, 556), wm(-66, 556), 22, 24)], 13, 7.5, 6.5, 26, 27, 21, 22.5, extra)
    add('下叉臂', 'lca', 'arm', 'alu_forged', sdf_mesh(f, (-222, 320, 138), (184, 732, 232), 1.5, 52000, 'lca'))
    for c, t in ((LF, '下叉臂前'), (LR, '下叉臂后')): bushing(c, al, 21, 27, 'lca', t, 14)
    # 减震器下耳螺栓（夹紧内管，随下叉臂走）
    add('减震器下螺栓', 'lca', 'arm', 'zinc', join(bolt(DL-X*31, X, 12, 62+20), nut(DL+X*31, X, 12), lathe([(6.1, -19.8), (9, -19.8), (9, 19.8), (6.1, 19.8)], DL, X, 28)))


def build_uca():
    f = arm_sdf(UF, UR, UB, U_STUD, [(UF, UB, 11.5, 15), (UR, UB, 11.5, 15)], [], 10.5, 6, 5, 21, 25, 16.5, 22, None)
    def g(p):
        return f(p)
    add('上叉臂', 'uca', 'arm', 'alu_forged', sdf_mesh(g, (-192, 378, 418), (148, 686, 500), 1.4, 40000, 'uca'))
    for c, t in ((UF, '上叉臂前'), (UR, '上叉臂后')): bushing(c, au, 16.5, 25, 'uca', t, 12)


LOW_A, UP_A, TO_A = (26, 49), (26, 48), (26, 46)     # 转向节锥孔凸台的起止高度


def build_knuckle():
    TO = H['TO']; c = lambda s, x=0, z=0: wp(x, s, z)
    lo = lambda h: LB+L_STUD*h; up = lambda h: UB+U_STUD*h; to = lambda h: TO+T_STUD*h
    lug = [(122*np.cos(a), 122*np.sin(a)) for a in (PI-np.radians(47), PI+np.radians(47))]

    def f(p):
        d = cyl(p, WC, n_ax, 51, -82, -36, 3)
        d = smin(d, cyl(p, WC, n_ax, 47, -45, 12, 2), 6)
        # 下立柱：两条腿绕开球销螺母，中间留窗
        lg = [smin(cone(p, lo(36)+X*t*11, lo(58)+X*t*25+Y*-1, 9.5, 10.5), cone(p, lo(58)+X*t*25+Y*-1, c(-57, t*33, -33), 10.5, 15), 8) for t in (-1, 1)]
        d = smin(d, np.minimum(*lg), 16)
        # 上立柱（工字截面）
        a, b = up(36)+Y*8, c(-54, -2, 46); u = beam(p, a, b, 17, 13, Y, 5, 4)
        ud = unit(np.cross(b-a, X)); ud = ud*np.sign(ud[1])
        g1 = beam(p, a+(b-a)*.36-ud*14, b+(b-a)*.1-ud*14, 10, 6, ud, 3.5); g2 = beam(p, a+(b-a)*.3+ud*14, b+(b-a)*.1+ud*14, 10, 6, ud, 3.5)
        u = smax(smax(u, -g1, 3), -g2, 3); d = smin(d, u, 12)
        # 转向臂
        d = smin(d, sunion([cone(p, to(37), c(-58, 34, -14), 11.5, 17), cone(p, to(37), c(-60, 18, -36), 10, 12)], 12), 14)
        # 卡钳支架
        for x, z in lug:
            t = np.sign(z); d = smin(d, cone(p, c(-62, x, z), c(-60, -26, t*36), 10.5, 15), 14)
            d = smin(d, cyl(p, WC+W@np.array([x, 0, z]), n_ax, 14, -73, -51.2, 1.5), 5)
        d = smin(d, cone(p, c(-62, lug[0][0], lug[0][1]), c(-62, lug[1][0], lug[1][1]), 7, 7), 10)
        # 三个锥孔凸台
        for o, ax, (h0, h1), r in ((LB, L_STUD, LOW_A, 16.5), (UB, U_STUD, UP_A, 16), (TO, T_STUD, TO_A, 14.5)):
            d = smin(d, cyl(p, o, ax, r, h0, h1, 1.5), 5)
            d = smax(d, -cyl(p, o, ax, 31, h0-45, h0, 1), 1); d = smax(d, -cyl(p, o, ax, 14, h1, h1+24, 1.5), 1.5); d = smax(d, -cyl(p, o, ax, 8.6, h0-5, h1+5, .1), .6)
        d = smax(d, -cyl(p, WC, n_ax, 39, -99, 99, .2), 1.5)
        for x, z in lug: d = np.maximum(d, -cyl(p, WC+W@np.array([x, 0, z]), n_ax, 6.1, -99, 0, .1))
        return d
    add('转向节', 'knuckle', 'knuckle', 'alu_cast', sdf_mesh(f, (-112, 626, 178), (156, 784, 462), 1.5, 60000, 'knuckle'))
    add('下球销', 'knuckle', 'knuckle', 'steel', ball_stud(LB, L_STUD, LOW_A[1], 0)); add('上球销', 'knuckle', 'knuckle', 'steel', ball_stud(UB, U_STUD, UP_A[1], 0)); add('转向球销', 'knuckle', 'knuckle', 'steel', ball_stud(TO, T_STUD, TO_A[1], 0))
    # 防尘盘（后侧给卡钳让位）
    prof = [(53, -33.5), (62, -33.5), (72, -28.8), (150, -28.8), (155, -27), (155.6, -20.5), (154.4, -20.5), (153.6, -26), (149, -27.6), (72.5, -27.6), (62.5, -32.3), (53, -32.3)]
    a = np.radians(np.linspace(-180+64, 180-64, 110))
    def notch(t): x = np.clip((np.radians(27)-abs(t+np.radians(87)))/np.radians(9), 0, 1); return 34*x*x*(3-2*x)      # 下球头处缺口
    V = np.array([wp((r-(notch(t) if r > 140 else 0))*np.cos(t), s, (r-(notch(t) if r > 140 else 0))*np.sin(t)) for t in a for r, s in prof]); m = len(prof); F = []
    for i in range(len(a)-1): F += [(i*m+k, i*m+(k+1) % m, (i+1)*m+(k+1) % m, (i+1)*m+k) for k in range(m)]
    F += [(0, 1, 10, 11), (1, 2, 9, 10), (2, 3, 8, 9), (3, 4, 7, 8), (4, 5, 6, 7)]; o = (len(a)-1)*m; F += [tuple(o+i for i in q)[::-1] for q in F[-5:]]
    add('防尘盘', 'knuckle', 'knuckle', 'shield', orient(V, F))
    # 轮毂轴承端盖 + 外圈
    add('轴承端盖', 'knuckle', 'knuckle', 'zinc', lathe([(0, -86), (30, -86, 4), (34, -82.5, 1), (38.8, -82.5, .5), (38.8, -70), (0, -70)], WC, n_ax, 56))
    add('轴承外圈', 'knuckle', 'knuckle', 'steel', lathe([(31, 2), (38.8, 2), (38.8, 13.5, 1), (31, 13.5, .5)], WC, n_ax, 56))
    # 轮速传感器
    p0 = wp(-18, -60, 49); d0 = unit(W@np.array([-.35, 0, 1])); add('轮速传感器', 'knuckle', 'knuckle', 'plastic', join(lathe([(0, -6), (8, -6), (8, 10, 1), (5.5, 11), (5.5, 20, 1), (0, 20)], p0, d0, 24), box(p0+d0*4+X*-11, (9, 6.5, 3), ch=1.2)))
    return lug


def build_hub(lug):
    add('轮毂', 'knuckle', 'brake', 'steel', lathe([(0, 2.5), (30.4, 2.5), (30.4, 15, 2), (44, 21, 5), (68, 27.5, 2), (69.5, 29, .6), (69.5, 37.8, .8), (36, 37.8), (33.2, 40, .6), (33.2, 51, 1.5), (27, 51, 1), (26, 46), (0, 46)], WC, n_ax, 72))
    ang = PI/2+np.arange(5)*2*PI/5; pcd = 57.15; st = []
    for a in ang: st.append(lathe([(0, 24), (8, 24), (8, 28), (6, 28), (6, 79), (5, 80), (0, 80)], wp(pcd*np.cos(a), 0, pcd*np.sin(a)), n_ax, 20))
    add('车轮螺柱', 'knuckle', 'wheel', 'zinc', join(*st))
    # 通风刹车盘：帽部 + 两片摩擦环 + 风道筋
    hat = [(33.6, 38), (74, 38), (74, -1), (90, -1), (90, 8, 1.5), (81, 8, 2), (81, 45, 3), (33.6, 45)]
    add('刹车盘帽部', 'knuckle', 'brake', 'disc_hat', lathe(hat, WC, n_ax, 112))
    add('刹车盘摩擦环', 'knuckle', 'brake', 'disc', join(lathe([(90, -1), (149.8, -1, .4), (150, 8, 1), (90, 8)], WC, n_ax, 144), lathe([(88, -20, 1), (150, -20, 1), (149.8, -11, .4), (88, -11, .6)], WC, n_ax, 144)))
    vs = []
    for i in range(44):
        a0 = i*2*PI/44; pa = [(r, a0+(r-92)/56*.16) for r in np.linspace(92, 147.5, 6)]; lf, rt = [], []
        for r, a in pa: w = 1.9; lf.append((r*np.cos(a)-w*np.sin(a), r*np.sin(a)+w*np.cos(a))); rt.append((r*np.cos(a)+w*np.sin(a), r*np.sin(a)-w*np.cos(a)))
        poly = [wp(x, 0, z) for x, z in lf+rt[::-1]]; nn = len(poly); V = np.array([q+n_ax*s for s in (-11.2, -.8) for q in poly])
        F = [(k, (k+1) % nn, nn+(k+1) % nn, nn+k) for k in range(nn)]; vs.append(orient(V, F))
    add('刹车盘风道筋', 'knuckle', 'brake', 'disc_hat', join(*vs))

    # 四活塞对置卡钳
    def polar(p): q = to_w(p); return np.hypot(q[:, 0], q[:, 2]), np.arctan2(q[:, 2], -q[:, 0]), q[:, 1], q
    def f(p):
        r, a, s, q = polar(p); aa = np.abs(a); arc = r*aa
        d = combine([np.abs(r-143)-35, 143*(aa-np.radians(37)), np.abs(s+7)-48.5], 9)
        for sg in (-1, 1):
            t = np.radians(sg*16); c = np.array([-129*np.cos(t), 0, 129*np.sin(t)]); d = smin(d, cyl(q, c, (0, 1, 0), 21, -57.5, 43.5, 3), 6)
            t = np.radians(sg*47); c = np.array([-122*np.cos(t), 0, 122*np.sin(t)]); e = cyl(q, c, (0, 1, 0), 13, -50.8, -36, 1.5)
            t2 = np.radians(sg*34); e = smin(e, cone(q, c+np.array([0, -43.5, 0]), (-130*np.cos(t2), -43.5, 130*np.sin(t2)), 7, 10), 8); d = smin(d, e, 8)
        d = smax(d, -combine([r-154.5, np.abs(s+6)-17], 1), 2)                                    # 盘槽
        d = smax(d, -combine([r-156, 120*(aa-np.radians(25)), np.abs(s+6)-28.6], 2), 2)          # 摩擦片腔
        win = combine([120-r, 150*(aa-np.radians(19)), np.abs(s+6)-25], 5); d = smax(d, -win, 3)     # 顶窗
        d = smin(d, combine([np.abs(r-170)-5, r*aa-9, np.abs(s+6)-34], 3), 5)                        # 中桥
        for sg in (-1, 1):
            t = np.radians(sg*47); d = np.maximum(d, -cyl(q, np.array([-122*np.cos(t), 0, 122*np.sin(t)]), (0, 1, 0), 5.2, -99, 0, .1))
        return d
    add('制动卡钳', 'knuckle', 'brake', 'caliper', sdf_mesh(f, (-192, 694, 196), (-62, 812, 438), 1.5, 36000, 'caliper'))
    pads, backs = [], []
    for s0, s1, b0, b1 in ((-28.4, -20.15, -33, 0), (8.15, 16.4, 0, 0)):
        for lst, (u0, u1) in ((pads, (s0, s1)),):
            pass
    def padm(u0, u1, r0, r1, am):
        a = np.linspace(-am, am, 13); o = [(-r1*np.cos(t), r1*np.sin(t)) for t in a]+[(-r0*np.cos(t), r0*np.sin(t)) for t in a[::-1]]
        V = np.array([wp(x, s, z) for s in (u0, u1) for x, z in o]); k = len(o); F = [tuple(range(k)), tuple(range(k, 2*k))[::-1]]+[(i, i+k, (i+1) % k+k, (i+1) % k) for i in range(k)]; return orient(V, F)
    add('摩擦片', 'knuckle', 'brake', 'friction', join(padm(-28.2, -20.2, 104, 147, .34), padm(8.2, 16.2, 104, 147, .34)))
    add('摩擦片背板', 'knuckle', 'brake', 'shield', join(padm(-33.5, -28.2, 102, 153, .4), padm(16.2, 21.5, 102, 153, .4)))
    add('卡钳螺栓', 'knuckle', 'brake', 'zinc', join(*[bolt(wp(x, -73, z), n_ax, 10, 36) for x, z in lug]))
    bl = wp(-118, -57, -84)
    cb = [wp(-172*np.cos(t), -50, 172*np.sin(t)) for t in (.5, -.5)]


def build_wheel():
    # 17x7.5J 轮辋，闭合回转截面
    o = [(236, -109.5, 2), (236.5, -104, 2), (222, -97, 4), (218.6, -94, 2), (217.4, -74), (219.5, -70, 2), (217, -64, 3), (200, -46, 8), (200, 26, 8), (216, 44, 4), (219.5, 66, 2), (217.4, 72), (218.6, 94, 2), (222, 97, 4), (236.5, 104, 2), (236, 109.5, 2),
         (228, 109.5, 3), (214, 98, 5), (209, 74, 5), (194.5, 36, 8), (194.5, -42, 8), (210, -66, 6), (212, -92, 5), (226, -109.5, 3)]
    add('轮辋', 'knuckle', 'wheel', 'wheel', lathe(o, WC, n_ax, 144), 50)

    def f(p):
        q = to_w(p); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); s = q[:, 1]
        a = (a+PI/5) % (2*PI/5)-PI/5; aa = np.abs(a); x = r*np.sin(aa); y = r*np.cos(aa)
        mid = 62+24*np.clip((r-58)/145, 0, 1)**.8; th = 14-5.5*np.clip((r-60)/140, 0, 1)
        dd = np.abs(s-mid)-th
        arm = seg2(x, y, (7, 48), (36, 206), 15, 8.5)                      # 每组 Y 形双辐
        arm = np.where(y < 0, 99, arm)
        sp = combine([smin(arm, r-66, 18), dd], 4)
        hub = combine([r-76, 45-s, s-71-3*np.cos(np.clip(r/80, 0, 1)*PI/2)], 4)
        ring = combine([np.abs(r-207)-8, np.abs(s-90)-14], 5)
        d = smin(smin(sp, hub, 10), ring, 14)
        d = np.maximum(d, 45-s)
        d = smax(d, -cyl(q, (0, 0, 0), (0, 1, 0), 33.6, 0, 120, .5), 1)
        t = 57.15; lx, lz = np.abs(r*np.sin(a)), r*np.cos(a)-t; lr = np.hypot(lx, lz)
        d = smax(d, -combine([lr-13.5, 60-s], 1), 1.5); d = np.maximum(d, 7-lr)
        return d
    R = 220; add('轮辐', 'knuckle', 'wheel', 'wheel', sdf_mesh(f, (-R, 760+38, 317-R), (R, 760+116, 317+R), 2.0, 70000, 'spokes'))
    ang = PI/2+np.arange(5)*2*PI/5
    add('车轮螺母', 'knuckle', 'wheel', 'chrome', join(*[join(hexa(wp(57.15*np.cos(a), 60.6, 57.15*np.sin(a)), n_ax, 19, 20, 1.5, a0=a), lathe([(0, 79), (9.3, 79), (7, 84, 3), (0, 85.5)], wp(57.15*np.cos(a), 0, 57.15*np.sin(a)), n_ax, 24)) for a in ang]))
    add('轮毂盖', 'knuckle', 'wheel', 'plastic', lathe([(0, 58), (33.2, 58), (33.2, 74.5, 1.2), (30, 75.5, .6), (28.5, 74.2, .6), (0, 75.6)], WC, n_ax, 64))
    va = np.radians(54); vd = np.array([np.cos(va), 0, np.sin(va)]); vp = WC+W@(vd*206+np.array([0, 62, 0])); add('气门嘴', 'knuckle', 'wheel', 'rubber', lathe([(0, -4), (5.5, -4), (4, 12, 1), (4, 26, 1), (0, 26)], vp, unit(W@(np.array([0, .8, 0])-vd*.6)), 18))


def tire_s(r):
    """外侧胎侧轮廓：半径 -> 轴向位置"""
    return np.interp(r, [223, 236.8, 240.5, 250, 268, 285, 296, 304], [97.4, 103, 107.5, 111, 112.5, 110, 104.5, 100])


def build_tire():
    NP = 66; pitch = 2*PI/NP; e = .012
    us = sorted([0, e, .15-e, .15, .3, .5-e, .5, .53, .53+e, .75]); gro = [(-57, 4.5), (-20, 5), (20, 5), (57, 4.5)]
    ss = {0.}
    for c, w in gro: ss |= {c-w, c-w+.6, c+w-.6, c+w}
    ss |= {-96, -93, -88, -82, -75, -68, -44, -32, 8, -8, 32, 44, 68, 75, 82, 88, 93, 96}; ss = np.array(sorted(ss))
    crown = lambda s: R_TIRE-2.2*(s/80)**2-np.where(np.abs(s) > 80, 8.5*(np.maximum(np.abs(s)-80, 0)/16)**1.9, 0)
    def depth(u, s):
        for c, w in gro:
            if abs(s-c) < w-.3: return 7.5
        a = abs(s)
        if 62 < a <= 93: return 6.0*(1 if e/2 < u < .15-e/2 else 0)*(1 if a < 88 else .55)
        if 25.5 < a < 52: return 5.0*(1 if .5-e/2 < u < .53+e/2 else 0)+(5.5*(1 if e/2 < u < .15-e/2 else 0) if a > 38 else 0)
        return 0.
    skew = lambda s: .55*np.sin(np.clip(s, -96, 96)/96*PI*.8)
    # 胎侧与内衬（闭合）
    side = [(309.2-0, 0)]  # 占位，真实值见下
    so = [(304, 100), (296, 104.5), (285, 110), (268, 112.5), (250, 111), (240.5, 107.5), (236.8, 103), (223, 97.4), (219, 93.5), (218.8, 78), (228, 84), (238, 95), (252, 101), (268, 102.5), (285, 99), (297, 90), (304, 70), (306, 40), (306.5, 0)]
    rows = [(crown(s), s, True) for s in ss]+[(r, s, False) for r, s in so]+[(r, -s, False) for r, s in so[::-1][1:]]
    nu_, na = len(us), NP*len(us); V = np.zeros((len(rows), na, 3))
    for i, (r, s, tr) in enumerate(rows):
        a = np.array([(k+u)*pitch for k in range(NP) for u in us])+skew(s)*pitch
        rr = r-np.tile([depth(u, s) if tr else 0. for u in us], NP)
        V[i] = WC+np.outer(np.cos(a)*rr, W[:, 0])+np.outer(np.sin(a)*rr, W[:, 2])+n_ax*s
    m = len(rows); F = [(i*na+k, i*na+(k+1) % na, ((i+1) % m)*na+(k+1) % na, ((i+1) % m)*na+k) for i in range(m) for k in range(na)]
    add('轮胎', 'knuckle', 'tire', 'tire', orient(V.reshape(-1, 3), F), 38)
    # 胎侧环线与文字
    rg = []
    for r in (300.5, 246): s = tire_s(r); rg.append(lathe([(r-1.2, s-1.5), (r-.8, s+.9), (r+.8, s+.9), (r+1.2, s-1.5)], WC, n_ax, 160, rounded=False))
    add('胎侧环线', 'knuckle', 'tire', 'tire', join(*rg))
    for txt, rc, size, a0 in (('225/45R17  94W', 271, 25, 90), ('TUBELESS RADIAL', 271, 21, 210), ('TREADWEAR 300  TRACTION A', 271, 14, 330)):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.size = size; cu.extrude = 1.2; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 2
        ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        v = np.array([x.co[:] for x in me.vertices]); FF = [tuple(q.vertices) for q in me.polygons]; bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); bpy.data.meshes.remove(me)
        # 外侧看：X 向右为车尾方向（左前轮，前进方向朝左）
        a = np.radians(a0)+v[:, 0]/rc; r = rc+v[:, 1]; s = np.array([tire_s(q) for q in r])+v[:, 2]*.8+.25
        add('胎侧文字', 'knuckle', 'tire', 'tire_text', (WC+np.outer(np.cos(a)*r, W[:, 0])+np.outer(np.sin(a)*r, W[:, 2])+np.outer(s, n_ax), FF), 25)


def build_tierod():
    TI, TO = H['TI'], H['TO']; e = unit(TO-TI); L = S.L_tie
    a = np.linspace(PI-.001, np.arcsin(7.5/13), 14); prof = [(0, -13)]+[(13*np.sin(t), 13*np.cos(t)) for t in a[1:]]
    prof += [(7.5, 16), (7.5, L-118), (8.5, L-117), (8.5, L-70), (0, L-70)]
    add('转向拉杆', 'tierod', 'steer', 'zinc', lathe(prof, TI, e, 32, rounded=False))
    add('锁紧螺母', 'tierod', 'steer', 'zinc', hexa(TI+e*(L-97), e, 22, 9))
    def f(p):
        d = cyl(p, TO, T_STUD, 20, -18.5, HTOP, 2); d = smin(d, cone(p, TO-e*18, TO-e*52, 10, 10.5), 12); d = smin(d, cyl(p, TO-e*86, e, 12, 0, 46, 1.5), 4)
        q = p-TO; s = q@T_STUD; rr = np.linalg.norm(q-s[:, None]*T_STUD, axis=1); d = np.maximum(d, np.where(rr < 25, s-HTOP, -1e3))
        return smax(np.maximum(d, -cyl(p, TO-e*86, e, 8.45, -5, 22, .1)), -socket_cut(p, TO, T_STUD), .8)
    add('拉杆外球头座', 'tierod', 'steer', 'steel_black', sdf_mesh(f, (100, 606, 206), (156, 730, 256), 1.2, 14000, 'tre'))
    # 齿条端内球窝（固定件）
    add('齿条端球窝', 'chassis', 'steer', 'zinc', lathe([(0, -34), (15, -34, 1), (19, -24, 2), (19, 6, 2), (13, 10, 1), (11.5, 7)]+[(14*np.cos(t), 14*np.sin(t)) for t in np.linspace(.52, -PI/2+.01, 9)]+[(0, -14)], TI, e*[0, 1, 0]/abs(e[1]), 40))
    rk = np.array([TI[0], 0, TI[2]]); add('转向齿条', 'chassis', 'steer', 'chrome', lathe([(0, 108), (12.5, 108, 1), (12.5, TI[1]-34), (0, TI[1]-34)], rk, Y, 32))
    add('转向机壳体', 'chassis', 'steer', 'alu_cast', lathe([(13, 150, 1), (24, 150, 2), (24, 170, 2), (21, 178, 2), (21, 300, 2), (25, 306, 2), (25, 333, 1.5), (13, 333, 1)], rk, Y, 48))


def build_damper():
    D = lambda s: DL+da*s
    add('减震器下耳', 'damper_lo', 'damper', 'steel_black', join(lathe([(13, -17), (18.5, -17, 1.2), (18.5, 17, 1.2), (13, 17)], DL, X, 48), lathe([(0, 15), (12, 15), (12, 24, 4), (22.5, 33, 2), (22.5, 36), (0, 36)], DL, da, 48)))
    add('减震器下衬套', 'damper_lo', 'damper', 'rubber', lathe([(9.15, -16.4), (12.9, -16.4, .6), (12.9, 16.4, .6), (9.15, 16.4)], DL, X, 36))
    th = [(22.8, 100)]
    for k in range(36): s = 102+k*3; th += [(24.2, s), (24.2, s+.9), (23.1, s+1.5), (23.1, s+2.4)]
    body = [(0, 36), (22.8, 36, 1)]+th+[(22.8, 213), (22.8, 256, 1), (21, 262, 1.5), (10.3, 262, .5), (10.3, 246), (20, 246), (20, 60), (0, 60)]
    add('减震器筒体', 'damper_lo', 'damper', 'damper_body', lathe(body, DL, da, 56))
    def kn(s0, s1, r):           # 带扳手槽的调节环（中空）
        n = 48; th_ = np.linspace(0, 2*PI, n, endpoint=False); ro = np.array([r if j % 4 < 2 else r-2.2 for j in range(n)]); B = basis(da); V = []
        for rr, h in ((ro-.7, s0), (ro, s0+.7), (ro, s1-.7), (ro-.7, s1), (ro*0+24.4, s1), (ro*0+24.4, s0)): V.append(DL+np.outer(rr*np.cos(th_), B[:, 0])+np.outer(rr*np.sin(th_), B[:, 1])+da*h)
        return orient(np.vstack(V), [(i*n+k, i*n+(k+1) % n, (i+1) % 6*n+(k+1) % n, (i+1) % 6*n+k) for i in range(6) for k in range(n)])
    add('弹簧下座', 'damper_lo', 'damper', 'alu_black', join(kn(134, 144, 33), kn(147, 157, 36), lathe([(24.4, 157), (50, 157, 1), (50, 163.6, 1), (34.5, 163.6, .5), (34.5, 168, 1), (24.4, 168)], DL, da, 64)))
    U = lambda s: DT-da*s
    rod = [(0, 280), (5, 280), (5, 272), (19.6, 272, 1), (19.6, 256, 1), (10, 256), (10, 50), (8, 48), (8, -33), (7, -34), (0, -34)]
    add('活塞杆', 'damper_up', 'damper', 'chrome', lathe(rod, DT, -da, 40))
    add('关节球', 'damper_up', 'damper', 'steel', lathe([(8, -11)]+[(17*np.cos(t), 17*np.sin(t)) for t in np.linspace(-.7, .7, 14)]+[(8, 11)], DT, da, 48, rounded=False))
    add('活塞杆螺母', 'damper_up', 'damper', 'zinc', join(nut(DT+da*19, da, 14), lathe([(8.1, 11), (10.5, 11), (10.5, 19), (8.1, 19)], DT, da, 32), lathe([(8.1, 11), (11, 11), (11, 34, 2), (8.1, 34)], DT, -da, 32)))
    add('弹簧上座', 'damper_up', 'damper', 'alu_black', lathe([(10.1, 34), (22, 34, 2), (50, 38, 2), (50, 45, 1), (34.5, 45, .5), (34.5, 49.5, 1), (10.1, 49.5)], DT, -da, 64))
    bs = [(10.4, 50), (20, 50, 1)]+[(r, s, 2) for k in range(3) for r, s in ((20.5, 56+k*15), (20.5, 62+k*15), (15.5, 66.5+k*15))]+[(17.5, 104, 2), (14, 108, 2), (10.4, 108)]
    add('缓冲块', 'damper_up', 'damper', 'foam', lathe(bs, DT, -da, 40))
    add('上支座关节座', 'chassis', 'chassis', 'alu_black', lathe([(12.5, -13, 1)]+[(17.25*np.cos(t), 17.25*np.sin(t)) for t in np.linspace(-.75, .75, 12)]+[(12.5, 13, 1), (28, 13, 1.5), (31, 9, 1), (31, -13, 1.5)], DT, da, 56))


# ---- 变形件：每个跳动量都重新生成顶点，拓扑不变 ----
SP_R, SP_D, SP_NA, SP_LO, SP_UP = 42.5, 12.0, 6.3, 163.8, 45.2


def spring_mesh(Dlen):
    """两端并紧磨平的压缩弹簧。簧丝展开长度守恒 -> 压缩时外径略增"""
    L = Dlen-SP_LO-SP_UP; L0 = S.D0-SP_LO-SP_UP; nt = SP_NA+2.0; N = 300; t = np.linspace(0, nt, N)
    def wgt(t):  # 节距权重：端部 0.85 圈并紧，再平滑过渡
        x = np.clip((np.minimum(t, nt-t)-.8)/.45, 0, 1); return x*x*(3-2*x)
    g = wgt(t); c = np.r_[0, np.cumsum((g[1:]+g[:-1])/2*np.diff(t))]; pc = SP_D+.35
    base = pc*t; H_ = L-SP_D*.52; k = (H_-pc*nt)/c[-1]; z = base+k*c+SP_D*.26
    I0 = c[-1]; arc = lambda R, kk: np.sum(np.sqrt((2*PI*R)**2+(pc+kk*(g[1:]+g[:-1])/2)**2)*np.diff(t))
    k0 = (L0-SP_D*.52-pc*nt)/I0; A = arc(SP_R, k0); a, b = SP_R-3, SP_R+3
    for _ in range(50):
        m = (a+b)/2
        if arc(m, k) < A: a = m
        else: b = m
    R = (a+b)/2; th = 2*PI*t; B = basis(da); o = H['DL']+da*SP_LO
    pts = o+np.outer(np.cos(th)*R, B[:, 0])+np.outer(np.sin(th)*R, B[:, 1])+np.outer(z, da)
    v, F = tube(pts, SP_D/2, 14); h = (v-o)@da; h2 = np.clip(h, .05, L-.05); return v+np.outer(h2-h, da), F


def blend_mesh(prof, c, d, w, seg=28):
    """prof: [(r, h, 权重)]；返回设计位置顶点与权重"""
    v, F = lathe([q[:2] for q in prof], c, d, seg, rounded=False); return v, F, np.repeat([q[2] for q in prof], seg)


BOOT = [(20.4, 9.2, 0), (21.0, 9.8, 0), (21.0, 11.2, 0), (19.6, 12.2, .04), (17.2, 13.2, .2), (16.6, 14.8, .4), (14.6, 16.2, .6), (12.6, 17.4, .8), (12.2, 19.6, 1), (11.6, 21.2, 1), (7.5, 21.2, 1), (7.5, 18.6, 1), (10.6, 17.2, .9), (12.8, 14.8, .6), (15, 12.4, .3), (17.2, 11.2, .04), (16.8, 9.2, 0)]
HOSE_A = wp(-150, -62, 6); HOSE_B = np.array([-206., 392, 322]); HOSE_L = 356.0


def hose_path(M):
    a = M[:3, :3]@HOSE_A+M[:3, 3]; ta = M[:3, :3]@unit([-.35, -1, -.25]); b = HOSE_B; tb = unit([-.45, 1, -.35]); a0, b0 = a+ta*.2, b+tb*.2; a, b = a+ta*16, b+tb*16; t = np.linspace(0, 1, 110)[:, None]; lo, hi = 50, 1500
    c = lambda m: (2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*ta*m+(-2*t**3+3*t**2)*b+(t**3-t**2)*-tb*m
    for _ in range(50):
        m = (lo+hi)/2
        if np.linalg.norm(np.diff(c(m), axis=0), axis=1).sum() < HOSE_L-32: lo = m
        else: hi = m
    return np.vstack([np.linspace(a0, a, 5)[:-1], c(lo), np.linspace(b, b0, 5)[1:]])


def build_deform():
    """DEFORM: 名字, 参考运动体, 组, 材质, 面, fn(mats, state)->世界坐标顶点"""
    ap = lambda M, v: v@M[:3, :3].T+M[:3, 3]
    def spring(M, s): return ap(M['damper_lo'], spring_mesh(s['damper'])[0])
    DEFORM.append(dict(name='螺旋弹簧', body='damper_lo', group='damper', mat='spring', f=spring_mesh(S.D0)[1], fn=spring))
    for nm, c, d, b0, grp in (('下球头防尘套', H['LBJ'], L_STUD, 'lca', 'arm'), ('上球头防尘套', H['UBJ'], U_STUD, 'uca', 'arm'), ('拉杆球头防尘套', H['TO'], T_STUD, 'tierod', 'steer')):
        pf = BOOT if b0 != 'tierod' else [(r-1.8 if i in (0, 1, 2, 3) else r-1.0 if i in (15, 16) else r, h, w) for i, (r, h, w) in enumerate(BOOT)]
        v, F, w = blend_mesh(pf, c, d, None); v, F = orient(v, F)
        DEFORM.append(dict(name=nm, body=b0, group=grp, mat='rubber', f=F, fn=lambda M, s, v=v, w=w, b0=b0: ap(M[b0], v)*(1-w[:, None])+ap(M['knuckle'], v)*w[:, None]))
    TI = H['TI']; rk = np.array([TI[0], 0, TI[2]]); y0, y1, n = 318., 486., 9; out, inn = [(25.2, y0, 0), (27.6, y0+1, 0), (27.6, y0+10, 0)], []
    for k in range(n):
        u = k/(n-1); y = y0+18+(y1-y0-36)*u; r = 30.5-15*u; w = np.clip((y-345)/(y1-14-345), 0, 1); w = w*w*(3-2*w); dy = (y1-y0-36)/(n-1)*.5
        w2 = np.clip((y+dy-345)/(y1-14-345), 0, 1); w2 = w2*w2*(3-2*w2); out += [(r, y, w)]+([(r-5.2, y+dy, w2)] if k < n-1 else []); inn += [(r-1.8, y, w)]+([(r-7, y+dy, w2)] if k < n-1 else [])
    out += [(11.5, y1-12, 1), (11.5, y1, 1), (7.7, y1, 1), (7.7, y1-11, 1)]; inn = inn[::-1]+[(25.2, y0+12, 0)]
    v, F, w = blend_mesh(out+inn, rk, Y, None, 36); v, F = orient(v, F); e = unit(H['TO']-TI)
    # 远端与拉杆同轴
    q = v-TI; hh = q@Y; radial = q-np.outer(hh, Y); Bt = np.column_stack([X, e, np.cross(X, e)]); vt = TI+np.outer(hh, e)+np.outer(radial@X, X)+np.outer(radial@Z, unit(np.cross(X, e)))
    v1 = v*(1-w[:, None])+vt*w[:, None]
    DEFORM.append(dict(name='转向机波纹套', body='chassis', group='steer', mat='rubber', f=F, fn=lambda M, s: v*(1-w[:, None])+ap(M['tierod'], vt)*w[:, None]))
    I = np.eye(4); hf = tube(hose_path(I), 5.2, 14)[1]
    DEFORM.append(dict(name='制动软管', body='chassis', group='brake', mat='rubber', f=hf, fn=lambda M, s: tube(hose_path(M['knuckle']), 5.2, 14)[0]))
    ta = unit([-.35, -1, -.25]); tb = unit([-.45, 1, -.35])
    add('软管接头外', 'knuckle', 'brake', 'zinc', join(lathe([(0, -16), (5, -16), (5, -2), (7.4, -2, .5), (7.4, 12, 1), (5.6, 12), (5.6, 0), (0, 0)], HOSE_A, ta, 24), hexa(HOSE_A-ta*9, ta, 14, 8)))
    add('软管接头内', 'chassis', 'brake', 'zinc', join(lathe([(0, -26), (5, -26), (5, -2), (7.4, -2, .5), (7.4, 12, 1), (5.6, 12), (5.6, 0), (0, 0)], HOSE_B, tb, 24), hexa(HOSE_B-tb*10, tb, 15, 9)))


def build_chassis():
    ax = {'l': al, 'u': au}; fr = np.array([128., 0, 236])
    def ears(p, c, a, root, hl, r, wall=4.2):
        ds = []
        for s in (-1, 1):
            o = c+a*s*(hl+5.7+wall); q = p-o; h = q@a; pl = q-np.outer(h, a); b = root-c; b = b-(b@a)*a
            ds.append(combine([cone(pl, np.zeros(3), b, r, r*1.35), np.abs(h)-wall], 1.2))
        return np.minimum(*ds)
    tub = lambda p, a, b, w, t, rd=9: beam(p, a, b, w, t, Y, rd, 8)
    def f(p):
        d = rbox(p, (-18, 284, 178), (262, 30, 33), rd=9)
        d = smax(d, -rbox(p, (-18, 284, 178), (400, 25.5, 28.5), rd=6), 1)                 # 方管中空
        P1, P2, P3 = (186, 288, 205), (122, 338, 418), (78, 356, 580); Q1, Q2, Q3 = (-206, 288, 205), (-166, 338, 412), (-128, 356, 580)
        fr_ = smin(tub(p, P1, P2, 22, 15), tub(p, P2, P3, 22, 15), 20); re = smin(tub(p, Q1, Q2, 22, 15), tub(p, Q2, Q3, 22, 15), 20)
        tw = smin(fr_, re, 8)
        ring = cyl(p, DT, da, 50, -11, 11, 3)
        tw = smin(tw, sunion([beam(p, P3, DT+X*34-Y*18, 20, 12, (0, -.5, 1), 6, 4), beam(p, Q3, DT-X*34-Y*18, 20, 12, (0, -.5, 1), 6, 4)], 14), 26)
        tw = smin(tw, ring, 18)
        # 背板与加强筋
        c0 = np.array([-22, 332, 430]); Rb = np.column_stack([X, unit([0, 70, 380]), np.cross(X, unit([0, 70, 380]))])
        web = rbox(p, c0, (212, 196, 5), Rb, 3); q = (p-c0)@Rb
        hole = np.minimum(np.minimum(combine([np.abs(q[:, 0])-62, np.abs(q[:, 1]+62)-62], 26), combine([np.abs(q[:, 0])-50, np.abs(q[:, 1]-76)-42], 22)), 1e3)
        zz = np.clip((p[:, 2]-205)/(580-205), -.1, 1.1); xf = 186-108*zz; xr = -206+78*zz; web = smax(web, np.maximum(p[:, 0]-xf, xr-p[:, 0]), 2); web = smax(web, -hole, 4); rim = combine([np.abs(hole)-5, np.abs(q[:, 2])-9.5], 3); web = smin(web, rim, 6)
        tw = smin(tw, web, 14); tw = smin(tw, beam(p, (110, 344, 452), (-155, 344, 446), 12, 11, Y, 5), 10)
        d = smin(d, tw, 14)
        d = smin(d, ears(p, LF, al, LF+np.array([0, -52, 2]), 27, 18), 5); d = smin(d, ears(p, LR, al, LR+np.array([0, -52, 2]), 27, 18), 5)
        d = smin(d, ears(p, UF, au, UF+np.array([0, -52, -4]), 25, 15), 5); d = smin(d, ears(p, UR, au, UR+np.array([0, -52, -4]), 25, 15), 5)
        # 转向机抱箍
        d = smin(d, smin(cyl(p, fr+Y*284, Y, 30, -14, 14, 2), rbox(p, (128, 284, 214), (30, 14, 12), rd=3), 4), 6)
        # 软管支架
        d = smin(d, beam(p, (-196, 312, 322), HOSE_B+np.array([6, -14, 5]), 13, 2.5, X, 1.5, 0), 6)
        # 让位：衬套、弹簧上座、通孔
        for c, a, r, hl in ((LF, al, 32, 32.6), (LR, al, 32, 32.6), (UF, au, 27, 30.6), (UR, au, 27, 30.6)): d = smax(d, -cyl(p, c, a, r, -hl, hl, 2), 1.5); d = np.maximum(d, -cyl(p, c, a, 7.2 if r > 30 else 6.2, -90, 90, .1))
        d = smax(d, -cyl(p, DT, -da, 60, 22, 130, 3), 2); d = np.maximum(d, -cyl(p, DT, da, 31.2, -60, 60, .1)); d = np.maximum(d, -cyl(p, fr, Y, 21.2, 150, 300, .1)); d = np.maximum(d, -cyl(p, fr, Y, 25.2, 300, 420, .1))
        return d
    add('副车架塔座', 'chassis', 'chassis', 'chassis', sdf_mesh(f, (-300, 236, 130), (262, 520, 676), 2.0, 110000, 'chassis'))
    B = basis(da); bs = []
    for k in range(3):
        a = PI/2+k*2*PI/3+PI/6; r = B[:, 0]*np.cos(a)*40.5+B[:, 1]*np.sin(a)*40.5; bs.append(bolt(DT+r+da*11, -da, 7, 30))
    bs += [bolt(np.array([128+s*23, 284, 236+30]) if 0 else np.array([128+s*36., 284, 227]), -Z, 8, 20) for s in ()]
    add('上支座螺栓', 'chassis', 'chassis', 'zinc', join(*bs))
    # K&C 试验台托盘
    PARTS.append(dict(name='试验台托盘', body='pad', group='pad', mat='pad', n=None, sharp=35, **dict(zip('vf', join(prism([(-150, -130), (150, -130), (150, 130), (-150, 130)], (0, 760, 0), Z, -14, 0, ch=2), lathe([(0, -230), (30, -230, 2), (30, -14), (0, -14)], (0, 760, 0), Z, 48), lathe([(30, -22), (56, -22, 3), (56, -14), (30, -14)], (0, 760, 0), Z, 48))))))
    add('试验台油缸', 'chassis', 'pad', 'steel_black', lathe([(31, -318), (90, -318), (90, -304, 3), (47, -304, 5), (47, -122, 3), (31, -122, 1)], (0, 760, 0), Z, 56))


def build_all():
    import time
    for fn in (build_lca, build_uca): fn()
    lug = build_knuckle(); build_hub(lug); build_wheel(); build_tire(); build_tierod(); build_damper(); build_deform(); build_chassis()
    return PARTS, DEFORM


def tire_low(travel):
    """接地高度：轮胎外廓最低点"""
    s = S.solve(travel); n = s['spindle']; y = np.linspace(-96, 96, 97); rr = R_TIRE-2.2*(y/80)**2-np.where(abs(y) > 80, 8.5*(np.maximum(abs(y)-80, 0)/16)**1.9, 0)
    return float(np.min(s['WC'][2]+y*n[2]-rr*np.sqrt(1-n[2]**2)))
