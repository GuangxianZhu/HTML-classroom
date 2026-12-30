"""Blender 4.0 or later  •  Single-wafer wet station.  Design units: mm."""
import bpy, math, os
from math import sin, cos, pi
from mathutils import Color, Vector
out=os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.001
scene.unit_settings.length_unit='MILLIMETERS'
def mat(name,code,metal=.1,rough=.35):
    m=bpy.data.materials.new(name)
    srgb=Color(tuple(int(code[i:i+2],16)/255 for i in (0,2,4)))
    m.diffuse_color=tuple(srgb.from_srgb_to_scene_linear())+(1,)
    m.metallic=metal
    m.roughness=rough
    if not m.node_tree:m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    m.use_backface_culling=True
    return m
white=mat('Ceramic','f2f3f4',.06)
steel=mat('Alloy','aeb5ba',.55)
dark=mat('Carbon','434b52',.42)
seal=mat('Seal','22282c')
pale=mat('Polymer','bfc5cb',.1)
blue=mat('DIW','009acb')
amber=mat('A','f99a24')
violet=mat('B','9961de')
wafer=mat('Silicon','506172',.55,.2)
mint=mat('Exhaust','55af94')
def attach(o,n,parent,loc=(0,0,0),m=None):
    o.name=n
    o.parent=parent
    o.location=loc
    if m:o.data.materials.append(m)
    return o
def group(n,p=None,loc=(0,0,0)):
    o=bpy.data.objects.new(n,None)
    scene.collection.objects.link(o)
    o.empty_display_size=8
    return attach(o,n,p,loc)
def obj(n,p,m,v,f,smooth=()):
    me=bpy.data.meshes.new(n)
    me.from_pydata(v,[],f)
    me.update()
    for i in smooth:me.polygons[i].use_smooth=True
    o=bpy.data.objects.new(n,me)
    scene.collection.objects.link(o)
    return attach(o,n,p,m=m)
def bevel(o,b):
    if b:
        if hasattr(o.data,'use_auto_smooth'): # before Blender 4.1
            o.data.use_auto_smooth=True
            o.data.auto_smooth_angle=pi
        mod=o.modifiers.new('Radius','BEVEL')
        mod.width=b
        mod.segments=3
        mod.harden_normals=True
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o
def cyl(n,p,m,r,z,h,x=0,y=0,b=.5,steps=80):
    bpy.ops.mesh.primitive_cylinder_add(vertices=steps,radius=r,depth=h)
    o=attach(bpy.context.object,n,p,(x,y,z),m)
    for poly in o.data.polygons:poly.use_smooth=len(poly.vertices)==4
    return bevel(o,b)
def box(n,p,m,xyz,dims,b=1):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o=attach(bpy.context.object,n,p,xyz,m)
    for pt in o.data.vertices:
        for i,d in enumerate(dims):pt.co[i]*=d
    return bevel(o,b)
# Revolve a CCW section (radius, height). Split the annular parts at
# the XZ plane so the viewer can remove the front without open surfaces.
def lathe(n,p,m,profile,half=None):
    steps=72 if half is not None else 144
    v=[]; f=[]; smooth=[]
    N=len(profile)
    for i in range(steps+(half is not None)):
        a=(i/72+(half or 0))*pi
        v.extend((r*cos(a),r*sin(a),z) for r,z in profile)
    for i in range(steps):
        k=i*N; t=((i+1)*N)%len(v)
        for j,(r,z) in enumerate(profile):
            u=(j+1)%N
            if z!=profile[u][1]:smooth.append(len(f))
            f.append((k+j,t+j,t+u,k+u))
    if half is not None:
        f.extend([list(range(N)),list(range(len(v)-1,len(v)-N-1,-1))])
    return obj(n,p,m,v,f,smooth)
def ring(n,p,m,ri,ro,z,h,half=None):
    return lathe(n,p,m,[(ri,z),(ro,z),(ro,z+h),(ri,z+h)],half)
def pipe(n,p,m,pts,r):
    c=bpy.data.curves.new(n,'CURVE')
    c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; c.use_fill_caps=True
    s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for a,b in zip(s.points,pts):a.co=(*b,1)
    o=bpy.data.objects.new(n,c);scene.collection.objects.link(o)
    return attach(o,n,p,m=m)
base=group('Frame')
for half in [0,1]:
    p=group('BowlFront' if half else 'BowlBack',base)
    ring('CollectorFloor',p,pale,151,263,-231,8,half)
    for r in (151,197,229,258):
        ring('Divider',p,white,r,r+4,-223,103,half)
    ring('Housing',p,steel,262,267,-231,117,half)
    ring('Rim',p,white,258,270,-122,9,half)
    ring('Gasket',p,dark,267,268,-215,6,half)
    for r,m in ((175,blue),(214,violet),(244,amber)):
        ring('Collector',p,m,r-8,r+8,-223,1,half)
for i,(n,r,z,m) in enumerate([('Inner',187,27,blue),('Middle',218,39,violet),('Outer',249,51,amber)]):
    p=group(n)
    a=162+i*6
    end=z-(r-a)*.55
    for half in [0,1]:
        q=group(n+('Front' if half else 'Back'),p)
        lathe('Guide',q,(white,pale,white)[i],
              [(r-4,-144),(r,-144),(r,end),(a,z),(a,z-5),(r-4,end-3)],half)
        ring('Edge',q,m,a-1,a+2,z-5,5.5,half)
        ring('Collar',q,steel,r,r+2,-65,5,half)
        ring('Band',q,m,r,r+.8,-50,3,half)
        ring('Lip',q,m,r-4,r,-147,3,half)
# Fixed drains and one illustrative mist extraction port.
for n,r,m,y in [('Waste',175,blue,16),('ReturnB',214,violet,16),('ReturnA',244,amber,16),('Exhaust',-175,mint,16)]:
    cyl(n+'Port',base,dark,10,-237,12,r,y)
    long=n=='Waste'
    cyl(n+'Pipe',base,m,6,-289 if long else -261,94 if long else 38,r,y)
    cyl(n+'Union',base,steel,9,-253,10,r,y,steps=8)
    if n in ('Waste','Exhaust'):cyl(n+'Tip',base,white,7,-334 if long else -278,5,r,y)
# Three-way diverter under each chemical port: straight down = recovery, sideways = drain.
# Spring return, so the rest position is drain. The pointer turns about the Blender Y axis.
for k,r,side,m in [('A',244,1,amber),('B',214,-1,violet)]:
    y,z=16,-292
    p=group('Valve'+k,base)
    box('ValveBody'+k,p,steel,(r,y,z),(22,22,24),2)
    cyl('ValveCoil'+k,p,dark,8,z+4,34,r,y+18)
    cyl('Recover'+k,p,m,5,z-28,32,r,y)
    cyl('RecoverTip'+k,p,white,7,z-42,5,r,y)
    x=r+side*22
    pipe('Drain'+k,p,pale,[(r+side*10,y,z),(x-side*4,y,z),(x,y,z-4),(x,y,z-44)],5)
    cyl('DrainTip'+k,p,white,7,z-42,5,x,y)
    flap=group('Flap'+k,p,(r,y-12.5,z))
    box('Pointer'+k,flap,white,(0,0,-5),(4,2,13),.6)
    o=cyl('Pivot'+k,flap,dark,3.5,0,3)
    o.rotation_euler.x=pi/2
# Stationary hollow motor and lower feed.
motor=group('Motor')
for half in [0,1]:
    p=group('MotorFront' if half else 'MotorBack',motor)
    ring('Stator',p,dark,31,62,-185,117,half)
    for j in range(9):
        ring('Fin',p,steel,62,68,-173+j*11,4,half)
    for z in (-196,-69):ring('Cap',p,pale,29,70,z,11,half)
    ring('Bearing',p,steel,26,40,-58,8,half)
    ring('Sleeve',p,white,6,10,-223,200,half)
    # Rotationally symmetric shaft. Keep the cut face aligned to the section plane.
    ring('Shaft',p,steel,13,26,-212,181,half)
    ring('Spindle',p,dark,26,53,-43,11,half)
cyl('BackFeed',motor,blue,5,-142,260)
cyl('BackJet',motor,white,8,-17,10)
cyl('Orifice',motor,dark,4,-11,2)
spin=group('Spin')
ring('Chuck',spin,dark,15,154,-32,12)
ring('Periphery',spin,steel,151,155,-31,5)
ring('Plate',spin,pale,17,145,-20,3)
for i in range(6):
    ang=2*pi*(i+.5)/6
    p=group('Seat'+str(i),spin)
    p.rotation_euler.z=ang
    cyl('SeatPost',p,white,7,-11,12,147)
    cyl('Support',p,seal,6,-3,4,147)
    grip=group('Grip'+str(i),p)
    cyl('Pin',grip,white,3,-2,14,153)
    cyl('Pad',grip,dark,3.05,0,3,153)
    cyl('PinTop',grip,amber,2.7,5,1,153)
    cyl('Fastener',p,steel,4,-16,2,128,steps=6)
w=group('Wafer',spin)
cyl('Disk',w,wafer,150,0,2,b=.35,steps=192)
ring('Bevel',w,steel,148.6,150,1,.15)
box('Fiducial',w,white,(140,0,1.2),(12,2,.2),0)
# Pivot outside the collector. Positive local X/Y are Blender axes.
x,y=-222,186
cyl('Column',base,steel,19,-60,316,x,y)
for z in [-205,58,87]:cyl('Bearing',base,dark,23,z,14,x,y)
arm=group('Arm',None,(x,y,0))
dx,dy=-x,-y
length=math.hypot(dx,dy)
for z,thick,width,m in [(99,10,27,dark),(107,9,26,white)]:
    q=box('Beam',arm,m,(dx/2,dy/2,z),(length,width,thick),3)
    q.rotation_euler.z=math.atan2(dy,dx)
cyl('Pivot',arm,white,22,105,25)
cyl('PivotCap',arm,steel,16,119,4)
cyl('Head',arm,white,15,93,39,dx,dy,2)
cyl('Nut',arm,dark,13,70,10,dx,dy,steps=8)
cyl('Injector',arm,pale,7,64,6,dx,dy)
cyl('Outlet',arm,blue,5,60,4,dx,dy)
for i,m in enumerate([amber,blue,violet]):
    d=(i-1)*7
    pipe('Supply',arm,m,[(0,d,120),(dx*.89,dy*.89+d,120),(dx,dy+d,110)],2.4)
for o in bpy.context.screen.areas:
    if o.type=='VIEW_3D':
        o.spaces.active.clip_end=5000
        o.spaces.active.region_3d.view_distance=850
        o.spaces.active.region_3d.view_location=(0,0,-75)
        o.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'chamber.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out,'chamber.glb'),export_format='GLB',
                           export_apply=True,export_texcoords=False,export_yup=True,export_cameras=False,export_lights=False)
