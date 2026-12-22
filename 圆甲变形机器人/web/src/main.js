import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const $=s=>document.querySelector(s), b64=id=>{const s=atob($(id).textContent.trim()),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a.buffer};
const META=JSON.parse($('#meta').textContent), TR=new Float32Array(b64('#tracks')), N=META.order.length, FR=META.frames, LEN=(FR-1)/META.fps;
// 零件去向：扫地机上的位置 -> 机甲上的位置
const GROUPS=[
 {id:'core',c:0xff7a2e,from:'雷达塔',to:'胸口核心',how:'原地前伸 9 mm，盖子再弹出露出光环',j:/^(lidar|lidspin|lidcap)$/},
 {id:'chest',c:0xe8c14a,from:'顶盖中央',to:'胸甲、领甲',how:'胸甲沿滑轨前移 11 mm，再外翻 10°；领甲后翻 92° 盖住肩顶',j:/^(chest|collar)_/},
 {id:'paul',c:0x3fb6a8,from:'顶盖左右前侧',to:'肩甲',how:'先由伸缩支臂托到外面，等手臂过去再收回，跟着肩部滑架外移 27 mm',j:/^pauldron_/},
 {id:'arm',c:0x5b8def,from:'顶盖左右后侧、底板外侧',to:'前臂盾',how:'上臂留一小块；前臂上的顶盖片前滑 46 mm，底板片前滑 36 mm，再随前臂转半圈',j:/^(shield|forepl|armpl)_/},
 {id:'leg',c:0xd95d7a,from:'顶盖尾部',to:'大腿甲、膝甲、裙甲',how:'大腿甲上滑 30 mm 让出膝关节，膝甲翻 90°；裙甲由支臂托着转 73° 包住胯侧',j:/^(thighpl|kneecap|skirt)_/},
 {id:'shin',c:0x9b7be0,from:'底板中央',to:'小腿甲、脚背甲',how:'小腿在膝关节处转过约半圈，原来朝下的底板就朝前了',j:/^(shinpl|footpl)_/},
 {id:'wheel',c:0x7fbf4d,from:'左右驱动轮',to:'小腿外侧',how:'轮舱外移 27 mm，绕竖轴转 90°，贴到小腿外后侧',j:/^(pod|wheel)_/},
 {id:'brush',c:0xf2f2ee,from:'两只边刷',to:'前臂旋刃',how:'支架由伸缩支臂推着前移 46 mm，刀片越过拳头',j:/^(brmount|brush)_/},
 {id:'gun',c:0xc9763a,from:'两段滚刷',to:'背后双炮',how:'从横躺转 90° 竖起，再前倾 62°，炮管伸出 34 mm',j:/^(cannon|roller|muzzle)_/},
 {id:'pack',c:0x8aa0a8,from:'尘盒',to:'背包',how:'沿滑轨后移 40 mm，给竖起来的双炮让位',j:/^pack$/},
 {id:'frame',c:0x59656b,from:'内部折叠骨架',to:'躯干和四肢',how:'躺平折叠在外壳里；大腿伸长 52 mm，小腿伸长 44 mm；肩甲、裙甲、旋刃都用伸缩支臂连在骨架上',j:/./}];
// [开始时刻, 变形时的名字, 说明, 变回去时的名字, 说明]
const STAGES=[[-.6,'待机','外壳合拢，就是一台直径 35 厘米的扫地机','回到待机','外壳合拢，缝隙归零，又是一台扫地机'],[.4,'裂壳','外壳沿滑轨和支臂弹开，给关节让路','合壳','外壳沿滑轨和支臂收回，拼回圆盘'],[1.4,'撑地','手臂向外展开，双腿从尾部翻出，脚掌踩地','收腿','小腿折回大腿背后，手臂折回两侧'],[3.3,'坐起','手撑地、腰发力，圆盘从平躺转向直立','躺平','手先撑地，身体再从直立放平'],[5.6,'站立','膝盖打直；大小腿的伸缩杆让腿长多出近 10 厘米','坐下','膝盖弯下来，伸缩杆收短，重心往下降'],[7.4,'合甲','肩甲、胸甲收拢落位，旋刃伸过拳头','卸甲','外壳离开身体，让出关节转动的空间'],[9,'苏醒','抬头、握拳，三目传感器点亮','休眠','三目传感器熄灭，低头、松拳'],[10.9,'亮武器','滚刷变成的双炮往前倾，炮管伸出 34 毫米','收武器','炮管缩回，双炮竖起，旋刃停转']];
const COL={white:[0xe4e0d6,.3,0],graph:[0x43474d,.42,.1],gun:[0x8b9097,.36,.9],dark:[0x25272b,.5,.45],shellin:[0x34383d,.6,.1],steel:[0xd0d2d4,.2,1],copper:[0xd08a55,.28,1],rubber:[0x1f2022,.8,0],bristle:[0x55585c,.6,0],filter:[0xc3b896,.9,0],glass:[0x201010,.06,0],smoke:[0x5b5148,.18,0]};
const GLOW={amber:[0xff6a12,0],led:[0xff9a4a,1],eye:[0xff7414,2]};

const cv=$('#cv'), R=new THREE.WebGLRenderer({canvas:cv,antialias:true}); R.setPixelRatio(Math.min(devicePixelRatio,2)); R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=1.0; R.shadowMap.enabled=true; R.shadowMap.type=THREE.PCFSoftShadowMap;
const BG=0x1c3a40, S=new THREE.Scene(); S.background=new THREE.Color(BG); S.fog=new THREE.Fog(BG,2.2,5);
const pm=new THREE.PMREMGenerator(R); S.environment=pm.fromScene(new RoomEnvironment(),.03).texture; S.environmentIntensity=.55;
const key=new THREE.DirectionalLight(0xffe2c4,2.6); key.position.set(1.1,1.7,1.2); key.castShadow=true; key.shadow.mapSize.set(2048,2048); Object.assign(key.shadow.camera,{left:-.6,right:.6,top:.8,bottom:-.4,near:.5,far:4}); key.shadow.bias=-.0004; key.shadow.normalBias=.0015; S.add(key);
const rim=new THREE.DirectionalLight(0x8fc4ff,1.5); rim.position.set(-1.4,1,-1.3); S.add(rim);
const flo=new THREE.Mesh(new THREE.CircleGeometry(5,64),new THREE.MeshStandardMaterial({color:0x2a5159,roughness:.82})); flo.rotation.x=-Math.PI/2; flo.receiveShadow=true; S.add(flo);
const cam=new THREE.PerspectiveCamera(34,1,.02,20), ctl=new OrbitControls(cam,cv); ctl.enableDamping=true; ctl.enablePan=false; ctl.minDistance=.35; ctl.maxDistance=3; ctl.maxPolarAngle=1.62;
const VIEWS={'斜前':[.62,.44,1.04],'正面':[0,.26,1.34],'侧面':[1.5,.32,.12],'背面':[-.6,.55,-1.25],'俯视':[.02,1.7,.35]};
let t=0,play=true,speed=1,dir=1,hold=0,sel=null,tint=false,J=[],MATS=[],T_=0,follow=new THREE.Vector3(0,.1,0),ready=false;
const root=new THREE.Group(); root.rotation.x=-Math.PI/2; S.add(root);
function fit(first){const w=cv.parentElement.clientWidth,h=cv.parentElement.clientHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?46:34;cam.updateProjectionMatrix()}
function view(k){const v=VIEWS[k],s=cam.aspect<.8?1.12:1;cam.position.set(v[0]*s,v[1]*s,v[2]*s).add(new THREE.Vector3(follow.x,0,follow.z));document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===k))}
const qa=new THREE.Quaternion,qb=new THREE.Quaternion;
function pose(sec){const f=Math.min(FR-1.0001,Math.max(0,sec*META.fps)),i=Math.floor(f),u=f-i,A=i*N*7,B=(i+1)*N*7;
 for(let k=0;k<N;k++){const o=J[k],a=A+k*7,b=B+k*7;if(!o)continue;o.position.set(TR[a]+(TR[b]-TR[a])*u,TR[a+1]+(TR[b+1]-TR[a+1])*u,TR[a+2]+(TR[b+2]-TR[a+2])*u);qa.set(TR[a+3],TR[a+4],TR[a+5],TR[a+6]);qb.set(TR[b+3],TR[b+4],TR[b+5],TR[b+6]);o.quaternion.slerpQuaternions(qa,qb,u)}
 const g=META.glow[i],h=META.glow[i+1];for(const m of MATS)if(m.g!=null)m.m.emissiveIntensity=2.3*(g[m.g]+(h[m.g]-g[m.g])*u)*(sel&&sel!==m.id?.15:1);
 T_=sec+META.T0;let s=0;STAGES.forEach((q,n)=>{if(T_>=q[0]-1e-3)s=n});if(s!==pose.s||dir!==pose.d){pose.s=s;pose.d=dir;$('#sn').textContent=STAGES[s][dir>0?1:3];$('#sd').textContent=STAGES[s][dir>0?2:4];document.querySelectorAll('#ticks button').forEach((b,n)=>b.setAttribute('aria-current',n===s))}}
function paint(){for(const m of MATS){const on=!sel||sel===m.id;const G=GROUPS.find(g=>g.id===m.id);m.m.transparent=!on||m.k==='smoke';m.m.opacity=on?(m.k==='smoke'?.72:1):.13;m.m.depthWrite=on;if(m.g==null){m.m.color.setHex(((tint||sel===m.id)&&m.id!=='frame')?G.c:m.base);m.m.metalness=((tint||sel===m.id)&&m.id!=='frame')?.1:m.met}m.m.needsUpdate=true}
 document.querySelectorAll('#parts button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===sel));const g=GROUPS.find(g=>g.id===sel);$('#how').textContent=g?`${g.from} → ${g.to}：${g.how}。`:'点一个零件，看它从扫地机的哪里来、到机甲的哪里去。'}
new GLTFLoader().parse(b64('#glb'),'',gl=>{
 const map={};gl.scene.traverse(o=>{if(o.name.startsWith('J_'))map[o.name.slice(2)]=o});J=META.order.map(n=>map[n]||map[n.replace(/\./g,'')]);
 const cache={};gl.scene.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=true;let p=o;while(p&&!p.name.startsWith('J_'))p=p.parent;const j=p.name.slice(2),G=GROUPS.find(g=>g.j.test(j)),k=o.material.name.split('.')[0],id=G.id+k;
  if(!cache[id]){let m,g=null,base,met=0;if(GLOW[k]){m=new THREE.MeshStandardMaterial({color:0x120804,emissive:GLOW[k][0],roughness:.3});g=GLOW[k][1]}else{const c=COL[k]||COL.gun;base=c[0];met=c[2];m=new THREE.MeshStandardMaterial({color:base,roughness:c[1],metalness:met})}cache[id]={m,g,id:G.id,k,base,met};MATS.push(cache[id])}
  o.material=cache[id].m});
 root.add(gl.scene);ready=true;window.__o35={joints:J.filter(Boolean).length,len:LEN,set:(x,d=1)=>{t=x;dir=d;play=false},get:()=>({t,T:T_,play,dir,sel})};paint();fit();view('斜前');$('#load').remove();
 if(matchMedia('(prefers-reduced-motion:reduce)').matches){play=false;t=LEN}
},e=>{$('#load').textContent='模型载入失败，请换一个较新的浏览器再试。';console.error(e)});
// ui
$('#ticks').innerHTML=STAGES.map((s,i)=>`<button style="left:${(s[0]-META.T0)/LEN*100}%" aria-label="跳到${s[1]}" title="${s[1]}"></button>`).join('');
document.querySelectorAll('#ticks button').forEach((b,i)=>b.onclick=()=>{const e=i+1<STAGES.length?STAGES[i+1][0]:LEN+META.T0;t=dir>0?Math.max(0,STAGES[i][0]-META.T0+.01):e-META.T0-.01;play=true});
$('#parts').innerHTML=GROUPS.slice(0,10).map(g=>`<button data-id="${g.id}" aria-pressed="false"><i style="background:#${g.c.toString(16).padStart(6,'0')}"></i>${g.from}<b>${g.to}</b></button>`).join('');
$('#parts').onclick=e=>{const b=e.target.closest('button');if(!b)return;sel=sel===b.dataset.id?null:b.dataset.id;paint()};
$('#views').innerHTML=Object.keys(VIEWS).map(k=>`<button aria-pressed="false">${k}</button>`).join('');$('#views').onclick=e=>{if(e.target.tagName==='BUTTON')view(e.target.textContent)};
const sl=$('#sl');sl.max=LEN;sl.oninput=()=>{play=false;const v=+sl.value;if(Math.abs(v-t)>.004)dir=v>t?1:-1;t=v};
const turn=()=>{if(t>=LEN-.01)dir=-1;else if(t<=.01)dir=1};
$('#pp').onclick=()=>{hold=0;if(!play)turn();play=!play};$('#rv').onclick=()=>{hold=0;dir=t>=LEN-.01?-1:t<=.01?1:-dir;play=true};$('#sp').onclick=()=>{speed=speed===1?.5:speed===.5?.2:1;$('#sp').textContent=speed+'×'};
$('#ti').onclick=()=>{tint=!tint;$('#ti').setAttribute('aria-pressed',tint);paint()};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();$('#pp').click()}if(e.code==='ArrowRight'){play=false;t=Math.min(LEN,t+1/24)}if(e.code==='ArrowLeft'){play=false;t=Math.max(0,t-1/24)}});
const sizer=new ResizeObserver(()=>fit());sizer.observe(cv.parentElement);
let last=performance.now();function loop(n){requestAnimationFrame(loop);const d=Math.min(.05,(n-last)/1000);last=n;if(!ready)return;
 if(play){if(dir>0?t>=LEN:t<=0){hold+=d;if(hold>(dir>0?2.2:1.2)){dir=-dir;hold=0}}else t=Math.min(LEN,Math.max(0,t+d*speed*dir))}
 pose(t);const r=J[0].position,q=Math.max(.06,r.z*.80);const tg=new THREE.Vector3(0,q,.08*Math.min(1,r.z*3));follow.lerp(tg,.08);const dl=follow.clone().sub(ctl.target);ctl.target.copy(follow);cam.position.add(dl.multiplyScalar(.55));ctl.update();
 if(document.activeElement!==sl||play)sl.value=t;sl.style.setProperty('--p',t/LEN*100+'%');$('#pp').textContent=play?'暂停':'播放';$('#rv').textContent=(t>=LEN-.01||(t>.01&&dir>0))?'变回去':'变形';R.render(S,cam)}
requestAnimationFrame(loop);
