"""三维蒸汽求解器：不可压缩流 + 浮力 + 涡量增强，输出 steam.npy / steam.vdb
依赖：numpy scipy numba（写 VDB 用 Blender 自带的 openvdb）"""
import numpy as np, sys, time
from numba import njit, prange
from scipy.ndimage import gaussian_filter
from scipy.fft import dctn, idctn, dst, idst
DX=0.10                                   # cm
LO=np.array([-7.5,-4.6,7.3]); N=(146,92,122)
STEPS=int(sys.argv[1]) if len(sys.argv)>1 else 170
DT=0.02                                   # s
rng=np.random.default_rng(7)

@njit(inline='always')
def samp(f,x,y,z):
    nx,ny,nz=f.shape
    x=min(max(x,0.),nx-1.001); y=min(max(y,0.),ny-1.001); z=min(max(z,0.),nz-1.001)
    i=int(x);j=int(y);k=int(z);a=x-i;b=y-j;c=z-k
    return ((f[i,j,k]*(1-c)+f[i,j,k+1]*c)*(1-b)+(f[i,j+1,k]*(1-c)+f[i,j+1,k+1]*c)*b)*(1-a)+\
           ((f[i+1,j,k]*(1-c)+f[i+1,j,k+1]*c)*(1-b)+(f[i+1,j+1,k]*(1-c)+f[i+1,j+1,k+1]*c)*b)*a

@njit(parallel=True)
def advect(f,u,v,w,s):                     # RK2 + MacCormack，细节不糊
    nx,ny,nz=f.shape; g=np.empty_like(f); h=np.empty_like(f); o=np.empty_like(f)
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                mx=i-.5*s*u[i,j,k];my=j-.5*s*v[i,j,k];mz=k-.5*s*w[i,j,k]
                g[i,j,k]=samp(f,i-s*samp(u,mx,my,mz),j-s*samp(v,mx,my,mz),k-s*samp(w,mx,my,mz))
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                mx=i+.5*s*u[i,j,k];my=j+.5*s*v[i,j,k];mz=k+.5*s*w[i,j,k]
                h[i,j,k]=samp(g,i+s*samp(u,mx,my,mz),j+s*samp(v,mx,my,mz),k+s*samp(w,mx,my,mz))
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                mx=i-.5*s*u[i,j,k];my=j-.5*s*v[i,j,k];mz=k-.5*s*w[i,j,k]
                x=min(max(i-s*samp(u,mx,my,mz),0.),nx-1.001);y=min(max(j-s*samp(v,mx,my,mz),0.),ny-1.001);z=min(max(k-s*samp(w,mx,my,mz),0.),nz-1.001)
                a=int(x);b=int(y);c=int(z);lo=1e9;hi=-1e9
                for p in range(2):
                    for q in range(2):
                        for r in range(2):
                            t=f[a+p,b+q,c+r];lo=min(lo,t);hi=max(hi,t)
                o[i,j,k]=min(max(g[i,j,k]+.5*(f[i,j,k]-h[i,j,k]),lo),hi)
    return o

nx,ny,nz=N
# 四周和顶部敞开 (p=0)，底部是杯口平面：x,y 用 DST-II，z 用 DCT-IV，一次变换直接解出压力
ex=2*np.cos(np.pi*(np.arange(nx)+1)/nx)-2; ey=2*np.cos(np.pi*(np.arange(ny)+1)/ny)-2; ez=2*np.cos(np.pi*(np.arange(nz)+.5)/nz)-2
den=(ex[:,None,None]+ey[None,:,None]+ez[None,None,:]).astype('f4')
def project(u,v,w,win):
    U=np.pad(u,((1,1),(0,0),(0,0)),mode='edge');V=np.pad(v,((0,0),(1,1),(0,0)),mode='edge');W=np.pad(w,((0,0),(0,0),(1,1)),mode='edge')
    W[:,:,0]=2*win-W[:,:,1]
    d=.5*(U[2:]-U[:-2]+V[:,2:]-V[:,:-2]+W[:,:,2:]-W[:,:,:-2])
    P=dctn(dst(dst(d,axis=0),axis=1),type=4,axes=[2])/den
    p=idst(idst(idctn(P,type=4,axes=[2]),axis=1),axis=0)
    q=np.pad(p,1,mode='edge'); q[0]*=-1;q[-1]*=-1;q[:,0]*=-1;q[:,-1]*=-1;q[:,:,-1]*=-1
    c=slice(1,-1)
    u-=.5*(q[2:,c,c]-q[:-2,c,c]);v-=.5*(q[c,2:,c]-q[c,:-2,c]);w-=.5*(q[c,c,2:]-q[c,c,:-2])
X,Y,Z=np.meshgrid(*[LO[a]+DX*(np.arange(N[a])+.5) for a in range(3)],indexing='ij')
R=np.hypot(X,Y)
u=np.zeros(N,'f4');v=np.zeros(N,'f4');w=np.zeros(N,'f4');T=np.zeros(N,'f4');S=np.zeros(N,'f4')
blobs=[(rng.uniform(0,3.4),rng.uniform(0,6.28),rng.uniform(.7,1.3),rng.uniform(.6,1.9),rng.uniform(0,6.28),rng.uniform(-.8,.8)) for _ in range(11)]
edge=np.clip(np.minimum.reduce([X-LO[0],-(X+LO[0]),Y-LO[1],-(Y+LO[1])])/.8,0,1).astype('f4')**.15
def emit(t):
    e=np.zeros((nx,ny),'f4')
    for r,a,s,f,ph,sp in blobs:
        a2=a+sp*t; g=max(0,np.sin(f*t*6.28*.55+ph))**.7
        e+=g*np.exp(-(((X[:,:,0]-r*np.cos(a2)+.4)**2+(Y[:,:,0]-.8*r*np.sin(a2))**2)/s**2)**1.6)
    return np.clip(e*1.3-.12,0,1.0)
t0=time.time()
for n in range(STEPS):
    t=n*DT; e=emit(t)*(R[:,:,0]<4.1)
    k=6
    pz=np.exp(-(np.arange(k)/2.5)**2)[None,None,:]*DT*22
    S[:,:,:k]+=(e[:,:,None]-S[:,:,:k])*pz*(e[:,:,None]>S[:,:,:k]); T[:,:,:k]+=(e[:,:,None]-T[:,:,:k])*pz*(e[:,:,None]>T[:,:,:k])
    w+=DT*(110*T)                                   # 浮力 cm/s^2
    # 热水柱把周围空气往下带，蒸汽因此往外翻卷
    col=np.exp(-((X-.45)**2+Y**2)/.55**2); w+=np.clip(-10-w,-60,0)*col*DT*1.5
    u+=DT*5*np.sin(1.3*t+Z*.35)*(T>.02); v+=DT*4*np.cos(1.1*t+Z*.3)*(T>.02)
    cx=np.gradient(w,axis=1)-np.gradient(v,axis=2);cy=np.gradient(u,axis=2)-np.gradient(w,axis=0);cz=np.gradient(v,axis=0)-np.gradient(u,axis=1)
    m=np.sqrt(cx*cx+cy*cy+cz*cz); gx,gy,gz=np.gradient(m); q=np.sqrt(gx*gx+gy*gy+gz*gz)+1e-4; gx/=q;gy/=q;gz/=q
    eps=.03
    u+=eps*(gy*cz-gz*cy);v+=eps*(gz*cx-gx*cz);w+=eps*(gx*cy-gy*cx)
    WIN=(9*np.clip((4.3-R[:,:,0])/.6,0,1)*(.6+.4*np.sin(X[:,:,0]*1.5+t*2)*np.cos(Y[:,:,0]*1.9-t*1.6))).astype('f4')
    u[:,:,:8]+=DT*26*X[:,:,:8]/4*(R[:,:,:8]<4.5)
    u*=edge;v*=edge
    u=gaussian_filter(u,.55);v=gaussian_filter(v,.55);w=gaussian_filter(w,.55)     # 空气粘性：小尺度蒸汽是一卷一卷的，不是碎渣
    u=u.astype('f4');v=v.astype('f4');w=w.astype('f4'); project(u,v,w,WIN)
    s=np.float32(DT/DX)
    S=advect(S,u,v,w,s)*np.float32(1-.22*DT);T=advect(T,u,v,w,s)*np.float32(1-1.0*DT)
    u,v,w=advect(u,u,v,w,s),advect(v,u,v,w,s),advect(w,u,v,w,s)
    if n%10==0 or n==STEPS-1:
        print(n,round(time.time()-t0),'wmax',round(float(w.max()),1),'mean',float(S.mean()),flush=True)
        im=S.sum(1)*DX; np.save(f'cache/proj_{n:03d}.npy',im)
    if n>=60 and n%10==0 or n==STEPS-1: np.save(f'cache/S_{n:03d}.npy',S.astype('f4'))
np.save('cache/steam.npy',S.astype('f4'))
