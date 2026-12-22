"""机芯运动学:18000 次/小时(2.5Hz)、15 齿擒纵轮、笼架 60 秒一圈。角度单位:度"""
import math
F=2.5; AMP=280.; RJ=.42; D=1.8; LMAX=5.5
NF,NP=80,8            # 固定轮 / 擒纵小轮
NC,N4,N4P,N3,N3P,N2,N2P,NB=120,80,8,90,10,80,12,96
NR=20                  # 换向对 1:1（中心轮轴顶 -> 分针套筒），把逆时针翻成顺时针
NM,NMP,NH=60,15,60     # 分轮 / 分轮小齿 / 时轮:20→60、15→60,合计 12:1
C0=-90.                # 笼架角 = C0 - 6*秒,蓝针在笼架 180° 方向,正好指 12 点
def geo(b): b=math.radians(b); return math.degrees(math.atan2(RJ*math.sin(b),D-RJ*math.cos(b)))
B0=next(x/100 for x in range(1,9000) if geo(x/100)>=LMAX)
def amp(t): 
    x=min(max(t/1.4,0),1); return 90+(AMP-90)*x*x*(3-2*x)
def balance(t): return amp(t)*math.sin(2*math.pi*F*t)
def lever(b): return -math.copysign(LMAX,b) if abs(b)>=B0 else -geo(b)
_K=[(5.5,0),(3.2,0),(-4,5.7),(-4.8,9.2),(-5.4,12),(-5.6,12)]
def part(l):
    for (a,x),(b,y) in zip(_K,_K[1:]):
        if a>=l>=b: return x+(y-x)*(a-l)/(a-b)
    return 0 if l>5.5 else 12
def state(t):
    """t=表内时间(秒). 返回 摆轮角, 擒纵叉角, 擒纵轮(相对笼架), 笼架角"""
    b=balance(t); l=lever(b); k=round(2*F*t); s=1 if k%2==0 else -1
    if t<=0: e=part(0.0) if False else part(l)
    elif abs(b)<B0: e=12*k+part(s*l)
    else: e=12*math.floor(2*F*t)+12
    return b,l,-e,-e/10
def mesh(a,na,nb,phi): return phi+180+180/nb-(a-phi)*na/nb
if __name__=='__main__':
    # 自检:擒纵轮单调前进、60 秒一圈
    p=0
    for i in range(0,200000):
        e=state(i/2000)[2]; assert e<=p+1e-6,(i,e,p); p=e
    print('B0',B0,'cage deg @60s',state(60.05)[3]-state(.05)[3])
    print('时针/分针',NR/NM*NMP/NH)
    print('centre rev/h',60*N4P/N3*NC/N4*N3P/N2)
