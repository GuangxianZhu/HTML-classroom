# 建模共用：材质表、Part（一种材质一个网格）、剖切、导出。x 右，y 往里，z 向上。
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = argv[argv.index('--out') + 1] if '--out' in argv else 'out'
OUT = os.path.abspath(OUT)
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
COL = bpy.context.scene.collection
random.seed(7)

# ---------------------------------------------------------------- 材质
def mat(name, rgb, metal=0.0, rough=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m

M = dict(
    mask=mat('mask', (0.012, 0.075, 0.045), 0, 0.38),
    trace=mat('trace', (0.02, 0.115, 0.065), 0, 0.34),
    fr4=mat('fr4', (0.42, 0.36, 0.18), 0, 0.7),
    gold=mat('gold', (1.0, 0.74, 0.32), 1, 0.24),
    epoxy=mat('epoxy', (0.022, 0.022, 0.025), 0, 0.5),
    epoxy_cut=mat('epoxy_cut', (0.075, 0.075, 0.082), 0, 0.8),
    mark=mat('mark', (0.30, 0.30, 0.31), 0, 0.7),
    solder=mat('solder', (0.80, 0.80, 0.78), 1, 0.3),
    ceramic=mat('ceramic', (0.50, 0.39, 0.26), 0, 0.5),
    tin=mat('tin', (0.75, 0.75, 0.74), 1, 0.35),
    subst=mat('subst', (0.05, 0.16, 0.09), 0, 0.42),
    core=mat('core', (0.36, 0.33, 0.16), 0, 0.65),
    nickel=mat('nickel', (0.62, 0.62, 0.65), 1, 0.3),
    interposer=mat('interposer', (0.17, 0.20, 0.29), 0.55, 0.22),
    silicon=mat('silicon', (0.16, 0.18, 0.22), 0.65, 0.18),
    dram=mat('dram', (0.33, 0.37, 0.44), 0.55, 0.3),
    dram2=mat('dram2', (0.25, 0.28, 0.34), 0.55, 0.3),
    base=mat('base', (0.13, 0.26, 0.42), 0.5, 0.3),
    glue=mat('glue', (0.10, 0.085, 0.07), 0, 0.75),
    copper=mat('copper', (0.93, 0.45, 0.22), 1, 0.28),
    bank=mat('bank', (0.30, 0.36, 0.47), 0.6, 0.26),
    periph=mat('periph', (0.44, 0.38, 0.27), 0.65, 0.34),
    si_cell=mat('si_cell', (0.36, 0.40, 0.47), 0.1, 0.55),
    oxide=mat('oxide', (0.62, 0.68, 0.76), 0, 0.6),
    wordline=mat('wordline', (0.18, 0.50, 0.42), 0.6, 0.35),
    bitline=mat('bitline', (0.52, 0.36, 0.66), 0.6, 0.35),
    plug=mat('plug', (0.55, 0.57, 0.60), 0.8, 0.35),
    cap=mat('cap', (0.72, 0.72, 0.74), 0.55, 0.32),
    plate=mat('plate', (0.40, 0.44, 0.50), 0.7, 0.36),
    # 机台
    alu=mat('alu', (0.70, 0.71, 0.73), 1, 0.36),
    alu_dark=mat('alu_dark', (0.20, 0.215, 0.235), 0.85, 0.42),
    steel=mat('steel', (0.56, 0.57, 0.59), 1, 0.22),
    black=mat('black', (0.03, 0.032, 0.036), 0.3, 0.42),
    white=mat('white', (0.80, 0.81, 0.82), 0, 0.42),
    quartz=mat('quartz', (0.80, 0.88, 0.95), 0, 0.08),
    alumina=mat('alumina', (0.82, 0.80, 0.75), 0, 0.5),
    pvdf=mat('pvdf', (0.75, 0.74, 0.69), 0, 0.5),
    grit=mat('grit', (0.34, 0.33, 0.31), 0.35, 0.85),
    wafer=mat('wafer', (0.30, 0.33, 0.39), 0.8, 0.12),
    wafer_die=mat('wafer_die', (0.26, 0.31, 0.42), 0.75, 0.2),
    glass=mat('glass', (0.72, 0.84, 0.86), 0, 0.1),
    liquid=mat('liquid', (0.06, 0.34, 0.62), 0, 0.06),
    water=mat('water', (0.65, 0.82, 0.92), 0, 0.06),
    tape=mat('tape', (0.16, 0.34, 0.62), 0, 0.4),
    ceramic_w=mat('ceramic_w', (0.86, 0.86, 0.84), 0, 0.35),
    heater=mat('heater', (0.95, 0.30, 0.08), 0, 0.5),
    accent=mat('accent', (0.90, 0.36, 0.10), 0.2, 0.4),
)

# ---------------------------------------------------------------- 工具
class Part:
    """一种材质一个网格，几何往里加，最后 done()。"""
    def __init__(s, name, material, parent): s.bm, s.n, s.m, s.p = bmesh.new(), name, material, parent
    def box(s, sx, sy, sz, cx, cy, cz, rz=0):
        c, d = math.cos(rz), math.sin(rz)
        for v in bmesh.ops.create_cube(s.bm, size=1.0)['verts']:
            x, y = v.co.x * sx, v.co.y * sy
            v.co = Vector((x * c - y * d + cx, x * d + y * c + cy, v.co.z * sz + cz))
        return s
    def cyl(s, r, h, cx, cy, cz, seg=16, r2=None):
        g = bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        for v in g['verts']: v.co += Vector((cx, cy, cz))
        return s
    def ball(s, r, cx, cy, cz, squash=0.8, seg=14):
        for v in bmesh.ops.create_uvsphere(s.bm, u_segments=seg, v_segments=8, radius=r)['verts']:
            v.co = Vector((v.co.x + cx, v.co.y + cy, v.co.z * squash + cz))
        return s
    def poly(s, pts, z0, z1):
        lo = [s.bm.verts.new((x, y, z0)) for x, y in pts]
        hi = [s.bm.verts.new((x, y, z1)) for x, y in pts]
        n = len(pts)
        s.bm.faces.new(lo[::-1]); s.bm.faces.new(hi)
        for i in range(n): s.bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        return s
    def lathe(s, prof, cx=0, cy=0, cz=0, a0=0.0, a1=360.0, seg=64):
        """prof：封闭轮廓 [(r, z)...]。a0~a1 是留下的角度，剖面自动封上。"""
        full = abs(a1 - a0 - 360) < 1e-6
        n = max(3, int(seg * (a1 - a0) / 360)); rings = []
        for i in range(n if full else n + 1):
            a = math.radians(a0 + (a1 - a0) * i / n)
            rings.append([s.bm.verts.new((cx + r * math.cos(a), cy + r * math.sin(a), cz + z)) for r, z in prof])
        m = len(prof)
        for i in range(len(rings) if full else len(rings) - 1):
            A, B = rings[i], rings[(i + 1) % len(rings)]
            for j in range(m):
                k = (j + 1) % m
                if prof[j][0] < 1e-9 and prof[k][0] < 1e-9: continue
                s.bm.faces.new((A[j], B[j], B[k], A[k]))
        if not full:
            s.bm.faces.new(rings[0]); s.bm.faces.new(rings[-1][::-1])
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts[:], dist=1e-5)
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces[:])
        return s
    def disc(s, r, z0, z1, cx=0, cy=0, **k): return s.lathe([(0, z0), (r, z0), (r, z1), (0, z1)], cx, cy, 0, **k)
    def ring(s, r0, r1, z0, z1, cx=0, cy=0, **k): return s.lathe([(r0, z0), (r1, z0), (r1, z1), (r0, z1)], cx, cy, 0, **k)
    def tube(s, pts, r, seg=12):
        P = [Vector(p) for p in pts]; rings = []; up = None
        for i, p in enumerate(P):
            t = ((P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])).normalized()
            if up is None: up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            u = t.cross(up).normalized(); v = u.cross(t).normalized(); up = v
            rings.append([s.bm.verts.new(p + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
        for A, B in zip(rings, rings[1:]):
            for k in range(seg): s.bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
        s.bm.faces.new(rings[0][::-1]); s.bm.faces.new(rings[-1])
        return s
    def bolts(s, n, R, r, h, z, cx=0, cy=0, a0=0.0, a1=360.0):
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * (i + 0.5) / n)
            s.cyl(r, h, cx + R * math.cos(a), cy + R * math.sin(a), z + h / 2, 6)
        return s
    def done(s, bevel=0.0, smooth=False):
        me = bpy.data.meshes.new(s.n)
        s.bm.normal_update(); s.bm.to_mesh(me); s.bm.free()
        me.materials.append(M[s.m])
        o = bpy.data.objects.new(s.n, me); COL.objects.link(o); o.parent = s.p
        if bevel:
            b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
            o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        if smooth == 'auto':                  # 按夹角分软硬边
            for p in me.polygons: p.use_smooth = True
            me.set_sharp_from_angle(angle=math.radians(35))
        elif smooth:
            for p in me.polygons: p.use_smooth = True
        return o

def group(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); COL.objects.link(e)
    e.parent = parent; e.location = loc
    return e

def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, name + '.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_apply=True, export_yup=True,
                              export_animations=False, export_texcoords=False)
    print(name, 'meshes', len(bpy.data.meshes), os.path.getsize(os.path.join(OUT, name + '.glb')) // 1024, 'KB')

