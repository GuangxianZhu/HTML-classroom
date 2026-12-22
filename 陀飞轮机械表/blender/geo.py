import bpy, bmesh, math, os, sys, numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'_pylibs'))
from shapely.geometry import Polygon, Point, LineString, MultiPolygon, box
from shapely.ops import unary_union
from shapely import affinity
from math import sin,cos,pi,radians as rad
SC=bpy.context.scene
def link(o,parent=None):
    SC.collection.objects.link(o)
    if parent: o.parent=parent
    return o
def empty(name,parent=None,loc=(0,0,0)):
    o=bpy.data.objects.new(name,None); o.empty_display_size=.5; o.location=loc
    return link(o,parent)
def finish(me,angle=32,capflat=True):
    for p in me.polygons: p.use_smooth = not (capflat and abs(p.normal.z)>.9995)
    me.set_sharp_from_angle(angle=rad(angle))
def remesh_caps(me,s):
    """把挤出件上下两个平面换成均匀三角网:轮廓点 + 蜂窝内点,做约束 Delaunay"""
    from mathutils.geometry import delaunay_2d_cdt
    from shapely import contains_xy, distance, points
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5)
    zs=[v.co.z for v in bm.verts]; lo,hi=min(zs),max(zs); plan=None
    for z in (lo,hi):
        cap=[f for f in bm.faces if abs(f.normal.z)>.9995 and abs(f.calc_center_median().z-z)<1e-5]
        if not cap: continue
        bmesh.ops.delete(bm,geom=cap,context='FACES_ONLY')
        ed=[e for e in bm.edges if e.is_boundary and all(abs(v.co.z-z)<1e-5 for v in e.verts)]
        nb={}
        for e in ed:
            for a,b in (tuple(e.verts),tuple(e.verts)[::-1]): nb.setdefault(a,[]).append(b)
        loops=[];seen=set()
        for v0 in nb:
            if v0 in seen: continue
            L=[v0];seen.add(v0);cur=v0
            while True:
                nx=[w for w in nb[cur] if w not in seen]
                if not nx: break
                cur=nx[0]; L.append(cur); seen.add(cur)
            if len(L)>2: loops.append(L)
        area=Polygon()
        for L in sorted(loops,key=lambda L:-Polygon([v.co[:2] for v in L]).buffer(0).area):
            area=area.symmetric_difference(Polygon([v.co[:2] for v in L]).buffer(0))
        bv=[v for L in loops for v in L]; ix={v:i for i,v in enumerate(bv)}
        if plan is None:
            x0,y0,x1,y1=area.bounds; P=[]
            for st,a,b in ((s,.55,9e9),(s*.5,.27,.62)):
                gy=np.arange(y0,y1,st*.866)
                for j,y in enumerate(gy): P+= [(x,y,a*s,b*s) for x in np.arange(x0+(j%2)*st/2,x1,st)]
            P=np.array(P) if P else np.zeros((0,4))
            if len(P):
                P=P[contains_xy(area,P[:,0],P[:,1])]; d=distance(area.boundary,points(P[:,:2])); P=P[(d>P[:,2])&(d<P[:,3])]
            plan=P[:,:2]
        co=[v.co.xy for v in bv]+[__import__('mathutils').Vector(p) for p in plan]
        E=[(ix[a],ix[L[(i+1)%len(L)]]) for L in loops for i,a in enumerate(L)]
        V,_,F,ov,_,_=delaunay_2d_cdt(co,E,[],0,1e-7)
        vm=[bv[min(o)] if o and min(o)<len(bv) else bm.verts.new((V[i][0],V[i][1],z)) for i,o in enumerate(ov)]
        ctr=np.array([[sum(V[i][k] for i in f)/len(f) for k in (0,1)] for f in F])
        for f,ok in zip(F,contains_xy(area,ctr[:,0],ctr[:,1])):
            if not ok: continue
            q=[vm[i] for i in f]
            if z==lo: q=q[::-1]
            if len(set(q))==len(q) and not bm.faces.get(q): bm.faces.new(q)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    bm.normal_update(); bm.to_mesh(me); bm.free()
def extrude(name,poly,z0,z1,bevel=.03,top=None,side=None,parent=None,loc=(0,0,0),res=0,s=None):
    """2D shapely -> 倒角挤出;顶面 / 侧面+倒角 用不同材质"""
    if s is None: s=min(max(math.sqrt(poly.area)/11,.10),.55)
    poly=poly.segmentize(s*1.05)
    polys=list(poly.geoms) if isinstance(poly,MultiPolygon) else [poly]
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'
    h=(z1-z0)/2; bevel=min(bevel,h*.9)
    cu.extrude=h-bevel; cu.bevel_depth=bevel; cu.offset=-bevel; cu.bevel_resolution=res
    for p in polys:
        if p.is_empty or p.area<1e-6: continue
        for k,r in enumerate([p.exterior]+list(p.interiors)):
            c=np.array(r.coords)[:-1]
            keep=[0]
            for i in range(1,len(c)):
                if np.hypot(*(c[i]-c[keep[-1]]))>1e-3: keep.append(i)
            c=c[keep]
            sp=cu.splines.new('POLY'); sp.points.add(len(c)-1); sp.use_cyclic_u=True
            sp.points.foreach_set('co',np.c_[c,np.zeros(len(c)),np.ones(len(c))].ravel())
    tmp=bpy.data.objects.new(name,cu); SC.collection.objects.link(tmp)
    dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(tmp.evaluated_get(dg)); me.name=name
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
    remesh_caps(me,s)
    me.materials.clear()
    me.materials.append(top); me.materials.append(side or top)
    me.transform(__import__('mathutils').Matrix.Translation((0,0,(z0+z1)/2)))
    finish(me)
    for p in me.polygons: p.material_index = 0 if abs(p.normal.z)>.9995 else 1
    o=bpy.data.objects.new(name,me); o.location=loc
    return link(o,parent)
def lathe(name,prof,mat,parent=None,loc=(0,0,0),seg=96,closed=False,angle=32,mats=None):
    n=len(prof); V=[];F=[]
    for i in range(seg):
        a=2*pi*i/seg
        V+=[(r*cos(a),r*sin(a),z) for r,z in prof]
    m=n if closed else n-1
    for i in range(seg):
        j=(i+1)%seg
        for k in range(m):
            l=(k+1)%n; F.append((i*n+k,j*n+k,j*n+l,i*n+l))
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F)
    import bmesh; bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    me.materials.append(mat); finish(me,angle)
    o=bpy.data.objects.new(name,me); o.location=loc
    return link(o,parent)
def circ(x,y,r,q=48): return Point(x,y).buffer(r,quad_segs=q)
def ring(ro,ri,q=64): return circ(0,0,ro,q).difference(circ(0,0,ri,q))
def pol(r,a): return (r*cos(a),r*sin(a))
def taper(a,ra,b,rb): return unary_union([circ(*a,ra),circ(*b,rb)]).convex_hull
def fillet(p,r): return p.buffer(-r,quad_segs=24).buffer(2*r,quad_segs=24).buffer(-r,quad_segs=24)
def gear_outline(N,m,pinion=False):
    """钟表用摆线近似齿形:直齿根 + 尖拱齿顶;0 号齿中心在角度 0"""
    rp=m*N/2; hw=(pi/(2*N))*(.70 if pinion else .92)
    ra=rp+(.85 if pinion else 1.2)*m; rr=rp-(1.65 if pinion else 1.5)*m
    P=[]
    for i in range(N):
        a=2*pi*i/N; L=[]
        L.append(pol(rr,a-pi/N)); L.append(pol(rr,a-hw*1.12*rp/rr*.98)); L.append(pol(rr+.25*m,a-hw*1.0*rp/(rr+.25*m)))
        for h in np.linspace(0,1,7):
            w=hw*(1-h**1.9)**.62 if h<1 else 0
            L.append(pol(rp+h*(ra-rp),a-w))
        R=[pol(math.hypot(*q),2*a-math.atan2(q[1],q[0])) for q in L[1:-1]][::-1]
        P+=L+R
    return Polygon(P).buffer(0)
def wheel(N,m,spokes=5,hub=.16,rim=.80,sw=.10,off=0):
    g=gear_outline(N,m); R=m*N/2
    if spokes:
        w=ring(R*rim,R*hub)
        arms=unary_union([taper((0,0),R*sw,pol(R,off+2*pi*i/spokes),R*sw*.62) for i in range(spokes)])
        w=w.difference(arms); w=w.buffer(-R*.035).buffer(R*.035,quad_segs=16)
        g=g.difference(w)
    return g
def ribbon(name,pts,th,z0,z1,mat,parent=None,loc=(0,0,0)):
    V,F=ribbon_v(pts,th,z0,z1); n=len(pts)
    F=[]
    for i in range(n-1):
        a,b=4*i,4*i+4
        for k in range(4): l=(k+1)%4; F.append((a+k,b+k,b+l,a+l))
    F+=[(0,1,2,3),(4*n-1,4*n-2,4*n-3,4*n-4)]
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F)
    me.materials.append(mat); finish(me,40)
    o=bpy.data.objects.new(name,me); o.location=loc
    return link(o,parent)
def ribbon_v(pts,th,z0,z1):
    p=np.asarray(pts,float); t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]
    n=np.c_[-t[:,1],t[:,0]]*th/2
    a=p-n;b=p+n; z=np.ones((len(p),1))
    V=np.stack([np.c_[a,z*z0],np.c_[b,z*z0],np.c_[b,z*z1],np.c_[a,z*z1]],1).reshape(-1,3)
    return V,None
