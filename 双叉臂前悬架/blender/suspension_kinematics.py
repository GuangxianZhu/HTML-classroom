# -*- coding: utf-8 -*-
"""双叉臂前悬架运动学（只依赖 numpy）。
坐标：X 向前，Y 向外（左前轮），Z 向上，地面 Z=0，单位 mm。
输入：轮心相对设计位置的垂向跳动量（上跳为正）。
解法：下叉臂转角 -> 下球头 -> 上球头(圆与球相交) -> 转向外球头(三球相交)
      -> 转向节刚体位姿；再对下叉臂转角做一维求根，使轮心高度等于目标值。
"""
import numpy as np

V = lambda *a: np.array(a, dtype=float)

# ---------- 硬点（设计位置） ----------
HP = dict(
    LCA_F=V(150, 355, 176), LCA_R=V(-190, 355, 176), LBJ=V(8, 700, 165),
    UCA_F=V(118, 405, 452), UCA_R=V(-162, 405, 444), UBJ=V(-24, 657, 470),
    TI=V(128, 372, 236), TO=V(128, 702, 235),
    DL=V(-25, 560, 208), DT=V(-25, 448, 640),
    WC=V(0, 760, 317),
)
CAMBER0 = -0.5   # 静态外倾角 deg
TOE0 = 0.05      # 静态前束 deg（正=前束）
TRAVEL = 80.0    # 跳动量 ±mm


def unit(v):
    return v / np.linalg.norm(v)


def rot(axis, a):
    """绕单位轴 axis 转 a 弧度"""
    x, y, z = axis
    c, s, t = np.cos(a), np.sin(a), 1 - np.cos(a)
    return np.array([[t*x*x+c, t*x*y-s*z, t*x*z+s*y],
                     [t*x*y+s*z, t*y*y+c, t*y*z-s*x],
                     [t*x*z-s*y, t*y*z+s*x, t*z*z+c]])


def spindle_dir(camber, toe):
    """车轴外指方向。负外倾=轮顶向内 -> 车轴外端朝下"""
    c, t = np.radians(camber), np.radians(toe)
    # 负外倾：轮顶向内倒，轮轴外端上翘
    return unit(V(np.sin(t) * np.cos(c), np.cos(t) * np.cos(c), -np.sin(c)))


def frame(a, b, c):
    e1 = unit(b - a)
    e3 = unit(np.cross(e1, c - a))
    return np.column_stack([e1, np.cross(e3, e1), e3])


def trilaterate(p1, r1, p2, r2, p3, r3, side):
    ex = unit(p2 - p1)
    i = ex @ (p3 - p1)
    ey = unit(p3 - p1 - i * ex)
    ez = np.cross(ex, ey)
    d, j = np.linalg.norm(p2 - p1), ey @ (p3 - p1)
    x = (r1*r1 - r2*r2 + d*d) / (2*d)
    y = (r1*r1 - r3*r3 + i*i + j*j) / (2*j) - i*x/j
    z2 = r1*r1 - x*x - y*y
    if z2 < 0:
        raise ValueError("转向节三角形无解")
    return p1 + x*ex + y*ey + side*np.sqrt(z2)*ez


class Suspension:
    def __init__(self, hp=None, camber0=CAMBER0, toe0=TOE0):
        h = self.h = {k: np.array(v, float) for k, v in (hp or HP).items()}
        self.al = unit(h['LCA_F'] - h['LCA_R'])
        self.au = unit(h['UCA_F'] - h['UCA_R'])
        d = lambda a, b: np.linalg.norm(h[a] - h[b])
        self.L_king, self.L_lt, self.L_ut, self.L_tie = d('LBJ', 'UBJ'), d('LBJ', 'TO'), d('UBJ', 'TO'), d('TI', 'TO')
        # 上球头绕上叉臂轴的圆
        r = h['UBJ'] - h['UCA_R']
        self.uc = h['UCA_R'] + self.au * (r @ self.au)
        self.ue1 = h['UBJ'] - self.uc
        self.ur = np.linalg.norm(self.ue1)
        self.ue1 = self.ue1 / self.ur
        self.ue2 = np.cross(self.au, self.ue1)
        # 三球相交的解支
        ex = unit(h['UBJ'] - h['LBJ'])
        t = h['TI'] - h['LBJ']
        ez = np.cross(ex, unit(t - (t @ ex) * ex))
        self.side = np.sign(ez @ (h['TO'] - h['LBJ']))
        self.F0 = frame(h['LBJ'], h['UBJ'], h['TO'])
        self.sp0 = spindle_dir(camber0, toe0)
        self.D0 = np.linalg.norm(h['DT'] - h['DL'])
        self._th = 0.0

    def at_theta(self, th):
        h = self.h
        RL = rot(self.al, th)
        lbj = h['LCA_R'] + RL @ (h['LBJ'] - h['LCA_R'])
        # |uc + r(e1 cos + e2 sin) - lbj| = L_king
        w = lbj - self.uc
        A, B = w @ self.ue1, w @ self.ue2
        C = (self.ur**2 + w @ w - self.L_king**2) / (2*self.ur)
        m = np.hypot(A, B)
        if abs(C) > m:
            raise ValueError("上球头无解")
        base, dl = np.arctan2(B, A), np.arccos(C / m)
        wrap = lambda a: (a + np.pi) % (2*np.pi) - np.pi
        phi = min((wrap(base + dl), wrap(base - dl)), key=abs)
        RU = rot(self.au, phi)
        ubj = h['UCA_R'] + RU @ (h['UBJ'] - h['UCA_R'])
        to = trilaterate(lbj, self.L_lt, ubj, self.L_ut, h['TI'], self.L_tie, self.side)
        RK = frame(lbj, ubj, to) @ self.F0.T
        wc = lbj + RK @ (h['WC'] - h['LBJ'])
        return dict(theta=th, phi=phi, RL=RL, RU=RU, RK=RK, LBJ=lbj, UBJ=ubj, TO=to, WC=wc)

    def solve(self, travel):
        """travel: 轮心垂向跳动 mm"""
        zt = self.h['WC'][2] + travel
        f = lambda th: self.at_theta(th)['WC'][2] - zt
        # 割线法，从线性估计出发
        arm = self.h['LBJ'][1] - self.h['LCA_F'][1]
        a, b = 0.0, (travel if abs(travel) > 1e-6 else 1e-3) / arm
        fa, fb = f(a), f(b)
        for _ in range(30):
            if abs(fb) < 1e-11 or fb == fa:
                break
            a, b, fa = b, b - fb*(b - a)/(fb - fa), fb
            fb = f(b)
        s = self.at_theta(b)
        h = self.h
        s['travel'] = travel
        s['DL'] = h['LCA_R'] + s['RL'] @ (h['DL'] - h['LCA_R'])
        s['damper'] = np.linalg.norm(h['DT'] - s['DL'])
        n = s['RK'] @ self.sp0
        s['spindle'] = n
        s['camber'] = -np.degrees(np.arcsin(n[2]))
        s['toe'] = np.degrees(np.arctan2(n[0], n[1]))
        k = s['UBJ'] - s['LBJ']
        s['kpi'] = np.degrees(np.arctan2(-k[1], k[2]))
        s['caster'] = np.degrees(np.arctan2(-k[0], k[2]))
        return s

    # 每个运动件的 4x4 世界矩阵；零件网格都按设计位置的世界坐标建模
    def matrices(self, s):
        h = self.h

        def M(R, p0, p1):
            m = np.eye(4)
            m[:3, :3] = R
            m[:3, 3] = p1 - R @ p0
            return m
        out = dict(chassis=np.eye(4),
                   lca=M(s['RL'], h['LCA_R'], h['LCA_R']),
                   uca=M(s['RU'], h['UCA_R'], h['UCA_R']),
                   knuckle=M(s['RK'], h['LBJ'], s['LBJ']))
        # 拉杆：轴线对准两球头，绕自身轴不滚转（以竖直方向为参考）
        def tie(a, b):
            e1 = unit(b - a)
            e3 = unit(V(0, 0, 1) - e1[2]*e1)
            return np.column_stack([e1, np.cross(e3, e1), e3])
        out['tierod'] = M(tie(h['TI'], s['TO']) @ tie(h['TI'], h['TO']).T, h['TI'], h['TI'])

        def dmp(a, b):
            e3 = unit(b - a)
            e1 = unit(V(1, 0, 0) - e3[0]*e3)
            return np.column_stack([e1, np.cross(e3, e1), e3])
        Rd = dmp(s['DL'], h['DT']) @ dmp(h['DL'], h['DT']).T
        out['damper_lo'] = M(Rd, h['DL'], s['DL'])
        out['damper_up'] = M(Rd, h['DT'], h['DT'])
        return out

    def rod_lengths(self, s):
        """由解出来的点重新量每根杆，用来验算"""
        h, n = self.h, np.linalg.norm
        return dict(LCA_F=n(s['LBJ']-h['LCA_F']), LCA_R=n(s['LBJ']-h['LCA_R']),
                    UCA_F=n(s['UBJ']-h['UCA_F']), UCA_R=n(s['UBJ']-h['UCA_R']),
                    KNUCKLE=n(s['UBJ']-s['LBJ']), STEER_ARM=n(s['TO']-s['LBJ']),
                    TIE=n(s['TO']-h['TI']))

    def roll_center(self, s, d=0.01):
        """由接地点瞬时速度求侧倾中心高度"""
        a, b = self.solve(s['travel']-d), self.solve(s['travel']+d)
        cp0 = V(self.h['WC'][0], self.h['WC'][1], 0)
        cp = lambda q: q['LBJ'] + q['RK'] @ (cp0 - self.h['LBJ'])
        v = cp(b) - cp(a)
        c = cp(s)
        return c[2] + c[1] * (-v[1] / v[2]) * -1 if v[2] else 0.0


if __name__ == '__main__':
    S = Suspension()
    L0 = S.rod_lengths(S.solve(0))
    print({k: round(v, 2) for k, v in L0.items()}, 'damper', round(S.D0, 1))
    print('travel camber   toe    caster  kpi   damper   dTrack  RCH  lca  uca')
    worst = 0
    for t in range(-80, 81, 20):
        s = S.solve(t)
        L = S.rod_lengths(s)
        worst = max(worst, max(abs(L[k]-L0[k]) for k in L))
        print(f"{t:5d} {s['camber']:7.3f} {s['toe']:7.3f} {s['caster']:6.2f} {s['kpi']:6.2f} {s['damper']:7.2f} "
              f"{s['WC'][1]-760:7.2f} {S.roll_center(s):7.1f} {np.degrees(s['theta']):6.1f} {np.degrees(s['phi']):6.1f}")
    print('最大杆长误差 mm:', worst)
