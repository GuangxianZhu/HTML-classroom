# usage: blender -b --factory-startup -P film.py -- still <name> t1,t2,.. W H spp | render <gpuIndex> <f0> <f1> W H spp | save
import sys, os, math, random, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, numpy as np
from mathutils import Vector, Matrix, Quaternion, noise
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles')
import robot, mats, anim, scene
sc = bpy.context.scene; FPS = 24; T_END = 37.1; NF = int(T_END*FPS)
def coll(n): c = bpy.data.collections.new(n); sc.collection.children.link(c); return c
MT = mats.make(); C_BOT = coll('O35'); objs, order = robot.build(MT, C_BOT); C_ROOM = coll('ROOM'); crisp = scene.build(C_ROOM); C_FX = coll('FX'); C_CAM = coll('CAMERAS')
rig = anim.Rig(robot.JOINT, robot.PISTONS); ext = anim.Ext(robot.JOINT, robot.PISTONS); X0 = anim.REV0

def keys(ob, path, idx, fr, val, interp=1):
    ob.animation_data_create()
    ad = ob.animation_data
    if ad.action is None: ad.action = bpy.data.actions.new(ob.name)
    fc = ad.action.fcurve_ensure_for_datablock(ob, path, index=idx)
    n = len(fr); fc.keyframe_points.add(n); co = np.empty(n*2, np.float32); co[0::2] = fr; co[1::2] = val
    fc.keyframe_points.foreach_set('co', co); fc.keyframe_points.foreach_set('interpolation', np.full(n, interp, np.int32) if np.isscalar(interp) else interp); fc.update()
# ---------- bake robot ----------
F = list(range(0, NF+3)); D = {n: np.empty((len(F), 7)) for n in objs}; WP = {}; prev = {}
WATCH = ['hand_L','brush_L','brush_R','head','ankle_L','ankle_R','lidar','pauldron_L','cannon_L','pelvis','hand_R','knee_L','root']
for i, f in enumerate(F):
    tt = (f-1)/FPS; L, W = rig.pose(tt) if tt < X0-1e-6 else ext.pose(tt)
    for n, m in L.items():
        q = m.to_quaternion()
        if n in prev and prev[n].dot(q) < 0: q.negate()
        prev[n] = q; D[n][i] = (*(m.translation*.001), *q)
    WP[f] = {n: W[n].translation*.001 for n in WATCH}
for n, ob in objs.items():
    for k in range(3): keys(ob, 'location', k, F, D[n][:, k])
    for k in range(4): keys(ob, 'rotation_quaternion', k, F, D[n][:, 3+k])
print('IK max err mm', round(rig.err, 3), 'reach err', round(rig.rerr, 2))
# ---------- glow ----------
G = [anim.glow((f-1)/FPS) if (f-1)/FPS < X0-1e-6 else anim.glow2((f-1)/FPS) for f in F]
for gi, name in enumerate(('amber', 'led', 'eye')):
    m = MT[name]; nt = m.node_tree; b = nt.nodes['Principled BSDF'].inputs['Emission Strength']
    path = 'nodes["Principled BSDF"].inputs[%d].default_value' % list(nt.nodes['Principled BSDF'].inputs).index(b)
    keys(nt, path, 0, F, [m['base']*g[gi]*.8 for g in G])
core = bpy.data.lights.new('core', 'POINT'); core.color = (1,.42,.10); core.shadow_soft_size = .02; co = bpy.data.objects.new('core', core); C_FX.objects.link(co); co.parent = objs['lidar']; co.location = (0,-.0045,0); co.visible_camera = False
keys(core, 'energy', 0, F, [.30*max(0, g[0]-.05) for g in G])
# ---------- crisp ----------
TH = anim.TS+17.05; c0 = anim.CHIP*.001+Vector((0,0,.0052)); loc = []; rt = []; sucked = []
for f in F:
    d = (f-1)/FPS-TH
    if d < 0: loc.append(c0); rt.append((.05,.02,.7))
    else:
        v = Vector((-1.25,-.62,1.35)); R_ = anim.REST_P*.001; t = (f-1)/FPS
        if d < .275: p = c0+v*d+Vector((0,0,-4.9*d*d)); r = (.05+d*17,.02+d*11,.7+d*8)
        else:
            u = 1-math.exp(-(d-.275)*9); q = c0+v*.275; p = Vector((q.x+(R_.x-q.x)*u, q.y+(R_.y-q.y)*u, R_.z)); r = (.05,.03,2.9+.5*u)
        if t > anim.CLOSE+1.3:
            root = WP[f]['root']; ahead = (R_-root).xy.length
            if ahead < .150 or sucked: sucked.append(1); p = Vector((root.x, root.y, .058))
            elif ahead < .235: s_ = (.235-ahead)/.085; p = R_+(Vector((root.x,root.y,R_.z))-R_)*.10*s_; r = (.05,.03,3.4+5*s_)
        loc.append(p); rt.append(r)
for k in range(3): keys(crisp, 'location', k, F, [l[k] for l in loc]); keys(crisp, 'rotation_euler', k, F, [r[k] for r in rt])
# ---------- dust & sparks ----------
rnd = random.Random(3)
def emat(n, c, e):
    m = bpy.data.materials.new(n); m.use_nodes = True; I = m.node_tree.nodes['Principled BSDF'].inputs; I['Base Color'].default_value = (*c,1); I['Emission Color'].default_value = (*c,1); I['Emission Strength'].default_value = e; I['Roughness'].default_value = .9; return m
dm, sm = emat('dust', (.62,.58,.52), .0), emat('spark', (1,.50,.16), 60)
def ico(n, m):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1); me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); me.materials.append(m); return me
DI, SI = ico('dust', dm), ico('spark', sm)
for i in range(260):         # floating motes
    o = bpy.data.objects.new('mote', DI); C_FX.objects.link(o); r = rnd.uniform(.00022,.00062); o.scale = (r,r,r)
    p = Vector((rnd.uniform(-.9,.9), rnd.uniform(-.9,1.3), rnd.uniform(.02,.95))); v = Vector((rnd.gauss(0,.010), rnd.gauss(0,.010), rnd.gauss(-.002,.006)))
    for k in range(3): keys(o, 'location', k, [1, NF], [p[k], p[k]+v[k]*T_END])
def burst(t, pts, n, spd, life, mesh, size, grav, up=.4, drag=3.):
    f0 = round(t*FPS)+1
    for i in range(n):
        c = Vector(rnd.choice(pts)); d = Vector((rnd.gauss(0,1), rnd.gauss(0,1), abs(rnd.gauss(0,1))*up+.1)).normalized(); s = spd*rnd.uniform(.3,1.2); L_ = life*rnd.uniform(.5,1.1); r = size*rnd.uniform(.5,1.4)
        o = bpy.data.objects.new('p', mesh); C_FX.objects.link(o); nf = max(3, int(L_*FPS)); fr = [f0-1]+[f0+k for k in range(nf+1)]; ps = [c]; sz = [0]
        for k in range(nf+1):
            a = k/FPS; e = (1-math.exp(-drag*a))/drag if drag else a; p = c+d*s*e+Vector((0,0,-.5*grav*a*a)); p.z = max(p.z, .001); ps.append(p); sz.append(r*(1-(k/nf)**2))
        for k in range(3): keys(o, 'location', k, fr, [p[k] for p in ps]); keys(o, 'scale', k, fr, sz)
TS = anim.TS; seam = [Vector((.165*math.cos(a), .165*math.sin(a), .07)) for a in np.linspace(0, 6.28, 40)]
burst(TS+.62, seam, 200, .55, 1.9, DI, .00055, .05); burst(TS+.95, seam, 90, .4, 1.8, DI, .0005, .04)
def at(t, n): return WP[round(t*FPS)+1][n]
burst(TS+3.05, [at(TS+3.05,'ankle_L'), at(TS+3.2,'ankle_R')], 70, .5, 1.2, DI, .0006, .1, .15); burst(TS+11.4, [at(TS+11.45,'ankle_L')], 90, .8, 1.3, DI, .0007, .1, .15)
for t, n, k in ((8.75,'pauldron_L',26),(8.85,'pauldron_R' if False else 'pauldron_L',18),(11.55,'cannon_L',26),(9.25,'brush_L',22)): burst(TS+t, [at(TS+t, n)], k, 1.5, .45, SI, .00042, 7, .7, 1.2)
burst(TH, [c0], 26, .55, .6, DI, .0009, 7, .8, 1)
CL = anim.CLOSE
burst(CL-.05, seam, 110, .40, 1.5, DI, .0005, .04)
# ---------- cameras: (t0,t1, posA,posB, tgtA,tgtB, lens, fstop, focus) ; targets may be joint names ----------
SH = [
 (0.0, 3.05, (-.335,-.70,.050), (-.30,-.66,.055), 'veh', 'veh', 30, 5.6, 'pull'),
 (3.05,5.0, (.66,-.62,.33), (.40,-.40,.25), (0,0,.07), (0,-.02,.09), 45, 5.0, 'tgt'),
 (5.0, 6.9, (.30,-.33,.225), (.10,-.40,.20), (.03,-.05,.10), (.02,-.03,.11), 52, 5.6, (.02,-.11,.11)),
 (6.9,10.2, (.86,-.80,.20), (-.30,-1.02,.13), (.02,-.02,.10), (0,-.06,.19), 40, 8, (0,-.10,.14)),
 (10.2,13.0,(-.42,-.86,.055), (-.28,-.98,.050), (0,-.06,.20), (.0,-.08,.385), 28, 8, (0,-.14,.30)),
 (13.0,14.0,(.62,-.60,.52), (.50,-.66,.57), 'pauldron_L', 'pauldron_L', 62, 7, 'tgt'),
 (14.0,14.95,(.50,-.74,.36), (.45,-.70,.33), 'hand_L', 'hand_L', 66, 7, 'tgt'),
 (14.95,15.95,(.10,-.62,.60), (.02,-.55,.60), 'head', 'head', 74, 5.6, 'face'),
 (15.95,19.7,(.64,-1.16,.040), (-.14,-1.10,.055), (0,-.08,.300), (0,-.08,.312), 27, 8, (0,-.16,.32)),
 (19.7,21.5,(-.52,-1.10,.075), (-.50,-1.05,.070), (-.03,-.16,.245), (-.03,-.16,.225), 26, 7, 'gag'),
 (21.5,23.3,(-.36,-.66,.040), (-.33,-.62,.045), (-.075,-.235,.062), (-.075,-.235,.062), 34, 6.3, (-.092,-.262,.01)),
 (23.3,25.5,(.30,-1.16,.060), (.22,-1.08,.055), (0,-.10,.285), (0,-.10,.31), 27, 8, (0,-.16,.32)),
 (25.5,27.75,(-.46,-.80,.42), (-.36,-.84,.47), (0,-.09,.43), (0,-.09,.42), 44, 8, (0,-.17,.44)),
 (27.75,30.55,(1.08,-1.02,.13), (1.05,-.66,.17), (0,-.08,.315), (0,-.04,.13), 31, 8, (0,-.12,.22)),
 (30.55,34.25,(-.62,-.74,.46), (-.38,-.60,.40), (0,-.03,.12), (0,-.01,.07), 40, 7, (0,-.08,.10)),
 (34.25,37.1,(-.900,-.855,.050), (-.925,-.880,.044), (-.16,-.14,.085), (-.16,-.14,.075), 27, 6.3, 'home'),
]
cd = bpy.data.cameras.new('CAM'); cam = bpy.data.objects.new('CAM', cd); C_CAM.objects.link(cam); sc.camera = cam; cd.sensor_width = 36; cd.dof.use_dof = True; cd.clip_start = .005; cd.dof.aperture_blades = 7; cam.rotation_mode = 'QUATERNION'
CF = []; pq = None
def ease(u): return u*u*(3-2*u)
def cam_at(t, f):
    s = next((s for s in SH if s[0]-1e-6 <= t < s[1]-1e-6), SH[-1]); u = (t-s[0])/(s[1]-s[0]); e = .35*u+.65*ease(min(1,max(0,u)))
    pos = Vector(s[2]).lerp(Vector(s[3]), e)
    def T_(x):
        if x == 'veh': return anim.drive(t).translation*.001*.62+Vector((-.02,.0,.115))
        return Vector(x) if not isinstance(x, str) else WP[f][x]
    tg = T_(s[4]).lerp(T_(s[5]), e)
    if s[4] == 'head': tg = tg+Vector((0,0,.016))
    if s[4] == 'hand_L': tg = tg+Vector((.02,-.03,.0))
    h = .0016*(pos-tg).length; tg = tg+Vector([h*2.2*noise.noise((t*1.1, k*7.3, s[0])) for k in range(3)])
    pos = pos+Vector([h*1.2*noise.noise((t*.8, 40+k*5.1, s[0])) for k in range(3)])
    for t0, a in ((TS+3.08,.0016),(TS+11.41,.0045),(TS+11.75,.002),(anim.CLOSE,.0022)):
        d = t-t0
        if 0 < d < .5: tg.z += a*math.exp(-d*8)*math.sin(d*60)
    q = (tg-pos).to_track_quat('-Z','Y'); fc = s[8]; d_t = (tg-pos).length
    ax = (tg-pos).normalized(); dep = lambda p: (Vector(p)-pos).dot(ax)
    if fc == 'pull': fd = dep(c0)+(max(.3, dep(anim.drive(t).translation*.001+Vector((0,-.10,.07))))-dep(c0))*anim.soft((t-.75)/.9)
    elif fc == 'tgt': fd = d_t-.05
    elif fc == 'face': fd = d_t-.022
    elif fc == 'gag':
        r_ = dep((0,-.16,.33)); c_ = dep(c0); w = anim.soft((t-TS-15.2)/.7)*(1-anim.soft((t-TS-17.3)/.7)); fd = r_+(c_-r_)*w
    elif fc == 'home': r_ = max(.16, dep(WP[f]['root'])-.16); c_ = dep(anim.REST_P*.001); w = anim.soft((t-anim.CLOSE-1.2)/.6)*(1-anim.soft((t-anim.CLOSE-2.35)/.3)); fd = r_+(c_-r_)*w
    else: fd = dep(fc)
    return pos, q, fd, s
for f in F:
    pos, q, fd, s = cam_at(min((f-1)/FPS, T_END-1e-3), min(f, F[-1]))
    if pq is not None and pq.dot(q) < 0: q.negate()
    pq = q; CF.append((*pos, *q, fd, s[6], s[7]))
CF = np.array(CF)
# hard cuts: hold the old shot until half a frame before the cut, so motion blur never mixes two shots
shot = [next((i for i, s in enumerate(SH) if s[0]-1e-6 <= min((f-1)/FPS, T_END-1e-3) < s[1]-1e-6), 0) for f in F]
KF, KV, KI = [], [], []
for i, f in enumerate(F):
    if i and shot[i] != shot[i-1]: KI[-1] = 0; KF.append(f-.5); KV.append(CF[i]); KI.append(1)
    KF.append(f); KV.append(CF[i]); KI.append(1)
KV = np.array(KV); KI = np.array(KI, np.int32)
for k in range(3): keys(cam, 'location', k, KF, KV[:,k], KI)
for k in range(4): keys(cam, 'rotation_quaternion', k, KF, KV[:,3+k], KI)
keys(cd, 'dof.focus_distance', 0, KF, KV[:,7], KI); keys(cd, 'lens', 0, KF, KV[:,8], KI); keys(cd, 'dof.aperture_fstop', 0, KF, KV[:,9], KI)
# ---------- render settings ----------
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.020,.028,.045,1)
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'GPU'; cy.use_denoising = True; cy.denoiser = 'OPTIX'; cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .015
cy.max_bounces = 7; cy.diffuse_bounces = 3; cy.glossy_bounces = 4; cy.transmission_bounces = 5; cy.sample_clamp_indirect = 4; cy.sample_clamp_direct = 40; cy.caustics_reflective = False; cy.caustics_refractive = False; cy.use_light_tree = True
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .5
sc.render.use_persistent_data = True; sc.render.fps = FPS; sc.frame_start = 1; sc.frame_end = NF
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print(e)
sc.view_settings.exposure = .72
def gpus(which=None):
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); od = [d for d in p.devices if d.type == 'OPTIX']
    for d in p.devices: d.use = (d in od) and (which is None or od.index(d) == which)
    print('GPU', [d.name for d in p.devices if d.use])
def size(W, H, spp): sc.render.resolution_x = W; sc.render.resolution_y = H; cy.samples = spp
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--')+1:]
    if a[0] == 'still':
        gpus(); ts = [float(x) for x in a[2].split(',')]; W, H, spp = int(a[3]), int(a[4]), int(a[5]); size(W, H, spp); os.makedirs(HERE+'/test', exist_ok=True); ims = []
        for t in ts:
            t0 = time.time(); sc.frame_set(round(t*FPS)+1); sc.render.image_settings.file_format = 'PNG'; p = f'{HERE}/test/_s.png'; sc.render.filepath = p; bpy.ops.render.render(write_still=True); print(t, round(time.time()-t0, 1), 's')
            im = bpy.data.images.load(p, check_existing=False); x = np.empty(W*H*4, np.float32); im.pixels.foreach_get(x); ims.append(x.reshape(H,W,4)); bpy.data.images.remove(im)
        c = min(2, len(ims)); r = math.ceil(len(ims)/c); S_ = np.zeros((r*H, c*W, 4), np.float32); S_[...,3] = 1
        for i, x in enumerate(ims): S_[(r-1-i//c)*H:(r-i//c)*H, (i%c)*W:(i%c+1)*W] = x
        s = bpy.data.images.new('s', c*W, r*H); s.pixels.foreach_set(S_.ravel()); s.filepath_raw = f'{HERE}/test/{a[1]}.jpg'; s.file_format = 'JPEG'; s.save()
    elif a[0] == 'save':
        gpus(); size(1920, 804, 160)
        for i, s in enumerate(SH): sc.timeline_markers.new(f'S{i+1}', frame=round(s[0]*FPS)+1)
        bpy.ops.wm.save_as_mainfile(filepath=HERE+'/O35_film.blend', compress=True); print('saved')
    elif a[0] == 'render':
        import ctypes; ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
        gpus(int(a[1]) if int(a[1]) >= 0 else None); size(int(a[4]), int(a[5]), int(a[6])); out = HERE+'/'+(a[8] if len(a) > 8 else 'frames'); os.makedirs(out, exist_ok=True)
        sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.compression = 15
        fr = list(range(int(a[2]), int(a[3])+1)); fr = fr if (len(a) < 8 or a[7] != 'rev') else fr[::-1]
        for f in fr:
            p = f'{out}/f{f:04d}.png'; lk = p+'.lock'
            if os.path.exists(p): continue
            try: os.close(os.open(lk, os.O_CREAT | os.O_EXCL))
            except FileExistsError: continue
            t0 = time.time(); sc.frame_set(f); sc.render.filepath = f'{out}/_{a[1]}.png'; bpy.ops.render.render(write_still=True); os.replace(f'{out}/_{a[1]}.png', p); os.remove(lk); print('F', f, round(time.time()-t0, 2), flush=True)
