"""齿形和变形公式的唯一来源（只用 numpy）。web/src/core.js 里有同一套 deform() 的 JS 版，web/test.mjs 会比对。

柔轮上一点没变形时在 (r, a)。波发生器长轴转到 theta 后：
  中线径向位移  w =  w0·cos2u        （u = a - theta）
  中线切向位移  v = -w0/2·sin2u      （中线不伸长的条件）
  法线偏转      b =  1.5·w0/rm·sin2u
刚轮的齿槽不套公式：让柔轮的一颗齿走完整圈，它扫过的地方再加一点间隙，就是齿槽。这样一定不穿模。
"""
import json
import math
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(os.path.join(HERE, "..", "params.json"), encoding="utf-8"))
ZF, ZC, W0, RM = P["zf"], P["zc"], P["w0"], P["rm"]
TAU = 2 * math.pi


def deform(r, a, theta, amp=1.0):
    """返回 (x, y)。r / a / theta 可以是数组；amp 是压扁的程度（0 = 还是圆的）。"""
    u = 2 * (a - theta)
    w, v, b = W0 * amp * np.cos(u), -W0 * amp / 2 * np.sin(u), 1.5 * W0 * amp / RM * np.sin(u)
    t = r - RM
    er, et = RM + w + t * np.cos(b), v + t * np.sin(b)
    return er * np.cos(a) - et * np.sin(a), er * np.sin(a) + et * np.cos(a)


def flex_half(n_flank=7, n_tip=5):
    """柔轮一颗齿的右半边：[(r, 半厚)]，从齿根到齿顶中点。"""
    f = P["flex"]
    ta = math.tan(math.radians(f["alpha_deg"]))
    hw = lambda r: f["half"] - (r - f["pitch"]) * ta * 0.55 - max(0, r - f["pitch"]) ** 2 * 0.12
    rr = f["tip_round"]
    rs = np.linspace(f["root"], f["tip"] - rr, n_flank)
    pts = [(r, hw(r)) for r in rs]
    h1 = pts[-1][1]
    for k in range(1, n_tip + 1):
        q = k / n_tip * math.pi / 2
        pts.append((f["tip"] - rr + rr * math.sin(q), h1 - rr * (1 - math.cos(q))))
    pts.append((f["tip"], 0.0))
    return pts


def circ_half(n=15):
    """刚轮一个齿槽的半宽角：[(r, 半角)]，r 从刚轮齿顶到槽底。包络算出来的。"""
    c = P["circ"]
    half = flex_half(40, 24)
    r = np.array([p[0] for p in half])
    h = np.array([p[1] for p in half])
    a = h / r
    # 0 号齿对着 0 号槽。刚轮不动，柔轮本体转 psi = -theta·(zc-zf)/zf；theta 走 ±90° 就是进出这个槽的全程
    th = np.linspace(-math.pi / 2, math.pi / 2, 4001)[:, None]
    psi = -th * (ZC - ZF) / ZF
    lo, hi = c["tip"], c["root"]
    grid = np.linspace(lo, hi, 400)
    need = np.zeros_like(grid)
    for sgn in (1, -1):
        x, y = deform(r[None, :], sgn * a[None, :] + psi, th)
        R, A = np.hypot(x, y).ravel(), np.abs(np.arctan2(y, x)).ravel()
        k = np.round((R - lo) / (hi - lo) * 399).astype(int)
        ok = (k >= 0) & (k < 400) & (A < TAU / ZC * 0.9)
        np.maximum.at(need, k[ok], A[ok])
    need = np.maximum.accumulate(need[::-1])[::-1]          # 槽口不能比槽底窄
    top = P["flex"]["tip"] + W0                              # 柔轮齿顶能到的最高点，再往上只是留空
    rs = np.concatenate([np.linspace(lo, top - 0.32, n - 5), top - 0.32 * (1 - np.linspace(0, 1, 6)[1:]) ** 1.6])
    out = []
    for i, q in enumerate(rs):                              # 取相邻一小段里的最大值，折线也不会切进齿里
        q0, q1 = rs[max(0, i - 1)], rs[min(len(rs) - 1, i + 1)]
        mid = np.linspace(0, 1, 9)
        s0 = float(np.interp(q, grid, need))
        bulge = 0.0
        for a_, b_ in ((q0, q), (q, q1)):
            if b_ > a_:
                line = np.interp(a_, grid, need) * (1 - mid) + np.interp(b_, grid, need) * mid
                bulge = max(bulge, float((np.interp(a_ + (b_ - a_) * mid, grid, need) - line).max()))
        out.append((float(q), s0 + bulge + c["clearance"] / q))
    for i in range(len(out) - 2, -1, -1):                   # 越往槽底越窄，不留倒扣（不然插不进去）
        out[i] = (out[i][0], max(out[i][1], out[i + 1][1] + 3e-5))
    return out


def flex_outline():
    """整圈柔轮外轮廓（没变形）：[(r, a)]，逆时针。"""
    half = flex_half(4, 4)
    tooth = [(r, -h / r) for r, h in half[:-1]] + [(half[-1][0], 0.0)] + [(r, h / r) for r, h in half[:-1]][::-1]
    out = []
    for i in range(ZF):
        c = TAU * i / ZF
        out += [(r, c + a) for r, a in tooth]
        out.append((P["flex"]["root"], c + TAU / ZF / 2))
    return out


def circ_outline():
    """整圈刚轮内轮廓：[(r, a)]，逆时针。"""
    half = circ_half()
    root = P["circ"]["root"]
    slot = [(r, -s) for r, s in half] + [(root, -half[-1][1] * 0.9), (root, half[-1][1] * 0.9)] + [(r, s) for r, s in half][::-1]
    out = []
    for i in range(ZC):
        c = TAU * i / ZC
        out += [(r, c + a) for r, a in slot]
        out.append((P["circ"]["tip"], c + TAU / ZC / 2))
    return out


def gaps(theta=0.0):
    """每颗柔轮齿离刚轮齿槽侧面最近的距离（切向，mm）；没伸进齿槽的记 inf。"""
    half = flex_half(24, 12)
    r = np.array([p[0] for p in half]); a = np.array([p[1] for p in half]) / r
    ch = circ_half(60)
    cr = np.array([q[0] for q in ch]); cs = np.array([q[1] for q in ch])
    psi = -theta * (ZC - ZF) / ZF
    res = []
    for i in range(ZF):
        best = np.inf
        for sgn in (1, -1):
            x, y = deform(r, TAU * i / ZF + sgn * a + psi, theta)
            R, A = np.hypot(x, y), np.arctan2(y, x)
            m0 = math.atan2(y[-1], x[-1])
            k = np.round(m0 / (TAU / ZC))
            d = np.angle(np.exp(1j * (A - k * TAU / ZC)))
            m = (R > cr[0]) & (R < cr[-1])
            if m.any():
                best = min(best, float(((np.interp(R[m], cr, cs) - np.abs(d[m])) * R[m]).min()))
        res.append(best)
    return np.array(res)


if __name__ == "__main__":
    ch = circ_half()
    print("槽半宽 mm (r: 半宽, 刚轮齿剩余厚度)")
    for r, s in ch:
        print(f"  {r:.2f}: {s*r:.3f}  {(TAU/ZC-2*s)*r:.3f}")
    print("柔轮半齿", [(round(r, 2), round(h, 3)) for r, h in flex_half()])
    g = gaps(0.0)
    print("间隙", np.round(g[:16], 3))
    allg = np.concatenate([gaps(t) for t in np.linspace(0, math.pi, 40)])
    fin = allg[np.isfinite(allg)]
    print("最小间隙", fin.min(), "伸进槽里的比例", np.isfinite(g).mean(), "间隙<0.05 比例", (allg < 0.05).mean(), "<0.03", (allg < .03).mean())
