import bpy, math
def _n(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items():
        if k in n.inputs if isinstance(k, str) else False: n.inputs[k].default_value = v
        elif hasattr(n, k): setattr(n, k, v)
    return n
def pbr(name, col, rough, metal=0, coat=0, wear=None, smudge=.0, scale=60, spec=.5, bump=0.0, flake=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; L = nt.links
    b = nt.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = (*col, 1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .06; I['Specular IOR Level'].default_value = spec
    m.diffuse_color = (*col, 1)
    geo = nt.nodes.new('ShaderNodeTexCoord')
    if smudge:
        n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = scale*2.6; n1.inputs['Detail'].default_value = 8; n1.inputs['Roughness'].default_value = .65
        L.new(geo.outputs['Object'], n1.inputs['Vector'])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .35; mr.inputs['From Max'].default_value = .7
        mr.inputs['To Min'].default_value = max(.03, rough-smudge*.35); mr.inputs['To Max'].default_value = min(1, rough+smudge*.6)
        L.new(n1.outputs['Fac'], mr.inputs['Value']); L.new(mr.outputs['Result'], I['Roughness'])
        if coat:
            mc = nt.nodes.new('ShaderNodeMapRange'); mc.inputs['From Min'].default_value = .45; mc.inputs['From Max'].default_value = .72; mc.inputs['To Min'].default_value = .04; mc.inputs['To Max'].default_value = .22
            L.new(n1.outputs['Fac'], mc.inputs['Value']); L.new(mc.outputs['Result'], I['Coat Roughness'])
    if wear:   # edge wear from bevel-normal difference, broken up by noise
        bv = nt.nodes.new('ShaderNodeBevel'); bv.inputs['Radius'].default_value = .0011; bv.samples = 4
        g = nt.nodes.new('ShaderNodeNewGeometry'); dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
        L.new(bv.outputs['Normal'], dot.inputs[0]); L.new(g.outputs['Normal'], dot.inputs[1])
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 140; n2.inputs['Detail'].default_value = 6; L.new(geo.outputs['Object'], n2.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .985; r.inputs['From Max'].default_value = .90
        L.new(dot.outputs['Value'], r.inputs['Value'])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
        r2 = nt.nodes.new('ShaderNodeMapRange'); r2.inputs['From Min'].default_value = .48; r2.inputs['From Max'].default_value = .60; L.new(n2.outputs['Fac'], r2.inputs['Value'])
        L.new(r.outputs['Result'], mu.inputs[0]); L.new(r2.outputs['Result'], mu.inputs[1])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*col, 1); mx.inputs[7].default_value = (*wear, 1)
        L.new(mu.outputs[0], mx.inputs[0]); L.new(mx.outputs[2], I['Base Color'])
    if bump:
        n3 = nt.nodes.new('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 1400; L.new(geo.outputs['Object'], n3.inputs['Vector'])
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .0003
        L.new(n3.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], I['Normal'])
    return m
def emit(name, col, strength, ctrl):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = (.02,.02,.02,1); b['Roughness'].default_value = .2
    b['Emission Color'].default_value = (*col, 1); b['Emission Strength'].default_value = strength; m.diffuse_color = (*col, 1)
    m['base'] = strength; m['ctrl'] = ctrl
    return m
def make():
    M = {}
    M['white'] = pbr('white', (.80,.785,.75), .30, 0, 1.0, wear=(.42,.40,.37), smudge=.12, scale=35)
    M['graph'] = pbr('graph', (.062,.065,.072), .36, .15, .25, wear=(.22,.22,.23), smudge=.18, scale=50, bump=.10)
    M['gun']   = pbr('gun', (.23,.235,.25), .32, 1, 0, wear=(.62,.61,.60), smudge=.22, scale=70)
    M['dark']  = pbr('dark', (.022,.022,.025), .45, .6, 0, smudge=.2, scale=80)
    M['shellin'] = pbr('shellin', (.05,.052,.058), .55, .1, 0, smudge=.15, scale=60)
    M['steel'] = pbr('steel', (.62,.62,.63), .18, 1, 0, smudge=.16, scale=90)
    M['copper']= pbr('copper', (.72,.36,.17), .24, 1, 0, wear=(.95,.66,.42), smudge=.2, scale=70)
    M['rubber']= pbr('rubber', (.018,.018,.019), .75, 0, 0, smudge=.12, scale=80, bump=.2)
    M['bristle']= pbr('bristle', (.10,.10,.11), .5)
    M['filter']= pbr('filter', (.55,.50,.40), .9)
    g = pbr('glass', (.05,.02,.02), .05, 0, 1); M['glass'] = g
    s = pbr('smoke', (.10,.085,.07), .10, 0, .5); s.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .85; M['smoke'] = s
    M['amber'] = emit('amber', (1,.27,.025), 4.2, 'core')
    M['eye']   = emit('eye', (1,.30,.03), 7, 'eye')
    M['led']   = emit('led', (1,.42,.12), 3.4, 'led')
    return M
