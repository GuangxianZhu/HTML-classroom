import {objects,points,types,alarm,alarms,Controller,startOf} from './control.js'
import {states,phases,plan,events,transition,E,actionNames,eventGroups} from './sequence.js'
import {alarmPage,alarmTab,updateAlarms,answerKey} from './alarm-tables.js'
const $=id=>document.getElementById(id)
const item=id=>points.find(p=>p.id===id)
const show=(id,html)=>{const node=$(id);if(node&&node.innerHTML!==html)node.innerHTML=html}
const code=i=>'D'+i
const head=(title,body)=>'<h3>'+title+'</h3><p class="guide">'+body+'</p>'
const refs=ids=>'<div class="refs">'+ids.map(id=>'<button data-point="'+id+'" title="'+item(id).name+'"></button>').join('')+'</div>'
const btn=(op,label)=>'<button class="labbtn" data-op="'+op+'">'+label+'</button>'
const options=(dict,key)=>Object.entries(dict).map(([id,a])=>'<option value="'+id+'" '+(key===id?'selected':'')+'>'+a[1]+'</option>').join('')
const sig=(v,p)=>typeof v==='boolean'?Number(v):v+' '+p.unit
const cards=(key,obj)=>'<button data-object="'+key+'" class="card"><div class="bar"><span class="objname">'+obj[0]+'</span><span id="sum'+key+'" class="good"></span></div><p>'+obj[2]+'</p><div class="muted">'+points.filter(p=>p.object===key).map(p=>p.id).join(' · ')+' ↗</div></button>'
const short=r=>/D\d|R\d/.test(r)?'→ '+r:{保持:'·',拒绝:'拒',记录:'·',已读:'·'}[r]||r
const matrix=()=>'<div class="matrix"><table class="device"><thead><tr class="groups"><th></th>'+eventGroups.map(([name,ids])=>'<th colspan="'+ids.length+'">'+name+'</th>').join('')+'</tr><tr><th>状态 ＼ 事件</th>'+eventGroups.flatMap(g=>g[1]).map(k=>'<th>'+events[k]+'</th>').join('')+'</tr></thead><tbody>'+states.map((name,i)=>'<tr data-state="'+i+'"><td>'+code(i)+' '+name+'</td>'+eventGroups.flatMap(g=>g[1]).map(k=>{
 const {result}=transition(i,k),text=short(result)
 return '<td><button class="'+(text[0]==='→'?'go':'idle')+'" data-cell="'+i+'-'+k+'" aria-label="'+name+' 遇到 '+events[k]+'，'+result+'">'+text+'</button></td>'
}).join('')+'</tr>').join('')+'</tbody></table></div>'
export function lab(c,scene,refresh,view){
 const pane=$('pane'),nav=$('nav')
 let mode='causes',selected='W01'
 let alarmEvents=false,tracked=''
 const tabs='<div class="ops eventTabs">'+btn('summary','设备层')+btn('detail','工序层')+btn('track','跟随当前')+btn('routeView','救援与回收')+'<a class="labbtn" href="practice.html">自己填一张 ↗</a></div>'
 let answer=null
 function eventGrid(){
  const process='<div class="matrix"><table><thead><tr><th>步骤</th><th>进入命令</th><th>同时成立的完成条件</th><th>超时或监视</th><th>表面</th></tr></thead><tbody>'+
   phases.slice(1).map((row,i)=>'<tr data-phase="'+(i+1)+'"><td><button data-phase="'+(i+1)+'">P'+(i+1)+' '+row[0]+'</button></td>'+row.slice(1).map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
  return '<h3>'+(alarmEvents?'工序层 · P1 至 P20':'设备层 · 9 个状态，什么事会让它换状态')+'</h3>'+tabs+
  '<div id="rule" class="matrixNote"></div>'+(alarmEvents?process:matrix())+
  '<p class="guide">'+(alarmEvents?'D2、D3 才推进工序。规则只有一条：片上可能有混合液时，环先不动，切换阀先到排废。P18 先升速后计时，P20 先松开再等待移交。点步骤看判据。':'有箭头的格子才换状态，点它看理由。「·」是不用管，「拒」是按了也不接受。提示报警和「确认报警」在哪个状态都不换状态，所以没占列。绿色行是当前状态。')+'</p>'+
  '<div class="ops">'+btn('trials','查看报警')+btn('end','本片后停')+btn('abort','中止本片')+'</div>'+
  '<details><summary>同一扫描出现多个事件怎么办？</summary><p>保留全部报警。先处理停法 1，再处理停法 2，最后判断能不能救援。完成与 W02 同拍则本片结束并禁启。停止超时单独锁定。矩阵只描述课堂模型。</p></details>'
 }
 let tab=0,filter='all',group='all',focus='',pair=null,lastState=-1
 const value=id=>Number.isNaN(c.q[id])?'无效':sig(c.q[id],item(id))
 function inspect(key,id=''){
  group=key;focus=id;filter='all';open(2)
  if(key!=='all')view(objects[key][3])
 }
 function open(n,detail=false,pick=null){
  tab=n;lastState=-1
  alarmEvents=detail;tracked=''
  document.querySelector('main').classList.toggle('eventView',n===3)
  document.querySelector('main').classList.toggle('alarmView',n===4)
  document.querySelector('main').classList.remove('expanded')
  document.querySelector('main').classList.toggle('training',n!==0)
  $('lab').hidden=!n
  Array.from(nav.children).forEach((b,i)=>{b.classList.toggle('sel',(n===5?1:n)===i);b.setAttribute('aria-pressed',String((n===5?1:n)===i))})
  scene.highlight(n===2?group:'all')
  let html=''
  if(n===1)html=head('8 组控制对象','点卡片或模型标注，定位对应部件与实时 I/O。防护和供液外围仅模拟信号。')+'<div class="ops">'+btn('locks','查看动作许可与互锁')+'</div>'+Object.entries(objects).map(([key,obj])=>cards(key,obj)).join('')
  if(n===2){
   const rows=points.filter(p=>(filter==='all'||p.type===filter)&&(group==='all'||group===p.object))
   html='<div class="bar"><h3>实时 I/O · '+rows.length+' / '+points.length+'</h3><select aria-label="筛选控制对象" id="group"><option value="all">全部对象</option>'+options(objects,group)+'</select></div>'+
    '<div class="headrow"><div class="ops">'+['all',...Object.keys(types)].map(x=>'<button data-type="'+x+'" class="'+(x===filter?'sel':'')+'">'+(x==='all'?'全部':x+' '+points.filter(p=>p.type===x).length)+'</button>').join('')+'</div></div>'+
    '<p class="guide">'+(filter==='all'?'DI / AI 读反馈，DO / AO 发命令。1 表示该点成立，0 表示未成立。':types[filter])+' 点号均为教学编号。</p>'+
    (group!=='all'?'<div class="matrixNote">'+objects[group][2]+' '+btn('all','查看全部')+'</div>':'')+
    '<table class="points"><thead><tr><th>点号</th><th>信号</th><th>对象</th><th style="text-align:right">当前值</th></tr></thead><tbody>'+rows.map(p=>'<tr id="row'+p.id+'"><td><code>'+p.id+'</code></td><td>'+p.name+'</td><td><button data-object="'+p.object+'">'+objects[p.object][1]+'</button></td><td id="v'+p.id+'"></td></tr>').join('')+'</tbody></table>'+
    (!rows.length?'<p>该对象没有此类点位。请切换类型或选全部对象。</p>':'')+
    '<p class="guide">夹爪、摆臂和各环采用双位请求。0 表示松开、退避或降下，途中两个限位可能均为 0。锁存期间冻结机构并保留原位置请求。</p>'
  }
  if(n===3){
   pair=null
   html=eventGrid()
  }
  if(n===4){
   selected=alarm(c.stop?.first)?c.stop.first:c.active[0]||selected
   mode=pick||(c.locked?'route':'quiz')
   html=alarmPage()
  }
  if(n===5){
   html=head('动作许可与互锁','逐条对照工序、输入和命令。许可表示条件满足，输出还取决于当前步骤。点信号可查看对应部件。')+
   '<div class="ops">'+btn('objects','控制对象')+btn('trials','去注入故障')+'</div>'+
   c.locks.map(([name,,desc,ids],i)=>'<div class="card"><div class="bar"><b>'+name+'</b><span id="gate'+i+'"></span></div><p id="desc'+i+'">'+desc+'</p><div class="warn" id="why'+i+'"></div>'+refs(ids.split(' '))+'</div>').join('')+
   '<p class="guide">停法取决于阶段、片况和可用保障。急停与门回路是输入示意。此逻辑不能用于实机。</p>'
  }
  pane.innerHTML=html;pane.scrollTop=0
  if(n===4)alarmTab(c,mode,selected,answer)
  if(n===3)pane.querySelector('[data-op="'+(detail?'detail':'summary')+'"]').classList.add('sel')
  if($('group'))$('group').onchange=e=>inspect(e.target.value)
  update();refresh()
 }
 function rule(){
  const box=pane.querySelector('.matrix')
  for(const el of box.querySelectorAll('.chosen,.current'))el.classList.remove('chosen','current')
  let cell
  if(alarmEvents){
   const n=pair?.[0]||c.p||1,row=phases[n]
   show('rule','<b>P'+n+' '+row[0]+'</b>　'+row[2]+'。'+row[3]+(n===c.p&&!c.normal?' · 正常工序已退出':''))
   pane.querySelector('tr[data-phase="'+c.p+'"]')?.classList.add('current')
   cell=pane.querySelector('button[data-phase="'+n+'"]')
  }else{
   const hit=c.stop&&c.stop.kind
   const k=hit?(c.stop.first==='T07'?E.停止超时:[0,E.停机报警,E.停机报警,E.申请救援][c.stop.initialKind||hit]):
    c.d===7?E.启动回收:c.ready?E.启动:c.d===3?E.本片后停:E.本片完成
   const [d,e]=pair||[c.stop?.at??c.d,k]
   const r=transition(d,e)
   show('rule','<b>D'+d+' '+states[d]+' × '+events[e]+' → '+r.result+'</b><p>'+r.desc+'</p>')
   cell=pane.querySelector('[data-cell="'+d+'-'+e+'"]')
   pane.querySelector('[data-state="'+c.d+'"]').classList.add('current')
  }
  cell.classList.add('chosen')
  if(!pair){
   box.scrollTop+=cell.getBoundingClientRect().top-box.getBoundingClientRect().top-box.clientHeight/2
   box.scrollLeft+=cell.getBoundingClientRect().left-box.getBoundingClientRect().left-box.clientWidth*.6
  }
 }
 function teach(id){
  if(!c.canSeek)return
  if(id==='unknown'){
   const history=c.history,now=c.now,scan=c.scan
   Object.assign(c,new Controller({unknown:true}),{history,now,scan})
   c.log('D0 检出片况未知，锁定待判定')
  }else{
   c.select(11.6)
   if(id==='compare'){c.toggle('H06');c.tick(.1);c.toggle('H01')}
   else if(id==='drain'){c.sources.add('pool');c.toggle('H10')}
   else c.toggle(id)
  }
 }
 function update(){
  const q=c.q,heavy=c.locked,ids=[...new Set([...c.latched,...c.active])]
  const flag=$('alertFlag'),a=nav.children[4],any=!!ids.length||heavy||c.hold||!!c.sources.size
  a.classList.toggle('alarm',any);a.classList.toggle('trip',heavy)
  flag.hidden=!any;flag.classList.toggle('heavy',heavy)
  $('hint').hidden=any
  if(any)flag.textContent=(c.d===7?'回收处理':c.d===8?'停稳未证实':heavy?c.phase+' · '+c.stop?.first:c.hold?'W02 · 下片禁启':ids.length?ids[0]+' '+alarm(ids[0]).name:'模拟信号已注入')+'  ›'
  if(!tab)return
  const status=c.preview?'教学快照':c.d===4?'救援执行':c.d===7?c.auto?'可申请自动卸片':'需受控处置':heavy?'已锁存':c.hold?'维护禁启':c.completed?'本片完成':c.moving?'连续演示':'观察暂停'
  const meter=(label,s)=>'<div><small>'+label+'</small><strong>'+s+'</strong></div>'
  show('live','<div class="bar"><b>D'+c.d+' '+states[c.d]+'　'+(c.normal||c.d===4||c.d===7?c.phase:'')+'</b><span class="'+(heavy?'bad':'good')+'">'+status+'</span></div><div class="meters">'+meter('实测 / 给定 · rpm',q.AI01+' / '+q.AO01)+meter('实测 / 给定 · L/min',(Number.isFinite(q.AI02)?q.AI02:'无效')+' / '+q.AO02)+meter('选通命令',q.DO07?'A → '+(q.DI19?'回收':'排废'):q.DO09?'B → '+(q.DI21?'回收':'排废'):q.DO08?'纯水 → '+(q.DI08?'水排放':q.DI10?'B 排废':'A 排废'):'已关阀')+'</div>')
  $('response').hidden=!any
  $('response').classList.toggle('heavy',heavy)
  const pending=[...c.sources].filter(id=>!ids.includes(id)).map(id=>({water:'救援水断供',pool:'模拟积液',common:'共用路径断供'}[id]||id))
  const msg=ids.map(id=>id+(c.ack.has(id)?' 已确认':' 未确认')+(c.snapshots[id]?.relation?' '+c.snapshots[id].relation:'')).join('、')
  const statusText={4:'有效计时 '+c.effective.toFixed(1)+' s',5:'停车中，等待可信零速',6:c.resetReason||'可复位，不自动动作',7:c.r===2?(c.auto?'待授权自动卸片':'待授权受控处置'):c.phase,8:'停稳未证实，禁止移载'}
  show('reason',(c.stop?'首发 '+(c.stop.concurrent||[c.stop.first]).join(' / ')+' · '+actionNames[c.stop.kind]+'　':'')+msg+
   (pending.length?'　已注入，还没报 '+pending.join('、'):'')+(c.hold?'　W02 下片禁启':'')+'　'+(statusText[c.d]||'')+(heavy?'<br>'+c.mechanical+' · '+c.surface+' · '+c.quality:''))
  function op(name,visible,enabled=true){
   const button=$('lab').querySelector('[data-op="'+name+'"]');if(button){button.hidden=!visible;button.disabled=!enabled}
  }
  op('confirm',!!ids.length,ids.some(id=>!c.ack.has(id)));op('clear',!!c.sources.size)
  op('reset',c.d===6||c.d===8,!c.resetReason)
  op('diagnose',c.d===8,!c.faulty&&q.DI05&&q.AI01===0)
  op('verify',c.hold,c.canVerify)
  op('recover',c.d===7&&c.r===2);op('manualDone',c.d===7&&c.r===4)
  op('end',c.d===2);op('abort',c.normal||c.d===4||c.d===7)
  const current=c.normal||c.d===4
  const progress=current?c.phase+'　步骤 '+c.elapsed.toFixed(1)+' s'+(c.demand||c.stage&&(c.d===4?c.s===7:c.p===18)?' · 有效 '+c.effective.toFixed(1)+' s':'')+'　':''
  show('latest',progress+'最近事件　'+c.history[0].text)
  if(tab===1){
   const summaries={chuck:q.DI02?'已夹紧':q.DI03?'已松开':'未确认',motor:value('AI01'),arm:q.DI06?'中心位':q.DI07?'退避位':'未确认',
    ring:[['DI08','DI09'],['DI10','DI11'],['DI12','DI13']].map(([hi,lo])=>q[hi]?'高':q[lo]?'低':'—').join(' / '),
    feed:value('AI02'),back:q.DO11?'下阀开':'下阀关',exhaust:value('AI03')+' · A '+(q.DI19?'回收':q.DI20?'排废':'切换中')+' / B '+(q.DI21?'回收':q.DI22?'排废':'切换中'),protect:heavy?'已锁存':any?'预警':'正常'}
   for(const [k,v] of Object.entries(summaries))show('sum'+k,v)
  }
  if(tab===2)for(const p of points){
   const row=$('row'+p.id);if(!row)continue
   const v=$('v'+p.id)
   v.textContent=value(p.id)
   row.classList.toggle('live',!!q[p.id]);row.classList.toggle('focus',focus===p.id)
   v.className=c.invalid.has(p.id)?'bad':q[p.id]?'good':'muted'
   row.classList.toggle('abnormal',c.invalid.has(p.id))
  }
  const key=c.phase+ids.join()
  if(tab===3&&(lastState!==c.state||tracked!==key)){rule();tracked=key}
  if(tab===4){
   updateAlarms(c,mode,selected)
  }
  if(tab===5){
   c.locks.forEach(([,ok,desc,,out],i)=>{
    show('gate'+i,'<span class="'+(ok?'good':'warn')+'">'+(ok?'许可':'闭锁')+(out&&i?' · 执行中':'')+'</span>')
    show('desc'+i,desc)
    show('why'+i,c.reasons[i].length?'缺少条件 · '+c.reasons[i].join('、'):'')
   })
   pane.querySelectorAll('[data-point]').forEach(b=>{
    const id=b.dataset.point
    b.textContent=id+' '+value(id);b.classList.toggle('up',!!q[id]);b.classList.toggle('abnormal',c.invalid.has(id))
   })
  }
  lastState=c.state
 }
 Array.from(nav.children).forEach((b,i)=>b.onclick=()=>{
  group='all';filter='all';focus='';open(i)
 })
 scene.onPick(inspect)
 $('alertFlag').onclick=()=>open(4)
 $('lab').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const {op,cell,type,object,point,fault}=b.dataset
  if(object)return inspect(object)
  if(point)return inspect(item(point).object,point)
  if(type){filter=type;focus='';return open(2)}
  if(b.dataset.phase){pair=[Number(b.dataset.phase)];return rule()}
  if(cell){pair=cell.split('-').map(Number);return rule()}
  if(b.dataset.answer){
   answer=b.dataset.answer.split('-').map(Number)
   selected=answerKey(answer[0]);teach(selected);alarmTab(c,mode,selected,answer)
  }
  if(['compare','unknown','drain'].includes(op)){teach(op);mode=op==='unknown'?'route':'history';alarmTab(c,mode,selected)}
  if(b.dataset.kind){
   const k=Number(b.dataset.kind)
   selected=['W01','H01','H03','H09','W02'][k]
   scene.highlight(['feed','motor','arm','ring','feed'][k])
  }
  if(fault||b.dataset.alarm){
   selected=fault||b.dataset.alarm
   const groupKey=alarm(selected).obj
   scene.highlight(groupKey);view(objects[groupKey][3])
   if(fault){
    const seek={T01:[2],T02:[20],T03:[3],T04:[17],T05:[7],T06:[18],T07:[19],T08:[1],T09:[20,1.25],T12:[5]}[fault]
    if(c.canSeek&&seek)c.select(startOf(seek[0])+(seek[1]||0))
    if(c.canSeek&&fault==='T10'){teach('H09');c.tick(1)}
    if(c.canSeek&&fault==='T11'){teach('unknown');c.reset();c.recover();c.toggle(fault);c.manualDone();refresh();return}
    c.toggle(fault)
   }
  }
  if(['confirm','clear','reset','recover','manualDone','verify','diagnose','abort','finishRinse'].includes(op))c[op]()
  if(op==='end')c.requestEnd()
  if(op==='common'&&c.canSeek){c.select(11.6);c.toggle('common');mode='history';alarmTab(c,mode,selected)}
  if(['H01','H08','water','T10','T11'].includes(op))c.toggle(op)
  if(op==='track'){pair=null;rule()}
  if(op==='detail'||op==='summary'||op==='events')return open(3,op==='detail')
  if(op==='trials')return open(4,false,'causes')
  if(op==='routeView')return open(4,false,'route')
  if(op==='locks')return open(5)
  if(op==='objects')return open(1)
  if(op==='all')return inspect('all')
  if(['quiz','causes','effects','history','route'].includes(op)){
   mode=op;alarmTab(c,mode,selected,answer)
  }
  if(op==='expand'){
   const wide=document.querySelector('main').classList.toggle('expanded')
   b.textContent=wide?'并看模型':'展开大表'
  }
  refresh()
 }
 return update
}
