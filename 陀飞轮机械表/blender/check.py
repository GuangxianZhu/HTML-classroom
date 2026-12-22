import re,sys
src=open('build.py').read()
src=src.split('# ---------- 灯光')[0]
exec(compile(src,'build','exec'))
from shapely.affinity import rotate,translate
w=0;ws=0;wf=0
fk=body; W=ew
jew=circ(kin.RJ,0,.068).difference(box(kin.RJ+.035,-.2,2,.2))
import numpy as np
for t in np.arange(5.7,6.1,.0002):
    b,l,e,c=kin.state(t)
    ww=translate(rotate(W,210+e,origin=(0,0)),Ex,0)
    lv=lambda g:translate(rotate(g,l,origin=(0,0)),Px,0)
    for s_ in (s1,s2_):
        a=ww.intersection(lv(s_)); 
        if a.area>ws: ws=a.area; at=(t,l,b,a.area/s_.area)
    w=max(w,ww.intersection(lv(fk)).area); j=rotate(jew,b,origin=(0,0)).intersection(lv(fk)).area
    if j>wf: wf=j; jt=(t,b,l)
print('叉瓦-擒纵轮 最大重叠面积',ws,at if ws else ''); print('叉体-擒纵轮',w); print('圆盘钉-叉口',wf,jt if wf else '')
def pair(A,na,B_,nb,a,b):
    d=dist(a,b); f=ang(a,b); m=0
    for th in np.linspace(0,360/na,24): 
        g=rotate(A,th,origin=(0,0)); h=translate(rotate(B_,kin.mesh(th,na,nb,f),origin=(0,0)),b[0]-a[0],b[1]-a[1]); m=max(m,g.intersection(h).area)
    return m
G=gear_outline
for n,x in dict(笼架_四轮=pair(G(120,mc),120,G(80,mc),80,T,Fo),四轮P_三轮=pair(G(8,m3,True),8,G(90,m3),90,Fo,Th),三轮P_二轮=pair(G(10,m2,True),10,G(80,m2),80,Th,C),二轮P_盒=pair(G(12,mb,True),12,G(96,mb),96,C,B),固定轮_擒纵P=pair(G(80,mf),80,G(8,mf,True),8,(0,0),(3.3,0)),换向对=pair(G(20,mr),20,G(20,mr),20,C,O),套筒_分轮=pair(G(20,mr),20,G(60,mr),60,O,Mw),分轮P_时轮=pair(G(15,mh,True),15,G(60,mh),60,Mw,O),棘轮_冠轮=pair(G(48,.115),48,G(28,.115),28,(0,0),P2(38,4.42))).items(): print(n,'重叠mm2',round(x,6))

# ---------- 三维穿模:新加的件(指针、走针、刻度圈、秒针)对其余所有件,转一圈里取样 ----------
from mathutils.bvhtree import BVHTree
S.frame_set(1)
exec(compile(open('build.py').read().split('# ---------- 动画')[1].join(['# x','']).split('# 爆炸装配')[0].replace(':1~150 帧装配,151~390 帧走时 ----------','',1),'anim','exec'))
def grp(o):
    while o and not o.name.startswith(('装配_','机芯')): o=o.parent
    return o.name if o else ''
NEW={'装配_走针轮系','装配_刻度圈','装配_时针','装配_分针'}
obs=[o for o in S.objects if o.type=='MESH' and o.name!='台面']
bad={}
for h in range(0,43200,1433):
    b,l,e,c=kin.state(h+.31); cg=c+C0; f4=kin.mesh(cg,kin.NC,kin.N4,phiTF); t3=kin.mesh(f4,kin.N4P,kin.N3,phiF3); c2=kin.mesh(t3,kin.N3P,kin.N2,phi32); bb=kin.mesh(c2,kin.N2P,kin.NB,phi2B)
    cn=kin.mesh(c2,kin.NR,kin.NR,ang(C,O)); mw=kin.mesh(cn,kin.NR,kin.NM,am); hw=kin.mesh(mw,kin.NMP,kin.NH,am+180)
    for k,v in zip(KEYS,(b,b,l,210+e,cg,f4,t3,c2,bb,c2,cn,mw,hw,90+c/720,90+c/60)):
        if SPIN[k].animation_data: SPIN[k].animation_data_clear()
        SPIN[k].rotation_euler.z=rad(v)
    bpy.context.view_layer.update()
    T_={}
    for o in obs:
        m=o.matrix_world; T_[o]=BVHTree.FromPolygons([m@v.co for v in o.data.vertices],[p.vertices for p in o.data.polygons])
    N1=[o for o in obs if grp(o) in NEW or o.name.startswith('秒针')]
    for o in N1:
        for q in obs:
            if q is o or q.parent is o.parent or (grp(q)==grp(o)=='装配_刻度圈'): continue
            if T_[o].overlap(T_[q]): bad[tuple(sorted((o.name.split('.')[0],q.name.split('.')[0])))]=bad.get(tuple(sorted((o.name.split('.')[0],q.name.split('.')[0]))),0)+1
print('三维接触(应只剩装配面):'); [print('  ',k,v) for k,v in bad.items()]
