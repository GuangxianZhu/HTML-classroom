# night living room, metres
import bpy, math, random
from mathutils import Vector, Matrix
R = random.Random(7)
C = None
def link(o): C.objects.link(o); return o
def mat(name, col=(.5,.5,.5), rough=.5, metal=0, sheen=0, emit=None, est=1, bump=None, trans=0, sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; I = nt.nodes['Principled BSDF'].inputs
    I['Base Color'].default_value = (*col,1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Sheen Weight'].default_value = sheen
    I['Transmission Weight'].default_value = trans; I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (.01,.006,.003)
    if emit: I['Emission Color'].default_value = (*emit,1); I['Emission Strength'].default_value = est
    if bump:
        sc, st, dist = bump; tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 6
        b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = st; b.inputs['Distance'].default_value = dist
        nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs['Normal'], I['Normal'])
    return m
def floor_mat():
    m = bpy.data.materials.new('oak'); m.use_nodes = True; nt = m.node_tree; L = nt.links; N = nt.nodes.new; I = nt.nodes['Principled BSDF'].inputs
    tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0,0,math.radians(78)); L.new(tc.outputs['Object'], mp.inputs[0])
    br = N('ShaderNodeTexBrick'); br.offset = .37; br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = 1.35; br.inputs['Row Height'].default_value = .125
    br.inputs['Mortar Size'].default_value = .0011; br.inputs['Mortar Smooth'].default_value = .3; br.inputs['Color1'].default_value = (0,0,0,1); br.inputs['Color2'].default_value = (1,1,1,1); br.inputs['Mortar'].default_value = (.5,.5,.5,1); br.inputs['Bias'].default_value = 0
    L.new(mp.outputs[0], br.inputs['Vector'])
    # grain: noise stretched along the plank, shifted per plank
    sp = N('ShaderNodeVectorMath'); sp.operation = 'MULTIPLY_ADD'; sp.inputs[1].default_value = (1.6,34,1); L.new(mp.outputs[0], sp.inputs[0])
    sh = N('ShaderNodeVectorMath'); sh.operation = 'SCALE'; sh.inputs['Scale'].default_value = 17; L.new(br.outputs['Color'], sh.inputs[0]); L.new(sh.outputs[0], sp.inputs[2])
    n1 = N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1.6; n1.inputs['Detail'].default_value = 10; n1.inputs['Roughness'].default_value = .62; n1.inputs['Distortion'].default_value = .9; L.new(sp.outputs[0], n1.inputs['Vector'])
    s2 = N('ShaderNodeVectorMath'); s2.operation = 'MULTIPLY'; s2.inputs[1].default_value = (4,9,1); L.new(sp.outputs[0], s2.inputs[0])
    n2 = N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 3.2; n2.inputs['Detail'].default_value = 4; L.new(s2.outputs[0], n2.inputs['Vector'])
    cr = N('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .30; e[0].color = (.085,.040,.018,1); e[1].position = .72; e[1].color = (.36,.20,.095,1); q = e.new(.5); q.color = (.215,.112,.050,1); L.new(n1.outputs['Fac'], cr.inputs['Fac'])
    hs = N('ShaderNodeHueSaturation'); L.new(cr.outputs[0], hs.inputs['Color']); mr = N('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .72; mr.inputs['To Max'].default_value = 1.18; L.new(br.outputs['Color'], mr.inputs['Value']); L.new(mr.outputs[0], hs.inputs['Value'])
    pore = N('ShaderNodeMapRange'); pore.inputs['From Min'].default_value = .30; pore.inputs['From Max'].default_value = .42; pore.inputs['To Min'].default_value = .55; L.new(n2.outputs['Fac'], pore.inputs['Value'])
    mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; L.new(hs.outputs[0], mu.inputs[6]); L.new(pore.outputs[0], mu.inputs[7])
    gap = N('ShaderNodeMix'); gap.data_type = 'RGBA'; gap.inputs[7].default_value = (.012,.007,.004,1); L.new(br.outputs['Fac'], gap.inputs[0]); L.new(mu.outputs[2], gap.inputs[6]); L.new(gap.outputs[2], I['Base Color'])
    n3 = N('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 9; n3.inputs['Detail'].default_value = 7; L.new(tc.outputs['Object'], n3.inputs['Vector'])
    rr = N('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = .3; rr.inputs['From Max'].default_value = .7; rr.inputs['To Min'].default_value = .20; rr.inputs['To Max'].default_value = .42; L.new(n3.outputs['Fac'], rr.inputs['Value']); L.new(rr.outputs[0], I['Roughness'])
    b1 = N('ShaderNodeBump'); b1.inputs['Strength'].default_value = .22; b1.inputs['Distance'].default_value = .0006; L.new(n1.outputs['Fac'], b1.inputs['Height'])
    b2 = N('ShaderNodeBump'); b2.invert = True; b2.inputs['Strength'].default_value = .8; b2.inputs['Distance'].default_value = .0012; L.new(br.outputs['Fac'], b2.inputs['Height']); L.new(b1.outputs[0], b2.inputs['Normal']); L.new(b2.outputs[0], I['Normal'])
    I['Coat Weight'].default_value = .25; I['Coat Roughness'].default_value = .18
    return m
def mesh(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(m)
    if smooth: me.shade_smooth()
    return link(bpy.data.objects.new(name, me))
def box(name, c, s, m, bev=.01, seg=3, rot=0, sub=0):
    x, y, z = (k/2 for k in s); v = [(a*x, b*y, c_*z) for a in (-1,1) for b in (-1,1) for c_ in (-1,1)]
    o = mesh(name, v, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)], m); o.location = c; o.rotation_euler[2] = rot
    if bev: b = o.modifiers.new('b','BEVEL'); b.width = bev; b.segments = seg; w = o.modifiers.new('w','WEIGHTED_NORMAL')
    if sub: u = o.modifiers.new('s','SUBSURF'); u.levels = u.render_levels = sub
    return o
def pillow(name, c, s, m, rot=(0,0,0), p=3.2, n=48):
    v = []; f = []
    for i in range(n+1):
        for j in range(n*2):
            a = math.pi*i/n-math.pi/2; b = math.pi*j/n
            sg = lambda q, e: math.copysign(abs(q)**e, q); e = 2/p
            x = sg(math.cos(a), e)*sg(math.cos(b), e); y = sg(math.cos(a), e)*sg(math.sin(b), e); z = sg(math.sin(a), .75)*(1-.25*(abs(x)**5+abs(y)**5))
            v.append((x*s[0]/2, y*s[1]/2, z*s[2]/2+.004*math.sin(x*9+y*7)))
    for i in range(n):
        for j in range(n*2): k = (j+1) % (n*2); f.append((i*n*2+j, i*n*2+k, (i+1)*n*2+k, (i+1)*n*2+j))
    o = mesh(name, v, f, m); o.location = c; o.rotation_euler = rot; return o
def lathe(name, prof, c, m, seg=64):
    v = [(r*math.cos(2*math.pi*i/seg), r*math.sin(2*math.pi*i/seg), z) for r, z in prof for i in range(seg)]
    f = [(k*seg+i, k*seg+(i+1)%seg, (k+1)*seg+(i+1)%seg, (k+1)*seg+i) for k in range(len(prof)-1) for i in range(seg)]
    o = mesh(name, v, f, m); o.location = c; o.data.set_sharp_from_angle(angle=.7); return o
def area(name, loc, tgt, e, sx, sy, col):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = e; l.color = col
    o = link(bpy.data.objects.new(name, l)); o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera = False; return o
def crisp():
    v = []; f = []; n = 28; k = 56
    H = lambda x, y: 7.5*x*x-5*y*y+.7*math.sin(5*x+3*y)+.5*math.sin(9*y-4*x)
    for side in (0, 1):
        for i in range(n+1):
            for j in range(k):
                a = 2*math.pi*j/k; r = i/n; ed = 1+.035*math.sin(3*a+1)+.02*math.sin(7*a); x = r*ed*math.cos(a); y = r*ed*math.sin(a)
                v.append((x*.025, y*.019, (H(x, y)+(1.1*(1-r**8) if side else 0))*.001))
    o_ = (n+1)*k
    for i in range(n):
        for j in range(k):
            q = (j+1) % k; a, b, c, d = i*k+j, i*k+q, (i+1)*k+q, (i+1)*k+j; f.append((a,b,c,d)); f.append((o_+d,o_+c,o_+b,o_+a))
    for j in range(k): q = (j+1) % k; f.append((n*k+j, n*k+q, o_+n*k+q, o_+n*k+j))
    m = mat('crisp', (.86,.52,.14), .42, sss=.35, bump=(900,.5,.0006)); nt = m.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord'); nn = nt.nodes.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 170; nn.inputs['Detail'].default_value = 5; r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    e[0].position = .32; e[0].color = (.40,.15,.025,1); e[1].position = .52; e[1].color = (.90,.58,.17,1); nt.links.new(tc.outputs['Object'], nn.inputs['Vector']); nt.links.new(nn.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return mesh('CRISP', v, f, m)
def build(coll):
    global C; C = coll
    fl = floor_mat(); mesh('floor', [(-4,-3,0),(4,-3,0),(4,3.9,0),(-4,3.9,0)], [(0,1,2,3)], fl, False)
    wall = mat('wall', (.30,.29,.28), .9, bump=(260,.25,.001)); white = mat('trim', (.62,.60,.57), .45)
    WX0, WX1, WZ0, WZ1 = -1.75, .85, .62, 2.35        # window opening
    for n_, c, s in (('wa',(-2.875,3.95,1.35),(2.25,.1,2.7)),('wb',(2.425,3.95,1.35),(3.15,.1,2.7)),('wc',(-.45,3.95,.31),(2.6,.1,.62)),('wd',(-.45,3.95,2.525),(2.6,.1,.35))): box(n_, c, s, wall, 0)
    box('wl', (-4.05,.45,1.35), (.1,7,2.7), wall, 0); box('wr', (4.05,.45,1.35), (.1,7,2.7), wall, 0); box('ceil', (0,.45,2.75), (8,7,.1), wall, 0); box('wback', (0,-3.05,1.35), (8,.1,2.7), wall, 0)
    box('skirtb', (0,3.89,.05), (8,.02,.10), white, .004)
    for x in (WX0, -.45, WX1): box('fr', (x,3.9,1.485), (.05,.07,1.73), white, .006)
    for z in (WZ0, WZ1): box('fr', (-.45,3.9,z), (2.65,.08,.05), white, .006)
    # night city outside
    sky = mat('sky', (0,0,0), 1, emit=(.018,.032,.085), est=.42); mesh('sky', [(-9,11,-3),(8,11,-3),(8,11,7),(-9,11,7)], [(0,1,2,3)], sky, False)
    pal = [((1,.55,.2),9),((1,.75,.45),7),((.5,.7,1),6),((1,.25,.12),6),((.35,.9,.8),5)]; ms = [mat(f'bk{i}', (0,0,0), 1, emit=c, est=e*2.2) for i, (c, e) in enumerate(pal)]
    for i in range(150):
        x = R.uniform(-7,6); z = R.uniform(-1,1.4)+abs(R.gauss(0,1.7)); r = R.uniform(.014,.034); q = 8
        v = [(x+r*math.cos(2*math.pi*k/q), 10.5+R.uniform(-1,0)*0, z+r*math.sin(2*math.pi*k/q)) for k in range(q)]; mesh('bk', v, [tuple(range(q))], R.choices(ms, (5,5,3,1.4,1))[0], False)
    bld = mat('bld', (.008,.010,.016), .9)
    for i in range(16): w = R.uniform(.5,1.2); h = R.uniform(4.2,8.2); box('bld', (-7+i*.9,10.8,-3+h/2), (w,.1,h), bld, 0)
    # curtains
    cm = mat('curtain', (.20,.19,.20), .85, sheen=.5, bump=(500,.3,.0008))
    for x0, x1 in ((-2.35,-1.55),(.65,1.5)):
        n = 160; v = []
        for i in range(n+1):
            u = i/n; x = x0+(x1-x0)*u
            for z, a in ((.03,1.15),(1.3,.95),(2.6,.7)): v.append((x, 3.72+a*.045*math.sin(u*46+.6*math.sin(u*9)), z))
        mesh('curt', v, [(i*3+k, i*3+3+k, i*3+4+k, i*3+1+k) for i in range(n) for k in range(2)], cm)
    # rug, sofa
    rug = mat('rug', (.22,.19,.165), .95, sheen=.6, bump=(420,1,.006)); o = box('rug', (-.55,2.05,.008), (2.7,1.5,.016), rug, .007)
    sf = mat('sofa', (.075,.092,.115), .88, sheen=.55, bump=(650,.45,.0012)); cu = mat('cush', (.42,.18,.07), .85, sheen=.5, bump=(600,.45,.0012)); cu2 = mat('cush2', (.36,.34,.31), .9, sheen=.5, bump=(600,.5,.0012))
    leg = mat('leg', (.10,.05,.025), .4); X = -.75
    box('sbase', (X,2.98,.225), (2.3,.92,.17), sf, .035, 5); box('sback', (X,3.38,.52), (2.3,.22,.62), sf, .07, 6)
    for s in (-1,1): box('sarm', (X+s*1.12,2.98,.36), (.2,.96,.46), sf, .06, 6)
    for s in (-1,1):
        pillow('seat', (X+s*.51,2.9,.385), (1.0,.80,.19), sf, p=7); pillow('bk_', (X+s*.51,3.2,.66), (.98,.50,.22), sf, (math.radians(76),0,0), p=6)
        for t in (-1,1): lathe('sleg', [(.0,0),(.014,0),(.021,.14),(0,.14)], (X+s*1.0,2.98+t*.38,0), leg, 24)
    pillow('c1', (X-.72,2.98,.62), (.44,.44,.17), cu, (math.radians(68),.12,.3)); pillow('c2', (X+.74,2.98,.62), (.44,.44,.16), cu2, (math.radians(66),-.1,-.25))
    # coffee table
    tw = mat('table', (.13,.065,.032), .32, bump=(40,.1,.001)); blk = mat('blk', (.015,.015,.017), .4, .8)
    box('ttop', (-1.05,1.55,.385), (1.05,.55,.035), tw, .008)
    for sx in (-1,1):
        for sy in (-1,1): box('tleg', (-1.05+sx*.47,1.55+sy*.22,.185), (.022,.022,.37), blk, .003)
    mg = mat('mug', (.55,.20,.10), .25); lathe('mug', [(0,0),(.036,0),(.040,.006),(.040,.09),(.037,.09),(.036,.01),(0,.008)], (-.80,1.47,.403), mg)
    for i, (w, h, col) in enumerate(((.24,.026,(.05,.12,.17)),(.21,.02,(.45,.40,.33)),(.19,.03,(.30,.07,.05)))): box('bk', (-1.2,1.55,.403+[.013,.036,.061][i]), (w,w*.72,h), mat(f'cb{i}', col, .6), .002, rot=[.1,-.15,.3][i])
    # shelf with books
    sh = mat('shelf', (.055,.032,.02), .45); sx = 2.55
    for z in (.08,.50,.92,1.34,1.76): box('sh', (sx,3.70,z), (1.5,.32,.025), sh, .003)
    for x in (-.75,0,.75): box('sh', (sx+x,3.70,.92), (.025,.32,1.72), sh, .003)
    bm = [mat(f'b{i}', c, .65) for i, c in enumerate(((.30,.06,.04),(.04,.10,.16),(.42,.36,.26),(.05,.13,.09),(.35,.20,.05),(.10,.10,.11),(.5,.48,.44)))]
    for z in (.093,.513,.933,1.353):
        x = sx-.72
        while x < sx+.70:
            w = R.uniform(.018,.045); h = R.uniform(.20,.31)
            if R.random() < .1: x += R.uniform(.05,.16); continue
            if abs(x+w/2-sx) > .03: box('book', (x+w/2,3.68,z+h/2), (w*.95,.2,h), R.choice(bm), .002, 1)
            x += w
    # floor lamp (right)
    lx, ly = 2.0, 2.25; lathe('lbase', [(0,0),(.14,0),(.14,.012),(.13,.02),(.012,.026),(.010,1.42),(0,1.42)], (lx,ly,0), blk)
    shd = mat('shade', (.8,.62,.42), .8, emit=(1,.56,.24), est=3.6); lathe('shade', [(.21,1.18),(.155,1.52),(.153,1.52),(.208,1.18)], (lx,ly,0), shd)
    p = bpy.data.lights.new('lamp', 'POINT'); p.energy = 34; p.color = (1,.60,.30); p.shadow_soft_size = .07; o = link(bpy.data.objects.new('lamp', p)); o.location = (lx,ly,1.24); o.visible_camera = False
    # right wall: sideboard and original colour-block prints
    box('sb', (3.74,2.0,.36), (.46,2.0,.46), tw, .006)
    for y in (1.34,2.0,2.66): box('door', (3.505,y,.36), (.02,.63,.42), sh, .004); box('hd', (3.488,y+.24,.36), (.012,.012,.16), blk, .003)
    for y in (1.1,2.9):
        for x in (3.56,3.92): box('sbl', (x,y,.065), (.03,.03,.13), blk, .003)
    lathe('vase', [(0,0),(.05,0),(.085,.09),(.075,.17),(.030,.23),(.034,.27),(.028,.27),(.02,.22),(0,.2)], (3.72,1.35,.59), mat('vase', (.10,.20,.22), .22))
    for k, (y, w, h, cs) in enumerate(((1.25,.55,.75,((.42,.16,.06),(.07,.11,.15),(.55,.48,.36))),(2.05,.70,.50,((.08,.14,.13),(.50,.28,.08),(.40,.37,.33))),(2.85,.50,.70,((.12,.10,.18),(.52,.44,.34),(.40,.12,.08))))):
        box('frame', (3.985,y,1.42), (.03,w,h), blk, .004); box('mat_', (3.968,y,1.42), (.004,w*.92,h*.94), mat(f'pm{k}', cs[2], .8), 0)
        box('pa', (3.964,y-w*.12,1.42-h*.10), (.003,w*.46,h*.50), mat(f'pa{k}', cs[0], .8), 0); box('pb', (3.961,y+w*.14,1.42+h*.14), (.003,w*.34,h*.38), mat(f'pb{k}', cs[1], .8), 0)
    # snake plant
    pot = mat('pot', (.36,.33,.30), .55); lathe('pot', [(0,0),(.10,0),(.13,.24),(.12,.24),(.11,.20),(0,.20)], (-2.45,2.9,0), pot); lf = mat('leaf', (.035,.095,.035), .42)
    for i in range(15):
        a = R.uniform(0,6.28); r0 = R.uniform(0,.07); h = R.uniform(.45,.85); w = R.uniform(.022,.036); ln = R.uniform(.03,.2); tw_ = R.uniform(-1,1); v = []; n = 18
        for k in range(n+1):
            u = k/n; cx = -2.45+math.cos(a)*(r0+ln*u*u); cy = 2.9+math.sin(a)*(r0+ln*u*u); ww = w*(1-u**3)*(.7+.6*math.sin(math.pi*min(1,u*1.2))); b = a+1.57+tw_*u
            for q, d in ((-1,0),(0,-.008),(1,0)): v.append((cx+q*ww*math.cos(b)+d*math.cos(a), cy+q*ww*math.sin(b)+d*math.sin(a), .18+h*u))
        mesh('leaf', v, [(k*3+q, k*3+q+1, k*3+q+4, k*3+q+3) for k in range(n) for q in range(2)], lf)
    # slippers, for scale
    sm = mat('slip', (.30,.30,.32), .95, sheen=.7, bump=(700,.8,.002)); so = mat('sole', (.05,.05,.05), .8)
    for dx, dy, rr in ((.92,1.02,.35),(1.06,.93,.62)):
        n = 36; outl = [(.045*(1+.12*math.sin(t))*math.cos(t), .128*math.sin(t)) for t in (2*math.pi*k/n for k in range(n))]
        M = Matrix.Translation((dx,dy,0)) @ Matrix.Rotation(rr,4,'Z')
        v = [M @ Vector((x,y,z)) for z in (.0,.022) for x, y in outl]; mesh('sole', v, [tuple(range(n)), tuple(range(2*n-1,n-1,-1))]+[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)], so).modifiers.new('b','BEVEL').width = .004
        v = []; m_, q_ = 14, 22
        for i in range(m_+1):
            y = -.128+i/m_*.145; ww = .045*math.sqrt(max(.02,1-(y/.13)**2))*1.06; hh = .062*(i/m_)**.42*(1-.12*(i/m_))
            for k in range(q_+1): t = math.pi*k/q_; v.append(M @ Vector((ww*math.cos(t), y, .02+hh*math.sin(t))))
        so_ = mesh('upper', v, [(i*(q_+1)+k, i*(q_+1)+k+1, (i+1)*(q_+1)+k+1, (i+1)*(q_+1)+k) for i in range(m_) for k in range(q_)], sm).modifiers.new('t','SOLIDIFY'); so_.thickness = .007
    # lights: moon through the window (cool rim), soft ambient, warm kicker, front low fill
    area('moon', (-.9,3.6,2.0), (0,0,.2), 90, 1.7, 1.3, (.46,.64,1)); area('moonside', (-2.6,.6,1.9), (0,0,.25), 48, .9, .9, (.42,.60,1))
    area('warm', (1.7,-.35,1.15), (0,0,.25), 58, .5, .5, (1,.62,.34)); area('fill', (.7,-2.4,1.5), (0,0,.2), 8, 1.8, 1.0, (.80,.86,1))
    return crisp()
