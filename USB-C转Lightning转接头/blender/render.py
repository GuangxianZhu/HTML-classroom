"""渲染静态图: blender -b blender/adapter.blend -P blender/render.py -- hero|exploded|board|phone [宽] [采样]"""
import bpy, sys, os, json
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
a = sys.argv[sys.argv.index('--')+1:]
view = a[0]; W = int(a[1]) if len(a) > 1 else 960; SPP = int(a[2]) if len(a) > 2 else 64
sc = bpy.context.scene; ob = bpy.data.objects
EX = json.load(open(os.path.join(ROOT, 'src/explode.json')))
hide = {'hero': ['cable', 'phone'], 'exploded': ['cable', 'phone'], 'phone': [],
        'board': ['cable', 'phone', 'shell', 'front_cap', 'potting_top', 'shield_top', 'potting_bot']}[view]
for n in hide: ob[n].hide_render = True
if view == 'exploded':
    for n, d in EX.items(): ob[n].location = d
cam = {'hero': ((34, -44, 30), (2.6, 0, 0), 34), 'exploded': ((30, -88, 46), (-6, 0, .5), 88),
       'board': ((12, -24, 27), (2.6, 0, 0), 25), 'phone': ((-62, -88, 74), (18, 0, 0), 96)}[view]
c = bpy.data.cameras.new('c'); co = ob.new('c', c); sc.collection.objects.link(co); sc.camera = co
co.location = cam[0]; co.rotation_euler = (Vector(cam[1])-Vector(cam[0])).to_track_quat('-Z', 'Y').to_euler()
c.sensor_width = 36; dist = (Vector(cam[1])-Vector(cam[0])).length; c.lens = 36*dist/cam[2]; c.clip_end = 5000
def area(loc, tgt, size, power, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = col
    o = ob.new('l', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-40, 30, 90), (0, 0, 0), 60, 62000, (1, .97, .93))
area((70, -50, 40), (0, 0, 0), 35, 16000, (.88, .94, 1))
area((-60, -60, 25), (0, 0, 0), 25, 9000)
fl = {'exploded': -23, 'phone': -4.3}.get(view, -3.45)
bpy.ops.mesh.primitive_plane_add(size=3000, location=(0, 0, fl)); p = bpy.context.object
m = bpy.data.materials.new('floor'); m.use_nodes = True
b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
b.inputs['Base Color'].default_value = (.30, .32, .34, 1); b.inputs['Roughness'].default_value = .6; p.data.materials.append(m)
w = bpy.data.worlds.new('w'); w.use_nodes = True; sc.world = w
w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .68, .75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.max_bounces = 6
sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .03
try: sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: sc.cycles.use_denoising = False; print('no denoiser', e)
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.resolution_x = W; sc.render.resolution_y = int(W*9/16)
sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = os.path.join(ROOT, 'images', view+'.jpg')
for n in dir(sc.render):
    if n.startswith('use_stamp'): setattr(sc.render, n, False)   # 图片里不写文件路径
bpy.ops.render.render(write_still=True)
