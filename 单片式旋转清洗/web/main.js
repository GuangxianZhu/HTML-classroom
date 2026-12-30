import {model} from './model.js'
import {steps,times,duration} from './cycle.js'
import {Controller,states} from './control.js'
import {lab} from './lab.js'
const el=id=>document.getElementById(id)
const names=['内环','中环','外环']
const outlet=s=>s.route===0?'水排放':'AB'[2-s.route]+(s.div[2-s.route]>.5?' 回收':' 排废')
// Darker inks keep the liquid labels legible on light panels.
const fluidInk={A:'#995000',B:'#7043AA',W:'#006C93',off:'#344653'}
const inks=[fluidInk.W,fluidInk.B,fluidInk.A]
const pad=i=>String(i).padStart(2,'0')
function select(container,i){
 Array.from(el(container).children).forEach((b,k)=>{
  b.classList.toggle('sel',i===k);b.setAttribute('aria-pressed',String(i===k))
 })
}
function section(s){
 const flowing=s.supply>.05||s.dry&&s.fling
 const current=flowing?s.route:-1
 const ink=inks[current]||'#a2bccd'
 el('dest').textContent=flowing?'→ '+outlet(s):'停止供液'
 const svg=['<path fill="#385770" d="M4 43H75V49H4Z"/><text x="7" y="34" fill="#4D5963" font-size="12">晶圆右缘</text>']
 for(let k=0;k<3;k++){
  const x=140+k*56,y=68-k*8-46*s.rings[k]
  const col=current===k?ink:'#586573'
  svg.push('<path d="M'+(86+k*10)+' '+y+' L'+x+' '+(y+10+k*5)+' V110" stroke="#98A4AD" fill="none" stroke-linejoin="round" stroke-width="5"/>',
    '<path d="M'+(84+k*10)+' '+y+'h8" stroke="'+inks[k]+'" stroke-width="6"/>',
    '<path d="M'+(x-46)+' 97v25h56v-25" fill="none" stroke="#75818C" stroke-width="3"/>',
    '<text x="'+(x-18)+'" y="'+(k?176:142)+'" fill="'+col+'" text-anchor="middle" font-size="12">'+(k?'AB'[2-k]:'水排放')+'</text>')
  // Diverter below the A and B channels: left leg drains, right leg recovers.
  if(k){
   const on=s.div[2-k]>.5,here=current===k
   for(const [side,name,open] of [[-1,'废',!on],[1,'收',on]]){
    const c=open?(here?ink:'#4D5963'):'#C9D1D7'
    svg.push('<path d="M'+(x-18)+' 122v7l'+side*13+' 9v8" stroke="'+c+'" stroke-width="'+(open?4:2)+'" fill="none"/>',
     '<text x="'+(x-18+side*13)+'" y="159" fill="'+(open?c:'#586573')+'" text-anchor="middle" font-size="11">'+name+'</text>')
   }
  }
 }
 if(flowing){
  const end=133+current*56
  svg.push('<path d="M7 41H73 Q'+end+' 41 '+end+' 56 V114 h-12" stroke="'+ink+'" stroke-width="3" fill="none"/>',
  '<path d="M76 37l8 4-8 4z M'+(end-4)+' 78l4 8 4-8z" fill="'+ink+'"/>')
 }
 el('section').innerHTML=svg.join('')
 el('heights').innerHTML=names.map((n,i)=>'<span>'+n+' <b>'+(s.rings[i]>.99?'高':s.rings[i]<.01?'低':'移动')+'</b></span>').join('')
}
async function init(){
 const scene=await model(el('stage'))
 el('msg').hidden=true
 const c=new Controller()
 c.select(11.6);window.__spin={c,scene}
 let clock=0,angle=0,rate=1,prev=-1,diagram='',dirty=true,update=()=>{}
 function refresh(){
  const s=c.pose,i=s.step,{t:time,moving,run}=c
  const stateKey=[i,c.d,c.phase,c.surface,c.hold,s.fluid,c.completed].join()
  if(prev!==stateKey){
   const [,title,intro,lesson]=steps[i]
   el('title').textContent=c.locked?c.phase:c.ready?(c.completed?'本片已完成':'等待启动'):title
   el('intro').textContent=c.locked?c.surface+' · '+c.quality+'。点模型下方的状态条查看原因与处理流程。':c.ready?(c.hold?'W02 禁止下一片，需模拟维护验证。':c.completed?'本片已移出。可重新演示，或点工序查看单步快照。':'空腔已确认，可启动新一片。'):intro
   el('lesson').textContent=lesson
   el('number').textContent='STEP  '+pad(i+1)+' / 08'
   document.body.style.setProperty('--fluid',fluidInk[s.fluid])
   select('steps',c.ready&&!c.completed?-1:i);prev=stateKey
  }
  const sig=[stateKey,c.state,s.route,s.supply>.05,s.switching,s.fling,...s.div.map(x=>x>.5),...s.rings.map(x=>x.toFixed(2)),s.speed.toFixed(1)].join()
  if(sig!==diagram){
   section(s)
   el('phase').textContent=c.locked||c.ready||c.d===3?states[c.state]:s.switching&&s.supply?(s.fluid==='W'?'边冲水边换环':'供液中 · 切阀'):s.speed<.01?'主轴停止':s.speed>1.1?'加速甩干':s.fluid==='off'?'主轴旋转':!s.supply?'未出液':s.fluid==='W'?'DIW · 漂洗':'药液 '+s.fluid+' · 供液'
   diagram=sig
  }
  el('play').disabled=!c.startOK&&!(c.preview&&c.canSeek)
  el('pause').disabled=(!c.normal&&![4,5].includes(c.d)&&!c.completed)
  el('scrub').disabled=!c.canSeek
  for(const b of el('steps').children)b.disabled=!c.canSeek
  el('pause').textContent=c.completed?'重播':moving?'暂停':'继续'
  if(c.completed&&!c.startOK)el('pause').disabled=true
  el('timer').textContent=(c.preview?'快照 ':c.locked?'处理 ':c.ready?'待机 ':'演示 ')+pad(Math.floor(time))+' / '+duration+' s'
  el('scrub').value=Math.round(time/duration*1000)
  update();dirty=true
 }
 function jump(i){
  c.select(times[i]+steps[i][4]*[.84,.93,.57,.17,.57,.7,.47,.96][i]);refresh()
 }
 steps.forEach(([name],i)=>{
  const b=document.createElement('button')
  b.innerHTML='<span>'+pad(i+1)+'</span>'+name;b.onclick=()=>jump(i);el('steps').append(b)
 })
 function camera(i){scene.view(i);select('views',i);dirty=true}
 Array.from(el('views').children).forEach((b,i)=>b.onclick=()=>camera(i))
 Array.from(el('speed').children).forEach((b,i)=>b.onclick=()=>{rate=[.5,1,2][i];select('speed',i)})
 scene.controls.addEventListener('change',()=>dirty=true)
 new ResizeObserver(()=>dirty=true).observe(el('stage'))
 el('tags').onclick=()=>{
  const val=scene.toggle()
  el('tags').classList.toggle('sel',val);el('tags').setAttribute('aria-pressed',String(val));dirty=true
 }
 el('home').onclick=()=>{scene.view();dirty=true}
 el('about').onclick=()=>el('notes').showModal()
 el('scrub').oninput=e=>{c.select(duration*Number(e.target.value)/1000,true);refresh()}
 el('play').onclick=()=>{if(c.play())angle=clock=0;refresh()}
 el('pause').onclick=()=>{
  if(c.completed){el('play').click();return}
  if(c.preview&&!c.moving)c.preview=false
  c.moving=!c.moving;refresh()
 }
 update=lab(c,scene,refresh,camera)
 refresh()
 const gap=new URLSearchParams(location.search).has('lite')?200:0
 let last=performance.now(),drawn=-gap
 function tick(now){
  const dt=Math.min((now-last)/1000,gap?.5:.1)*rate;last=now
  const active=c.moving&&!el('notes').open&&!document.hidden
  if(active){
   c.tick(dt)
   if(!c.preview)refresh()
  }
  const s=c.pose
  if(active){clock+=dt;angle+=dt*1.75*s.speed}
  if((dirty||(active&&s.speed>0))&&now-drawn>=gap){scene.draw(s,clock,angle);dirty=false;drawn=now}
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
init().catch(e=>{console.error(e);el('msg').textContent='三维视图加载失败，请使用支持 WebGL 2 的浏览器打开。'})
