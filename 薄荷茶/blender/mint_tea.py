"""热水冲薄荷 —— 参数化 Blender 场景（Blender 5.2）
单位：1 BU = 1 cm。X 右，Y 远离镜头，Z 上，杯底中心在原点。
用法：blender -b -P mint_tea.py -- [--render 宽 采样数] [--gpu] [--save]"""
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix, Euler
HERE=os.path.dirname(os.path.abspath(__file__)); TEX=os.path.join(HERE,'tex'); OUT=os.path.join(HERE,'out')
argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
rng=np.random.default_rng(11)

# ───────────── 尺寸（从照片量的，cm）─────────────
OUTER=[(0,0.03),(1.9,0.03),(2.30,0.0),(2.45,0.10),(2.47,.28),(2.44,.46),(2.50,.60),(2.80,1.0),(3.22,1.77),(3.65,2.58),(3.98,3.4),(4.20,4.2),(4.42,5.0),(4.63,6.6),(4.72,7.55),(4.79,7.80),(4.80,7.95),(4.75,8.08)]
INNER=[(4.64,8.10),(4.54,8.02),(4.47,7.80),(4.44,7.4),(4.38,6.6),(4.18,5.0),(3.96,4.2),(3.74,3.4),(3.38,2.58),(2.93,1.77),(2.50,1.15),(2.10,.90),(1.2,.84),(0,.84)]
WATER_Z=3.45; STREAM=(0.45,-0.25); SIEVE_R=4.50; SIEVE_Z=8.22; SIEVE_D=3.1

def catmull(P,n):
    P=np.array(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(len(P)-1):
        a,b,c,d=Q[i:i+4]
        for t in np.linspace(0,1,n,endpoint=False):
            o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(P[-1]); return np.array(o)
def inner_r(z):
    p=catmull(INNER,8)[::-1]; return float(np.interp(z,p[:,1],p[:,0]))

def new_obj(name,verts,faces,mats=(),smooth=True,uv=None,coll=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,v)) for v in verts],[],[tuple(map(int,f)) for f in faces]); me.update()
    if smooth: me.shade_smooth()
    if uv is not None:
        l=me.uv_layers.new(name='UVMap'); idx=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',idx)
        l.data.foreach_set('uv',np.asarray(uv,'f4')[idx].ravel())
    ob=bpy.data.objects.new(name,me); (coll or bpy.context.scene.collection).objects.link(ob)
    for m in mats: me.materials.append(m)
    return ob
def lathe(name,prof,seg=128,mats=(),matf=None,jitter=None):
    V=[];F=[];M=[]; rings=[]
    for r,z in prof:
        if r<1e-5: rings.append([len(V)]); V.append((0,0,z))
        else:
            rings.append(list(range(len(V),len(V)+seg)))
            V+=[(r*math.cos(2*math.pi*k/seg),r*math.sin(2*math.pi*k/seg),z) for k in range(seg)]
    for i in range(len(rings)-1):
        a,b=rings[i],rings[i+1]; m=matf(prof[i],prof[i+1]) if matf else 0
        for k in range(seg):
            q=(k+1)%seg
            if len(a)==1 and len(b)==1: continue
            f=(a[0],b[q],b[k]) if len(a)==1 else ((a[k],a[q],b[0]) if len(b)==1 else (a[k],a[q],b[q],b[k]))
            F.append(f); M.append(m)
    ob=new_obj(name,V,F,mats); ob.data.polygons.foreach_set('material_index',M); return ob
def tube(path,rad,sides=8,closed=False):
    P=np.asarray(path,float); n=len(P); rad=np.broadcast_to(rad,(n,))
    T=np.gradient(P,axis=0) if not closed else np.roll(P,-1,0)-np.roll(P,1,0); T/=np.linalg.norm(T,axis=1,keepdims=True)
    up=np.array([0,0,1.]) if abs(T[0][2])<.9 else np.array([1.,0,0]); V=[];F=[]; N=np.cross(T[0],up);N/=np.linalg.norm(N)
    for i in range(n):
        N=N-T[i]*N.dot(T[i]);N/=np.linalg.norm(N);B=np.cross(T[i],N)
        for k in range(sides):
            a=2*math.pi*k/sides; V.append(P[i]+rad[i]*(math.cos(a)*N+math.sin(a)*B))
    for i in range(n if closed else n-1):
        j=(i+1)%n
        for k in range(sides): q=(k+1)%sides; F.append((i*sides+k,i*sides+q,j*sides+q,j*sides+k))
    if not closed: F.append(tuple(range(sides))[::-1]); F.append(tuple((n-1)*sides+k for k in range(sides)))
    return V,F
def merge(parts):
    V=[];F=[]
    for v,f in parts: o=len(V); V+=list(v); F+=[tuple(i+o for i in q) for q in f]
    return V,F

# ───────────── 材质 ─────────────
def mat(name):
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); return m,nt,o
def nd(nt,t,**kw):
    n=nt.nodes.new('ShaderNode'+t)
    for k,v in kw.items():
        if k in n.inputs: n.inputs[k].default_value=v
        else: setattr(n,k,v)
    return n
def dielectric(name,ior,rough=0.0,bump=0):
    m,nt,o=mat(name); g=nd(nt,'BsdfGlass',IOR=ior,Roughness=rough)
    if bump:
        tx=nd(nt,'TexNoise',Scale=1.1,Detail=1.0); b=nd(nt,'Bump',Strength=bump,Distance=.06); nt.links.new(tx.outputs[0],b.inputs['Height']); nt.links.new(b.outputs[0],g.inputs['Normal'])
        c=nd(nt,'TexCoord'); nt.links.new(c.outputs['Object'],tx.inputs['Vector'])
    nt.links.new(g.outputs[0],o.inputs['Surface']); return m
def principled(name,**kw):
    m,nt,o=mat(name); p=nd(nt,'BsdfPrincipled',**kw); nt.links.new(p.outputs[0],o.inputs['Surface']); return m,nt,p,o
def img(nt,f,data=False):
    i=bpy.data.images.load(os.path.join(TEX,f),check_existing=True); i.colorspace_settings.name='Non-Color' if data else 'sRGB'
    return nd(nt,'TexImage',image=i,interpolation='Cubic')

def leaf_material(name,tint=(1,1,1),trans=.55,wet=.25,pale=0.0):
    m,nt,o=mat(name); L=nt.links.new
    c=img(nt,'leaf_color.png');t=img(nt,'leaf_trans.png');h=img(nt,'leaf_height.png',True)
    def tinted(s):
        x=nd(nt,'Mix',data_type='RGBA',blend_type='MULTIPLY'); x.inputs[0].default_value=1; L(s,x.inputs[6]); x.inputs[7].default_value=(*tint,1)
        y=nd(nt,'Mix',data_type='RGBA'); y.inputs[0].default_value=pale; L(x.outputs[2],y.inputs[6]); y.inputs[7].default_value=(.50,.58,.42,1); return y.outputs[2]
    b=nd(nt,'Bump',Strength=.55,Distance=.05); L(h.outputs[0],b.inputs['Height'])
    d=nd(nt,'BsdfDiffuse');T=nd(nt,'BsdfTranslucent');g=nd(nt,'BsdfGlossy',Roughness=wet)
    L(tinted(c.outputs[0]),d.inputs[0]);L(tinted(t.outputs[0]),T.inputs[0]);[L(b.outputs[0],q.inputs['Normal']) for q in (d,T,g)]
    a=nd(nt,'MixShader');a.inputs[0].default_value=trans;L(d.outputs[0],a.inputs[1]);L(T.outputs[0],a.inputs[2])
    f=nd(nt,'Fresnel',IOR=1.42);L(b.outputs[0],f.inputs['Normal']);e=nd(nt,'MixShader');L(f.outputs[0],e.inputs[0]);L(a.outputs[0],e.inputs[1]);L(g.outputs[0],e.inputs[2]);L(e.outputs[0],o.inputs['Surface']); return m

# ───────────── 玻璃杯 + 水 ─────────────
def build_glass(mats,wz):
    ou=catmull(OUTER,5); inn=catmull(INNER,6)
    i=int(np.argmax(inn[:,1]<wz)); r=inner_r(wz); inn=np.vstack([inn[:i],[r,wz],inn[i:]])
    prof=[tuple(p) for p in np.vstack([ou,inn])]; n=len(ou)+i
    idx={id(p):k for k,p in enumerate(prof)}
    return lathe('玻璃杯',prof,160,mats,lambda a,b: 1 if idx[id(a)]>=n else 0)
def stream_r(z,a,t=0):
    """水柱半径：下落加速变细 + 沿柱面滚动的波纹"""
    base=.41+.014*(z-8); tw=a+z*.28
    return base*(1+.15*np.cos(2*tw)+.05*np.sin(3*a-z*1.9)+.05*np.sin(z*2.7+a)+.03*np.sin(z*6.1-2*a))
def water_h(x,y,r,R):
    d=np.hypot(x-STREAM[0],y-STREAM[1]); e=np.clip((R-r)/.9,0,1)
    w=.13*np.cos(d*4.6)*np.exp(-d*.42)+.05*np.sin(3.1*x+1.7*y)+.045*np.sin(-2.3*x+4.1*y+1)+.03*np.sin(6.3*x+5*y+.6)+.025*np.sin(9*y-7*x)+.02*np.sin(13*x+3*y)
    return w*(.25+.75*e)-.22*np.exp(-(d/.75)**2)+.10*np.exp(-((R-r)/.10))*1.0
def build_water(m,wz):
    """一张网：内圈接水柱，外圈贴杯壁（带弯月面）"""
    R=inner_r(wz); S=160; K=90; V=[];F=[]
    for i in range(K+1):
        t=(i/K)
        for k in range(S):
            a=2*math.pi*k/S; ex,ey=R*math.cos(a),R*math.sin(a); rs=.33
            sx,sy=STREAM[0]+rs*math.cos(a),STREAM[1]+rs*math.sin(a); x=sx+(ex-sx)*t; y=sy+(ey-sy)*t; r=math.hypot(x,y)
            z=wz+(0 if i==K else water_h(x,y,r,R)*min(1,(1-t)/.03) if False else 0)
            z=wz if i==K else wz+water_h(x,y,r,R)*min(1,(1-t)/.02)
            V.append((x,y,z))
    for i in range(K):
        for k in range(S): q=(k+1)%S; F.append((i*S+k,(i+1)*S+k,(i+1)*S+q,i*S+q))
    ring0=[V[k] for k in range(S)]
    # 滤网底漏下来的主水束，与水面同一张网
    top=5.05; n=34; base=len(V); prev=list(range(S))
    for i in range(1,n+1):
        t=i/n
        for k in range(S):
            a=2*math.pi*k/S; z0=ring0[k][2]; z=z0+(top-z0)*t
            fl=.33+(.30-.33)*min(1,t*3)+.12*max(0,t-.55)+.04*math.sin(t*9+2*a)+.03*math.sin(t*17-3*a)+.035*math.cos(4*a+t*5)
            if t>.9: fl*=max(.02,(1-t)/.1)**.5
            V.append((STREAM[0]+fl*math.cos(a)+.06*math.sin(t*5),STREAM[1]+fl*math.sin(a),z))
        cur=list(range(base+(i-1)*S,base+i*S))
        for k in range(S): q=(k+1)%S; F.append((prev[k],prev[q],cur[q],cur[k]))
        prev=cur
    return new_obj('水面',V,F,[m])
def build_stream(m):
    S=72;Z=np.linspace(6.0,24,330);V=[];F=[]
    for i,z in enumerate(Z):
        for k in range(S):
            a=2*math.pi*k/S; r=stream_r(z,a)*(min(1,(z-5.98)/.5)**.5)
            V.append((STREAM[0]-.02+.012*(z-8)+r*math.cos(a),STREAM[1]+.8*r*math.sin(a),z))
    for i in range(len(Z)-1):
        for k in range(S): q=(k+1)%S; F.append((i*S+k,i*S+q,(i+1)*S+q,(i+1)*S+k))
    F.append(tuple(range(S))[::-1]); F.append(tuple((len(Z)-1)*S+k for k in range(S)))
    return new_obj('热水柱',V,F,[m])
ICO={}
def ico(sub):
    if sub not in ICO:
        b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1); b.verts.index_update(); ICO[sub]=(np.array([v.co[:] for v in b.verts]),np.array([[v.index for v in f.verts] for f in b.faces])); b.free()
    return ICO[sub]
def blobs(name,C,R,m,sub=2,stretch=None):
    v,f=ico(sub); C=np.asarray(C);R=np.asarray(R); s=np.ones((len(R),3)) if stretch is None else stretch
    V=(v[None]*(R[:,None]*s)[:,None,:]+C[:,None,:]).reshape(-1,3); F=(f[None]+(np.arange(len(R))*len(v))[:,None,None]).reshape(-1,3)
    return new_obj(name,V,F,[m])
def bubble_field(n,wz):
    """水里的气泡：水柱把空气砸进去，底部中央最密，贴近水面一圈浮沫"""
    C=[];R=[]
    while len(R)<n:
        z=rng.uniform(.95,wz-.12); q=rng.uniform(); r0=inner_r(z)-.06
        rad=r0*math.sqrt(rng.uniform()); a=rng.uniform(0,6.2832); x,y=rad*math.cos(a),rad*math.sin(a)
        rb=float(np.clip(rng.lognormal(-3.75,.55),.009,.13))
        den=.30+.9*math.exp(-((x-STREAM[0])**2+(y-STREAM[1])**2)/2.4)*math.exp(-(z-.9)/1.6)+.35*math.exp(-(wz-z)/.3)
        if rng.uniform()>den or rad+rb>r0: continue
        C.append((x,y,z));R.append(rb)
    RR=inner_r(wz)
    for _ in range(420):                                          # 水面浮沫
        a=rng.uniform(0,6.28);r=RR-.05-abs(rng.normal(0,.22)) if rng.uniform()<.6 else RR*math.sqrt(rng.uniform()); rb=rng.uniform(.014,.06)
        x,y=r*math.cos(a),r*math.sin(a); rr=math.hypot(x,y)
        if rr+rb>RR-.02: continue
        C.append((x,y,wz+float(water_h(x,y,rr,RR))-rb*1.25));R.append(rb)
    return np.array(C),np.array(R)

# ───────────── 滤网 ─────────────
def sieve_z(r): return SIEVE_Z-.12-SIEVE_D*(1-np.clip(r/SIEVE_R,0,1)**2.5)
def build_sieve(steel,wire):
    a=np.linspace(0,2*np.pi,160,endpoint=False)
    sec=[(4.36,-.02),(4.43,.06),(4.55,.10),(4.70,.06),(4.74,-.04),(4.66,-.11),(4.50,-.12),(4.40,-.10)]
    V=[(r*math.cos(t),r*math.sin(t),SIEVE_Z+z) for t in a for r,z in catmull(sec+[sec[0]],3)[:-1]]; n=len(V)//160
    F=[(i*n+k,((i+1)%160)*n+k,((i+1)%160)*n+(k+1)%n,i*n+(k+1)%n) for i in range(160) for k in range(n)]
    rim=new_obj('滤网圈',V,F,[steel])
    parts=[];pitch=.105;wr=.0125
    for ax in (0,1):
        for i,c in enumerate(np.arange(-SIEVE_R+.06,SIEVE_R-.05,pitch)):
            L=math.sqrt(SIEVE_R**2-c*c); m=max(6,int(2*L/.105)); s=np.linspace(-L,L,m); z=sieve_z(np.hypot(s,c))+wr*.9*np.cos(np.pi*(np.arange(m)+i+ax))
            P=np.c_[s,np.full(m,c),z] if ax==0 else np.c_[np.full(m,c),s,z]; parts.append(tube(P,wr,4))
    mesh=new_obj('滤网丝',*merge(parts),[wire])
    return rim,mesh
def build_handle(steel,wood,dark):
    f=np.array([-7.1,5.2,8.75]); d=np.array([-8.0,4.6,.95]); d/=np.linalg.norm(d); parts=[]
    for (x0,y0),off in (((-3.0,3.45),.16),((-4.35,1.55),-.22)):
        n=np.array([-d[1],d[0],0]); P=catmull([(x0,y0,SIEVE_Z-.02),(x0-.9,y0+.55,SIEVE_Z+.05),tuple(f+n*-off-d*.9),tuple(f+n*-off*.6),tuple(f+d*.6)],12); parts.append(tube(P,.085,10))
    wires=new_obj('手柄钢丝',*merge(parts),[steel])
    def lath(prof,name,m,start):
        P=[start+d*t for t,_ in prof]; return new_obj(name,*tube(P,[r for _,r in prof],28),[m])
    fer=lath([(-.15,.10),(-.1,.24),(0,.30),(.15,.33),(.9,.34),(1.0,.36),(1.1,.36)],'手柄箍',dark,f)
    w=catmull([(1.05,.34),(1.4,.40),(3,.47),(5.5,.50),(8,.44),(10.5,.34),(12,.28),(12.4,.20),(12.5,.05)],8)
    hd=lath([tuple(p) for p in w],'木柄',wood,f); return wires,fer,hd

# ───────────── 薄荷叶 ─────────────
LEAF_RES=(20,84)
def leaf_mesh(L,bend,cup,curl,twist,wave,seed):
    """L 叶长；bend 沿主脉弯；cup 两翼上翘；curl 叶尖卷；锯齿直接做在轮廓上"""
    nu,nv=LEAF_RES; r=np.random.default_rng(seed); ph=r.uniform(0,6.28,6)
    v=np.linspace(0,1,nv+1);u=np.linspace(-1,1,nu+1)
    hw=np.clip(np.sin(np.pi*v**.78),0,1)**.72*.36
    th=np.cumsum(bend*(.4+1.2*v)+curl*3*np.clip(v-.7,0,1)**1)/nv; X=np.cumsum(np.cos(th))/nv; Zc=np.cumsum(np.sin(th))/nv
    V=[];UV=[]
    for i,vi in enumerate(v):
        sfr=(vi*13)%1; ser=1-.17*(sfr if sfr<.8 else (1-sfr)*4)*(1 if .06<vi<.97 else 0)
        for uj in u:
            w=hw[i]*(1+(ser-1)*max(0,(abs(uj)-.6)/.4)); y=uj*w
            lift=cup*(abs(y)**1.5)*1.9+wave*.05*math.sin(vi*9+ph[0]+(2 if uj>0 else 0))*uj*uj+wave*.03*math.sin(vi*21+ph[1]+3*uj)*abs(uj)**3
            # 脉间鼓包
            k=(vi-.85*abs(uj)*hw[i]*1.6-.05)/.105; lift+=.011*abs(math.sin(math.pi*k))*(1-abs(uj)**4)*min(1,abs(uj)*5)
            tw=twist*(vi-.3); c,s=math.cos(tw),math.sin(tw); yy=y*c-lift*s; zz=y*s+lift*c
            V.append(L*np.array([X[i]-math.sin(th[i])*zz,yy,Zc[i]+math.cos(th[i])*zz])); UV.append(((uj+1)/2,vi))
    n=nu+1; F=[(i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j) for i in range(nv) for j in range(nu)]
    return V,F,UV
def put_leaf(name,loc,rot,m,L=2.0,bend=.5,cup=.5,curl=0,twist=0,wave=1,seed=0):
    """loc 叶柄端；rot=(朝向角, 仰角, 侧滚) 度。朝向 0=右, 90=远离镜头"""
    V,F,UV=leaf_mesh(L,bend,cup,curl,twist,wave,seed); ob=new_obj(name,V,F,[m],uv=UV)
    a,e,r=map(math.radians,rot); ob.matrix_world=Matrix.Translation(loc)@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(-e,4,'Y')@Matrix.Rotation(r,4,'X'); return ob
def build_mint(M):
    """主叶按照片摆，里面再随机塞一层"""
    obs=[]; A=lambda *a,**k: obs.append(put_leaf(f'叶_{len(obs):02d}',*a,seed=len(obs)+5,**k))
    # 右侧翘出杯口的一簇
    A((2.5,1.0,8.2),(70,66,10),M[0],L=2.7,bend=-.35,cup=.45)          # 后排立叶
    A((2.55,-.2,8.0),(142,38,62),M[0],L=2.9,bend=-.3,cup=.3)          # 正面大叶
    A((3.0,-.9,7.9),(80,52,8),M[0],L=2.1,bend=-.5,cup=.5)             # 中间小嫩叶
    A((3.0,.3,8.2),(32,52,42),M[0],L=3.3,bend=-.3,cup=.3)             # 右上亮叶
    A((3.0,-.5,8.3),(6,17,58),M[1],L=3.5,bend=-.25,cup=.3)            # 右侧深色叶
    A((2.9,-1.2,8.0),(190,16,52),M[0],L=2.6,bend=-.4,cup=.3)
    A((2.3,-1.9,7.9),(-14,10,50),M[1],L=2.3,bend=-.6,cup=.4)
    A((3.2,1.3,8.1),(50,62,-25),M[1],L=2.8,bend=-.4,cup=.4)
    A((2.2,.6,8.0),(110,60,30),M[0],L=2.4,bend=-.3,cup=.5)
    # 左、中
    A((-3.9,-1.9,8.35),(-4,-3,38),M[1],L=2.3,bend=-.45,cup=.55)       # 左前深叶
    A((-3.55,-.8,7.6),(120,68,20),M[3],L=1.7,bend=.5,cup=.9,curl=1)    # 左侧竖起的干叶尖
    A((-3.0,.9,7.6),(60,62,15),M[2],L=1.6,bend=.7,cup=.8,curl=1)
    A((-.55,-1.35,7.35),(150,42,52),M[2],L=2.6,bend=-.5,cup=.35)      # 中央大叶
    A((-.9,.9,7.4),(100,75,10),M[2],L=1.9,bend=.4,cup=.8)
    A((.0,-2.0,7.75),(-8,2,18),M[1],L=2.1,bend=-.5,cup=.6)            # 贴前沿的横叶
    A((-1.9,.3,7.5),(165,35,35),M[2],L=1.9,bend=-.6,cup=.4)
    A((1.2,-1.0,7.1),(20,38,48),M[2],L=2.0,bend=-.6,cup=.4)
    A((1.3,1.1,7.5),(80,60,0),M[2],L=1.8,bend=-.3,cup=.5)
    r=np.random.default_rng(21)
    for i in range(34):                                              # 网兜里的存货
        q=3.9*math.sqrt(r.uniform());a=r.uniform(0,6.28);x,y=q*math.cos(a),q*math.sin(a)
        zlo=float(sieve_z(np.array(q)))+.25; z=zlo+(7.35-zlo)*r.uniform()**1.3
        inward=math.degrees(a)+180+r.uniform(-70,70)
        A((x,y,max(z,zlo)),(inward,r.uniform(-12,22),r.uniform(-50,50)),M[int(r.choice([0,0,1,2]))],L=r.uniform(1.5,2.5),bend=r.uniform(-.8,.3),cup=r.uniform(.2,.8))
    return obs
def build_stems(m):
    P=[]
    for a,b in (((-2.9,-1.4,7.75),(-1.1,-.9,7.5)),((-.2,.6,7.3),(.15,.9,8.3)),((3.4,.2,7.2),(3.2,0,8.1)),((.4,-.5,5.6),(.6,-.2,7.0)),((-1.5,.2,5.9),(1.1,.5,6.2))):
        a,b=np.array(a),np.array(b); t=np.linspace(0,1,14)[:,None]; P.append(tube(a+(b-a)*t+np.c_[np.sin(t*3)*.08,np.cos(t*2)*.06,np.sin(t*4)*.05],.095,8))
    return new_obj('薄荷梗',*merge(P),[m])

# ───────────── 亚麻布（真布料模拟）─────────────
def build_cloth(m):
    cache=os.path.join(HERE,'cache','cloth.npy'); nx,ny=124,100; W,D=3.9,3.1
    F=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
    UV=[(i/(nx-1),j/(ny-1)) for j in range(ny) for i in range(nx)]
    if not os.path.exists(cache):
        sc=bpy.context.scene; r=np.random.default_rng(5); V=[]
        for j in range(ny):
            for i in range(nx):
                s=(i/(nx-1)-.5)*W; t=(j/(ny-1)-.5)*D
                x=s*.66; y=t*.72; z=1.05+.13*math.sin(s*7.5+.9*math.sin(t*2.1))+.10*math.sin(t*8.3+1.2*math.sin(s*1.7)+.8)+.02*math.sin(s*23+t*9)
                V.append((x-.92+.18*t,y-.16+.10*s,z))
        ob=new_obj('sim',V,F); cols=[]
        def col(o,fr=12):
            md=o.modifiers.new('C','COLLISION'); o.collision.thickness_outer=.012; o.collision.cloth_friction=fr; cols.append(o)
        bpy.ops.mesh.primitive_plane_add(size=12); col(bpy.context.object,8)
        bpy.ops.mesh.primitive_cylinder_add(radius=.56,depth=2.4,location=(0,0,.6),vertices=48); col(bpy.context.object,1)
        prof=[(0,.0),(.40,.0),(.34,.2),(.20,.5),(.09,.70),(.04,.76),(0,.775)]
        pk=lathe('peak',[(a,b) for a,b in catmull(prof,4)],32); pk.location=(-.90,.34,0); pk.rotation_euler=(.10,-.06,0); col(pk)
        for loc,rt,ln,rad in (((-.62,-.42,.12),.35,.55,.15),((-.15,-.92,.05),-.12,1.3,.09)):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=1,location=loc,segments=32,ring_count=20); o=bpy.context.object; o.scale=(ln*.6,rad,rad*1.25); o.rotation_euler=(0,0,rt); bpy.ops.object.transform_apply(location=False); col(o)
        c=ob.modifiers.new('Cloth','CLOTH'); s=c.settings; s.quality=6; s.mass=.35; s.tension_stiffness=s.compression_stiffness=22; s.shear_stiffness=9; s.bending_stiffness=.9; s.tension_damping=s.compression_damping=8; s.bending_damping=.6; s.air_damping=1.5
        k=c.collision_settings; k.collision_quality=3; k.distance_min=.018; k.use_self_collision=True; k.self_distance_min=.015; k.self_friction=8
        sc.frame_start=1; sc.frame_end=95; c.point_cache.frame_end=95
        for f in range(1,96):
            sc.frame_set(f)
            if f%10==0: print('布料',f,flush=True)
        dg=bpy.context.evaluated_depsgraph_get(); e=ob.evaluated_get(dg).data; a=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',a); a=a.reshape(-1,3)*10
        g=a.reshape(ny,nx,3)
        for _ in range(4):
            p=np.pad(g,((1,1),(1,1),(0,0)),mode='edge'); g=.25*p[1:-1,1:-1]+.125*(p[2:,1:-1]+p[:-2,1:-1]+p[1:-1,2:]+p[1:-1,:-2])+.0625*(p[2:,2:]+p[:-2,:-2]+p[2:,:-2]+p[:-2,2:])
        g=(g-[-4.3,2,0])*[1.13,1.16,1.03]+[-4.3,2,0]; g[...,2]=np.maximum(g[...,2],.12); a=g.reshape(-1,3)     # 抹掉网格级的碎皱，留大褶
        os.makedirs(os.path.dirname(cache),exist_ok=True); np.save(cache,a.astype('f4'))
        for o in cols+[ob]: bpy.data.objects.remove(o,do_unlink=True)
    V=np.load(cache); ob=new_obj('亚麻布',V,F,[m],uv=UV)
    a=ob.modifiers.new('细分','SUBSURF');a.levels=a.render_levels=2
    return ob
def cloth_material():
    m,nt,p,o=principled('亚麻',Roughness=.95); L=nt.links.new
    uv=nd(nt,'TexCoord'); mp=nd(nt,'Mapping'); mp.inputs['Scale'].default_value=(34,30,1); L(uv.outputs['UV'],mp.inputs['Vector'])
    wx=nd(nt,'TexWave',bands_direction='X',Scale=3.2,Distortion=1.4,Detail=2);wy=nd(nt,'TexWave',bands_direction='Y',Scale=3.2,Distortion=1.4,Detail=2)
    for w in (wx,wy): L(mp.outputs[0],w.inputs['Vector'])
    mx=nd(nt,'Math',operation='MAXIMUM');L(wx.outputs[1],mx.inputs[0]);L(wy.outputs[1],mx.inputs[1])
    no=nd(nt,'TexNoise',Scale=9,Detail=8,Roughness=.7);L(mp.outputs[0],no.inputs['Vector'])
    ad=nd(nt,'Math',operation='MULTIPLY_ADD');L(no.outputs[0],ad.inputs[0]);ad.inputs[1].default_value=1.1;L(mx.outputs[0],ad.inputs[2])
    b=nd(nt,'Bump',Strength=.75,Distance=.05);L(ad.outputs[0],b.inputs['Height']);L(b.outputs[0],p.inputs['Normal'])
    cr=nd(nt,'ValToRGB');cr.color_ramp.elements[0].color=(.020,.026,.040,1);cr.color_ramp.elements[1].color=(.095,.122,.170,1);cr.color_ramp.elements[0].position=.3
    L(no.outputs[0],cr.inputs[0]);L(cr.outputs[0],p.inputs['Base Color'])
    p.inputs['Sheen Weight'].default_value=.55;p.inputs['Sheen Roughness'].default_value=.45;p.inputs['Sheen Tint'].default_value=(.74,.84,1,1); return m

# ───────────── 桌面 ─────────────
def build_table():
    m,nt,p,o=principled('石板',Roughness=.75,**{'Specular IOR Level':.12});L=nt.links.new
    c=nd(nt,'TexCoord');n=nd(nt,'TexNoise',Scale=.9,Detail=12,Roughness=.68);n2=nd(nt,'TexNoise',Scale=7,Detail=6);L(c.outputs['Object'],n.inputs['Vector']);L(c.outputs['Object'],n2.inputs['Vector'])
    cr=nd(nt,'ValToRGB');cr.color_ramp.elements[0].color=(.004,.0045,.006,1);cr.color_ramp.elements[1].color=(.030,.032,.038,1);L(n.outputs[0],cr.inputs[0]);L(cr.outputs[0],p.inputs['Base Color'])
    a=nd(nt,'Math',operation='ADD');L(n.outputs[0],a.inputs[0]);L(n2.outputs[0],a.inputs[1]);b=nd(nt,'Bump',Strength=.6,Distance=.06);L(a.outputs[0],b.inputs['Height']);L(b.outputs[0],p.inputs['Normal'])
    slab=new_obj('石板',[(-30,-14,0),(16,-14,0),(11.5,4.2,0),(-30,8.2,0),(-30,-14,-1),(16,-14,-1),(11.5,4.2,-1),(-30,8.2,-1)],[(0,1,2,3),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],[m],smooth=False)
    m2,nt,p,o=principled('旧木桌',Roughness=.8,**{'Specular IOR Level':.1});L=nt.links.new
    c=nd(nt,'TexCoord');mp=nd(nt,'Mapping');mp.inputs['Scale'].default_value=(.12,1.3,1);L(c.outputs['Object'],mp.inputs['Vector']);n=nd(nt,'TexNoise',Scale=1.6,Detail=12,Roughness=.7,Distortion=.6);L(mp.outputs[0],n.inputs['Vector'])
    cr=nd(nt,'ValToRGB');cr.color_ramp.elements[0].color=(.012,.008,.006,1);cr.color_ramp.elements[1].color=(.085,.056,.040,1);cr.color_ramp.elements[0].position=.3;cr.color_ramp.elements[1].position=.75;L(n.outputs[0],cr.inputs[0]);L(cr.outputs[0],p.inputs['Base Color'])
    b=nd(nt,'Bump',Strength=.5,Distance=.08);L(n.outputs[0],b.inputs['Height']);L(b.outputs[0],p.inputs['Normal'])
    wood=new_obj('桌子',[(-90,-60,-1),(90,-60,-1),(90,70,-1),(-90,70,-1)],[(0,1,2,3)],[m2],smooth=False)
    return slab,wood

# ───────────── 蒸汽 ─────────────
def build_steam(npy,density=.135):
    path=os.path.join(HERE,'cache','steam.vdb'); S=np.load(npy)['S'].astype('f4')
    nx,ny,nz=S.shape; e=lambda n,w:np.clip(np.minimum(np.arange(n),np.arange(n)[::-1])/w,0,1)
    S=S*e(nx,12)[:,None,None]*e(ny,10)[None,:,None]; S*=(np.clip((np.arange(nz)+2)/7,0,1)*(1-.60*np.exp(-(np.arange(nz)/30.)**2)))[None,None,:]
    x=(-7.45+.1*np.arange(nx))[:,None,None];y=(-4.55+.1*np.arange(ny))[None,:,None];z=(.1*np.arange(nz))[None,None,:]
    rr=np.hypot(x/(4.6+.16*z),y/(3.4+.08*z)); S*=np.clip((1.18-rr)/.5,0,1)**1.3              # 跟着羽流形状收边
    S=np.clip(S-.03,0,None)**1.25*1.35; S[S<.004]=0
    bpy.utils.expose_bundled_modules(); import openvdb as vdb
    g=vdb.FloatGrid(); g.copyFromArray(S.astype('f4')); g.name='density'; g.transform=vdb.createLinearTransform(.10); g.transform.postTranslate((-7.45,-4.55,7.35)); vdb.write(path,[g])
    v=bpy.data.volumes.new('蒸汽'); v.filepath=path; ob=bpy.data.objects.new('蒸汽',v); bpy.context.scene.collection.objects.link(ob)
    m,nt,o=mat('蒸汽');L=nt.links.new; at=nd(nt,'Attribute',attribute_name='density');mu=nd(nt,'Math',operation='MULTIPLY');mu.inputs[1].default_value=density;L(at.outputs['Fac'],mu.inputs[0])
    s=nd(nt,'VolumeScatter',Color=(.86,.91,1,1),Anisotropy=.35);L(mu.outputs[0],s.inputs['Density']);L(s.outputs[0],o.inputs['Volume']);v.materials.append(m); v.render.step_size=.12
    return ob
def build_haze(wz):
    """杯内水汽：水面以上、滤网以下的那层灰雾"""
    zs=np.linspace(wz+.35,7.7,16); prof=[(0,zs[0])]+[(inner_r(z)-.03,z) for z in zs]+[(0,zs[-1])]
    m,nt,o=mat('杯内水汽');L=nt.links.new;c=nd(nt,'TexCoord');n=nd(nt,'TexNoise',Scale=.55,Detail=3);L(c.outputs['Object'],n.inputs['Vector']);mr=nd(nt,'MapRange');mr.inputs[1].default_value=.3;mr.inputs[2].default_value=.75;mr.inputs[3].default_value=.015;mr.inputs[4].default_value=.085
    L(n.outputs[0],mr.inputs[0]);s=nd(nt,'VolumeScatter',Color=(.9,.94,1,1),Anisotropy=.35);L(mr.outputs[0],s.inputs['Density']);L(s.outputs[0],o.inputs['Volume'])
    return lathe('杯内水汽',prof,48,[m])

# ───────────── 灯光与相机 ─────────────
def area(name,loc,to,size,power,color,sy=None,spread=180):
    l=bpy.data.lights.new(name,'AREA');l.energy=power;l.color=color;l.size=size;l.spread=math.radians(spread)
    if sy: l.shape='RECTANGLE';l.size_y=sy
    o=bpy.data.objects.new(name,l);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o);o.visible_camera=False;return o
def lights():
    area('主逆光',(5,30,27),(0,0,6),5,8200,(.86,.93,1),spread=70)
    area('左后轮廓光',(-27,17,20),(-6,-1,3),4,7500,(.66,.80,1),spread=70)
    area('低位逆光',(-9,20,4.5),(0,0,3),3.2,1500,(.86,.93,1),spread=60)
    area('左柔光条',(-24,4,9),(0,0,5),2.2,1300,(.75,.86,1),14)
    area('右柔光条',(24,8,8),(0,0,5),1.6,800,(.85,.92,1),14)
    area('正面补光',(8,-45,34),(0,0,5),16,300,(.9,.95,1))
def camera():
    c=bpy.data.cameras.new('相机');c.lens=81;c.sensor_width=36;c.clip_end=500;c.dof.use_dof=True;c.dof.focus_distance=61.0;c.dof.aperture_fstop=.060;c.dof.aperture_blades=0
    o=bpy.data.objects.new('相机',c);o.location=(-1.7,-60,17.4);o.rotation_euler=(Vector((-1.7,0,7.25))-Vector(o.location)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o);bpy.context.scene.camera=o;return o

def build(steam=None,cloth=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    sc.unit_settings.system='METRIC'; sc.unit_settings.scale_length=.01; sc.unit_settings.length_unit='CENTIMETERS'
    w=bpy.data.worlds.new('黑场');sc.world=w
    try:w.use_nodes=True
    except Exception:pass
    bg=next((n for n in w.node_tree.nodes if n.type=='BACKGROUND'),None) or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=(.0012,.0014,.002,1)
    O={}
    O['cloth']=build_cloth(cloth_material()) if cloth else None
    if '--clothonly' in argv: return O
    G=dielectric('玻璃-空气',1.5,0,.10);GW=dielectric('玻璃-水',1.5/1.333,0);WA=dielectric('水-空气',1.333);BU=dielectric('气泡(水中空气)',1/1.333)
    O['glass']=build_glass([G,GW],WATER_Z);O['water']=build_water(WA,WATER_Z);O['stream']=build_stream(WA)
    C,R=bubble_field(1500,WATER_Z);O['bubbles']=blobs('气泡',C,R,BU,2)
    r=np.random.default_rng(4);dc=[];dr=[]
    for x,y,z,q in ((-.35,-.8,9.0,.07),(-.5,-.3,8.45,.04),(-.15,-1.9,8.5,.10),(1.0,-.4,10.4,.035),(-1.1,.3,9.9,.03),(2.15,-12,10.1,.13),(3.0,-13,8.0,.15),(5.9,-16,4.9,.14),(2.7,-11,8.0,.12),(5.5,-15,2.6,.13)): dc.append((x,y,z));dr.append(q)
    for _ in range(26): dc.append((STREAM[0]+r.normal(0,1.0),STREAM[1]+r.normal(0,1.0),r.uniform(7.9,10.5)));dr.append(r.uniform(.012,.04))
    O['drops']=blobs('飞溅水珠',dc,dr,WA,3)
    dc=[];dr=[];st=[]
    for _ in range(170):                                             # 杯壁内侧挂珠
        z=r.uniform(WATER_Z+.4,7.6);a=r.uniform(0,6.28);q=float(np.clip(r.lognormal(-3.6,.5),.01,.07));rr=inner_r(z)-q*.15;dc.append((rr*math.cos(a),rr*math.sin(a),z));dr.append(q);st.append((1,1,r.uniform(1,1.5)))
    for x,y,l in ((-2.3,-.4,.5),(1.65,-.7,.75),(-1.2,1.2,.45),(2.2,1.1,.55),(-.9,-1.6,.3)):    # 滤网底滴水
        zb=float(sieve_z(np.array(math.hypot(x,y))));
        for t in np.linspace(0,1,7): dc.append((x,y,zb-.05-l*t*1.3));dr.append(.055+.05*t**3);st.append((1,1,2.6 if t<1 else 1.35))
    O['wall']=blobs('挂珠与滴水',dc,dr,WA,2,np.array(st))
    steel=principled('不锈钢',**{'Base Color':(.72,.74,.78,1),'Metallic':1,'Roughness':.16})[0];wire=principled('钢丝网',**{'Base Color':(.62,.65,.70,1),'Metallic':1,'Roughness':.28})[0];dark=principled('黑钢箍',**{'Base Color':(.10,.10,.11,1),'Metallic':1,'Roughness':.22})[0]
    wm,nt,p,_=principled('胡桃木',Roughness=.32);tc=nd(nt,'TexCoord');mp=nd(nt,'Mapping');mp.inputs['Scale'].default_value=(.35,.8,3);nt.links.new(tc.outputs['Object'],mp.inputs['Vector']);n=nd(nt,'TexNoise',Scale=2.2,Detail=9,Distortion=1.2);nt.links.new(mp.outputs[0],n.inputs['Vector']);cr=nd(nt,'ValToRGB');cr.color_ramp.elements[0].color=(.06,.022,.010,1);cr.color_ramp.elements[1].color=(.36,.16,.075,1);cr.color_ramp.elements[0].position=.32;cr.color_ramp.elements[1].position=.7;nt.links.new(n.outputs[0],cr.inputs[0]);nt.links.new(cr.outputs[0],p.inputs['Base Color'])
    O['rim'],O['mesh']=build_sieve(steel,wire);O['hwire'],O['ferrule'],O['wood']=build_handle(steel,wm,dark)
    M=[leaf_material('叶-鲜亮',(.62,.60,.5),.60),leaf_material('叶-深',(.30,.36,.40),.45),leaf_material('叶-受热',(.60,.55,.6),.55,.2,.10),leaf_material('叶-边缘发干',(.5,.5,.45),.4,.4,.25)]
    O['leaves']=build_mint(M);O['stems']=build_stems(principled('梗',**{'Base Color':(.42,.46,.13,1),'Roughness':.4,'Subsurface Weight':.3})[0])
    O['slab'],O['table']=build_table()
    if steam: O['steam']=build_steam(steam);O['haze']=build_haze(WATER_Z)
    lights();camera();return O
def setup_render(w,spp,gpu=False,h=None):
    sc=bpy.context.scene;r=sc.render;r.engine='CYCLES';r.resolution_x=w;r.resolution_y=h or round(w*9/16);r.resolution_percentage=100
    c=sc.cycles;c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.015;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=26;c.transmission_bounces=24;c.transparent_max_bounces=24;c.glossy_bounces=8;c.diffuse_bounces=3;c.volume_bounces=2;c.sample_clamp_indirect=14;c.sample_clamp_direct=0;c.blur_glossy=.6;c.caustics_reflective=True;c.caustics_refractive=True
    try:c.volume_max_steps=256
    except Exception:pass
    if gpu:
        pr=bpy.context.preferences.addons['cycles'].preferences
        for t in ('OPTIX','CUDA'):
            try:
                pr.compute_device_type=t;pr.get_devices()
                if any(d.type==t for d in pr.devices):
                    for d in pr.devices:d.use=d.type==t
                    c.device='GPU';c.denoiser='OPTIX' if t=='OPTIX' else 'OPENIMAGEDENOISE';print('GPU:',t,[d.name for d in pr.devices if d.use]);break
            except Exception as e:print(t,e)
    v=sc.view_settings;v.view_transform='Khronos PBR Neutral'
    v.exposure=0;r.image_settings.file_format='PNG'
if __name__=='__main__':
    st=os.path.join(HERE,'cache','steam.npz'); build(st if os.path.exists(st) and '--nosteam' not in argv else None,'--nocloth' not in argv)
    w,s=(int(argv[argv.index('--render')+1]),int(argv[argv.index('--render')+2])) if '--render' in argv else (1280,64)
    setup_render(w,s,'--gpu' in argv)
    os.makedirs(OUT,exist_ok=True)
    if '--save' in argv:
        bpy.ops.file.pack_all(); f=os.path.join(OUT,'薄荷茶.blend'); bpy.ops.wm.save_as_mainfile(filepath=f,compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_as_mainfile(filepath=f,compress=True)
    if '--render' in argv: bpy.context.scene.render.filepath=os.path.join(OUT,f'渲染_{w}.png');bpy.ops.render.render(write_still=True)
