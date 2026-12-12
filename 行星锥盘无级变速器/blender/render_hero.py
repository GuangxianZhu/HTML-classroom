#!/usr/bin/env python3
"""行星锥盘无级变速器：产品宣传风格的剖切主图（一张静帧）。

风格：沿主轴把 -x 侧的零件拉开（爆炸图），露出行星盘；材质只用白、金属、深灰、透明四种；
只有行星盘和主动轮/压盘/内外环的接触点用一种绿色发光强调；低机位、浅景深、浅色渐变背景。

模型直接调用 build_variator.py 生成（同一份 params.json），本脚本只改材质、灯光、相机和后期。

用法：
  blender -b --factory-startup -P blender/render_hero.py -- --out blender/out [--samples 384] [--res 2400x1600]
  pip install bpy && python blender/render_hero.py --out blender/out --preview
输出：<out>/hero_variator.png（最终图）、hero_raw.png（未加背景和辉光的原始渲染）
"""
import argparse
import math
import os
import runpy
import sys
import tempfile

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TAU = 2 * math.pi
GREEN = (0.42, 0.86, 0.16)          # 强调色（线性值，大约是 #A8EF6E 一类的荧光绿）


def parse():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "out"))
    ap.add_argument("--samples", type=int, default=384)
    ap.add_argument("--res", default="2400x1600")
    ap.add_argument("--preview", action="store_true", help="小图、少采样，用来调构图")
    ap.add_argument("--cpu", action="store_true")
    ap.add_argument("--exposure", type=float, default=-1.0)
    return ap.parse_known_args(argv)[0]


ARGS = parse()
OUT = os.path.abspath(ARGS.out)
os.makedirs(OUT, exist_ok=True)

# ---------- 1. 用原脚本建模 ----------
tmp = tempfile.mkdtemp(prefix="variator_")
saved_argv = sys.argv
sys.argv = [saved_argv[0], "--out", tmp]
B = runpy.run_path(os.path.join(HERE, "build_variator.py"), run_name="__main__")
sys.argv = saved_argv

sc = bpy.context.scene
ROOT = bpy.data.objects["ROOT_variator"]
PARTS = [o for o in bpy.data.objects if "variant" in o.keys()]
by = {}
for o in PARTS:
    by.setdefault(o["part"], {})[o["variant"]] = o


def get(key, var="full"):
    return by.get(key, {}).get(var)


# ---------- 2. 材质 ----------
def principled(name, base, metal=0.0, rough=0.5, coat=0.0, aniso=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*base, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if coat and "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.08
    if metal == 0 and "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = 0.35
    if aniso and "Anisotropic" in b.inputs:
        b.inputs["Anisotropic"].default_value = aniso
    return m


def ghost(name):
    """透明幽灵壳：中间几乎看穿，边缘（掠射角）有一点反光，阴影不挡光。"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    tr.inputs[0].default_value = (0.97, 0.985, 1.0, 1)
    gl = nt.nodes.new("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = 0.04
    gl.inputs["Color"].default_value = (1, 1, 1, 1)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.2
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.015
    mr.inputs["To Max"].default_value = 0.22
    nt.links.new(lw.outputs["Fresnel"], mr.inputs["Value"])
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(mr.outputs["Result"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    # 阴影光线直接穿过
    lp = nt.nodes.new("ShaderNodeLightPath")
    tr2 = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix2 = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Shadow Ray"], mix2.inputs["Fac"])
    nt.links.new(mix.outputs[0], mix2.inputs[1])
    nt.links.new(tr2.outputs[0], mix2.inputs[2])
    nt.links.new(mix2.outputs[0], out.inputs["Surface"])
    return m


def emissive(name, col, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*col, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


MAT = dict(
    white=principled("hero_white", (0.80, 0.81, 0.80), 0.0, 0.42, coat=0.15),
    polish=principled("hero_polish", (0.95, 0.95, 0.96), 1.0, 0.045),
    steel=principled("hero_steel", (0.62, 0.64, 0.66), 1.0, 0.16),
    machined=principled("hero_machined", (0.30, 0.31, 0.32), 1.0, 0.40),
    darkmetal=principled("hero_darkmetal", (0.10, 0.11, 0.12), 1.0, 0.32),
    dark=principled("hero_dark", (0.045, 0.048, 0.052), 0.0, 0.58),
    dark_cut=principled("hero_dark_cut", (0.11, 0.12, 0.13), 0.0, 0.62),
    silver=principled("hero_silver", (0.74, 0.76, 0.78), 1.0, 0.30, aniso=0.4),
    ghost=ghost("hero_ghost"),
    glow=emissive("hero_glow", GREEN, 18.0),
)

# 原脚本的材质名 → 新材质
REMAP = {
    "in": "steel", "in_mark": "steel", "in_cut": "machined",
    "planet": "polish", "p_mark": "polish", "planet_cut": "machined",
    "out": "white", "out_mark": "white", "out_cut": "white",
    "slider": "steel", "slider_cut": "machined",
    "ring": "steel", "ring_cut": "machined",
    "adj": "white", "adj_cut": "white",
    "spring": "darkmetal", "spring_cut": "darkmetal",
    "alu": "dark", "alu_dk": "dark", "alu_cut": "dark_cut", "alu_dk_cut": "dark_cut",
    "motor": "dark", "motor_cut": "dark", "fan": "dark", "fan_cut": "dark",
    "knob": "dark", "knob_cut": "dark", "steel": "steel", "steel_cut": "machined",
    "dark": "dark", "red": "dark", "dial": "white", "key": "steel",
}
PART_OVERRIDE = {"out_shaft": "steel", "worm": "steel", "hw_shaft": "steel", "tbox_lid": "dark"}


def restyle(o):
    over = PART_OVERRIDE.get(o["part"])
    for i, slot in enumerate(o.material_slots):
        nm = slot.material.name if slot.material else ""
        key = REMAP.get(nm, "steel")
        if over and not nm.endswith("_cut"):
            key = over
        o.data.materials[i] = MAT[key]


# ---------- 3. 沿主轴炸开：-x 侧的压盘、调速环、行星架板、输出轴往镜头方向拉出来，露出行星盘 ----------
EXPLODE = {            # 沿 -x 拉出的距离（mm）
    "press": 34, "ring_cam": 62, "car_n": 96, "out_shaft": 96,
    "slider0n": 96, "slider1n": 96, "slider2n": 96, "slider3n": 96, "slider4n": 96, "slider5n": 96,
}
SHOW = {"sun", "press", "in_shaft", "seat", "spring", "car_p", "car_n", "out_shaft", "ring_fixed", "ring_cam",
        "adapter", "motor", "fan_cover", "tbox_lid"}
show = []
for key, vs in by.items():
    o = vs["full"]
    if key in SHOW or key.startswith(("planet", "slider", "tie")):
        show.append(o)
        o.location.x -= EXPLODE.get(key, 0)
for o in bpy.data.objects:
    if o.type == "MESH":
        o.hide_render = o not in show
        o.hide_viewport = o not in show
for o in show:
    restyle(o)
keep_planet = {f"planet{i}" for i in range(len(B["PLANET_ANG"]))}
PLANET_ANG = B["PLANET_ANG"]


def in_quad(a):
    return False


# ---------- 4. 接触点的绿色光弧 ----------
GIN, GOUT, RS, RR, E = B["GIN_REF"] / 2, B["GOUT_REF"] / 2, B["RS"], B["RR"], B["E_REF"]


def arc_tube(name, x, r, a_mid, span, rad, n=10):
    """绕 X 轴、半径 r、轴向位置 x 的一段圆弧管；两端收细。被剖掉的那一象限不画。"""
    bm = bmesh.new()
    steps = 40
    rings = []
    for k in range(steps + 1):
        t = k / steps
        a = a_mid - span / 2 + span * t
        if in_quad(a):
            continue
        c = Vector((x, r * math.cos(a), r * math.sin(a)))
        tang = Vector((0, -math.sin(a), math.cos(a)))
        nrm = Vector((0, math.cos(a), math.sin(a)))
        bin_ = tang.cross(nrm)
        taper = 1.0 if span > 6 else math.sin(math.pi * t) ** 0.6
        rr = rad * max(taper, 0.08)
        rings.append([bm.verts.new(c + rr * (math.cos(TAU * j / n) * nrm + math.sin(TAU * j / n) * bin_)) for j in range(n)])
    for i in range(len(rings) - 1):
        A, Bv = rings[i], rings[i + 1]
        for j in range(n):
            bm.faces.new((A[j], A[(j + 1) % n], Bv[(j + 1) % n], Bv[j]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(MAT["glow"])
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    o.parent = ROOT
    o.visible_shadow = False
    o.visible_diffuse = False      # 不把周围的零件照绿
    return o


for i, a in enumerate(PLANET_ANG):
    if f"planet{i}" not in keep_planet:
        continue
    arc_tube(f"glow_in{i}", GIN + 0.15, RS + 0.25, a, math.radians(60), 1.4)       # 主动轮刃口 ↔ 行星盘
    arc_tube(f"glow_out{i}", GOUT + 0.15, RR - 0.25, a, math.radians(44), 1.4)     # 定环刃口 ↔ 行星盘
# 拉开的压盘、调速环：刃口整圈描一道细绿线（它们本来压在行星盘的另一面）
arc_tube("glow_press", -(GIN + 0.1) - EXPLODE["press"], RS + 0.1, 0, TAU * 0.999, 0.8)
arc_tube("glow_ringcam", -(GOUT + 0.1) - EXPLODE["ring_cam"], RR - 0.1, 0, TAU * 0.999, 0.8)

# ---------- 5. 换成真实尺寸（毫米 → 米），景深才对 ----------
ROOT.scale = (0.001, 0.001, 0.001)
bpy.context.view_layer.update()

# ---------- 6. 灯光、地面、相机 ----------
for o in [o for o in bpy.data.objects if o.type in ("LIGHT", "CAMERA")]:
    bpy.data.objects.remove(o, do_unlink=True)

w = bpy.data.worlds.new("hero_world")
w.use_nodes = True
bg = w.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.20, 0.21, 0.22, 1)   # 背景另外合成，这里暗一点，金属反射才有黑白对比
bg.inputs[1].default_value = 0.12
sc.world = w


def area(name, loc, target, energy, size, size_y=None, shape="RECTANGLE"):
    lt = bpy.data.lights.new(name, "AREA")
    lt.energy = energy
    lt.shape = shape
    lt.size = size
    lt.size_y = size_y or size
    o = bpy.data.objects.new(name, lt)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
    return o


C0 = (0.0, 0.0, 0.03)
area("key", (-0.45, -0.55, 0.75), C0, 70, 0.35, 0.25)          # 左前上方大柔光箱
area("strip_top", (0.05, -0.15, 0.70), C0, 22, 0.9, 0.04)    # 顶部细长灯条：给金属拉出一条高光
area("rim", (0.55, 0.45, 0.35), C0, 45, 0.25, 0.6)            # 右后轮廓光
area("fill", (0.60, -0.55, 0.05), C0, 12, 0.8, 0.8)          # 右前低位补光
area("under", (-0.10, -0.30, -0.35), C0, 5, 0.8, 0.8)        # 地面反光

# 影子接收面（只要影子）
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=2.0)
me = bpy.data.meshes.new("floor")
bm.to_mesh(me)
bm.free()
floor = bpy.data.objects.new("floor", me)
floor.location = (0, 0, -0.106)
floor.is_shadow_catcher = True
floor.visible_glossy = False          # 不然金属会把它当成一块大白板反射出来
floor.visible_diffuse = False
sc.collection.objects.link(floor)

cd = bpy.data.cameras.new("hero_cam")
cd.lens = 45
cd.sensor_width = 36
cd.clip_start, cd.clip_end = 0.005, 20
cam = bpy.data.objects.new("hero_cam", cd)
sc.collection.objects.link(cam)
sc.camera = cam
CAM_LOC = Vector((-0.34, -0.30, 0.16))
CAM_AT = Vector((-0.005, 0.0, 0.008))
FOCUS = Vector((0.0, -0.035, 0.030))          # 朝镜头那几个行星盘
cam.location = CAM_LOC
q = (CAM_AT - CAM_LOC).to_track_quat("-Z", "Y")
cam.rotation_euler = (q @ __import__("mathutils").Quaternion((0, 0, 1), math.radians(-14))).to_euler()
cd.dof.use_dof = True
cd.dof.focus_distance = (FOCUS - CAM_LOC).dot((CAM_AT - CAM_LOC).normalized())
cd.dof.aperture_fstop = 2.5

# ---------- 7. 渲染设置 ----------
sc.render.engine = "CYCLES"
cy = sc.cycles
if not ARGS.cpu:
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for dev_type in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
            try:
                prefs.compute_device_type = dev_type
                prefs.get_devices()
                if any(d.type == dev_type for d in prefs.devices):
                    for d in prefs.devices:
                        d.use = d.type == dev_type
                    cy.device = "GPU"
                    print("Cycles device:", dev_type)
                    break
            except TypeError:
                continue
    except Exception as e:  # noqa: BLE001
        print("GPU setup failed, using CPU:", e)
if ARGS.preview:
    res = (720, 480)
    cy.samples = 48
else:
    res = tuple(int(v) for v in ARGS.res.split("x"))
    cy.samples = ARGS.samples
cy.use_denoising = True
cy.max_bounces = 10
cy.glossy_bounces = 6
cy.transparent_max_bounces = 16
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = res
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = "AgX"
sc.view_settings.exposure = ARGS.exposure
try:
    sc.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.render.image_settings.color_depth = "16"
raw_path = os.path.join(OUT, "hero_raw.png")
sc.render.filepath = raw_path
bpy.ops.render.render(write_still=True)
print("raw rendered:", raw_path)

# ---------- 8. 后期：浅色渐变背景 + 绿色辉光 ----------
img = bpy.data.images.load(raw_path)
img.colorspace_settings.name = "Non-Color"   # 直接拿显示空间的值，不做线性转换
W, H = img.size
px = np.empty(W * H * 4, dtype=np.float32)
img.pixels.foreach_get(px)
px = px.reshape(H, W, 4)   # 从下往上的行
rgb, al = px[..., :3], px[..., 3:4]
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]               # 0=底 1=顶
xx = np.linspace(-1, 1, W, dtype=np.float32)[None, :]
top, bot = np.array([0.975, 0.978, 0.982]), np.array([0.835, 0.845, 0.86])
bgc = bot + (top - bot) * (yy ** 0.8)[..., None]
bgc = bgc * (1 - 0.06 * (xx ** 2))[..., None]
comp = rgb * al + bgc * (1 - al)


def blur(a, r):
    """三次盒式模糊 ≈ 高斯；先缩小再放大，快。"""
    s = max(1, int(r // 6))
    small = a[::s, ::s]
    rr = max(1, int(r / s / 2))
    for _ in range(3):
        for ax in (0, 1):
            c = np.cumsum(np.pad(small, [(rr + 1, rr) if i == ax else (0, 0) for i in range(small.ndim)], mode="edge"),
                          axis=ax)
            if ax == 0:
                small = (c[2 * rr + 1:] - c[:-2 * rr - 1]) / (2 * rr + 1)
            else:
                small = (c[:, 2 * rr + 1:] - c[:, :-2 * rr - 1]) / (2 * rr + 1)
    big = np.repeat(np.repeat(small, s, axis=0), s, axis=1)[:a.shape[0], :a.shape[1]]
    return big


g = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
mask = np.clip((g - 0.12) * 4.0, 0, 1)[..., None] * al
src = mask * np.array(GREEN, dtype=np.float32)
diag = math.hypot(W, H)
glow = 1.4 * blur(src, diag * 0.005) + 0.9 * blur(src, diag * 0.018) + 0.5 * blur(src, diag * 0.05)
comp = 1 - (1 - np.clip(comp, 0, 1)) * (1 - np.clip(glow, 0, 1))      # 滤色叠加
out = np.concatenate([np.clip(comp, 0, 1), np.ones_like(al)], axis=2)
res_img = bpy.data.images.new("hero_out", W, H, alpha=False, float_buffer=True)
res_img.colorspace_settings.name = "Non-Color"   # 已经是显示空间的值，按原样写
res_img.pixels.foreach_set(out.astype(np.float32).ravel())
res_img.update()
final = os.path.join(OUT, "hero_variator.png")
res_img.filepath_raw = final
res_img.file_format = "PNG"
res_img.save()
print("saved:", final)
