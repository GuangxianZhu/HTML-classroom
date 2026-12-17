import bpy, math
from math import pi
s=bpy.context.scene;meshes=[o for o in s.objects if o.type=='MESH'];print('objects',len(meshes),'actions',len(bpy.data.actions))
def motion(n):return next(o for o in meshes if o['motion']==n)
def x(n):return motion(n).rotation_euler.x
def pos(n):return motion(n).location
def close(a,b,eps=.00008):
 assert abs(a-b)<eps,(a,b)
assert len(meshes)==328 and s.frame_end==900
assert len([o for o in meshes if '电芯' in o.name])==48
assert len([o for o in meshes if o['motion'].startswith('val')])==16
assert len(s.timeline_markers)==7
for i in [1,17,144,280,322,350,394,475,591,615,720,746,850,900]:
 s.frame_set(i)
 close(2*x('cam'),x('eng'));close(x('gen'),-1.6*x('eng'));close(x('free'),-x('eng')*41/33)
 close(x('ctr'),-x('out')*89/26);close(x('drv'),-x('ctr')*54/22)
 for j in range(4):
  dx=pos('pis'+str(j))-pos('rod'+str(j));close(dx.length,.135)
  close(pos('pis'+str(j)).z,.425+.0447*math.cos(x('eng')-(j==1 or j==2)*pi)+math.sqrt(.135**2-(.0447*math.sin(x('eng')))**2))
for a,b in [(333,387),(498,529),(615,663),(748,780)]:
 s.frame_set(a);r0=x('eng');t0=x('out')
 s.frame_set(b);r1=x('eng');t1=x('out')
 if a==333:close((r1-r0)/(t1-t0),89/26*33/41)
 else:close(r1-r0,0)
 if a==615:close(t0,t1)
 else:assert t1>t0
print('PASS / gears, cam sync, connecting rod, mode changes')
assert len(s.view_layers)==3
for layer in s.view_layers:
 print(layer.name,sum(o.visible_get(view_layer=layer) for o in meshes))
assert len(bpy.data.texts)>0
