"""薄荷叶贴图（全程序生成）：叶脉、脉间鼓包、颜色、透光、法线"""
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
W,H=768,1152
rng=np.random.default_rng(3)
u,v=np.meshgrid(np.linspace(-1,1,W),np.linspace(1,0,H))          # v=0 叶柄, 1 叶尖；u 已按叶宽归一化
asp=.68                                                          # 半宽/长
def half(v): return np.clip(np.sin(np.pi*np.clip(v,0,1)**.78),0,1)**.72*.36
hw=half(v)+.012
x=u*hw; y=v
# 侧脉：从主脉斜向叶尖弯出
def seg(px,py,ax,ay,bx,by):
    dx,dy=bx-ax,by-ay; t=np.clip(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy+1e-9),0,1)
    return np.hypot(px-ax-t*dx,py-ay-t*dy),t
d2=np.full(u.shape,9.); w2=np.zeros(u.shape)
for s in (-1,1):
    for i in range(8):
        v0=.05+.105*i+(.02 if s>0 else 0); L=half(np.array(min(v0+.12,.97)))*1.02
        p=np.linspace(0,1,9); px=s*L*p; py=v0+(.55*L)*p+.30*L*p**2.4
        for k in range(8):
            d,t=seg(x,y,px[k],py[k],px[k+1],py[k+1]); wd=1-(k+t)/8*.75
            m=d<d2; d2[m]=d[m]; w2[m]=wd[m]
            if k in (4,6):                                       # 脉端分叉
                d,t=seg(x,y,px[k],py[k],px[k]+s*.035,py[k]-.004); m=d<d2; d2[m]=d[m]; w2[m]=.28
d1=np.abs(x)
def vein(d,w): return np.exp(-(d/w)**2)
mid=vein(d1,.0085*(1-.6*v)+.002); sec=vein(d2,.0042*(w2+.25))
# 细网脉：Voronoi 边
def voro(n):
    P=np.c_[rng.uniform(-.4,.4,n),rng.uniform(0,1,n)]; D,_=cKDTree(P).query(np.c_[x.ravel(),y.ravel()],k=2,workers=-1)
    return (D[:,1]-D[:,0]).reshape(x.shape)
t1=voro(420); t2=voro(2600)
ter=np.exp(-(t1/.0045)**2); qua=np.exp(-(t2/.0022)**2)
bul=np.clip(np.minimum(d1,d2)/.03,0,1)**.7                          # 脉间隆起
h=bul*.75+np.clip(t1/.02,0,1)*.28-mid*.5-sec*.35-qua*.03
h=gaussian_filter(h,1.6)
n=gaussian_filter(rng.standard_normal(u.shape),40); n/=n.std()
n2=gaussian_filter(rng.standard_normal(u.shape),5); n2/=n2.std()
lin=lambda *c:np.array(c)
deep=lin(.045,.150,.012); lite=lin(.130,.300,.022); ven=lin(.300,.430,.110)
k=np.clip(.42+.10*n+.05*n2+.30*(bul-.5),0,1)[...,None]
col=deep*(1-k)+lite*k
a=np.clip(mid*.9+sec*.62+ter*.22+qua*.07,0,1)[...,None]
col=col*(1-a)+ven*a
edge=np.clip((np.abs(u)-.9)/.1,0,1)[...,None]; col=col*(1-.25*edge)
tr=lin(.33,.62,.035)*(.80+.10*n+.05*n2)[...,None]                 # 透射色：逆光时那种亮黄绿
tr=tr*(1-.50*np.clip(sec*.9+ter*.35+qua*.12,0,1)[...,None])*(1-.25*mid[...,None])
srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.clip(c,1e-6,1)**(1/2.4)-.055)
sv=lambda a,f:Image.fromarray((np.clip(a,0,1)*255).astype('u1')).save(f)
sv(srgb(col),'tex/leaf_color.png'); sv(srgb(tr),'tex/leaf_trans.png'); h01=(h-h.min())/(h.max()-h.min()); sv(h01,'tex/leaf_height.png')
gy,gx=np.gradient(h01*14); N=np.dstack([-gx,gy,np.ones_like(gx)]); N/=np.linalg.norm(N,axis=2,keepdims=True); sv(N*.5+.5,'tex/leaf_normal.png')
