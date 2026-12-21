import {alarms,alarm} from './alarms.js'
import {actionNames,stops,rescueSteps,recoverySteps} from './sequence.js'
const $=k=>document.getElementById(k)
const tabs={quiz:'先猜再试',causes:'报警一览',effects:'四种停法',route:'救援与回收',history:'事件记录',events:'状态事件'}
const quizzes=[
 ['A 已供了 4 秒，药液支路断供。独立水路可靠，排气、隔离与排废许可均可验证。',['直接甩干','申请救援','照常做完'],1,'H09','H09 只说明供液不足。本例另给了独立水路等保证，才允许进入 D4。看模型怎样先切排废再开水。'],
 ['仍在药液 A 阶段，共用流量测点失效，无法证实供水。',['试开水排查','继续本片','停止并待判'],2,'H15','同一故障测点不能证明冲洗成功。H04 排气不足或 H08 路径异常时，本机也不救援。'],
 ['同时看到 H01 和 H06，哪一个是根因？',['一定是急停','一定是驱动','还要查时序和信号'],2,'H01','本次急停同时撤销就绪。再试独立驱动故障先发，观察事件记录。保护优先级不改写首发。']
]
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
const meta=a=>a.id==='T07'?'2 → D8':a.id==='H09'?'3 / 2':a.stop?String(a.stop):'提示'
const b=(op,label)=>'<button data-op="'+op+'">'+label+'</button>'
export const alarmPage=()=>'<div class="ops alarmTabs">'+Object.entries(tabs).map(([k,v])=>b(k,v)).join('')+b('expand','展开大表')+'</div><div id="explanation"></div><div id="alarmFocus"></div><div id="alarmBody"></div>'
const table=(head,rows,cls='')=>'<div id="alarmScroll" tabindex="0"><table id="faultGrid" class="'+cls+'"><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
function list(){
 return table(['报警 / 停法','模拟','信号与反馈','条件与延时','检查时机','解除条件','伴随关系'],alarms.map(a=>
  '<tr id="a'+a.id+'"><th><button class="choose" data-alarm="'+a.id+'"><span class="'+(a.heavy?'bad':'warn')+'">'+a.id+'</span> '+a.name+'<span class="device">'+(a.stop?'停法 '+meta(a):'提示')+' · '+(a.heavy?'需复位':'预警')+'</span></button></th>'+
  '<td class="trial"><button class="labbtn" data-fault="'+a.id+'"></button><small id="st'+a.id+'"></small></td>'+
  '<td class="reading" id="input'+a.id+'"></td><td class="threshold">'+escape(a.condition)+' · '+(typeof a.delay==='number'?a.delay?a.delay+' s':'即时':a.delay)+'</td>'+
  '<td class="threshold">'+a.when+'</td><td class="threshold">'+escape(a.clear)+'</td><td class="threshold">'+a.chain+'</td></tr>'))
}
function matrix(){
 return table(['停法 / 定位','介质阀','主轴','摆臂与环','夹爪','排气','晶圆与下片'],stops.map((row,i)=>
  '<tr id="kind'+i+'"><th><button class="choose" data-kind="'+i+'">'+(i?i+' · ':'')+actionNames[i]+'<span class="device">'+['W01、W03','H01、H02','其他重报警、H09 不满足时','H09 支路故障或水洗续冲','W02'][i]+'</span></button></th>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>'),'effects')
}
const path=(prefix,names,details)=>names.slice(1).map((name,i)=>'<div class="path" id="'+prefix+(i+1)+'"><b>'+prefix+(i+1)+'　'+name+'</b><span>'+details[i]+'</span></div>').join('')
function route(){
 return '<div class="routeIntro">模拟保障可用时才申请救援。已开水后可注入断水，观察失败出口。</div><div class="ops rescueTools">'+b('water','救援水断供')+b('T10','救援机构卡滞')+b('H08','丢环位')+b('H01','急停')+b('T11','回收卡滞')+'</div>'+
 '<div id="rinseExercise"><div class="ops">'+b('finishRinse','模拟独立工艺中断 · 续冲')+'</div><p class="guide">在正常水洗且水路连续时，可注入独立工艺中断，仅补足有效时间。水路本身失效时不允许续冲。</p></div><h3>救援 D4</h3>'+path('S',rescueSteps,['已沾药，夹持、门锁、洗速与排气均有效','验证药液已隔离，保持关水','三环全高，限时 1.5 s','纯水流量达到给定范围，限时 0.8 s','有效冲洗 6 s，失流即中止','关水后退臂、三环降下，限时 3 s','升速限时 5 s，达速后甩干 3 s','在 D5 统一确认停稳，超时进 D8'])+
 '<h3>回收 D7</h3>'+path('R',recoverySteps,['确认机械、表面及质量状态','复位不产生动作，等待独立授权','仅冲洗及甩干完成且可交接时允许','模拟外部受控处置，不演示实机取片','验证空腔后返回待机','回收超时或故障，退回停止与锁定'])+
 '<p class="guide">本模型额外假设纯水能力、化学相容性、上下支路、门锁和药液隔离可独立验证。总流量计无法证明两面均有水。已冲洗不代表晶圆合格。</p>'
}
export function alarmTab(c,mode,selected,answer){
 for(const el of document.querySelectorAll('.alarmTabs [data-op]'))el.classList.toggle('sel',el.dataset.op===mode)
 $('explanation').textContent={
  quiz:'先选择答案，模型会进入对应场景。每题独立，先完成上一次故障处理。',
  causes:'点报警名查看处置和停法。注入改变模拟信号，达到条件才报。时间、阈值均为教学假设。',
  effects:'点行定位受影响的机构。停法可随反馈升级，标号不等同于驱动停止类别。',
  history:'按仿真时间倒序。并发按扫描号分组，首发记录与根因判断分开。',
  route:'绿色为当前步骤。安全保护优先，救援失败不重试。'
 }[mode]
 const body=$('alarmBody')
 body.innerHTML=mode==='causes'?list():mode==='effects'?matrix():mode==='route'?route():mode==='history'?'<div id="history"></div>':
 quizzes.map(([q,options,right,key,why],i)=>'<div class="box"><h3>0'+(i+1)+'　'+q+'</h3><div class="ops choices">'+options.map((x,j)=>'<button data-answer="'+i+'-'+j+'">'+x+'</button>').join('')+'</div>'+
 (answer?.[0]===i?'<p><b class="'+(answer[1]===right?'good':'warn')+'">'+(answer[1]===right?'判断正确':'再想一想，建议选「'+options[right]+'」')+'</b>　'+why+'</p>':'')+'</div>').join('')+
 '<div class="ops choices">'+b('compare','对照实验 · 驱动先发')+b('common','共用路径断供')+b('unknown','模拟重启 · 片况未知')+b('drain','排废受阻并有积液')+'</div>'
 body.scrollTop=0
 updateAlarms(c,mode,selected)
 if(mode==='causes')reveal(selected)
}
export function answerKey(i){return quizzes[i][3]}
function reveal(id){
 const tr=$('a'+id),box=$('alarmScroll')
 if(tr&&box)box.scrollTop=Math.max(0,tr.offsetTop-box.clientHeight/2)
}
const text=(n,s)=>{if(n.textContent!==s)n.textContent=s}
export function updateAlarms(c,mode,selected){
 const a=alarm(selected),focus=$('alarmFocus'),q=c.q
 if(mode==='causes'){
  for(const row of alarms){
   const k=row.id,tr=$('a'+k),src=c.sources.has(k),on=c.active.includes(k)
   const button=tr.querySelector('[data-fault]')
   text(button,src?'撤除':'注入')
   button.setAttribute('aria-pressed',String(src))
   tr.classList.toggle('chosen',k===selected);tr.classList.toggle('firing',on||c.latched.has(k));tr.classList.toggle('severe',row.heavy)
   text($('st'+k),on?'报警中':c.latched.has(k)?'已锁存':src?'待检测':'')
   text($('input'+k),row.key.split(' ').map(id=>id+' '+(Number.isNaN(q[id])?'无效':Number(q[id]))).join(' · '))
  }
  const snap=c.snapshots[selected]
  const msg='<b>'+a.id+' · '+a.cause+'</b>　'+a.action+'。'+(a.heavy?'停稳、消因并确认后复位。':'')+(snap?'最近检出 '+snap.reading+' '+snap.relation:'')+
   '<div class="ops">'+b('effects','看停法 '+meta(a))+b('route','救援与回收')+b('locks','核对互锁')+'</div>'
  if(focus.dataset.msg!==msg){focus.innerHTML=msg;focus.dataset.msg=msg}
 }else if(mode==='effects'){
  const kind=c.stop?.first===selected?c.stop.kind:a.id==='H09'&&(![4,8].includes(c.p)||c.sources.has('common'))?2:a.stop
  for(let i=0;i<5;i++)$('kind'+i).classList.toggle('chosen',kind===i)
  text(focus,selected+' · '+actionNames[kind]+'　实际命令：'+(q.DO10?'上下阀开':'关液')+'，主轴 '+q.AI01+' rpm，排气请求 '+Number(q.DO12)+'，抽力 '+q.AI03+' Pa。')
 }else if(mode==='route'){
  text(focus,c.mechanical+' · '+c.surface+' · '+c.quality+'　'+(c.rescued?'冲洗与甩干已完成':c.phase))
  $('rinseExercise').hidden=c.locked
  for(const el of document.querySelectorAll('.path')){
   const here=el.id===(c.d===4?'S'+c.s:c.d===7?'R'+c.r:'')
   if(here&&!el.classList.contains('here')&&innerWidth>800){
    const box=$('alarmBody')
    const y=el.getBoundingClientRect().top-box.getBoundingClientRect().top
    if(y+el.offsetHeight>box.clientHeight||y<42)box.scrollTop+=y-box.clientHeight*.55
   }
   el.classList.toggle('here',here)
  }
  for(const el of $('alarmBody').querySelectorAll('[data-op]'))el.disabled=el.dataset.op==='finishRinse'?!(c.normal&&[6,10].includes(c.p)&&c.qualified&&c.effective>0):el.dataset.op==='T11'?c.d!==7:el.dataset.op==='water'?c.d!==4||c.s>5:el.dataset.op==='T10'?c.d!==4||c.s>6:el.dataset.op!=='H01'&&c.d!==4
 }else if(mode==='history'){
  text(focus,'保留原始输入和报警时序。历史不会随复位清空。')
  const h=$('history')
  if(+h.dataset.n!==c.history.length){
   h.innerHTML=c.history.map(e=>'<div class="evt"><code>'+e.time+' s · #'+e.scan+'</code>　'+e.state+'　'+escape(e.text)+'</div>').join('')
   h.dataset.n=c.history.length
  }
 }else{
  text(focus,c.canSeek?'选择后从药液 A 场景开始实验。':'先观察本次处理，待机后可开始下一题。')
  for(const el of $('alarmBody').querySelectorAll('button'))el.disabled=!c.canSeek
 }
 if(mode!=='causes')delete focus.dataset.msg
}
