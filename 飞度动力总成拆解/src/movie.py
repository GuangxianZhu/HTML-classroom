"""Mobile visual guide. Renders the same GLB using an offscreen GL context, no web server."""
from pathlib import Path
import os,struct,json,sys,math,subprocess,time
from math import *
import numpy as np
from scipy.spatial.transform import Rotation
import moderngl as gl
from PIL import Image,ImageFont,ImageDraw
os.chdir(Path(__file__).resolve().parent.parent)
W,H=1080,1350;fps=24
lib=Path('out/FIT-eHEV.glb').read_bytes();size=struct.unpack_from('<I',lib,12)[0];j=json.loads(lib[20:20+size]);buf=memoryview(lib)[28+size:]
def attr(id):
 a=j['accessors'][id];bv=j['bufferViews'][a['bufferView']]
 return np.frombuffer(buf,{5123:np.uint16,5126:np.float32,5125:np.uint32,5121:np.uint8}[a['componentType']],count=a['count']*{'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']],offset=bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
ctx=gl.create_context(standalone=True,backend='egl')
prog=ctx.program(vertex_shader="""#version 330
in vec3 pos;in vec3 nor;in vec3 color;in float metal;in float rough;in float id;in float shade;
layout(std140) uniform Poses {mat4 origin[380];};
uniform mat4 vp;
out vec3 col;out vec3 n;out vec3 p;out float m;out float r;out float ao;
void main(){
 mat4 model=origin[int(id)];vec4 pt=model*vec4(pos,1.);
 gl_Position=vp*pt;col=color;n=normalize(mat3(model)*nor);p=pt.xyz;m=metal;r=rough;ao=shade;
}""",fragment_shader="""#version 330
in vec3 col;in vec3 n;in vec3 p;in float m;in float r;in float ao;
uniform vec3 eye;
out vec4 frag;
float sat(float a){return clamp(a,.0,1.);}
vec3 lamp(vec3 N,vec3 V,vec3 L,vec3 C){
 vec3 H=normalize(L+V);
 float e=1./(r*r)*2.+6.;
 float spec=pow(sat(dot(H,N)),e)*e*.13;
 return (spec*mix(vec3(.17),col,m)+col*(1.-m*.81)*.85)*C*sat(dot(N,L));
}
void main(){
 vec3 N=normalize(n),V=normalize(eye-p);
 if(dot(N,V)<0.)N=-N;
 vec3 R=reflect(-V,N);
 vec3 light=lamp(N,V,normalize(vec3(-.55,-.62,.83)),vec3(1.6,1.49,1.37))
 +lamp(N,V,normalize(vec3(.87,-.48,.52)),vec3(.88,1.12,1.36))
 +lamp(N,V,normalize(vec3(-.34,.83,.63)),vec3(.91,1.32,1.65));
 float t=R.z;
 float w=.04+r*.28;
 float env=.16+.12*t+smoothstep(.45-w,.47+w,t)*.67+.8*(1.-smoothstep(.025,.07+w,abs(t-.16)))+.7*(1.-smoothstep(.03,.07+w,abs(t+.58)));
 env+=1.65*pow(abs(R.x*.8+R.y*.6),20.);
 float fres=.68*pow(1.-sat(dot(N,V)),4.);
 light+=mix(vec3(.04),col,m)*env*(.9-.38*r)*vec3(.86,.94,1.)+fres*env*vec3(.6,.76,.87)+col*vec3(.17,.24,.34);
 light*=ao*ao*.49+ao*.32;
 light=light*(2.51*light+.03)/(light*(2.43*light+.59)+.14);
 frag=vec4(pow(light,vec3(.47)),1.);
}""")
ubo=ctx.buffer(reserve=380*64);prog['Poses'].binding=0;ubo.bind_to_uniform_block(0)
out=ctx.simple_framebuffer((W,H),components=4,samples=4);target=ctx.simple_framebuffer((W,H),components=4);out.use();ctx.enable(gl.DEPTH_TEST)
poses=[];data={};chain=json.load(open('work/data.json'))['chain']
for i,node in enumerate(j['nodes']):
 d=node['extras'];p=node.get('translation',[0,0,0]);pos=np.array(d['pivot'] if 'pivot' in d else [p[0]*1000,-p[2]*1000,p[1]*1000])*.001
 poses.append((d['motion'],pos,np.array(d['sep'])*.001,d['unit'],d['cover']))
 if d['cover']==3:continue
 key=(d['unit'],d['cover']);vv,ii,base=data.get(key,([],[],0))
 for pr in j['meshes'][node['mesh']]['primitives']:
  a=pr['attributes'];v=attr(a['POSITION']);n=attr(a['NORMAL']);ix=attr(pr['indices']);pbr=j['materials'][pr['material']]['pbrMetallicRoughness'];col=pbr['baseColorFactor'][:3];m=pbr.get('metallicFactor',1);r=pbr.get('roughnessFactor',1)
  col=np.broadcast_to(col+[m,r,i],(len(v),6));ao=attr(a['COLOR_0'])[:,0:1]/255 if 'COLOR_0' in a else np.ones((len(v),1))
  vv.append(np.hstack([v[:,[0,2,1]]*[1,-1,1],n[:,[0,2,1]]*[1,-1,1],col,ao]).astype('f'));ii.append(ix.astype(np.uint32)+base);base+=len(v)
 data[key]=(vv,ii,base)
vas={}
for key,(vv,ii,c) in data.items():
 vas[key]=ctx.vertex_array(prog,[(ctx.buffer(np.concatenate(vv).tobytes()),'3f 3f 3f 1f 1f 1f 1f','pos','nor','color','metal','rough','id','shade')],ctx.buffer(np.concatenate(ii).tobytes()))
def normalize(a):return a/np.linalg.norm(a)
def look(eye,tar,fov=31):
 z=normalize(eye-tar);x=normalize(np.cross([0,0,1],z));y=np.cross(z,x)
 view=np.eye(4);view[:3,:3]=np.array([x,y,z]);view[:3,3]=-view[:3,:3]@eye
 f=1/tan(radians(fov/2));pr=np.array([[f,0,0,0],[0,f*W/H,0,0],[0,0,-1.0005,-.004],[0,0,-1,0]])
 pr[1,2]=-.029
 vp=pr@view;prog['vp'].write(vp.T.astype('f').tobytes());prog['eye'].value=tuple(eye)
 return vp
def matrices(e,t,lock,spin,ex):
 data=np.identity(4,dtype=np.float32)[None].repeat(380,axis=0);ctr=-t*89/26;free=-e*41/33
 angles={'eng':e,'gen':-e*56/35,'cam':e*.5,'drv':-ctr*54/22,'ctr':ctr,'out':t,'free':free,'fan':spin,'pressure':ctr}
 for i,(k,pos,sep,g,h) in enumerate(poses):
  p=pos+sep*ex;r=0;sc=1
  if k in angles:
   r=angles[k]
   if k=='pressure':p[0]-=lock*.0062
  elif k.startswith('plate'):
   u=int(k[5]);r=ctr if u%2 else free;p[0]-=u*.00082*lock
  elif k.startswith('ln'):
   a=(int(k[2:])+e*17/tau)%len(chain);ii=int(a);jj=(ii+1)%len(chain);ff=a-ii
   for l in [0,1]:p[l+1]+=(chain[ii][l]*(1-ff)+chain[jj][l]*ff)*.001-pos[l+1]
  elif k:
   a=e-[0,3*pi,pi,2*pi][int(k[3])];o=44.7*sin(a);z=44.7*cos(a);ln=sqrt(135**2-o**2)
   if k.startswith('pis'):p[2]+=(z+ln)*.001
   elif k.startswith('rod'):p[1]-=o*.001;p[2]+=z*.001;r=-asin(o/135)
   elif k.startswith(('val','spr')):
    jj=int(k[4]);u=degrees(a)%720-(500 if jj else 0);w=219 if jj else 236
    lift=8.2*sin(pi*u/w)**2 if 0<u<w else 0
    if k.startswith('val'):p[2]-=.001*lift;p[1]-=(1 if jj else -1)*lift*.000465
    else:sc=1-lift/21
  data[i,:3,3]=p;data[i,1,1]=cos(r);data[i,1,2]=-sin(r)*sc;data[i,2,1]=sin(r);data[i,2,2]=cos(r)*sc
 ubo.write(np.ascontiguousarray(data.transpose(0,2,1)).tobytes())
def smooth(x):
 a=max(0,min(1,x));return a*a*(3-2*a)
def mix(a,b,u):return a*(1-u)+b*u
core='ice tim air gear mg1 mg2 pcu lock diff'
layout=core+' hv ipu axle wheel'
base=(0,-210,476)
# on-screen number, title, energy flow, subsystem, view target, azimuth, elevations, width, speed, rpm
scenes=[
 (3.5,'待机','总成剖视','直连离合器断开，两台电机与曲轴都静止。','发动机停止   /   车轮静止',core,base,24,39,22,18,1.12,0,0),
 (4.5,'纯电','前后布局','电池在后部，电能沿橙色高压线送到前舱。','动力电池  →  PCU  →  驱动电机',layout,(0,974,400),57,73,59,50,4.14,22,0),
 (4.5,'混动','四缸发动机','曲轴带动发电机。此时发动机与车轮分离。','发动机  →  发电机  →  PCU','ice air tim',(-222,-193,517),-38,-9,15,9,.766,45,2421),
 (4.5,'加速','同轴双电机','前后两台电机共用轴线，转速各自独立。','发电机 ＋ 电池  →  PCU  →  驱动电机','mg1 mg2', (283,-280,340),62,19,22,12,.58,72,4800),
 (4.5,'直驱','离合器接合','红色压盘压紧摩擦片，接通机械传动路径。','直驱从动轮  →  离合器  →  中间轴','lock',(104,-142,289),31,13,15,-6,.197,96,-1),
 (4.5,'直驱','固定速比齿轮','高速巡航时，发动机可以直接驱动车轮。','发动机  →  直驱齿轮  →  差速器','gear lock diff',(123,-136,341),78,128,28,35,.77,96,-1),
 (4.5,'回收','反拖发电','车轮带动驱动电机发电，车轮转向保持不变。','车轮  →  驱动电机  →  PCU  →  电池','axle diff wheel gear mg1 mg2 pcu lock',(25,-88,324),24,-22,27,39,2.14,56,0),
 (4.0,'回收','高压电池','回收的能量存入 4 个模组，共 48 节电芯。','PCU  →  高压配电  →  锂离子电池','ipu',(0,2630,360),36,7,43,62,1.10,56,0),
 (3.5,'混动','动力总成','双电机与直连离合器配合，切换动力路径。','日常电驱  /  高速直驱  /  制动回收',core,base,47,23,27,14,1.16,45,2421)]
def position(i,u):
 duration,mode,name,txt,route,units,center,a,b,el1,el2,width,v,rpm=scenes[i]
 al=radians(mix(a,b,u));beta=radians(mix(el1,el2,u));ex=0
 if i==3:ex=smooth((u-.09)/.72)*.98
 tar=np.array(center).astype(float)*.001
 if i==3:tar+=np.array([.415,-.052,0])*ex;width+=.20*ex
 if i==1:tar[0]=.04;tar[1]=1.005
 if i==6:tar[0]=mix(.043,-.043,u)
 if i in [0,8]:tar[0]=.025
 eye=tar+np.array([sin(al)*cos(beta),-cos(al)*cos(beta),sin(beta)])*(width/(2*tan(radians(31/2))))*(1.05-.075*u)
 return eye,tar,ex,v,rpm
def render(i,u):
 duration,mode,name,txt,route,units,*_=scenes[i]
 eye,tar,ex,v,rpm=position(i,u);r=v*1000/(pi*.603*60);l=r*89/26*33/41;tm=u*duration
 if rpm<0:rpm=l
 lock=1. if i in (4,5) else 0.
 e=.7+tm*tau*rpm/60/84
 if i==4:
  lock=smooth((tm-.85)/1.42)
  if tm<1.6:e+=(1.6-tm)**2*1.1
 t=.13+tm*tau*r/60/84
 matrices(e,t,lock,tm*2.5 if v else 0,ex)
 out.use();out.clear(0,0,0,0,depth=1);vp=look(eye,tar)
 for (unit,h),vao in vas.items():
  if unit in units.split() and not h:vao.render()
 ctx.copy_framebuffer(target,out)
 im=Image.frombytes('RGBA',(W,H),target.read(components=4),'raw','RGBA',0,-1)
 return im,vp,lock
fonts={}
def font(s,b=0,m=0):
 k=s,b,m
 if k not in fonts:
  p='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf' if m else '/usr/share/fonts/opentype/noto/NotoSansCJK-'+('Bold' if b else 'Regular')+'.ttc'
  fonts[k]=ImageFont.truetype(p,s,index=0 if m else 2)
 return fonts[k]
C='#60ddf4';mute='#9bb2c5';wh='#e6f3ff';gold='#ffb96e';mint='#79e3b6'
yy,xx=np.mgrid[0:H,0:W];glow=np.exp(-((xx-556)**2+(yy-646)**2)/274000)
bg=Image.fromarray(np.uint8(np.array([9,17,27])+np.array([26,39,47])*glow[:,:,None]))
g=ImageDraw.Draw(bg,'RGBA')
for x in range(0,W,54):g.line((x,0,x,H),fill=(165,207,251,12))
for y in range(0,H,54):g.line((0,y,W,y),fill=(165,207,251,12))
def label(g,x,y,txt,col=wh,s=30,b=0,m=0,anchor='lm'):
 g.text((x,y),txt,fill=col,font=font(s,b,m),anchor=anchor)
panels=[]
for i,(duration,mode,name,txt,route,units,*_) in enumerate(scenes):
 a=bg.copy();g=ImageDraw.Draw(a)
 co=mint if mode=='回收' else gold if mode in ['加速','直驱'] else C
 label(g,53,58,'FIT  e:HEV',C,37,1);label(g,279,60,'GR3   /   2022   /   FF',mute,24,0,1)
 label(g,1025,55,'%02d  /  %02d'%(i+1,len(scenes)),mute,26,0,1,'rm')
 g.line((51,100,1026,100),'#324656',2)
 g.rounded_rectangle((52,138,194,215),14,'#102632',co,2)
 label(g,122,174,mode,co,40,1,0,'mm')
 label(g,222,170,name,wh,58,1)
 label(g,54,261,txt,'#c9dce9',35)
 g.rounded_rectangle((53,1068,1027,1173),19,'#101f2d','#365264',2)
 label(g,540,1118,route,co,35,1,0,'mm')
 label(g,53,1229,'动力系统教学模型',mute,28)
 label(g,1026,1229,'结构示意  ·  慢速演示',mute,26,0,0,'rm')
 panels.append(a)
def draw(i,u):
 im,vp,lock=render(i,u);a=panels[i].copy();a.paste(im,mask=im.getchannel('A'));g=ImageDraw.Draw(a,'RGBA')
 # animate cable arrows
 if i==1:
  path=[(-236,2630,355),(-236,2379,347),(-236,2040,244),(-236,1890,200),(-236,610,200),(-220,350,208),(113,184,241),(196,87,425),(196,-61,533),(196,-128,535)]
  pts=[]
  for x,y,z in path:
   q=vp@np.array([x*.001,y*.001,z*.001,1]);pts.append(np.array([W*(.5+.5*q[0]/q[3]),H*(.5-.5*q[1]/q[3])]))
  ds=np.array([0]+[np.linalg.norm(b-c) for b,c in zip(pts,pts[1:])]).cumsum()
  for n in range(8):
   d=((n+u*8)%8)*ds[-1]/8;l=min(len(ds)-1,np.searchsorted(ds,d,side='right'))
   f=normalize(pts[l]-pts[l-1]);p=pts[l-1]+(d-ds[l-1])*f;v=np.array([f[1],-f[0]])*7
   g.polygon([tuple(p+f*15),tuple(p+v-f*8),tuple(p-v-f*8)],'#ffe073')
 if i==4:
  label(g,540,1010,'压紧' if lock>=.99 else '分离' if lock<.01 else '接合中',gold,32,1,0,'mm')
 for k in range(len(scenes)):
  x=53+k*109;g.rounded_rectangle((x,1290,x+99,1298),4,'#344655')
  val=1 if k<i else u if k==i else 0
  if val>.01:g.rounded_rectangle((x,1290,x+99*val,1298),4,C)
 return a
if __name__=='__main__':
 if 'preview' in sys.argv:
  for i in range(len(scenes)):
   for z in (0,1):draw(i,z).save('work/scene%d%d.png'%(i,z))
 else:
  pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-f','rawvideo','-s',f'{W}x{H}','-pixel_format','rgb24','-r',str(fps),'-i','pipe:0','-an','-c:v','libx264','-threads','3','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','-y','out/FIT-eHEV-Mobile.mp4'],stdin=subprocess.PIPE)
  start=time.time()
  for i,s in enumerate(scenes):
   n=round(s[0]*fps)
   for x in range(n):
    u=x/(n-1);pipe.stdin.write(draw(i,u).tobytes())
   print('shot',i,round(time.time()-start,2),flush=True)
  pipe.stdin.close();assert pipe.wait()==0
