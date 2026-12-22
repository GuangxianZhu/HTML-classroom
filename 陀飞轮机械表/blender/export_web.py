"""建模 -> 按“转动组”合并网格 -> 烘焙环境遮蔽(顶点) -> out/watch.glb,坐标 Z 朝上,单位 mm"""
import os, sys, runpy
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
runpy.run_path(os.path.join(HERE,'build.py'))
import bpy, bmesh
S=bpy.context.scene; S.frame_set(170)
src=[o for o in S.objects if o.type in('MESH','FONT') and o.name not in('台面','游丝')]
dg=bpy.context.evaluated_depsgraph_get(); groups={}
hold=lambda o:o.parent if o.parent.name.startswith(('装配_','转轴_','机芯')) else hold(o.parent)
for o in src: groups.setdefault(hold(o).name,[]).append(o)
new=[]
for name,obs in groups.items():
    P=bpy.data.objects[name]; bm=bmesh.new(); mats=[]
    for o in obs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n0=len(bm.faces)
        me.transform(P.matrix_world.inverted()@o.matrix_world)
        idx=[]
        for m in me.materials:
            if m not in mats: mats.append(m)
            idx.append(mats.index(m))
        bm.from_mesh(me); bm.faces.ensure_lookup_table()
        for i in range(n0,len(bm.faces)):
            f=bm.faces[i]; f.material_index=idx[f.material_index] if idx else 0
        bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new('网格_'+name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    me.color_attributes.new('AO','FLOAT_COLOR','POINT'); me.color_attributes.active_color_index=0; me.color_attributes.render_color_index=0
    q=bpy.data.objects.new('网格_'+name,me); S.collection.objects.link(q); q.parent=P; new.append(q)
for o in src: bpy.data.objects.remove(o)
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for q in new: q.select_set(True)
bpy.context.view_layer.objects.active=new[0]
S.cycles.samples=96; S.cycles.device='CPU'; S.world.light_settings.distance=9
bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
tri=sum(len(p.vertices)-2 for q in new for p in q.data.polygons); print('合并后',len(new),'个网格',tri,'三角面')
keep=set(new)
for q in new:
    p=q.parent
    while p: keep.add(p); p=p.parent
for o in list(S.objects):
    if o not in keep: bpy.data.objects.remove(o)
    else: o.animation_data_clear(); o.select_set(True)
# 静止姿态:所有转角归零,装配位置
for o in keep:
    if o.name.startswith('转轴_'): o.rotation_euler=(0,0,0)
for m in bpy.data.materials: m.node_tree.nodes.clear() if m.node_tree else None
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE,'out','watch.glb'),export_format='GLB',export_yup=False,use_selection=True,export_animations=False,export_texcoords=False,export_normals=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_materials='EXPORT',export_morph=False,export_skins=False)
print('watch.glb',os.path.getsize(os.path.join(HERE,'out','watch.glb'))/1e6,'MB')
