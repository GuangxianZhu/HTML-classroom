# 圆甲 O-35 -- geometry. Units: mm in "robot space": X lateral, -Y front, Z up.
# Every part is modelled where it sits inside the closed disc; joints move it.
import bpy, bmesh, math, random
from mathutils import Matrix, Vector
rnd = random.Random(35)
JOINT = {}      # name -> (parent, pivot Vector)
GEO = {}        # (joint, mat) -> [verts, faces]
PISTONS = []    # (jA, a, jB, b, nameA, nameB)
S = 1           # current side
PART_ZH = {}

def side(n): return n + ('_L' if S > 0 else '_R')
def P(x, y, z): return Vector((x*S, y, z))
def joint(name, parent, piv):
    JOINT[name] = (parent, Vector(piv))
    return name

def _axis(ax):
    if isinstance(ax, str):
        ax = {'x': (1,0,0), 'y': (0,1,0), 'z': (0,0,1)}[ax]
    return Vector((0,0,1)).rotation_difference(Vector(ax).normalized()).to_matrix().to_4x4()

def raw(j, mat, vs, fs):
    g = GEO.setdefault((j, mat), [[], []])
    o = len(g[0])
    if S < 0:
        g[0].extend([(-v[0], v[1], v[2]) for v in vs]); g[1].extend([tuple(o+i for i in reversed(f)) for f in fs])
    else:
        g[0].extend([tuple(v) for v in vs]); g[1].extend([tuple(o+i for i in f) for f in fs])

def add_bm(j, mat, bm, M=None):
    if M is not None: bm.transform(M)
    bm.verts.index_update()
    raw(j, mat, [v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces])
    bm.free()

def rotm(rot):
    if rot is None: return Matrix()
    return (Matrix.Rotation(math.radians(rot[2]),4,'Z') @ Matrix.Rotation(math.radians(rot[1]),4,'Y') @ Matrix.Rotation(math.radians(rot[0]),4,'X'))

def box(j, mat, c, s, b=1.0, rot=None, seg=2, taper=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x*s[0], v.co.y*s[1], v.co.z*s[2]))
        if taper and v.co.z*taper[2] > 0:
            v.co.x *= taper[0]; v.co.y *= taper[1]
    b = min(b, min(s)*0.45)
    if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
    add_bm(j, mat, bm, Matrix.Translation(c) @ rotm(rot))

def cyl(j, mat, c, r, h, ax='z', b=.8, seg=40, r2=None, rot=None):
    r2 = r if r2 is None else r2
    b = min(b, h*.4, min(r, r2)*.4)
    lathe(j, mat, [(0,-h/2),(r-b,-h/2),(r-b*.3,-h/2+b*.3),(r,-h/2+b),(r2,h/2-b),(r2-b*.3,h/2-b*.3),(r2-b,h/2),(0,h/2)], c, ax, seg)

def lathe(j, mat, prof, c, ax='z', seg=48, closed=False, arc=None):
    """prof: (r,h) list, outside when walked bottom->top."""
    vs, fs, rings = [], [], []
    a0, a1 = arc if arc else (0, 360)
    n = seg if not arc else seg+1
    for r, h in prof:
        if r < 1e-6 and not arc:
            rings.append([len(vs)]); vs.append(Vector((0,0,h)))
        else:
            row = []
            for i in range(n):
                a = math.radians(a0 + (a1-a0)*i/seg)
                row.append(len(vs)); vs.append(Vector((r*math.cos(a), r*math.sin(a), h)))
            rings.append(row)
    pr = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for A, B in pr:
        m = seg
        for i in range(m):
            k = (i+1) % n
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: fs.append((A[0], B[k], B[i]))
            elif len(B) == 1: fs.append((A[i], A[k], B[0]))
            else: fs.append((A[i], A[k], B[k], B[i]))
    if arc and closed:
        fs.append([r[0] for r in rings]); fs.append([r[-1] for r in reversed(rings)])
    M = Matrix.Translation(c) @ _axis(ax)
    raw(j, mat, [M @ v for v in vs], fs)

def ring(j, mat, c, ro, ri, h, ax='z', b=.6, seg=48):
    lathe(j, mat, [(ri,-h/2),(ro-b,-h/2),(ro,-h/2+b),(ro,h/2-b),(ro-b,h/2),(ri,h/2)], c, ax, seg, closed=True)

def prism(j, mat, poly, plane, w0, w1, b=1.0, seg=2):
    bm = bmesh.new()
    def mk(p, w):
        return {'xz': (p[0], w, p[1]), 'yz': (w, p[0], p[1]), 'xy': (p[0], p[1], w)}[plane]
    vv = [bm.verts.new(mk(p, w0)) for p in poly]
    f = bm.faces.new(vv)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    d = Vector(mk((0,0), w1)) - Vector(mk((0,0), w0))
    bmesh.ops.translate(bm, verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)], vec=d)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
    add_bm(j, mat, bm)

def bolt(j, c, ax='y', r=2.0, h=1.4, mat='steel'):
    c = Vector(c); a = _axis(ax) @ Vector((0,0,1))
    cyl(j, mat, c, r, h, ax, b=.35, seg=20)
    cyl(j, 'dark', c + a*(h/2), r*.55, .5, ax, b=.05, seg=6)
    cyl(j, 'dark', c - a*(h/2), r*.55, .5, ax, b=.05, seg=6)

def bolts(j, pts, ax='y', r=1.8, mat='steel'):
    for p in pts: bolt(j, p, ax, r, mat=mat)

def gear(j, mat, c, r, w, n, ax='x', bore=.35):
    pts = []
    for i in range(n):
        for f, rr in ((-.30, .86), (-.16, 1.0), (.16, 1.0), (.30, .86)):
            a = 2*math.pi*(i+f)/n; pts.append((r*rr*math.cos(a), r*rr*math.sin(a)))
    m = len(pts); ri = r*bore; vs = []; fs = []
    for h in (-w/2, w/2):
        vs += [Vector((x, y, h)) for x, y in pts]
        vs += [Vector((ri*math.cos(math.atan2(y, x)), ri*math.sin(math.atan2(y, x)), h)) for x, y in pts]
    for i in range(m):
        k = (i+1) % m
        fs += [(i, k, 2*m+k, 2*m+i), (m+k, m+i, 3*m+i, 3*m+k), (k, i, m+i, m+k), (2*m+i, 2*m+k, 3*m+k, 3*m+i)]
    M = Matrix.Translation(c) @ _axis(ax)
    raw(j, mat, [M @ v for v in vs], fs)
    ring(j, 'steel', c, r*.5, ri*.8, w*1.35, ax, b=.4, seg=28)

def tube(j, mat, pts, r, seg=10, sub=6):
    pts = [Vector(p) for p in pts]; Q = []
    n = len(pts)
    for i in range(n-1):
        p0, p1, p2, p3 = pts[max(i-1,0)], pts[i], pts[i+1], pts[min(i+2,n-1)]
        for s in range(sub):
            t = s/sub
            Q.append(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
    Q.append(pts[-1]); vs = []; fs = []
    up = Vector((.31,.87,.38)); 
    for i, q in enumerate(Q):
        d = (Q[min(i+1,len(Q)-1)] - Q[max(i-1,0)]).normalized()
        a = d.cross(up).normalized(); b = d.cross(a); up = -d.cross(a).cross(d).normalized() if False else up
        for k in range(seg):
            t = 2*math.pi*k/seg; vs.append(q + a*(r*math.cos(t)) + b*(r*math.sin(t)))
    for i in range(len(Q)-1):
        for k in range(seg):
            fs.append((i*seg+k, i*seg+(k+1)%seg, (i+1)*seg+(k+1)%seg, (i+1)*seg+k))
    fs.append(tuple(range(seg))); fs.append(tuple((len(Q)-1)*seg+k for k in reversed(range(seg))))
    raw(j, mat, vs, fs)

def spring(j, mat, c, r, h, turns, wire, ax='z'):
    M = Matrix.Translation(c) @ _axis(ax); pts = []
    for i in range(int(turns*12)+1):
        a = i*math.pi/6; pts.append(M @ Vector((r*math.cos(a), r*math.sin(a), -h/2+h*i/(turns*12))))
    tube(j, mat, pts, wire, seg=6, sub=1)

def fins(j, mat, c, s, n, along='z', t=.9):
    """stack of n thin plates filling box s"""
    k = 'xyz'.index(along)
    for i in range(n):
        cc = list(c); ss = list(s)
        cc[k] = c[k]-s[k]/2 + s[k]*(i+.5)/n; ss[k] = t
        box(j, mat, cc, ss, b=.2, seg=1)

def piston(jA, a, jB, b, r, la, lb, mat='gun'):
    i = len(PISTONS)
    na, nb = joint(f'pisA{i}', jA, a), joint(f'pisB{i}', jB, b)
    PISTONS.append((jA, Vector(a), jB, Vector(b), na, nb))
    global S; s0 = S; S = 1
    def L(j, piv, mat, prof, seg=24): lathe(j, mat, [(r_, h_) for r_, h_ in prof], piv, 'z', seg)
    L(na, a, mat, [(0,2),(r*1.05,2),(r*1.2,3),(r*1.2,6),(r,6.6),(r,la-4),(r*1.18,la-3.6),(r*1.18,la-.4),(r*1.05,la),(0,la)])
    ring(na, 'copper', Vector(a)+Vector((0,0,la*.45)), r*1.12, r*.8, 2.2)
    cyl(na, 'dark', a, r*1.15, r*2.0, 'x', b=.5, seg=24)
    L(nb, b, 'steel', [(0,1),(r*.62,1),(r*.62,lb),(0,lb)])
    cyl(nb, 'dark', b, r*1.0, r*1.8, 'x', b=.5, seg=24)
    S = s0

def link(jA, a, jB, b, n=5, sec=32, r=4.2):
    """multi-stage telescopic arm: n nested tubes of length sec between a point on jA and a point on jB"""
    i = len(PISTONS); names = []; a, b = Vector(a), Vector(b)
    global S; s0 = S; S = 1
    for k in range(n):
        nm = joint(f'pisL{i}_{k}', jA, a); names.append(nm); rr = r-k*.62
        lathe(nm, 'steel' if k else 'gun', [(0,0),(rr-.3,0),(rr,.4),(rr,sec-3),(rr+.35,sec-2.6),(rr+.35,sec-.4),(rr,sec),(0,sec)], a, 'z', 20)
        if k == 0: cyl(nm, 'copper', a, r*1.2, r*1.7, 'x', b=.5, seg=24)
        if k == n-1: cyl(nm, 'copper', a+Vector((0,0,sec-1)), r*.75, r*1.3, 'x', b=.4, seg=24)
    S = s0
    PISTONS.append((jA, a, jB, b, names, sec))

# ---------- disc shells ----------
TOP = [(0,-48.2),(60,-48.1),(120,-47.6),(131.8,-47.2),(132,-46.5),(132.5,-46.5),(132.7,-47.15),(150,-46.1),(159,-44.6),(166,-41.2),(170.5,-36.2),(173.4,-29),(174.8,-20),(175,-8),
       (174.7,-6.6),(172.2,-6.2),(172.2,-3.2),(174.7,-2.8),(175,-1.6),(175,5.6),(176.3,6.4),(176.3,12.6),(175,13.4),(175,24),(173.6,28.4),(171,30.2)]
TOPM = ['white']*3+['dark']*3+['white']*8+['dark','led','dark','graph','graph','rubber','rubber','rubber','graph','graph','graph']
TOPI = [(167.5,30.2),(169.6,20),(169.6,-20),(168,-30),(163.6,-36.8),(157,-40.4),(148,-42),(120,-43),(0,-43.8)]
BOT = [(0,43.2),(150,43.2),(160,42.2),(166.5,39),(169.5,34),(170,31)]
BOTI = [(165.5,31),(164.5,35),(158,38.4),(150,39.2),(0,39.4)]

def offset_poly(poly, d):
    n = len(poly); A = sum(poly[i][0]*poly[(i+1)%n][1]-poly[(i+1)%n][0]*poly[i][1] for i in range(n))
    if A < 0: poly = poly[::-1]
    out = []; L = []
    for i in range(n):
        p, q = Vector(poly[i]), Vector(poly[(i+1)%n]); e = (q-p).normalized(); nn = Vector((-e.y, e.x))
        L.append((p+nn*d, e))
    for i in range(n):
        (p, e), (q, f) = L[i-1], L[i]
        den = e.x*f.y-e.y*f.x
        if abs(den) < 1e-6: out.append(tuple(q)); continue
        t = ((q.x-p.x)*f.y-(q.y-p.y)*f.x)/den; out.append((p.x+e.x*t, p.y+e.y*t))
    return out

def mesh_obj(name, vs, fs):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); me.validate()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return o

def disc_solid(name, prof):
    seg = 180; vs = []; fs = []; rings = []
    for r, y in prof:
        if r < 1e-6: rings.append([len(vs)]); vs.append((0, y, 0)); continue
        rings.append(list(range(len(vs), len(vs)+seg)))
        vs += [(r*math.cos(2*math.pi*i/seg+.0031), y, r*math.sin(2*math.pi*i/seg+.0031)) for i in range(seg)]
    for A, B in zip(rings, rings[1:]+rings[:1]):
        for i in range(seg):
            k = (i+1) % seg
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: fs.append((A[0], B[i], B[k]))
            elif len(B) == 1: fs.append((A[i], B[0], A[k]))
            else: fs.append((A[i], B[i], B[k], A[k]))
    return mesh_obj(name, vs, fs)

def prism_obj(name, poly, y0, y1):
    n = len(poly)
    return mesh_obj(name, [(p[0], y0, p[1]) for p in poly]+[(p[0], y1, p[1]) for p in poly],
        [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]+[(i, i+n, (i+1)%n+n, (i+1)%n) for i in range(n)])

def circ(cx, cz, r, n=72): return [(cx+r*math.cos(2*math.pi*i/n), cz+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def rrect(x0, x1, z0, z1, r=3):
    out = []
    for cx, cz, a in ((x1-r,z1-r,0),(x0+r,z1-r,90),(x0+r,z0+r,180),(x1-r,z0+r,270)):
        for i in range(5):
            t = math.radians(a+90*i/4); out.append((cx+r*math.cos(t), cz+r*math.sin(t)))
    return out

SOL = {}
def shell(j, poly, kind, cuts=(), grooves=(), gap=.45, bev=.55):
    if kind not in SOL: SOL[kind] = disc_solid('sol_'+kind, (TOP+TOPI) if kind == 'top' else (BOT+BOTI))
    base = SOL[kind]
    o = base.copy(); o.data = base.data.copy(); bpy.context.scene.collection.objects.link(o)
    tmp = []
    def boo(poly, y0, y1, op):
        c = prism_obj('cut', poly, y0, y1); tmp.append(c)
        m = o.modifiers.new('b', 'BOOLEAN'); m.object = c; m.operation = op; m.solver = 'EXACT'
    boo(offset_poly(poly, gap), -90, 90, 'INTERSECT')
    for c in cuts: boo(c, -90, 90, 'DIFFERENCE')
    for g, y0, y1 in grooves: boo(g, y0, y1, 'DIFFERENCE')
    m = o.modifiers.new('bev', 'BEVEL'); m.width = bev; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(42); m.harden_normals = False
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    prof = TOP if kind == 'top' else BOT
    mats = TOPM if kind == 'top' else ['graph']*(len(BOT)-1)
    groups = {}
    for f in me.polygons:
        c = f.center; r = math.hypot(c.x, c.z); n = f.normal
        best = (9, None)
        for i in range(len(prof)-1):
            a, b = Vector(prof[i]), Vector(prof[i+1]); p = Vector((r, c.y)); ab = b-a
            t = max(0, min(1, (p-a).dot(ab)/ab.length_squared)); d = (a+ab*t-p).length
            if d < best[0]:
                nn = Vector((ab.y, -ab.x)).normalized()   # outward in (r,y)
                if kind == 'bot': nn = -nn
                nr = (n.x*c.x+n.z*c.z)/max(r, 1e-6); best = (d, mats[i], abs(nn.x*nr+nn.y*n.y))
        mat = best[1] if best[0] < .5 and best[2] > .55 else 'shellin'
        groups.setdefault(mat, []).append(list(f.vertices))
    global S; s0 = S
    for mat, fs in groups.items():
        used = sorted({i for f in fs for i in f}); mp = {v: k for k, v in enumerate(used)}
        raw(j, mat, [me.vertices[i].co.copy() for i in used], [[mp[i] for i in f] for f in fs])
    S = s0
    for t in tmp+[o]: bpy.data.objects.remove(t)
    # inner stiffening ribs and screw bosses
    def inside(x, z, pl):
        c = False; n = len(pl)
        for i in range(n):
            (x1, z1), (x2, z2) = pl[i], pl[i-1]
            if (z1 > z) != (z2 > z) and x < (x2-x1)*(z-z1)/(z2-z1)+x1: c = not c
        return c
    ip = offset_poly(poly, 5); yy = -41.6 if kind == 'top' else 38.2; sg = 1 if kind == 'top' else -1
    x = 6
    while x < 160:
        z = -160
        while z < 165:
            ok = lambda X, Z: inside(X, Z, ip) and math.hypot(X, Z) < 146 and not any(inside(X, Z, offset_poly(c, -6)) for c in cuts)
            if ok(x, z):
                if ok(x+17, z): box(j, 'shellin', (x+8.5, yy, z), (17, 3.4, 1.2), b=.2, seg=1)
                if ok(x, z+17): box(j, 'shellin', (x, yy, z+8.5), (1.2, 3.4, 17), b=.2, seg=1)
            z += 17
        x += 17

def text(j, mat, s, size, c, y, rot=0, flip=False):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .06
    o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    M = Matrix.Translation((c[0]*S, y, c[1])) @ Matrix.Rotation(math.radians(rot)*S, 4, 'Y') @ Matrix.Rotation(math.radians(90), 4, 'X')
    if flip: M = M @ Matrix.Rotation(math.pi, 4, 'Y')
    vs = [M @ v.co for v in me.vertices]
    if S < 0: raw(j, mat, [(-v.x, v.y, v.z) for v in vs], [list(reversed(f.vertices)) for f in me.polygons])
    else: raw(j, mat, vs, [list(f.vertices) for f in me.polygons])
    bpy.data.objects.remove(o)

# ---------- assembly ----------
def build_center():
    joint('root', None, (0,0,0))
    # torso frame
    box('root', 'gun', (0,-17,16), (92,34,60), 3)
    box('root', 'gun', (0,-13,70), (102,46,42), 3)
    for z in (0, 14, 28): box('root', 'dark', (0,-34.6,z-10), (70,3,9), 1)
    for x in (-34,-20,20,34): cyl('root', 'copper', (x,-34.4,8), 1.8, 52, 'z')
    box('root', 'dark', (0,-36.5,70), (88,3,30), 1.2)
    fins('root', 'steel', (0,10.6,70), (86,3,34), 13, 'z')
    for s in (-1, 1):
        fins('root', 'dark', (s*47.5,-17,16), (6,28,46), 9, 'z')
        cyl('root', 'gun', (s*52,-3,62), 14, 10, 'x', 1.4); ring('root', 'copper', (s*57,-3,62), 13, 9, 3, 'x')
        cyl('root', 'steel', (s*56,-3,62), 7.5, 26, 'x', .6)
        tube('root', 'rubber', [(s*30,-37,56),(s*42,-36,40),(s*43,-34,18),(s*38,-33,-8)], 1.8)
        tube('root', 'copper', [(s*24,-37,56),(s*36,-36,38),(s*38.6,-34,14),(s*33,-33,-8)], 1.2)
        tube('root', 'rubber', [(s*14,4,46),(s*14.4,7,36),(s*14.4,5,16),(s*14,3,-6)], 1.7)
        cyl('root', 'gun', (s*18,-17,-16), 6.5, 16, 'z', 1); ring('root', 'copper', (s*18,-17,-23), 7.2, 5, 3, 'z')
        bolts('root', [(s*42,-37.5,88),(s*42,-37.5,54),(s*30,-34.5,-8)], 'y')
    box('root', 'gun', (0,3,16), (26,10,56), 2)
    for z in (-6, 6, 18, 30, 42): cyl('root', 'steel', (0,8,z), 5.2, 7, 'z', 1.2, 24)
    lathe('root', 'dark', [(35.5,-9),(35.5,4),(33,5.4),(29,5.4),(29,-9)], (0,-42,38), (0,-1,0), 72)
    cyl('root', 'dark', (0,-37,38), 30, 4, 'y', .6, 64)
    # waist / pelvis
    joint('pelvis', 'root', (0,-17,-26))
    for s in (-1, 1): cyl('pelvis', 'steel', (s*18,-17,5), 4.6, 72, 'z', .5, 28)
    box('pelvis', 'gun', (0,-17,-33), (40,30,16), 3)
    cyl('pelvis', 'dark', (0,-17,-20), 10.6, 10, 'z', 1.2); ring('pelvis', 'copper', (0,-17,-26.4), 14.5, 9, 2.4, 'z')
    prism('pelvis', 'graph', [(-12,-24),(12,-24),(13.6,-31),(7,-50),(-7,-50),(-13.6,-31)], 'xz', -38, -31, 1.4)
    box('pelvis', 'amber', (0,-38.4,-33), (12,1,2), .3); bolts('pelvis', [(-11,-38.4,-28),(11,-38.4,-28)], 'y', 1.5)
    prism('pelvis', 'gun', [(-14,-26),(14,-26),(9,-48),(-9,-48)], 'xz', -4, 1, 1.4)
    # LiDAR -> chest core
    joint('lidar', 'root', (0,-46,38))
    lathe('lidar', 'dark', [(0,-3),(33.4,-3),(33.4,2.6),(32,3.4),(29,3.6),(0,3.6)], (0,-46,38), (0,-1,0), 80)
    cyl('lidar', 'amber', (0,-51.4,38), 22, 4.4, 'y', .5, 64)
    ring('lidar', 'led', (0,-49.9,38), 31.2, 29.6, .8, 'y', .2, 80)
    joint('lidspin', 'lidar', (0,-52,38))
    cyl('lidspin', 'dark', (0,-51.6,38), 17, 3.6, 'y', .8, 48)
    for s in (-1, 1): cyl('lidspin', 'glass', (s*8,-51.4,55), 2, 3, 'z', .3, 32); cyl('lidspin', 'copper', (s*8,-51.4,52), 2.2, 3, 'z', .3, 32)
    joint('lidcap', 'lidar', (0,-55.6,38))
    lathe('lidcap', 'white', [(0,-1.6),(27.4,-1.6),(28.6,-.6),(28.6,1.6),(27,3.8),(23.5,4.7),(0,5.2)], (0,-55.6,38), (0,-1,0), 80)
    ring('lidcap', 'copper', (0,-60.2,38), 17, 15.8, .6, 'y', .15, 64); cyl('lidcap', 'led', (0,-60.7,38), 2, .5, 'y', .1, 24)
    for i in range(3):
        a = math.radians(30+120*i); cyl('lidcap', 'steel', (25*math.cos(a),-50,38+25*math.sin(a)), 1.5, 10, 'y', .2, 16)
    # backpack = dust bin
    joint('pack', 'root', (0,30,74))
    box('pack', 'smoke', (0,26,73), (112,22,44), 3); box('pack', 'gun', (0,26,52), (100,18,6), 1.5)
    fins('pack', 'filter', (0,26,73), (90,14,34), 26, 'x', 1.4)
    global S; S = 1
    shell('pack', [(-66,40),(66,40),(66,100),(-66,100)], 'bot', cuts=[rrect(-44,44,60,88,4)])
    fins('pack', 'dark', (0,40.6,74), (88,3,27), 8, 'z', 1.5)
    # head
    joint('neck', 'root', (0,-3,92)); cyl('neck', 'steel', (0,-3,96), 8, 46, 'z', .8); ring('neck', 'copper', (0,-3,96), 11, 7, 4, 'z')
    for s in (-1, 1): cyl('neck', 'gun', (s*11,4,95), 2.6, 42, 'z', .4, 20)
    joint('head', 'neck', (0,-3,102))
    H = 'head'
    # original head: a miniature disc helmet over an asymmetric three-lens sensor face
    lathe(H, 'white', [(0,0),(27.4,0),(28.8,1.2),(29,3.4),(28.2,7),(25.4,10.6),(20,13),(11,14.6),(0,15)], (0,-3,133), 'z', 72)
    ring(H, 'graph', (0,-3,131.4), 29.6, 20, 4, 'z', .9, 72); ring(H, 'led', (0,-3,134.2), 29.3, 28, .9, 'z', .2, 72)
    ring(H, 'dark', (0,-3,146.9), 11.6, 10.4, 1.4, 'z', .2, 48); cyl(H, 'graph', (0,-3,148.6), 5.4, 2.4, 'z', .7, 36)
    for a in (55, 90, 125): box(H, 'dark', (24*math.cos(math.radians(a)),-3+24*math.sin(math.radians(a)),143.4), (2.2,7,1.2), .3, rot=(0,0,a+90))
    prism(H, 'gun', [(-19,104),(19,104),(23,112),(23,131),(-23,131),(-23,112)], 'xz', -20, 11, 2.4)
    prism(H, 'graph', [(-20.5,107),(20.5,107),(21.5,129.6),(-21.5,129.6)], 'xz', -24.5, -18, 1.8)
    # lens cluster: one large, two small, deliberately off-centre
    for x, z, r in ((-6.6,118.4,8.6),(8.4,122.6,4.4),(12.4,113.2,3.2)):
        lathe(H, 'steel', [(r+1.9,-2),(r+1.9,2.2),(r+1.2,3),(r+.2,3),(r,-2)], (x,-25,z), (0,-1,0), 40, closed=True)
        cyl(H, 'dark', (x,-24.6,z), r+.1, 2.4, 'y', .2, 40); ring(H, 'eye', (x,-26.2,z), r*.86, r*.56, .8, 'y', .15, 40)
        cyl(H, 'eye', (x,-26.2,z), r*.24, .9, 'y', .1, 24)
        lathe(H, 'copper', [(r*1.0,0),(r*1.0,.7),(r*.88,.7),(r*.88,0)], (x,-26.4,z), (0,-1,0), 40, closed=True)
    for i in range(4): box(H, 'dark', (11.4-i*.2,-25,108.6-i*0+0) if i == 0 else (8.4+i*3,-24.9,108.8), (1.4,1.2,2.6), .2)
    prism(H, 'white', [(-24,104),(-15,101.5),(-15,112),(-24,113)], 'yz', -14, 14, 1.2)      # chin sill
    for s in (-1, 1):
        cyl(H, 'gun', (s*24,-1,119), 8.4, 5, 'x', 1); cyl(H, 'copper', (s*26.6,-1,119), 5, 1.6, 'x', .4); bolt(H, (s*27.6,-1,119), 'x', 2.4)
        tube(H, 'rubber', [(s*15,9,114),(s*14,13,109),(s*10,11.5,103)], 1.6)

def build_side(s):
    global S; S = s
    n = side
    # --- chest plate (top lid, centre) ---
    j = joint(n('chest'), 'root', P(58,-44,38))
    lid = circ(0, 38, 36.2)
    shell(j, [(0,-24),(48,-24),(62,-6),(62,70),(44,94),(0,94)], 'top', cuts=[lid],
          grooves=[([(50,-6),(51,-6),(51,30),(56,42),(56,43.4),(50,31)], -60, -46.9)])
    for z in (4, 10, 16, 22): box(j, 'dark', (55.6,-48,z-6), (5.4,.9,2.6), .4)
    cyl(j, 'graph', (13,-48.3,-13), 5.2, 1.2, 'y', .4, 40); ring(j, 'led', (13,-48.9,-13), 3.4, 2.8, .4, 'y', .1, 32)
    box(j, 'gun', (55,-40,38), (8,5,60), 1.4); cyl(j, 'steel', (58,-39,38), 2.6, 70, 'z', .4, 20)
    # --- collar (top lid, head end) ---
    j = joint(n('collar'), 'root', P(34,-44,94))
    shell(j, [(0,94),(44,94),(62,118),(92,200),(0,200)], 'top', grooves=[(rrect(14,50,146,147,.4), -60, -45.6)])
    fins(j, 'dark', (30,-48,107), (24,.9,10), 4, 'z', 1.4)
    cyl(j, 'steel', (26,-40,95), 2.4, 34, 'x', .3, 20)
    lathe(j, 'glass', [(174.6,-9),(175.8,-9),(175.8,9),(174.6,9)], (0,11,0), 'y', 24, closed=True, arc=(-86.5,-72)) if False else None
    # --- shoulder ---
    j = joint(n('shcar'), 'root', P(66,-3,62))
    cyl(j, 'steel', (52,-3,62), 5, 34, 'x', .4, 28); cyl(j, 'gun', (67.6,-3,62), 12, 6, 'x', 1.2); gear(j, 'copper', (72,-3,62), 11.6, 2.4, 22, 'x')
    prism(j, 'gun', [(66,72),(71,84),(83,91),(87,86),(75,74)], 'xz', -21, 6, 1.4)
    j = joint(n('pauldron'), n('shcar'), P(104,-20,82))
    shell(j, [(62,20),(62,70),(44,94),(62,118),(92,200),(200,200),(200,38)], 'top',
          grooves=[([(78,34),(79.2,34),(79.2,76),(64,95),(63,94.4),(78,75.6)], -60, -46.6), (rrect(110,150,62,63,.4), -60, -46)])
    text(j, 'graph', '35' if s > 0 else 'O-', 19, (97,70), -47.95)
    for z in (0, 5, 10): box(j, 'amber' if z == 5 else 'dark', (92,-48.0,40+z), (18,.9,2.2), .4)
    box(j, 'gun', (101,-38.4,99), (13,6,13), 1.4); box(j, 'gun', (97,-37.6,80), (16,6,22), 1.6); cyl(j, 'copper', (97,-33.6,80), 5, 3, 'y', .6)
    for a in (52,): 
        t = math.radians(a); box(j, 'shellin', (160*math.cos(t),-8,160*math.sin(t)), (14,40,2), .4, rot=(0,-a,0))
    j = joint(n('shoulder'), n('shcar'), P(82,-3,62))
    cyl(j, 'gun', (84,-3,62), 14, 11, 'x', 1.4); cyl(j, 'dark', (88,-3,62), 6, 18, 'x', 1); bolt(j, (97.4,-3,62), 'x', 5, 2)
    prism(j, 'gun', [(-14,62),(-10,73),(4,73),(8,62),(7,40),(-13,40)], 'yz', 94.4, 98, 1)
    j = joint(n('uparm'), n('shoulder'), P(82,-3,40))
    ring(j, 'copper', (82,-3,40), 14.5, 7, 4, 'z'); cyl(j, 'steel', (82,-3,40.6), 7, 9, 'z', .6)
    prism(j, 'gun', [(68,36),(96,36),(98,20),(98,-10),(92,-16),(72,-16),(67,-8),(67,24)], 'xz', -28, 22, 2.2)
    box(j, 'graph', (82,-30.4,13), (24,5,38), 1.8); fins(j, 'dark', (82,-33.4,13), (16,2,24), 6, 'z', 1.8)
    box(j, 'dark', (65.6,-3,10), (4,30,30), 1); bolts(j, [(72,-33.4,28),(92,-33.4,28),(72,-33.4,-2),(92,-33.4,-2)], 'y')
    for y in (-26, 20): prism(j, 'gun', [(80,-6),(98,-4),(112,-22),(110,-36),(100,-39),(90,-32),(80,-18)], 'xz', y-2.6, y+2.6, 1)
    cyl(j, 'steel', (102,-3,-28), 5, 58, 'y', .6, 28)
    for y in (-30.6, 24.6): cyl(j, 'copper', (102,y,-28), 8.6, 3, 'y', .8)
    shell(j, [(66,-30),(102,-30),(102,100),(66,100)], 'bot', cuts=[rrect(74,94,-6,34,3)]); fins(j, 'dark', (84,40.4,14), (20,2,38), 8, 'z', 2)
    box(j, 'gun', (84,30,14), (18,14,30), 2)
    # --- forearm ---
    j = joint(n('elbow'), n('uparm'), P(102,-3,-28))
    cyl(j, 'gun', (102,-3,-28), 10.5, 40, 'y', 1.2); gear(j, 'copper', (102,-16,-28), 14, 4, 24, 'y')
    prism(j, 'gun', [(96,-36),(108,-39),(134,-26),(140,-12),(114,-12),(104,-18)], 'xz', -20, 14, 1.8)
    j = joint(n('foreroll'), n('elbow'), P(126,-3,-10))
    ring(j, 'copper', (126,-3,-10), 15, 8, 4, 'z')
    prism(j, 'gun', [(110,-8),(142,-8),(147,4),(147,34),(140,58),(112,58),(107,34),(107,4)], 'xz', -26, 22, 2.4)
    for x in (112, 141): cyl(j, 'steel', (x,-28,24), 2.6, 56, 'z', .4, 20); cyl(j, 'dark', (x,-28,12), 4, 28, 'z', .6, 20)
    box(j, 'dark', (126.5,-28,26), (18,5,44), 1.4); fins(j, 'copper', (126.5,-31,26), (14,2,36), 12, 'z', 1.2)
    fins(j, 'dark', (126,24,22), (30,5,48), 9, 'z', 2)
    tube(j, 'rubber', [(108,-24,-4),(104.6,-20,12),(104.6,-10,34),(110,-6,56)], 2); tube(j, 'copper', [(108,-18,-4),(104.6,-13,12),(104.6,-3,34),(110,0,56)], 1.2)
    j = joint(n('shield'), n('foreroll'), P(126,-40,0))
    shell(j, [(102,25.2),(200,38),(200,-70),(102,-51.5)], 'top', grooves=[([(80,14),(140,20),(140,21),(80,15.2)], -60, -46.6), ([(80,-34),(80,-35.2),(140,-46),(140,-45)], -60, -46.6)])
    box(j, 'gun', (126,-36,0), (24,8,30), 2); cyl(j, 'steel', (126,-34,0), 5, 10, 'y', .8)
    fins(j, 'dark', (112,-48,-8), (10,.9,26), 5, 'z', 2.4)
    j = joint(n('armpl'), n('uparm'), P(82,-42,0))
    shell(j, [(62,20),(102,25.2),(102,-26),(62,-26)], 'top'); box(j, 'amber', (92,-48.0,-3), (2.4,1.2,26), .4); fins(j, 'dark', (76,-48,-3), (12,.9,22), 4, 'z', 2.2)
    j = joint(n('forepl'), n('foreroll'), P(134,36,10))
    shell(j, [(102,-50),(200,-50),(200,200),(102,200)], 'bot', cuts=[rrect(114.5,141.5,24,230,3), rrect(112,140,-34,14,4)])
    fins(j, 'dark', (126,40,-10), (28,2.4,48), 7, 'x', 1.6)
    j = joint(n('forext'), n('foreroll'), P(126,-3,56))
    for x in (117, 135): cyl(j, 'steel', (x,-3,31.5), 4, 75, 'z', .4, 24)
    box(j, 'gun', (124,-3,66), (30,30,9), 2); ring(j, 'copper', (121,-3,72), 11, 5, 3.5, 'z')
    prism(j, 'gun', [(16,62),(34,62),(38,74),(38,82),(30,82),(16,70)], 'yz', 120, 136, 1.4)
    j = joint(n('hand'), n('forext'), P(121,-3,75))
    cyl(j, 'dark', (121,-3,76), 7, 8, 'z', 1.2)
    box(j, 'gun', (122,-3,85.2), (13,34,14.4), 2.2); box(j, 'graph', (128.4,-3,86), (3,28,13), 1.2); bolts(j, [(130.2,-12,86),(130.2,6,86)], 'x', 1.8)
    for k, y in enumerate((-15,-3,9)):
        f1 = joint(n(f'fa{k}'), n('hand'), P(125,y,94)); f2 = joint(n(f'fb{k}'), f1, P(125,y,109))
        cyl(f1, 'copper', (125,y,94), 3.6, 9.4, 'y', .5, 20); box(f1, 'gun', (125,y,101.5), (7.4,8.6,13), 1.5); box(f1, 'graph', (129,y,101.5), (1.8,7,10), .6)
        cyl(f2, 'copper', (125,y,109), 3.2, 9, 'y', .5, 20); box(f2, 'gun', (125,y,116), (6.6,8,13), 1.8, taper=(.75,.85,1)); box(f2, 'rubber', (121.6,y,117), (1.6,6,8), .6)
    t1 = joint(n('ta'), n('hand'), P(116,-20,84)); cyl(t1, 'copper', (116,-22.6,84), 3, 6, 'z', .6, 20); box(t1, 'gun', (116,-26.6,87), (8,12,8), 1.6)
    t2 = joint(n('tb'), t1, P(116,-30,88)); cyl(t2, 'copper', (116,-30,88), 3.2, 8, 'x', .5, 20); box(t2, 'gun', (116,-32,94), (7,7,14), 1.6)
    # side brush -> spinning blade
    j = joint(n('brmount'), n('forext'), P(128,34,72))
    prism(j, 'gun', [(118,68),(138,68),(138,96),(133,101),(123,101),(118,96)], 'xz', 30, 37.5, 1.4); cyl(j, 'dark', (128,38.6,88), 10.5, 4, 'y', .8, 40); cyl(j, 'gun', (128,28.6,88), 8, 5, 'y', .8, 32)
    j = joint(n('brush'), n('brmount'), P(128,44,88))
    cyl(j, 'graph', (128,43.6,88), 11, 6, 'y', 1.2, 48); cyl(j, 'copper', (128,46.6,88), 5.6, 1.4, 'y', .4, 32); bolt(j, (128,47.4,88), 'y', 2.4, .8)
    for i in range(3):
        a = 2*math.pi*i/3+.5; ca, sa = math.cos(a), math.sin(a)
        def Q(r, w): return (128+ca*r-sa*w, 88+sa*r+ca*w)
        prism(j, 'steel', [Q(8,-6),Q(22,-10),Q(40,-10),Q(54,-3),Q(61,7),Q(47,2.5),Q(32,1.5),Q(18,4),Q(8,6)], 'xz', 44.4, 46.2, .8, 1); prism(j, 'copper', [Q(14,-5),Q(24,-7),Q(36,-6.6),Q(30,-2.6),Q(16,-1)], 'xz', 44.1, 46.6, .3, 1)
        prism(j, 'rubber', [Q(9,-2.6),Q(24,-3),Q(24,2),Q(9,2.6)], 'xz', 43.9, 47, .5, 1)
        for k in range(22):
            w = -3+6*rnd.random(); L = 54+7*rnd.random(); p0 = Q(22,w*.6); p1 = Q(L*.7, w*1.5+1); p2 = Q(L, w*2.6+3)
            y = 45.4+rnd.uniform(-.8,.8); tube(j, 'bristle', [(p0[0],y,p0[1]),(p1[0],y+.6,p1[1]),(p2[0],y+2.2,p2[1])], .28, seg=4, sub=3)
    # --- twin rollers -> cannons ---
    j = joint(n('cannon'), 'root', P(26,24,121))
    shell(j, [(0,100),(102,100),(102,200),(0,200)], 'bot', cuts=[rrect(27,96,106,136,4)])
    cyl(j, 'gun', (23.4,22,121), 7.6, 4, 'x', 1); ring(j, 'copper', (20.4,22,121), 6.4, 3, 2, 'x', .4); box(j, 'gun', (62,33,103.6), (70,8,4), 1); box(j, 'gun', (52,33,138.6), (50,8,3.6), 1)
    j2 = joint(n('roller'), n('cannon'), P(60,22,121))
    cyl(j2, 'dark', (61,22,121), 9, 70, 'x', .8, 36)
    for k in range(6):
        pts = []; 
        for i in range(19):
            u = i/18; a = 2*math.pi*k/6+u*2.2; pts.append((29+u*64, a))
        vs, fs = [], []; hw = .11
        for x, a in pts:
            for r, da in ((8.6,-hw),(15.4,-hw*.5),(15.4,hw*.5),(8.6,hw)): vs.append(Vector((x, 22+r*math.sin(a+da), 121+r*math.cos(a+da))))
        for i in range(18):
            for q in range(3): fs.append((i*4+q, i*4+q+1, i*4+q+5, i*4+q+4))
        fs += [(0,3,2,1), (72,73,74,75)]
        raw(j2, 'rubber' if k % 2 else 'copper', vs, fs)
    j3 = joint(n('muzzle'), n('cannon'), P(60,22,121))
    lathe(j3, 'steel', [(4.4,-30),(7,-30),(7,30),(8.2,31),(8.2,35.5),(7,36.5),(4.4,36.5)], (60,22,121), 'x', 36, closed=True)
    cyl(j3, 'amber', (90,22,121), 4.2, 3, 'x', .2, 24)
    # --- hip skirt ---
    j = joint(n('skirt'), 'pelvis', P(64,-38,-58))
    shell(j, [(62,-26),(102,-26),(102,-51.5),(200,-70),(200,-200),(78,-200),(62,-138)], 'top', grooves=[([(74,-60),(120,-69),(120,-70.2),(75.2,-61.2),(75.2,-120),(74,-120)], -60, -46.4)])
    cyl(j, 'steel', (65,-39,-80), 2.8, 60, 'z', .4, 20); box(j, 'gun', (72,-38,-80), (12,6,40), 1.4)
    fins(j, 'dark', (88,-48,-80), (16,.9,18), 5, 'z', 2.0)
    # --- leg ---
    j = joint(n('hip'), 'pelvis', P(38,-17,-30))
    cyl(j, 'gun', (43,-17,-30), 13, 25, 'x', 1.6); cyl(j, 'steel', (24,-17,-30), 5.4, 16, 'x', .5, 28); cyl(j, 'copper', (57.4,-17,-30), 9.5, 3, 'x', .8); bolt(j, (59.4,-17,-30), 'x', 4.4, 1.6)
    prism(j, 'gun', [(-32,-36),(-2,-36),(0,-52),(0,-88),(-6,-96),(-28,-96),(-34,-86),(-34,-48)], 'yz', 19, 57, 2.4)
    box(j, 'dark', (38,-35,-68), (26,4,42), 1.2); fins(j, 'steel', (38,-37,-68), (18,1.6,32), 8, 'z', 1.6)
    for x in (17.6, 58.4): box(j, 'graph', (x,-17,-68), (3,22,36), 1.2); bolts(j, [(x,-24,-56),(x,-10,-80)], 'x')
    j = joint(n('thighpl'), n('hip'), P(38,-42,-70))
    shell(j, [(0,-24),(48,-24),(62,-6),(62,-138),(50,-150),(0,-150)], 'top',
          grooves=[([(14,-40),(48,-40),(48,-41.2),(15.2,-41.2),(15.2,-84),(14,-84)], -60, -46.9)])
    box(j, 'gun', (38,-40,-70), (20,6,40), 1.6); fins(j, 'dark', (40,-48,-96), (22,.9,14), 4, 'z', 1.8)
    j = joint(n('thighext'), n('hip'), P(38,-17,-96))
    for x in (28, 48): cyl(j, 'steel', (x,-17,-76), 5, 86, 'z', .5, 28); ring(j, 'copper', (x,-17,-101), 6.6, 4.6, 3, 'z', .4, 28)
    prism(j, 'gun', [(-30,-108),(-4,-108),(8,-128),(14,-140),(8,-151),(-4,-152),(-16,-146),(-30,-126)], 'yz', 18, 25, 1.4)
    prism(j, 'gun', [(-30,-108),(-4,-108),(8,-128),(14,-140),(8,-151),(-4,-152),(-16,-146),(-30,-126)], 'yz', 51, 58, 1.4)
    box(j, 'gun', (38,-19,-116), (34,20,16), 2)
    for x in (15.6, 60.4): cyl(j, 'copper', (x,2,-140), 9, 3.4, 'x', .8); bolt(j, (x+(1.8 if x > 38 else -1.8),2,-140), 'x', 4, 1.4)
    j = joint(n('kneecap'), n('thighext'), P(34,-40,-158))
    shell(j, [(0,-150),(50,-150),(62,-138),(78,-200),(0,-200)], 'top', gap=.5)
    box(j, 'gun', (34,-37,-158), (26,6,8), 1.4); box(j, 'amber', (36,-22,-171.4), (18,2,1.4), .4, rot=(0,-12,0))
    j = joint(n('knee'), n('thighext'), P(38,2,-140))
    cyl(j, 'gun', (38,2,-140), 12, 25, 'x', 1.4); gear(j, 'copper', (28,2,-140), 14.5, 3.4, 26, 'x'); gear(j, 'copper', (48,2,-140), 14.5, 3.4, 26, 'x')
    prism(j, 'gun', [(6,-134),(28,-134),(34,-124),(34,-100),(6,-100)], 'yz', 26.4, 49.6, 1.6)
    prism(j, 'gun', [(4,-104),(34,-104),(35,-98),(35,-88),(28,-78),(8,-78),(4,-88)], 'yz', 19, 57, 2)
    box(j, 'dark', (38,4.4,-91), (28,3,20), 1); fins(j, 'steel', (38,3.2,-91), (20,1.4,16), 5, 'z', 1.5)
    for x in (18, 58): box(j, 'graph', (x,20,-91), (2.4,20,20), 1); bolts(j, [(x,13,-86),(x,27,-96)], 'x', 1.6)
    j = joint(n('shinpl'), n('knee'), P(36,38,-100))
    shell(j, [(0,-7),(66,-7),(66,-200),(0,-200)], 'bot', cuts=[rrect(12,54,-78,-40,4)], grooves=[(rrect(12,54,-128,-126.8,.4), 42.2, 60), (rrect(12,54,-90,-88.8,.4), 42.2, 60)])
    fins(j, 'dark', (33,41,-59), (42,2.4,36), 7, 'z', 2.2); box(j, 'gun', (36,37.6,-100), (24,2.4,44), .8); box(j, 'amber', (33,43.4,-109), (16,.9,2), .3)
    j = joint(n('shinext'), n('knee'), P(38,20,-78))
    for x in (28, 48): cyl(j, 'steel', (x,20,-85), 5, 84, 'z', .5, 28); ring(j, 'copper', (x,20,-74), 6.6, 4.6, 3, 'z', .4, 28)
    box(j, 'gun', (38,20,-48), (36,20,10), 2)
    for x in (22, 54): prism(j, 'gun', [(10,-50),(32,-50),(34,-30),(30,-17),(18,-17),(12,-30)], 'yz', x-3, x+3, 1)
    j = joint(n('ankle'), n('shinext'), P(38,24,-26))
    cyl(j, 'gun', (38,24,-26), 9, 25, 'x', 1); 
    for x in (26.6, 49.4): cyl(j, 'copper', (x,24,-26), 7, 2, 'x', .5)
    prism(j, 'gun', [(14.6,-12),(14.6,44),(17,45),(25,14),(26,-6),(22,-12)], 'yz', 28.4, 47.6, 2)
    for x0, x1 in ((16.5,37.2),(38.8,59.5)):
        prism(j, 'graph', [(4,12),(4,46),(10,48),(18,40),(21,13)], 'yz', x0, x1, 2)
        prism(j, 'rubber', [(3.2,12),(3.2,46),(6,47),(6,12)], 'yz', x0+1, x1-1, .8, 1)
    for x0, x1 in ((18,26.6),(49.4,58)): prism(j, 'graph', [(4,-14),(4,10.6),(20,10.6),(18,-14)], 'yz', x0, x1, 1.6); prism(j, 'rubber', [(3.2,-13),(3.2,10),(6,10),(6,-13)], 'yz', x0+1, x1-1, .6, 1)
    j = joint(n('heel'), n('ankle'), P(38,9,-16))
    cyl(j, 'copper', (38,9,-16), 4, 21, 'x', .6, 24); prism(j, 'gun', [(4.6,-18),(4.6,8),(8,10),(12.6,-10),(12,-18)], 'yz', 28.4, 47.6, 1.4)
    j = joint(n('footpl'), n('ankle'), P(36,36,-14))
    shell(j, [(0,-7),(66,-7),(66,40),(0,40)], 'bot', cuts=[rrect(22,46,2,22,3)]); fins(j, 'dark', (34,41,12), (22,2,18), 4, 'z', 2)
    # wheel pod
    j = joint(n('pod'), n('knee'), P(70,24,-85))
    shell(j, [(66,-30),(102,-30),(102,-50),(200,-50),(200,-200),(66,-200)], 'bot', cuts=[rrect(86.5,113.5,-121,-49.5 if False else -52,4)])
    box(j, 'gun', (76,20,-85), (16,30,46), 2.4); cyl(j, 'dark', (84,20,-85), 16, 6, 'x', 1); 
    prism(j, 'gun', [(10,-108),(30,-108),(34,-96),(34,-70),(30,-56),(10,-56),(4,-70),(4,-96)], 'yz', 117, 122, 1.2)
    w = joint(n('wheel'), n('pod'), P(100,20,-85))
    lathe(w, 'rubber', [(22,-10),(29,-11),(31,-9.6),(32,-7),(32,7),(31,9.6),(29,11),(22,10)], (100,20,-85), 'x', 72, closed=True)
    for i in range(36):
        a = math.radians(i*10); box(w, 'rubber', (100+(3.6 if i % 2 else -3.6),20+32*math.sin(a),-85+32*math.cos(a)), (9,2.4,1.6), .3, rot=(-i*10,0,0), seg=1)
    ring(w, 'graph', (100,20,-85), 22.4, 17, 18, 'x', 1.4, 60); cyl(w, 'copper', (100,20,-85), 7, 20, 'x', 1, 32)
    for i in range(6):
        a = math.radians(i*60); box(w, 'graph', (100,20+12.4*math.sin(a),-85+12.4*math.cos(a)), (12,4.6,12), 1, rot=(-i*60,0,0))
    # telescopic arms that carry the big shells while they are out of the way
    link(n('shcar'), P(79,-19,90), n('pauldron'), P(101,-33,100), n=6, sec=27.5, r=3.9)
    link('root', P(51,-27,2), n('skirt'), P(84,-37.5,-36), sec=36, r=3.6)
    link(n('forext'), P(136,8,68), n('brmount'), P(136,28,87), n=4, sec=26, r=2.6)
    # pistons
    piston(n('hip'), P(62,-26,-50), n('thighext'), P(63,-22,-122), 3.6, 60, 66)
    piston(n('uparm'), P(98,-36,14), n('elbow'), P(115,-36,-25), 2.2, 28, 26)
    piston(n('knee'), P(31,9,-84), n('shinext'), P(31,9.5,-46), 2.6, 34, 38); piston(n('knee'), P(45,9,-84), n('shinext'), P(45,9.5,-46), 2.6, 34, 38)
    S = 1

def finalize(mats, coll):
    objs = {}
    order = []
    def visit(n):
        if n in order: return
        if JOINT[n][0]: visit(JOINT[n][0])
        order.append(n)
    for n in JOINT: visit(n)
    for n in order:
        par, piv = JOINT[n]
        e = bpy.data.objects.new('J_'+n, None); e.empty_display_size = .008; coll.objects.link(e)
        e.rotation_mode = 'QUATERNION'
        if par: e.parent = objs[par]; e.location = (piv-JOINT[par][1])*.001
        objs[n] = e
    tri = 0
    for (j, m), (vs, fs) in GEO.items():
        me = bpy.data.meshes.new(f'{j}.{m}'); p = JOINT[j][1]
        me.from_pydata([((v[0]-p.x)*.001, (v[1]-p.y)*.001, (v[2]-p.z)*.001) for v in vs], [], fs); me.validate(verbose=False)
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
        me.materials.append(mats[m])
        o = bpy.data.objects.new(f'{j}.{m}', me); coll.objects.link(o); o.parent = objs[j]
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60
        tri += sum(len(f)-2 for f in fs)
    print('joints', len(order), 'meshes', len(GEO), 'tris', tri)
    return objs, order

def build(mats, coll):
    build_center(); build_side(1); build_side(-1)
    for o in list(SOL.values()): bpy.data.objects.remove(o)
    SOL.clear()
    return finalize(mats, coll)
