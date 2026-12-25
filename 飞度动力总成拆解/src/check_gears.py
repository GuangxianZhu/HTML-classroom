"""Validate exported gear faces across one mesh cycle rather than checking just centre distances."""
from pathlib import Path
import numpy as np,struct,json,math,os
from shapely.geometry import Polygon
from shapely.affinity import rotate,translate
os.chdir(Path(__file__).resolve().parent.parent)
raw=Path('out/FIT-eHEV.glb').read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
j=json.loads(raw[20:20+n]);data=memoryview(raw)[28+n:]
def pos(id):
 a=j['accessors'][id];o=j['bufferViews'][a['bufferView']].get('byteOffset',0)+a.get('byteOffset',0)
 return np.frombuffer(data,np.float32,count=3*a['count'],offset=o).reshape(-1,3).astype('d')*1000
def face(node,z,r,w,sgn):
 pts=np.vstack([pos(p['attributes']['POSITION']) for p in j['meshes'][node['mesh']]['primitives']])
 mask=(abs(pts[:,0]-w/2*sgn)<.01)&(np.hypot(pts[:,1],pts[:,2])>r-1.24*2*r/z)
 q=pts[mask];a=np.unique(np.column_stack([-q[:,2],q[:,1]]).round(4),axis=0)
 assert len(a)==z*11,(node['name'],len(a),z*11,r)
 a=a[np.argsort(np.arctan2(a[:,1],a[:,0]))]
 g=Polygon(a);assert g.is_valid
 rot=node['rotation'];return rotate(g,math.degrees(2*math.atan2(rot[0],rot[3])),origin=(0,0))
def center(node):
 _,y,z=node['translation'];return np.array([-z,y])*1000
for A,B,n1,n2,w in [('发电主动轮','发电机增速轮',60,30,18),('直驱主动齿轮','直驱从动齿轮',41,33,22),('牵引小齿轮','电机减速大齿轮',22,54,25),('主减速小齿轮','差速器齿圈',26,89,23)]:
 a,b=[next(n for n in j['nodes'] if n['extras']['label']==name) for name in [A,B]]
 d=np.linalg.norm(center(a)-center(b));m=d*2/(n1+n2)
 areas=[];gaps=[]
 for side in [-1,1]:
  x=face(a,n1,n1*m/2,w,side);y=face(b,n2,n2*m/2,w,side)
  for deg in np.arange(0.,360.,3.75):
   ga=translate(rotate(x,deg/n1,origin=(0,0)),*center(a));gb=translate(rotate(y,-deg/n2,origin=(0,0)),*center(b))
   areas.append(ga.intersection(gb).area);gaps.append(ga.distance(gb))
 print(A,B,n1,n2,'mm',round(d,3),'area mm²',max(areas),'clearance mm',round(min(gaps),3),round(max(gaps),3))
 assert max(areas)<.0001
