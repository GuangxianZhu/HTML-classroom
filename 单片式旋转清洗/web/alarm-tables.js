import {alarms,alarm,waitText} from './alarms.js'
import {plan,actionNames,stops,autoDo,rescueSteps,recoverySteps} from './sequence.js'
const $=k=>document.getElementById(k)
const tabs={quiz:'先猜再试',causes:'报警一览',effects:'四种停法',route:'救援与回收',history:'事件记录',events:'状态事件'}
// Question, options with their own feedback, right index, injected fault, what to watch.
export const quizzes=[
 ['药液 A 冲到第 4 秒，流量突然掉到 0。纯水那一路还好用。先做什么？',[
  ['关液，马上甩干','甩得掉大部分药液，甩不掉贴着表面的那一层。它还在继续反应。'],
  ['切到纯水冲一遍，再甩干','对。先把药液换成水，反应停下来，再甩干。'],
  ['等流量恢复，继续做完','断了多久、这段时间片上发生了什么都不知道，补时间也补不准。']],1,'H09',
  '看环下面的切换阀：先指到排废，纯水阀才开，挡液环一直不动。顺序反过来，水会冲进药液回收。','资料：专利 JP2010109347A 写了药液留在片上会反应过头、损伤基板，所以异常时先冲洗。'],
 ['还是第 4 秒，这次流量正常，排气突然不够了。也冲水再甩干吗？',[
  ['不冲，关液停下','对。这台教学机没有备用排气，所以宁可牺牲这一片。'],
  ['也冲水，片最重要','冲水和 1900 rpm 甩干都会起雾。没有排气，带药的雾会散在腔里。'],
  ['先不管，做完这片','药液还在喷，雾却抽不走，时间越长越糟。']],0,'H04',
  '注入后有 1 秒计时，抽力一直低于 60 Pa 才停。停完片上仍然标着「带 A」。','本课假设：没有备用排气。真机要看它的排气设计。'],
 ['还是第 4 秒，流量计坏了，读数无效。冲水救这片吗？',[
  ['冲，开了水阀就有水','水阀开了，水有没有出来还得靠这只流量计看。它坏了，就没法确认冲过。'],
  ['不冲，停下等人判定','对。确认不了的冲洗不能算冲洗。'],
  ['按时间做完就行','阀开够 9 秒，不等于片上冲够 9 秒。这正是流量计存在的原因。']],1,'H15',
  '和第一题比：都是「没看到流量」，第一题能救，这题不能。差别在还有没有办法确认水来了。','推断：由本机只有一只总流量计推出来。'],
 ['屏幕上同时跳出 H01 急停 和 H06 驱动未就绪。先查哪个？',[
  ['查急停','这一次碰巧对。但驱动器先坏、有人再按急停，屏幕上也是这两条。'],
  ['查驱动器','这一次会白跑一趟：驱动是被急停切断的，它自己没坏。'],
  ['先看记录里谁先来','对。看完先后，再决定去哪边。']],2,'H01',
  '打开「事件记录」看扫描号，再点下面的「对照实验 · 驱动先发」比一比。','推断：急停会切断驱动，是本机的接法。']
]
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
const meta=a=>a.id==='T07'?'2 → D8':a.id==='H09'?'3 / 2':a.stop?String(a.stop):'提示'
const b=(op,label)=>'<button data-op="'+op+'">'+label+'</button>'
export const alarmPage=()=>'<div class="ops alarmTabs">'+Object.entries(tabs).map(([k,v])=>b(k,v)).join('')+b('expand','展开大表')+'</div><div id="explanation"></div><div id="alarmFocus"></div><div id="alarmBody"></div>'
const table=(head,rows,cls='')=>'<div id="alarmScroll" tabindex="0"><table id="faultGrid" class="'+cls+'"><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
function list(){
 return table(['报警 / 停法','模拟','什么时候报','可能的原因','人先看哪里','怎么算解除','检查时机','信号现在值','会带出谁'],alarms.map(a=>
  '<tr id="a'+a.id+'"><th><button class="choose" data-alarm="'+a.id+'"><span class="'+(a.heavy?'bad':'warn')+'">'+a.id+'</span> '+a.name+'<span class="device">'+(a.stop?'停法 '+meta(a):'提示')+' · '+(a.heavy?'需复位':'预警')+'</span></button></th>'+
  '<td class="trial"><button class="labbtn" data-fault="'+a.id+'"></button><small id="st'+a.id+'"></small></td>'+
  '<td class="threshold">'+escape(a.condition)+'<br><b>'+waitText(a)+'</b></td><td class="explain">'+a.cause+'</td><td class="explain">'+a.action+'</td>'+
  '<td class="threshold">'+escape(a.clear)+'</td><td class="threshold">'+a.when+'</td><td class="reading" id="input'+a.id+'"></td><td class="threshold">'+a.chain+'</td></tr>'))
}
function matrix(){
 return table(['停法 / 定位','介质阀','主轴','摆臂与环','夹爪','排气','晶圆与下片','依据'],stops.map((row,i)=>
  '<tr id="kind'+i+'"><th><button class="choose" data-kind="'+i+'">'+(i?i+' · ':'')+actionNames[i]+'<span class="device">'+['W01、W03','H01、H02','其他重报警、H09 不满足时','H09 支路故障或水洗续冲','W02'][i]+'</span></button></th>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>'),'effects')
}
const path=(prefix,names,details)=>names.slice(1).map((name,i)=>'<div class="path" id="'+prefix+(i+1)+'"><b>'+prefix+(i+1)+'　'+name+'</b><span>'+details[i]+'</span></div>').join('')
function route(){
 return '<div class="routeIntro">模拟保障可用时才申请救援。已开水后可注入断水，观察失败出口。</div><div class="ops rescueTools">'+b('water','救援水断供')+b('T10','救援机构卡滞')+b('H08','丢环位')+b('H01','急停')+b('T11','回收卡滞')+'</div>'+
 '<div id="rinseExercise"><div class="ops">'+b('finishRinse','模拟独立工艺中断 · 续冲')+'</div><p class="guide">在正常水洗且水路连续时，可注入独立工艺中断，仅补足有效时间。水路本身失效时不允许续冲。</p></div><h3>救援 D4</h3>'+path('S',rescueSteps,['已沾药，夹持、门锁、洗速与排气均有效','验证药液已隔离，保持关水','环不动，A、B 两只切换阀都确认在排废位，限时 1 s','纯水流量达到给定范围，限时 0.8 s','有效冲洗 6 s，失流即中止','关水后只退臂，环留着挡水，限时 3 s','升速限时 5 s，达速后甩干 3 s','在 D5 统一确认停稳，超时进 D8'])+
 '<h3>回收 D7</h3>'+path('R',recoverySteps,['确认机械、表面及质量状态','复位不产生动作，等待独立授权','仅冲洗及甩干完成且可交接时允许。先降环，再松爪、取片','模拟外部受控处置，不演示实机取片','验证空腔后返回待机','回收超时或故障，退回停止与锁定'])+
 '<p class="guide">本模型额外假设纯水能力、化学相容性、上下支路、门锁和药液隔离可独立验证。总流量计无法证明两面均有水。已冲洗不代表晶圆合格。</p>'
}
export function alarmTab(c,mode,selected,answer){
 for(const el of document.querySelectorAll('.alarmTabs [data-op]'))el.classList.toggle('sel',el.dataset.op===mode)
 $('explanation').textContent={
  quiz:'先选一个答案，左边的机器就会真的出这个故障。选错也会演示。做完一题，按红条上的按钮处理完再做下一题。',
  causes:'点报警名看机器会自动做什么。「持续」是滤波时间，信号闪一下不算；急停和开门不等。原因是推断，阈值和时间是本课假设。',
  effects:'点行定位受影响的机构。停法可随反馈升级，标号不等同于驱动停止类别。',
  history:'按仿真时间倒序。并发按扫描号分组，首发记录与根因判断分开。',
  route:'绿色为当前步骤。停机报警优先，救援失败不重试。'
 }[mode]
 const body=$('alarmBody')
 body.innerHTML=mode==='causes'?list():mode==='effects'?matrix():mode==='route'?route():mode==='history'?'<div id="history"></div>':
 quizzes.map(([q,options,right,,watch,basis],i)=>'<div class="box"><h3>0'+(i+1)+'　'+q+'</h3><div class="ops choices">'+options.map(([x],j)=>'<button data-answer="'+i+'-'+j+'">'+x+'</button>').join('')+'</div>'+
 (answer?.[0]===i?'<p class="said"><b class="'+(answer[1]===right?'good':'warn')+'">你选了「'+options[answer[1]][0]+'」</b>　'+options[answer[1]][1]+'</p>'+(answer[1]===right?'':'<p><b class="good">应该选「'+options[right][0]+'」</b>　'+options[right][1].replace('对。','')+'</p>')+'<p><b>看什么</b>　'+watch+'</p><p class="muted">'+basis+'</p>':'')+'</div>').join('')+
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
   text($('st'+k),on?'报警中':c.latched.has(k)?'已锁存':src?(row.filter&&!c.has(k)?'计时 '+(c.age[k]||0).toFixed(1)+' s':'待检测'):'')
   text($('input'+k),row.key.split(' ').map(id=>id+' '+(Number.isNaN(q[id])?'无效':Number(q[id]))).join(' · '))
  }
  const snap=c.snapshots[selected]
  const msg='<b>'+a.id+' '+a.name+' · 机器自动做</b>　'+autoDo[a.stop]+'。'+(a.heavy?'之后要排除原因、确认、停稳，才能复位。':a.stop===4?'修好后做维护验证，才能投下一片。':'不影响复位，也不影响投下一片。')+(snap?'最近检出 '+snap.reading+' '+snap.relation:'')+
   '<div class="ops">'+b('effects','看停法 '+meta(a))+b('route','救援与回收')+b('locks','核对互锁')+'</div>'
  if(focus.dataset.msg!==msg){focus.innerHTML=msg;focus.dataset.msg=msg}
 }else if(mode==='effects'){
  const kind=c.stop?.first===selected?c.stop.kind:a.id==='H09'&&(!['A','B'].includes(plan[c.p]?.liq)||c.sources.has('common'))?2:a.stop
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
  for(const el of $('alarmBody').querySelectorAll('[data-op]'))el.disabled=el.dataset.op==='finishRinse'?!(c.normal&&plan[c.p].liq==='W'&&plan[c.p].dose&&c.qualified&&c.effective>0):el.dataset.op==='T11'?c.d!==7:el.dataset.op==='water'?c.d!==4||c.s>5:el.dataset.op==='T10'?c.d!==4||c.s>6:el.dataset.op!=='H01'&&c.d!==4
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
