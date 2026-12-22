import bpy, numpy as np
from math import *
def nt(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree
    return m,t,t.nodes['Principled BSDF']
def base(p,col,rough,metal=1,**k):
    p.inputs['Base Color'].default_value=(*col,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    for a,b in k.items(): p.inputs[a.replace('_',' ')].default_value=b
def N(t,typ,**k):
    n=t.nodes.new(typ)
    for a,b in k.items(): setattr(n,a,b)
    return n
def rough_noise(t,p,r,amp=.35,scale=2.5):
    tc=N(t,'ShaderNodeTexCoord'); no=N(t,'ShaderNodeTexNoise'); no.inputs['Scale'].default_value=scale; no.inputs['Detail'].default_value=6
    mr=N(t,'ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.3; mr.inputs['From Max'].default_value=.7
    mr.inputs['To Min'].default_value=r*(1-amp); mr.inputs['To Max'].default_value=r*(1+amp)
    t.links.new(tc.outputs['Object'],no.inputs['Vector']); t.links.new(no.outputs[0],mr.inputs[0]); t.links.new(mr.outputs[0],p.inputs['Roughness'])
def simple(name,col,rough,metal=1,noise=True,**k):
    m,t,p=nt(name); base(p,col,rough,metal,**k)
    if noise: rough_noise(t,p,rough)
    return m
def set_tangent(t,p,out):
    vt=N(t,'ShaderNodeVectorTransform',vector_type='VECTOR',convert_from='OBJECT',convert_to='WORLD')
    t.links.new(out,vt.inputs[0]); nz=N(t,'ShaderNodeVectorMath',operation='NORMALIZE')
    t.links.new(vt.outputs[0],nz.inputs[0]); t.links.new(nz.outputs[0],p.inputs['Tangent'])
def fine_lines(t,p,coord,freq,dist=.0012,stretch=(1,1,1)):
    """拉丝的细微明暗"""
    no=N(t,'ShaderNodeTexNoise'); no.inputs['Scale'].default_value=freq; no.inputs['Detail'].default_value=3
    t.links.new(coord,no.inputs['Vector'])
    b=N(t,'ShaderNodeBump'); b.inputs['Distance'].default_value=dist; b.inputs['Strength'].default_value=.6
    t.links.new(no.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],p.inputs['Normal'])
def grain(name,col,rough,mode,aniso=.75,lines=True):
    """mode: circ=圆周拉丝  sun=放射太阳纹"""
    m,t,p=nt(name); base(p,col,rough); p.inputs['Anisotropic'].default_value=aniso
    tc=N(t,'ShaderNodeTexCoord'); s=N(t,'ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Object'],s.inputs[0])
    c=N(t,'ShaderNodeCombineXYZ')
    if mode=='circ':
        t.links.new(s.outputs[0],c.inputs[0]); t.links.new(s.outputs[1],c.inputs[1])
    else:
        ng=N(t,'ShaderNodeMath',operation='MULTIPLY'); ng.inputs[1].default_value=-1
        t.links.new(s.outputs[1],ng.inputs[0]); t.links.new(ng.outputs[0],c.inputs[0]); t.links.new(s.outputs[0],c.inputs[1])
    set_tangent(t,p,c.outputs[0])
    if lines:
        ln=N(t,'ShaderNodeVectorMath',operation='LENGTH'); fl=N(t,'ShaderNodeCombineXYZ')
        t.links.new(s.outputs[0],fl.inputs[0]); t.links.new(s.outputs[1],fl.inputs[1]); t.links.new(fl.outputs[0],ln.inputs[0])
        at=N(t,'ShaderNodeMath',operation='ARCTAN2'); t.links.new(s.outputs[1],at.inputs[0]); t.links.new(s.outputs[0],at.inputs[1])
        cc=N(t,'ShaderNodeCombineXYZ')
        a=N(t,'ShaderNodeMath',operation='MULTIPLY'); b=N(t,'ShaderNodeMath',operation='MULTIPLY')
        t.links.new(ln.outputs['Value'],a.inputs[0]); t.links.new(at.outputs[0],b.inputs[0])
        a.inputs[1].default_value=1 if mode=='circ' else .02; b.inputs[1].default_value=.05 if mode=='circ' else 3
        t.links.new(a.outputs[0],cc.inputs[0]); t.links.new(b.outputs[0],cc.inputs[1])
        fine_lines(t,p,cc.outputs[0],28,.0015)
    return m
def geneva(name,col,rough,w=1.05,ang=.6,k=2.2,aniso=.85):
    """日内瓦波纹:每条纹内磨痕是弧线,切线方向随横向位置变化,条纹交界处突变"""
    m,t,p=nt(name); base(p,col,rough); p.inputs['Anisotropic'].default_value=aniso
    tc=N(t,'ShaderNodeTexCoord'); mp=N(t,'ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,-ang)
    t.links.new(tc.outputs['Object'],mp.inputs[0]); s=N(t,'ShaderNodeSeparateXYZ'); t.links.new(mp.outputs[0],s.inputs[0])
    d=N(t,'ShaderNodeMath',operation='DIVIDE'); d.inputs[1].default_value=w; t.links.new(s.outputs[0],d.inputs[0])
    f=N(t,'ShaderNodeMath',operation='FRACT'); t.links.new(d.outputs[0],f.inputs[0])
    u=N(t,'ShaderNodeMath',operation='MULTIPLY_ADD'); u.inputs[1].default_value=-k; u.inputs[2].default_value=k*.18; t.links.new(f.outputs[0],u.inputs[0])
    c=N(t,'ShaderNodeCombineXYZ'); c.inputs[1].default_value=1; t.links.new(u.outputs[0],c.inputs[0])
    r=N(t,'ShaderNodeVectorRotate',rotation_type='Z_AXIS'); r.inputs['Angle'].default_value=ang; t.links.new(c.outputs[0],r.inputs[0])
    set_tangent(t,p,r.outputs[0])
    # 弧形细磨痕 + 每条纹轻微的斜面
    sq=N(t,'ShaderNodeMath',operation='POWER'); sq.inputs[1].default_value=2; t.links.new(f.outputs[0],sq.inputs[0])
    y=N(t,'ShaderNodeMath',operation='ADD'); t.links.new(s.outputs[1],y.inputs[0]); t.links.new(sq.outputs[0],y.inputs[1])
    cc=N(t,'ShaderNodeCombineXYZ'); t.links.new(y.outputs[0],cc.inputs[0])
    no=N(t,'ShaderNodeTexNoise'); no.inputs['Scale'].default_value=26; no.inputs['Detail'].default_value=3; t.links.new(cc.outputs[0],no.inputs['Vector'])
    h=N(t,'ShaderNodeMath',operation='MULTIPLY_ADD'); h.inputs[1].default_value=.03; t.links.new(no.outputs[0],h.inputs[0]); t.links.new(f.outputs[0],h.inputs[2])
    b=N(t,'ShaderNodeBump'); b.inputs['Distance'].default_value=.055; b.inputs['Strength'].default_value=1
    t.links.new(h.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],p.inputs['Normal'])
    return m
def perlage(name,col,rough,pitch=1.05,aniso=.85):
    """鱼鳞纹:一排排互相压边的小圆磨斑,切线贴图由 numpy 生成"""
    n=512; g=(np.arange(n)+.5)/n; X,Y=np.meshgrid(g,g)
    tx=np.zeros((n,n));ty=np.zeros((n,n));rr=np.zeros((n,n));R=.74
    for cy in (-1,0,1,2):
        for cx in (-1,0,1,2):
            dx=X-cx;dy=Y-cy;r=np.hypot(dx,dy);k=r<R
            tx[k]=(dx/(r+1e-6))[k];ty[k]=(dy/(r+1e-6))[k];rr[k]=r[k]/R
    im=bpy.data.images.new(name+'_T',n,n,float_buffer=True,is_data=True)
    A=np.ones((n,n,4),np.float32);A[...,0]=tx*.5+.5;A[...,1]=ty*.5+.5;A[...,2]=rr
    im.pixels.foreach_set(A.ravel()); im.pack()
    m,t,p=nt(name); base(p,col,rough); p.inputs['Anisotropic'].default_value=aniso
    tc=N(t,'ShaderNodeTexCoord'); mp=N(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/pitch,)*3
    t.links.new(tc.outputs['Object'],mp.inputs[0]); it=N(t,'ShaderNodeTexImage',interpolation='Closest'); it.image=im
    t.links.new(mp.outputs[0],it.inputs[0]); s=N(t,'ShaderNodeSeparateColor'); t.links.new(it.outputs[0],s.inputs[0])
    c=N(t,'ShaderNodeCombineXYZ')
    for i in (0,1):
        q=N(t,'ShaderNodeMath',operation='MULTIPLY_ADD'); q.inputs[1].default_value=2; q.inputs[2].default_value=-1
        t.links.new(s.outputs[i],q.inputs[0]); t.links.new(q.outputs[0],c.inputs[i])
    set_tangent(t,p,c.outputs[0])
    no=N(t,'ShaderNodeTexNoise',noise_dimensions='1D'); no.inputs['Scale'].default_value=16; no.inputs['Detail'].default_value=2
    t.links.new(s.outputs[2],no.inputs['W'])
    h=N(t,'ShaderNodeMath',operation='MULTIPLY_ADD'); h.inputs[1].default_value=.12; t.links.new(no.outputs[0],h.inputs[0]); t.links.new(s.outputs[2],h.inputs[2])
    b=N(t,'ShaderNodeBump'); b.inputs['Distance'].default_value=-.03; b.inputs['Strength'].default_value=.8
    t.links.new(h.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],p.inputs['Normal'])
    return m
def build():
    M={}
    M['plate']=perlage('Perlage',(.17,.175,.20),.30)
    M['floor']=perlage('PerlageFloor',(.13,.13,.15),.30,.8)
    M['bridge']=geneva('Geneva',(.70,.70,.73),.26)
    M['bevel']=simple('PolishedBevel',(.86,.86,.88),.05)
    M['steel']=simple('PolishedSteel',(.74,.75,.78),.07)
    M['steelb']=grain('BrushedSteel',(.68,.69,.72),.24,'circ')
    M['ruth']=grain('Ruthenium',(.20,.205,.23),.26,'circ')
    M['brass']=grain('GiltWheel',(.95,.66,.30),.24,'circ')
    M['brassp']=simple('GiltPolish',(.98,.70,.34),.09)
    M['rose']=simple('RoseGold',(.95,.56,.38),.09)
    M['roseb']=grain('RoseGoldGrain',(.93,.55,.37),.22,'circ')
    M['sun']=grain('Sunray',(.78,.79,.82),.24,'sun',.8)
    M['blue']=simple('BluedSteel',(.022,.085,.52),.13)
    M['bluesp']=simple('BluedSpring',(.03,.13,.72),.16)
    M['dark']=simple('DarkSteel',(.10,.10,.115),.28)
    m,t,p=nt('Ruby'); base(p,(.90,.012,.075),.03,0,Transmission_Weight=.75,IOR=1.76)
    p.inputs['Emission Color'].default_value=(.8,.0,.05,1); p.inputs['Emission Strength'].default_value=.05; M['ruby']=m
    m,t,p=nt('Bench'); base(p,(.010,.011,.014),.42,0); M['bench']=m
    return M
