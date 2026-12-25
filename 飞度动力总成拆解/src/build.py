import os,sys,time,json
import bpy
from mathutils import Vector as V, Matrix as M
from math import *
from pathlib import Path
base=Path(__file__).resolve().parent;os.chdir(base.parent);sys.path.insert(0,str(base))
from parts import *
import engine,transaxle
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.name='FIT   /   eHEV    •    GR3'
s.unit_settings.system='METRIC';s.unit_settings.length_unit='MILLIMETERS'
s.render.fps=30
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
def linear(rgb):return [((int(rgb[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]+[1.]
mats={}
for key,(c,m,r) in mat.items():
 ma=bpy.data.materials.new('GR3_'+key);ma.use_nodes=True
 ma.diffuse_color=linear(c);ma.metallic=m;ma.roughness=r
 shader=ma.node_tree.nodes.get('Principled BSDF')
 for n,val in [('Base Color',linear(c)),('Metallic',m),('Roughness',r)]:shader.inputs[n].default_value=val
 mats[key]=ma
groups={'ice':'01  LEB • 发动机','tim':'02  DOHC • 正时机构','air':'03  进排气系统','mg1':'04  GEN • 发电电机','mg2':'05  H5 • 驱动电机','gear':'06  e-CVT • 平行轴齿轮组','lock':'07  直连离合器','diff':'08  主减速与差速器','pcu':'09  PCU • 功率控制单元','ipu':'10  IPU • 4 × 12 高压电池','hv':'11  高压线束','axle':'12  传动半轴','wheel':'13  车轮与制动器','case':'14  e-CVT • 箱体'}
def collection(n,parent=None):
 co=bpy.data.collections.new(n);(parent or s.collection).children.link(co);return co
cols={g:collection(v) for g,v in groups.items()};covers={}
engine.create();transaxle.create()
if (base/'electrics.py').exists():
 import electrics
 electrics.create()
if (base/'drive.py').exists():
 import drive
 drive.create()
print('objects',len(parts),'triangles',sum(sum(len(f)-2 for f in o.f) for o in parts),flush=True)
local={};objs=[];keys={}
for ix,p in enumerate(parts):
 name='%03d  '%(ix+1)+p.n; mesh=bpy.data.meshes.new(name)
 mesh.from_pydata([(V(v)-p.p)*.001 for v in p.v],[],p.f,shade_flat=False)
 colnames=list(dict.fromkeys(p.c))
 for c in colnames:mesh.materials.append(mats[c])
 if len(colnames)>1:mesh.polygons.foreach_set('material_index',np.array([colnames.index(i) for i in p.c],np.int32))
 mesh.update();mesh.set_sharp_from_angle(angle=radians(38))
 ob=bpy.data.objects.new(name,mesh);ob.location=p.p*.001
 co=cols[p.g]
 if p.h:
  if p.g not in covers:covers[p.g]=collection('＋ 外覆盖件 / '+p.g,co)
  co=covers[p.g]
 co.objects.link(ob)
 ob['unit']=p.g;ob['motion']=p.k;ob['sep']=list(p.d);ob['cover']=p.h;ob['code']=ix
 ob['label']=p.n
 objs.append(ob)
 if p.k:keys.setdefault(p.k,[]).append(ob)
 local[ob]=ob.location.copy()
print('Meshes ready',flush=True)
# Prepare static first-frame pose for generic glTF viewers
if (base/'rig.py').exists():
 import rig
 rig.pose(s,keys,local)
bpy.context.view_layer.update()
if not os.getenv('NOGLB'):
 bpy.ops.export_scene.gltf(filepath=str(Path('work/master.glb').resolve()),export_format='GLB',export_extras=True,export_animations=False,export_yup=True,export_cameras=False,export_lights=False,export_texcoords=False,export_tangents=False)
 print('GLB ready',flush=True)
json.dump({'chain':chain},open('out/chain.json','w'))
json.dump({'chain':chain,'sizes':{g:len([o for o in parts if o.g==g]) for g in groups}},open('work/data.json','w'))
if (base/'rig.py').exists() and not os.getenv('NORIG'):
 rig.finish(s,keys,local,objs,cols,covers,collection)
