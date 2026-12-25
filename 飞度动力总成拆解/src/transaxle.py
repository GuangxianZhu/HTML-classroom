from parts import *
from math import *
def create():
 sect('gear',(92,0,0))
 # Four pairs, arranged on four parallel axes. Tooth counts chosen for illustration.
 part('输入花键轴与减振盘 · インプットシャフト',ax(0,E),'eng',(20,0,42))
 cyl(ax(31,E),'x',17,107,'polish',36,.85)
 cyl(ax(-7,E),'x',84,13,'iron',52,1.5,16)
 cyl(ax(1,E),'x',80,6,'shaft',52,.7,60)
 cyl(ax(3,E),'x',35,12,'alloy',32,.7,16)
 bolts(4,E,71,12,3.5);bolts(9,E,27,6,3.5)
 for a in around(6):
  p=V(polar(2,E,48,a));v=rx(a)
  box(p,(8,18,33),'dark',2,v)
  for j in range(-12,13,4):cyl(p+v@V((4,0,j)),v@V(Z),7,3,'bronze',10,.5)
 for i in range(14):cyl(polar(18,E,17,tau*i/14),'x',1.6,18,'shaft',6)
 for a,b,z1,z2,x,w,tag1,tag2,n1,n2,d1,d2,metal in [
  (E,G,60,30,43,18,'eng','gen','发电主动轮','发电机增速轮',(56,0,64),(60,-60,0),'gold'),
  (E,K,41,33,70,22,'eng','free','直驱主动齿轮','直驱从动齿轮',(98,0,82),(98,3,-20),'silver'),
  (G,K,22,54,146,25,'drv','ctr','牵引小齿轮','电机减速大齿轮',(217,-80,0),(189,25,-46),'silver'),
  (K,D,26,89,13,23,'ctr','out','主减速小齿轮','差速器齿圈',(34,3,-53),(15,95,0),'alloy')]:
  r,t,phase=pair(a,b,z1,z2)
  part(n1,ax(x,a),tag1,d1)
  gear(x,a,z1,r,w,17 if a!=G else 15,0,metal,'shaft',1,.22*2*pi/z1)
  if b==D:sect('diff',(15,95,0))
  part(n2,ax(x,b),tag2,d2)
  gear(x,b,z2,t,w,11 if b==G else (56 if b==D else 17),phase,metal,'iron',1,-.22*2*pi/z2)
  if b==D:bolts(x+9,D,63,12,4.4)
  sect('gear',(92,0,0))
 part('中间轴 · カウンターシャフト',ax(83,K),'ctr',(98,18,-25))
 cyl(ax(80,K),'x',17,174,'polish',38,1)
 for x in [37,126,161]:
  cyl(ax(x,K),'x',21,5,'bronze',24,.5,16.9)
 part('滚珠轴承与油封',d=(122,52,-20))
 bearing(45,K,35,17);bearing(165,K,29,17);bearing(26,E,32,17)
 part('发电机长轴 · ジェネレーターシャフト',ax(208,G),'gen',(159,-35,0))
 cyl(ax(209,G),'x',11,354,'polish',36,1)
 for x in [31,59,291,368,380]:cyl(ax(x,G),'x',14,4,'bronze',26,.5,11)
 part('驱动电机空心轴 · 中空シャフト',ax(196,G),'drv',(212,-35,0))
 cyl(ax(207,G),'x',16.6,153,'shaft',36,1,11.7)
 for x in [132,164,282]:cyl(ax(x,G),'x',21,4,'bronze',26,.5,16)
 sect('lock',(124,0,-76))
 # two independent sides of the clutch
 part('直驱离合器外毂 · クラッチドラム',ax(99,K),'free')
 cyl(ax(86,K),'x',51,6,'cast',40,1,17.4)
 part('离合器外毂护面',ax(103,K),'free',(124,-61,-84),1)
 cyl(ax(103,K),'x',54,31,'iron',42,.6,51)
 part('离合器外毂花键',ax(99,K),'free')
 for a in around(12):box(polar(103,K,50,a),(31,5,8),'alloy',.7,rx(a))
 part('直驱离合器内毂 · クラッチハブ',ax(104,K),'ctr',(154,0,-76))
 cyl(ax(104,K),'x',29,30,'shaft',32,.5,17)
 for a in around(16):box(polar(104,K,29,a),(27,3,5),'silver',.5,rx(a))
 for j in range(8):
  part(('钢片 ' if j%2 else '摩擦片 ')+str(j//2+1),ax(91+j*3.4,K),'plate'+str(j),(119+7*j,0,-96))
  cyl(ax(91+j*3.4,K),'x',46 if j%2 else 49,2.55,'silver' if j%2 else 'bronze',40,.25,29 if j%2 else 32)
 part('压盘 · プレッシャープレート',ax(119,K),'pressure',(182,0,-96))
 cyl(ax(119,K),'x',49,5,'red',40,.5,20);bolts(121,K,39,10,3)
 part('液压执行活塞',ax(127,K),'ctr',(204,0,-96))
 cyl(ax(128,K),'x',39,7,'shaft',36,.7,18)
 cyl(ax(132,K),'x',35,3,'polish',32,0,28)
 sect('diff',(25,136,0))
 part('差速器壳与十字销 · デフケース',ax(38,D),'out')
 # open carrier
 for x in [-16,82]:
  cyl(ax(x,D),'x',44,12,'cast',36,1,17)
  cyl(ax(x,D),'x',27,31,'shaft',26,.5,15.1)
 for a in [0,pi]:
  box(polar(33,D,45,a),(98,15,36),'iron',4,rx(a))
 cyl(ax(13,D),'x',56,23,'shaft',48,.5,48)
 cyl(ax(33,D),'y',6,100,'polish',18)
 bolts(88,D,35,8,4);bolts(-22,D,35,8,4,0,-1)
 for side in [-1,1]:
  for j in range(2):
   p=V(ax(33,D));u=V(X if not j else Y)*side
   part(('半轴锥齿轮 ' if j==0 else '行星锥齿轮 ')+('L' if side>0 else 'R'),ax(33,D),'out',(side*67 if not j else 25,136+side*j*42,0))
   ri=14 if not j else 6
   # tapered body and bevel teeth on the 45-degree mesh cones
   lathe(p,u,[(17,15),(28,26),(34,26),(34,ri),(17,ri)],'shaft',28)
   f,g,h=basis(u)
   N=14
   for a in around(N,j*pi/N):
    pts=[]
    for t in [18,27]:
     for angle,r in [(-.093,t-3),(.093,t-3),(.064,t+1.6),(-.064,t+1.6)]:
      pts.append(p+u*t+(f*cos(a+angle)+g*sin(a+angle))*r)
    geom(pts,skin(4,2)+[(3,2,1,0),(4,5,6,7)],'silver' if j else 'gold',True)
 part('差速器支承轴承',d=(58,173,0))
 for x in [-37,101]:bearing(x,D,37,18)
 # cast housing pieces
 sect('case',(44,-30,10))
 outline=[(-436,340),(-396,215),(-290,166),(-138,158),(18,173),(107,222),(130,305),(103,387),(34,431),(-74,449),(-108,503),(-205,548),(-330,506),(-415,438)]
 part('变速器钟形壳 · ハウジング',h=1,d=(-6,85,0))
 shape((27,0,0),'x',outline,4,'cast')
 for i in range(len(outline)):
  a,b=outline[i-1],outline[i]
  rod(ax(20,a),ax(20,b),8,'alloy',10)
  bolt(ax(14,a),'x',6,-1)
 part('齿轮室壳壁 · トランスミッションケース',h=1,d=(117,-108,-87))
 for j,p in enumerate(outline):
  a,b=V(p),V(outline[j-1]);l=(b-a).length
  box(ax(96,(a+b)/2),(137,l+4,7),'cast',2,rx(atan2(b.y-a.y,b.x-a.x)))
  rod(ax(27,p),ax(170,p),8,'alloy',10)
  for t in [.34,.67]:
   v=a.lerp(b,t);rod(ax(29,v),ax(169,v),4,'cast',8)
 part('齿轮室端板',h=1,d=(225,62,-54))
 shape((169,0,0),'x',outline,9,'cast')
 for i,q in enumerate(outline):
  rod(ax(176,q),ax(176,outline[i-1]),8,'alloy',10);bolt(ax(182,q),'x',5)
 for a in around(10):
  rod(polar(173,D,47,a),polar(174,D,113,a),5,'alloy',10)
 cyl(ax(178,D),'x',46,12,'iron',40,1,19)
 for pos,r in [(K,60),(E,48)]:
  cyl(ax(177,pos),'x',r,7,'cast',36,.5,27)
  cyl(ax(181,pos),'x',32,9,'shaft',32,.6)
 # motors
 for ig in [0,1]:
  key='mg1' if ig else 'mg2';tag='gen' if ig else 'drv';x=333 if ig else 228;w=31 if ig else 56
  dx=440 if ig else 276
  sect(key,(dx,-52,0))
  part('定子叠片铁芯 · ステーター',ax(x,G))
  cyl(ax(x,G),'x',134,w,'iron',72,.8,112)
  for z in np.linspace(-w*.46,w*.46,9 if ig else 14):
   cyl(ax(x+z,G),'x',134.45,.86,'shaft',60,0,133.4)
  for a in around(54):
   box(polar(x,G,106,a),(w,12,5.4),'cast',0,rx(a))
   box(polar(x,G,101,a),(w+1,2,10.7),'alloy',0,rx(a))
  for a in around(6,pi/6):
   cyl(polar(x,G,137,a),'x',9,w,'cast',14,.6,4)
   bolt(polar(x+w/2,G,137,a),'x',5)
  # hairpin copper end turns
  for j,a in enumerate(around(54)):
   if j%3==0:part('分段绕组 · セグメント巻線 '+str(1+j//3),ax(x,G),d=(dx+12,-52,0))
   for side in [-1,1]:
    width=22 if side==1 else 18
    def wire(off,r,t):return polar(x+side*(w*.5+t),G,r,a+tau/54*off)
    pts=[wire(.25,107,-1),wire(.25,107,5),wire(.58,111,width*.62),wire(1.42,116,width),wire(2.13,120,width+.7),wire(2.65,124,width*.68),wire(3.12,126,6),wire(3.12,126,0)]
    tube(pts,3.65,'gold' if ig and j%2==0 else 'copper',8)
    pts=[wire(.68,109,1),wire(.87,111,6),wire(1.5,115,width*.7),wire(2.45,120,width*.73),wire(3.55,121,4),wire(3.55,121,0)]
    tube(pts,2.55,'ins' if ig else 'bronze',7)
    if side==1:box(wire(2.02,119,width+3),(4,6,5),'gold' if ig else 'silver',.3,rx(a+.23))
  part('永磁转子 · ローター',ax(x,G),tag,(dx+102,-52,0))
  cyl(ax(x,G),'x',98.8,w+3,'shaft',72,1,17 if not ig else 11.5)
  cyl(ax(x,G),'x',33,w+15,'polish',36,1,16 if not ig else 11)
  for s in [-1,1]:
   ox=x+s*(w/2+2)
   for outer,inner,col in [(98,94,'alloy'),(84,81,'silver'),(71,67,'iron'),(43,35,'alloy')]:
    cyl(ax(ox,G),'x',outer,2,col,54,.25,inner)
   for i,a in enumerate(around(12)):
    cyl(polar(ox,G,55,a),'x',9,2,'alloy',16,.35)
    cyl(polar(ox+s,G,55,a),'x',7.8,1,'dark',16)
    box(polar(ox,G,88,a),(2.3,7.5,30),'blue' if i%2 else 'red',.5,rx(a))
    for j in [-1,1]:
     box(polar(ox,G,77,a+j*.152),(2.3,5,16),'ice' if i%2 else 'bronze',.4,rx(a+j*.4))
    cyl(polar(ox,G,63,a+pi/12),'x',3.25,2.5,'silver',8)
   bolts(ox+s*6,G,26,6,3.3,.17,s)
  part('旋变与支承 · レゾルバ',ax(x,G),d=(dx+153,-52,0))
  bearing(x+w*.5+18,G,32,12 if ig else 17)
  cyl(ax(x+w*.5+22,G),'x',43,9,'blue',40,.6,33)
  bolts(x+w*.5+26,G,38,6,2.8)
  part('铸铝水冷壳 · モーターケース',ax(x,G),h=1,d=(dx,-106,128))
  L=91 if ig else 118
  cyl(ax(x,G),'x',151,L,'cast',56,1.8,146)
  for s in [-1,1]:
   cyl(ax(x+s*(L/2-5),G),'x',155,8,'alloy',56,1,145)
  for j,a in enumerate(around(24)):
   box(polar(x,G,152,a),(L-12,8,5),'alloy',1,rx(a))
   if j%3==0:
    cyl(polar(x,G,151,a),'x',8,L+3,'cast',12,1,3)
    bolt(polar(x+L/2+1,G,151,a),'x',5)
  part('三相接线座 · U V W',d=(dx,-59,65))
  box((x,-279,468),(w+3,80,20),'black',3)
  for j in [-1,0,1]:
   y=-279+j*25;box((x,y,484),(13,12,29),'orange',1)
   box((x,y,497),(10,8,18),'copper',.6)
 sect('case')
 part('发电机侧端盖 · エンドカバー',h=1,d=(720,-52,0))
 cyl(ax(391,G),'x',152,20,'cast',60,3,29)
 cyl(ax(404,G),'x',69,12,'alloy',46,1,40)
 cyl(ax(408,G),'x',43,21,'shaft',40,2);cyl(ax(417,G),'x',30,6,'cast',32,1)
 for a in around(12):
  rod(polar(401,G,43,a),polar(401,G,148,a),5,'alloy',8)
  bolt(polar(404,G,141,a),'x',5.6)
 bolts(410,G,55,8,4)
