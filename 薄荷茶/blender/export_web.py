"""给网页导出：低模几何 + Cycles 烘焙光照 + 每顶点的逆光可见度，写到 ../web/assets/
用法：blender -b -P export_web.py -- [--gpu] [--quick] [--out 目录]    --quick 只用很少的采样，查脚本能不能跑通"""
import bpy, sys, os, json, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import mint_tea as M
A=M.argv; Q='--quick' in A
WA=os.path.abspath(A[A.index('--out')+1]) if '--out' in A else os.path.join(HERE,'..','web','assets')
def blur(a,s):
    r=int(s*3+1); k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum()
    for ax in (0,1): a=np.apply_along_axis(lambda v:np.convolve(np.pad(v,r,mode='edge'),k,'valid'),ax,a)
    return a
def upsize(a,w,h):
    y=np.clip((np.arange(h)+.5)*a.shape[0]/h-.5,0,a.shape[0]-1.001);x=np.clip((np.arange(w)+.5)*a.shape[1]/w-.5,0,a.shape[1]-1.001);i=y.astype(int);j=x.astype(int);f=(y-i)[:,None,None];g=(x-j)[None,:,None]
    return (a[i][:,j]*(1-g)+a[i][:,j+1]*g)*(1-f)+(a[i+1][:,j]*(1-g)+a[i+1][:,j+1]*g)*f
def jpg(rgb,f,q):                                                  # rgb：显示用的 0～1，行序从下往上
    h,w=rgb.shape[:2];im=bpy.data.images.new('out',w,h);im.colorspace_settings.name='sRGB';im.pixels.foreach_set(np.dstack([rgb,np.ones((h,w))]).astype('f4').ravel());im.file_format='JPEG';im.filepath_raw=os.path.join(WA,f);im.save(quality=q);bpy.data.images.remove(im); os.makedirs(WA,exist_ok=True)
M.LEAF_RES=(10,58); O=M.build(None,True); M.setup_render(64,1,'--gpu' in A); sc=bpy.context.scene; rng=np.random.default_rng(1)
buf=bytearray(); man={}
def put(name,arr,typ):
    a=np.asarray(arr,typ).ravel(); 
    while len(buf)%4: buf.append(0)
    man[name]=[len(buf),len(a),typ]; buf.extend(a.tobytes())
def mesh(ob):
    dg=bpy.context.evaluated_depsgraph_get(); e=ob.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); n=len(me.vertices)
    co=np.empty(n*3,'f4');me.vertices.foreach_get('co',co);no=np.empty(n*3,'f4');me.vertices.foreach_get('normal',no)
    mw=np.array(ob.matrix_world);co=co.reshape(-1,3)@mw[:3,:3].T+mw[:3,3];no=no.reshape(-1,3)@mw[:3,:3].T;no/=np.linalg.norm(no,axis=1,keepdims=True)+1e-9
    t=np.empty(len(me.loop_triangles)*3,'i4');me.loop_triangles.foreach_get('vertices',t); uv=None
    if me.uv_layers:
        l=np.empty(len(me.loops)*2,'f4');me.uv_layers[0].data.foreach_get('uv',l);vi=np.empty(len(me.loops),'i4');me.loops.foreach_get('vertex_index',vi);uv=np.zeros((n,2),'f4');uv[vi]=l.reshape(-1,2)
    e.to_mesh_clear(); return co,no,t.reshape(-1,3),uv
ty=lambda a:np.c_[a[:,0],a[:,2],-a[:,1]]                       # Z 上 → Y 上
def emit(name,co,no,t,uv=None,ex=None):
    put(name+'.p',ty(co),'f4');put(name+'.n',np.round(ty(no)*127),'i1');put(name+'.i',t,'u4' if len(co)>65535 else 'u2')
    if uv is not None:put(name+'.u',np.round(np.clip(uv,0,1)*65535),'u2')
    for k,v in (ex or {}).items(): put(f'{name}.{k}',*v)
    print(name,len(co),len(t))
# 遮挡体：叶子 + 滤网圈
lv=[mesh(o) for o in O['leaves']]; stem=mesh(O['stems']); rim=mesh(O['rim'])
def bvh(parts):
    V=[];F=[]
    for co,_,t,_ in parts: o=len(V);V+=co.tolist();F+=(t+o).tolist()
    return BVHTree.FromPolygons(V,F)
B=bvh(lv+[stem]); 
def vis(co,no,src,size,n=14):
    out=np.zeros(len(co)); J=rng.uniform(-size/2,size/2,(n,3))
    for i,(p,q) in enumerate(zip(co,no)):
        P=Vector(p); s=0
        for j in J:
            d=Vector(np.array(src)+j)-P; d.normalize(); a=1.; o=P+d*.03
            for _ in range(5):                                 # 叶子半透明：每穿一层剩三成
                h=B.ray_cast(o,d)
                if h[0] is None: break
                a*=.34; o=h[0]+d*.02
            s+=a
        out[i]=s/n
    return out
def ao(co,no,n=18,far=2.2):
    D=rng.standard_normal((n,3));D/=np.linalg.norm(D,axis=1,keepdims=True);out=np.zeros(len(co))
    for i,p in enumerate(co):
        P=Vector(p);out[i]=sum(1. if B.ray_cast(P+Vector(d)*.03,Vector(d),far)[0] is None else 0. for d in D)/n
    return out
mats={m:i for i,m in enumerate(['叶-鲜亮','叶-深','叶-受热','叶-边缘发干'])}
P=[];N=[];T=[];U=[];X=[];A=[];o=0
for k,(ob,(co,no,t,uv)) in enumerate(zip(O['leaves'],lv)):
    kv=vis(co,no,(5,30,27),5);rv=vis(co,no,(-27,17,20),4,6);a=ao(co,no)
    P.append(co);N.append(no);T.append(t+o);U.append(uv);o+=len(co)
    X.append(np.c_[kv,rv,a,np.full(len(co),mats[ob.data.materials[0].name]/3)]); base=np.array(ob.matrix_world)[:3,3]; A.append(np.tile([base[0],base[2],-base[1],k],(len(co),1)))
emit('leaf',np.vstack(P),np.vstack(N),np.vstack(T),np.vstack(U),{'x':(np.round(np.vstack(X)*255),'u1'),'a':(np.vstack(A),'f4')})
co,no,t,_=stem;emit('stem',co,no,t,None,{'x':(np.round(np.c_[vis(co,no,(5,30,27),5),vis(co,no,(-27,17,20),4,5),ao(co,no),np.zeros(len(co))]*255),'u1')})
for k in ('rim','hwire','ferrule','wood'): emit(k,*mesh(O[k])[:3])
O['cloth'].modifiers[0].levels=1; co,no,t,uv=mesh(O['cloth']); emit('cloth',co,no,t,uv); O['cloth'].modifiers[0].levels=2
prof={'outer':[list(map(float,p)) for p in M.catmull(M.OUTER,5)],'inner':[list(map(float,p)) for p in M.catmull(M.INNER,6)],'sieve':[M.SIEVE_R,M.SIEVE_Z,M.SIEVE_D],'water':M.WATER_Z,'stream':[M.STREAM[0],-M.STREAM[1]]}
open(os.path.join(WA,'geo.mesh'),'wb').write(bytes(buf)); json.dump({'buf':man,'prof':prof},open(os.path.join(WA,'geo.json'),'w')); print('geo MB',len(buf)/1e6,flush=True)
# ── 烘焙 ──
sc.cycles.use_adaptive_sampling=False; sc.cycles.use_denoising=False; sc.render.bake.margin=8
def bake(ob,size,kind,spp,**kw):
    im=bpy.data.images.new('bk',size[0],size[1],float_buffer=True); im.colorspace_settings.name='Non-Color'
    for m in ob.data.materials:
        nt=m.node_tree;n=nt.nodes.new('ShaderNodeTexImage');n.image=im;nt.nodes.active=n
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;sc.cycles.samples=max(1,spp//30) if Q else spp
    bpy.ops.object.bake(type=kind,**kw);a=np.empty(size[0]*size[1]*4,'f4');im.pixels.foreach_get(a);return a.reshape(size[1],size[0],4)[...,:3]
def save(a,scale,f,q=88):
    b=np.clip(a/scale,0,1);jpg(np.where(b<.0031308,b*12.92,1.055*np.clip(b,1e-7,1)**(1/2.4)-.055),f,q)
for k in ('bubbles','drops','wall','mesh','stream'): bpy.data.objects.remove(O[k],do_unlink=True)
def planar(ob,x0,x1,y0,y1):
    me=ob.data;l=me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    for lp in me.loops: c=me.vertices[lp.vertex_index].co;l.data[lp.index].uv=((c.x-x0)/(x1-x0),(c.y-y0)/(y1-y0))
info={}
for k,rg,sz in (('slab',(-30,16,-14,10),(1536,800)),('table',(-45,45,-20,40),(1024,683))):
    ob=O[k]
    if k=='table':                                              # 只烘看得见的一块
        me=ob.data; me.vertices.foreach_set('co',np.array([-45,-20,-1,45,-20,-1,45,40,-1,-45,40,-1],'f4'));me.update()
    else:
        import bmesh;b=bmesh.new();b.from_mesh(ob.data);b.faces.ensure_lookup_table();bmesh.ops.delete(b,geom=[f for f in b.faces if abs(f.normal.z)<.9],context='FACES_ONLY');b.to_mesh(ob.data);b.free()
    planar(ob,*rg)
    lit=bake(ob,(sz[0]//2,sz[1]//2),'DIFFUSE',220,pass_filter={'DIRECT','INDIRECT'});col=bake(ob,sz,'DIFFUSE',4,pass_filter={'COLOR'})
    lit=np.minimum(lit,np.percentile(lit,99.7)*1.6); lit=blur(lit,1.3)
    a=upsize(lit,*sz)*col; s=float(np.percentile(a,99.8)); save(a,s,k+'.jpg'); info[k]={'scale':s,'range':rg}; print(k,s,flush=True)
a=bake(O['cloth'],(1536,1344),'COMBINED',110,pass_filter={'EMIT','DIRECT','INDIRECT','DIFFUSE','GLOSSY','TRANSMISSION'});s=float(np.percentile(a,99.8));save(a,s,'cloth.jpg',86);info['cloth']={'scale':s}
json.dump(info,open(os.path.join(WA,'bake.json'),'w'))
# 叶片贴图缩到网页用的尺寸
for n,q in (('color',88),('trans',86),('normal',88)):
    im=bpy.data.images.load(os.path.join(M.TEX,f'leaf_{n}.png'),check_existing=False);im.scale(512,768);im.file_format='JPEG';im.filepath_raw=os.path.join(WA,f'leaf_{n}.jpg');im.save(quality=q)
print('导出到',WA,info)
