# 生成 spec/物性.json：二氧化碳的物性表，和“二氧化碳 + IPA 什么时候分成两层”的表。
# 只在要换物性时才跑：pip install CoolProp numpy，然后 python src/dry/物性.py
#   二氧化碳：CoolProp（开源，Span-Wagner 方程，和 NIST 物性网页同一套公式）
#   混合物：Peng-Robinson 状态方程，两个配对系数用下面的公开实验数据拟合，误差写进 json 的 check
import json, math, os
import numpy as np
import CoolProp.CoolProp as C
# 实验值：[温度 K, 液相里二氧化碳摩尔分数, 压力 kPa, 气相里二氧化碳摩尔分数]
# Lim, Jung, Yoo 2007, J. Chem. Eng. Data 52, 2405，取自 NIST ThermoML je700360n
EXP = [[323.15,.0585,1060,.9709],[323.15,.0884,1570,.9822],[323.15,.227,3790,.9876],[323.15,.343,5440,.9873],[323.15,.5167,7320,.9859],[323.15,.6845,8340,.984],[323.15,.8631,8970,.9754],[323.15,.9014,9080,.972],
       [333.15,.1026,2010,.9719],[333.15,.237,4370,.9818],[333.15,.3538,6160,.9826],[333.15,.4168,6950,.9805],[333.15,.5297,8050,.9794],[333.15,.595,8560,.9724],[333.15,.6647,8910,.9691],
       [343.15,.0807,1990,.9574],[343.15,.1864,4180,.9702],[343.15,.3584,6800,.9693],[343.15,.4933,8210,.9652],[343.15,.6364,9180,.9574],[343.15,.7209,9680,.9516],[343.15,.7702,9970,.9451],
       [353.15,.2226,5130,.9589],[353.15,.3219,6910,.9571],[353.15,.3949,7950,.9544],[353.15,.5155,9330,.9464],[353.15,.6124,10090,.9349],[353.15,.7358,10770,.9167]]
R, TC, PC, W = 8.314462, (304.13, 508.3), (7.3773e6, 4.764e6), (.22394, .66687)
S2 = math.sqrt(2)
def coef(T, k, l):
    a = [.45724 * R * R * TC[i] ** 2 / PC[i] * (1 + (.37464 + 1.54226 * W[i] - .26992 * W[i] ** 2) * (1 - math.sqrt(T / TC[i]))) ** 2 for i in (0, 1)]
    b = [.0778 * R * TC[i] / PC[i] for i in (0, 1)]
    return a[0], a[1], math.sqrt(a[0] * a[1]) * (1 - k), b[0], b[1], (b[0] + b[1]) / 2 * (1 - l)
def lnphi(T, P, x, c, liq):
    a11, a22, a12, b11, b22, b12 = c; y = 1 - x; RT = R * T
    a = x * x * a11 + 2 * x * y * a12 + y * y * a22; b = x * x * b11 + 2 * x * y * b12 + y * y * b22
    A, B = a * P / RT ** 2, b * P / RT
    r = np.roots([1, B - 1, A - 3 * B * B - 2 * B, -A * B + B * B + B ** 3]); r = r[abs(r.imag) < 1e-9].real; r = r[r > B]
    Z = r.min() if liq else r.max(); o = []
    for p, q in (((x * a11 + y * a12), 2 * (x * b11 + y * b12) - b), ((x * a12 + y * a22), 2 * (x * b12 + y * b22) - b)):
        o.append(q / b * (Z - 1) - math.log(Z - B) - A / (2 * S2 * B) * (2 * p / a - q / b) * math.log((Z + (1 + S2) * B) / (Z + (1 - S2) * B)))
    return o
def split(T, P, c, n=1500, x=None, y=None):            # 返回两相里二氧化碳的摩尔分数；混成一相时返回 None
    K = [PC[i] / P * math.exp(5.373 * (1 + W[i]) * (1 - TC[i] / T)) for i in (0, 1)]
    if x is None:
        if not (K[0] > 1 > K[1]): x, y = .5, .98
        else: x = (1 - K[1]) / (K[0] - K[1]); y = K[0] * x
        x, y = min(max(x, .01), .9), min(max(y, .02), .995)
    for _ in range(n):
        L, V = lnphi(T, P, x, c, True), lnphi(T, P, y, c, False); k = [math.exp(L[i] - V[i]) for i in (0, 1)]
        if abs(k[0] - k[1]) < 1e-3: return None
        nx = (1 - k[1]) / (k[0] - k[1]); ny = k[0] * nx
        if not (0 < nx < 1 and 0 < ny < 1): return None
        d = abs(nx - x) + abs(ny - y); x, y = nx, ny
        if abs(x - y) < .02: return None
        if d < 1e-7: break
    return x, y
def err(k, l):
    e = [];
    for T, x, p, y in EXP:
        s = split(T, p * 1e3, coef(T, k, l), 300, x, y); e.append((s[0] - x, s[1] - y) if s else (.3, .1))
    return np.array(e)
best = min(((float((err(k, l)[:, 0] ** 2).mean() + 25 * (err(k, l)[:, 1] ** 2).mean()), k, l) for k in np.arange(.02, .15, .01) for l in np.arange(-.12, .06, .02)))
_, k, l = best; e = np.abs(err(k, l))
def pcm(T):                                             # 压力高过它，怎么配都混成一相
    c = coef(T, k, l); p, s = 4e6, None
    while p < 20e6:
        q = split(T, p, c, 3000, *(s or (None, None)))
        if q is None: break
        s, p = q, p + 5e4
    return p / 1e6
Ts = [float(t) for t in range(-20, 125, 5)]; Ps = [.1] + [round(.4 * i, 2) for i in range(1, 51)]
sat = [[t, round(C.PropsSI('P', 'T', t + 273.15, 'Q', 0, 'CO2') / 1e6, 4), round(C.PropsSI('D', 'T', t + 273.15, 'Q', 0, 'CO2')), round(C.PropsSI('D', 'T', t + 273.15, 'Q', 1, 'CO2'))] for t in [-50, -40, -30, -20, -10, 0, 5, 10, 15, 20, 23, 26, 28, 29, 30, 30.5, 30.9]]
sat.append([30.98, 7.3773, 468, 468])
psat = lambda t: np.interp(t, [s[0] for s in sat], [s[1] for s in sat])
crit = [[t, round(pcm(t + 273.15), 2)] for t in (35, 40, 50, 60, 70, 80, 90, 100, 110, 120)]
crit = [[s[0], s[1]] for s in sat] + crit
pc = lambda t: float(np.interp(t, [q[0] for q in crit], [q[1] for q in crit]))
rho, h, cp, tb, ys = [], [], [], [], []
for t in Ts:
    T = t + 273.15; c = coef(T, k, l); r = [[], [], [], [], []]; s = None
    for p in Ps:
        g = lambda o: C.PropsSI(o, 'T', T, 'P', p * 1e6, 'CO2'); d = g('D'); r[0].append(round(d, 1)); r[1].append(round(g('H') / 1e3, 1)); r[2].append(round(min(g('C') / 1e3, 12), 3))
        r[3].append(round(min(T / d * g('isobaric_expansion_coefficient'), .9) * 1e3, 3))          # T·(∂v/∂T)p，单位 kJ/kg 每 MPa
        q = split(T, p * 1e6, c) if p < pc(t) else None; r[4].append(round(1 - q[1], 4) if q else r[4][-1] if p > 1 else 1)   # 高过 crit 的格子沿用下面一格，网页里另外判断
    for a, b in zip((rho, h, cp, tb, ys), r): a.append(b)
out = {'_说明': '由 ../物性.py 生成，不要手改。T ℃，P MPa；rho 密度 kg/m³，h 焓 kJ/kg，cp kJ/(kg·K)，tb 压力变化带来的冷热 kJ/(kg·MPa)；ys 二氧化碳里最多溶多少 IPA（摩尔分数；压力高过 crit 时随便混，那些格子不用）；sat 纯二氧化碳的分界线 [℃, MPa, 液密度, 气密度]；crit 混着 IPA 时，压力要高过多少才一定不分层 [℃, MPa]',
       'check': {'k': round(float(k), 3), 'l': round(float(l), 3), 'n': len(EXP), 'dx': round(float(e[:, 0].mean()), 4), 'dy': round(float(e[:, 1].mean()), 4), 'exp': EXP},
       'T': Ts, 'P': Ps, 'sat': sat, 'crit': crit, 'rho': rho, 'h': h, 'cp': cp, 'tb': tb, 'ys': ys}
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'spec', '物性.json'), 'w', encoding='utf8').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(out['check']['k'], out['check']['l'], out['check']['dx'], out['check']['dy']); print(crit)
for t in (30, 40, 50, 60, 80, 100): print(t, ys[Ts.index(t)][::4])
