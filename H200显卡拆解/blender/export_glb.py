# 打开 build_h200.py 存下的 h200_sxm.blend，导出网页用的 h200.glb（另开一个 Blender 进程做，
# 建模和导出放在同一个进程里会崩）。
# blender -b blender/out/h200_sxm.blend -P blender/export_glb.py -- --out blender/out [--render]
#   h200.glb：frame 1 的完整件 + frame 300（封装落座、剖切刀在 y=0）的 __cut 剖切件，
#   被剖切的原件 extras 里 sect=1，剖切件 cut=1
#   --render：另外渲 4 张预览图（preview_001/150/262/330.png）和 15 秒视频
import bpy, os, sys

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[argv.index("--out") + 1]) if "--out" in argv else os.path.dirname(bpy.data.filepath)
scn = bpy.data.scenes["H200_SXM"]
col = bpy.data.collections["H200_SXM"]
for w in bpy.context.window_manager.windows:
    w.scene = scn

if "--render" in argv:
    im = scn.render.image_settings
    im.media_type, im.file_format = 'IMAGE', 'PNG'
    for f in (1, 150, 262, 330):
        scn.frame_set(f)
        scn.render.filepath = os.path.join(OUT, f"preview_{f:03d}.png")
        bpy.ops.render.render(write_still=True, scene=scn.name)
    im.media_type, im.file_format = 'VIDEO', 'FFMPEG'
    ff = scn.render.ffmpeg
    ff.format, ff.codec = 'MPEG4', 'H264'
    ff.constant_rate_factor, ff.ffmpeg_preset = 'HIGH', 'GOOD'
    scn.render.filepath = os.path.join(OUT, "h200_sxm_")
    bpy.ops.render.render(animation=True, scene=scn.name)

for ob in [o for o in col.objects if o.name.endswith("__cut")]:
    bpy.data.objects.remove(ob, do_unlink=True)
scn.frame_set(300)
dg = bpy.context.evaluated_depsgraph_get()
n = 0
for ob in [o for o in col.objects if o.type == 'MESH' and "Section" in o.modifiers]:
    ob["sect"] = 1
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    if len(me.vertices) == 0:
        bpy.data.meshes.remove(me)
        continue
    me.name = ob.name + "__cut"
    c = bpy.data.objects.new(ob.name + "__cut", me)
    col.objects.link(c)
    c.parent = ob.parent
    c["cut"] = 1
    n += 1
scn.frame_set(1)
skip = ("Label", "Leader", "SectionCutter", "H200_Cam")
for o in scn.objects:
    o.select_set(False)
for o in col.objects:
    if o.type in ('MESH', 'EMPTY') and not o.name.startswith(skip):
        o.hide_viewport = False
        o.hide_set(False)
        o.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects["H200_Module"]
path = os.path.join(OUT, "h200.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, use_active_scene=True, export_apply=True,
                          export_animations=False, export_extras=True, export_yup=True,
                          export_cameras=False, export_lights=False)
print("exported", path, n, "cut parts", round(os.path.getsize(path) / 1e6, 2), "MB")
