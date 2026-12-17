from parts import *
import bpy
from math import *
from pathlib import Path
from mathutils import Vector,Quaternion,Euler
ratio=89/26; drive=54/22; direct=33/41
def anim(k,p,e,t,lock,fan=0):
 pos=p.copy();rot=0;sc=V((1,1,1));ctr=-t*ratio;free=-e/direct
 if k.startswith(('pis','rod','val','gas','spr')):
  i=int(k[3]);a=e-[0,3*pi,pi,2*pi][i];o=44.7*sin(a);z=44.7*cos(a);length=sqrt(135**2-o**2)
  if k.startswith('pis'):pos.z+=(z+length)*.001
  elif k.startswith('rod'):
   pos.y-=o*.001;pos.z+=z*.001;rot=-asin(o/135)
  elif k.startswith('gas'):sc.z=max(.01,(181-z-length)/32)
  else:
   j=int(k[4]);deg=degrees(a)%720;u=deg-(500 if j else 0)
   lift=(8.2*sin(pi*u/(219 if j else 236))**2 if 0<u<(219 if j else 236) else 0)
   if k.startswith('val'):pos.z-=.001*lift;pos.y-=(1 if j else -1)*lift*.000465
   else:sc.z=1-lift/21
 elif k.startswith('ln'):
  w=(int(k[2:])+e*17/(2*pi))%len(chain);i=int(w)
  pos.y,pos.z=[((1-w+i)*chain[i][j]+(w-i)*chain[(i+1)%len(chain)][j])*.001 for j in (0,1)]
 elif k.startswith('plate'):
  i=int(k[5]);rot=ctr if i%2 else free;pos.x-=i*.00082*lock
 elif k=='pressure':pos.x-=lock*.0062;rot=ctr
 elif k=='fan':rot=fan
 else:rot={'eng':e,'gen':-e*56/35,'cam':e*.5,'drv':-ctr*drive,'ctr':ctr,'out':t,'free':free}.get(k,0)
 return pos,rot,sc
def pose(s,keys,local):
 for k,obs in keys.items():
  for ob in obs:
   p,r,sc=anim(k,local[ob],.71,.12,0)
   ob['pivot']=[round(a*1000,4) for a in local[ob]]
   ob.location=p;ob.rotation_euler.x=r;ob.scale=sc
def finish(s,keys,local,objs,cols,covers,collection):
 s.frame_start=1;s.frame_end=900
 # consecutive operating points. Integrated angles preserve crank/rod and gear phase.
 states=[(1,'01  HYBRID  /  混动发电',45,2350,0),(151,'02  BOOST  /  加速',70,4800,0),(301,'03  LOCK-UP  /  高速直驱',95,-1,1),(451,'04  REGEN  /  减速回收',50,0,0),(601,'05  READY  /  待机',0,0,0),(691,'06  EV  /  纯电行驶',22,0,0),(811,'07  HYBRID  /  混动发电',45,2350,0)]
 for f,name,_,_,_ in states:s.timeline_markers.new(name,frame=f)
 e=.71;t=.12;lock=0;fan=0;frames=[]
 for f in range(1,901):
  _,_,v,r,l=next(a for a in reversed(states) if f>=a[0])
  rpm=v*1000/(60*pi*.603)
  if r<0:r=rpm*ratio*direct
  lock+=max(-.1,min(.1,l-lock))
  frames.append((f,e,t,lock,fan))
  e+=r*tau/60/30/84;t+=rpm*tau/60/30/84;fan+=.076 if v else 0
 for k,obs in keys.items():
  for ob in obs:
   seq=[anim(k,local[ob],*row[1:]) for row in frames]
   vals=[(p.x,p.y,p.z,r,sc.z) for p,r,sc in seq]
   for j,col in enumerate(zip(*vals)):
    if max(col)-min(col)<.0000001:continue
    path=['location','location','location','rotation_euler','scale'][j];ind=[0,1,2,0,2][j]
    # key only changes in slope for constant-speed rotors
    keep=[i for i in range(len(col)) if i==0 or i==len(col)-1 or abs(col[i-1]+col[i+1]-2*col[i])>1e-9]
    if not ob.animation_data:ob.animation_data_create()
    if not ob.animation_data.action:ob.animation_data.action=bpy.data.actions.new(ob.name)
    act=ob.animation_data.action
    if not hasattr(act,'fcurves'):
     for i in keep:
      getattr(ob,path)[ind]=col[i];ob.keyframe_insert(data_path=path,index=ind,frame=i+1)
    else:
     fc=act.fcurves.new(path,index=ind)
     fc.keyframe_points.add(len(keep));fc.keyframe_points.foreach_set('co',np.array([(i+1,col[i]) for i in keep],dtype=np.float32).ravel())
     for pt in fc.keyframe_points:pt.interpolation='LINEAR'
     fc.update()
 for co in covers.values():co.hide_render=True
 for key in ['hv','ipu','wheel']:cols[key].hide_render=True
 ref=collection('00  DATUM  •  整车预留坐标')
 for n,p in [('FRONT_AXLE',(0,0,301.5)),('REAR_AXLE',(0,2530,301.5)),('HUB_L',(742.5,0,301.5)),('HUB_R',(-742.5,0,301.5)),('IPU_CENTRE',(0,2630,357)),('GROUND_ORIGIN',O),('CRANK_AXIS',(-205,*E)),('MOTOR_AXIS',(228,*G))]:
  ob=bpy.data.objects.new('REF_'+n,None);ob.empty_display_type='ARROWS';ob.empty_display_size=.08;ob.location=V(p)*.001;ob.show_name=True;ref.objects.link(ob)
 ref.hide_render=True
 env=collection('15  STUDIO   •   照明和镜头')
 def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
 def cam(n,loc,tar,length):
  da=bpy.data.cameras.new(n);ob=bpy.data.objects.new(n,da);env.objects.link(ob);ob.location=loc;aim(ob,tar);da.lens=length;da.clip_start=.008;return ob
 s.camera=cam('A   POWER UNIT', (1.08,-2.4,1.22),(.06,-.174,.47),54)
 cam('B   ENGINE',(-.69,-1.39,.745),(-.20,-.19,.534),71)
 cam('C   MOTOR',(1.64,-1,.80),(.245,-.24,.376),72)
 cam('D   LAYOUT',(2.45,-.42,3),(0,1.16,.38),31)
 for idx,(pos,power,size,col) in enumerate([((-.9,-1.2,2.3),85,1.6,(1,.93,.84)),((1.2,-.8,1.3),58,1.0,(.79,.89,1)),((-.2,.92,1.63),108,1.4,(.73,.87,1)),((-.6,-1,.16),21,.6,(.72,.85,1))]):
  data=bpy.data.lights.new('Softbox'+str(idx),'AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=col
  ob=bpy.data.objects.new(data.name,data);env.objects.link(ob);ob.location=pos;aim(ob,(0,-.15,.46))
 world=bpy.data.worlds.new('Slate');s.world=world;world.use_nodes=True;nd=world.node_tree.nodes;ln=world.node_tree.links
 bg=nd.get('Background');bg.inputs[0].default_value=(.36,.45,.58,1);bg.inputs[1].default_value=.66
 mix=nd.new('ShaderNodeMixShader');lp=nd.new('ShaderNodeLightPath');back=nd.new('ShaderNodeBackground');back.inputs[0].default_value=(.009,.019,.033,1)
 ln.new(lp.outputs[0],mix.inputs[0]);ln.new(bg.outputs[0],mix.inputs[1]);ln.new(back.outputs[0],mix.inputs[2]);ln.new(mix.outputs[0],nd.get('World Output').inputs[0])
 s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=False;s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG'
 for screen in bpy.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':
    vs=area.spaces.active
    vs.overlay.show_overlays=False;vs.clip_start=.003;vs.clip_end=150;vs.lens=52;vs.shading.type='SOLID';vs.shading.color_type='MATERIAL';vs.shading.light='STUDIO';vs.shading.studio_light='paint.sl';vs.shading.show_cavity=True;vs.shading.cavity_type='BOTH'
    vs.region_3d.view_location=(0,-.19,.474);vs.region_3d.view_distance=1.67;vs.region_3d.view_rotation=s.camera.rotation_euler.to_quaternion();vs.region_3d.view_perspective='PERSP'
 s.frame_set(1);bpy.context.view_layer.update()
 layer=bpy.context.view_layer;layer.name="01  前舱剖视"
 whole=s.view_layers.new("02  全系统 · 对接")
 both=s.view_layers.new("03  外观装配")
 whole.use=False;both.use=False
 def visit(lc,excluded):
  if lc.collection in excluded:lc.hide_viewport=True
  for ch in lc.children:visit(ch,excluded)
 visit(layer.layer_collection,set(list(covers.values())+[ref,cols['hv'],cols['ipu'],cols['wheel']]))
 visit(whole.layer_collection,set(list(covers.values())+[ref]))
 visit(both.layer_collection,{ref})
 bpy.context.view_layer.update()
 if Path('src/NOTES.md').exists():
  note=bpy.data.texts.new('00 • 阅读说明 / README');note.write(Path('src/NOTES.md').read_text())
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(Path('out/FIT-eHEV.blend').resolve()),compress=True)
