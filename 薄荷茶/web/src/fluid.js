// 二维不可压缩流体（GPU）：给蒸汽用。思路同 Stam Stable Fluids：对流 → 受力 → 涡量增强 → 压力投影
import * as THREE from 'three';
const V=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const H=`precision highp float;precision highp sampler2D;varying vec2 v;uniform vec2 px,dom;uniform float dt,uT;`;
export class Fluid{
 constructor(r,w,h,dw,dh,dom){this.r=r;this.dom=dom;
  const mk=(a,b)=>new THREE.WebGLRenderTarget(a,b,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping});
  this.v=[mk(w,h),mk(w,h)];this.p=[mk(w,h),mk(w,h)];this.d=[mk(dw,dh),mk(dw,dh)];this.c=mk(w,h);
  const g=new THREE.PlaneGeometry(2,2),cam=new THREE.Camera(),sc=new THREE.Scene(),q=new THREE.Mesh(g);q.frustumCulled=false;sc.add(q);
  this.run=(m,t)=>{q.material=m;r.setRenderTarget(t);r.render(sc,cam);};
  const px=new THREE.Vector2(1/w,1/h),M=(f,u)=>new THREE.ShaderMaterial({vertexShader:V,fragmentShader:H+f,depthTest:false,depthWrite:false,uniforms:{px:{value:px},dom:{value:new THREE.Vector2(...dom)},dt:{value:.016},uT:{value:0},...Object.fromEntries(Object.entries(u).map(([k,x])=>[k,{value:x}]))}});
  this.adv=M(`uniform sampler2D a,b;uniform float k;void main(){vec2 m=v-.5*dt*texture2D(a,v).xy/dom;vec2 q=v-dt*texture2D(a,m).xy/dom;vec2 e=smoothstep(vec2(0),vec2(.05),v)*smoothstep(vec2(0),vec2(.05,.12),1.-v);float s=e.x*max(e.y,step(v.y,.5));gl_FragColor=texture2D(b,q)*k*mix(.90,1.,s);}`,{a:null,b:null,k:1});
  this.curl=M(`uniform sampler2D a;void main(){float l=texture2D(a,v-vec2(px.x,0)).y,r=texture2D(a,v+vec2(px.x,0)).y,b=texture2D(a,v-vec2(0,px.y)).x,t=texture2D(a,v+vec2(0,px.y)).x;gl_FragColor=vec4(r-l-t+b);}`,{a:null});
  this.force=M(`uniform sampler2D a,c,d;uniform vec4 mo;uniform vec2 mv;uniform float vort,amt,flow;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){vec2 u=texture2D(a,v).xy;float q=texture2D(d,v).x;vec2 X=vec2((v.x-.5)*dom.x,v.y*dom.y);
    float l=abs(texture2D(c,v-vec2(px.x,0)).x),r=abs(texture2D(c,v+vec2(px.x,0)).x),b=abs(texture2D(c,v-vec2(0,px.y)).x),t=abs(texture2D(c,v+vec2(0,px.y)).x),w=texture2D(c,v).x;
    vec2 g=vec2(r-l,t-b);g/=length(g)+1e-3;u+=dt*vort*w*vec2(g.y,-g.x);
    u.y+=dt*78.*min(q,1.6);
    u.x+=dt*(n(vec2(X.x*.22,X.y*.20-uT*.9))-.5)*52.*smoothstep(0.,.25,q);u.x+=dt*(n(vec2(X.x*.7+9.,X.y*.6-uT*1.7))-.5)*60.*smoothstep(0.,.25,q);
    float sx=(X.x-.45)/.7;u.y-=dt*flow*14.*exp(-sx*sx)*step(0.,u.y+14.);u.x+=dt*flow*9.*sx*exp(-sx*sx*.5);
    vec2 m=(v-mo.xy)*dom;u+=mv*exp(-dot(m,m)/2.6)*.55;
    if(v.y<.02)u.y=max(u.y,0.);float s=length(u);u*=min(1.,70./max(s,1e-3));gl_FragColor=vec4(u,0,1);}`,{a:null,c:null,d:null,mo:new THREE.Vector4(9,9,0,0),mv:new THREE.Vector2(),vort:9,amt:1,flow:1});
  this.div=M(`uniform sampler2D a;void main(){float l=texture2D(a,v-vec2(px.x,0)).x,r=texture2D(a,v+vec2(px.x,0)).x,b=texture2D(a,v-vec2(0,px.y)).y,t=texture2D(a,v+vec2(0,px.y)).y;if(v.y-px.y<0.)b=-texture2D(a,v).y;gl_FragColor=vec4(.5*(r-l+t-b));}`,{a:null});
  this.jac=M(`uniform sampler2D a,c;void main(){vec2 X=vec2(px.x,0),Y=vec2(0,px.y);float l=v.x<px.x?0.:texture2D(a,v-X).x,r=v.x>1.-px.x?0.:texture2D(a,v+X).x,t=v.y>1.-px.y?0.:texture2D(a,v+Y).x,b=texture2D(a,v-Y).x;gl_FragColor=vec4((l+r+b+t-texture2D(c,v).x)*.25);}`,{a:null,c:null});
  this.grad=M(`uniform sampler2D a,c;void main(){vec2 X=vec2(px.x,0),Y=vec2(0,px.y);gl_FragColor=vec4(texture2D(a,v).xy-.5*vec2(texture2D(c,v+X).x-texture2D(c,v-X).x,texture2D(c,v+Y).x-texture2D(c,v-Y).x),0,1);}`,{a:null,c:null});
  this.emit=M(`uniform sampler2D a;uniform float amt;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){vec2 X=vec2((v.x-.5)*dom.x,v.y*dom.y);float q=texture2D(a,v).x;
    float e=exp(-pow(abs(X.x+.3)/3.5,4.))*exp(-pow(X.y/.9,2.));float g=smoothstep(.34,.78,n(vec2(X.x*.62+uT*.35,uT*1.15)))*.8+smoothstep(.45,.85,n(vec2(X.x*1.7-uT*.5,uT*2.3+40.)))*.5;
    q*=1.-clamp(dt*7.*smoothstep(4.2,5.4,abs(X.x))*(1.-smoothstep(.2,3.4,X.y)),0.,.9);q+=dt*9.*amt*e*g*max(0.,1.35-q);gl_FragColor=vec4(q,0,0,1);}`,{a:null,amt:1});
  this.mv=new THREE.Vector2();this.mp=new THREE.Vector2(9,9);}
 swap(k){this[k].reverse();}
 step(dt,t,amt,flow){
  const s=(m,o)=>{m.uniforms.dt.value=dt;m.uniforms.uT.value=t;for(const k in o){const u=m.uniforms[k];u.value=o[k];}return m;},T=k=>this[k][0].texture;
  this.run(s(this.adv,{a:T('v'),b:T('v'),k:Math.exp(-.25*dt)}),this.v[1]);this.swap('v');
  this.run(s(this.curl,{a:T('v')}),this.c);
  this.force.uniforms.mo.value.set(this.mp.x,this.mp.y,0,0);this.force.uniforms.mv.value.copy(this.mv);this.mv.set(0,0);
  this.run(s(this.force,{a:T('v'),c:this.c.texture,d:T('d'),flow}),this.v[1]);this.swap('v');
  this.run(s(this.div,{a:T('v')}),this.c);
  for(let i=0;i<26;i++){this.run(s(this.jac,{a:T('p'),c:this.c.texture}),this.p[1]);this.swap('p');}
  this.run(s(this.grad,{a:T('v'),c:T('p')}),this.v[1]);this.swap('v');
  this.run(s(this.adv,{a:T('v'),b:T('d'),k:Math.exp(-.26*dt)}),this.d[1]);this.swap('d');
  this.run(s(this.emit,{a:T('d'),amt}),this.d[1]);this.swap('d');}
 get dye(){return this.d[0].texture;}
}
