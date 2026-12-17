# -*- coding: utf-8 -*-
"""建模工具：车削体、螺栓、有向距离场(SDF)铸锻件网格化。只依赖 numpy + Blender。单位 mm。"""
import numpy as np, bpy
PI = np.pi


def unit(v):
    v = np.asarray(v, float); return v / np.linalg.norm(v)


def basis(axis, ref=(1, 0, 0)):
    """以 axis 为第三列的正交基"""
    e3 = unit(axis); ref = np.asarray(ref, float)
    if abs(e3 @ ref) > .95: ref = np.array([0, 1., 0])
    e1 = unit(ref - (ref @ e3) * e3)
    return np.column_stack([e1, np.cross(e3, e1), e3])


# ---------------- 车削 ----------------
def fillet(pts, seg=4):
    """pts: (r, s[, 圆角])，闭合轮廓，逐角倒圆"""
    P = [(p[0], p[1], p[2] if len(p) > 2 else 0) for p in pts]; n = len(P); out = []
    for i in range(n):
        a, b, c = (np.array(P[j % n][:2], float) for j in (i-1, i, i+1)); r = P[i][2]
        if r <= 0: out.append(b); continue
        u, v = a-b, c-b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u, v = u/lu, v/lv
        ang = np.arccos(np.clip(u@v, -1, 1))
        if ang > PI-.02: out.append(b); continue
        t = min(r/np.tan(ang/2), .49*lu, .49*lv); r = t*np.tan(ang/2)
        cen = b + unit(u+v)*r/np.sin(ang/2); p0, p1 = b+u*t-cen, b+v*t-cen
        a0 = np.arctan2(p0[1], p0[0]); d = (np.arctan2(p1[1], p1[0])-a0+PI) % (2*PI)-PI
        out += [cen+r*np.array([np.cos(a0+d*k/seg), np.sin(a0+d*k/seg)]) for k in range(seg+1)]
    return np.array(out)


def lathe(pts, o, axis, seg=48, ref=(1, 0, 0), rounded=True, a0=0.0):
    P = fillet(pts) if rounded else np.array([p[:2] for p in pts], float)
    B = basis(axis, ref); o = np.asarray(o, float); n = len(P)
    verts, idx = [], np.zeros((n, seg), int)
    th = a0 + np.arange(seg)*2*PI/seg
    for i, (r, s) in enumerate(P):
        if r < 1e-6:
            idx[i] = len(verts); verts.append(o + B[:, 2]*s)
        else:
            idx[i] = np.arange(seg)+len(verts)
            verts += list(o + np.outer(np.cos(th)*r, B[:, 0]) + np.outer(np.sin(th)*r, B[:, 1]) + B[:, 2]*s)
    F = []
    for i in range(n):
        j = (i+1) % n
        for k in range(seg):
            l = (k+1) % seg
            q = [idx[i, k], idx[i, l], idx[j, l], idx[j, k]]
            q = [q[m] for m in range(4) if q[m] != q[m-1]]
            if len(set(q)) >= 3: F.append(tuple(q))
    return orient(np.array(verts), F)


def volume(v, F):
    s = 0.
    for f in F:
        for k in range(1, len(f)-1): s += np.dot(v[f[0]], np.cross(v[f[k]], v[f[k+1]]))
    return s/6


def orient(v, F):
    c = v.mean(0)
    return (v, [tuple(f[::-1]) for f in F]) if volume(v-c, F) < 0 else (v, F)


def join(*ms):
    V, F, o = [], [], 0
    for v, f in ms:
        V.append(np.asarray(v)); F += [tuple(int(i)+o for i in q) for q in f]; o += len(v)
    return np.vstack(V), F


def prism(poly, o, axis, h0, h1, ref=(1, 0, 0), ch=0.0):
    """多边形柱，ch 为两端倒角"""
    B = basis(axis, ref); poly = np.asarray(poly, float); n = len(poly); c = poly.mean(0); R = np.linalg.norm(poly-c, axis=1).max()
    rings = [(h0, 1-ch/R), (h0+ch, 1), (h1-ch, 1), (h1, 1-ch/R)] if ch else [(h0, 1), (h1, 1)]
    V = [np.asarray(o)+B@np.array([*(c+(p-c)*k), h]) for h, k in rings for p in poly]
    F = [tuple(range(n))[::-1], tuple(range((len(rings)-1)*n, len(rings)*n))]
    for a in range(len(rings)-1):
        F += [(a*n+i, a*n+(i+1) % n, (a+1)*n+(i+1) % n, (a+1)*n+i) for i in range(n)]
    return orient(np.array(V), F)


def box(c, half, R=np.eye(3), ch=1.0):
    h = np.asarray(half, float)
    return prism([(-h[0], -h[1]), (h[0], -h[1]), (h[0], h[1]), (-h[0], h[1])], c, R[:, 2], -h[2], h[2], ref=R[:, 0], ch=ch)


def hexa(p, d, af, h, ch=.8, a0=.2):
    a = a0+np.arange(6)*PI/3; r = af/np.sqrt(3)
    return prism(np.c_[np.cos(a)*r, np.sin(a)*r], p, d, 0, h, ch=ch)


def bolt(p, d, size, L, tail=True):
    """p=头下支承面，d=杆身方向。法兰六角头 + 杆；tail=末端带法兰螺母"""
    p, d = np.asarray(p, float), unit(d); af, hh = size*1.5, size*.72; fr = size*1.05
    ms = [hexa(p-d*1.8, -d, af, hh),
          lathe([(0, 0), (fr, 0, .4), (fr, 1.4, .6), (size*.8, 2.6), (0, 2.6)], p, -d, 28),
          lathe([(0, -.5), (size/2, -.5), (size/2, L-1.2), (size/2-1.2, L), (0, L)], p, d, 24)]
    return join(*ms)


def nut(p, d, size, a0=.2):
    p, d = np.asarray(p, float), unit(d); fr = size*1.05
    return join(hexa(p+d*1.5, d, size*1.5, size*.8, a0=a0),
                lathe([(size*.45, 0), (fr, 0, .4), (fr, 1.4, .6), (size*.8, 2.6), (size*.45, 2.6)], p, d, 28))


def tube(path, r, seg=16, cap=True, radii=None):
    """沿折线扫掠圆管，平行移动标架"""
    P = np.asarray(path, float); n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    e = basis(T[0])[:, 0]; V = []; th = np.arange(seg)*2*PI/seg
    for i in range(n):
        e = unit(e-(e@T[i])*T[i]); b = np.cross(T[i], e); rr = r if radii is None else radii[i]
        V.append(P[i]+rr*(np.outer(np.cos(th), e)+np.outer(np.sin(th), b)))
    F = [(i*seg+k, i*seg+(k+1) % seg, (i+1)*seg+(k+1) % seg, (i+1)*seg+k) for i in range(n-1) for k in range(seg)]
    if cap: F += [tuple(range(seg))[::-1], tuple(range((n-1)*seg, n*seg))]
    return np.vstack(V), F


# ---------------- SDF ----------------
def length(*a): return np.sqrt(sum(x*x for x in a))
def smin(a, b, k):
    h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b)-h*h*k*.25
def smax(a, b, k): return -smin(-a, -b, k)
def sunion(ds, k):
    d = ds[0]
    for e in ds[1:]: d = smin(d, e, k)
    return d
def cone(p, a, b, ra, rb):
    """两端半径不同的胶囊"""
    a, b = np.asarray(a, float), np.asarray(b, float); ab = b-a; t = np.clip((p-a)@ab/(ab@ab), 0, 1)
    return np.linalg.norm(p-a-t[:, None]*ab, axis=1)-(ra+(rb-ra)*t)
def seg2(x, y, a, b, ra, rb):
    ax, ay = a; bx, by = b; dx, dy = bx-ax, by-ay; t = np.clip(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy), 0, 1)
    return length(x-ax-t*dx, y-ay-t*dy)-(ra+(rb-ra)*t)
def combine(qs, r):
    """若干单向距离求交并倒圆 r"""
    q = [x+r for x in qs]; m = q[0]
    for x in q[1:]: m = np.maximum(m, x)
    return np.sqrt(sum(np.maximum(x, 0)**2 for x in q))+np.minimum(m, 0)-r
def cyl(p, a, axis, r, h0, h1, rd=1.5):
    ax = unit(axis); q = p-np.asarray(a, float); s = q@ax; rr = np.linalg.norm(q-s[:, None]*ax, axis=1)
    return combine([rr-r, s-h1, h0-s], rd)
def rbox(p, c, half, R=np.eye(3), rd=4):
    q = np.abs((p-np.asarray(c, float))@R)-np.asarray(half, float); return combine([q[:, 0], q[:, 1], q[:, 2]], rd)
def beam(p, a, b, hw, ht, up, rd=5, ext=0):
    """矩形截面梁：a->b，hw 宽半、ht 厚半，up 为厚度方向"""
    a, b = np.asarray(a, float), np.asarray(b, float); e = unit(b-a); u = unit(np.asarray(up, float)-(np.asarray(up, float)@e)*e)
    return rbox(p, (a+b)/2, (np.linalg.norm(b-a)/2+ext, hw, ht), np.column_stack([e, np.cross(u, e), u]), rd)


def grad(f, p, e=.15):
    g = np.empty_like(p)
    for i in range(3):
        d = np.zeros(3); d[i] = e; g[:, i] = f(p+d)-f(p-d)
    return g/(2*e)


def sdf_mesh(f, lo, hi, h, tris=None, name='tmp'):
    """surface nets 提取等值面 -> Blender 精简 -> 回投到精确曲面。返回 verts, faces, normals"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); m = 3
    nc = np.ceil((hi-lo)/(h*m)).astype(int)+1; n = (nc-1)*m+1
    ax = [lo[i]+np.arange(nc[i])*h*m for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); C = np.concatenate([f(g) for g in np.array_split(G, max(1, len(G)//300000))]).reshape(nc)
    near = np.abs(C) < h*m*2.2; ci = [(np.arange(n[i])+m//2)//m for i in range(3)]; ix = np.ix_(*ci)
    D = C[ix].astype(np.float32); mask = near[ix]; I = np.argwhere(mask)
    vals = np.concatenate([f(lo+q*h) for q in np.array_split(I, max(1, len(I)//300000))]); D[mask] = vals
    ins = D < 0
    if ins[0].any() or ins[-1].any() or ins[:, 0].any() or ins[:, -1].any() or ins[:, :, 0].any() or ins[:, :, -1].any():
        raise ValueError(name+': SDF 包围盒太小')
    cnt = np.zeros(np.array(D.shape)-1, np.int8); cor = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    sl = lambda o, N: slice(o, N-1+o)
    for a, b, c in cor: cnt += ins[sl(a, n[0]), sl(b, n[1]), sl(c, n[2])]
    act = (cnt > 0) & (cnt < 8); cells = np.argwhere(act); vid = np.full(act.shape, -1, int); vid[act] = np.arange(len(cells))
    val = np.stack([D[cells[:, 0]+a, cells[:, 1]+b, cells[:, 2]+c] for a, b, c in cor], 1); acc = np.zeros((len(cells), 3)); w = np.zeros(len(cells))
    for i in range(8):
        for j in range(i+1, 8):
            if sum(abs(x-y) for x, y in zip(cor[i], cor[j])) != 1: continue
            x = (val[:, i] < 0) != (val[:, j] < 0); t = np.zeros(len(cells)); t[x] = val[x, i]/(val[x, i]-val[x, j])
            acc[x] += (np.array(cor[i])+t[:, None]*(np.array(cor[j])-np.array(cor[i])))[x]; w += x
    V = lo+(cells+acc/w[:, None])*h; Q = []
    for axn in range(3):
        u, v = (axn+1) % 3, (axn+2) % 3
        a = np.moveaxis(ins, axn, 0); e = np.argwhere(a[:-1] != a[1:]); rest = [i for i in range(3) if i != axn]
        E = np.zeros_like(e); E[:, axn] = e[:, 0]; E[:, rest[0]] = e[:, 1]; E[:, rest[1]] = e[:, 2]
        fl = ins[tuple(E.T)]; c4 = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)):
            c = E.copy(); c[:, u] -= du; c[:, v] -= dv; c4.append(vid[tuple(c.T)])
        q = np.stack(c4, 1); q[~fl] = q[~fl][:, ::-1]; Q.append(q)
    Q = np.vstack(Q)

    def project(p, it=3):
        for _ in range(it):
            d = f(p); g = grad(f, p); s = d/np.maximum((g*g).sum(1), .25); p = p-np.clip(s, -.6*h, .6*h)[:, None]*g
        return p
    V = project(V)
    F = Q
    if tris and len(Q)*2 > tris:
        me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], Q.tolist()); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = tris/(len(Q)*2); dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg).to_mesh()
        V = np.empty(len(ev.vertices)*3); ev.vertices.foreach_get('co', V); V = V.reshape(-1, 3); ev.calc_loop_triangles()
        F = np.empty(len(ev.loop_triangles)*3, int); ev.loop_triangles.foreach_get('vertices', F); F = F.reshape(-1, 3)
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); V = project(V, 2)
    N = grad(f, V, .25); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    return V, [tuple(map(int, q)) for q in F], N
