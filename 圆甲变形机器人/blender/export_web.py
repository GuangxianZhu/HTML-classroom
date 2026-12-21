import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
import robot, mats, anim
M = mats.make(); objs, order = robot.build(M, bpy.context.scene.collection); rig = anim.Rig(robot.JOINT, robot.PISTONS)
os.makedirs(HERE+'/out', exist_ok=True)
for o in bpy.data.objects:
    if o.type == 'EMPTY': o.rotation_mode = 'QUATERNION'
bpy.ops.export_scene.gltf(filepath=HERE+'/out/o35.glb', export_format='GLB', export_apply=True, export_animations=False, export_yup=False, export_texcoords=False, export_tangents=False, export_materials='EXPORT', export_attributes=False)
T0, T1 = -.6, 12.9; fr = [i for i in range(int((anim.TS+T1)*24)+1)]; out = []; gl = []
for i in fr:
    t = i/24; L, W = rig.pose(t)
    if t >= anim.TS+T0-1e-6:
        row = []
        for n in order: q = L[n].to_quaternion(); p = L[n].translation*.001; row.append((p.x, p.y, p.z, q.x, q.y, q.z, q.w))
        out.append(row); gl.append(anim.glow(t))
A = np.array(out, np.float32)
for i in range(1, len(A)):
    f = (A[i,:,3:]*A[i-1,:,3:]).sum(1) < 0; A[i][f, 3:] *= -1
A.tofile(HERE+'/out/tracks.f32'); json.dump(dict(order=order, frames=len(A), fps=24, T0=T0, glow=[[round(x, 3) for x in g] for g in gl]), open(HERE+'/out/tracks.json', 'w'))
print('frames', A.shape, os.path.getsize(HERE+'/out/o35.glb'))
