import {objects,points,types,alarm,alarms,alarmRule,states,seq,events,transition,READY,STOP} from './control.js'
import {alarmPage,alarmTab,updateAlarms} from './alarm-tables.js'
const $=id=>document.getElementById(id)
const item=id=>points.find(p=>p.id===id)
const show=(id,html)=>{const node=$(id);if(node&&node.innerHTML!==html)node.innerHTML=html}
const code=i=>'S'+String(i).padStart(2,'0')
const head=(title,body)=>'<h3>'+title+'</h3><p class="guide">'+body+'</p>'
const refs=ids=>'<div class="refs">'+ids.map(id=>'<button data-point="'+id+'" title="'+item(id).name+'"></button>').join('')+'</div>'
const btn=(op,label)=>'<button class="labbtn" data-op="'+op+'">'+label+'</button>'
const options=(dict,key)=>Object.entries(dict).map(([id,a])=>'<option value="'+id+'" '+(key===id?'selected':'')+'>'+a[1]+'</option>').join('')
const sig=(v,p)=>typeof v==='boolean'?Number(v):v+' '+p.unit
const cards=(key,obj)=>'<button data-object="'+key+'" class="card"><div class="bar"><span class="objname">'+obj[0]+'</span><span id="sum'+key+'" class="good"></span></div><p>'+obj[2]+'</p><div class="muted">'+points.filter(p=>p.object===key).map(p=>p.id).join(' · ')+' ↗</div></button>'
const matrix=()=>'<div class="matrix"><table><thead><tr><th>状态 ＼ 事件</th>'+events.map(e=>'<th>'+e+'</th>').join('')+'</tr></thead><tbody>'+states.map((name,i)=>'<tr data-state="'+i+'"><td>'+code(i)+' '+name+'</td>'+events.map((e,k)=>'<td><button data-cell="'+i+'-'+k+'" aria-label="'+name+' 遇到 '+e+'">'+transition(i,k).result+'</button></td>').join('')+'</tr>').join('')+'</tbody></table></div>'
export function lab(c,scene,refresh,view){
 const pane=$('pane'),nav=$('nav')
 let mode='causes',selected='W01'
 let alarmEvents=false,tracked='',preferred=null
 function eventGrid(){
  const title=alarmEvents?'18 个状态 × 13 条报警':'18 个状态 × 8 类事件'
  const columns=alarms.map(a=>'<th data-event="'+a.id+'" class="'+(a.heavy?'bad':'warn')+'">'+a.id+'<br>'+a.name+'</th>').join('')
  const rows=alarmEvents?states.map((name,i)=>'<tr data-state="'+i+'"><td>'+code(i)+' '+name+'</td>'+
   alarms.map((a,k)=>'<td><button data-cell="'+i+'-'+k+'" aria-label="'+name+' 遇到 '+a.id+' '+a.name+'">'+alarmRule(i,a.id).result+'</button></td>').join('')+'</tr>').join(''):''
  const grid=alarmEvents?'<div class="matrix alarmEvents"><table><thead><tr><th>状态 ＼ Alarm</th>'+columns+'</tr></thead><tbody>'+rows+'</tbody></table></div>':matrix()
  return '<div class="bar"><h3>'+title+'</h3>'+btn('track','跟随当前')+'</div><div class="ops eventTabs"><button data-op="summary" class="'+(alarmEvents?'':'sel')+'">事件总表</button><button data-op="detail" class="'+(alarmEvents?'sel':'')+'">展开 Alarm 事件</button>'+btn('trials','报警表')+'</div>'+
   '<p class="guide">'+(alarmEvents?'绿行为当前状态。首发重报警选中中断前的工序。横向滚动可看全部报警。':'轻报警和重报警各占一列。点「展开 Alarm 事件」逐条查看 W01～H10。')+'</p><div id="rule" class="matrixNote"></div>'+grid+
   (alarmEvents?'<p>— 表示本段不检查此事件。记录保留原状态，停机后零速锁定。点单元格查看条件和去向。</p>':'<p>¹ 重报警优先于本段完成。² 条件不满足时保持或拒绝。启动列指教学重演，暂停、拖动和跳步属于观察操作。</p><details><summary>为什么水洗要分成两个状态？</summary><p>同样收到漂洗结束，水洗 1 要切 B 回收，水洗 2 则要收臂甩干。去向不同，所以分开。表内把各段计时和反馈合成“本段完成”。未覆盖掉电重启、通信故障、手动检修或搬送握手。</p></details>')
 }
 let tab=0,filter='all',group='all',focus='',pair=null,lastState=-1
 const value=id=>sig(c.q[id],item(id))
 function inspect(key,id=''){
  group=key;focus=id;filter='all';open(2)
  if(key!=='all')view(objects[key][3])
 }
 function open(n,detail=false,pick=null){
  tab=n;lastState=-1
  alarmEvents=detail;preferred=pick;tracked=''
  document.querySelector('main').classList.toggle('eventView',n===3&&detail)
  document.querySelector('main').classList.toggle('alarmView',n===4)
  document.querySelector('main').classList.remove('expanded')
  document.querySelector('main').classList.toggle('training',n!==0)
  $('lab').hidden=!n
  Array.from(nav.children).forEach((b,i)=>{b.classList.toggle('sel',n===i);b.setAttribute('aria-pressed',String(n===i))})
  scene.highlight(n===2?group:'all')
  let html=''
  if(n===1)html=head('8 组控制对象','点卡片或模型标注，定位对应部件与实时 I/O。防护和供液外围仅模拟信号。')+Object.entries(objects).map(([key,obj])=>cards(key,obj)).join('')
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
   selected=c.stop?.first||c.active[0]||selected
   mode='causes'
   html=alarmPage()
  }
  if(n===5){
   html=head('动作许可与互锁','逐条对照工序、输入和命令。许可表示条件满足，输出还取决于当前步骤。点信号可查看对应部件。')+
   '<div class="ops">'+btn('trials','去注入故障')+'</div>'+
   c.locks.map(([name,,desc,ids],i)=>'<div class="card"><div class="bar"><b>'+name+'</b><span id="gate'+i+'"></span></div><p id="desc'+i+'">'+desc+'</p><div class="warn" id="why'+i+'"></div>'+refs(ids.split(' '))+'</div>').join('')+
   '<p class="guide">重故障共用关液、撤销驱动和禁止跳步的处理。急停与门回路是输入示意。此逻辑不能用于实机。</p>'
  }
  pane.innerHTML=html;pane.scrollTop=0
  if(n===4)alarmTab(c,mode,selected)
  if($('group'))$('group').onchange=e=>inspect(e.target.value)
  update();refresh()
 }
 function rule(){
  const chosen=preferred||c.stop?.first||c.active[0]||'H04'
  const origin=c.stop?.first===chosen?c.stop.at:c.state
  const [i,k]=pair||(alarmEvents?[origin,alarms.findIndex(a=>a.id===chosen)]:[c.state,c.state===STOP?4:c.locked?7:c.active.length?2:c.ready||c.state===14?0:1])
  const a=alarmEvents?alarms[k]:null
  const r=a?alarmRule(i,a.id):transition(i,k)
  const label=a?a.id+' '+a.name:k===1&&i<14?seq[i][2]:events[k]
  show('rule','<b>'+code(i)+' '+states[i]+' × '+label+' → '+r.result+'</b><p>'+(a?a.condition+'。':'')+r.desc+'</p>')
  pane.querySelector('.matrix .chosen')?.classList.remove('chosen')
  const cell=pane.querySelector('[data-cell="'+i+'-'+k+'"]')
  cell.classList.add('chosen')
  for(const th of pane.querySelectorAll('[data-event]'))th.classList.toggle('firing',c.active.includes(th.dataset.event)||c.latched.has(th.dataset.event))
  const row=pane.querySelector('[data-state="'+c.state+'"]')
  pane.querySelector('.current')?.classList.remove('current');row.classList.add('current')
  if(!pair){
   const box=pane.querySelector('.matrix')
   box.scrollTop+=cell.getBoundingClientRect().top-box.getBoundingClientRect().top-box.clientHeight/2
   if(alarmEvents)box.scrollLeft+=cell.getBoundingClientRect().left-box.getBoundingClientRect().left-box.clientWidth/2
  }
 }
 function update(){
  const q=c.q,heavy=c.locked,ids=[...new Set([...c.latched,...c.active])]
  const flag=$('alertFlag'),a=nav.children[4],any=!!ids.length
  a.classList.toggle('alarm',any);a.classList.toggle('trip',heavy)
  flag.hidden=!any;flag.classList.toggle('heavy',heavy)
  $('hint').hidden=any
  if(any)flag.textContent=(heavy?'重故障 · ':'轻故障 · ')+ids[0]+' '+alarm(ids[0]).name+'  ›'
  if(!tab)return
  const status=heavy?'重故障锁存':c.state===READY?'等待启动':c.state===14?'周期完成':!c.moving?'观察暂停':c.run?'连续演示':'单步观察'
  const meter=(label,s)=>'<div><small>'+label+'</small><strong>'+s+'</strong></div>'
  show('live','<div class="bar"><b>'+code(c.state)+'　'+states[c.state]+'</b><span class="'+(heavy?'bad':'good')+'">'+status+' · 教学模拟</span></div><div class="meters">'+meter('实测 / 给定 · rpm',q.AI01+' / '+q.AO01)+meter('实测 / 给定 · L/min',q.AI02+' / '+q.AO02)+meter('选通命令',q.DO07?'A 回收':q.DO08?'纯水排废':q.DO09?'B 回收':'已关阀')+'</div>')
  $('response').hidden=!any&&!c.sources.size
  $('response').classList.toggle('heavy',heavy)
  const pending=[...c.sources].filter(id=>!ids.includes(id))
  const msg=ids.map(id=>id+(c.ack.has(id)?' 已确认':' 未确认')).join('、')
  show('reason',(heavy?'首发 '+c.stop.first+' · '+states[c.stop.at]+' 中断。':'')+msg+(pending.length?' 待触发 '+pending.join('、')+(pending.includes('H09')?' · '+c.low.toFixed(1)+' / 0.8 s':''):'')+(heavy?'　'+(c.resetReason||'允许复位至待机'):''))
  pane.parentNode.querySelector('[data-op="reset"]').disabled=!!c.resetReason
  pane.parentNode.querySelector('[data-op="confirm"]').disabled=!ids.some(id=>!c.ack.has(id))
  pane.parentNode.querySelector('[data-op="clear"]').disabled=!c.sources.size
  const h=c.history[0]
  show('latest','最近事件　'+h.text)
  if(tab===1){
   const summaries={chuck:q.DI02?'已夹紧':q.DI03?'已松开':'未确认',motor:value('AI01'),arm:q.DI06?'中心位':q.DI07?'退避位':'未确认',
    ring:[['DI08','DI09'],['DI10','DI11'],['DI12','DI13']].map(([hi,lo])=>q[hi]?'高':q[lo]?'低':'—').join(' / '),
    feed:value('AI02'),back:q.DO11?'下阀开':'下阀关',exhaust:value('AI03'),protect:heavy?'已锁存':any?'预警':'正常'}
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
  const key=[...ids].join()
  if(tab===3&&(lastState!==c.state||tracked!==key)){rule();tracked=key}
  if(tab===4){
   updateAlarms(c,mode,selected)
   if(!$('history').hidden)show('history',c.history.map(h=>'<div class="evt"><code>'+h.time+' s</code>　'+h.state+' · '+h.text+'</div>').join(''))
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
  if(cell){pair=cell.split('-').map(Number);return rule()}
  if(fault||b.dataset.alarm){
   selected=fault||b.dataset.alarm
   const groupKey=alarm(selected).obj
   scene.highlight(groupKey)
   view(objects[groupKey][3])
   if(fault)c.toggle(fault)
  }
  if(op==='confirm')c.confirm()
  if(op==='clear')c.clear()
  if(op==='reset')c.reset()
  if(op==='track'){pair=null;preferred=null;pane.querySelector('.matrix').scrollLeft=0;rule()}
  if(op==='detail'||op==='summary'||op==='events')return open(3,op!=='summary',op==='events'?selected:null)
  if(op==='trials')return open(4)
  if(op==='locks')return open(5)
  if(op==='all')return inspect('all')
  if(['causes','effects','history'].includes(op)){
   mode=op;alarmTab(c,mode,selected)
  }
  if(op==='expand'){
   const wide=document.querySelector('main').classList.toggle('expanded')
   b.textContent=wide?'并看模型':'展开大表'
  }
  refresh()
 }
 return update
}
