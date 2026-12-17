"""FIT GR3 teaching model / millimetres. Blender XYZ, front = -Y."""
from math import *
import numpy as np
from mathutils import Vector as V, Matrix as M
from collections import defaultdict
O=(0,0,0); X=(1,0,0); Y=(0,1,0); Z=(0,0,1)
mat={
'cast':('919fa9',.67,.36),'alloy':('c0ced7',.70,.26),'silver':('e1e9ed',.72,.21),'polish':('c1d0dd',.89,.18),'shaft':('708398',.78,.26),'iron':('51637a',.70,.34),'dark':('263448',.56,.36),'black':('121c28',.32,.42),'rubber':('17202b',.05,.61),'tread':('202a35',.06,.54),'oil':('394045',.4,.32),
'blue':('00769f',.49,.26),'ice':('42d4f2',.42,.24),'red':('db3431',.35,.27),'yellow':('fbba40',.36,.25),'copper':('ed873d',.68,.23),'bronze':('b0632e',.62,.33),'gold':('ffb861',.61,.25),'orange':('fc641a',.16,.29),'ins':('ffc247',.42,.33),'board':('17615e',.28,.39),'cell':('38748c',.59,.26),'mint':('7ecfbd',.31,.27),'cer':('efeadc',.14,.36),'ink':('0e2639',.38,.26),'hot':('ff6a14',.12,.30),'fresh':('54c5ec',.2,.31)}
parts=[]; section=''; default=(0,0,0); active=None
def sect(g,d=O):
 global section,default
 section=g;default=d
class Piece:
 def __init__(self,n,p=O,k='',d=None,h=0):
  self.n=n;self.p=V(p);self.k=k;self.g=section;self.d=default if d is None else d;self.h=h
  self.v=[];self.f=[];self.c=[]
def part(n,p=O,k='',d=None,h=0):
 global active
 active=Piece(n,p,k,d,h);parts.append(active)
def geom(v,f,c,flip=False):
 ob=active; base=len(ob.v);ob.v.extend(v)
 ob.f.extend([tuple(base+i for i in (reversed(q) if flip else q)) for q in f]);ob.c.extend([c]*len(f))
def basis(a):
 if isinstance(a,str):
  return {'x':(V(Y),V(Z),V(X)),'y':(V(Z),V(X),V(Y)),'z':(V(X),V(Y),V(Z))}[a]
 w=V(a).normalized();u=(V(Z) if abs(w.z)<.95 else V(X)).cross(w).normalized()
 return u,w.cross(u),w
def rz(A):return M.Rotation(A,3,'Z')
def rx(A):return M.Rotation(A,3,'X')
def ry(A):return M.Rotation(A,3,'Y')
def add(p,q):return tuple(V(p)+V(q))
def ring(p,axis,r,a,t=0):
 u,v,w=basis(axis);return V(p)+u*(r*cos(a))+v*(r*sin(a))+w*t
def polar(x,yz,r,a):return (x,yz[0]+r*cos(a),yz[1]+r*sin(a))
def around(n,off=0):return [off+j*tau/n for j in range(n)]
def skin(n,m,closed=False):
 return [(i*n+j,i*n+(j+1)%n,((i+1)%m)*n+(j+1)%n,((i+1)%m)*n+j) for i in range(m if closed else m-1) for j in range(n)]
def lathe(p,ax,profile,c,n=40,a0=0,arc=tau):
 # profile (axial distance, radius), from outside bottom to outside top then inside
 u,v,w=basis(ax);p=V(p);full=abs(arc-tau)<.00001;N=n if full else n+1
 circ=[u*cos(a0+j*arc/n)+v*sin(a0+j*arc/n) for j in range(N)]
 verts=[];fs=[];ids=[]
 for t,r in profile:
  center=p+w*t;ids.append(len(verts));verts.extend([center+s*r for s in circ] if r>0 else [center])
 for i in range(len(profile)):
  nxt=(i+1)%len(profile); b,e=ids[i],ids[nxt];l=profile[i][1]>0;h=profile[nxt][1]>0
  if not(l or h):continue
  for j in range(n):
   k=(j+1)%N
   if not l:fs.append((b,e+k,e+j))
   elif not h:fs.append((b+j,b+k,e))
   else:fs.append((b+j,b+k,e+k,e+j))
 if not full:
  fs.append(tuple(reversed(ids)));fs.append(tuple(b+(n if profile[i][1] else 0) for i,b in enumerate(ids)))
 geom(verts,fs,c)
def cyl(p,ax,r,l,c,n=32,b=0,ri=0,rot=0,arc=tau):
 t=l/2;b=min(b,t*.88,(r-ri)*.42)
 profile=[(-t,r-b),(-t+b,r),(t-b,r),(t,r-b)] if b else [(-t,r),(t,r)]
 if ri>0 and b: profile.extend([(t,ri+b),(t-b,ri),(-t+b,ri),(-t,ri+b)])
 else: profile.extend([(t,ri),(-t,ri)])
 lathe(p,ax,profile,c,n,rot,arc)
def rod(p,q,r,c,n=16,b=0,ri=0):
 d=V(q)-V(p);cyl((V(p)+V(q))*.5,d,r,d.length,c,n,b,ri)
def box(p,s,c,b=0,R=None):
 p=V(p);r=V(s)*.5;x,y,z=r;b=min(b,min(s)*.44)
 def trans(pt):return p+(R@V(pt) if R is not None else V(pt))
 if not b:
  vs=[trans((i*x,j*y,k*z)) for k in (-1,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
  geom(vs,skin(4,2)+[(3,2,1,0),(4,5,6,7)],c);return
 vs=[];f=[]
 for zz,xx,yy,bv in [(-z,x-b,y-b,b*.06),(-z+b,x,y,b),(z-b,x,y,b),(z,x-b,y-b,b*.06)]:
  vs.extend(trans((i,j,zz)) for i,j in ((xx,yy-bv),(xx-bv,yy),(-xx+bv,yy),(-xx,yy-bv),(-xx,-yy+bv),(-xx+bv,-yy),(xx-bv,-yy),(xx,-yy+bv)))
 geom(vs,skin(8,4)+[tuple(reversed(range(8))),tuple(range(24,32))],c)
def shape(p,ax,points,width,c):
 u,v,w=basis(ax);p=V(p);n=len(points);vv=[p+u*x+v*y+w*o for o in [-width/2,width/2] for x,y in points]
 ccw=sum(points[i-1][0]*points[i][1]-points[i-1][1]*points[i][0] for i in range(n))>0
 geom(vv,skin(n,2)+[tuple(reversed(range(n))),tuple(range(n,2*n))],c,not ccw)
def tube(points,r,c,n=10,sm=0):
 ps=[V(p) for p in points]
 if sm:
  path=[]
  for i in range(len(ps)-1):
   a,b,d,e=ps[max(0,i-1)],ps[i],ps[i+1],ps[min(i+2,len(ps)-1)]
   for j in range(sm):
    t=j/sm
    path.append((2*b+(d-a)*t+(a*2-b*5+d*4-e)*(t*t)+(-a+b*3-d*3+e)*(t**3))*.5)
  ps=path+[ps[-1]]
 vv=[];u=None
 for i,p in enumerate(ps):
  w=(ps[min(len(ps)-1,i+1)]-ps[max(0,i-1)]).normalized()
  if u is None:u=basis(w)[0]
  else:u=(u-w*u.dot(w)).normalized()
  v=w.cross(u);vv.extend(p+(u*cos(a)+v*sin(a))*r for a in around(n))
 end=len(vv);geom(vv,skin(n,len(ps))+[tuple(reversed(range(n))),tuple(range(end-n,end))],c)
def bolt(p,ax='x',r=5,sign=1,c='silver'):
 w=basis(ax)[2]*sign;p=V(p)
 cyl(p+w*(r*.13),ax,r*1.21,r*.26,'dark',12)
 cyl(p+w*(r*.55),ax,r,r*.87,c,6,.16*r)
 cyl(p+w*r,ax,r*.47,.2,'dark',6)
def bolts(x,yz,rad,num,r=5,off=0,sign=1):
 for a in around(num,off):bolt(polar(x,yz,rad,a),'x',r,sign)
def ball(p,r,c,n=12):
 lathe(p,'z',[(r*sin(a),max(0,r*cos(a)) if i not in (0,n//2) else 0) for i,a in enumerate([-pi/2+j*tau/n for j in range(n//2+1)])],c,n)
def bearing(x,yz,r,ri,n=12):
 p=(x,*yz);t=(r-ri)*.23
 cyl(p,'x',r,2.8*t,'polish',40,.6,r-t);cyl(p,'x',ri+t,2.8*t,'silver',32,.5,ri)
 for a in around(n):ball(polar(x,yz,(r+ri)/2,a),t*1.16,'shaft',8)
def gear(x,yz,z,pitch,w,hole,phase=0,metal='alloy',face='shaft',style=1,helix=0):
 # involute section, 20 degrees. Slight backlash, matched module per pair
 m=2*pitch/z;root=pitch-m*1.22;tip=pitch+m*.96;base=pitch*cos(radians(20))
 def invol(r):
  a=acos(min(1,base/r));return tan(a)-a
 def half(r):return pi*.477/z+invol(pitch)-invol(r)
 inner=max(hole+1,root-m*1.6);pts=[]
 for a in around(z,phase):
  pts+=[(a-pi/z,root),(a-half(root)-.13*pi/z,root)]
  for s,ts in [(-1,[0,.33,.68,1]),(1,[1,.68,.33,0])]:
   for t in ts:
    r=max(base,root+.05*m)+(tip-max(base,root+.05*m))*t;pts.append((a+s*half(r),r))
  pts+=[(a+half(root)+.13*pi/z,root)]
 vs=[];N=len(pts);steps=[(-w/2,inner),(-w/2,None),(w/2,None),(w/2,inner)]
 for t,r in steps:
  vs.extend(polar(x+t,yz,r if r else rad,a+helix*t/w) for a,rad in pts)
 geom(vs,skin(N,4,True),metal)
 if not style:return
 hub=min(inner-1,hole+m*2.6)
 cyl((x,*yz),'x',inner+.05,w*.69,face,64,.7,hole)
 cyl((x,*yz),'x',hub,w+3,'alloy',44,1,hole)
 if inner-hub>14:
  for side in [-1,1]:
   cyl((x+side*w*.35,*yz),'x',inner-1,1,'polish',56,0,inner-3)
   for a in around(8,phase):
    q=polar(x+side*(w*.346),yz,(inner+hub)*.5,a);r=(inner-hub)*.27
    cyl(q,'x',r+.9,.55,'silver',14);cyl(add(q,(side*.42,0,0)),'x',r,.5,'dark',14)
def center(a,b):return hypot(b[0]-a[0],b[1]-a[1])
# phase of a gear facing a fixed mate on another shaft
def meshphase(a,b,na,nb,alpha=0):
 t=atan2(b[1]-a[1],b[0]-a[0]);return t+pi+((t-alpha)*na-pi)/nb
def pair(a,b,na,nb):
 L=center(a,b);return L*na/(na+nb),L*nb/(na+nb),meshphase(a,b,na,nb)
# Axes in the YZ plane
E=(-190,425);G=(-280,333);K=(-142,289);D=(0,301.5)
bores=[-328,-246,-164,-82]
def ax(x,pos):return (x,*pos)
def timingPath():
 # wrap the chain around all three sprockets with pitch radii 2:1
 c1,c2,c3=(-237,713),E,(-143,713);cs=[c1,c2,c3];rs=[34,17,34];ang=[]
 for i in range(3):
  a,b=cs[i],cs[(i+1)%3];d=V(b)-V(a);ang.append(atan2(d.y,d.x)-acos((rs[i]-rs[(i+1)%3])/d.length))
 pts=[]
 for i in range(3):
  a=ang[i-1];d=(ang[i]-a)%tau
  pts.extend(V(cs[i])+V((cos(t),sin(t)))*rs[i] for t in [a+d*j/32 for j in range(33)])
 pts.append(pts[0]);L=[0]
 for i in range(1,len(pts)):L.append(L[-1]+(pts[i]-pts[i-1]).length)
 return [(float(np.interp(l,L,[p.x for p in pts])),float(np.interp(l,L,[p.y for p in pts]))) for l in np.linspace(0,L[-1],2*round(L[-1]/(2*pi*34/34)),endpoint=False)]
chain=timingPath()
