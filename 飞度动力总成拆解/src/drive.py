from parts import *
from math import *
def create():
 for sign in [-1,1]:
  side='左前' if sign==1 else '右前'
  a=sign;sect('axle',(185*a,32,0))
  part(side+'半轴 · ドライブシャフト',ax(345*a,D),'out')
  cyl(ax(a*328,D),'x',13.5,550,'shaft',24,1)
  cyl(ax(a*331,D),'x',14,255,'iron',24,.5)
  for x in [221,303,337,461,486]:cyl(ax(a*x,D),'x',16,7,'polish',24,.7)
  for x in [308,320,332]:cyl(ax(a*x,D),'x',25,10,'rubber',22,.7)
  cyl(ax(a*75,D),'x',14.9,104,'polish',22,1)
  for outer in [False,True]:
   sideX=622 if outer else 138;t=1 if outer else -1
   x=sideX*a
   part(side+('外' if outer else '内')+'等速万向节 · CVJ',ax(x,D),'out',((271 if outer else 102)*a,45,0))
   cyl(ax(x,D),'x',38,43,'iron',32,3,32)
   cyl(ax(x,D),'x',24,55,'polish',24,1,13.5)
   for ang in around(6):ball(polar(x,D,28,ang),8.2,'alloy',12)
   for q in [-1,1]:cyl(ax(x+a*q*24,D),'x',36,6,'cast',30,.6,24)
   cyl(ax(x+33*a*t,D),'x',28,17,'shaft',26,1)
   part(side+('外' if outer else '内')+'防尘套 · ブーツ',ax(x,D),'out',((220 if outer else 161)*a,45,0))
   for j in range(7):
    r=40-3.1*j;xx=x-a*t*(j*9+23)
    lathe(ax(xx,D),'x',[(-5,r-6),(-2,r), (1,r+.6),(4,r-2),(5,r-6),(5,14),(-5,14)],'rubber',24)
   for j,r in [(12,39),(84,21)]:cyl(ax(x-a*t*j,D),'x',r,7,'polish',24,.6,r-3)
  part(side+'轮毂 · ハブ',ax(a*680,D),'out',(305*a,45,0))
  cyl(ax(a*680,D),'x',26,82,'polish',26,1)
  cyl(ax(a*693,D),'x',64,13,'shaft',42,2,25)
  cyl(ax(a*704,D),'x',60,13,'cast',42,1,20)
  bolts(a*711,D,50,4,8,pi/4,a)
  sect('wheel',(380*a,80,0))
  part(side+'通风制动盘 · ディスク',ax(a*675,D),'out')
  for q in [-1,1]:
   cyl(ax(a*(675+q*8),D),'x',128,6,'alloy',60,.7,59)
   for r in (77,90,99,106,117,125):
    cyl(ax(a*(675+q*11.1),D),'x',r,.3,'shaft',64,0,r-.7)
  cyl(ax(685*a,D),'x',70,32,'shaft',40,1,61)
  for ang in around(40):
   box(polar(675*a,D,97,ang),(11,58,4),'iron',0,rx(ang+.16))
  part(side+'制动卡钳 · キャリパー',d=(393*a,103,0))
  for q in [-1,1]:cyl(ax(a*(675+q*21),D),'x',138,17,'red',14,2,81,-.52,1.04)
  cyl(ax(675*a,D),'x',141,53,'red',15,2,130,-.46,.92)
  for ang in [-.28,.28]:
   cyl(polar(a*652,D,110,ang),'x',20,31,'iron',18,2)
  part(side+'轮辋 · 15インチ',ax(742.5*a,D),'out',(489*a,86,0))
  xx=a*742.5
  cyl(ax(xx,D),'x',192,159,'shaft',72,1.5,183)
  for q in [-1,1]:
   cyl(ax(xx+q*77,D),'x',201,12,'alloy',76,2,181)
   cyl(ax(xx+q*84,D),'x',199,3,'silver',76,.6,191)
  cyl(ax(747*a,D),'x',67,56,'iron',42,4,24)
  cyl(ax(778*a,D),'x',59,10,'alloy',40,1)
  cyl(ax(787*a,D),'x',30,11,'dark',36,1)
  cyl(ax(794*a,D),'x',25,4,'shaft',32,1)
  for ang in around(4,pi/4):
   cyl(polar(784*a,D,50,ang),'x',10,3,'dark',16)
   bolt(polar(785*a,D,50,ang),'x',7,a)
  for ang in around(8):
   u=rx(ang)
   for q in [-1,1]:
    # bifurcated alloy spokes
    p=V(polar(a*770,D,60,ang));v=u@V((a*46,127,q*43))
    matx=u@rx(q*.326)@rz(-a*.33)
    box(p+v*.5,(17,148,16),'shaft',3,matx)
    box(p+v*.5+V((8*a,0,0)),(7,148,15),'silver',2.2,matx)
  part(side+'轮胎 · 185/60 R15',ax(xx,D),'out',(565*a,86,0))
  prof=[(-79,191),(-88,221),(-92,245),(-89,269),(-83,287),(-74,296),(-65,299),(65,299),(74,296),(83,287),(89,269),(92,245),(88,221),(79,191),(70,191),(70,254),(63,275),(-63,275),(-70,254),(-70,191)]
  lathe(ax(xx,D),'x',prof,'rubber',80)
  for q in [-1,1]:
   for rr in [210,214,248,269]:
    cyl(ax(xx+q*(91 if rr==248 else 87),D),'x',rr,3,'tread',70,.7,rr-3)
  for ang in around(66):
   for j in range(5):
    x=xx+(j-2)*31.1
    box(polar(x,D,297.1 if j in [0,4] else 298.3,ang+.016*(j%2)),(28,28,6.3),'tread',0,rx(ang+.016*(j%2))@rz((j-2)*.063))
