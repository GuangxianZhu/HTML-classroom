import bpy, sys, os, math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
from geo import *; import mats, kin
from mathutils import Vector
M=mats.build(); S=bpy.context.scene
PARTS=[]   # (empty, 爆炸位移 z, 落位顺序 0..1)
def part_e(name,dz,order,parent=None,loc=(0,0,0)):
    e=empty('装配_'+name,parent,loc); PARTS.append((e,dz,order,Vector(loc))); return e
P2=lambda a,r:(r*cos(rad(a)),r*sin(rad(a)))
def add(a,b): return (a[0]+b[0],a[1]+b[1])
def ang(a,b): return math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))
def dist(a,b): return math.hypot(a[0]-b[0],a[1]-b[1])
# ---------- 轴位 ----------
T=(0,-8.0); C=(0,1.0); O=(0,0)   # O:指针轴,离中心轮轴 1 mm
mc,m3,m2,mb=.085,.085,.10,.12
Fo=add(T,P2(40,mc*(kin.NC+kin.N4)/2))
d1=m2*(kin.N2+kin.N3P)/2; d2=m3*(kin.N3+kin.N4P)/2
def two(a,ra,b,rb,side):
    d=dist(a,b); x=(ra*ra-rb*rb+d*d)/(2*d); y=math.sqrt(ra*ra-x*x)*side; u=((b[0]-a[0])/d,(b[1]-a[1])/d)
    return (a[0]+x*u[0]-y*u[1],a[1]+x*u[1]+y*u[0])
Th=two(C,d1,Fo,d2,1); B=add(C,P2(141,mb*(kin.NB+kin.N2P)/2))
print('Fo',Fo,'Th',Th,'B',B,'B-Th',dist(B,Th))
# ---------- 通用零件 ----------
def jewel(parent,x,y,z,r=.42,chaton=True,s=1):
    if chaton: lathe('金套筒',[(r*1.02,z-.22),(r*1.02,z+.03),(r*1.10,z+.06),(r*1.38,z+.06),(r*1.46,z+.02),(r*1.46,z-.22)],M['brassp'],parent,(x,y,0),64)
    ri=.085*s
    lathe('红宝石',[(ri,z-.2),(ri,z-.06),(r*.30,z-.045),(r*.62,z+.0),(r*.86,z+.035),(r*1.0,z+.02),(r*1.02,z-.02),(r*1.02,z-.2)],M['ruby'],parent,(x,y,0),64,closed=True,angle=50)
    lathe('轴尖',[(0,z+.02),(ri*.6,z+.015),(ri*.85,z-.02),(ri*.85,z-.4)],M['bevel'],parent,(x,y,0),24)
import random; random.seed(4)
def screw(parent,x,y,z,r=.42,mat='blue',h=.22):
    a=random.uniform(0,180)
    slot=affinity.rotate(box(-r*2,-r*.13,r*2,r*.13),a,origin=(0,0))
    extrude('螺钉',circ(0,0,r).difference(slot),z,z+h,r*.13,M[mat],M[mat],parent,(x,y,0))
    lathe('螺钉座',[(0,z+h*.35),(r*.93,z+h*.35),(r*.93,z-.05)],M[mat],parent,(x,y,0),32)
    lathe('沉头亮边',[(r*1.04,z-.02),(r*1.12,z+.012),(r*1.30,z+.012),(r*1.36,z-.01)],M['bevel'],parent,(x,y,0),48)
def pillar(parent,x,y,z0,z1,r,mat='bevel',waist=.6):
    h=z1-z0
    lathe('立柱',[(r,z0),(r,z0+h*.12),(r*waist,z0+h*.22),(r*waist,z1-h*.22),(r,z1-h*.12),(r,z1)],M[mat],parent,(x,y,0),40)
# ---------- 主夹板 / 表壳圈 ----------
root=empty('机芯')
well=circ(*T,5.75,96)
plate=circ(0,0,16,128).difference(well)
holes=unary_union([circ(*q,.5) for q in [(-13.2,-4.6),(13.4,3.6)]])
extrude('主夹板',plate.difference(holes),-1.5,0,.16,M['plate'],M['bevel'],root,s=.62)
extrude('底板',circ(0,0,15.9,128),-2.2,-1.75,.03,M['floor'],M['dark'],root,s=1.1)
lathe('陷井亮圈',[(5.76,-1.7),(5.62,-1.7),(5.62,-.12),(5.72,.03),(5.98,.03),(6.02,-.02)],M['bevel'],root,(*T,0),160)
lathe('表壳圈',[(16.08,-2.2),(16.08,.75),(16.35,1.25),(17.35,1.42),(18.0,1.1),(18.3,.35),(18.3,-1.4),(17.9,-2.4),(16.1,-2.5)],M['steelb'],root,(0,0,0),220,angle=20)
lathe('表壳亮边',[(16.02,.5),(16.02,.9),(16.32,1.32),(16.42,1.30)],M['bevel'],root,(0,0,0),220)
# 柄头
crown=empty('柄头',root,(18.3,0,-.55)); crown.rotation_euler=(0,rad(90),0)
kn=Polygon([pol(1.75+(.10 if i%2 else 0),2*pi*(i//2*2+(i%2)*1)/88) for i in range(88)])
extrude('表冠',kn,.5,2.1,.12,M['sun'],M['bevel'],crown); lathe('柄轴',[(.8,-.2),(.8,.55)],M['bevel'],crown)
for a in (32,66,176,343):
    screw(root,*P2(a,13.2),0,.5)
# 弧形刻字(鎏金)
FT=next((p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',r'C:\Windows\Fonts\georgiab.ttf') if os.path.exists(p)),None)
font=bpy.data.fonts.load(FT) if FT else None
def arc_text(s,r,a0,size,step):
    for i,ch in enumerate(s):
        if ch==' ': continue
        cu=bpy.data.curves.new('刻字','FONT'); cu.body=ch; cu.font=font or cu.font; cu.size=size; cu.align_x='CENTER'; cu.extrude=.02; cu.materials.append(M['brassp'])
        o=bpy.data.objects.new('刻字',cu); a=a0+i*step; o.location=(*P2(a,r),.015); o.rotation_euler=(0,0,rad(a+90)); link(o,root)
arc_text('TOURBILLON',12.7,206,.85,3.75)
arc_text('18000 A/h',12.7,302,.85,3.75)
# ---------- 轮系 ----------
SPIN={}
def spin(name,loc,parent): e=empty('转轴_'+name,parent,(*loc,0)); SPIN[name]=e; return e
def arbor(p,z0,z1,r=.17): lathe('轴',[(0,z0),(r*.5,z0),(r*.5,z0+.15),(r,z0+.2),(r,z1-.2),(r*.5,z1-.15),(r*.5,z1),(0,z1)],M['bevel'],p,(0,0,0),32)
def pin(p,N_,m,z0,z1): extrude('小齿轮',gear_outline(N_,m,True),z0,z1,.03,M['bevel'],M['bevel'],p)
def collar(p,z,r,mat='brassp'): lathe('轮毂',[(.1,z+.12),(r*.7,z+.12),(r*.8,z+.09),(r,z)],M[mat],p,(0,0,0),48)
# 发条盒
eb=part_e('发条盒',9,.10,root); sb=spin('barrel',B,eb)
extrude('发条盒齿圈',gear_outline(kin.NB,mb).difference(circ(0,0,4.9)),.30,.75,.04,M['brass'],M['brassp'],sb)
lathe('盒壁',[(5.15,.35),(5.15,1.62),(5.2,1.7),(5.38,1.7),(5.43,1.65),(5.43,.4)],M['brass'],sb,(0,0,0),160)
extrude('盒底',circ(0,0,5.3),.2,.34,.02,M['brass'],M['brassp'],sb)
sp=[];n=1500
for i in range(n):
    u=i/(n-1); r=1.12+(5.08-1.12)*u**.86; sp.append(pol(r,-2*pi*13*u))
ribbon('发条',sp,.085,.42,1.52,M['steel'],sb)
lathe('盒轴',[(0,1.9),(1.0,1.9),(1.08,1.8),(1.08,.3)],M['bevel'],sb,(0,0,0),64)
# 第四轮
e4=part_e('四轮',13,.18,root); s4=spin('fourth',Fo,e4)
extrude('四轮片',wheel(kin.N4,mc,5),.50,.68,.02,M['brass'],M['brassp'],s4); collar(s4,.68,.62); pin(s4,kin.N4P,m3,.85,1.75); arbor(s4,.05,3.1)
# 第三轮
e3=part_e('三轮',17,.26,root); s3=spin('third',Th,e3)
extrude('三轮片',wheel(kin.N3,m3,5),1.2,1.38,.02,M['brass'],M['brassp'],s3); collar(s3,1.38,.66); pin(s3,kin.N3P,m2,1.62,2.5); arbor(s3,.05,3.1)
# 中心轮
e2=part_e('二轮',21,.34,root); s2=spin('centre',C,e2)
extrude('二轮片',wheel(kin.N2,m2,5),1.98,2.18,.022,M['brass'],M['brassp'],s2); collar(s2,2.18,.78); pin(s2,kin.N2P,mb,.2,1.1); arbor(s2,.02,3.1,.24); lathe('轮轴伸出段',[(.0,2.9),(.15,2.9),(.15,3.92),(.12,3.95),(0,3.95)],M['bevel'],s2,(0,0,0),32)
# ---------- 夹板(桥板) ----------
Z0,Z1=2.72,3.5
FEET_B=[add(B,P2(a,7.25)) for a in (72,163,247)]
crw=add(B,P2(38,4.42))
br=ring(6.25,4.75,96)
for a in (72+0,163,247,322): br=br.union(taper((0,0),1.0,P2(a,5.4),.62))
br=affinity.translate(br,*B).union(circ(*B,2.0)).union(circ(*crw,1.25))
for f in FEET_B: br=br.union(taper(f,1.05,add(B,tuple(.72*(f[i]-B[i]) for i in (0,1))),1.5).difference(circ(*B,5.0)))
foot1=add(Fo,P2(-20,3.9)); foot2=add(Th,P2(52,4.3))
tr=unary_union([taper(C,1.25,Th,1.2),taper(Th,1.2,Fo,1.15),taper(Fo,1.15,foot1,.95),taper(Th,1.2,foot2,.95),circ(*C,1.45),circ(*O,1.35),circ(*Th,1.45),circ(*Fo,1.4),circ(*foot1,1.1),circ(*foot2,1.1)])
tr=fillet(tr,.9); br=fillet(br,.45).difference(tr.buffer(.14,quad_segs=24)); br=br.buffer(-.12).buffer(.12,quad_segs=24)
if isinstance(br,MultiPolygon): br=max(br.geoms,key=lambda g:g.area)
JH=.62
tr=tr.difference(unary_union([circ(*q,JH) for q in (C,Th,Fo)])); br=br.difference(circ(*B,.9))
ebr=part_e('发条夹板',26,.46,root); etr=part_e('轮系夹板',30,.56,root)
extrude('发条夹板',br,Z0,Z1,.17,M['bridge'],M['bevel'],ebr); extrude('轮系夹板',tr,Z0,Z1,.17,M['bridge'],M['bevel'],etr)
for f in FEET_B: pillar(ebr,*f,0,Z0+.05,.85,waist=.8)
for f in (foot1,foot2): pillar(etr,*f,0,Z0+.05,.8,waist=.8)
esc=part_e('桥板螺钉',38,.72,root)
for f in FEET_B: screw(esc,*f,Z1,.55)
for f in (foot1,foot2): screw(esc,*f,Z1,.55)
ej=part_e('红宝石轴承',34,.66,root)
for q,r in ((C,.46),(Th,.42),(Fo,.42)): jewel(ej,*q,Z1-.02,r,s=2 if q is C else 1)
# 棘轮 / 冠轮 / 止动爪
er=part_e('棘轮',42,.78,root)
rat=empty('棘轮',er,(*B,0)); rat.rotation_euler.z=rad(38)
extrude('棘轮片',wheel(48,.115,0),Z1+.02,Z1+.34,.05,M['sun'],M['bevel'],rat)
cr=empty('冠轮',er,(*crw,0)); cr.rotation_euler.z=rad(kin.mesh(38,48,28,38))
extrude('冠轮片',wheel(28,.115,0),Z1+.02,Z1+.34,.05,M['sun'],M['bevel'],cr)
screw(er,*B,Z1+.34,.95,h=.26); screw(er,*crw,Z1+.34,.6,h=.22)
ck=add(B,P2(118,3.95)); tip=add(B,P2(106,2.92))
cl=fillet(unary_union([circ(*ck,.5),taper(ck,.36,add(B,P2(108,3.2)),.17),taper(add(B,P2(108,3.2)),.16,tip,.03)]),.05)
extrude('止动爪',cl,Z1+.02,Z1+.30,.05,M['steel'],M['bevel'],er); screw(er,*ck,Z1+.28,.32,h=.16)
extrude('爪垫',circ(*ck,.62),Z0+.2,Z1+.02,.04,M['bridge'],M['bevel'],ebr)
# ---------- 陀飞轮 ----------
C0=kin.C0
ef=part_e('固定轮',6,.05,root,)
fx=empty('固定轮座',ef,(*T,0)); fx.rotation_euler.z=rad(C0); mf=.075
extrude('固定轮',wheel(kin.NF,mf,0).difference(circ(0,0,2.35)),-.35,-.12,.02,M['brass'],M['brassp'],fx)
lathe('固定轮环',[(2.4,-1.75),(2.4,-.2),(2.72,-.2),(2.72,-1.75)],M['steelb'],fx,(0,0,0),128)
lathe('飞行轴承座',[(0,-.0),(.7,-.0),(.95,-.12),(.95,-1.75)],M['bevel'],fx,(0,0,0),96)
for i in range(3): screw(fx,*P2(60+120*i,1.65),-1.72,.34)
ecg=part_e('笼架下板',12,.60,root); cage=spin('cage',T,ecg)
Ex,Px=3.3,kin.D
low=gear_outline(kin.NC,mc).difference(circ(0,0,4.42,96))
for a in (60,180,300): low=low.union(taper((0,0),.55,P2(a,4.55),.34))
low=low.union(taper((0,0),.55,(4.6,0),.42)).union(circ(Ex,0,.62)).union(circ(Px,0,.42)).union(circ(0,0,.95))
low=low.buffer(.10,quad_segs=16).buffer(-.10) if False else low
ax=unary_union([circ(Ex,0,.36),circ(0,0,.25)])
extrude('笼架下板',low.difference(ax),.48,.70,.035,M['ruth'],M['bevel'],cage)
lathe('笼架轮毂',[(.22,.76),(.50,.76),(.56,.70),(.56,.45),(.5,-.05),(.22,-.05)],M['bevel'],cage,(0,0,0),64)
# 擒纵轮
RE=1.3
eec=part_e('擒纵轮',9,.70,cage,(Ex,0,0)); se=empty('转轴_escape',eec); SPIN['escape']=se
teeth=[]
for i in range(15):
    a=24*i; q=lambda r,d:P2(a+d,r)
    teeth.append(Polygon([q(RE,0),q(RE+.03,3.5),q(RE-.07,4.6),q(RE*.86,7.4),q(RE*.72,13.5),q(RE*.70,2.5),q(RE*.80,3.6),q(RE-.12,2.3)]))
ew=unary_union(teeth+[ring(RE*.755,RE*.62)]+[taper((0,0),.11,P2(45+90*i,RE*.66),.07) for i in range(4)]+[circ(0,0,.24)])
extrude('擒纵轮片',ew,1.0,1.16,.016,M['roseb'],M['rose'],se)
esp=empty('擒纵小轮相位',se)
pin(esp,kin.NP,mf,-.42,-.05); lathe('擒纵轴',[(0,-.55),(.1,-.5),(.15,-.05),(.15,1.4),(.06,1.45),(.06,1.75),(0,1.75)],M['bevel'],se,(0,0,0),32)
# 擒纵叉(叉瓦几何:±30°,跨 2.5 齿)
epl=part_e('擒纵叉',13,.76,cage,(Px,0,0)); sl=empty('转轴_lever',epl); SPIN['lever']=sl
off=lambda p:(p[0]+Ex-Px,p[1])
def stone(al): return Polygon([off(P2(al,RE+.042)),off(P2(al-5.7,RE-.052)),off(P2(al-5.7,RE+.55)),off(P2(al,RE+.55))])
s1,s2_=stone(210),stone(150)
c1,c2=[off(P2(al-2.85,RE+.40)) for al in (210,150)]
body=unary_union([taper((0,0),.145,c1,.16),taper((0,0),.145,c2,.16),circ(0,0,.145),taper((0,0),.13,(-1.12,0),.075)])
L=kin.D-kin.RJ
fork=Polygon([(-1.05,-.1),(-1.16,-.25),(-L+.04,-.25),(-L-.03,-.18),(-L+.0,-.086),(-1.22,-.086),(-1.22,.086),(-L+.0,.086),(-L-.03,.18),(-L+.04,.25),(-1.16,.25),(-1.05,.1)])
body=fillet(body.union(fork),.012).difference(unary_union([s1,s2_]).buffer(.004))
extrude('擒纵叉体',body,1.0,1.16,.018,M['steel'],M['bevel'],sl)
for s_ in (s1,s2_): extrude('叉瓦红宝石',s_,.95,1.21,.008,M['ruby'],M['ruby'],sl)
lathe('叉轴',[(0,.55),(.07,.6),(.09,.8),(.09,1.4),(.05,1.45),(.05,1.72),(0,1.72)],M['bevel'],sl,(0,0,0),24)
# 擒纵小夹板
eck=part_e('擒纵夹板',17,.82,cage)
cb=unary_union([taper((Px,0),.30,(Ex,0),.36),taper((Ex,0),.30,(4.56,.95),.26),taper((Ex,0),.30,(4.56,-.95),.26)])
cb=fillet(cb,.18).difference(unary_union([circ(Px,0,.2),circ(Ex,0,.25)]))
extrude('擒纵夹板',cb,1.45,1.64,.05,M['steelb'],M['bevel'],eck)
for y in (.95,-.95): pillar(eck,4.56,y,.7,1.46,.2); screw(eck,4.56,y,1.64,.17,h=.09)
jewel(eck,Px,0,1.63,.18,False,.7); jewel(eck,Ex,0,1.63,.23,False,.8)
# 摆轮
ebal=part_e('摆轮',23,.88,cage); sbal=empty('转轴_balance',ebal); SPIN['balance']=sbal
extrude('摆轮圈',ring(3.52,3.12,128),1.95,2.32,.05,M['roseb'],M['rose'],sbal)
arms=unary_union([taper((0,0),.30,P2(90+120*i,3.2),.17) for i in range(3)]+[circ(0,0,.5)])
extrude('摆轮臂',fillet(arms.difference(circ(0,0,.12)),.08),2.02,2.2,.05,M['roseb'],M['rose'],sbal)
for i in range(12):
    if i%4==1: continue
    e=empty('摆轮螺钉',sbal,(*P2(30*i,3.5),2.135)); e.rotation_euler=(0,rad(90),0); e.rotation_euler=Vector(P2(30*i,1)).to_3d().to_track_quat('Z','Y').to_euler()
    lathe('摆轮螺钉',[(.06,-.02),(.06,.05),(.125,.05),(.14,.07),(.14,.2),(.12,.225),(0,.225)],M['brassp'],e,(0,0,0),24)
srol=empty('转轴_roller',cage); SPIN['roller']=srol
lathe('摆轴',[(0,.72),(.05,.76),(.09,.95),(.12,1.2),(.12,2.0),(.22,2.0),(.22,2.35),(.12,2.4),(.12,2.9),(.05,3.0),(.05,3.4),(0,3.4)],M['bevel'],srol,(0,0,0),32)
extrude('圆盘',taper((0,0),.24,(kin.RJ,0),.13),1.30,1.42,.03,M['bevel'],M['bevel'],srol)
extrude('圆盘钉红宝石',circ(kin.RJ,0,.068).difference(box(kin.RJ+.035,-.2,2,.2)),.98,1.32,.008,M['ruby'],M['ruby'],srol)
# 游丝(绝对形态键:内端随摆轮转,外端固定,圈距按弧长守恒呼吸)
ehs=part_e('游丝',26,.91,cage)
lathe('游丝内桩',[(.12,2.6),(.36,2.6),(.38,2.63),(.38,2.82),(.36,2.85),(.12,2.85)],M['brassp'],ehs,(0,0,0),48)
NT,ns=11.5,1100; ri,ro=.40,2.45; NK=33
def hs(beta):
    u=np.linspace(0,1,ns); Phi=2*pi*NT
    d=-rad(beta)*(-1); W=Phi-rad(beta)
    r=ri+(ro-ri)*u; bulge=(ri+ro)/2*(Phi/W-1)*pi/2
    r=r+bulge*np.sin(pi*u); a=pi-W*(1-u)+0
    return np.c_[r*np.cos(a),r*np.sin(a)]
HP0=hs(0)
hso=ribbon('游丝',HP0,.034,2.62,2.80,M['bluesp'],ehs)
hso.shape_key_add(name='Basis'); sk=hso.data.shape_keys
for i in range(NK):
    b=-320+640*i/(NK-1); kb=hso.shape_key_add(name='b%+d'%b)
    V,_=ribbon_v(hs(b),.034,2.62,2.80); kb.data.foreach_set('co',V.ravel().astype(np.float32)); kb.interpolation='KEY_LINEAR'
sk.use_relative=False; HF=[k.frame for k in sk.key_blocks][1:]
# 笼架上桥
ect=part_e('笼架上桥',32,.96,cage)
top=circ(0,0,.62)
for a in (60,180,300):
    p=[ (0,0) ]+[P2(a-26*(1-u)**1.0*u*2.2,4.32*u) for u in np.linspace(.12,1,14)]
    for i in range(1,len(p)-1): 
        w=lambda i:.27-.12*(i/len(p)); top=top.union(taper(p[i],w(i),p[i+1],w(i+1)))
    top=top.union(circ(*P2(a,4.32),.36))
top=fillet(top,.09).difference(circ(0,0,.30))
extrude('笼架上桥',top,3.22,3.46,.075,M['steelb'],M['bevel'],ect)
jewel(ect,0,0,3.44,.27,False,.8)
for a in (60,180,300):
    x,y=P2(a,4.32); pillar(ect,x,y,.7,3.23,.25,waist=.55); screw(ect,x,y,3.46,.22,h=.11)
extrude('外桩',box(-2.72,-.16,-2.38,.16),2.55,3.24,.04,M['bluesp'],M['bluesp'],ect)
extrude('秒针',unary_union([taper((-4.32,0),.13,(-5.95,0),.028)]),3.30,3.40,.03,M['blue'],M['blue'],ect)
# ---------- 秒圈(围着陀飞轮) ----------
sr=affinity.translate(ring(6.72,6.06,96),*T)
extrude('秒圈',sr.intersection(circ(0,0,15.9,128)),.0,.10,.03,M['ruth'],M['bevel'],root)
for i in range(60):
    w,l=(.045,.40) if i%5==0 else (.022,.24)
    e=box(6.60-l,-w,6.60,w); e=affinity.translate(affinity.rotate(e,6*i,origin=(0,0)),*T)
    if circ(0,0,15.7).contains(e): extrude('秒刻度',e,.09,.125,.008,M['brassp'],M['brassp'],root,s=.5)
# ---------- 走针轮系:换向对 -> 分针套筒 -> 分轮 -> 时轮 ----------
mr,mh=.05,.05*(kin.NR+kin.NM)/(kin.NMP+kin.NH); am=14.
Mw=P2(am,mr*(kin.NR+kin.NM)/2)
emw=part_e('走针轮系',49,.84,root)
sd=spin('drive',C,emw); extrude('换向小齿轮',gear_outline(kin.NR,mr).difference(circ(0,0,.155)),3.64,3.90,.015,M['steelb'],M['bevel'],sd)
scn=spin('cannon',O,emw)
extrude('分针套筒齿',gear_outline(kin.NR,mr).difference(circ(0,0,.13)),3.64,4.18,.015,M['steelb'],M['bevel'],scn)
lathe('分针套筒',[(.13,4.1),(.30,4.1),(.30,5.30),(.24,5.34),(.24,5.72),(.13,5.72)],M['bevel'],scn,(0,0,0),40)
lathe('指针轴柱',[(0,3.45),(.30,3.45),(.30,3.56),(.12,3.60),(.12,5.70),(0,5.74)],M['bevel'],emw,(0,0,0),32)
smw=spin('minwheel',Mw,emw)
extrude('分轮片',wheel(kin.NM,mr,4,hub=.34,rim=.78,sw=.12),3.98,4.12,.015,M['brass'],M['brassp'],smw,s=.16)
extrude('分轮小齿轮',gear_outline(kin.NMP,mh,True),4.12,4.50,.02,M['bevel'],M['bevel'],smw)
lathe('分轮柱',[(0,3.45),(.40,3.45),(.40,3.90),(.2,3.96),(.12,3.96),(.12,4.52),(0,4.52)],M['bevel'],emw,(*Mw,0),32)
screw(emw,*Mw,4.52,.20,h=.10)
shw=spin('hourwheel',O,emw)
extrude('时轮片',wheel(kin.NH,mh,5,hub=.36,rim=.80,sw=.11).difference(circ(0,0,.34)),4.28,4.42,.015,M['brass'],M['brassp'],shw,s=.16)
lathe('时针套筒',[(.34,4.28),(.52,4.28),(.52,4.60),(.46,4.64),(.46,5.14),(.34,5.14)],M['bevel'],shw,(0,0,0),40)
# ---------- 刻度圈 ----------
edl=part_e('刻度圈',56,.92,root); Zd=4.10
extrude('刻度圈',ring(15.95,14.15,180),Zd,Zd+.28,.07,M['ruth'],M['bevel'],edl,s=.45)
for i in range(60):
    if i%5==0: continue
    extrude('分刻度',affinity.rotate(box(15.25,-.035,15.70,.035),6*i,origin=(0,0)),Zd+.27,Zd+.32,.01,M['brassp'],M['brassp'],edl,s=.6)
for i in range(12):
    a=90-30*i; dbl=[-.27,.27] if i==0 else [0]
    for o in dbl: extrude('时标',affinity.rotate(box(14.30,o-.17,15.72,o+.17),a,origin=(0,0)),Zd+.27,Zd+.62,.09,M['brass'],M['brassp'],edl,s=.17)
for a in (16,52,126,201,248,292,338): x,y=P2(a,15.05); pillar(edl,x,y,0,Zd+.02,.34,waist=.55)
# ---------- 指针(蓝钢,柳叶镂空) ----------
def hand(L,w,tail,hub,bore):
    """朝 +X:细颈 -> 柳叶(中间镂空) -> 针尖"""
    a,b_=L*.30,L*.80
    leaf=lambda k,q:Polygon([(a+(b_-a)*u,sg*(k*(np.sin(pi*u**.8)**1.0)+q)) for sg,us in ((1,np.linspace(0,1,40)),(-1,np.linspace(1,0,40))) for u in us]).buffer(0)
    h=unary_union([circ(0,0,hub),taper((0,0),w*.42,(a+.4,0),w*.30),leaf(w,w*.10),taper((b_-.5,0),w*.32,(L,0),.02),taper((0,0),w*.42,(-tail,0),w*.5),circ(-tail,0,w*.62)])
    h=h.difference(leaf(w*.60,-.02).intersection(box(a+(b_-a)*.12,-5,b_-(b_-a)*.14,5)))
    return h.buffer(-.02).buffer(.02).difference(circ(0,0,bore))
ehh=part_e('时针',63,.96,root); sh=spin('hourhand',O,ehh)
extrude('时针片',hand(9.4,.62,2.0,.95,.455),4.98,5.12,.05,M['blue'],M['blue'],sh,s=.22)
emh=part_e('分针',68,1.0,root); sm_=spin('minhand',O,emh)
extrude('分针片',hand(14.5,.46,2.9,.78,.235),5.46,5.60,.05,M['blue'],M['blue'],sm_,s=.20)
lathe('针帽',[(.24,5.60),(.52,5.60),(.52,5.72),(.40,5.84),(.0,5.90)],M['brassp'],sm_,(0,0,0),48)
# 台面
lathe('台面',[(0,-2.5),(400,-2.5)],M['bench'],None,(0,0,0),64)
# ---------- 灯光 ----------
def area(name,loc,tgt,sx,sy,W,col=(1,1,1)):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=W; l.color=col
    o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return link(o)
area('主柔光箱',(-34,30,58),(0,0,0),46,30,40000,(1,.97,.93))
area('右侧条灯',(62,8,26),(0,0,0),8,60,20000,(.80,.89,1))
area('左侧条灯',(-60,-22,18),(0,0,0),7,50,14000,(1,.86,.70))
area('背光',(6,75,22),(0,0,0),70,9,20000,(.88,.94,1))
w=bpy.data.worlds.new('W'); S.world=w; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(.05,.06,.075,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
_t=w.node_tree; _lp=_t.nodes.new('ShaderNodeLightPath'); _mx=_t.nodes.new('ShaderNodeMix'); _mx.data_type='RGBA'
_mx.inputs[6].default_value=(.05,.06,.075,1); _mx.inputs[7].default_value=(.004,.0045,.006,1)
_t.links.new(_lp.outputs['Is Camera Ray'],_mx.inputs[0]); _t.links.new(_mx.outputs[2],_t.nodes['Background'].inputs[0])
# ---------- 动画:1~150 帧装配,151~390 帧走时 ----------
FPS=24; A1,E1=150,390
TB=10*3600+9*60+36        # 表上的时间从 10:09:36 开始
def watch_time(f): return TB+max(0,f-A1)/FPS
def ss(x): x=min(max(x,0),1); return x*x*x*(x*(6*x-15)+10)
def curve(idb,path,idx,xs,ys,interp='LINEAR'):
    if not idb.animation_data: idb.animation_data_create()
    ad=idb.animation_data
    if not ad.action:
        ad.action=bpy.data.actions.new(idb.name+'_act'); 
        ad.action_slot=ad.action.slots.new(id_type=idb.id_type,name=idb.name)
        ad.action.layers.new('L').strips.new(type='KEYFRAME')
    cb=ad.action.layers[0].strips[0].channelbag(ad.action_slot,ensure=True)
    fc=cb.fcurves.new(path,index=idx); fc.keyframe_points.add(len(xs))
    fc.keyframe_points.foreach_set('co',np.c_[xs,ys].astype(np.float32).ravel())
    for k in fc.keyframe_points: k.interpolation=interp
    fc.update()
fr=np.concatenate([[0],np.arange(A1,E1+1.01,.25)])
ph_c=C0; phiTF=ang(T,Fo); phiF3=ang(Fo,Th); phi32=ang(Th,C); phi2B=ang(C,B)
KEYS=('balance','roller','lever','escape','cage','fourth','third','centre','barrel','drive','cannon','minwheel','hourwheel','hourhand','minhand'); tr_={k:[] for k in KEYS}; hv=[]
for f in fr:
    b,l,e,c=kin.state(watch_time(f)); c-=0
    cg=c+C0; f4=kin.mesh(cg,kin.NC,kin.N4,phiTF); t3=kin.mesh(f4,kin.N4P,kin.N3,phiF3); c2=kin.mesh(t3,kin.N3P,kin.N2,phi32); bb=kin.mesh(c2,kin.N2P,kin.NB,phi2B)
    cn=kin.mesh(c2,kin.NR,kin.NR,ang(C,O)); mw=kin.mesh(cn,kin.NR,kin.NM,am); hw=kin.mesh(mw,kin.NMP,kin.NH,am+180)
    for k,v in zip(KEYS,(b,b,l,210+e,cg,f4,t3,c2,bb,c2,cn,mw,hw,90+c/720,90+c/60)): tr_[k].append(rad(v))
    x=(b+320)/640*(NK-1); hv.append(HF[0]+(HF[-1]-HF[0])*x/(NK-1))
esp.rotation_euler.z=rad(180+180/kin.NP-210)
for k,v in tr_.items(): curve(SPIN[k],'rotation_euler',2,fr,v)
curve(sk,'eval_time',0,fr,hv)
# 爆炸装配:每件错开落位
ff=np.arange(0,A1+1)
ff=np.arange(0,A1+1)
for e,dz,o,l0 in PARTS:
    s0=4+o*82; s1=s0+44
    curve(e,'location',2,ff,[l0.z+dz*(1-ss((f-s0)/(s1-s0))) for f in ff])
# 相机
cams=[]
def cam(name,lens,fst,keys,rng):
    cd=bpy.data.cameras.new(name); cd.lens=lens; cd.clip_end=2000; cd.clip_start=.1; o=link(bpy.data.objects.new(name,cd))
    cd.dof.use_dof=True; cd.dof.aperture_fstop=fst; cd.dof.aperture_blades=9
    xs=np.arange(rng[0]-1,rng[1]+2); loc=[];rot=[];fd=[];pe=None
    for f in xs:
        u=min(max((f-rng[0])/(rng[1]-rng[0]),0),1)
        v=keys(u); az,el,d,tg=v[:4]; tg=Vector(tg); a,ee=rad(az),rad(el)
        p=tg+Vector((cos(a)*cos(ee),sin(a)*cos(ee),sin(ee)))*d; r=(tg-p).to_track_quat('-Z','Y').to_euler('XYZ',pe) if pe else (tg-p).to_track_quat('-Z','Y').to_euler()
        pe=r; loc.append(p);rot.append(r);fd.append(d+(v[4] if len(v)>4 else 0))
    for i in range(3): curve(o,'location',i,xs,[q[i] for q in loc]); curve(o,'rotation_euler',i,xs,[q[i] for q in rot])
    curve(cd,'dof.focus_distance',0,xs,fd)
    mk=S.timeline_markers.new(name,frame=rng[0]); mk.camera=o; cams.append(o); return o
cam('静帧',90,.05,lambda u:(-70,46,126,(.9,-.9,1.2),-5),(1,E1))
S.camera=cams[0]; S.frame_start=1; S.frame_end=E1; S.render.fps=FPS; S.frame_set(A1+20)
# ---------- 渲染设置 ----------
S.render.engine='CYCLES'; c=S.cycles; c.samples=128; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
c.max_bounces=10; c.glossy_bounces=6; c.transmission_bounces=8; c.diffuse_bounces=2; c.sample_clamp_indirect=6; c.blur_glossy=.4; c.caustics_reflective=False; c.caustics_refractive=False
S.render.use_motion_blur=True; S.render.motion_blur_shutter=.5
for o in S.objects:
    if o.type in('MESH',): o.cycles.use_motion_blur=True; o.cycles.motion_steps=2
S.render.resolution_x,S.render.resolution_y=1920,1080
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
S.render.use_persistent_data=False
# ---------- 参数表给网页 ----------
import json
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out'); os.makedirs(OUT,exist_ok=True)
spec=dict(teeth={k:getattr(kin,k) for k in ('NF','NP','NC','N4','N4P','N3','N3P','N2','N2P','NB','NR','NM','NMP','NH')},
    osc=dict(F=kin.F,AMP=kin.AMP,RJ=kin.RJ,D=kin.D,LMAX=kin.LMAX,K=kin._K),C0=kin.C0,
    axes=dict(T=T,C=C,O=O,F=Fo,H=Th,B=B,M=Mw),am=am,
    hairspring=dict(NT=NT,ri=ri,ro=ro,th=.034,z0=2.62,z1=2.80),
    parts=[dict(name=e.name[3:],dz=dz,order=o,parent=e.parent.name,loc=[round(q,5) for q in l0]) for e,dz,o,l0 in PARTS],
    spins={k:[round(q,5) for q in e.location] for k,e in SPIN.items()},
    pinion0=180+180/kin.NP-210,check={k:round(math.degrees(v[1]),6) for k,v in tr_.items()},check_t=TB)
json.dump(spec,open(os.path.join(OUT,'spec.json'),'w'),ensure_ascii=False,indent=1)
print('objects',len(S.objects),'tris',sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in S.objects if o.type=='MESH'))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'tourbillon.blend'),compress=True)
