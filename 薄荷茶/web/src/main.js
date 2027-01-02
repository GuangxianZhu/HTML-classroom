import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {COMMON,LEAFV} from './glsl.js';
import {Fluid} from './fluid.js';
import {GEO,BIN,IMG,BAKE} from './assets.js';
const $=i=>document.getElementById(i),Q=new URLSearchParams(location.search);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const canvas=$('c');let R;
try{R=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:Q.has('still')});}catch(e){$('err').hidden=false;throw e;}
R.autoClear=false;R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;
// ── 资源 ──
const raw=Uint8Array.from(atob(BIN),c=>c.charCodeAt(0)).buffer,TY={f4:Float32Array,u2:Uint16Array,u1:Uint8Array,i1:Int8Array,u4:Uint32Array};
const buf=n=>{const[o,l,t]=GEO.buf[n];return new TY[t](raw,o,l);};
const geom=n=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(buf(n+'.p'),3));g.setAttribute('normal',new THREE.BufferAttribute(buf(n+'.n'),3,true));
 if(GEO.buf[n+'.u'])g.setAttribute('uv',new THREE.BufferAttribute(buf(n+'.u'),2,true));if(GEO.buf[n+'.x'])g.setAttribute('vis',new THREE.BufferAttribute(buf(n+'.x'),4,true));if(GEO.buf[n+'.a'])g.setAttribute('anc',new THREE.BufferAttribute(buf(n+'.a'),4));g.setIndex(new THREE.BufferAttribute(buf(n+'.i'),1));return g;};
const tex=n=>new Promise(ok=>{const i=new Image();i.onload=()=>{const t=new THREE.Texture(i);t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;ok(t);};i.src=IMG[n];});
const P=GEO.prof,STREAM=new THREE.Vector2(P.stream[0],P.stream[1]);
const interp=(p,y)=>{for(let i=1;i<p.length;i++)if(p[i][1]>=y){const a=p[i-1],b=p[i];return lerp(a[0],b[0],(y-a[1])/Math.max(1e-6,b[1]-a[1]));}return p[p.length-1][0];};
const mono=(p,inc)=>{const o=[];for(const q of inc?p:[...p].reverse())if(!o.length||q[1]>o[o.length-1][1]+1e-4)o.push(q);return o;};
const pi=mono(P.inner),po=mono(P.outer,true);
const pd=new Float32Array(256*4);for(let i=0;i<256;i++){const y=(i+.5)/256*8.3;pd[i*4]=interp(pi,y);pd[i*4+1]=interp(po,y);}
const hd=new Uint16Array(pd.length);for(let i=0;i<pd.length;i++)hd[i]=THREE.DataUtils.toHalfFloat(pd[i]);
const tProf=new THREE.DataTexture(hd,256,1,THREE.RGBAFormat,THREE.HalfFloatType);tProf.minFilter=tProf.magFilter=THREE.LinearFilter;tProf.needsUpdate=true;
const [tc,tt,tn,tcl,tsl,tta]=await Promise.all(['leaf_color','leaf_trans','leaf_normal','cloth','slab','table'].map(tex));
// ── 共享 uniform ──
const U={uT:{value:0},uWz:{value:P.water},uFlow:{value:1},uTea:{value:.05},uHeat:{value:1},uFocus:{value:61},uCocK:{value:0},uBub:{value:1},uUnder:{value:1},tProf:{value:tProf},tSlab:{value:tsl},tTable:{value:tta},uStream:{value:STREAM},uCam:{value:new THREE.Vector3()},uSlabS:{value:BAKE.slab.scale},uTableS:{value:BAKE.table.scale},uE:{value:0},uUnderL:{value:1},
 tA:{value:null},tDepth:{value:null},uRes:{value:new THREE.Vector2()},uVP:{value:new THREE.Matrix4()},uNF:{value:new THREE.Vector2(10,320)},uHead:{value:0},uTail:{value:99},uGhost:{value:0}};
const STEPS=Q.get('steps')||140;
const mat=(vs,fs,o={})=>{const m=new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:`#define STEPS ${STEPS}\n`+COMMON+fs,...o});m.uniforms={...U,...(o.uniforms||{})};return m;};
const VS=`varying vec3 W,N;varying vec2 v;void main(){vec4 w=modelMatrix*vec4(position,1.);W=w.xyz;N=normalize(mat3(modelMatrix)*normal);v=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
const IN=`varying vec3 W,N;varying vec2 v;uniform sampler2D tA,tDepth;uniform vec2 uRes,uNF;uniform mat4 uVP;uniform float uHead,uTail,uE,uGhost;
float zAt(vec2 u){float d=texture2D(tDepth,u).x;if(d>=1.)return 1e4;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
float vz(vec3 p){return (uVP*vec4(p,1.)).w;}
`;
const sA=new THREE.Scene(),sA2=new THREE.Scene(),sB=new THREE.Scene(),sW=new THREE.Scene();
const add=(s,g,m,o=0)=>{const q=new THREE.Mesh(g,m);q.renderOrder=o;q.frustumCulled=false;s.add(q);return q;};
// 桌面
{const m=mat(VS,IN+`void main(){vec3 d=normalize(W-uCam);vec3 c=tableAt(uCam,d);{float l=dot(c,vec3(.3,.5,.2));c=mix(vec3(l)*vec3(.96,1.,1.07),c,.3)*1.25;}
  // 逆光穿过水，落在石板上的焦散，随水面晃
  vec2 p=W.xz;float a=0.;for(int i=0;i<2;i++){vec2 q=p*(1.1+float(i)*.9)+vec2(uT*.35,-uT*.28)*(i==0?1.:-1.);float n=vn(vec3(q,uT*.9+float(i)*9.));a+=pow(1.-abs(2.*n-1.),9.);}
  vec2 k=(p-vec2(-.8,4.6))/vec2(3.0,3.2);c+=vec3(.05,.058,.07)*a*exp(-dot(k,k))*uBub*(1.-uE);
  gl_FragColor=vec4(c,coc(vz(W)));}`);
 const s=new THREE.Shape([[-30,-14],[16,-14],[11.5,4.2],[-30,8.2]].map(p=>new THREE.Vector2(...p))),g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,-1,0);
 add(sA,g,m);const t=new THREE.PlaneGeometry(90,60);t.rotateX(-Math.PI/2);t.translate(0,-1.01,-10);add(sA,t,mat(VS,IN+`void main(){vec3 d=normalize(W-uCam);vec2 u=vec2((W.x+45.)/90.,(-W.z+20.)/60.);vec2 e=smoothstep(vec2(0),vec2(.15),u)*smoothstep(vec2(0),vec2(.15),1.-u);gl_FragColor=vec4(srgb(texture2D(tTable,u).rgb)*uTableS*e.x*e.y,coc(vz(W)));}`));}
// 布（Cycles 烘焙光照）
const cloth=add(sA,geom('cloth'),mat(VS,IN+`uniform sampler2D m;uniform float s;void main(){vec3 c=srgb(texture2D(m,v).rgb)*s;float lu=dot(c,vec3(.3,.5,.2));c=mix(vec3(lu)*vec3(.90,.98,1.16),c,.38)*clamp(.34+lu*5.2,0.,1.35);
  vec2 q=v*vec2(760.,640.);float w=.5+.5*max(sin(q.x*6.283),sin(q.y*6.283));float f=clamp(1.-max(fwidth(q.x),fwidth(q.y))*1.6,0.,1.);c*=mix(1.,.80+.30*w,f);
  float e=pow(1.-abs(dot(normalize(N),normalize(uCam-W))),3.);c+=c*e*.5;gl_FragColor=vec4(c,coc(vz(W)));}`,{side:THREE.DoubleSide,uniforms:{m:{value:tcl},s:{value:BAKE.cloth.scale}}}));
// 叶子与梗：真逆光可见度（离线算好）× 透光贴图
const LV=`attribute vec4 vis,anc;varying vec3 W,N;varying vec2 v;varying vec4 X;uniform vec2 uStream;uniform float uFlow;`+LEAFV+`
 void main(){vec3 p=position;float d=length(p.xz-uStream),a=uFlow*exp(-d*d/5.)*.05+.012;float k=LEAF;p+=k*a*vec3(sin(uT*17.+anc.w*2.1),sin(uT*23.+anc.w*3.7+p.x*2.),cos(uT*19.+anc.w));p=explode(p,anc);
 vec4 w=modelMatrix*vec4(p,1.);W=w.xyz;N=normalize(mat3(modelMatrix)*normal);v=uv;X=vis;gl_Position=projectionMatrix*viewMatrix*w;}`;
const LF=IN+`varying vec4 X;uniform sampler2D c,t,nm;
 void main(){vec3 V=normalize(uCam-W),n=normalize(N);float wet=exp(-pow(length(W.xz-uStream)/2.6,2.))*.7+.3;
 #if LEAF==1
  vec3 dx=dFdx(W),dy=dFdy(W);vec2 ux=dFdx(v),uy=dFdy(v);vec3 T=normalize(dx*uy.y-dy*ux.y),B=normalize(cross(n,T))*(dot(cross(dx,dy),n)*(ux.x*uy.y-ux.y*uy.x)>0.?1.:1.);T=cross(B,n);
  vec3 m=texture2D(nm,v).xyz*2.-1.;n=normalize(n*m.z+(T*m.x+B*m.y)*.75);
  vec3 al=srgb(texture2D(c,v).rgb),tr=srgb(texture2D(t,v).rgb);float k=X.w*3.;vec3 ti=k<.5?vec3(.50,.52,.5):k<1.5?vec3(.24,.32,.36):k<2.5?vec3(.52,.54,.55):vec3(.5,.52,.45);al*=ti;tr*=ti*(k<.5?1.25:k<1.5?.8:1.1);if(k>2.5){al=mix(al,vec3(.25,.29,.2),.3);tr*=.6;}
 #else
  vec3 al=vec3(.34,.38,.10),tr=al*.3;
 #endif
  if(dot(n,V)<0.)n=-n;vec3 L1=normalize(vec3(5,27,-30)-W),L2=normalize(vec3(-27,20,-17)-W),L3=normalize(vec3(8,34,45)-W);
  float a=dot(n,L1),b=dot(n,L2);vec3 E1=vec3(1.75,1.88,2.0),E2=vec3(1.15,1.4,1.74);float s1=X.x*X.x*.55+X.x*.45,s2=X.y;
  vec3 C=al*(E1*max(a,0.)*s1+E2*max(b,0.)*s2)+tr*1.5*(E1*max(-a,0.)*s1+E2*max(-b,0.)*s2);C+=al*(vec3(.10,.11,.125)*max(dot(n,L3),0.)+vec3(.05,.06,.07))*X.z;C+=tr*(.035+.05*step(W.y,7.6))*(.3+X.z);C*=mix(1.,.55+.45*X.z*2.,.6);
  vec3 r=reflect(-V,n);float F=fres(max(dot(n,V),.02),1.42);C+=F*lightsAt(W,r,.32)*(.35+.65*s1)*.55*wet+F*vec3(.05)*X.z;
  gl_FragColor=vec4(C,coc(vz(W)));}`;
const lu={c:{value:tc},t:{value:tt},nm:{value:tn}};
const leaf=add(sA,geom('leaf'),mat(LV.replace('LEAF;','1.;'),`#define LEAF 1\n`+LF,{side:THREE.DoubleSide,uniforms:lu}));
{const g=geom('stem'),n=g.attributes.position.count,a=new Float32Array(n*4);for(let i=0;i<n;i++)a[i*4+3]=3;g.setAttribute('anc',new THREE.BufferAttribute(a,4));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));add(sA,g,mat(LV.replace('LEAF;','0.;'),`#define LEAF 0\n`+LF,{uniforms:lu}));}
// 滤网组
const sieve=new THREE.Group();sA.add(sieve);
const metal=(col,ro,ex='')=>mat(VS,IN+`void main(){vec3 V=normalize(uCam-W),n=normalize(N);if(dot(n,V)<0.)n=-n;${ex}vec3 r=reflect(-V,n);vec3 c=${col}*(lightsAt(W,r,${ro})*.9+vec3(.03,.034,.04)+vec3(.02,.05,.006)*smoothstep(.2,.9,r.y)*step(length(W.xz),5.2)+tableAt(W+vec3(0,.2,0),r)*.8);gl_FragColor=vec4(min(c,vec3(24)),coc(vz(W)));}`,{side:THREE.DoubleSide});
const grp=(n,m)=>{const q=add(sA,geom(n),m);sieve.add(q);return q;};
grp('rim',metal('vec3(.78,.80,.84)','.10'));grp('hwire',metal('vec3(.78,.80,.84)','.12'));grp('ferrule',metal('vec3(.14,.14,.155)','.16'));
grp('wood',mat(VS,IN+`void main(){vec3 V=normalize(uCam-W),n=normalize(N);vec3 q=W*vec3(.35,3.,.8);float g=fbm(q*2.+fbm(q*3.)*1.6),f=vn(W*vec3(3.,40.,9.));vec3 al=mix(vec3(.05,.018,.008),vec3(.33,.145,.068),smoothstep(.3,.72,g))*(.75+.4*f);
 vec3 L1=normalize(vec3(5,27,-30)-W),L2=normalize(vec3(-27,20,-17)-W);vec3 c=al*(vec3(1.5,1.6,1.7)*max(dot(n,L1),0.)+vec3(1.6,1.95,2.4)*max(dot(n,L2),0.)+.05);vec3 r=reflect(-V,n);c+=fres(max(dot(n,V),.03),1.5)*min(lightsAt(W,r,.30),vec3(9.))*.45;gl_FragColor=vec4(c,coc(vz(W)));}`));
// 编织网：一张曲面，丝径和孔在着色器里按真实间距画，远近都抗锯齿
const[SR,SZ,SD]=P.sieve,sieveY=r=>SZ-.12-SD*(1-Math.pow(clamp(r/SR,0,1),2.5));
{const pr=[];for(let i=0;i<=40;i++){const r=SR*i/40;pr.push(new THREE.Vector2(r,sieveY(r)));}
 const m=mat(VS,IN+`uniform vec3 uOff;void main(){vec3 V=normalize(uCam-W),n=normalize(N);if(dot(n,V)<0.)n=-n;vec2 q=(W.xz-uOff.xz)/.105,fw=max(fwidth(q),vec2(1e-4)),t=abs(fract(q)-.5);float wd=.125;
  vec2 k=clamp((wd-t)/fw+.5,0.,1.);k=mix(k,vec2(.25),smoothstep(.5,1.3,fw));float a=1.-(1.-k.x)*(1.-k.y);
  vec2 pr=(fract(q)-.5)/wd*step(t,vec2(wd));vec3 nw=normalize(n+.8*vec3(pr.x*k.x,0.,pr.y*k.y));vec3 r=reflect(-V,nw);
  vec3 c=vec3(.62,.65,.70)*(lightsAt(W,r,.35)*.8+vec3(.05,.055,.062)+vec3(.05,.10,.012)*.7);
  vec3 L1=normalize(vec3(5,27,-30)-W);c+=vec3(.10,.105,.115)*max(0.,.3+dot(nw,L1))*.5;
  gl_FragColor=vec4(c*a,a);}`,{side:THREE.DoubleSide,transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,uniforms:{uOff:{value:new THREE.Vector3()}}});
 const q=add(sA,new THREE.LatheGeometry(pr,96),m,3);sieve.add(q);sieve.userData.net=q;}
// 蒸汽：流体贴在过杯心、朝镜头的面上
const DOM=[26,20],Y0=7.25;const fl=new Fluid(R,208,160,Q.has('lite')?416:832,Q.has('lite')?320:640,DOM);
const steamM=mat(VS,IN+`uniform sampler2D dye;uniform float uS;void main(){
  float d=texture2D(dye,v).x;vec2 e=vec2(1./520.,1./400.);
  float db=0.;for(int i=0;i<8;i++){float a=float(i)*.785;db+=texture2D(dye,v+vec2(cos(a),sin(a))*e*(i%2==0?2.6:5.)).x;}d=mix(d,db/8.,.55);
  vec2 X=vec2((v.x-.5)*26.,v.y*20.);d+=.16*exp(-pow(X.x/4.2,2.))*exp(-X.y/4.5)*(.3+1.2*vn(vec3(X*.35-vec2(0.,uT*1.1),uT*.3)))*uHeat;
  float l=texture2D(dye,v+vec2(-5.,7.)*e).x;                     // 朝光方向取样：卷的边缘被逆光勾亮
  float d2=texture2D(dye,vec2(1.03-v.x,v.y*.86+.01)).x;          // 第二层，给厚度
  float a=1.-exp(-d*1.5-d2*.45);float rim=clamp((d-l)*1.6,-.3,.8);
  float y=v.y*20.,ax=abs((v.x-.5)*26.);float f=smoothstep(0.,1.4,y+.5)*smoothstep(0.,1.,y/3.2+1.-smoothstep(3.9,5.6,ax));
  vec3 c=mix(vec3(.47,.53,.64),vec3(.74,.80,.90),clamp(.5+rim,0.,1.))*a*(.62+.5*a);
  a*=.80;gl_FragColor=vec4(c*1.0*f*uS,a*f*uS*.80);}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,uniforms:{dye:{value:null},uS:{value:1}}});
const sg=new THREE.PlaneGeometry(...DOM);sg.translate(0,DOM[1]/2,0);const steam=add(sA,sg,steamM,2);steam.position.y=Y0;
// ── 第二层：水面、滤网下的水束、挂珠（要透过玻璃看）──
const copyM=mat(`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,`varying vec2 v;uniform sampler2D tA;void main(){gl_FragColor=texture2D(tA,v);}`,{depthTest:false,depthWrite:false});
const quad=new THREE.PlaneGeometry(2,2),qs=new THREE.Scene(),qm=new THREE.Mesh(quad,copyM),cam0=new THREE.Camera();qm.frustumCulled=false;qs.add(qm);
const full=(m,t)=>{qm.material=m;R.setRenderTarget(t);R.render(qs,cam0);};
const HID=`vec2 su=gl_FragCoord.xy/uRes;float z=vz(W);if(zAt(su)<z-.02)discard;`;
{const K=70,S=140,p=[],ix=[];for(let i=0;i<=K;i++)for(let k=0;k<S;k++){const a=k/S*6.28318;p.push(i/K,a,0);}for(let i=0;i<K;i++)for(let k=0;k<S;k++){const q=(k+1)%S;ix.push(i*S+k,(i+1)*S+q,(i+1)*S+k,i*S+k,i*S+q,(i+1)*S+q);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);
 add(sA2,g,mat(COMMON+`varying vec3 W,N;varying vec2 v;void main(){float R=Rin(uWz)-.004,a=position.y,t=position.x;vec2 e=R*vec2(cos(a),sin(a)),s=uStream+.06*vec2(cos(a),sin(a)),q=mix(s,e,t);W=vec3(q.x,surf(q),q.y);N=vec3(0,1,0);v=q;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,IN+`
  void main(){${HID}vec3 d=normalize(W-uCam),n=surfN(W.xz);float side=dot(n,-d);if(side<.03)n=normalize(n-d*(.03-side));float F=fres(max(dot(n,-d),.02),1.333);vec3 r=reflect(d,n),t=refract(d,n,1./1.333);
   vec3 c=F*inAir(W,r)*1.3+(1.-F)*traceWater(W+t*.03,t);
   // 浮沫
   float R=Rin(uWz),rr=length(W.xz),m=exp(-(R-rr)/.22)*.8+uUnder*exp(-pow(length(W.xz-uStream)-1.1,2.)*3.)*.5;vec2 q=W.xz/.11+.15*vec2(sin(uT*1.3),cos(uT));vec2 id=floor(q);vec2 f=fract(q)-.5-(vec2(h21(id),h21(id+7.))-.5)*.4;float sz=.12+.26*h21(id+3.);float b=step(h21(id+13.),m*.9)*(1.-smoothstep(sz*.72,sz,length(f)));float ring=smoothstep(sz*.45,sz*.95,length(f));c=mix(c,c*.6+vec3(.34,.37,.42)*ring*(.5+.8*h21(id+21.)),b*.85);
   gl_FragColor=vec4(min(c,vec3(20)),coc(z));}`,{side:THREE.DoubleSide}),1);}
// 折射水体（水柱/水束/水珠通用）：把后景按法线错位取样，再叠灯光的折射与反射
const LIQ=IN+`vec3 liquid(vec3 n,vec3 V,float k){vec2 su=gl_FragCoord.xy/uRes;vec3 nv=mat3(viewMatrix)*n;float F=fres(max(dot(n,V),.02),1.333);
  vec3 b=texture2D(tA,clamp(su-nv.xy*k*vec2(uRes.y/uRes.x,1.),.002,.998)).rgb;vec3 t=refract(-V,n,1./1.333);vec3 t2=refract(t,normalize(mix(n,t,.35)*vec3(1,.4,1)-t*.9),1.333);if(dot(t2,t2)<.1)t2=reflect(t,n);
  float e=pow(1.-max(dot(n,V),0.),2.);return b*(1.-F)*(1.-e*.55)+F*lightsAt(W,reflect(-V,n),.03)+(1.-F)*min(lightsAt(W,t2,.10),vec3(9.))*.22;}`;
const SV=(y0,y1,body)=>COMMON+`varying vec3 W,N;varying vec2 v;uniform float uHead,uTail;float rad(float y,float a){${body}}
 vec3 P(float u,float a){float y=mix(${y0},${y1},u);float r=rad(y,a);return vec3(uStream.x-.02+.012*(y-8.)+r*cos(a)+.05*sin(y*1.3-uT*9.),y,uStream.y+r*.85*sin(a));}
 void main(){float a=position.y,u=position.x;vec3 p=P(u,a),b=P(u,a+.05)-p,c=P(u+.004,a)-p;W=p;N=normalize(cross(c,b));v=vec2(u,a);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const tubeG=(K,S)=>{const p=[],ix=[];for(let i=0;i<=K;i++)for(let k=0;k<=S;k++)p.push(i/K,k/S*6.28318,0);for(let i=0;i<K;i++)for(let k=0;k<S;k++){const a=i*(S+1)+k;ix.push(a,a+S+1,a+1,a+1,a+S+1,a+S+2);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g;};
const SF=LIQ+`void main(){${HID}if(W.y<uHead||W.y>uTail)discard;vec3 V=normalize(uCam-W),n=normalize(N);if(dot(n,V)<0.)n=-n;
  vec3 c=liquid(n,V,.045);vec3 q=vec3(v.y*2.2,(W.y+uT*46.)*.9,1.);vec2 id=floor(q.xy),f=fract(q.xy)-.5;float h=h21(id),r=.06+.13*h21(id+5.);f.y*=1.15;f-=(vec2(h21(id+2.),h21(id+3.))-.5)*.5;float l=length(f);if(h<.22){float e=(1.-smoothstep(r*.5,r,l));c=mix(c,vec3(.10)+vec3(1.5,1.6,1.75)*pow(clamp(dot(normalize(vec3(f/r,.4)),vec3(.1,.8,.5)),0.,1.),6.),e*.9);}
  gl_FragColor=vec4(min(c,vec3(16)),coc(z));}`;
// 杯内水束
const under=add(sA2,tubeG(60,40),mat(SV('uWz-.25','5.15',`float t=(y-uWz)/(5.15-uWz);float f=.33+.10*max(0.,t-.45)+.045*sin(t*9.+2.*a+uT*13.)+.035*sin(t*17.-3.*a+uT*21.)+.03*cos(4.*a+t*5.+uT*9.);f+=.30*exp(-max(t,0.)*14.);return f*uUnder;`),SF.replace('W.y>uTail','W.y>uTail+9.'),{side:THREE.DoubleSide}),2);
// 挂珠、滴水、飞溅：实例化小球
const ND=150,NS=70,drops=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,2),mat(`varying vec3 W,N;varying vec2 v;void main(){vec4 w=instanceMatrix*vec4(position,1.);W=w.xyz;N=normalize(mat3(instanceMatrix)*normal);v=vec2(0);gl_Position=projectionMatrix*viewMatrix*w;}`,LIQ+`void main(){${HID}vec3 V=normalize(uCam-W),n=normalize(N);vec3 c=liquid(n,V,.05);c+=vec3(.9,.95,1.)*pow(max(dot(n,normalize(vec3(.12,.9,.35))),0.),40.)*1.6;gl_FragColor=vec4(min(c,vec3(12)),coc(z));}`),ND+8+NS);drops.frustumCulled=false;drops.renderOrder=3;sA2.add(drops);
const dm=new THREE.Object3D(),rnd=(()=>{let s=77;return()=>(s=(s*16807)%2147483647)/2147483647;})();
const wall=[...Array(ND)].map(()=>{const r=clamp(Math.exp(-3.6+.55*(rnd()+rnd()+rnd()-1.5)*2),.012,.075);return{y:3.9+rnd()*3.7,a:rnd()*6.283,r,s:1+rnd()*.5};});
const drip=[[-2.3,.4],[1.65,.7],[-1.2,-1.2],[2.2,-1.1],[-.9,1.6],[3.0,.9],[-3.1,.3],[.1,2.3]].map(([x,z])=>({x,z,y:sieveY(Math.hypot(x,z))-.06,v:0,g:rnd(),w:.3+rnd()*1.2}));
const spl=[...Array(NS)].map(()=>({on:false,p:new THREE.Vector3(),v:new THREE.Vector3(),r:.02}));
function stepDrops(dt,t){let i=0;const wz=U.uWz.value;
 for(const d of wall){const r=d.y<wz+.15?0:d.r;const R=interp(pi,d.y)-d.r*.2;dm.position.set(Math.cos(d.a)*R,d.y,Math.sin(d.a)*R);dm.scale.set(r,r*d.s,r);dm.updateMatrix();drops.setMatrixAt(i++,dm.matrix);}
 for(const d of drip){const y0=sieveY(Math.hypot(d.x,d.z))-.05;if(d.v===0){d.g+=dt/d.w*(S.flow>.2?1.6:.22);if(d.g>1){d.v=.01;d.y=y0-.08;}}else{d.v+=dt*500;d.y-=d.v*dt;if(d.y<wz){d.v=0;d.g=0;d.w=.35+Math.random()*1.3;}}
  const g=clamp(d.g,0,1),r=.05+.06*g,fall=d.v>0;dm.position.set(d.x,fall?d.y:y0-.10*g,d.z);dm.scale.set(r*.9,fall?r*1.35:r*(1+1.3*g),r*.9);if(E>.05)dm.scale.setScalar(0);dm.updateMatrix();drops.setMatrixAt(i++,dm.matrix);}
 for(const s of spl){if(!s.on){if(S.flow>.6&&E<.05&&Math.random()<dt*1.1){s.on=true;const a=Math.random()*6.283,k=6+Math.random()*16;s.p.set(STREAM.x+Math.cos(a)*.5,7.9,STREAM.y+Math.sin(a)*.5);s.v.set(Math.cos(a)*k,28+Math.random()*34,Math.sin(a)*k);s.r=.014+Math.random()*Math.random()*.06;}}
  else{s.v.y-=500*dt*.55;s.p.addScaledVector(s.v,dt);if(s.p.y<(Math.hypot(s.p.x,s.p.z)<4.7?7.6:0.02))s.on=false;}
  dm.position.copy(s.p);dm.scale.setScalar(s.on?s.r:0);dm.updateMatrix();drops.setMatrixAt(i++,dm.matrix);}
 drops.instanceMatrix.needsUpdate=true;}
// 玻璃背面的高光
const outG=new THREE.LatheGeometry(P.outer.filter(p=>p[0]>.01).map(p=>new THREE.Vector2(...p)),160);
const inG=new THREE.LatheGeometry([...P.inner].reverse().filter(p=>p[1]>.9).map(p=>new THREE.Vector2(...p)),160);
add(sA2,outG,mat(VS,IN+`void main(){${HID}vec3 V=normalize(uCam-W),n=-normalize(N);if(dot(n,V)<0.||W.y<uWz)discard;float F=fres(dot(n,V),1.5);vec3 r=reflect(-V,n);gl_FragColor=vec4(F*min(lightsAt(W,r,.02),vec3(30.))*1.2+pow(1.-dot(n,V),6.)*vec3(.16,.18,.21),0.);}`,{side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}),0);
// ── 第三层：玻璃正面 + 杯外水柱 ──
const jet=add(sB,tubeG(150,48),mat(SV('6.6','27.',`float tw=a+y*.28-uT*1.5;float b=(.41+.014*(y-8.))*uFlow;b*=smoothstep(6.55,7.2,y);return b*(1.+.13*cos(2.*tw)+.05*sin(3.*a-(y+uT*40.)*1.1)+.05*sin((y+uT*44.)*1.5+a)+.03*sin((y+uT*42.)*3.1-2.*a)+.02*sin((y+uT*42.)*6.));`),SF,{side:THREE.FrontSide}),1);jet.material.side=THREE.DoubleSide;
const glassM=mat(VS,IN+`
 vec3 back(vec2 u){return texture2D(tA,clamp(u,.002,.998)).rgb;}
 void main(){vec2 su=gl_FragCoord.xy/uRes;float z=vz(W);if(zAt(su)<z-.03)discard;
  vec3 V=normalize(uCam-W),n=normalize(N);float nv=dot(n,V);if(nv<=0.)discard;
  // 手工玻璃的轻微起伏
  n=normalize(n+.012*(vec3(vn(W*1.3),vn(W*1.3+9.),vn(W*1.3+21.))-.5));nv=max(dot(n,V),.01);
  float F=fres(nv,1.5);vec3 r=reflect(-V,n);vec3 c=F*min(lightsAt(W,r,.015),vec3(40.));vec3 n3=mat3(viewMatrix)*n;
  vec3 nh=normalize(vec3(W.x,0,W.z));float ny=dot(nh,normalize(vec3(V.x,0,V.z)));
  float ro=length(W.xz),ri=Rin(W.y);float imp=sqrt(max(0.,1.-ny*ny))*ro;          // 视线到杯轴的距离
  vec3 T=vec3(0);bool tw=false;vec3 tp=vec3(0),td=vec3(0,1,0),tk=vec3(1);float mn=0.; // 追水只调用一次，D3D 编译才不会爆
  if(W.y<.80){ // 实心杯底：当一整块透镜追
   vec3 d=refract(-V,n,1./1.5),p=W+d*.02;vec3 th=vec3(1);
   for(int i=ZERO;i<36;i++){float f=max(max(length(p.xz)-Rout(p.y),.02-p.y),p.y-.84);
    if(f>0.){vec3 m;if(p.y<=.03)m=vec3(0,-1,0);else if(p.y>=.83)m=vec3(0,1,0);else{float s=(Rout(p.y+.04)-Rout(p.y-.04))/.08;m=normalize(vec3(p.x,-s*length(p.xz),p.z));}
     if(p.y<=.03){vec3 o=refract(d,-m,1.5);vec3 tb=tableAt(vec3(p.x,.03,p.z),vec3(0,-1,0));float G=fres(max(dot(d,m),.01),1./1.5);T+=th*(1.-G)*tb;th*=G;d=reflect(d,m);p.y=.05;continue;}
     if(p.y>=.83){tw=true;tk=th;tp=vec3(p.x,.90,p.z);td=normalize(vec3(d.x,max(d.y,.03)*1.1,d.z));break;}
     float G=fres(max(dot(d,m),.01),1./1.5);vec3 o=refract(d,-m,1.5);if(G<.999)T+=th*(1.-G)*env(p,o);th*=G;d=reflect(d,m);p+=d*.08-vec3(m.x,0,m.z)*.06;if(th.x<.04)break;continue;}
    p+=d*clamp(-f*.9,.04,1.);}
   float an=atan(W.z,W.x),nn=.35+.9*vn(vec3(an*3.,W.y*6.,2.));T+=vec3(.55,.61,.70)*nn*(exp(-pow((W.y-.62)/.045,2.))+.8*exp(-pow((W.y-.10)/.035,2.))+.35*exp(-pow((W.y-.34)/.05,2.)))+vec3(.022,.026,.032);
  }else{
   vec3 d=refract(-V,n,1./1.333);float th=clamp((ro-ri)/max(-dot(d,nh),.2),0.,1.2);vec3 p=W+refract(-V,n,1./1.5)*th;
   float wl=surf(p.xz);
   if(p.y<wl&&length(p.xz)<ri+.25){p.xz*=min(1.,(Rin(p.y)-.02)/length(p.xz));tw=true;tp=p;td=d;mn=1.-smoothstep(0.,.10,wl-p.y); // 弯月面亮线
   }else{
    float e=smoothstep(ri-.25,ro,imp);vec2 off=-n3.xy*(.004+.05*e*e);T=back(su+off);
    // 水汽：视线在杯内空气里走过的长度
    float L=2.*sqrt(max(0.,ri*ri-imp*imp));float hz=(1.-exp(-L*.040))*(1.-smoothstep(6.6,8.1,W.y))*uHeat*(1.-uE*.8);float w=.25+1.1*fbm(vec3(W.xy*.42+vec2(0.,-uT*.35),uT*.12));
    T=T*(1.-hz*.35)+vec3(.42,.45,.51)*hz*w;
    // 内壁挂的细雾珠
    vec2 q=vec2(atan(W.z,W.x)*ro,W.y)/.16;vec2 id=floor(q),f=fract(q)-.5-(vec2(h21(id),h21(id+4.))-.5)*.6;float h=h21(id+8.),rr=.05+.14*h21(id+2.),l=length(f);if(h<.13&&W.y<7.4){vec2 k=f/rr;float s=(1.-smoothstep(.8,1.,l/rr));vec3 b=back(su-k*.012)*.9;b+=vec3(.8,.85,.95)*(1.-smoothstep(0.,.25,length(k-vec2(.15,.45))))*.7;b*=1.-.55*smoothstep(.55,1.,l/rr)*step(k.y,.3);T=mix(T,b,s);}
    // 管壁：光在玻璃里被导向侧面，轮廓亮线+暗线
    float g=clamp((imp-ri)/(ro-ri),0.,1.);vec3 side=normalize(vec3(nh.x,.15,nh.z)*1.1-V*.5);vec3 lp=min(lightsAt(W,side,.5),vec3(6.));T=mix(T,T*.25+lp*.35+vec3(.05,.056,.066),smoothstep(0.,.5,g));
    // 内壁反射
    vec3 ni=normalize(n*vec3(1,.3,1));T+=.014*min(lightsAt(W,reflect(-V,normalize(-ni+V*1.2)),.04),vec3(14.));}
   if(W.y>7.62){float k=smoothstep(7.62,7.8,W.y);vec3 R2=refract(-V,n,.66);T=mix(T,T*.55+min(lightsAt(W,normalize(R2+n*-.6),.12),vec3(7.))*.25+vec3(.03,.034,.04),k*.75);}
  }
  if(tw)T+=tk*traceWater(tp,td)+mn*vec3(.25,.27,.31)*(.5+vn(vec3(tp.xz*9.,uT)));
  c+=(1.-F)*T;c=mix(c,F*vec3(.5,.7,1.)+c*.12,uGhost);gl_FragColor=vec4(min(c,vec3(40.)),coc(z));}`);
const glass=add(sB,outG,glassM,2);
// ── 后期：景深 + 光晕 + 色调 ──
const PV=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,pm=(f,u={})=>new THREE.ShaderMaterial({vertexShader:PV,fragmentShader:`precision highp float;varying vec2 v;uniform vec2 uRes;`+f,depthTest:false,depthWrite:false,uniforms:{uRes:U.uRes,...u}});
const dofM=pm(`uniform sampler2D a;void main(){vec4 c=texture2D(a,v);vec3 s=c.rgb;float w=1.,mx=MAXR*uRes.y;float h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;
 for(int i=0;i<TAPS;i++){float q=sqrt((float(i)+.5)/float(TAPS)),t=float(i)*2.39996+h;vec2 o=vec2(cos(t),sin(t))*q*mx;vec4 x=texture2D(a,v+o/uRes);float k=smoothstep(-1.,1.,min(x.a*uRes.y,mx)-q*mx)/max(1.,x.a*uRes.y*x.a*uRes.y*.10);k=min(k,1.);s+=min(x.rgb,vec3(14.))*k;w+=k;}
 float self=clamp(c.a*uRes.y-.5,0.,1.);vec3 b=s/w;gl_FragColor=vec4(mix(w>1.02?mix(c.rgb,b,clamp((w-1.)*.35,0.,1.)):c.rgb,b,self),1.);}`.replaceAll('TAPS',Q.has('lite')?'20':'44').replace('MAXR','.016'),{a:{value:null}});
const brM=pm(`uniform sampler2D a;void main(){vec3 c=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=min(texture2D(a,v+vec2(x,y)*1.33/uRes).rgb,vec3(4.5));c/=9.;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.55,1.6,l),1.);}`,{a:{value:null}});
const blM=pm(`uniform sampler2D a;uniform vec2 d;void main(){vec3 c=vec3(0);float w=0.;for(int i=-7;i<8;i++){float k=exp(-float(i*i)/20.);c+=texture2D(a,v+d*float(i)).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,{a:{value:null},d:{value:new THREE.Vector2()}});
const outM=pm(`uniform sampler2D a,b1,b2;uniform float t,k,ex;vec3 neu(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,np=1.-d*d/(p+d-.76);c*=np/p;float g=1.-1./(.15*(p-np)+1.);return mix(c,vec3(np),g);}
 void main(){vec3 c=texture2D(a,v).rgb*k+texture2D(b1,v).rgb*.10+texture2D(b2,v).rgb*.09;c*=ex;vec2 q=v-.5;c*=1.-dot(q,q)*.55;c=neu(c);c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));float n=fract(sin(dot(gl_FragCoord.xy+fract(t)*91.,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)*.014;gl_FragColor=vec4(c,1.);}`,{a:{value:null},b1:{value:null},b2:{value:null},t:{value:0},k:{value:1},ex:{value:1.12}});
let RT={};const mkRT=(w,h,o)=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,...o});
const cam=new THREE.PerspectiveCamera(14.25,16/9,10,320),ctl=new OrbitControls(cam,canvas);
const HOME={p:new THREE.Vector3(-1.7,17.4,60),t:new THREE.Vector3(-1.7,7.25,0)};
Object.assign(ctl,{enableDamping:true,dampingFactor:.06,enablePan:false,minDistance:26,maxDistance:130,minPolarAngle:.35,maxPolarAngle:1.53,rotateSpeed:.55,zoomSpeed:.7});
let scale=1,fit=1;
function size(){const w=innerWidth,h=innerHeight,d=(Q.has('still')?+(Q.get('dpr')||1):Math.min(devicePixelRatio||1,2))*scale;R.setPixelRatio(d);R.setSize(w,h,false);const W=Math.max(2,Math.floor(w*d)),H=Math.max(2,Math.floor(h*d));
 Object.values(RT).forEach(t=>t.dispose());const dt=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);
 RT={A:mkRT(W,H,{samples:4,depthTexture:dt}),A2:mkRT(W,H,{samples:4}),B:mkRT(W,H,{samples:4}),D:mkRT(W,H,{depthBuffer:false})};for(const[i,k]of[['p',4],['q',4],['r',12],['s',12]])RT[i]=mkRT(Math.max(2,W/k|0),Math.max(2,H/k|0),{depthBuffer:false});
 U.uRes.value.set(W,H);U.tDepth.value=dt;cam.aspect=w/h;const need=w/h<1.25?1.25/(w/h):1;if(need!==fit){const k=need/fit;cam.position.sub(ctl.target).multiplyScalar(Math.min(k,2.2)).add(ctl.target);fit=need;ctl.maxDistance=130*Math.min(need,2);}cam.updateProjectionMatrix();}
function home(){fit=1;cam.position.copy(HOME.p);ctl.target.copy(HOME.t);if(innerWidth/innerHeight<1.25)ctl.target.x=-.1;size();}
// ── 状态 ──
const S={pour:true,loop:true,flow:1,temp:93,level:P.water,tea:.05,steep:0,under:1,headV:0,tailV:0,wire:false,ex:false,sound:false},MAXL=4.72;let E=0,kE=0,tSim=3;
U.uHead.value=0;U.uTail.value=99;
function pour(on){S.pour=on;if(on){if(S.level>=MAXL-.02&&!S.loop){toast('杯子满了，先倒空');S.pour=false;}else if(U.uTail.value<50||U.uHead.value>20){U.uHead.value=26;S.headV=0;U.uTail.value=99;}}else{U.uTail.value=Math.min(U.uTail.value,26);S.tailV=0;}ui();}
function restart(){S.loop=false;S.level=1.0;S.temp=30;S.tea=0;S.steep=0;S.under=0;S.flow=0;U.uHead.value=40;S.pour=false;pour(true);toast('从空杯倒起');}
function wallpaper(){Object.assign(S,{loop:true,level:P.water,temp:93,tea:.05,steep:0,under:1,flow:1,pour:true});U.uHead.value=0;U.uTail.value=99;S.ex=false;kE=E=0;if(S.wire)setWire(false);home();ui();}
let tt0=0;function toast(s){$('toast').textContent=s;$('toast').classList.add('on');clearTimeout(tt0);tt0=setTimeout(()=>$('toast').classList.remove('on'),1900);}
function sim(dt){tSim+=dt;
 // 水柱头尾按自由落体走
 if(S.pour){S.headV+=420*dt;U.uHead.value=Math.max(0,U.uHead.value-(70+S.headV)*dt);}else{S.tailV+=420*dt;U.uTail.value=Math.max(-5,U.uTail.value-(70+S.tailV)*dt);}
 const hit=S.pour?U.uHead.value<8:U.uTail.value>8;S.flow=clamp(S.flow+(hit?dt*6:-dt*5),0,1);
 S.under=clamp(S.under+(S.flow>.5?dt*2.2:-dt*1.1),0,1);
 if(!S.loop){if(S.under>.3&&E<.05&&S.level<MAXL){const r=interp(pi,S.level);S.level+=dt*S.under*13/(Math.PI*r*r);S.temp=lerp(S.temp,95,1-Math.exp(-dt*1.2));}if(S.level>=MAXL&&S.pour){pour(false);toast('满了，自动停水');}
  if(S.flow<.1)S.temp=22+(S.temp-22)*Math.exp(-dt/95);if(S.level>1.3){S.steep+=dt;S.tea=clamp(S.tea+dt*.016*Math.pow(S.temp/95,3),0,1);}}
 kE=clamp(kE+(S.ex?dt*.9:-dt*1.1),0,1);const e0=E;E=kE*kE*(3-2*kE);if(E!==e0){const k=(1+.9*E)/(1+.9*e0);cam.position.sub(ctl.target).multiplyScalar(k).add(ctl.target);const y=(E-e0)*3.4;cam.position.y+=y;ctl.target.y+=y;}
 const heat=clamp((S.temp-34)/58,0,1);U.uT.value=tSim;U.uWz.value=S.level;U.uTea.value=S.tea;U.uHeat.value=.15+.85*heat;U.uBub.value=S.under;U.uUnder.value=S.under;U.uE.value=E;
 sieve.position.y=E*4.6;sieve.userData.net.material.uniforms.uOff.value.copy(sieve.position);cloth.position.set(-E*3.2,0,-E*1.5);under.visible=S.under>.03&&E<.02;jet.visible=E<.6&&(S.pour||U.uTail.value>6.6);U.uFlow.value=jet.visible?(S.pour?1:clamp((U.uTail.value-4)/8,.25,1))*(1-E):0;
 steamM.uniforms.uS.value=1-E*.85;const steps=dt>.02?2:1;for(let i=0;i<steps;i++)fl.step(dt/steps,tSim,heat*(.55+.45*S.flow),S.flow);steamM.uniforms.dye.value=fl.dye;stepDrops(dt,tSim);}
function draw(){
 cam.updateMatrixWorld();U.uCam.value.copy(cam.position);U.uVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 const f=new THREE.Vector3(0,8,2.5);U.uFocus.value=f.applyMatrix4(cam.matrixWorldInverse).z*-1;U.uCocK.value=1.35/(2*2*U.uFocus.value*Math.tan(cam.fov*Math.PI/360))*(1-E)*(S.wire?0:1);
 steam.rotation.y=Math.atan2(cam.position.x,cam.position.z);
 R.setClearColor(0x000000,0);R.setRenderTarget(RT.A);R.clear();R.render(sA,cam);
 U.tA.value=RT.A.texture;R.setRenderTarget(RT.A2);R.clear();full(copyM,RT.A2);R.setRenderTarget(RT.A2);R.render(sA2,cam);
 U.tA.value=RT.A2.texture;R.setRenderTarget(RT.B);R.clear();full(copyM,RT.B);R.setRenderTarget(RT.B);R.render(sB,cam);
 const p=(m,t,o)=>{for(const k in o)m.uniforms[k].value=o[k];full(m,t);};
 if(Q.has('dbg')){p(outM,null,{a:RT[Q.get('dbg')].texture,b1:null,b2:null,t:0,k:1});return;}
 p(dofM,RT.D,{a:RT.B.texture});p(brM,RT.p,{a:RT.D.texture});const x=new THREE.Vector2(1/RT.p.width,0),y=new THREE.Vector2(0,1/RT.p.height);p(blM,RT.q,{a:RT.p.texture,d:x});p(blM,RT.p,{a:RT.q.texture,d:y});
 const X=new THREE.Vector2(1/RT.r.width,0),Y=new THREE.Vector2(0,1/RT.r.height);p(blM,RT.r,{a:RT.p.texture,d:X});p(blM,RT.s,{a:RT.r.texture,d:Y});
 p(outM,null,{a:RT.D.texture,b1:RT.p.texture,b2:RT.s.texture,t:tSim,k:S.wire?.10:1});
 if(S.wire){R.setRenderTarget(null);wireSync();R.render(sW,cam);}}
// ── 网格视图 ──
let wires=null;function setWire(on){S.wire=on;if(on&&!wires){wires=[];const wm=(c,o)=>new THREE.LineBasicMaterial({color:c,transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false});
  const mk=(g,c,o,par,ex)=>{const w=new THREE.LineSegments(new THREE.WireframeGeometry(g),wm(c,o));w.frustumCulled=false;if(ex)w.material.onBeforeCompile=s=>{s.uniforms.uE=U.uE;s.uniforms.uT=U.uT;s.uniforms.uUnderL=U.uUnderL;};sW.add(w);wires.push([w,par]);return w;};
  sieve.children.forEach(q=>mk(q.geometry,0x9fb4d6,q===sieve.userData.net?.17:.26,sieve));mk(outG,0x7fd0ff,.16,null);mk(inG,0x4fa0e0,.10,null);mk(cloth.geometry,0x5f7fc8,.16,cloth);
  const g=leaf.geometry,p=g.attributes.position.array,a=g.attributes.anc.array,ix=g.index.array,e=[],b=[],seen=new Set();for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){const u=ix[i+k],w=ix[i+(k+1)%3],lo=Math.min(u,w),hi=Math.max(u,w),key=lo*65536+hi;if(seen.has(key))continue;seen.add(key);for(const q of[u,w]){e.push(p[q*3],p[q*3+1],p[q*3+2]);b.push(a[q*4],a[q*4+1],a[q*4+2],a[q*4+3]);}}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(e,3));lg.setAttribute('anc',new THREE.Float32BufferAttribute(b,4));const lm=new THREE.ShaderMaterial({vertexShader:'attribute vec4 anc;'+LEAFV+'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(explode(position,anc),1.);}',fragmentShader:'void main(){gl_FragColor=vec4(.45,1.,.35,.10);}',transparent:true,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false,uniforms:{uE:U.uE,uT:U.uT,uUnderL:U.uUnderL}});const l=new THREE.LineSegments(lg,lm);l.frustumCulled=false;sW.add(l);}ui();}
function wireSync(){for(const[w,p]of wires)if(p)w.position.copy(p.position);}
// ── 拆开时的标签 ──
const nLeaf=new Set(Array.from({length:leaf.geometry.attributes.anc.count},(_,i)=>leaf.geometry.attributes.anc.array[i*4+3])).size;
const LB=[['薄荷叶',`${nLeaf} 片，锯齿和叶脉都是算出来的`,()=>[6.3,17,0]],['滤网','丝距 1.05 mm，编织网',()=>[4.5,SZ+E*4.6-.8,0]],['玻璃杯','口径 96 mm，壁厚约 3 mm',()=>[4.6,6.2,0]],['热水',()=>`水深 ${((S.level-.84)*10).toFixed(0)} mm，${S.temp.toFixed(0)} ℃`,()=>[interp(pi,S.level)-.1,S.level-.5,0]]].map(([a,b,p])=>{const d=document.createElement('div');d.className='lb';d.innerHTML='<b></b><span></span>';d.firstChild.textContent=a;$('labels').append(d);return{d,b,p};});
function labels(){const o=S.ex?clamp((E-.7)/.3,0,1):0;$('labels').style.opacity=o;if(!o)return;const v=new THREE.Vector3();for(const l of LB){v.set(...l.p()).project(cam);l.d.style.transform=`translate(${((v.x+1)/2*innerWidth).toFixed(1)}px,${((1-v.y)/2*innerHeight).toFixed(1)}px)`;const t=typeof l.b==='function'?l.b():l.b;if(l.d.lastChild.textContent!==t)l.d.lastChild.textContent=t;}}
// ── 声音：噪声水流 + 气泡共振 ──
let au=null;function sound(on){S.sound=on;if(on&&!au){const A=new AudioContext(),b=A.createBuffer(1,A.sampleRate*3,A.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.86+(Math.random()*2-1)*.14;d[i]=l*2.2;}const s=A.createBufferSource();s.buffer=b;s.loop=true;const f=A.createBiquadFilter();f.type='bandpass';f.Q.value=.7;const g=A.createGain(),m=A.createGain();g.gain.value=0;m.gain.value=0;s.connect(f).connect(g).connect(m).connect(A.destination);s.start();au={A,f,g,m,n:0};}if(au){au.A.resume();au.m.gain.setTargetAtTime(on?.8:0,au.A.currentTime,.1);}ui();}
function audio(dt){if(!au||!S.sound)return;const t=au.A.currentTime,k=(S.level-1)/3.7;au.g.gain.setTargetAtTime(S.under*.22,t,.08);au.f.frequency.setTargetAtTime(700+900*k,t,.1);au.n-=dt;if(au.n<0&&S.under>.2){au.n=.012+Math.random()*.05;const o=au.A.createOscillator(),g=au.A.createGain(),f=500+Math.random()*1700+500*k;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.35,t+.05);g.gain.setValueAtTime(.035*Math.random()*S.under,t);g.gain.exponentialRampToValueAtTime(1e-4,t+.07);o.connect(g).connect(au.m);o.start(t);o.stop(t+.08);}}
// ── 界面 ──
function ui(){const p=(i,v)=>$(i).setAttribute('aria-pressed',v);p('bPour',S.pour);$('bPour').textContent=S.pour?'停水':'倒水';p('bEx',S.ex);$('bEx').textContent=S.ex?'装回去':'拆开';p('bWire',S.wire);p('bSnd',S.sound);}
$('bPour').onclick=()=>{if(S.pour)S.loop=false;pour(!S.pour);};$('bNew').onclick=restart;$('bEx').onclick=()=>{S.ex=!S.ex;ui();};$('bWire').onclick=()=>setWire(!S.wire);$('bSnd').onclick=()=>sound(!S.sound);$('bHome').onclick=wallpaper;
const hide=()=>{document.body.classList.toggle('bare');};$('bHide').onclick=()=>{hide();};
addEventListener('keydown',e=>{if(e.target.tagName==='BUTTON'&&e.key===' ')return;const k=e.key.toLowerCase();if(k==='h')hide();else if(k===' '){e.preventDefault();$('bPour').click();}else if(k==='e')$('bEx').click();else if(k==='g')$('bWire').click();else if(k==='f'&&document.documentElement.requestFullscreen)(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});});
let idle=0;const wake=()=>{idle=0;document.body.classList.remove('idle');};['pointermove','pointerdown','keydown','touchstart'].forEach(e=>addEventListener(e,wake,{passive:true}));
canvas.addEventListener('dblclick',()=>document.body.classList.remove('bare'));
// 鼠标/手指划过蒸汽：把速度灌进流体
const ray=new THREE.Raycaster(),pl=new THREE.Plane(),hitP=new THREE.Vector3();let last=null;
canvas.addEventListener('pointermove',e=>{const n=new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(n,cam);const a=steam.rotation.y;pl.set(new THREE.Vector3(Math.sin(a),0,Math.cos(a)),0);if(!ray.ray.intersectPlane(pl,hitP))return;const x=hitP.x*Math.cos(a)-hitP.z*Math.sin(a),y=hitP.y-Y0,t=performance.now();
 if(last&&t-last.t<120&&!e.buttons){const d=Math.max(8,t-last.t)/1000;fl.mp.set(x/DOM[0]+.5,y/DOM[1]);fl.mv.add(new THREE.Vector2(clamp((x-last.x)/d,-90,90),clamp((y-last.y)/d,-90,90)).multiplyScalar(.5)).clampLength(0,90);}last={x,y,t};});
addEventListener('resize',size);R.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('err').hidden=false;});
// ── 主循环：帧率不够自动降内部分辨率 ──
home();ui();R.setClearColor(0,0);
for(const k of['v','p','d'])for(const t of fl[k]){R.setRenderTarget(t);R.clear();}
const warm=Q.has('warm')?+Q.get('warm'):260;for(let i=0;i<warm;i++)fl.step(.02,i*.02-warm*.02+tSim,1,1);
let t0=performance.now(),acc=0,cnt=0,hudT=0,good=0;
function frame(now){const ms=now-t0;t0=now;const dt=Math.min(ms/1000,.05);if(dt>0){ctl.update();sim(dt);draw();labels();audio(dt);}
 idle+=dt;if(idle>4)document.body.classList.add('idle');
 if(!document.hidden&&ms<400){acc+=ms;cnt++;if(cnt>=40){const a=acc/cnt;if(a>25&&scale>.45){scale=Math.max(.45,scale*(a>45?.7:.85));good=0;size();}else if(a<17.5&&scale<1){if(++good>12){good=0;scale=Math.min(1,scale*1.12);size();}}acc=cnt=0;}}
 hudT-=dt;if(hudT<0){hudT=.25;$('temp').textContent=S.temp.toFixed(0);$('lvl').textContent=((S.level-.84)*10).toFixed(0);$('steep').textContent=S.loop?'循环':`${(S.steep/60|0)}:${String(S.steep%60|0).padStart(2,'0')}`;}
 requestAnimationFrame(frame);}
window.__tea={S,sim,draw,cam,ctl,fl,setWire,restart,pour,U,size,labels};
R.debug.onShaderError=(g,p,v,f)=>{$('err').textContent='着色器编译失败：'+(g.getShaderInfoLog(f)||g.getShaderInfoLog(v)||g.getProgramInfoLog(p)||'').slice(0,400);$('err').hidden=false;};
if(Q.has('still')){$('load').remove();window.__ready=true;}else requestAnimationFrame(t=>{t0=t;frame(t+16);$('load').remove();});
