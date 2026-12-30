import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import data from '../blender/out/chamber.glb'
import {fluids} from './cycle.js'
const V=(...xyz)=>new T.Vector3(...xyz)
const tau=Math.PI*2
export async function model(stage){
 // ?lite=1 draws a coarse picture for machines without a graphics card. Everything else is unchanged.
 const lite=new URLSearchParams(location.search).has('lite')
 const renderer=new T.WebGLRenderer({canvas:stage.querySelector('canvas'),alpha:true,antialias:!lite})
 renderer.setPixelRatio(lite?.3:Math.min(devicePixelRatio,2))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,4000)
 const controls=new OrbitControls(camera,renderer.domElement)
 controls.enablePan=false;controls.minZoom=.65;controls.maxZoom=3.8
 const pm=new T.PMREMGenerator(renderer)
 const room=new RoomEnvironment()
 if(!lite)scene.environment=pm.fromScene(room,.04).texture
 scene.environmentIntensity=.42; room.dispose();pm.dispose()
 scene.add(new T.HemisphereLight(0xf9fbff,0xd5d8dc,.58))
 function light(x,y,z,intensity,color){
  const l=new T.DirectionalLight(color,intensity)
  l.position.set(x,y,z);scene.add(l)
 }
 light(320,460,380,1.04,0xfff8ef);light(-240,135,-430,.92,0xe9f3ff)
 const raw=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const gltf=await new GLTFLoader().parseAsync(raw,'')
 const root=gltf.scene;scene.add(root)
 if(lite)root.traverse(o=>{if(o.isMesh)o.material=new T.MeshLambertMaterial({color:o.material.color})})
 const part=n=>root.getObjectByName(n)
 const fronts=['Bowl','Motor','Inner','Middle','Outer'].map(n=>part(n+'Front'))
 const rings=['Inner','Middle','Outer'].map(part)
 const grips=Array.from({length:6},(_,i)=>part('Grip'+i))
 const feed=part('BackFeed')
 feed.material=feed.material.clone()
 let mode=0,width,height
 function resize(){
  if(!stage.clientWidth||!stage.clientHeight)return
  width=stage.clientWidth;height=stage.clientHeight
  renderer.setSize(width,height,false)
  const scale=Math.max([590,705,650,560,160][mode]/height, (mode===4?215:width<560?630:750)/width)
  camera.left=-width*scale/2;camera.right=-camera.left;camera.top=height*scale/2;camera.bottom=-camera.top
  camera.updateProjectionMatrix()
 }
 function view(n=mode){
  mode=n
  controls.target.set(0,mode===1?-37:mode===4?-19:-77,0)
  camera.position.copy(controls.target).add([V(115,325,930),V(415,535,810),V(0,1100,.01),V(0,8,1000),V(0,0,1000)][n])
  camera.zoom=1
  for(const o of fronts)o.visible=n===1||n===2
  grips.forEach(g=>g.parent.visible=n!==4)
  stage.querySelector('#hint').textContent=n===4?'背面近景 · 隐去夹爪与片缘飞沫，观察中心喷嘴':'拖动旋转 · 滚轮或双指缩放 · 点工序看对应液路'
  controls.update();resize()
 }
 view();new ResizeObserver(resize).observe(stage)
 const filmMat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{fresh:{value:new T.Color()},old:{value:new T.Color()},reach:{value:1},age:{value:1},wet:{value:1},clock:{value:0}},
  vertexShader:'varying vec2 p;void main(){p=position.xy/149.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec2 p;uniform vec3 fresh,old;uniform float reach,age,wet,clock;
   void main(){
    float r=length(p);if(r>reach)discard;
    float a=atan(p.y,p.x);float ripple=.5+.5*sin(54.*r-10.*clock+sin(6.*a-3.*clock)*.65);
    float sweep=pow(max(0.,cos(11.*a+5.*r-3.7*clock)),8.);
    vec3 c=mix(old,fresh,1.-smoothstep(age-.08,age+.08,r));
    gl_FragColor=vec4(c+vec3(.15*sweep+.035*ripple),wet*(.55+.14*ripple+.12*sweep));
    #include <colorspace_fragment>
   }`
 })
 const top=new T.Mesh(new T.CircleGeometry(149,128),filmMat)
 top.rotation.x=-Math.PI/2;top.position.y=1.5
 const lower=top.clone();lower.position.y=-1.5;scene.add(top,lower)
 const jetMat=new T.MeshBasicMaterial()
 function jet(y,h,r){
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r*1.17,h,16),jetMat)
  mesh.position.y=y;scene.add(mesh);return mesh
 }
 const jets=[jet(29.5,57,2.55),jet(-5.7,9,2.4)]
 const dummy=new T.Object3D()
 function cloud(count,r,m){
  const mesh=new T.InstancedMesh(new T.SphereGeometry(r,7,5),m,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false
  scene.add(mesh);return mesh
 }
 // Droplets carry the colour of what is on the wafer now, so a mixture looks like one.
 const sprayMat=new T.MeshBasicMaterial(),oldInk=new T.Color()
 const spray=cloud(700,1.35,sprayMat),mist=cloud(60,1.3,new T.MeshBasicMaterial({color:0x66eece}))
 const tracer=cloud(24,1.65,new T.MeshBasicMaterial({color:0xfffbe2}))
 function point(mesh,i,x,y,z,r=1){
  dummy.position.set(x,y,z);dummy.scale.setScalar(r);dummy.updateMatrix()
  mesh.setMatrixAt(i,dummy.matrix)
 }
 const labels=stage.querySelector('#labels'),lines=stage.querySelector('#lines')
 const names=[
  ['上喷嘴',-1,.19],['300 mm 晶圆',1,.23],['边缘夹爪',-1,.39],
  ['挡液环',1,.45],['中空主轴',-1,.61],['背面供液',-1,.77],['集液槽',1,.72],['排气',-1,.89],
  ['下喷嘴',-1,.38],['旋转台',1,.56],['晶圆背面',1,.23],['回收 / 排废阀',1,.86]
 ]
 const keys=['arm','chuck','chuck','ring','motor','back','exhaust','exhaust','back','motor','chuck','exhaust']
 const tags=names.map(([name,side,h])=>{
  const el=document.createElement('button');el.className='tag';el.textContent=name;labels.append(el)
  const g=document.createElementNS('http://www.w3.org/2000/svg','g')
  g.innerHTML='<path stroke="#71818b" stroke-width="1" fill="none"/><circle r="3" fill="#ffffff" stroke="#123347"/>'
  lines.append(g)
  return {el,side,h,g}
 })
 let show=true
 const meshes=[]
 root.traverse(o=>{
  if(!o.isMesh)return
  let k=o
  while(k.parent&&k.parent!==root)k=k.parent
  const group={Spin:'chuck',Arm:'arm',Motor:'motor',Frame:'exhaust',Inner:'ring',Outer:'ring',Middle:'ring'}[k.name]
  o.material=o.material.clone()
  meshes.push([o,/^Back|Orifice/.test(o.name)?'back':/^Supply|Injector|Outlet/.test(o.name)?'feed':group])
 })
 function highlight(key){
  tags.forEach(({el},i)=>el.classList.toggle('focused',keys[i]===key))
  for(const [o,group] of meshes)o.material.emissive.setHex(group===key?0x13615c:0)
 }
 function mark(s){
  if(!show)return
  const pin=grips.map(o=>o.localToWorld(V(153,4,0))).sort((a,b)=>a.x-b.x+.25*(a.z-b.z))[0]
  const anchors=[part('Arm').localToWorld(V(222,58,186)),V(92,s.lift,mode===1?-60:64),pin,
   V(205,33-64*(1-s.rings[2]),-10),V(24,mode===4?-49:-88,0),V(0,mode===4?-63:-219,0),V(216,-217,-5),V(-175,-264,-16),
   V(-5,-13,0),V(53,-23,0),V(29,s.lift-1,0),V(256,-292,-16)]
  const narrow=width<600
  tags.forEach(({el,side,h,g},i)=>{
   const p=anchors[i].project(camera)
   const x=(p.x+1)*width/2,y=(1-p.y)*height/2
   const visible=x>0&&x<width&&y>45&&y<height-20&&
    (mode===4?[0,4,5,8,9,10].includes(i):((mode===1||mode===2)?[0,1,2,3].includes(i):i<8||i===11)&&
    (!narrow||[0,1,3,5,11].includes(i)))
   el.hidden=!visible;g.style.display=visible?'':'none'
   if(!visible)return
   // On a phone the diverters sit in the lower right corner, so their label goes to the left.
   if(narrow&&i===11)side=-1
   const left=side===-1
   const ey=h*height,ex=left?width*.035:width*.965
   el.style.left=ex+'px';el.style.top=ey+'px'
   el.style.transform='translate('+(left?'0':'-100%')+',-50%)'
   const end=ex-side*(el.offsetWidth-2)
   g.children[0].setAttribute('d','M'+x+' '+y+' L'+(end-side*13)+' '+ey+' H'+end)
   g.children[1].setAttribute('cx',x);g.children[1].setAttribute('cy',y)
  })
 }
 function draw(s,clock,angle){
  part('Spin').rotation.y=angle
  part('Wafer').position.y=s.lift
  part('Wafer').visible=s.lift<73
  part('Arm').rotation.y=s.swing*.98
  grips.forEach(g=>g.position.x=s.open*5)
  rings.forEach((o,i)=>o.position.y=-64*(1-s.rings[i]))
  const u=filmMat.uniforms
  u.fresh.value.set(fluids[s.film]);u.old.value.set(fluids[s.previous])
  u.age.value=s.replaced*1.16-.08;u.reach.value=s.wet
  u.clock.value=clock;u.wet.value=s.wet
  top.visible=lower.visible=s.wet>.01
  jetMat.color.set(fluids[s.film])
  feed.material.color.set(s.supply>.01?fluids[s.film]:'#708699')
  tracer.visible=s.supply>.01&&mode!==1&&mode!==2
  for(let i=0;i<24;i++)point(tracer,i,0,-267+(i*10.5+clock*70)%252,5.1)
  tracer.instanceMatrix.needsUpdate=true
  sprayMat.color.set(fluids[s.film])
  if(s.replaced<1)sprayMat.color.lerp(oldInk.set(fluids[s.previous]),1-s.replaced)
  s.div.forEach((v,i)=>{
   part('Flap'+'AB'[i]).rotation.z=(1-v)*(i?-1:1)*Math.PI/2
   const here=s.fling&&s.route===2-i
   for(const [name,on] of [['Recover',v>.99],['Drain',v<.01]]){
    const m=part(name+'AB'[i]).material
    m.userData.base??=m.color.clone()
    m.color.copy(m.userData.base);if(here&&on)m.color.copy(sprayMat.color)
   }
  })
  spray.visible=mode!==4&&s.fling
  for(const j of jets){j.visible=s.supply>.02;j.scale.x=j.scale.z=s.supply}
  let count=0
  // Droplets leave with both radial and tangential velocity.
  if(s.fling){
   const strong=s.supply>0?1:.55
   const wall=[181,212,243][s.route],port=[175,214,244][s.route]
   const limit=(-150+Math.sqrt(22500+1.81*(wall*wall-22500)))/1.81
   for(let i=0;i<102;i++){
    const a=tau*i/102+clock*.24
    for(let j=0;j<4;j++){
     const f=((clock*1.9+i*.618)%1+j)*.25,d=limit*f
     const y=(i%3?1.5:-1.5)-d*d*.001
     point(spray,count++,(150+d)*Math.cos(a)+.9*d*Math.sin(a),y,(150+d)*Math.sin(a)-.9*d*Math.cos(a),s.wet*strong)
    }
   }
   for(let k=0;k<9;k++){
    const a=-(.05+k*.37)
    for(let j=0;j<16;j++){
     const f=(j+(clock*15+k*.6)%1)/16
     point(spray,count++,wall*Math.cos(a),-4-216*f,wall*Math.sin(a),1.45*strong)
    }
   }
   // Down the port, then through the diverter: straight on to recovery, sideways to drain.
   const v=s.route?s.div[2-s.route]:1,side=s.route===2?1:-1
   for(let j=0;j<24;j++){
    const f=(j+clock*17)%24/24,y=-227-f*112
    const bend=v<.5?Math.min(1,Math.max(0,(y+280)/-14)):0
    if(f>.45)point(spray,count++,port+side*22*bend,y,-9,1.6*strong)
    else point(spray,count++,port,y,-9,1.6*strong)
   }
  }
  spray.count=count;spray.instanceMatrix.needsUpdate=true
  mist.visible=s.speed>.02&&s.exhaust>.5
  for(let i=0;i<60;i++){
   const f=(i/60+clock*.45)%1
   point(mist,i,-175+3*Math.sin(50*f),-26-240*f,-9-4*Math.cos(60*f),1.2)
  }
  mist.instanceMatrix.needsUpdate=true
  controls.update();renderer.render(scene,camera);mark(s)
 }
 return {draw,view,controls,highlight,onPick(fn){tags.forEach(({el},i)=>el.onclick=()=>fn(keys[i]))},toggle(){show=!show;labels.hidden=!show;lines.style.display=show?'':'none';return show}}
}
