"""USB-C 母座 -> Lightning 公头 转接器：程序化建模。
用法: blender -b --factory-startup -P blender/build_adapter.py
输出: blender/adapter.blend  model/adapter.glb  model/routes.json
单位 1 = 1 mm。X = 长度方向(Lightning 尖端朝 +X)，Y = 宽，Z = 厚。
"""
import bpy, bmesh, json, math, os
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
os.makedirs(os.path.join(ROOT, 'model'), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 0.001
scene.unit_settings.length_unit = 'MILLIMETERS'

# ---------------------------------------------------------------- 材质
def mat(name, rgb, metal=0.0, rough=0.5, alpha=1.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Alpha'].default_value = alpha
    if coat and 'Coat Weight' in b.inputs:
        b.inputs['Coat Weight'].default_value = coat
    if alpha < 1:
        m.blend_method = 'BLEND'
    m.diffuse_color = (*rgb, alpha)
    return m

M = dict(
    alu     = mat('alu',     (.50, .51, .53), 1, .38),
    steel   = mat('steel',   (.62, .61, .59), 1, .24),
    can     = mat('can',     (.66, .65, .62), 1, .33),
    gold    = mat('gold',    (.95, .66, .27), 1, .22),
    nickel  = mat('nickel',  (.70, .68, .64), 1, .28),
    tin     = mat('tin',     (.72, .73, .74), 1, .36),
    lcp     = mat('lcp',     (.018, .018, .020), 0, .48),
    whitepc = mat('whitepc', (.80, .80, .79), 0, .38),
    mask    = mat('mask',    (.008, .055, .036), 0, .30, coat=.5),
    fr4     = mat('fr4',     (.42, .36, .17), 0, .7),
    copper  = mat('copper',  (.030, .165, .095), .25, .32),
    silk    = mat('silk',    (.82, .82, .78), 0, .6),
    epoxy   = mat('epoxy',   (.022, .022, .025), 0, .42),
    mark    = mat('mark',    (.42, .42, .42), 0, .6),
    mlcc    = mat('mlcc',    (.38, .25, .14), 0, .45),
    potting = mat('potting', (.78, .72, .58), 0, .30, .42),
    cable   = mat('cable',   (.75, .75, .74), 0, .55),
    frame   = mat('frame',   (.33, .34, .36), 1, .32),
    glass   = mat('glass',   (.006, .006, .008), 0, .06),
)

# ---------------------------------------------------------------- 几何工具
PARTS = {}
def obj_from_bm(bm, name, mats):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]):
        me.materials.append(M[m])
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    return o

def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o

def apply_mods(o):
    activate(o)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

def bevel(o, w, seg=2, angle=35):
    if w <= 0: return o
    m = o.modifiers.new('bev', 'BEVEL'); m.width = w; m.segments = seg
    m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle)
    m.use_clamp_overlap = True
    apply_mods(o); return o

def add(part, o):
    PARTS.setdefault(part, []).append(o); return o

def box(part, mt, c, s, b=0.0, seg=2, rotz=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=Vector(s), verts=bm.verts)
    if rotz: bmesh.ops.rotate(bm, cent=(0,0,0), matrix=Matrix.Rotation(rotz, 3, 'Z'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts)
    return add(part, bevel(obj_from_bm(bm, part, mt), b, seg))

def rrect(w, h, r, n=10):
    """YZ 平面圆角矩形轮廓"""
    r = min(r, w/2 - 1e-4, h/2 - 1e-4); pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n+1):
            a = math.radians(a0 + 90*i/n)
            pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
    return pts

def loft(part, mt, sections, cap0=True, cap1=True, b=0, seg=2):
    """sections: [(x, w, h, r, y, z)] 沿 X 放样"""
    bm = bmesh.new(); rings = []
    for s in sections:
        x, w, h, r = s[:4]; y, z = (s[4], s[5]) if len(s) > 4 else (0, 0)
        rings.append([bm.verts.new((x, p[0]+y, p[1]+z)) for p in rrect(w, h, r)])
    n = len(rings[0])
    for a, c in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i+1)%n], c[(i+1)%n], c[i]))
    if cap0: bm.faces.new(rings[0])
    if cap1: bm.faces.new(rings[-1])
    return add(part, bevel(obj_from_bm(bm, part, mt), b, seg))

def tube(part, mt, x0, x1, ow, oh, r, t, e=0.12):
    """两端开口、带倒角的薄壁管"""
    i = lambda d: (ow-2*t+2*d, oh-2*t+2*d, max(r-t+d, .05))
    o = lambda d: (ow-2*d, oh-2*d, max(r-d, .05))
    secs = [(x0+e, *o(0)), (x1-e, *o(0)), (x1-e*.3, *o(e*.3)), (x1, *o(e)),
            (x1, *i(0)), (x0, *i(0)), (x0, *o(e)), (x0+e*.3, *o(e*.3)), (x0+e, *o(0))]
    return loft(part, mt, secs, False, False)

def plate(part, mt, z0, z1, pts, b=0, seg=2):
    """XY 轮廓沿 Z 拉伸"""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(len(pts)):
        j = (i+1) % len(pts); bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    return add(part, bevel(obj_from_bm(bm, part, mt), b, seg))

def cyl(part, mt, c, r, h, axis='Z', n=24, b=0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=h)
    if axis == 'X': bmesh.ops.rotate(bm, cent=(0,0,0), matrix=Matrix.Rotation(math.pi/2, 3, 'Y'), verts=bm.verts)
    if axis == 'Y': bmesh.ops.rotate(bm, cent=(0,0,0), matrix=Matrix.Rotation(math.pi/2, 3, 'X'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts)
    return add(part, bevel(obj_from_bm(bm, part, mt), b))

def cut(target, *cutters):
    for c in cutters:
        m = target.modifiers.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'EXACT'
    apply_mods(target)
    for c in cutters:
        for l in PARTS.values():
            if c in l: l.remove(c)
        bpy.data.objects.remove(c, do_unlink=True)

def text(part, mt, s, c, size, flip=False, rot=0):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = 0.004; cu.resolution_u = 2
    o = bpy.data.objects.new('t', cu); scene.collection.objects.link(o)
    o.location = c; o.rotation_euler = (math.pi if flip else 0, 0, rot)
    activate(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    o.data.materials.clear(); o.data.materials.append(M[mt])
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return add(part, o)

def ribbon(part, mt, pts, w, z, h=0.02):
    """PCB 走线：折线条带，拐角处叠圆点"""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1-x0, y1-y0)
        box(part, mt, ((x0+x1)/2, (y0+y1)/2, z), (L, w, h), 0, rotz=math.atan2(y1-y0, x1-x0))
    for x, y in pts: cyl(part, mt, (x, y, z+.003), w/2, h, n=16)

# ---------------------------------------------------------------- 1 外壳
tube('shell', 'alu', -12.4, 10.6, 12.6, 6.8, 2.9, .85, .22)

# ---------------------------------------------------------------- 2 前盖（白色塑料，Lightning 从这里伸出来）
cap = loft('front_cap', 'whitepc', [(10.62, 12.5, 6.7, 2.85), (11.7, 12.5, 6.7, 2.85), (12.05, 12.1, 6.3, 2.65), (12.2, 11.5, 5.7, 2.4)])
sp = loft('front_cap', 'whitepc', [(8.9, 10.5, 4.75, 1.95), (10.9, 10.5, 4.75, 1.95)])
hole = loft('_c', 'whitepc', [(8, 7.1, 1.9, .95), (13, 7.1, 1.9, .95)])
hole2 = loft('_c', 'whitepc', [(8, 7.1, 1.9, .95), (13, 7.1, 1.9, .95)])
cut(cap, hole); cut(sp, hole2)

# ---------------------------------------------------------------- 3 灌胶（上下两半，挖出内部轮廓）
for nm, s in (('potting_top', 1), ('potting_bot', -1)):
    p = loft(nm, 'potting', [(-11.6, 10.7, 4.9, 2.0), (8.7, 10.7, 4.9, 2.0)])
    k1 = box('_c', 'potting', (0, 0, -s*5), (60, 40, 10))
    k2 = loft('_c', 'potting', [(-14, 9.1, 3.3, 1.55), (-4.6, 9.1, 3.3, 1.55)])
    k3 = box('_c', 'potting', (1.3, 0, 0), (12.0, 9.5, 4.1))
    k4 = loft('_c', 'potting', [(6, 7.2, 2.3, .8), (13, 7.2, 2.3, .8)])
    cut(p, k1, k2, k3, k4)

# ---------------------------------------------------------------- 4 屏蔽罩（上下扣合的钢罩）
for nm, s in (('shield_top', 1), ('shield_bot', -1)):
    z1, z0, t = 2.0, .12, .15
    x0, x1, w = -3.35, 5.85, 9.3
    lid = box(nm, 'can', ((x0+x1)/2, 0, s*(z1-t/2)), (x1-x0, w, t), .05)
    for y in (-1, 1):
        box(nm, 'can', ((x0+x1)/2, y*(w/2-t/2), s*(z1+z0)/2), (x1-x0, t, z1-z0), .05)
        for x in (-2.2, .2, 2.6, 4.9):   # 卡扣凸点
            cyl(nm, 'can', (x, y*(w/2+.01), s*.75), .17, .10, 'Y', 16, .03)
    for x in (x0, x1):   # 两端上半截挡板，给触点尾部留出空间
        box(nm, 'can', (x + (t/2 if x < 0 else -t/2), 0, s*1.5), (t, w, .95), .04)
    if s > 0:
        text(nm, 'mark', 'USB-C  >  L', (1.25, .8, z1+.003), 1.0)
        text(nm, 'mark', '5V   2.4A', (1.25, -.8, z1+.003), .75)

# ---------------------------------------------------------------- 5 USB-C 母座（16P，夹板式）
tube('usbc', 'steel', -12.2, -5.3, 8.94, 3.16, 1.5, .24, .08)
loft('usbc', 'lcp', [(-6.6, 8.44, 2.66, 1.3), (-5.35, 8.44, 2.66, 1.3)], b=.05)        # 后座
box('usbc', 'lcp', (-9.0, 0, 0), (5.2, 6.5, .70), .14, 3)                              # 舌片
box('usbc', 'steel', (-9.0, 0, 0), (5.0, 6.72, .14), .05)                              # 中间接地钢片
box('usbc', 'lcp', (-5.15, 0, .85), (.5, 7.4, .7), .08); box('usbc', 'lcp', (-5.15, 0, -.85), (.5, 7.4, .7), .08)
for y in (-1, 1):                                                                       # 外壳接地脚
    box('usbc', 'steel', (-4.75, y*4.18, 0), (1.5, .22, 1.0), .05)
    cyl('usbc', 'tin', (-4.4, y*4.0, .36), .30, .16, b=.05)
C_Y = lambda i: (5.5-i)*.5
C_USED = {0:'GND', 3:'VBUS', 4:'CC1', 5:'D+', 6:'D-', 7:'SBU1', 8:'VBUS', 11:'GND'}
for i in C_USED:
    for s in (1, -1):
        y, z = s*C_Y(i), s
        L = 4.2 if C_USED[i] in ('GND', 'VBUS') else 3.6       # 电源、地触点更长，先接触
        box('usbc', 'gold', (-7.0-L/2, y, z*.365), (L, .26, .07), .025)
        # 尾部：从后座伸出，落到 PCB 上
        box('usbc', 'nickel', (-4.75, y, z*.46), (.7, .24, .09), .02)
        box('usbc', 'nickel', (-4.05, y, z*.385), (.85, .24, .09), .02)

# ---------------------------------------------------------------- 6 PCB
P0, P1 = -5.05, 7.75
box('pcb', 'fr4', ((P0+P1)/2, 0, 0), (P1-P0, 8.7, .56), .02)
TOP, BOT = .30, -.30
def keep_mask(s):
    box('pcb', 'mask', ((P0+P1)/2, 0, s*.29), (P1-P0-.02, 8.68, .025), 0)
keep_mask(1); keep_mask(-1)
ZT = .31
L_Y = lambda k: (4.5-k)*.62       # Lightning 1..8 脚
for i in C_USED:                                                         # 焊盘 + 焊锡
    for s in (1, -1):
        box('pcb', 'gold', (-4.0, s*C_Y(i), s*.31), (1.15, .32, .02))
        box('pcb', 'tin', (-3.72, s*C_Y(i), s*.345), (.36, .28, .09), .04)
for k in range(1, 9):
    for s in (1, -1):
        box('pcb', 'gold', (6.75, L_Y(k), s*.31), (1.1, .38, .02))
        box('pcb', 'tin', (6.40, L_Y(k), s*.345), (.34, .32, .09), .04)

R1Y, QY, U = 2.35, -2.35, (2.9, -.45)
TR = {   # 顶层走线（与网页里的电流/信号路径共用）
 'GND':  [(-3.6, 2.75), (-2.85, 3.5), (5.0, 3.5), (6.3, L_Y(1))],
 'VBUS1':[(-3.6, -1.25), (-2.5, -2.35), (-1.0, QY)],
 'PWR':  [(1.0, QY), (3.7, QY), (5.75, L_Y(5)), (6.4, L_Y(5))],
 'D+':   [(-3.6, .25), (-3.2, .25), (-1.94, L_Y(2)), (6.4, L_Y(2))],
 'D-':   [(-3.6, -.25), (-3.0, -.25), (-1.82, L_Y(3)), (6.4, L_Y(3))],
 'CC':   [(-3.6, .75), (-3.3, .75), (-1.7, R1Y), (-1.35, R1Y)],
 'CCG':  [(-.35, R1Y), (.25, R1Y), (.25, 3.5)],
 'ID':   [(3.8, L_Y(4)), (6.4, L_Y(4))],
 'EN':   [(2.0, -1.1), (.9, -1.1), (.45, -1.55)],
}
WID = {'VBUS1':.55, 'PWR':.45, 'GND':.4}
for n, p in TR.items(): ribbon('pcb', 'copper', p, WID.get(n, .16), ZT)
for x, y in ((-2.9, -3.7), (-1.2, 3.95), (1.2, 3.95), (3.4, 3.95), (5.4, -3.6), (4.6, -3.6), (3.0, -3.7), (.9, .2), (-.4, -.4), (1.0, -.35), (-1.5, -.6), (4.8, -1.0)):
    cyl('pcb', 'gold', (x, y, 0), .16, .635, n=16); cyl('pcb', 'lcp', (x, y, 0), .08, .645, n=12)
for s, (x, y) in ((1, (-3.0, 3.98)), (1, (5.9, -3.85)), (-1, (-3.0, -3.9))):
    cyl('pcb', 'gold', (x, y, s*.31), .22, .02, n=20)
S = lambda t, x, y, sz=.48: text('pcb', 'silk', t, (x, y, .306), sz)
S('R1', -.85, 2.93, .42); S('Q1', 0, -3.75); S('C1', 2.6, 2.9, .42); S('D1', -2.05, -3.55, .4); S('C2', 4.95, -2.95, .42)

# ---------------------------------------------------------------- 7 元件
def chip2(part, c, L, W, H, body, term='tin', s=1, rz=0):
    """0402 类两端元件"""
    x, y = c; z = s*(.32+H/2)
    cs, sn = math.cos(rz), math.sin(rz)
    box(part, body, (x, y, z), (L*.62, W*.96, H*.96), .03, rotz=rz)
    for e in (-1, 1):
        box(part, term, (x+e*L*.39*cs, y+e*L*.39*sn, z), (L*.24, W, H), .05, 2, rz)
        box('pcb', 'tin', (x+e*L*.52*cs, y+e*L*.52*sn, s*.36), (L*.2, W*.85, .1), .04, 2, rz)
def res(part, c, s=1, rz=0, t='512'):
    chip2(part, c, 1.0, .5, .34, 'whitepc', s=s, rz=rz)
    box(part, 'epoxy', (c[0], c[1], s*.665), (.6, .44, .03), .01, rotz=rz)
    text(part, 'silk', t, (c[0], c[1], s*.684), .26, s < 0, rz)
res('cc_r', (-.85, R1Y)); res('cc_r', (-1.5, -1.6), -1)
chip2('passives', (2.6, 2.35), 1.0, .5, .5, 'mlcc')
chip2('passives', (4.95, -2.4+.0), 1.0, .5, .5, 'mlcc', rz=math.pi/2)
chip2('passives', (.6, .3), .62, .32, .3, 'mlcc')
for x, y in ((2.2, 1.6), (3.6, 1.6), (3.0, -1.8)): chip2('passives', (x, y), 1.0, .5, .5, 'mlcc', s=-1)
chip2('passives', (.2, 1.4), 1.6, .8, .75, 'epoxy', s=-1)
# D1 TVS
box('passives', 'epoxy', (-2.0, -2.35-.0, .32+.27), (1.0, .62, .5), .06)
for e in (-1, 1): box('passives', 'tin', (-2.0+e*.6, -2.35, .37), (.3, .4, .1), .03)
box('passives', 'mark', (-2.32, -2.35, .845), (.1, .56, .01))
# Q1 电源开关 DFN2x2
box('q1', 'epoxy', (0, QY, .32+.36), (2.0, 1.9, .70), .05)
for e in (-1, 1):
    for y in (-.65, 0, .65): box('q1', 'tin', (e*1.0, QY+y, .39), (.34, .34, .14), .03)
text('q1', 'mark', 'Q1', (0, QY+.3, 1.034), .6); text('q1', 'mark', '30V 5A', (0, QY-.4, 1.034), .36)
cyl('q1', 'mark', (-.75, QY+.7, 1.033), .09, .006)
# U1 识别芯片
box('u1', 'epoxy', (*U, .32+.33), (1.9, 1.9, .62), .04)
for k in range(4):
    q = -.66+k*.44
    for e in (-1, 1): box('u1', 'gold', (U[0]+e*.95, U[1]+q, .37), (.16, .22, .10), .02)
text('u1', 'mark', 'ID', (U[0], U[1]+.28, .964), .75); text('u1', 'mark', 'AUTH', (U[0], U[1]-.45, .964), .42)
cyl('u1', 'mark', (U[0]-.72, U[1]+.72, .963), .08, .006)

# ---------------------------------------------------------------- 8 Lightning 公头
LX0, LX1 = 7.95, 18.85
def notch(sgn): # 侧面定位凹槽
    return cyl('_c', 'steel', (16.35, sgn*(3.35+.52), 0), .85, 4, n=32)
fr = loft('lightning', 'steel', [(LX0, 6.7, 1.5, .72), (LX1-.55, 6.7, 1.5, .72), (LX1-.22, 6.45, 1.36, .66), (LX1-.05, 6.05, 1.05, .5), (LX1, 5.7, .75, .36)])
def pill(z0, z1, x0, x1, w, r, part='_c', mt='steel', b=0):
    pts = []
    for cx, cy, a0 in ((x1-r, w/2-r, 0), (x0+r, w/2-r, 90), (x0+r, -w/2+r, 180), (x1-r, -w/2+r, 270)):
        for i in range(9):
            a = math.radians(a0+90*i/8); pts.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    return plate(part, mt, z0, z1, pts, b)
cut(fr, notch(1), notch(-1), pill(.60, 1.2, 14.2, 17.75, 5.5, .6), pill(-1.2, -.60, 14.2, 17.75, 5.5, .6))
for s in (1, -1):
    pill(min(s*.60, s*.715), max(s*.60, s*.715), 14.22, 17.73, 5.46, .58, 'lightning', 'lcp')
    for k in range(1, 9):
        pill(min(s*.70, s*.755), max(s*.70, s*.755), 14.65, 17.3, .40, .12, 'lightning', 'gold')
        o = PARTS['lightning'][-1]
        for v in o.data.vertices: v.co.y += L_Y(k)
        box('lightning', 'nickel', (7.05, L_Y(k), s*.385), (1.35, .30, .09), .02)
        box('lightning', 'nickel', (7.72, L_Y(k), s*.47), (.4, .30, .24), .03)
box('lightning', 'lcp', (8.1, 0, 0), (.7, 6.3, 2.05), .12)
loft('lightning', 'steel', [(8.45, 7.0, 1.85, .85), (9.4, 7.0, 1.85, .85)], b=.08)      # 压在前盖里的台阶

# ---------------------------------------------------------------- 9 C 口线插头（演示用）
tube('cable', 'steel', -18.6+.05, -11.5+.0, 8.25, 2.40, 1.18, .22, .1)
for s in (1, -1):
    box('cable', 'lcp', (-15.2, 0, s*.83), (6.6, 7.4, .3), .05)
    for i in C_USED: box('cable', 'gold', (-14.6+2.4, s*C_Y(i), s*.63), (1.5, .24, .12), .03)
loft('cable', 'whitepc', [(-39, 5.0, 4.6, 2.2), (-37.5, 9.6, 5.6, 2.5), (-36, 11.6, 6.2, 2.7), (-19.6, 11.8, 6.4, 2.75), (-18.8, 11.5, 6.1, 2.6), (-18.5, 10.9, 5.5, 2.3)])
loft('cable', 'whitepc', [(-46, 3.9, 3.9, 1.94), (-45.6, 4.4, 4.4, 2.18), (-38.8, 4.9, 4.6, 2.2)])
loft('cable', 'cable', [(-150, 3.5, 3.5, 1.74), (-45, 3.5, 3.5, 1.74)])

# ---------------------------------------------------------------- 10 手机（通用造型，演示用）
PX0, PL, PW, PT = 12.35, 146.0, 71.5, 7.7
def phone_outline(ins, n=14, r=10.5):
    pts = []; r -= ins
    x0, x1, w = PX0+ins, PX0+PL-ins, PW-2*ins
    for cx, cy, a0 in ((x1-r, w/2-r, 0), (x0+r, w/2-r, 90), (x0+r, -w/2+r, 180), (x1-r, -w/2+r, 270)):
        for i in range(n+1):
            a = math.radians(a0+90*i/n); pts.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    return pts
body = plate('phone', 'frame', -PT/2, PT/2, phone_outline(0), 1.5, 6)
plug = loft('_c', 'lcp', [(PX0-2, 7.9, 2.5, 1.2), (PX0+7.6, 7.9, 2.5, 1.2)])
holes = []
for s in (-1, 1):
    for k in range(6): holes.append(cyl('_c', 'lcp', (PX0, s*(11.5+k*2.6), 0), .8, 5, 'X', 20))
    holes.append(cyl('_c', 'lcp', (PX0, s*7.0, 0), .75, 1.2, 'X', 20))
cut(body, plug, *holes)
plate('phone', 'glass', PT/2-.05, PT/2+.35, phone_outline(1.7), .3, 3)
plate('phone', 'glass', -PT/2-.35, -PT/2+.05, phone_outline(1.7), .3, 3)
for k in range(1, 9):  # 手机口里的 8 根弹片只在一面
    box('phone', 'gold', (16.6, L_Y(k), .98), (3.6, .34, .12), .03)

# ---------------------------------------------------------------- 合并 / 平滑
for part, objs in list(PARTS.items()):
    if part == '_c' or not objs: continue
    activate(objs[0])
    for o in objs: o.select_set(True)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = part; o.data.name = part
    bpy.ops.object.shade_smooth()
    ang = math.radians(38)
    if hasattr(o.data, 'use_auto_smooth'):
        o.data.use_auto_smooth = True; o.data.auto_smooth_angle = ang
        m = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True
    else:
        bpy.ops.object.shade_smooth_by_angle(angle=ang)
    print(part, len(o.data.polygons))

# ---------------------------------------------------------------- 电流/信号路径（网页动画用）
def lift(pts, z=.40): return [(x, y, z) for x, y in pts]
def cside(y, z=.42): return [(-60, 0, 0), (-39, 0, 0), (-30, y*.8, .3), (-18, y, .55), (-13.5, y, .52), (-7.2, y, z), (-5.2, y, .52), (-3.6, y, z)]
def lside(k): return [(6.4, L_Y(k), .42), (7.9, L_Y(k), .52), (13, L_Y(k), .62), (16, L_Y(k), .82), (19.5, L_Y(k), .95), (24, L_Y(k)*1.5, .9), (44, L_Y(k)*2.2, .9)]
R = {}
R['VBUS'] = cside(-1.25) + lift(TR['VBUS1'][1:])
R['PWR']  = lift(TR['PWR'][:-1], .42) + lside(5)
R['GND']  = cside(2.75) + lift(TR['GND'][1:-1]) + lside(1)
R['DP']   = cside(.25) + lift(TR['D+'][1:-1]) + lside(2)
R['DM']   = cside(-.25) + lift(TR['D-'][1:-1]) + lside(3)
R['CC']   = cside(.75) + lift(TR['CC'][1:]) + [(-.85, R1Y, .75)] + lift(TR['CCG'])
R['ID']   = lift(TR['ID'][:1]) + lside(4)
R['EN']   = lift(TR['EN'])
# 翻面插：插头另一面的触点。电源、地两面都对得上手机弹片，识别脚换到手机的 ID1
def fside(k): return [(6.4, L_Y(k[0]), .42), (8.2, L_Y(k[0]), 0), (12.5, L_Y(k[1]), -.3), (14.6, L_Y(k[1]), -.82), (19.5, L_Y(k[1]), -.95), (24, L_Y(k[1])*1.5, -.9), (44, L_Y(k[1])*2.2, -.9)]
R['PWR2'] = lift(TR['PWR'][:-1], .42) + fside((5, 4))
R['GND2'] = cside(2.75) + lift(TR['GND'][1:-1]) + fside((1, 8))
R['ID2']  = lift(TR['ID'][:1]) + fside((4, 1))
json.dump({k: [[round(c, 3) for c in p] for p in v] for k, v in R.items()}, open(os.path.join(ROOT, 'model/routes.json'), 'w'))

# ---------------------------------------------------------------- 导出
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'model/adapter.glb'), export_format='GLB',
                          export_apply=True, export_yup=True, export_texcoords=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'adapter.blend'), compress=True)
print('OK')
