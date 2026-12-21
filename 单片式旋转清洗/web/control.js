// Teaching controller only. The nominal plant is cycle.js. One scan resolves
// feedback, alarms, permissions, commands and finally the pose seen by the viewer.
import {sample,duration} from './cycle.js'

export const objects={
 chuck:['晶圆与夹爪','卡盘','夹爪闭合命令发出后，还要等闭合反馈。主轴有转速时不能松爪。',0],
 motor:['主轴驱动','主轴','运行使能和转速给定送给驱动器。比较实测转速和零速反馈，观察减速时的差别。',3],
 arm:['上喷嘴摆臂','摆臂','进位与退避各有一个限位。运动途中两个限位都可能为 0。',1],
 ring:['三道挡液环','挡液环','用内、中、外三组高低位反馈选路。A 低低高，水 高高高，B 低高高。移动时先关液。',3],
 feed:['介质选择与上喷嘴','上供液','A、B、纯水三选一。选液后同时打开上下支路，用总流量反馈检查是否真的出液。',0],
 back:['下喷嘴与背供液','下供液','下阀打开后，液体经中空主轴送往背面。总流量计无法单独证明每个喷嘴都通畅。',4],
 exhaust:['排气与集液','排气','排气请求和抽力反馈分开。漏液检测与排废通道状态参与工艺许可。',0],
 protect:['防护与公用工程','防护','门、急停回路、漏液、液源及过滤器均为模拟信号。模型仅显示状态，没有真实安全回路。',0]
}
const groups=[
 ['DI','chuck','晶圆在位|夹爪闭合|夹爪松开'],['DI','motor','驱动就绪|主轴零速'],
 ['DI','arm','喷嘴在中心|喷嘴在退避位'],['DI','ring','内环高|内环低|中环高|中环低|外环高|外环低'],
 ['DI','protect','防护门闭合|急停回路正常|检出漏液|药液 A 库存低'],['DI','exhaust','排废通畅'],
 ['DO','chuck','夹紧请求'],['DO','motor','主轴运行使能'],['DO','arm','摆臂进位请求'],
 ['DO','ring','内环升起|中环升起|外环升起'],['DO','feed','选通 A 阀|选通纯水阀|选通 B 阀|上喷嘴阀'],
 ['DO','back','下喷嘴阀'],['DO','exhaust','排气请求'],['DO','protect','报警指示灯'],
 ['AI','motor','实测转速,rpm'],['AI','feed','上下总流量,L/min'],['AI','exhaust','抽力幅值,Pa'],['AI','protect','过滤器压差,kPa'],
 ['AO','motor','转速给定,rpm'],['AO','feed','总流量给定,L/min']
]
export const types={DI:'数字输入 · 开关反馈',DO:'数字输出 · 动作命令',AI:'模拟输入 · 实测值',AO:'模拟输出 · 目标值'}
export const points=[]
for(const [type,object,list] of groups)for(const str of list.split('|')){
 const [name,unit='']=str.split(',')
 const id=type+String(1+points.filter(p=>p.type===type).length).padStart(2,'0')
 points.push({id,type,object,name,unit})
}
export const alarms=[
 ['W01','药液 A 库存低','protect','DI17 = 1','库存预警，仍可供液。观察 A 阀是否继续开启。'],
 ['W02','过滤器压差偏高','protect','AI04 ≥ 60 kPa','维护提示，观察总流量。'],
 ['W03','抽力偏低','exhaust','60 ≤ AI03 < 80 Pa','排气请求保持，抽力再降会触发 H04。'],
 ['H01','急停回路断开','protect','DI15 = 0','撤销工艺许可，锁定新动作。'],
 ['H02','防护门打开','protect','DI14 = 0','禁止主轴和供液，禁止新周期。'],
 ['H03','检出漏液','protect','DI16 = 1','关液，保持排气请求。'],
 ['H04','排气不足','exhaust','AI03 < 60 Pa','关液，排气请求仍在，抽力反馈不足。'],
 ['H05','夹紧反馈丢失','chuck','需要旋转且 DI02 = 0','保持原夹持请求，撤销主轴使能。'],
 ['H06','驱动未就绪','motor','DI04 = 0','撤销使能及转速给定。'],
 ['H07','喷嘴中心反馈丢失','arm','请求供液且 DI06 = 0','闭锁上下喷嘴，停止本周期。'],
 ['H08','挡液环高位反馈丢失','ring','请求供液且预期高位未确认','A 看 DI12，纯水看 DI08，B 看 DI10。反馈丢失后阻断三种介质。'],
 ['H09','供液无流量','feed','阀开稳态且 AI02 < 0.3 L/min 持续 0.8 s','观察阀已开、流量为零，再看超时联锁。'],
 ['H10','排废受阻','exhaust','DI18 = 0','禁止开始或继续本周期。']
].map(([id,name,obj,condition,action])=>({id,name,obj,condition,action,heavy:id[0]==='H'}))
export const alarm=id=>alarms.find(a=>a.id===id)
export const monitored={W01:'DI17',W02:'AI04',W03:'AI03',H01:'DI15',H02:'DI14',H03:'DI16',H04:'AI03',H05:'DI02',H06:'DI04',H07:'DI06',H09:'AI02',H10:'DI18'}
export const ringSignal=['DI08','DI10','DI12']
// State start, name, transition event, required feedback at the boundary.
export const seq=[
 [0,'装片','交接完成','DI01 在位、DI03 松开'],
 [4,'夹持','夹爪闭合','DI02 闭合'],
 [5,'进位与起转','准备就绪','DI06 中心、A 路到位、洗速到达'],
 [9,'药液 A','A 段结束','上下阀关闭'],
 [18,'切排废 1','排废到位','三环全高'],
 [18.9,'水洗 1','漂洗结束','上下阀关闭'],
 [25,'切 B 回收','B 路到位','内低、中高、外高'],
 [25.9,'药液 B','B 段结束','上下阀关闭'],
 [34,'切排废 2','排废到位','三环全高'],
 [34.9,'水洗 2','漂洗结束','上下阀关闭'],
 [41,'收臂降环','退避完成','DI07 退避、三环全低'],
 [43,'高速甩干','干燥计时到','关闭驱动命令'],
 [46,'减速等待','零速确认','DI05 零速、DI07 退避'],
 [48,'卸片','移出完成','DI01 无片、DI03 松开'],
 [duration,'完成','等待下次启动','—']
]
export const states=[...seq.map(s=>s[1]),'联锁停机中','重故障锁定','待机']
export const STOP=15,LOCK=16,READY=17
export const events=['启动','本段完成','轻报警','重报警','零速','确认','原因消除','复位']
export function transition(i,e){
 const stopped=i===STOP||i===LOCK
 const rule=(result,desc,to=i)=>({result,desc,to})
 switch(e){
  case 0:return stopped?rule('拒绝','重故障锁存中，启动无效。'):rule('装片','开始新的教学周期。运行中点从头演示会重演装片。',0)
  case 1:return i<14?rule(states[i+1],seq[i][2]+' · '+seq[i][3]+'。本段计时和条件都满足才进入下一段。',i+1):rule('忽略','此状态没有工艺段完成事件。')
  case 2:return rule('记录','点亮指示并记录，保留现有状态和联锁。')
  case 3:return stopped?rule('追加','记录新故障，重新要求确认。'):rule('停机¹','同一扫描重故障优先。撤销供液和主轴使能；若已零速，直接锁定。',STOP)
  case 4:return i===STOP?rule('锁定','零速后仍保持锁存，不能自动重启。',LOCK):i===12?rule('卸片²','到达段末且喷嘴退避，三环全低后才允许松开。',13):rule('保持','单独的零速信号不改变本状态。')
  case 5:return rule('已读','只标记当前报警已读。无报警时忽略，不解除联锁。')
  case 6:return rule(stopped?'仍锁存':'消警','轻报警原因消失后清除。重报警保留锁存，等待确认和复位。')
  case 7:return i===LOCK?rule('待机²','全部重故障原因消除且已确认、零速后，结束故障场景并初始化教学模型。否则拒绝。',READY):rule('拒绝',i===STOP?'主轴未停稳，拒绝复位。':'没有需要复位的重故障。')
 }
}
const at=t=>seq.findLastIndex(row=>row[0]<=t)
const valveFor={A:'DO07',W:'DO08',B:'DO09'}
const routeFor={A:['DI09','DI11','DI12'],W:['DI08','DI10','DI12'],B:['DI09','DI10','DI12']}
const command=(t)=>({
 DO01:t>=4&&t<48.1,DO02:t>=7&&t<46,DO03:t>=5.1&&t<41.1,
 DO04:t>=18&&t<25||t>=34&&t<41.6,DO05:t>=18&&t<41.6,DO06:t>=5&&t<41.6
})
// One set of request windows for both the event table and the simulated scan.
const liquidAt=t=>t>=9&&t<17.94?'A':t>=18.9&&t<24.9?'W':t>=25.9&&t<33.9?'B':t>=34.9&&t<40.8?'W':null
export function alarmRule(i,id){
 const a=alarm(id),stopped=i===STOP||i===LOCK
 const begin=seq[i]?.[0]??duration
 const end=(seq[i+1]?.[0]??begin+.01)-.001
 const spin=id==='H05',liquid=['H07','H08','H09'].includes(id)
 const enabled=t=>spin?command(t).DO02:liquid?!!liquidAt(t):true
 const unchanged=(result,desc)=>({result,desc,to:i})
 if(!a.heavy)return transition(i,2)
 if(stopped){
  if(id==='H09')return unchanged('—','联锁已关阀，不启动新的流量计时。原有报警仍可锁存。')
  if(spin||liquid)return unchanged('按原步','保留中断时的请求上下文。只有中断点原本需要该反馈时才追加报警，保持当前联锁。')
  return transition(i,3)
 }
 if(!enabled(begin)&&!enabled(end))return unchanged('—',spin?'本段未请求主轴运行，不检查夹紧丢失。':'本段没有供液请求，不产生此报警。')
 const guard=spin?'只在请求旋转时检查。':liquid?'只在供液请求有效时检查。':''
 const rotating=t=>Math.round(sample(t).speed*500)>0
 const start=rotating(begin),finish=rotating(end)
 const cond=start!==finish
 const desc=cond?'有转速时进入 S15 联锁停机中，已零速则直接进入 S16 重故障锁定。':
  start?'关液并撤销驱动，进入 S15 联锁停机中。零速后转 S16 重故障锁定。':'主轴已零速，直接进入 S16 重故障锁定。'
 return {result:cond?'按转速':start?'停机':'锁定',desc:guard+desc,to:cond?null:start?STOP:LOCK}
}
export class Controller{
 constructor(){
  this.t=13;this.run=false;this.moving=true;this.ready=false
  this.sources=new Set();this.latched=new Set();this.ack=new Set()
  this.active=[];this.history=[];this.elapsed=0;this.low=0;this.stop=null;this.scan()
  this.log('进入药液 A 单步观察')
 }
 log(text){
  this.history.unshift({time:this.elapsed.toFixed(1),state:states[this.state],text})
  this.history.length=Math.min(this.history.length,60)
 }
 get state(){return this.stop?(this.stop.rpm>0?STOP:LOCK):this.ready?READY:at(this.t)}
 get locked(){return !!this.stop}
 get resetReason(){
  if(!this.locked)return '无重故障锁存'
  if(this.state===STOP)return '等待主轴零速'
  if([...this.sources].some(id=>alarm(id).heavy))return '先消除重故障原因'
  if([...this.latched].some(id=>!this.ack.has(id)))return '请先确认报警'
  return ''
 }
 select(t,run=false,moving=true){
  if(this.locked){this.log('拒绝跳转 · 重故障锁存');return}
  this.t=t;this.ready=false;this.low=0;this.run=run;this.moving=moving
  this.filmHold=null
  this.scan();this.log(run?'定位教学时间轴':'单步观察')
 }
 start(){
  if(this.locked)return
  this.select(seq[transition(this.state,0).to][0],true,true)
 }
 toggle(id){
  if(this.sources.has(id))this.sources.delete(id)
  else{
   if(id==='W03'||id==='H04')this.sources.delete(id==='W03'?'H04':'W03')
   this.sources.add(id)
  }
  this.log((this.sources.has(id)?'注入 ':'撤除 ')+id+' '+alarm(id).name)
  this.scan()
 }
 clear(){this.sources.clear();this.log('撤除全部模拟故障原因');this.scan()}
 confirm(){
  this.ack=new Set([...this.active,...this.latched]);this.log('确认当前报警，联锁保持');this.scan()
 }
 reset(){
  if(this.resetReason){this.log('拒绝复位 · '+this.resetReason);return false}
  this.ready=transition(this.state,7).to===READY;this.stop=null;this.t=0;this.run=false;this.moving=false
  this.latched.clear();this.low=0;this.scan();this.log('复位至待机 · 已结束故障场景，等待手动启动')
  return true
 }
 tick(dt){
  this.elapsed+=dt
  const old=this.state
  if(this.stop){
   this.stop.rpm=Math.max(0,this.stop.rpm-dt*950)
   this.scan()
   if(old===STOP&&this.state===LOCK)this.log('零速确认 · 重故障锁存')
   return
  }
  if(!this.moving)return
  if(this.run){
   const next=transition(old,1).to
   this.t=Math.min(duration,this.t+dt,seq[next][0])
   if(this.t>=duration)this.moving=false
  }
  this.scan(dt)
  if(old!==this.state&&!this.locked)this.log(seq[old][2]+' → '+states[this.state])
 }
 scan(dt=0){
  const has=id=>this.sources.has(id)
  const t=this.t,p=sample(t),cmd=command(t)
  const demand=liquidAt(t)
  this.demand=demand
  const rpm=this.stop?this.stop.rpm:Math.round(p.speed*500)
  const q={
   DI01:p.lift<.001,DI02:p.open===0&&!has('H05'),DI03:p.open===1,
   DI04:!has('H06'),DI05:rpm===0,DI06:p.swing===0&&!has('H07'),DI07:p.swing===1,
   DI14:!has('H02'),DI15:!has('H01'),DI16:has('H03'),DI17:has('W01'),DI18:!has('H10'),
   AI01:Math.round(rpm),AI03:has('H04')?35:has('W03')?70:105,AI04:has('W02')?72:24
  }
  p.rings.forEach((r,i)=>{
   q['DI'+String(8+i*2).padStart(2,'0')]=r===1&&!(has('H08')&&i===p.route)
   q['DI'+String(9+i*2).padStart(2,'0')]=r===0
  })
  const valid=ids=>ids.every(id=>q[id])
  const route=x=>valid(routeFor[x])
  const missing=tests=>tests.filter(([ok])=>!ok).map(([,why])=>why)
  const base=missing([[q.DI14,'门开'],[q.DI15,'急停回路断开'],[!q.DI16,'检出漏液'],[q.DI18,'排废受阻'],[q.AI03>=60,'抽力低于 60 Pa'],[q.DI04,'驱动未就绪']])
  const protect=!base.length
  const held=q.DI01&&q.DI02
  const washSpeed=Math.abs(q.AI01-500)<=25
  const parked=valid(['DI07','DI09','DI11','DI13'])
  const allowed=protect&&held&&q.DI06&&washSpeed&&demand&&route(demand)&&!this.stop
  const target=demand==='W'?1.8:1.2
  const rate=allowed&&!has('H09')?target*p.supply:0
  this.low=allowed&&p.supply>.98&&rate<.3?this.low+dt:0
  const conditions={
   W01:q.DI17,W02:q.AI04>=60,W03:q.AI03>=60&&q.AI03<80,
   H01:!q.DI15,H02:!q.DI14,H03:q.DI16,H04:q.AI03<60,H05:cmd.DO02&&!q.DI02,H06:!q.DI04,
   H07:demand&&!q.DI06,H08:demand&&!route(demand),H09:this.low>=.8-1e-8||this.latched.has('H09')&&has('H09'),H10:!q.DI18
  }
  const triggered=alarms.filter(a=>conditions[a.id]).map(a=>a.id)
  this.invalid=new Set(triggered.map(id=>id==='H08'?ringSignal[p.route]:monitored[id]))
  if(this.low>0)this.invalid.add('AI02')
  for(const id of triggered)if(!this.active.includes(id)){
   this.ack.delete(id)
   this.log(id+' '+alarm(id).name+' · '+(alarm(id).heavy?'重故障':'轻故障'))
   if(alarm(id).heavy){
    this.latched.add(id)
    if(!this.stop){
     this.stop={rpm,first:id,at:this.state,before:{...this.q}}
     this.moving=false;this.run=false
     this.log('切断供液及驱动 · 首发 '+id)
    }
   }
  }
  for(const id of this.active)if(!triggered.includes(id))this.log(id+' 原因消除'+(this.latched.has(id)?'，仍锁存':''))
  this.active=triggered
  const ok=!this.stop&&protect
  const enable=ok&&held&&cmd.DO02&&(t<43||parked)
  const selected=allowed&&ok?demand:null
  Object.assign(q,cmd,{
   DO02:enable,DO07:selected==='A',DO08:selected==='W',DO09:selected==='B',
   DO10:!!selected,DO11:!!selected,DO12:true,DO13:!!(triggered.length||this.stop),
   AI02:selected?Number(rate.toFixed(2)):0,AO01:enable?(t<43?500:1900):0,AO02:selected?target:0
  })
  this.q=q
  const general=[...base,...(this.stop?['锁存 '+this.stop.first]:[])]
  const spin=[...general,...missing([[q.DI01,'晶圆未在位'],[q.DI02,'夹紧未确认']])]
  const retracted=missing([[q.DI07,'摆臂未退避'],[valid(['DI09','DI11','DI13']),'三环未全低'],[!selected,'供液未关']])
  this.reasons=[general,spin,...Object.keys(valveFor).map(x=>[
   ...spin,...missing([[q.DI06,'中心位未确认'],[washSpeed,'未到清洗转速'],[demand===x,'本段未请求此介质']]),
   ...routeFor[x].filter(id=>!q[id]).map(id=>id+' 未到位')
  ]),[...spin,...retracted,...(t<43||t>=46?['未到甩干段']:[])],
   [...general,...retracted,...missing([[q.DI05,'主轴未停稳'],[t>=48,'未到卸片段']])],[]]
  this.locks=[
   ['启动周期',ok,'门闭、急停回路正常、无漏液、排废通、抽力 ≥ 60 Pa、驱动就绪、无锁存','DI14 DI15 DI16 DI18 AI03 DI04',!this.locked&&protect],
   ['主轴运行',ok&&held,'启动许可，晶圆在位且夹紧','DI01 DI02 DO02',q.DO02],
   ...Object.entries(valveFor).map(([x,id])=>[x==='W'?'纯水供液':'药液 '+x,!!(ok&&held&&q.DI06&&washSpeed&&route(x)&&demand===x),'主轴许可、中心位、500 ± 25 rpm、本段选中且三环匹配。三阀互斥。','DI06 AI01 '+routeFor[x].join(' ')+' '+id,q[id]]),
   ['高速甩干',ok&&held&&parked&&!selected&&t>=43&&t<46,'在甩干段、已夹持、臂退避、三环低、上下阀关闭','DI07 DI09 DI11 DI13 DO10 DO11 AO01',q.AO01===1900],
   ['松开夹爪',ok&&q.DI05&&parked&&!selected&&t>=48,'卸片段、零速、摆臂退避、三环低且已关液','DI05 DI07 DI09 DI11 DI13 DO01',t>=48&&!q.DO01&&!this.stop],
   ['重故障复位',!this.resetReason,this.resetReason||'原因已消除、已确认、主轴零速。复位后需另行启动。','DI05 DO13',false]
  ]
  // Never paint fresh liquid during a zero-flow injection.
  if(has('H09')&&demand&&!this.filmHold){
   const prior=this.pose&&Math.abs(this.pose.t-t)<.2?this.pose:p
   this.filmHold={wet:prior.wet,film:prior.film,previous:prior.previous,replaced:prior.replaced}
  }
  if(!has('H09')||!demand)this.filmHold=null
  this.pose={...p,...this.filmHold,speed:rpm/500,supply:q.AI02/target,blocked:!!this.stop||q.AI02===0&&!!demand,
   exhaust:q.AI03/105,switching:!this.stop&&p.switching,fluid:this.stop?'off':p.fluid}
 }
}
