import {alarms,alarm,monitored,ringSignal,points} from './control.js'

// Device names refer to the part the operator would inspect. They can be more
// specific than the I/O groups (e.g. door and stock switch are both utilities).
const cause={
 W01:['药液 A 供液罐','库存低位开关动作。可能是余量不足，或液位开关误报。'],
 W02:['供液过滤器','过滤器两端压差升高。可能有滤芯堵塞或压差测量偏差。'],
 W03:['腔体排气管','抽力进入预警区。可能是管路阻力增加，或排气源减弱。'],
 H01:['急停回路','急停正常信号消失。可能有急停按钮按下，或回路断开。'],
 H02:['腔体防护门','未收到关门确认。可能是门未关严，或门开关没有到位。'],
 H03:['底部接液盘','漏液检测器动作。可能是接液盘积液，或探头被液滴沾湿。'],
 H04:['腔体排气管','抽力降到停机区。可能是排气源中断、管路受阻或测量异常。'],
 H05:['晶圆卡盘夹爪','主轴请求旋转时没有夹紧确认。夹爪未到位和反馈信号丢失都可能触发。'],
 H06:['主轴驱动器','驱动就绪信号消失。可能是驱动器自身故障或使能条件丢失。'],
 H07:['上喷嘴摆臂','供液时没有中心位确认。可能是摆臂未就位或限位开关异常。'],
 H08:['内、中、外挡液环','供液请求与环位反馈不符。可能是升降机构卡滞或到位信号丢失。'],
 H09:['正背面供液总管','两阀开稳后总流量仍过低。可能是供液中断、阀未开或流量计异常。'],
 H10:['排废管路','排废通畅信号消失。可能是管路受阻，或排废状态检测异常。']
}
export const effects=[
 ['介质阀','A / 水 / B','关闭',q=>q.DO07?'A 开':q.DO08?'水开':q.DO09?'B 开':'全关'],
 ['上喷嘴','供液阀','关闭',q=>q.DO10?'开':'关'],
 ['下喷嘴','供液阀','关闭',q=>q.DO11?'开':'关'],
 ['主轴','驱动','减速停',q=>q.AI01+' rpm'],
 ['摆臂','运动','冻结',q=>q.DI06?'中心':q.DI07?'退避':'未确认'],
 ['挡液环','升降','冻结',q=>[['DI08','DI09'],['DI10','DI11'],['DI12','DI13']].map(([hi,lo])=>q[hi]?'高':q[lo]?'低':'—').join('')],
 ['夹爪','请求','保持',q=>q.DO01?'夹紧':'松开'],
 ['排气','请求','保持',q=>q.DO12?'开':'关'],
 ['本片','流程','中断',(_,c)=>c.locked?'中断':c.ready?'待机':c.t===52?'完成':'未中断'],
 ['再启动','许可','禁止',(_,c)=>c.locked?'闭锁':'允许']
]
const id=x=>document.getElementById(x)
const device=(a,c)=>a.id==='H08'&&c.demand?['内挡液环','中挡液环','外挡液环'][c.pose.route]:cause[a.id][0]
const faultName=a=>'<th scope="row"><button class="choose" data-alarm="'+a.id+'"><span class="'+(a.heavy?'bad':'warn')+'">'+a.id+' '+(a.heavy?'重':'轻')+'</span> '+a.name+'<span class="device" id="device'+a.id+'">'+cause[a.id][0]+'</span></button></th>'
const controls=a=>'<td class="trial"><button class="labbtn" data-fault="'+a.id+'">注入</button><small id="st'+a.id+'"></small></td>'
function row(a,stop){
 const contents=stop?effects.map(([, ,reaction])=>'<td class="'+(!a.heavy?'unchanged':reaction==='保持'?'kept':reaction==='冻结'?'frozen':'cutoff')+'">'+(a.heavy?reaction:'不干预')+'</td>').join(''):
  '<td class="explain">'+cause[a.id][1]+'</td><td class="threshold" id="condition'+a.id+'"></td><td class="reading" id="input'+a.id+'"></td>'
 return '<tr id="a'+a.id+'" data-row="'+a.id+'">'+faultName(a)+controls(a)+contents+'</tr>'
}
function matrix(stop){
 const headers=stop?effects.map(([name,sub],k)=>'<th scope="col">'+name+'<br>'+sub+'<small id="actual'+k+'"></small></th>').join(''):
  '<th scope="col">触发原因与可能故障</th><th scope="col">触发条件</th><th scope="col">信号与实时值</th>'
 return '<div id="alarmScroll" tabindex="0"><table id="faultGrid" class="'+(stop?'effects':'causes')+'" aria-label="'+(stop?'Alarm 停什么':'Alarm 一览表')+'"><thead><tr><th scope="col">报警 / 对应设备</th><th scope="col">模拟</th>'+headers+'</tr></thead><tbody>'+alarms.map(a=>row(a,stop)).join('')+'</tbody></table></div>'
}
export function alarmPage(){
 return '<div class="ops alarmTabs"><button data-op="causes">Alarm 一览表</button><button data-op="effects">Alarm 停什么</button><button data-op="events">状态事件</button><button data-op="history">事件记录</button><button data-op="locks">检查互锁</button><button data-op="expand">展开大表</button></div>'+
 '<div id="explanation"></div><div id="alarmFocus"></div><div id="alarmBody"></div><div id="history" hidden></div>'
}
export function alarmTab(c,mode,selected){
 const stop=mode==='effects',history=mode==='history'
 for(const b of document.querySelectorAll('.alarmTabs [data-op]')){
  b.classList.toggle('sel',b.dataset.op===mode)
  b.setAttribute('aria-pressed',String(b.dataset.op===mode))
 }
 id('history').hidden=!history
 id('alarmBody').hidden=history;id('alarmFocus').hidden=history
 id('explanation').textContent=history?'按发生顺序倒排，时间为演示累计秒数。':stop?
 '每行只看该报警的作用。表头显示当前值。不干预表示按原工序执行，冻结表示机构停在原位，保持表示保留原请求。':
 '点报警名定位设备，点注入观察联动。原因是排查假设，阈值为教学设定。'
 id('alarmBody').innerHTML=history?'':matrix(stop)
 if(!history){
  updateAlarms(c,mode,selected)
  reveal(selected)
 }
}
function reveal(key){
 const box=id('alarmScroll'),tr=id('a'+key)
 if(!box||!tr)return
 const y=tr.getBoundingClientRect().top-box.getBoundingClientRect().top
 const head=box.querySelector('thead').offsetHeight
 if(y<head||y+tr.offsetHeight>box.clientHeight)box.scrollTop+=y-head-Math.max(0,(box.clientHeight-head-tr.offsetHeight)/2)
}
function set(node,text){if(node.textContent!==text)node.textContent=text}
function signal(c,a){
 const key=a.id==='H08'?ringSignal[c.pose.route]:monitored[a.id]
 const p=points.find(x=>x.id===key)
 const reading=Number(c.q[key])+(p.unit?' '+p.unit:'')
 const off=a.id==='H08'&&!c.demand
 const condition=off?'供液时检查目标环位':a.id==='H08'?({A:'药液 A',B:'药液 B',W:'纯水'}[c.demand]+' · '+key+' 高位 = 0'):a.condition
 return {condition,reading:off?'当前无供液请求':p.name+' '+reading,ref:off?'A 外 · 水 内 · B 中':key}
}
function snapshot(c){
 const old=c.stop.before
 const changed=effects.slice(0,4).map(([name,, ,read])=>read(old)!==read(c.q)?name+' '+read(old)+' → '+read(c.q):'').filter(Boolean)
 return changed.length?'本次变化　'+changed.join('，'):'本次已撤销供液和驱动许可，未运行的动作保持停止。'
}
export function updateAlarms(c,mode,selected){
 if(mode==='history')return
 const stop=mode==='effects'
 const current=alarm(selected)
 if(stop)effects.forEach(([,, ,read],i)=>set(id('actual'+i),read(c.q,c)))
 for(const a of alarms){
  const key=a.id,tr=id('a'+key),b=tr.querySelector('[data-fault]')
  const source=c.sources.has(key),active=c.active.includes(key),latched=c.latched.has(key)
  set(id('device'+key),device(a,c))
  tr.classList.toggle('chosen',selected===key)
  tr.classList.toggle('firing',active||latched)
  tr.classList.toggle('severe',a.heavy)
  set(b,source?'撤除':'注入')
  b.setAttribute('aria-pressed',String(source))
  set(id('st'+key),active?'报警中':latched?'已锁存':source?'待触发':'')
  if(!stop){
   const {condition,reading,ref}=signal(c,a)
   set(id('condition'+key),condition)
   set(id('input'+key),reading+' · '+ref)
  }
 }
 const info=signal(c,current)
 const note=stop?(c.stop?.first===selected?snapshot(c):current.heavy?'关液并撤销驱动使能，主轴降到零速后仍锁存。确认并消因后才能复位。':'仅提示，不单独停机。已有的重故障联锁仍然有效。'):
  info.reading+'。'+current.action
 set(id('alarmFocus'),selected+' · '+device(current,c)+'　'+note)
}
