// 公共 GLSL：灯光、桌面、杯中水光线追踪
export const COMMON = /* glsl */`
#ifndef STEPS
#define STEPS 150
#endif
#define ZERO int(min(uT,0.))
precision highp float; precision highp sampler2D;
uniform float uT,uWz,uFlow,uTea,uHeat,uFocus,uCocK,uBub,uUnder;
uniform sampler2D tProf,tSlab,tTable;
uniform vec2 uStream; uniform vec3 uCam; uniform float uSlabS,uTableS;
#define PI 3.14159265
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
 #define H(o) h33(i+o).x
 return mix(mix(mix(H(e.xxx),H(e.yxx),f.x),mix(H(e.xyx),H(e.yyx),f.x),f.y),mix(mix(H(e.xxy),H(e.yxy),f.x),mix(H(e.xyy),H(e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float fres(float c,float n){float g=n*n-1.+c*c;if(g<0.)return 1.;g=sqrt(g);float a=(g-c)/(g+c),b=(c*(g+c)-1.)/(c*(g-c)+1.);return .5*a*a*(1.+b*b);}
// 面光源：和 Blender 场景同位置、同尺寸、同辐亮度
vec3 rectL(vec3 o,vec3 d,vec3 c,vec3 to,vec2 hs,vec3 col,float soft){
 vec3 n=normalize(to-c);float dn=dot(d,n);if(dn>-.02)return vec3(0);
 float t=dot(c-o,n)/dn;if(t<0.)return vec3(0);vec3 q=o+d*t-c;
 vec3 x=normalize(cross(vec3(0,1,0),n)),y=cross(n,x);vec2 u=abs(vec2(dot(q,x),dot(q,y)))-hs;float s=soft*t;
 vec2 k=1.-smoothstep(-s*.5-.05,s+.05,u);float norm=hs.x*hs.y/((hs.x+s*.3)*(hs.y+s*.3));return col*k.x*k.y*norm;}
vec3 lightsAt(vec3 o,vec3 d,float s){
 vec3 c=rectL(o,d,vec3(5,27,-30),vec3(0,6,0),vec2(2.5),vec3(90,97,104),s);
 c+=rectL(o,d,vec3(-27,20,-17),vec3(-6,3,1),vec2(2.),vec3(70,85,106),s);
 c+=rectL(o,d,vec3(-9,4.5,-20),vec3(0,3,0),vec2(1.6),vec3(40,43,46),s);
 c+=rectL(o,d,vec3(-24,9,-4),vec3(0,5,0),vec2(1.1,7.),vec3(10,11.5,13.4),s);
 c+=rectL(o,d,vec3(24,8,-8),vec3(0,5,0),vec2(.8,7.),vec3(9.4,10,11),s);
 c+=rectL(o,d,vec3(8,34,45),vec3(0,5,0),vec2(8.),vec3(.34,.36,.38),s);return c;}
vec3 srgb(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 tableAt(vec3 o,vec3 d){
 if(d.y>-.002)return vec3(0);
 vec3 p=o-d*(o.y/d.y);vec2 b=vec2(p.x,-p.z);
 float ed=mix(8.2,4.2,clamp((b.x+30.)/41.5,0.,1.)),rx=mix(16.,11.5,clamp((b.y+14.)/18.2,0.,1.));
 if(b.x>-30.&&b.x<rx&&b.y>-14.&&b.y<ed)return srgb(textureLod(tSlab,vec2((b.x+30.)/46.,(b.y+14.)/24.),0.).rgb)*uSlabS;
 p=o-d*((o.y+1.)/d.y);b=vec2(p.x,-p.z);vec2 u=vec2((b.x+45.)/90.,(b.y+20.)/60.);
 if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec3(0);
 vec2 e=smoothstep(vec2(0),vec2(.15),u)*smoothstep(vec2(0),vec2(.15),1.-u);return srgb(textureLod(tTable,u,0.).rgb)*uTableS*e.x*e.y;}
vec3 env(vec3 o,vec3 d){return lightsAt(o,d,0.)+tableAt(o,d);}
// 水面：水柱砸出的同心波 + 乱波 + 杯壁弯月面
float Rin(float y){return textureLod(tProf,vec2(clamp(y/8.3,0.,1.),.5),0.).r;}
float Rout(float y){return textureLod(tProf,vec2(clamp(y/8.3,0.,1.),.5),0.).g;}
float surf(vec2 p){
 float R=Rin(uWz),r=length(p),d=length(p-uStream),e=clamp((R-r)/.9,0.,1.),a=.22+.78*uUnder;
 float w=.13*cos(d*4.6-uT*15.)*exp(-d*.42)*uUnder+a*(.05*sin(3.1*p.x+1.7*p.y+uT*4.1)+.045*sin(-2.3*p.x+4.1*p.y+1.-uT*5.)+.03*sin(6.3*p.x+5.*p.y+uT*6.3)+.025*sin(9.*p.y-7.*p.x-uT*7.7)+.018*sin(13.*p.x+3.*p.y+uT*9.));
 return uWz+w*(.25+.75*e)-.22*uUnder*exp(-d*d/.56)+.09*exp(-max(R-r,0.)/.10);}
vec3 surfN(vec2 p){float e=.03,h=surf(p);return normalize(vec3(h-surf(p+vec2(e,0)),e,h-surf(p+vec2(0,e))));}
// 杯内空气里看到的东西：灰白水汽 + 头顶的叶子
vec3 inAir(vec3 o,vec3 d){vec3 h=vec3(.20,.215,.24)*uHeat*(.5+.8*vn(o*1.1+d*2.+vec3(0,-uT*.5,0)));
 float up=smoothstep(.15,.9,d.y);return mix(h,vec3(.05,.075,.03),up*.7)+lightsAt(o,d,.02)*.45*(1.-up*.8);}
// 一层气泡：格子随水流上浮，每格最多一颗
bool bubL(vec3 p,vec3 d,float s,float pr,float sp,float seed,float mx,inout float tb,inout vec3 nb,inout float rb){
 vec2 c=floor(p.xz/s);float v=sp*(.5+h21(c+seed));float yy=p.y-v*uT;float iy=floor(yy/s);vec3 id=vec3(c,iy)+seed;vec3 h=h33(id),g=h33(id+51.7);
 vec3 ctr=vec3((c.x+.5)*s,(iy+.5)*s+v*uT,(c.y+.5)*s);
 float q=length(ctr.xz-uStream),top=uWz-ctr.y;
 float dn=.10+uBub*(1.9*exp(-q*q/2.6)*exp(-max(ctr.y-.9,0.)/1.7)+.34)+.5*exp(-top/.22)*(.3+.7*uBub);
 if(h.x>dn*pr)return false;
 float r=s*(.10+.32*g.x*g.x);ctr+=(h33(id+9.1)-.5)*(s-2.*r);
 if(top<r+.03||ctr.y<.9+r||length(ctr.xz)>Rin(ctr.y)-r-.04)return false;
 vec3 o=p-ctr;float b=dot(o,d),k=b*b-dot(o,o)+r*r;if(k<0.)return false;float t=-b-sqrt(k);if(t<0.||t>mx||t>tb)return false;tb=t;nb=(o+d*t)/r;rb=r;return true;}
// 在水里走：碰气泡、水面、杯壁、杯底都按斯涅尔定律折射/全反射
vec3 traceWater(vec3 p,vec3 d){
 vec3 col=vec3(0),thr=vec3(1);float len=0.,nb=0.,bn=0.;vec3 ab=vec3(.10,.028,.34)*uTea+vec3(.004,.002,.001);
 for(int i=ZERO;i<STEPS;i++){
  float fw=length(p.xz)-Rin(p.y),ft=p.y-(nb>1.5?uWz:surf(p.xz)),fb=.86-p.y,f=max(max(fw,ft),fb);
  if(f>0.){ // 出界
   vec3 T=exp(-ab*len);
   if(fb>=f-1e-4){ // 杯底厚玻璃 → 桌面
    vec3 b=env(vec3(p.x,.84,p.z),normalize(vec3(d.x,d.y*.9,d.z)));float k=pow(1.-abs(d.y),3.);
    col+=thr*T*(b*(1.-k*.8)+k*.8*lightsAt(p,reflect(d,vec3(0,1,0)),.05)*.6+vec3(.004,.006,.009));thr=vec3(0);break;}
   bool top=ft>=f-1e-4;vec3 n;
   if(top)n=surfN(p.xz);else{float s=(Rin(p.y+.06)-Rin(p.y-.06))/.12;n=normalize(vec3(p.x,-s*length(p.xz),p.z));}
   if(dot(n,d)<0.)n=normalize(n-d*(dot(n,d)-.02));
   float F=fres(dot(d,n),1./1.333);vec3 o=refract(d,-n,1.333);
   if(F<.999){vec3 e=top?inAir(p,o):lightsAt(p,o,0.)*1.25+tableAt(p,o)*.45;col+=thr*T*(1.-F)*e;}
   thr*=F;nb+=1.;if(max(thr.r,thr.b)<.03||nb>3.5)break;
   d=reflect(d,n);p-=(f+.02)*(top?vec3(0,1,0):normalize(vec3(p.x,0,p.z)));continue;}
  float st=clamp(-f*.9,.05,nb<1.5?.115:1.2);
  if(nb<1.5&&bn<2.5){float tb=1e3,rb=0.;vec3 n=vec3(0);
   bool a=bubL(p,d,.56,.30,2.4,3.,.6,tb,n,rb);a=bubL(p,d,.30,.26,1.7,17.,.36,tb,n,rb)||a;a=bubL(p,d,.17,.09,1.0,41.,.22,tb,n,rb)||a;
   if(a){p+=d*tb;len+=tb;bn+=1.;float c=-dot(d,n),F=fres(c,1./1.333);
    if(F>.5){d=reflect(d,n);p+=n*.006;thr*=1.0;}
    else{vec3 R=reflect(d,n);col+=thr*F*lightsAt(p,R,.05);thr*=1.-F;vec3 r1=refract(d,n,1.333);float ch=-2.*dot(r1,n);p+=r1*ch*rb;vec3 n2=normalize(n+r1*ch);d=normalize(refract(r1,-n2,.75));p+=d*.004;}
    continue;}}
  p+=d*st;len+=st;}
 col+=thr*exp(-ab*len)*vec3(.006,.008,.010);return min(col,vec3(28));}
float coc(float z){return uCocK*abs(z-uFocus)/z;}
`;
export const LEAFV = /* glsl */`
uniform float uE,uT,uUnderL;
vec3 explode(vec3 p,vec4 a){float s=fract(a.w*.618);return p+uE*vec3(a.x*.75+(s-.5)*1.2,5.2+s*5.0+a.y*.25,a.z*.75);}
`;
