# H200 SXM 模组：组装 -> 爆炸 -> 封装剖面。
# 在 Blender 里直接运行：建一个新场景 "H200_SXM"（真实尺寸，单位米；下面的数字都是 mm）。
# 命令行：blender -b --factory-startup -P build_h200.py -- --out <目录> [--render]
#   --out     导出 h200.glb（网页用，含 __cut 剖切件）和 h200_sxm.blend
#   --render  另外渲 4 张预览图和 15 秒视频
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

M = 0.001
SCENE = "H200_SXM"
PCX = -15.0                      # package centre x on the module (mm)

# ---------------------------------------------------------------- scene
old = bpy.data.collections.get(SCENE)
if old:
    for ob in list(old.all_objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.collections.remove(old)
if bpy.data.scenes.get(SCENE):
    others = [sc for sc in bpy.data.scenes if sc.name != SCENE]
    if not others:
        others = [bpy.data.scenes.new("Scene")]
    for win in bpy.context.window_manager.windows:
        if win.scene.name == SCENE:
            win.scene = others[0]
    bpy.data.scenes.remove(bpy.data.scenes[SCENE])
for blk in (bpy.data.meshes, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
    for d in list(blk):
        if d.users == 0:
            blk.remove(d)

scn = bpy.data.scenes.new(SCENE)
col = bpy.data.collections.new(SCENE)
scn.collection.children.link(col)
try:
    bpy.context.window_manager.windows[0].scene = scn
except Exception:
    pass
scn.unit_settings.system = 'METRIC'
scn.unit_settings.length_unit = 'MILLIMETERS'
scn.frame_start, scn.frame_end = 1, 360
scn.render.fps = 24
scn.render.resolution_x, scn.render.resolution_y = 1920, 1080
for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try:
        scn.render.engine = eng
        break
    except TypeError:
        pass

world = bpy.data.worlds.new(SCENE + "_World")
scn.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.018, 0.019, 0.023, 1)
bg.inputs[1].default_value = 1.0

# ---------------------------------------------------------------- materials
def mat(name, color, metal=0.0, rough=0.5, emit=0.0, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    if coat and "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
    m.diffuse_color = (*color, 1)
    return m

MAT = dict(
    mask=mat("H2_SolderMask", (0.015, 0.06, 0.035), rough=0.3, coat=0.6),
    fr4=mat("H2_FR4", (0.26, 0.23, 0.12), rough=0.65),
    cu=mat("H2_Copper", (0.93, 0.52, 0.32), metal=1, rough=0.25),
    core=mat("H2_SubstrateCore", (0.16, 0.19, 0.10), rough=0.6),
    abf=mat("H2_BuildUp", (0.30, 0.24, 0.13), rough=0.5),
    sresist=mat("H2_SubResist", (0.10, 0.18, 0.10), rough=0.35, coat=0.4),
    si=mat("H2_Silicon", (0.11, 0.12, 0.14), metal=0.7, rough=0.16),
    dram=mat("H2_DRAM", (0.20, 0.21, 0.24), metal=0.6, rough=0.22),
    hbmbase=mat("H2_HBMBase", (0.16, 0.20, 0.27), metal=0.6, rough=0.22),
    bond=mat("H2_Bond", (0.45, 0.36, 0.20), rough=0.5),
    ipo=mat("H2_Interposer", (0.17, 0.19, 0.26), metal=0.6, rough=0.2),
    solder=mat("H2_Solder", (0.78, 0.78, 0.75), metal=1, rough=0.3),
    uf=mat("H2_Underfill", (0.09, 0.08, 0.07), rough=0.5),
    stiff=mat("H2_Nickel", (0.62, 0.62, 0.64), metal=1, rough=0.28),
    ferrite=mat("H2_Inductor", (0.07, 0.07, 0.075), rough=0.55),
    epoxy=mat("H2_Epoxy", (0.025, 0.025, 0.028), rough=0.4),
    mlcc=mat("H2_MLCC", (0.55, 0.45, 0.32), rough=0.45),
    gold=mat("H2_Gold", (1.0, 0.77, 0.34), metal=1, rough=0.2),
    alu=mat("H2_Aluminium", (0.88, 0.88, 0.90), metal=1, rough=0.32),
    tim=mat("H2_TIM", (0.55, 0.55, 0.57), rough=0.75),
    lcp=mat("H2_Connector", (0.04, 0.04, 0.045), rough=0.45),
    label=mat("H2_Label", (1.0, 1.0, 1.0), emit=2.0),
    leader=mat("H2_Leader", (0.95, 0.75, 0.25), emit=1.5),
    mould=mat("H2_Mould", (0.03, 0.03, 0.033), rough=0.85),
    plate=mat("H2_LabelPlate", (0.01, 0.01, 0.012), rough=0.9),
)

# ---------------------------------------------------------------- helpers
def empty(name, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.01
    col.objects.link(e)
    e.parent = parent
    return e

def mk(name, bm, material, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if material:
        me.materials.append(material)
    ob.parent = parent
    return ob

def bm_box(bm, sx, sy, sz, cx, cy, cz):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']:
        v.co = Vector((v.co.x * sx + cx, v.co.y * sy + cy, v.co.z * sz + cz)) * M

def box(name, s, c, material, parent=None):
    bm = bmesh.new()
    bm_box(bm, *s, *c)
    return mk(name, bm, material, parent)

def bm_cyl(bm, r, h, cx, cy, cz, seg=12, axis='Z'):
    mtx = Matrix.Translation(Vector((cx, cy, cz)) * M)
    if axis == 'Y':
        mtx = mtx @ Matrix.Rotation(math.pi / 2, 4, 'X')
    elif axis == 'X':
        mtx = mtx @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg,
                          radius1=r * M, radius2=r * M, depth=h * M, matrix=mtx)

def apply_difference(obs, cut):
    for ob in obs:
        md = ob.modifiers.new("tmp", 'BOOLEAN')
        md.operation = 'DIFFERENCE'
        md.object = cut
    vl = scn.view_layers[0]
    vl.update()
    dg = vl.depsgraph
    for ob in obs:
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        oldme = ob.data
        ob.modifiers.clear()
        ob.data = me
        bpy.data.meshes.remove(oldme)
    bpy.data.objects.remove(cut, do_unlink=True)

def frange(a, b, step):
    n = int(math.floor((b - a) / step + 1e-9))
    return [a + i * step for i in range(n + 1)]

def key(ob, path, frames_vals):
    for f, v in frames_vals:
        if path == 'z':
            ob.location.z = v * M
            ob.keyframe_insert('location', index=2, frame=f)
        elif path == 'loc':
            ob.location = Vector(v) * M
            ob.keyframe_insert('location', frame=f)

def show_between(ob, f_on, f_off):
    for f, hide in ((1, True), (f_on, False), (f_off, True)):
        ob.hide_viewport = hide
        ob.hide_render = hide
        ob.keyframe_insert('hide_viewport', frame=f)
        ob.keyframe_insert('hide_render', frame=f)

# ---------------------------------------------------------------- hierarchy
E_mod = empty("H200_Module")
E_hs = empty("Explode_Heatsink", E_mod)
E_tim = empty("Explode_TIM", E_mod)
E_pkg = empty("Explode_Package", E_mod)
E_ipo = empty("Explode_Interposer", E_pkg)
E_die = empty("Explode_Dies", E_ipo)
E_con = empty("Explode_Connectors", E_mod)
E_pcb = empty("PCB", E_mod)

SECT = []      # bulk parts cut at y = 0
SECT_FINE = [] # bumps / vias / TSVs, cut at y = -0.004 so they sit proud

# ---------------------------------------------------------------- PCB (z 0 .. -2.4)
PW, PH = 140.0, 90.0
def layer_stack(prefix, sx, sy, cx, cy, z0, layers, parent, mats):
    """layers: list of (thickness, kind) bottom->top; joined per kind."""
    bms = {}
    z = z0
    for t, kind in layers:
        bms.setdefault(kind, bmesh.new())
        bm_box(bms[kind], sx, sy, t, cx, cy, z + t / 2)
        z += t
    obs = [mk(f"{prefix}_{k}", b, mats[k], parent) for k, b in bms.items()]
    return obs, z

pcb_layers = [(0.03, 'maskb')]
cu_z = [0.035] * 6
for i in range(6):
    pcb_layers += [(0.3, 'fr4'), (cu_z[i], 'cu')]
pcb_layers += [(2.4 - 0.06 - 6 * 0.3 - 6 * 0.035, 'fr4'), (0.03, 'mask')]
pcb_obs, _ = layer_stack("PCB", PW, PH, 0, 0, -2.4, pcb_layers, E_pcb,
                         dict(maskb=MAT['mask'], mask=MAT['mask'], fr4=MAT['fr4'], cu=MAT['cu']))

# mounting holes (applied boolean) + gold rings
holes = [(sx * 65, sy * 40) for sx in (-1, 1) for sy in (-1, 1)]
bm = bmesh.new()
for hx, hy in holes:
    bm_cyl(bm, 1.6, 10, hx, hy, -1.2, seg=32)
hole_cut = mk("tmp_holes", bm, None)
bm = bmesh.new()
for hx, hy in holes:
    bm_cyl(bm, 3.0, 0.04, hx, hy, 0.02, seg=32)
    bm_cyl(bm, 3.0, 0.04, hx, hy, -2.42, seg=32)
rings = mk("PCB_HoleRings", bm, MAT['gold'], E_pcb)
apply_difference(pcb_obs + [rings], hole_cut)
SECT += pcb_obs

# ---------------------------------------------------------------- VRM + passives on PCB
bm_l, bm_ps, bm_c = bmesh.new(), bmesh.new(), bmesh.new()
ind_pos = [(x, y) for x in (26, 37.5, 49, 60.5) for y in (-32, -16, 0, 16, 32)]
for x, y in ind_pos:
    bm_box(bm_l, 9.5, 9.5, 5.0, x, y, 2.5)
    bm_box(bm_ps, 5.0, 4.0, 0.9, x, y - 7.3, 0.45)
for x in (-45, -32, -19, -6, 7):
    bm_box(bm_l, 9.5, 9.5, 5.0, x, 39, 2.5)
    bm_box(bm_ps, 5.0, 4.0, 0.9, x, 31.5, 0.45)
    bm_box(bm_l, 9.5, 9.5, 5.0, x, -40, 2.5)
    bm_box(bm_ps, 5.0, 4.0, 0.9, x, -33, 0.45)
inductors = mk("VRM_Inductors", bm_l, MAT['ferrite'], E_pcb)
bv = inductors.modifiers.new("bevel", 'BEVEL')
bv.width = 0.7 * M
bv.segments = 3
mk("VRM_PowerStages", bm_ps, MAT['epoxy'], E_pcb)
for gx in (31.75, 43.25, 54.75):
    for y in frange(-41, 41, 1.5):
        bm_box(bm_c, 0.8, 1.2, 0.8, gx, y, 0.4)
for y in frange(3, 29, 1.4) + frange(-43, -34, 1.4):
    bm_box(bm_c, 1.6, 0.8, 0.8, -55, y, 0.4)
for x in frange(-50, 12, 1.4):
    bm_box(bm_c, 0.8, 1.6, 0.8, x, 44.0, 0.4)
mk("PCB_MLCC", bm_c, MAT['mlcc'], E_pcb)
bm = bmesh.new()
for y in frange(-36, 36, 9):
    bm_box(bm, 4.3, 7.3, 1.9, -63.5, y, 0.95)
bm_box(bm, 4.0, 4.0, 0.85, -57, -39, 0.43)
bm_box(bm, 3.0, 3.0, 0.85, -57, 38, 0.43)
mk("PCB_PolymerCaps_ICs", bm, MAT['epoxy'], E_pcb)

# board-to-board connectors on the underside
bm = bmesh.new()
for y in (-22, 22):
    bm_box(bm, 56, 8, 4.2, PCX, y, -2.4 - 2.1)
conn = mk("Mezzanine_Connectors", bm, MAT['lcp'], E_con)
bm = bmesh.new()
for y in (-22, 22):
    for x in frange(PCX - 26, PCX + 26, 0.8):
        bm_box(bm, 0.25, 6.4, 0.3, x, y, -6.6 - 0.1)
pins = mk("Mezzanine_Pins", bm, MAT['gold'], E_con)
SECT += [conn, pins]

# ---------------------------------------------------------------- package substrate (z 0.45 .. 2.25)
SW, SH = 68.0, 58.0
sub_layers = [(0.02, 'sres')]
for i in range(5):
    sub_layers += [(0.03, 'abf'), (0.015, 'cu')]
core_t = 1.8 - 0.04 - 10 * 0.045
sub_layers += [(core_t, 'core')]
for i in range(5):
    sub_layers += [(0.015, 'cu'), (0.03, 'abf')]
sub_layers += [(0.02, 'sres')]
sub_obs, ztop = layer_stack("Substrate", SW, SH, PCX, 0, 0.45, sub_layers, E_pkg,
                            dict(sres=MAT['sresist'], abf=MAT['abf'], cu=MAT['cu'], core=MAT['core']))
SECT += sub_obs
core_z = 0.45 + 0.02 + 5 * 0.045 + core_t / 2
bm = bmesh.new()
for x in frange(PCX - 33.6, PCX + 33.6, 0.4):
    bm_cyl(bm, 0.05, core_t, x, 0, core_z, seg=10)
SECT_FINE.append(mk("Substrate_PTH_Vias", bm, MAT['cu'], E_pkg))

# BGA balls
bm = bmesh.new()
for y in (0, 1, 2, 3):
    for x in frange(PCX - 33, PCX + 33, 1.0):
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.29 * M,
                                  matrix=Matrix.Translation(Vector((x, y, 0.225)) * M))
SECT_FINE.append(mk("BGA_Balls", bm, MAT['solder'], E_pkg))

# stiffener ring + substrate decaps
bm = bmesh.new()
bm_box(bm, 66, 6, 0.7, PCX, 25, 2.6)
bm_box(bm, 66, 6, 0.7, PCX, -25, 2.6)
bm_box(bm, 4, 44, 0.7, PCX + 31, 0, 2.6)
bm_box(bm, 4, 44, 0.7, PCX - 31, 0, 2.6)
SECT.append(mk("Stiffener_Ring", bm, MAT['stiff'], E_pkg))
bm = bmesh.new()
for x in frange(PCX - 26, PCX + 26, 1.4):
    for y in (20.6, -20.6):
        bm_box(bm, 1.0, 0.5, 0.5, x, y, 2.5)
for y in frange(-18.2, 18.2, 1.4):
    for x in (PCX + 28.1, PCX - 28.1):
        bm_box(bm, 0.5, 1.0, 0.5, x, y, 2.5)
SECT.append(mk("Substrate_Decaps", bm, MAT['mlcc'], E_pkg))

# ---------------------------------------------------------------- CoWoS: C4 + interposer (z 2.25 .. 2.43)
IW, IH = 54.0, 38.0
bm = bmesh.new()
for x in frange(PCX - 26.9, PCX + 26.9, 0.15):
    bm_cyl(bm, 0.04, 0.08, x, 0, 2.29, seg=10)
SECT_FINE.append(mk("C4_Bumps", bm, MAT['solder'], E_ipo))
SECT.append(box("C4_Underfill", (IW + 0.6, IH + 0.6, 0.08), (PCX, 0, 2.29), MAT['uf'], E_ipo))
SECT.append(box("Silicon_Interposer", (IW, IH, 0.1), (PCX, 0, 2.38), MAT['ipo'], E_ipo))
bm = bmesh.new()
for x in frange(PCX - 26.8, PCX + 26.8, 0.2):
    bm_cyl(bm, 0.006, 0.1, x, 0, 2.38, seg=8)
SECT_FINE.append(mk("Interposer_TSV", bm, MAT['cu'], E_ipo))

# ---------------------------------------------------------------- GPU die + micro bumps (z 2.43 .. 3.235)
DW, DH = 27.6, 29.8
Z_UB = 2.43
Z_DIE = 2.455
Z_TOP = 3.235
SECT.append(box("GPU_Die_GH100", (DW, DH, Z_TOP - Z_DIE), (PCX, 0, (Z_DIE + Z_TOP) / 2), MAT['si'], E_die))
bm = bmesh.new()
bm_box(bm, DW, DH, 0.025, PCX, 0, Z_UB + 0.0125)
for hx in (PCX - 20.3, PCX + 20.3):
    for hy in (-12, 0, 12):
        bm_box(bm, 11.0, 11.0, 0.025, hx, hy, Z_UB + 0.0125)
SECT.append(mk("uBump_Underfill", bm, MAT['uf'], E_die))
# CoWoS-S mould compound around the dies (ground flush with the die backs)
mould = box("Mould_Compound", (IW - 0.6, IH - 0.6, Z_TOP - Z_UB), (PCX, 0, (Z_UB + Z_TOP) / 2), MAT['mould'], E_die)
bm = bmesh.new()
bm_box(bm, DW, DH, 2.0, PCX, 0, Z_TOP)
for hx in (PCX - 20.3, PCX + 20.3):
    for hy in (-12, 0, 12):
        bm_box(bm, 11.0, 11.0, 2.0, hx, hy, Z_TOP)
apply_difference([mould], mk("tmp_mould_cut", bm, None))
SECT.append(mould)
bm = bmesh.new()
for x in frange(PCX - 13.6, PCX + 13.6, 0.045):
    bm_cyl(bm, 0.011, 0.025, x, 0, Z_UB + 0.0125, seg=8)
hx_list = [PCX - 20.3, PCX + 20.3]
for hx in hx_list:
    for x in frange(hx - 5.3, hx + 5.3, 0.055):
        bm_cyl(bm, 0.011, 0.025, x, 0, Z_UB + 0.0125, seg=8)
SECT_FINE.append(mk("Micro_Bumps", bm, MAT['solder'], E_die))

# ---------------------------------------------------------------- HBM3e stacks: base die + 8 DRAM
HB = 11.0
BASE_T, BOND_T, DRAM_T = 0.06, 0.012, 0.06
TOP_T = (Z_TOP - Z_DIE) - BASE_T - 8 * BOND_T - 7 * DRAM_T
for hx in hx_list:
    for hy in (-12, 0, 12):
        tag = f"HBM3e_{'L' if hx < PCX else 'R'}{hy:+d}"
        z = Z_DIE
        SECT.append(box(tag + "_BaseDie", (HB, HB, BASE_T), (hx, hy, z + BASE_T / 2), MAT['hbmbase'], E_die))
        z += BASE_T
        bm_d, bm_b, bm_ub, bm_tsv = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
        # TSV field near the side facing the GPU (inside the camera close-up)
        lo, hi = (hx + 1.0, hx + 5.0) if hx < PCX else (hx - 5.0, hx - 1.0)
        tsv_x = frange(lo, hi, 0.06)
        if hy == 0:
            for x in tsv_x:
                bm_cyl(bm_tsv, 0.003, BASE_T, x, 0, Z_DIE + BASE_T / 2, seg=8)
        for i in range(8):
            bm_box(bm_b, HB, HB, BOND_T, hx, hy, z + BOND_T / 2)
            if hy == 0:
                for x in tsv_x:
                    bm_cyl(bm_ub, 0.008, BOND_T, x, 0, z + BOND_T / 2, seg=8)
            z += BOND_T
            t = DRAM_T if i < 7 else TOP_T
            bm_box(bm_d, HB, HB, t, hx, hy, z + t / 2)
            if hy == 0 and i < 7:
                for x in tsv_x:
                    bm_cyl(bm_tsv, 0.003, t, x, 0, z + t / 2, seg=8)
            z += t
        SECT.append(mk(tag + "_DRAM", bm_d, MAT['dram'], E_die))
        SECT.append(mk(tag + "_Bond", bm_b, MAT['bond'], E_die))
        if hy == 0:
            SECT_FINE.append(mk(tag + "_InnerBumps", bm_ub, MAT['solder'], E_die))
            SECT_FINE.append(mk(tag + "_TSV", bm_tsv, MAT['cu'], E_die))
        else:
            bm_ub.free(); bm_tsv.free()

# ---------------------------------------------------------------- TIM + heatsink
box("TIM", (52, 36, 0.08), (PCX, 0, Z_TOP + 0.04), MAT['tim'], E_tim)
z0 = Z_TOP + 0.08
box("Heatsink_Pedestal", (56, 40, 2.0), (PCX, 0, z0 + 1.0), MAT['cu'], E_hs)
z0 += 2.0
box("Heatsink_VaporChamber", (132, 86, 5.0), (0, 0, z0 + 2.5), MAT['cu'], E_hs)
z0 += 5.0
fin = box("Heatsink_Fins", (120, 0.35, 48), (0, -42, z0 + 24), MAT['alu'], E_hs)
ar = fin.modifiers.new("fins", 'ARRAY')
ar.count = 43
ar.use_relative_offset = False
ar.use_constant_offset = True
ar.constant_offset_displace = (0, 2.0 * M, 0)
bm = bmesh.new()
for x in (-45, -20, 5, 30, 55):
    bm_cyl(bm, 3.0, 88, x, 0, z0 + 12, seg=24, axis='Y')
for x in (-32.5, -7.5, 17.5, 42.5):
    bm_cyl(bm, 3.0, 88, x, 0, z0 + 30, seg=24, axis='Y')
mk("Heatsink_HeatPipes", bm, MAT['cu'], E_hs)
bm = bmesh.new()
for sx in (-1, 1):
    for sy in (-1, 1):
        bm_cyl(bm, 3.2, 3.0, sx * 63, sy * 40, z0 + 1.5, seg=24)
mk("Heatsink_Screws", bm, MAT['epoxy'], E_hs)

# ---------------------------------------------------------------- section cutters (animated)
def pick_solver(md):
    ids = [e.identifier for e in md.bl_rna.properties['solver'].enum_items]
    for s in ('MANIFOLD', 'EXACT', 'FLOAT', 'FAST'):
        if s in ids:
            return s

cutter = box("SectionCutter", (82, 31.0, 20), (-19.5, -15.5, 0), None)
cutter.display_type = 'WIRE'
cutter.hide_render = True
cutter_fine = box("SectionCutter_Fine", (82, 31.0, 20), (-19.5, -15.5 - 0.004, 0), None)
cutter_fine.display_type = 'WIRE'
cutter_fine.hide_render = True
cutter_fine.hide_viewport = True
cutter_fine.parent = cutter
cutter.hide_viewport = True
for ob, c in [(o, cutter) for o in SECT] + [(o, cutter_fine) for o in SECT_FINE]:
    ob["sect"] = 1
    md = ob.modifiers.new("Section", 'BOOLEAN')
    md.operation = 'DIFFERENCE'
    md.object = c
    md.solver = pick_solver(md)
key(cutter, 'loc', [(222, (0, -300, 0)), (262, (0, 0, 0))])

# ---------------------------------------------------------------- explode animation
key(E_hs, 'z', [(72, 0), (132, 70)])
key(E_tim, 'z', [(72, 0), (132, 40)])
for e, dz in ((E_pkg, 18), (E_ipo, 4), (E_die, 4)):
    key(e, 'z', [(72, 0), (132, dz), (186, dz), (216, 0)])
key(E_con, 'z', [(72, 0), (132, -15), (186, -15), (216, 0)])

# ---------------------------------------------------------------- camera + lights
cam_d = bpy.data.cameras.new("H200_Cam")
cam_d.lens = 50
cam_d.clip_start = 0.005
cam_d.clip_end = 2.0
for f, cs in ((262, 0.005), (290, 0.0005)):
    cam_d.clip_start = cs
    cam_d.keyframe_insert('clip_start', frame=f)
cam = bpy.data.objects.new("H200_Cam", cam_d)
col.objects.link(cam)
scn.camera = cam
tgt = empty("H200_CamTarget")
tc = cam.constraints.new('TRACK_TO')
tc.target = tgt
tc.track_axis = 'TRACK_NEGATIVE_Z'
tc.up_axis = 'UP_Y'
CLOSE_T = (-0.7, 0, 2.7)
cam_keys = [
    (1, (190, -210, 140), (0, 0, 8)),
    (66, (235, -150, 125), (0, 0, 8)),
    (110, (300, -270, 230), (0, 0, 48)),
    (186, (200, -310, 210), (0, 0, 48)),
    (218, (95, -140, 80), (PCX, 0, 5)),
    (262, (12, -72, 30), (PCX + 5, 0, 2)),
    (300, (-0.5, -4.7, 3.25), CLOSE_T),
    (360, (-0.2, -4.4, 3.18), CLOSE_T),
]
for f, loc, t in cam_keys:
    key(cam, 'loc', [(f, loc)])
    key(tgt, 'loc', [(f, t)])

def area_light(name, loc, power, size):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = power
    ld.size = size
    lo = bpy.data.objects.new(name, ld)
    col.objects.link(lo)
    lo.location = loc
    c = lo.constraints.new('TRACK_TO')
    c.target = E_mod
    c.track_axis = 'TRACK_NEGATIVE_Z'
    c.up_axis = 'UP_Y'
    return lo
area_light("Key", (0.28, -0.32, 0.42), 14, 0.25)
area_light("Fill", (-0.38, -0.22, 0.2), 5, 0.4)
area_light("Rim", (0.0, 0.38, 0.32), 10, 0.3)
cl = area_light("CloseUp", (0.003, -0.009, 0.007), 0.0, 0.004)
cl.constraints[0].target = tgt
for f, p in ((1, 0.0), (276, 0.0), (300, 0.003)):
    cl.data.energy = p
    cl.data.keyframe_insert('energy', frame=f)

# ---------------------------------------------------------------- labels
FONT = None
for p in (r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\msyhbd.ttc",
          r"C:\Windows\Fonts\simhei.ttf", r"C:\Windows\Fonts\Deng.ttf"):
    if os.path.exists(p):
        try:
            FONT = bpy.data.fonts.load(p, check_existing=True)
            break
        except Exception:
            pass

def label(name, text, loc, size, align='CENTER', track=True):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = text
    cu.size = size * M
    cu.align_x = align
    cu.align_y = 'CENTER'
    if FONT:
        cu.font = FONT
    ob = bpy.data.objects.new(name, cu)
    col.objects.link(ob)
    ob.data.materials.append(MAT['label'])
    ob.location = Vector(loc) * M
    if track:
        c = ob.constraints.new('TRACK_TO')
        c.target = cam
        c.track_axis = 'TRACK_Z'
        c.up_axis = 'UP_Y'
    else:
        ob.rotation_euler = (math.pi / 2, 0, 0)
    return ob

def leader(name, a, b, r):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    mtx = Matrix.Translation((a + b) / 2 * M) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r * M, radius2=r * M,
                          depth=d.length * M, matrix=mtx)
    return mk(name, bm, MAT['leader'])

# exploded-view labels (left / right of the module)
OV = [  # text, label pos, anchor
    ("散热器：铜均热板 + 铝鳍片 + 热管", (80, -10, 90), (60, -10, 90), 'LEFT'),
    ("导热界面材料 TIM", (-80, -10, 43.4), (PCX - 26, -10, 43.4), 'RIGHT'),
    ("6 × HBM3e 显存堆叠", (-80, 12, 31), (PCX - 25.8, 12, 29.2), 'RIGHT'),
    ("硅中介层 CoWoS-S", (-80, 0, 25.5), (PCX - 27, 0, 24.4), 'RIGHT'),
    ("封装基板 + 加强框", (-80, 0, 19.3), (PCX - 34, 0, 19.3), 'RIGHT'),
    ("SXM 模组 PCB", (-80, 0, -1.2), (-70, 0, -1.2), 'RIGHT'),
    ("GPU 核心 GH100", (80, 0, 31), (PCX + 13.8, 0, 29.4), 'LEFT'),
    ("VRM：约 30 相电感 + 功率级", (80, 0, 7), (65.3, 0, 3), 'LEFT'),
    ("板对板连接器（模组背面）", (80, 22, -19.5), (PCX + 28, 22, -19.5), 'LEFT'),
]
for i, (t, p, a, al) in enumerate(OV):
    lb = label(f"Label_OV_{i}", t, p, 6.5, al)
    ld = leader(f"Leader_OV_{i}", (p[0] + (2 if al == 'RIGHT' else -2), p[1], p[2]), a, 0.3)
    show_between(lb, 112, 187)
    show_between(ld, 112, 187)

# close-up section labels (fixed, facing -Y, dark backing plate sized from the real text)
TS = 0.042
CL = [  # text, (x, z), align, anchor (x, z) or None
    ("HBM3e：逻辑 die + 8 层 DRAM", (0.2, 3.46), 'CENTER', (0.05, 3.24)),
    ("TSV 硅通孔", (0.45, 3.35), 'CENTER', (0.6, 2.95)),
    ("模封料", (-0.7, 2.85), 'CENTER', None),
    ("GPU 核心 GH100\n硅片约 0.78 mm", (-1.7, 2.85), 'CENTER', None),
    ("微凸点 μbump", (-2.1, 2.22), 'LEFT', (-1.35, 2.443)),
    ("硅中介层 CoWoS-S（约 0.1 mm）", (-2.1, 2.13), 'LEFT', (-0.9, 2.38)),
    ("C4 凸点 + 底部填充胶", (-2.1, 2.04), 'LEFT', (-0.6, 2.29)),
    ("封装基板：多层铜布线", (-2.1, 1.95), 'LEFT', (-0.3, 2.1)),
]
cl_labels = [label(f"Label_CU_{i}", t, (x, -0.15, z), TS, al, track=False)
             for i, (t, (x, z), al, a) in enumerate(CL)]
scn.view_layers[0].update()
for i, ((t, (x, z), al, a), lb) in enumerate(zip(CL, cl_labels)):
    w = lb.dimensions.x / M
    h = lb.dimensions.y / M
    cx = x + w / 2 if al == 'LEFT' else x
    pl = box(f"LabelPlate_CU_{i}", (w + 0.03, 0.002, h + 0.025), (cx, -0.13, z), MAT['plate'])
    show_between(lb, 286, 361)
    show_between(pl, 286, 361)
    if a:
        if al == 'LEFT':
            start = (x + w + 0.02, -0.12, z)
        else:
            start = (a[0], -0.12, z - h / 2 - 0.012)
        ld = leader(f"Leader_CU_{i}", start, (a[0], -0.02, a[1]), 0.003)
        show_between(ld, 286, 361)

# ---------------------------------------------------------------- viewport
scn.frame_set(1)
try:
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == 'VIEW_3D':
                sp = area.spaces.active
                sp.clip_start = 0.001
                sp.clip_end = 10
                sp.region_3d.view_perspective = 'CAMERA'
except Exception:
    pass

print("H200 build done:", len(col.all_objects), "objects,",
      len(SECT) + len(SECT_FINE), "section booleans, solver",
      SECT[0].modifiers['Section'].solver)

# ---------------------------------------------------------------- command line
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if "--out" in argv:
    OUT = os.path.abspath(argv[argv.index("--out") + 1])
    os.makedirs(OUT, exist_ok=True)
    scn.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "h200_sxm.blend"))
    print("saved", os.path.join(OUT, "h200_sxm.blend"))
