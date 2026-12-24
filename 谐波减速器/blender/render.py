"""出预览图。主轴横放：输入在右、输出在左。拆开图沿主轴挪，剖切图把靠近镜头的一半切掉。"""
import math
import os

import bpy
from mathutils import Matrix, Vector

from gear import P

EXPLODE = P["explode"]


def run(parts, out, fast=False):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device, sc.cycles.samples = "CPU", 6 if fast else 128
    sc.cycles.use_denoising = bool(getattr(bpy.app.build_options, "openimagedenoise", False))
    sc.cycles.max_bounces = 5
    sc.render.resolution_x, sc.render.resolution_y = (640, 320) if fast else (1600, 800)
    sc.render.image_settings.file_format, sc.render.image_settings.quality = "JPEG", 88
    sc.view_settings.view_transform = "Filmic"
    sc.view_settings.look = "Medium High Contrast"
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (.30, .34, .40, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = .55
    sc.world = w
    R = Matrix(((0, 0, 1, 0), (0, -1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))

    def aim(o, loc, at):
        o.location = loc
        o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    for loc, en, size, size_y in (((-150, -420, 520), 2.6e6, 420, 160), ((420, -300, 120), 1.0e6, 90, 420), ((60, 420, 360), 1.8e6, 500, 90)):
        lt = bpy.data.lights.new("a", "AREA")
        lt.energy, lt.shape, lt.size, lt.size_y = en, "RECTANGLE", size, size_y
        o = bpy.data.objects.new("a", lt)
        sc.collection.objects.link(o)
        aim(o, loc, (0, 0, 0))
    bpy.ops.mesh.primitive_plane_add(size=6000, location=(0, 0, -78))
    g = bpy.data.materials.new("floor")
    g.use_nodes = True
    b = g.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (.20, .22, .25, 1), .5
    bpy.context.object.data.materials.append(g)
    cd = bpy.data.cameras.new("cam")
    cd.clip_start, cd.clip_end = 1, 8000
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam

    def shot(name, loc, at, lens, ex=0, hide=()):
        for k, o in parts.items():
            o.matrix_world = R @ Matrix.Translation((0, 0, EXPLODE[k] * ex))
            o.hide_render = k in hide
        cd.lens = lens
        aim(cam, loc, at)
        sc.render.filepath = os.path.join(out, name)
        bpy.ops.render.render(write_still=True)
        print("rendered", name, flush=True)

    shot("render_exploded.jpg", (260, -900, 260), (22, 0, 12), 58, 1)
    shot("render_teeth.jpg", (330, -95, 70), (0, 0, 0), 105, 0, ("motor", "motor_face", "adapter", "bolts_case"))
