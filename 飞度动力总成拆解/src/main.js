import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {views,groups,modes,parse,icon,rng,spec,color,cM,cE,cP,cR,cN,$,all,act,on,clamp,mix} from './ui.js';
const TAU=Math.PI*2,rad=Math.PI/180,wrap=(a,n)=>((a%n)+n)%n;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const mm=(x,y,z)=>V(x*.001,y*.001,z*.001);
const hub=$('viewer'),canvas=$('stage'), bar=$('busy');
let ren,scene,cam,nav,world,model,fog,plane,clock=0,fr=0,parts=[],nodes=[],selected=null,solo=null,hidden=new Set(),section='core',visible=parse('core'),W,H,box,mode=2,sim={},playing=true,tags=true,flow=true,axis='',flip=1,explode=0,cover=0,cut=.5,lock=0,e=.71,t=.12,fan=0,soc=65,v=45,pedal=37,brake=0,assist=0,animRate=1,show=true,tween=null,proj=new T.Vector3(),spin=0,refresh=true,dirtyFlow=true,isMovie=false;
const bnd=new T.Box3(),tmp=new T.Box3(),q=new T.Quaternion(),dir=V(),rx=V(1,0,0),rz=V(0,0,1),ray=new T.Raycaster();
const axle=89/26,drv=54/22,direct=33/41;
const small=()=>W<595;
const signal=a=>document.documentElement.style.setProperty('--accent',a);
function start(){
 ren=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
 ren.setClearColor(0x000000,0);ren.outputColorSpace=T.SRGBColorSpace;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.13;
 scene=new T.Scene();cam=new T.PerspectiveCamera(33,1,.004,60);cam.up.set(0,0,1);cam.position.set(.8,-1.7,.99);
 nav=new OrbitControls(cam,canvas);nav.enableDamping=true;nav.dampingFactor=.14;nav.zoomSpeed=1.1;nav.minDistance=.025;nav.maxDistance=12;nav.autoRotateSpeed=1.05;nav.screenSpacePanning=true;nav.addEventListener('start',()=>{tween=null;if(nav.autoRotate){nav.autoRotate=false;act($('orbit'),false)}});
 nav.addEventListener('change',()=>{refresh=true});
 plane=new T.Plane(V(-1,0,0),.1);
 const gen=new T.PMREMGenerator(ren);const room=new RoomEnvironment();scene.environment=gen.fromScene(room,.034).texture;gen.dispose();room.dispose();
 scene.add(new T.HemisphereLight(0xdef4ff,0x70869c,1.12));
 for(let [x,y,z,col,brightness] of [[-1.7,-2,3,0xfff5e3,2.06],[2.7,-1.65,1.4,0xcbe9ff,1.55],[-1.6,2.4,1.8,0xacd7ff,2.37],[.3,.2,-2,0x90abcd,.45]]){
  let l=new T.DirectionalLight(col,brightness);l.position.set(x,y,z);scene.add(l)
 }
 world=new T.Group();world.rotation.x=Math.PI/2;scene.add(world);
 const raw=atob($('binary').textContent.trim());$('binary').remove();let arr=new Uint8Array(raw.length);for(let i=0;i<arr.length;i++)arr[i]=raw.charCodeAt(i);
 const file=gunzipSync(arr);
 new GLTFLoader().parse(file.buffer,'',g=>{try{setup(g.scene)}catch(err){fail(err)}},fail);
}
function setup(root){
 model=root;world.add(root);
 for(const o of root.children){
  const d=o.userData;
  if(!d.unit)continue;
  const p={ob:o,g:d.unit,id:d.code,name:d.label,k:d.motion,h:d.cover,sep:mm(...d.sep),base:d.pivot?mm(...d.pivot):V(o.position.x,-o.position.z,o.position.y),m:[],tint:false,last:-1};
  parts.push(p);
  o.traverse(m=>{
   if(!m.isMesh)return;
   m.part=p;let a=m.material;
   a.side=T.DoubleSide;a.envMapIntensity=.85;a.roughness=clamp(a.roughness,.25,.69);
   if(d.cover===3){m.material=new T.MeshBasicMaterial({transparent:true,opacity:.33,side:T.DoubleSide,depthWrite:false});m.renderOrder=2}
   else if(d.cover){m.material=a.clone();m.renderOrder=1}
   p.m.push(m);nodes.push(m);
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
  });
 }
 parts.sort((a,b)=>a.id-b.id);
 calc();initUI();resize(false);initFlows();setMode(2);setView('core',true);tick(0);bar.hidden=true;
 new ResizeObserver(()=>resize(true)).observe(hub);
 // Public, deterministic controls for the mobile movie and verification.
 window.fitLab={get state(){return {mode,section,sim,v,soc,parts:parts.length,e,t,lock,visible:parts.filter(p=>p.ob.visible).length,tri:ren.info.render.triangles}},setMode,setView,render:movie,view:()=>[cam.position.toArray(),nav.target.toArray()],select:n=>pick(parts[n]),partInfo:()=>parts.map(p=>[p.name,p.g,p.ob.visible,p.ob.position.toArray()])};
 requestAnimationFrame(loop)
}
function fail(e){console.error(e);bar.textContent='载入失败，请在支持 WebGL 2 的浏览器中打开完整文件。 '+e.message}
function resize(refit){
 const w=hub.clientWidth,h=hub.clientHeight;if(!w||!h||W===w&&H===h)return;
 W=w;H=h;ren.setPixelRatio(Math.min(window.devicePixelRatio,1.75,Math.sqrt(2050000/(W*H))));ren.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();if(refit&&box)fit(false,true);refresh=true;
}
function pose(){
 const ctr=-t*axle,free=-e/direct;
 const angles={eng:e,gen:-e*56/35,cam:e*.5,drv:-ctr*drv,ctr,out:t,free,fan,pressure:ctr};
 for(const p of parts){
  const obj=p.ob,k=p.k;if(!obj.visible)continue;
  let {x,y,z}=p.base,r=0,sc=1;
  if(k){
   if(k in angles){r=angles[k];if(k==='pressure')x-=lock*.0062}
   else if(k.startsWith('plate')){const i=+k.slice(5);r=i%2?ctr:free;x-=i*.00082*lock}
   else if(k.startsWith('ln')){
    let ch=DATA.chain,a=wrap(+k.slice(2)+e*17/TAU,ch.length),i=Math.floor(a),j=(i+1)%ch.length;
    y=mix(ch[i][0],ch[j][0],a-i)*.001;z=mix(ch[i][1],ch[j][1],a-i)*.001
   }else{
    const i=+k[3],a=e-[0,3*Math.PI,Math.PI,2*Math.PI][i],o=44.7*Math.sin(a),zz=44.7*Math.cos(a),len=Math.sqrt(135*135-o*o),deg=wrap(a/rad,720);
    if(k.startsWith('pis'))z+=(zz+len)*.001;
    else if(k.startsWith('rod')){y-=o*.001;z+=zz*.001;r=-Math.asin(o/135)}
    else if(k.startsWith('gas')){
     sc=Math.max(.01,(181-zz-len)/32);
     const m=p.m[0].material;m.color.set([0x5ccaff,0xab86ed,0xff641d,0xaebdce][Math.floor(deg/180)]);m.opacity=sim.rpm?(deg>=360&&deg<540?.75-(deg-360)/350:.28):.025
    }else{
     const j=+k[4],u=deg-(j?500:0),w=j?219:236,lift=u>0&&u<w?8.2*Math.sin(Math.PI*u/w)**2:0;
     if(k.startsWith('val')){z-=.001*lift;y-=(j?1:-1)*lift*.000465}
     else sc=1-lift/21
    }
   }
   obj.rotation.set(r,0,0);obj.scale.set(1,sc,1)
  }
  const f=explode/100,b=p.h===1?Math.min(1,f*1.7):f;
  obj.position.set(x+p.sep.x*b,z+p.sep.z*b,-y-p.sep.y*b)
 }
}
function updateVisible(){
 for(const p of parts){
  const a=p.h===1&&!solo?cover*.01:1;
  const coax=section==="dual"&&(p.name.startsWith("发电机长轴")||p.name.startsWith("驱动电机空心轴"));
  p.ob.visible=solo?p===solo:(visible.has(p.g)||coax)&&!hidden.has(p.id)&&a>.001&&!(p.h===3&&(explode>1||cover>50));
  if(p.h===1&&(a!==p.last||p===selected)){
   for(const m of p.m){
    for(const c of [m.material,m.before])if(c){c.transparent=a<1;c.depthWrite=a===1;c.opacity=a;c.side=a<1?T.FrontSide:T.DoubleSide;c.needsUpdate=true}
   }p.last=a
  }
 }
 pose();bounds();clipping();dirtyFlow=refresh=true;uiNav()
}
function bounds(){
 model.updateWorldMatrix(true,true);bnd.makeEmpty();
 for(const p of parts)if(p.ob.visible&&p.h!==3)for(const m of p.m)bnd.union(tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
 if(bnd.isEmpty())bnd.set(mm(-350,-400,200),mm(350,50,750));box=bnd;
}
function clipping(){
 let normal=axis==='X'?V(-1,0,0):axis==='Y'?V(0,1,0):V(0,0,-1);
 const ind=axis?axis.toLowerCase():'z';
 const v=mix(box.min[ind],box.max[ind],cut);
 plane.normal.copy(normal).multiplyScalar(flip);plane.constant=-v*plane.normal[ind];
 if(!!ren.clippingPlanes.length!==!!axis)ren.clippingPlanes=axis?[plane]:[];
 $('cut').disabled=!axis;$('flip').disabled=!axis;$('cut').title=Math.round(v*1000)+' mm';refresh=true
}
function fit(preset=true,snap=false,single=null){
 bounds();
 let vec=preset?V(...views[section][5]):cam.position.clone().sub(nav.target);vec.normalize();
 const pts=[];let bb=new T.Box3();
 for(const p of parts)if(p.ob.visible&&p.h!==3&&(!single||p===single))for(const m of p.m){
  let a=tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
  bb.union(a);for(let j=0;j<8;j++)pts.push(V(j&1?a.min.x:a.max.x,j&2?a.min.y:a.max.y,j&4?a.min.z:a.max.z))
 }
 if(!pts.length)return;
 let center=bb.getCenter(V()),right=rz.clone().cross(vec).normalize(),up=vec.clone().cross(right),hf=Math.tan(cam.fov*rad*.5),wf=hf*cam.aspect;
 // Perspective-aware fit in the safe rectangle between the toolbar and power strip
 let hpad=H<400?.84:clamp(1-(isMovie?55:153)/H,.55,.89),wpad=W<600?.92:.894;
 if(!isMovie&&views[section][4]&&H>460)hpad-=.095;
 let dist=.04;
 for(let pt of pts){
  let d=pt.clone().sub(center);dist=Math.max(dist,d.dot(vec)+Math.max(Math.abs(d.dot(right))/(wf*wpad),Math.abs(d.dot(up))/(hf*hpad)))
 }
 for(let j=0;j<3;j++){
  let minx=Infinity,miny=Infinity,maxx=-Infinity,maxy=-Infinity;
  for(let pt of pts){let d=pt.clone().sub(center),len=dist-d.dot(vec),x=d.dot(right)/(len*wf),y=d.dot(up)/(len*hf);
   minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y)}
  center.addScaledVector(right,(maxx+minx)*.5*wf*dist).addScaledVector(up,((maxy+miny)*.5+(isMovie?0:(views[section][4]?.045:0)))*hf*dist);
  const mult=Math.max((maxx-minx)/(2*wpad),(maxy-miny)/(2*hpad));
  dist*=clamp(1+(mult-1)*.65,.87,1.08)
 }
 const end=center.clone().addScaledVector(vec,dist);
 if(snap||isMovie){tween=null;cam.position.copy(end);nav.target.copy(center);nav.update()}
 else tween={start:performance.now(),from:cam.position.clone(),at:nav.target.clone(),end,center}
 refresh=true;
}
function uiNav(){
 for(let item of all('.navrow')){
  let id=item.dataset.g,has=[...parse(id)].some(g=>visible.has(g));
  act(item,section===id&&!solo);item.classList.toggle('hide',!has);let btn=item.querySelector('.eye');if(btn)btn.innerHTML=icon(has?'eye':'off')
 }
}
function setView(id,snap=false,keep=false){
 clearPick();solo=null;section=id;visible=parse(id);hidden.clear();$('views').value=id;
 if(!keep)resetCuts(false);
 document.querySelector('.legend').innerHTML=(id==='ice'?'<span style="--co:#ffb05a">机械传动</span><span style="--co:#63d6ff">进气</span><span style="--co:#ff8759">排气</span>':'<span style="--co:#ffb05a">机械传动</span><span style="--co:#5edafb">电驱动</span><span style="--co:#ffe279">供电</span><span style="--co:#69ebb6">能量回收</span>');
 $('viewid').textContent=views[id][3];$('desc').textContent=views[id][4];updateVisible();fit(true,snap);closeSide()
}
function clearPick(){
 if(selected){for(let m of selected.m){if(m.before){m.material.dispose();m.material=m.before;delete m.before}}}
 selected=null;$('inspector').hidden=true;refresh=true
}
function pick(p){
 clearPick();if(!p)return;selected=p;
 for(let m of p.m){m.before=m.material;m.material=m.material.clone();if(m.material.emissive)m.material.emissive.set(0x006884)}
 $('pname').textContent=p.name;$('pinfo').textContent='#'+String(p.id+1).padStart(3,'0')+'   /   '+groups[p.g]+'   ·   '+(p.k?'联动部件':'固定部件');
 $('inspector').hidden=false;refresh=true
}
function locate(p){
 const dest={ice:'ice',tim:'timing',air:'ice',mg1:'mg1',mg2:'mg2',gear:'gear',lock:'lock',case:'gear',diff:'diff',pcu:'pcu',ipu:'ipu',hv:'layout',axle:'wheel',wheel:'wheel'}[p.g];
 setView(dest,true);if(p.h===1)setCover(100);pick(p);fit(false,false,p)
}
function selectAt(ev){
 const b=canvas.getBoundingClientRect();ray.setFromCamera({x:(ev.clientX-b.left)/b.width*2-1,y:1-(ev.clientY-b.top)/b.height*2},cam);
 let ok=ray.intersectObjects(nodes.filter(m=>m.part.ob.visible&&m.part.h!==3&&(!m.part.h||cover>30)),false).find(it=>!axis||plane.distanceToPoint(it.point)>=0);
 if(ok)pick(ok.object.part);else if(!solo)clearPick()
}
function calc(){
 const wheel=v*1000/(60*Math.PI*.603),motor=wheel*axle*drv;
 let rpm=0,pe=0,pm=0,pb=0;
 const load=pedal/100,cap=Math.min(80,motor*253/9549),regen=Math.min(cap,31);
 if(mode===1){pm=Math.min(cap,load*24);pb=pm/.91}
 if(mode===2||mode===3){
  pm=Math.min(cap,mode===3?load*80:load*47);
  pe=mode===3?Math.min(70,pm*.84):Math.min(55,pm/.85+1.75);
  rpm=pe?Math.min(6200,Math.max(1150,1000+pe*64,pe*9549/121)):1180;
  pb=pm/.935-pe*.93
 }
 if(mode===4){rpm=wheel*axle*direct;pe=Math.min(rpm*115/9549,load*52);pm=clamp(assist,-cap,cap);pb=pm>0?pm/.935:pm*.9}
 if(mode===5){pm=-regen*(.06+.94*brake/100);pb=pm*.88}
 // 48 cells in series: about 3.4-3.9 V each over the 20-90 % demo window, plus a small sag under load.
 const vbat=163+24*(soc-20)/70-pb*.75,ib=pb*1000/vbat;
 // Teaching sketch of the VCU: the bus stays at battery voltage while the inverters idle, and is raised with motor speed and power up to about 570 V.
 const vbus=Math.abs(pm)<.05&&!(mode===2||mode===3)?vbat:Math.min(570,Math.max(vbat,200+motor*.04+Math.abs(pm)*2.2));
 sim={motor,rpm,pe,pm,pb,gen:rpm*56/35,wheel,vbat,vbus,ib};
}
function setMode(m,defaults=true){
 const old=mode;mode=m;let d=modes[m];
 if(defaults){v=d[4];pedal=m===5?0:d[5];brake=m===5?d[5]:0;assist=0;if(soc<21||soc>89)soc=65}
 calc();if(!playing||isMovie)lock=mode===4?1:0;
 signal(color[m]);$('modeCode').textContent=d[2];$('explain').textContent=d[6]+(m===4&&Math.abs(assist)>=.5?(assist>0?'现在电机助力 '+Math.round(assist)+' kW，电池放电。':'现在发动机多出 '+Math.round(-assist)+' kW，由电机发电充进电池。'):'');
 [...$('presets').children,...$('mpreset').children].forEach((b,i)=>act(b,i%6===m));
 for(const [id,val] of [['speed',v],['pedal',pedal],['brake',brake],['assist',assist]]){
  rng($(id),val);$(id+'O').textContent=id==='assist'?(val>0?'助力 '+val:val<0?'充电 '+(-val):'0')+' kW':val+(id==='speed'?' km/h':'%')
 }
 $('assist').parentNode.hidden=m!==4;$('brake').parentNode.hidden=m===4;
 const route=[
  [[cN,'idle','高压就绪'],[cN,'lock','离合器断开']],
  [[cP,'bat','电池'],[cP,'chip','PCU'],[cE,'dual','驱动电机'],[cE,'wheel','车轮']],
  [[cM,'ice','发动机'],[cM,'dual','发电机'],[cP,'chip','PCU'],[cE,'dual','驱动电机'],[cE,'wheel','车轮']],
  [[cM,'ice','发动机'],[cP,'ev','发电机 + 电池'],[cP,'chip','PCU'],[cE,'dual','驱动电机'],[cE,'wheel','车轮']],
  [[cM,'ice','发动机'],[cM,'lock','离合器接合'],...(assist>=.5?[[cP,'bat','+ 电池 → 电机助力']]:assist<=-.5?[[cR,'bat','分出一部分 → 电机发电']]:[]),[cM,'gear','主减速'],[cM,'wheel','车轮']],
  [[cR,'wheel','车轮'],[cR,'dual','驱动电机'],[cR,'chip','PCU'],[cR,'bat','电池']]
 ][m];
 $('route').innerHTML=route.map(([co,ic,txt],i)=>(i?(m?'<span class="run" style="--co:'+co+'"></span>':'<span style="width:16px"></span>'):'')+'<span class="block" style="--co:'+co+'">'+icon(ic)+txt+'</span>').join('');
 dirtyFlow=refresh=true;updateReadings()
}
function updateReadings(){
 $('sv').textContent=v;$('sb').textContent=Math.round(soc);$('svb').style.width=v/135*100+'%';$('sbb').style.width=soc+'%';
 for(const id in spec){
  if(id==='cl'){$('cl').textContent=lock>=.99?'接合':lock<=.01?'断开':'同步中';$('cl').style.color=lock>=.99?cM:cN;continue}
  if(id==='vbus'){$('vbus').innerHTML=Math.round(sim.vbus)+'<span class="u" style="width:auto;margin:0 10px 0 4px">V</span>'+Math.round(sim.ib)+'<span class="u" style="width:auto;margin-left:4px">A</span>';$('vbus').style.color=sim.vbus>sim.vbat+1?cP:'#e6eff7';continue}
  let x=sim[id],n=spec[id][1]==='rpm'?Math.round(x):Math.abs(x)<.05?'0.0':x.toFixed(1);
  $(id).textContent=n;$(id).style.color=x<-.04?cR:x===0?'#94a8b8':id==='rpm'?cM:id==='motor'?cE:'#e6eff7'
 }
 $('mspeed').innerHTML='<b class="num">'+v+'</b> <small>km/h</small>　<small>SOC</small> '+Math.round(soc)+'%';
 $('mstate').textContent='离合器'+$('cl').textContent;
 $('sim').textContent=soc>=90?'电量上限':soc<=20?'电量下限':playing?'SIMULATION':'PAUSED';
 let a=sim.rpm?wrap(e/rad,720):wrap(t/rad,360),j=Math.floor(a/180);
 $('angle').textContent=String(Math.floor(a)).padStart(3,'0')+'° / '+(sim.rpm?720:360)+'°';
 $('cycle').textContent=sim.rpm?'1 号缸 · '+['进气','压缩','做功','排气'][j]:'发动机停止 · 车轮角';
 $('scrub').max=sim.rpm?720:360;rng($('scrub'),a);
 Array.from($('phase').children).forEach((item,i)=>item.classList.toggle('lit',sim.rpm>0&&i===j));
}
function pedalInput(id){
 const val=+$(id).value;
 if(id==='assist'){assist=val;setMode(4,false);return}
 if(id==='speed'){v=val;
  if(!v){setMode(0);return}
  if(mode===0){pedal=20;mode=v<=35?1:2}
  if(mode===4&&v<68||mode===1&&v>60)mode=2
 }else if(id==='pedal'){
  pedal=val;brake=0;
  if(val>0){if(v===0)v=15;
   mode=val>=76?3:v>=72&&val<=43?4:v<=32&&val<=33?1:2}
  else{mode=v?5:0;brake=v?12:0}
 }else{
  brake=val;pedal=0;if(!v){setMode(0);return}
  mode=v?5:0
 }
 setMode(mode,false)
}
function setPlay(x){playing=x;$('play').innerHTML=icon(x?'pause':'play');document.body.classList.toggle('paused',!x);updateReadings();refresh=true}
function skip(angle){
 setPlay(false);if(sim.rpm){
  e+=angle;if(mode===4)t+=angle/(direct*axle);else t+=angle*sim.wheel/sim.rpm
 }else t+=angle;
 refresh=true;updateReadings()
}
function setExplode(val,refit=true){
 explode=+val;rng($('explode'),explode);rng($('mex'),explode);$('explodeO').textContent=explode+'%';
 if(refit){updateVisible();fit(false,true)}
}
function setCover(val,refit=true){
 if(selected?.h===1&&+val===0&&!solo)clearPick();cover=+val;rng($('cover'),cover);$('coverO').textContent=cover+'%';$('mcase').textContent=cover?'隐藏外壳':'显示外壳';
 if(refit){updateVisible();if(explode>30)fit(false,true)}
}
function resetCuts(refit=true){
 axis='';cut=.5;flip=1;setExplode(0,false);setCover(0,false);rng($('cut'),50);all('[data-axis]').forEach(b=>act(b,!b.dataset.axis));
 if(refit){updateVisible();fit(false,false)}
}
function closeSide(){for(let id of ['left','right'])$(id).classList.remove('open');$('over').hidden=true}
function side(id){closeSide();$(id).classList.add('open');$('over').hidden=false}
function back(){
 clearPick();solo=null;updateVisible();fit(false)
}
function catalog(){
 let term=$('find').value.trim().toLowerCase();const list=parts.filter(p=>(String(p.id+1).padStart(3,'0')+p.name+p.g+groups[p.g]).toLowerCase().includes(term)&&p.h!==3);
 $('count').textContent='零件检索  /  '+list.length;
 $('partlist').innerHTML=list.map(p=>'<button data-i="'+p.id+'"><span class="code">'+String(p.id+1).padStart(3,'0')+'</span>　'+groups[p.g]+' · '+p.name+'</button>').join('')
}
function initUI(){
 for(const id in views){
  let [name,ic]=views[id];$('views').add(new Option(name,id));
  if(['mg1','mg2','lock','diff','timing'].includes(id))continue;
  let item=document.createElement('div');item.className='navrow';item.dataset.g=id;
  item.innerHTML='<button class="nav">'+icon(ic)+name+'</button>'+(id!=='core'&&id!=='layout'?'<button class="mini eye" title="显示或隐藏'+name+'">'+icon('eye')+'</button>':'');
  item.firstChild.onclick=()=>setView(id);
  if(item.children.length>1)item.lastChild.onclick=()=>{
   let gs=[...parse(id)],is=gs.some(g=>visible.has(g));if(is&&[...visible].every(g=>gs.includes(g))){setView('core');return}
   clearPick();solo=null;gs.forEach(g=>is?visible.delete(g):visible.add(g));updateVisible();fit(false)
  };
  $('nav').append(item)
 }
 $('views').onchange=()=>setView($('views').value);
 modes.forEach((m,i)=>{for(const id of ['presets','mpreset']){
  let b=document.createElement('button');b.innerHTML=id==='presets'?icon(m[3])+m[0]:m[1];b.onclick=()=>setMode(i);$(id).append(b)
 }});
 for(const id in spec){
  let [name,unit]=spec[id];$('metrics').insertAdjacentHTML('beforeend','<div class="metric"><span>'+name+'</span>'+(unit==='bus'?'<div><span class="num" id="vbus"></span></div>':unit?'<div><span class="num" id="'+id+'"></span><span class="u">'+unit+'</span></div>':'<strong id="cl"></strong>')+'</div>')
 }
 for(const [id,name,max,c,min=0] of [['speed','车速',135,cE],['pedal','加速踏板',100,cM],['brake','制动踏板',100,cR],['assist','电机助力 / 充电',20,cP,-15]]){
  let div=document.createElement('div');div.innerHTML='<label class="row" for="'+id+'">'+name+'<output class="num" id="'+id+'O"></output></label><input type="range" style="--slider:'+c+'" id="'+id+'" min="'+min+'" max="'+max+'">';$('pedals').append(div);$(id).oninput=()=>pedalInput(id)
 }
 on('def',()=>setMode(mode));on('play',()=>setPlay(!playing));on('step',()=>skip(10*rad));$('rate').onchange=()=>animRate=+$('rate').value;
 $('scrub').oninput=()=>{const len=sim.rpm?720:360,cur=wrap((sim.rpm?e:t)/rad,len);skip((Math.min(len-.001,+$('scrub').value)-cur)*rad)};
 $('cover').oninput=ev=>setCover(ev.target.value);
 on('mcase',()=>setCover(cover?0:100));
 for(let id of ['explode','mex'])$(id).oninput=ev=>setExplode(ev.target.value);
 all('[data-axis]').forEach(b=>b.onclick=()=>{axis=b.dataset.axis;flip=1;all('[data-axis]').forEach(c=>act(c,c===b));clipping()});
 $('cut').oninput=ev=>{cut=ev.target.value/100;rng($('cut'));clipping()};
 on('flip',()=>{flip=-flip;clipping()});
 on('restore',()=>{hidden.clear();visible=parse(section);back()});on('cutreset',()=>resetCuts());
 on('tags',()=>{tags=!tags;act($('tags'),tags);refresh=true});on('flow',()=>{flow=!flow;act($('flow'),flow);$('route').style.visibility=flow?'visible':'hidden';dirtyFlow=refresh=true});
 on('orbit',()=>{nav.autoRotate=!nav.autoRotate;act($('orbit'),nav.autoRotate);refresh=true});on('fit',()=>fit(true));on('help',()=>$('docs').showModal());
 on('fs',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(err){$('fs').style.display='none'}});if(!document.fullscreenEnabled)$('fs').hidden=true;
 on('reset',()=>{assist=0;nav.autoRotate=false;act($('orbit'),false);if(!tags)$('tags').click();if(!flow)$('flow').click();v=45;soc=65;e=.71;t=.12;fan=0;lock=0;animRate=1;$('rate').value='1';setMode(2);setView('core');setPlay(true)});
 on('list',()=>{closeSide();catalog();$('catalog').showModal()});$('find').oninput=catalog;
 on('partlist',ev=>{let b=ev.target.closest('button');if(b){$('catalog').close();locate(parts[+b.dataset.i])}});
 on('zoomOne',()=>fit(false,false,selected));on('solo',()=>{solo=selected;updateVisible();fit(false)});on('hideOne',()=>{hidden.add(selected.id);solo=null;clearPick();updateVisible()});on('clear',()=>{if(solo)back();else clearPick()});on('back',back);
 let startPos=null;canvas.addEventListener('pointerdown',ev=>{startPos=ev.isPrimary?[ev.clientX,ev.clientY]:null});canvas.addEventListener('pointerup',ev=>{if(startPos&&ev.button===0&&Math.hypot(ev.clientX-startPos[0],ev.clientY-startPos[1])<5)selectAt(ev);startPos=null});
 on('openL',()=>side('left'));on('openR',()=>side('right'));on('mpanel',()=>side('right'));on('over',closeSide);all('.close').forEach(b=>b.onclick=closeSide);
 window.addEventListener('keydown',ev=>{
  if(document.querySelector('dialog[open]')||/INPUT|SELECT/.test(ev.target.tagName))return;
  if(ev.code==='Space'){ev.preventDefault();setPlay(!playing)}
  if(ev.key==='Escape'){closeSide();back()}
  if(/^[1-6]$/.test(ev.key))setMode(+ev.key-1);
  if(ev.key.toLowerCase()==='r')$('reset').click()
 });
 setPlay(true)
}
const flowLines=[];
function line(ms,vs,co,pts,count,r=2.3){
 const curve=new T.CatmullRomCurve3(pts.map(p=>mm(...p))),group=new T.Group();
 const line=new T.Mesh(new T.TubeGeometry(curve,48,r*.00055,5,false),new T.MeshBasicMaterial({color:co,transparent:true,opacity:.6,depthTest:false,depthWrite:false}));line.renderOrder=5;group.add(line);
 let arrows=[];const mat=new T.MeshBasicMaterial({color:co,transparent:true,opacity:1,depthTest:false,depthWrite:false});
 for(let i=0;i<count;i++){
  const arrow=new T.Mesh(new T.ConeGeometry(r*.0027,r*.007,9),mat);arrow.renderOrder=6;arrows.push(arrow);group.add(arrow)
 }
 scene.add(group);flowLines.push({group,ms,vs:vs.split(' '),curve,arrows});
}
function initFlows(){
 const gearpath=[[146,-280,333],[146,-236,320],[146,-142,289],[13,-142,289],[13,0,301]];
 const wheelpath=[[672,0,301],[308,0,301],[13,0,301],[-347,0,301],[-670,0,301]];
 const engpath=[[-365,-190,425],[0,-190,425],[43,-190,425],[43,-280,333],[126,-280,333],[333,-280,333]];
 const genpath=[[333,-280,333],[333,-280,480],[333,-280,551],[268,-280,570]];
 const drivepath=[[229,-278,570],[229,-278,475],[229,-280,333],[146,-280,333]];
 const directpath=[[-365,-190,425],[0,-190,425],[70,-190,425],[70,-142,289],[118,-142,289],[13,-142,289],[13,0,301]];
 const hv=[[-236,2630,354],[-236,2370,347],[-236,1940,202],[-236,612,200],[-215,355,208],[113,184,241],[196,87,425],[196,-61,533],[199,-195,539]];
 line([2,3],'core layout',cM,engpath,6);
 line([2,3],'gear',cM,engpath.slice(1),4);
 line([2,3],'core layout',cP,genpath,3);
 line([1,2,3,'a'],'core layout',cE,drivepath,3);
 line([1,2,3,'a'],'core layout gear',cE,gearpath,5);
 line([4],'core layout',cM,directpath,7);
 line([4],'gear',cM,directpath.slice(1),4);
 line([1,3,'a'],'layout',cP,hv,10,5.4);
 line([5,2,'c'],'layout',cR,[...hv].reverse(),11,5.4);
 line([5,'c'],'core layout gear',cR,[...gearpath].reverse(),5);
 line([5,'c'],'core layout',cR,[...drivepath].reverse(),3);
 for(const path of [wheelpath.slice(2),wheelpath.slice(0,3).reverse()]){
  line([1,2,3],'layout wheel',cE,path,4,4.2);
  line([4],'layout wheel',cM,path,4,4.2);
  line([5],'layout wheel',cR,[...path].reverse(),4,4.2)
 }
 line([2,3],'dual mg1',cM,[[380,-280,333],[325,-280,333],[325,-280,460]],2,1.9);
 line([1,2,3,'a'],'dual mg2',cE,[[228,-280,475],[228,-280,333],[178,-280,333]],2,1.9);
 line([5,'c'],'dual mg2',cR,[[178,-280,333],[228,-280,333],[228,-280,475]],2,1.9);
 line([4],'lock',cM,[[77,-142,289],[132,-142,289]],3,.9);
 line([2,3,4],'ice timing',cM,engpath.slice(0,2),4);
 [-328,-246,-164,-82].forEach((x,i)=>{
  line([2,3,4],'ice',cE,[[x,-321,650],[x,-260,652],[x,-208,637],[x,-199,604]],3,1.56);
  flowLines.at(-1).gas=[i,0];
  line([2,3,4],'ice','#ff8759',[[x,-183,592],[x,-172,633],[x,-115,651],[x,-45,642]],3,1.56);
  flowLines.at(-1).gas=[i,1]
 })
}
const axisY=V(0,1,0);
function runLines(){
 for(const f of flowLines){
  if(dirtyFlow||f.gas)f.group.visible=flow&&(f.ms.includes(mode)||mode===4&&f.ms.includes(assist>=.5?'a':assist<=-.5?'c':''))&&f.vs.includes(section)&&!solo&&!axis&&explode===0&&hidden.size===0&&[...parse(section)].every(g=>visible.has(g));
  if(f.gas){
   const [i,ex]=f.gas,deg=wrap(e/rad-[0,540,180,360][i],720);
   f.group.visible=f.group.visible&&(ex?deg>518:deg<180)
  }
  if(!f.group.visible)continue;
  f.arrows.forEach((a,i)=>{
   const x=wrap((i+spin*1.6)/f.arrows.length,1);f.curve.getPointAt(x,a.position);a.quaternion.setFromUnitVectors(axisY,f.curve.getTangentAt(x,dir))
  })
 }
 dirtyFlow=false
}
const ann={
 core:[['LEB · 四缸发动机',-303,-201,633,-1,-46,cM,'ice'],['PCU · 电控',269,-249,561,1,-44,cP,'pcu'],['曲轴',-259,-203,419,-1,33,cM,'ice'],['驱动电机',214,-365,307,-1,90,cE,'mg2'],['发电电机',359,-288,345,1,41,cP,'mg1']],
 ice:[['进气凸轮轴',-277,-237,713,-1,-35,cE,'ice'],['排气凸轮轴',-83,-143,713,1,-27,cM,'ice'],['活塞',-328,-190,562,-1,14,cM,'ice'],['曲轴',-100,-190,425,1,49,cM,'ice'],['正时链',-410,-242,609,-1,68,cN,'tim']],
 dual:[['驱动电机 · H5',211,-302,430,-1,-57,cE,'mg2'],['发电电机',348,-308,435,1,-51,cP,'mg1'],['定子绕组',316,-379,274,-1,55,cM,'mg1'],['转子',356,-268,295,1,40,cE,'mg1']],
 gear:[['发动机输入轴',32,-190,425,1,-77,cM,'gear'],['发电机长轴',173,-280,333,-1,-42,cP,'gear'],['直连离合器',111,-160,261,-1,53,cM,'lock'],['差速器齿圈',13,58,344,1,36,cN,'diff'],['减速齿轮',146,-117,226,1,62,cE,'gear']],
 ipu:[['48 节锂电芯',-131,2566,412,-1,-52,cE,'ipu'],['监控电路',265,2733,390,1,-29,cR,'ipu'],['冷却风扇',264,2481,367,1,45,cN,'ipu'],['高压接口',-236,2390,355,-1,44,cM,'ipu']],
 pcu:[['控制板',214,-269,572,-1,-65,cR,'pcu'],['电抗器 · 升压',336,-173,551,1,-55,cM,'pcu'],['三相铜排',152,-345,539,-1,50,cM,'pcu'],['水冷底座',295,-373,507,1,46,cE,'pcu']],
 wheel:[['右前轮',-742,0,445,-1,-38,cN,'wheel'],['左前轮',740,0,446,1,-35,cN,'wheel'],['差速器',26,0,328,-1,65,cE,'diff'],['半轴',386,0,302,1,70,cN,'axle']],
 layout:[['动力总成',-135,-239,568,-1,-55,cM,'ice'],['高压电池',0,2630,385,1,-54,cR,'ipu'],['高压线束',-236,1290,200,1,59,cP,'hv'],['前轴',326,0,303,-1,75,cE,'axle']],
 lock:[['摩擦片组',98,-169,313,-1,-37,cM,'lock'],['压盘',119,-180,290,1,55,'#ff775b','lock']],
 timing:[['进气侧',-410,-237,713,-1,0,cE,'tim'],['排气侧',-410,-143,713,1,0,cM,'tim'],['曲轴链轮',-410,-190,425,-1,45,cN,'tim']],
 diff:[['主减速齿圈',13,72,350,1,-49,cE,'diff'],['半轴齿轮',61,-9,295,1,50,cM,'diff'],['行星齿轮',33,-23,303,-1,32,cN,'diff']]
};
function labels(){
 const el=$('labels');
 if(!tags||solo||selected||axis||explode>0||cover>60||H<355){if(el.firstChild)el.innerHTML='';return}
 const arr=ann[section]||ann.dual;let s='',slots=[];
 for(let [txt,x,y,z,side,oy,c,g] of arr){
  if(!visible.has(g)||hidden.size)continue;
  if(small()&&section==='core'&&txt==='曲轴')continue;
  if(small()&&section==='core'&&txt.startsWith('LEB'))oy=-94;
  if(small()&&section==='gear'&&txt==='减速齿轮')continue;
  const r=proj.set(x*.001,y*.001,z*.001).project(cam),px=(1+r.x)*W/2,py=(1-r.y)*H/2;
  if(px<3||py<38||px>W-3||py>H-20||r.z>1)continue;
  const w=Math.ceil([...txt].reduce((n,a)=>n+(a.charCodeAt(0)>255?1:.6),0)*(small()?10.5:12.6))+18;
  let ly=clamp(py+oy*(small()?.78:1),views[section][4]?Math.min(143,H*.26):89,H-104),lx=clamp(px+(side>0?W*.103:-W*.103-w),11,W-w-11);
  for(let i=0;i<5;i++){let o=slots.find(([a,b,d])=>Math.abs(ly-b)<29&&lx<a+d+5&&lx+w>a-5);if(!o)break;ly=o[1]+(oy>0?31:-31)}
  if(ly<62||ly>H-85)continue;
  slots.push([lx,ly,w]);
  let ex=lx+(side>0?0:w),mx=ex-15*side;
  s+='<g><path d="M'+px+' '+py+'L'+mx+' '+ly+'H'+ex+'" stroke="'+c+'" opacity=".82" fill="none"/><circle cx="'+px+'" cy="'+py+'" r="3.2" fill="'+c+'" stroke="#10202e"/><rect x="'+lx+'" y="'+(ly-12)+'" rx="4" width="'+w+'" height="24" fill="#0a1723" fill-opacity=".94" stroke="#405568"/><text x="'+(lx+w/2)+'" y="'+(ly+4)+'" fill="#e4f0f8" text-anchor="middle">'+txt+'</text></g>'
 }
 if(el._prev!==s||!el.firstChild){el.innerHTML=s;el._prev=s}
}
function tick(dt){
 if(playing){
  const factor=dt*animRate;
  e+=sim.rpm*TAU/60*factor/84;t+=sim.wheel*TAU/60*factor/84;
  lock=clamp(lock+(mode===4?1:-1)*dt*3,0,1);
  if(v)fan+=factor*2.75;spin+=factor;
  // effective electrical duration 1/12 real time for the SOC gauge
  soc=clamp(soc-sim.pb*factor/(.864*36*12),20,90);if((soc===90&&sim.pb<0)||(soc===20&&sim.pb>0))setPlay(false)
 }
 pose();runLines();
 if(refresh||nav.autoRotate||tween||isMovie||fr%15===0)labels();
 if(playing&&(fr%2===0||isMovie))updateReadings();
 ren.render(scene,cam);refresh=false;fr++
}
function loop(now){
 if(isMovie)return;
 requestAnimationFrame(loop);
 const dt=clock?Math.min(.135,(now-clock)/1000):0;clock=now;
 if(tween){
  let f=clamp((now-tween.start)/480,0,1);f=f*f*(3-2*f);
  nav.target.lerpVectors(tween.at,tween.center,f);cam.position.lerpVectors(tween.from,tween.end,f);if(f>=1)tween=null
 }
 nav.update();
 if(refresh||playing||tween||nav.autoRotate)tick(dt)
}
function movie(o){
 isMovie=true;nav.autoRotate=false;tween=null;setPlay(true);
 if(o.mode!==undefined)setMode(o.mode);
 if(o.view)setView(o.view,true);
 if(o.ex!==undefined){setExplode(o.ex,false);updateVisible()}
 if(o.cover!==undefined){setCover(o.cover,false);updateVisible()}
 if(o.eye){nav.target.copy(mm(...o.target));cam.position.copy(mm(...o.eye));nav.update()}
 if(o.tags!==undefined)tags=o.tags;
 if(o.flow!==undefined){flow=o.flow;dirtyFlow=true}
 if(o.resetTime){e=.71;t=.12;spin=0}
 if(o.rate!==undefined)animRate=o.rate;
 cam.updateMatrixWorld();tick(o.dt||0);return sim
}
try{start()}catch(error){fail(error)}
