# colour-coded "where does each part go" clip.  blender -b -P breakdown.py -- <gpu> <dir> [still]
import sys, os, json, math, re, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view as w2c
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles')
import robot, mats, anim
sc = bpy.context.scene; M = mats.make(); objs, order = robot.build(M, sc.collection); rig = anim.Rig(robot.JOINT, robot.PISTONS)
G = [('core',(1,.19,.025),r'^(lidar|lidspin|lidcap)$','lidcap'),('chest',(.80,.53,.07),r'^(chest|collar)_','chest_L'),('paul',(.05,.47,.38),r'^pauldron_','pauldron_L'),('arm',(.10,.26,.86),r'^(shield|forepl|armpl)_','shield_L'),
     ('leg',(.69,.11,.19),r'^(thighpl|kneecap|skirt)_','thighpl_L'),('shin',(.33,.20,.74),r'^(shinpl|footpl)_','shinpl_L'),('wheel',(.21,.52,.075),r'^(pod|wheel)_','pod_L'),('brush',(.88,.88,.85),r'^(brmount|brush)_','brush_L'),('gun',(.60,.18,.04),r'^(cannon|roller|muzzle)_','cannon_L'),('pack',(.25,.36,.40),r'^pack$','pack')]
cache = {}
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    j, k = o.name.split('.')[:2]
    g = next((g for g in G if re.match(g[2], j)), None)
    if g and k in ('white','graph','gun','smoke','copper','rubber','dark','shellin'):
        f = {'white':1,'graph':.62,'gun':.7,'smoke':1,'copper':1.1,'rubber':.5,'dark':.16,'shellin':.30}[k]; key = (g[0], k)
        if key not in cache: cache[key] = mats.pbr('c_%s_%s' % key, tuple(min(1, c*f) for c in g[1]), .32, 0, .5 if k == 'white' else 0)
        o.data.materials[0] = cache[key]
# studio
import scene as sm; sm.C = sc.collection
fl = sm.mat('st', (.030,.075,.088), .55); n = 40; prof = [(-6,0),(1.6,0)]+[(1.6+1.2*math.sin(a), 1.2-1.2*math.cos(a)) for a in [i*math.pi/2/16 for i in range(1,17)]]+[(2.8,5)]
sm.mesh('cyc', [(x,y,z) for y, z in prof for x in (-7,7)], [(i*2,i*2+1,i*2+3,i*2+2) for i in range(len(prof)-1)], fl)
sm.area('k', (1.3,-1.5,1.7), (0,0,.2), 42, .7, .7, (1,.90,.78)); sm.area('r', (-1.5,.9,1.3), (0,0,.25), 40, .5, 1.1, (.55,.75,1)); sm.area('f', (-1.2,-1.6,.7), (0,0,.2), 11, 1.2, 1.2, (.85,.93,1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.035,.055,.065,1)
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.lens = 46; cd.shift_x = .125; cd.shift_y = .02
HOLD, SPD, T0, T1, END = 2.6, .5, -.1, 12.4, 3.2; FPS = 24; NF = int((HOLD+(T1-T0)/SPD+END)*FPS)
def Tof(f): s = f/FPS; return T0 if s < HOLD else min(T1, T0+(s-HOLD)*SPD)
def setp(T):
    L, W = rig.pose(T+anim.TS)
    for n_, m in L.items(): objs[n_].rotation_mode = 'QUATERNION'; objs[n_].location = m.translation*.001; objs[n_].rotation_quaternion = m.to_quaternion()
    g = anim.glow(T+anim.TS)
    for i, k in enumerate(('amber','led','eye')): M[k].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = M[k]['base']*g[i]*.7
    return W
def camera(f, W):
    u = f/NF; a = math.radians(-58+66*u); zt = W['root'].translation.z*.001*.80; global zs; zs = zt if f == 0 else zs+(zt-zs)*.10
    r = 1.62; tg = Vector((0,-.05,max(.09, zs))); cam.location = tg+Vector((r*math.sin(-a), -r*math.cos(a), .52-.12*u)); cam.rotation_euler = (tg-cam.location).to_track_quat('-Z','Y').to_euler()
a = sys.argv[sys.argv.index('--')+1:]; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); od = [d for d in p.devices if d.type == 'OPTIX']
for d in p.devices: d.use = d in od and (int(a[0]) < 0 or od.index(d) == int(a[0]))
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'GPU'; cy.samples = 64; cy.use_denoising = True; cy.denoiser = 'OPTIX'; cy.max_bounces = 5; cy.sample_clamp_indirect = 4; sc.render.use_persistent_data = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .55
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'
out = f'{HERE}/{a[1]}'; os.makedirs(out, exist_ok=True); still = [int(float(x)*FPS) for x in a[2].split(',')] if len(a) > 2 else None; meta = []
import ctypes; ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
for f in range(NF):
    T = Tof(f); W = setp(T); camera(f, W); bpy.context.view_layer.update(); row = {'T': round(T, 3)}
    for g in G: q = W[g[3]].translation*.001; c = w2c(sc, cam, q); row[g[0]] = [round(c.x*1920, 1), round((1-c.y)*1080, 1)]
    meta.append(row)
    if still is not None and f not in still: continue
    fp = f'{out}/b{f:04d}.png'
    if os.path.exists(fp): continue
    try: os.close(os.open(fp+'.lock', os.O_CREAT | os.O_EXCL))
    except FileExistsError: continue
    t0 = time.time(); sc.render.filepath = f'{out}/_{a[0]}.png'; bpy.ops.render.render(write_still=True); os.replace(sc.render.filepath, fp); os.remove(fp+'.lock'); print('F', f, NF, round(time.time()-t0, 2), flush=True)
json.dump(meta, open(out+f'/meta{a[0]}.json', 'w'))
# inset: the closed disc from above and from below, colour coded
if int(a[0]) <= 0:
    setp(-.6); objs['root'].location = (0,0,0); objs['root'].rotation_quaternion = (1,0,0,0); bpy.data.objects['cyc'].hide_render = True; sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
    cd.type = 'ORTHO'; cd.ortho_scale = .42; cd.shift_x = cd.shift_y = 0; sc.render.resolution_x = sc.render.resolution_y = 520
    for l in [o for o in bpy.data.objects if o.type == 'LIGHT']: l.data.energy *= .0
    for s, nm in ((-1,'top'),(1,'bot')):
        sm.area('i'+nm, (.6,s*1.6,.8), (0,0,0), 22, 1.4, 1.4, (1,1,1)); cam.location = (0,s*1.5,0); cam.rotation_euler = (Vector((0,-s,0))).to_track_quat('-Z','Z' if False else 'Y').to_euler(); sc.render.filepath = f'{out}/inset_{nm}.png'; bpy.ops.render.render(write_still=True)
