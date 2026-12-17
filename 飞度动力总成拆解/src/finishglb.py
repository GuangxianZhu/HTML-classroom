"""Bake short-range vertex occlusion for the portable file. GLB geometry stays editable."""
import numpy as np,json,struct,os,sys,gzip
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
from scipy.spatial.transform import Rotation
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
os.chdir(Path(__file__).resolve().parent.parent)
f=open('work/master.glb','rb');f.seek(12);a,b=struct.unpack("II",f.read(8));j=json.loads(f.read(a));f.read(8);buf=bytearray(f.read());f.close()
def load(idx):
 acc=j['accessors'][idx];bv=j['bufferViews'][acc['bufferView']];dt={5123:'<u2',5125:'<u4',5126:'<f4',5121:'u1'}[acc['componentType']]
 return np.frombuffer(buf,dtype=dt,offset=bv.get('byteOffset',0)+acc.get('byteOffset',0),count=acc['count']*(3 if acc['type']=='VEC3' else 1)).reshape(-1,3).copy()
ps=[];ns=[];ix=[];todo=[];n=0
for node in j['nodes']:
 u=node['extras'];rot=Rotation.from_quat(node.get('rotation',[0,0,0,1]));tr=node.get('translation',[0,0,0]);sc=node.get('scale',[1,1,1])
 if u['cover']:continue
 for prim in j['meshes'][node['mesh']]['primitives']:
  att=prim['attributes'];p=load(att['POSITION']);nn=load(att['NORMAL'])
  ps.append(rot.apply(p*sc)+tr);ns.append(rot.apply(nn))
  ix.append(load(prim['indices']).astype(np.int32)+n)
  todo.append((att,n,len(p)));n+=len(p)
p=np.array(np.concatenate(ps),np.float32);norm=np.array(np.concatenate(ns),np.float32)
s=rtcore_scene.EmbreeScene();t=TriangleMesh(s,p,np.concatenate(ix))
vis=np.zeros(n,dtype=np.float32)
cnt=30
origin=p+norm*.0007
print('AO',n,'verts',flush=True)
for k in range(cnt):
 z=(k+.5)/cnt*2-1;r=(1-z*z)**.5;phi=k*2.399963
 d=norm+np.array([r*np.cos(phi),r*np.sin(phi),z],dtype=np.float32);d/=np.maximum(np.linalg.norm(d,axis=1)[:,None],1.e-5)
 dist=s.run(origin,d,query='DISTANCE')
 vis+=np.clip(dist/.043,0,1)**.55
ao=np.uint8(np.clip(.33+.68*vis/cnt,0.32,1)*255)
for att,i,k in todo:
 o=len(buf);c=np.zeros((k,4),np.uint8)+255;c[:,:3]=ao[i:i+k,None]
 buf.extend(c.tobytes())
 v=len(j['bufferViews']);j['bufferViews'].append(dict(buffer=0,byteOffset=o,byteLength=k*4,target=34962));att['COLOR_0']=len(j['accessors']);j['accessors'].append(dict(bufferView=v,componentType=5121,normalized=True,count=k,type='VEC4'))
j['buffers'][0]['byteLength']=len(buf)
def save():
 js=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
 return struct.pack('<4sIIII',b'glTF',2,len(js)+len(buf)+28,len(js),0x4e4f534a)+js+struct.pack('<II',len(buf),0x004e4942)+buf
Path('work/model.gz').write_bytes(gzip.compress(save(),compresslevel=6,mtime=0))
# Place the four transparent phase indications in the first static view
for node in j['nodes']:
 if node['extras']['cover']!=3:continue
 i=int(node['extras']['motion'][-1])
 rgb=[[.12,.56,1],[.52,.22,.81],[.42,.55,.72],[1,.22,.02]][i]
 for pr in j['meshes'][node['mesh']]['primitives']:
  pr['material']=len(j['materials'])
  j['materials'].append({'name':'Stroke '+str(i+1),'alphaMode':'BLEND','doubleSided':True,'pbrMetallicRoughness':dict(baseColorFactor=rgb+[.34],metallicFactor=0.,roughnessFactor=.78)})
# default cross section, second scene contains all exterior covers
j['scenes']=[{'name':'GR3 • Cutaway','nodes':[i for i,node in enumerate(j['nodes']) if node['extras']['cover']!=1]},{'name':'GR3 • Assembled','nodes':[i for i,node in enumerate(j['nodes']) if node['extras']['cover']!=3]}]
j['scene']=0
prims=[p for m in j['meshes'] for p in m['primitives']]
used=sorted({p['material'] for p in prims})
for p in prims:p['material']=used.index(p['material'])
j['materials']=[j['materials'][id] for id in used]
model = Path('out/FIT-eHEV.glb')
model.write_bytes(save())
with ZipFile(model.with_suffix('.glb.zip'), 'w') as archive:
 archive.writestr(ZipInfo(model.name), model.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
print('packed',os.stat('work/model.gz').st_size)
