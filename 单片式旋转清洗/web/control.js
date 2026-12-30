import {Plant,dt,duration} from './cycle.js'
import {E,states,transition,plan,headTime,routes,lessonStep,phases,rescueSteps,recoverySteps} from './sequence.js'
import {alarms,alarm} from './alarms.js'
export {states,transition,events} from './sequence.js'
export {alarms,alarm} from './alarms.js'
export const objects={
 chuck:['晶圆与夹爪','卡盘','夹爪闭合命令发出后，还要等闭合反馈。主轴有转速时不能松爪。',0],
 motor:['主轴驱动','主轴','运行使能和转速给定送给驱动器。比较实测转速和零速反馈，观察减速时的差别。',3],
 arm:['上喷嘴摆臂','摆臂','进位与退避各有一个限位。运动途中两个限位都可能为 0。',1],
 ring:['三道挡液环','挡液环','用内、中、外三组高低位反馈选路。A 低低高，水 高高高，B 低高高。药液换水时环先不动，片上换成水以后，边冲水边换环。甩干时留在高位挡水。',3],
 feed:['介质选择与上喷嘴','上供液','A、B、纯水三选一。选液后同时打开上下支路，用总流量反馈检查是否真的出液。',0],
 back:['下喷嘴与背供液','下供液','下阀打开后，液体经中空主轴送往背面。总流量计无法单独证明每个喷嘴都通畅。',4],
 exhaust:['排气与集液','排气','排气请求和抽力反馈分开。A 环和 B 环下面各有一只切换阀，一头去回收，一头去排废。断电弹回排废。没确认在排废位，不开纯水，也不换环。',0],
 protect:['防护与公用工程','防护','门、急停回路、漏液、液源及过滤器均为模拟信号。模型仅显示状态，没有真实安全回路。',0]
}
const groups=[
 ['DI','chuck','晶圆在位|夹爪闭合|夹爪松开'],['DI','motor','驱动就绪|主轴零速'],
 ['DI','arm','喷嘴在中心|喷嘴在退避位'],['DI','ring','内环高|内环低|中环高|中环低|外环高|外环低'],
 ['DI','protect','防护门闭合|急停回路正常|检出漏液|药液 A 库存低'],['DI','exhaust','排废通畅|A 切换阀在回收位|A 切换阀在排废位|B 切换阀在回收位|B 切换阀在排废位'],
 ['DO','chuck','夹紧请求'],['DO','motor','主轴运行使能'],['DO','arm','摆臂进位请求'],
 ['DO','ring','内环升起|中环升起|外环升起'],['DO','feed','选通 A 阀|选通纯水阀|选通 B 阀|上喷嘴阀'],
 ['DO','back','下喷嘴阀'],['DO','exhaust','排气请求'],['DO','protect','报警指示灯'],['DO','exhaust','A 切换阀切到回收|B 切换阀切到回收'],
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

const high=['DI08','DI10','DI12'],low=['DI09','DI11','DI13']
const fits=(q,r)=>routes[r].every((x,i)=>q[x?high[i]:low[i]]&&!q[x?low[i]:high[i]])
const divHi=['DI19','DI21'],divLo=['DI20','DI22'],drained=[0,0]
const divFits=(q,div=drained,skip=-1)=>div.every((x,i)=>i===skip||q[x?divHi[i]:divLo[i]]&&!q[x?divLo[i]:divHi[i]])
const armOut=q=>q.DI07&&!q.DI06
const inBand=(rpm,target)=>Math.abs(rpm-target)<=target*.05
const round=n=>Math.round(n*1000)/1000
const clock=(v,step)=>round((v||0)+step)
const limits=id=>alarm(id).delay
const pairFault=q=>q.DI02&&q.DI03||q.DI06&&q.DI07||high.some((k,i)=>q[k]&&q[low[i]])||divHi.some((k,i)=>q[k]&&q[divLo[i]])
const home=q=>armOut(q)&&fits(q,'park')
const stopped=q=>q.DI05&&q.AI01===0
const zeroCmd={freeze:true,clamp:false,center:false,speed:0,route:routes.park,div:drained}

export class Controller{
 constructor(initial={}){
  this.plant=new Plant()
  this.d=0;this.p=0;this.s=0;this.r=0;this.t=0;this.now=0;this.scan=0
  this.sources=new Set();this.latched=new Set();this.active=[];this.ack=new Set()
  this.history=[];this.snapshots={};this.timers={};this.age={};this.invalid=new Set()
  this.stop=null;this.hold=false;this.completed=false;this.preview=false;this.moving=false
  this.cmd={...zeroCmd};this.q={};this.entry=0;this.stage=0;this.good=0;this.elapsed=0;this.effective=0;this.pour=0;this.keep='A';this.carry=0;this.overflow=false;this.pressure=null
  this.surface='未处理';this.quality='未投片';this.rescued=false;this.uncertain=false
  this.safety={water:true,isolation:true,branches:true,compatible:true,doorLock:true}
  this.boot(initial)
 }
 get state(){return this.d}
 get normal(){return this.d===2||this.d===3}
 get ready(){return this.d===1}
 get locked(){return this.d>=4}
 get phase(){return this.d===4?'S'+this.s+' '+rescueSteps[this.s]:this.d===7?'R'+this.r+' '+recoverySteps[this.r]:this.normal?'P'+this.p+' '+phases[this.p][0]:states[this.d]}
 get mechanical(){return this.uncertain?'位置未知':this.q.DI01?this.q.DI02?'在位夹紧':'在位':this.plant.lift<1?'交接中':'无片'}
 get occupied(){return this.uncertain||this.plant.lift<1||this.q.DI01||!home(this.q)||!this.q.DI03}
 get canSeek(){return (this.preview||this.ready||this.d===2&&!this.moving)&&!this.hold&&!this.sources.size&&!this.active.length&&!this.locked}
 get startOK(){return this.ready&&!this.hold&&!this.occupied&&stopped(this.q)&&this.basic&&this.rawOK&&!this.latched.size}
 // Warnings (W01 to W03) never hold back reset. Everything else injected does.
 get faulty(){return [...this.sources].some(k=>!alarm(k)||alarm(k).heavy)}
 get resetReason(){
  if(this.d===8)return '停稳未证实，需诊断复核'
  if(this.d!==6)return '等待报警锁定'
  if(!stopped(this.q))return '未确认停稳'
  if(this.faulty||this.active.some(k=>alarm(k).heavy)||!this.basic)return '先排除故障源'
  if([...this.latched].some(k=>!this.ack.has(k)))return '请确认全部重报警'
  return ''
 }
 log(text){
  this.history.unshift({time:this.now.toFixed(2),scan:this.scan,state:'D'+this.d+' '+this.phase,text})
 }
 goto(event,context={}){
  const next=transition(this.d,E[event],context).to
  if(next===this.d)return false
  this.d=next
  if(next!==3){this.elapsed=0;this.stage=0;this.good=0;this.effective=0}
  if(next===1||next===6||next===8)this.moving=next===8&&this.plant.rpm>0||this.sources.has('pool')&&!this.overflow
  this.log(event+' → D'+next+' '+states[next])
  return true
 }
 boot({wafer=false,unknown=false}={}){
  this.uncertain=unknown
  if(wafer||unknown){this.plant.lift=0;this.surface='未知';this.quality='待判定'}
  this.read()
  if(this.occupied){this.stop={first:'初始化',at:0,p:0,kind:2};this.log('初始片况未证实，不自动动作')}
  this.goto('初始化判定',{clean:!this.occupied&&this.basic&&stopped(this.q)})
  this.output()
 }
 start(){
  this.step(0)
  if(!this.startOK)return false
  this.completed=false;this.quality='处理中';this.surface='未处理';this.rescued=false;this.uncertain=false
  this.plant=new Plant();this.t=0;this.moving=true;this.p=1;this.s=this.r=0
  this.goto('启动',{permit:true});this.output();return true
 }
 // Teaching snapshots are built by replaying the same feedback loop in an isolated copy.
 select(time,paused=false){
  if(!this.canSeek)return false
  const sim=new Controller()
  sim.start()
  for(let n=0;n<Math.round(time/dt)&&sim.normal;n++)sim.step(dt)
  const {history,now,scan,snapshots}=this
  Object.assign(this,sim,{history,now,scan,snapshots,preview:true,moving:!paused})
  return true
 }
 play(){
  if(this.preview&&this.canSeek){
   const {history,now,scan,snapshots}=this
   Object.assign(this,new Controller(),{history,now,scan,snapshots})
  }
  return this.start()
 }
 finishRinse(){
  if(!this.normal||plan[this.p].liq!=='W'||!plan[this.p].dose||!this.qualified||!Object.values(this.safety).every(Boolean)||this.effective<=0)return false
  const valid=this.effective+(plan[this.p].route==='W'?headTime:0)
  this.trip('工艺中断',3)
  this.s=5;this.effective=valid;this.log('水路连续，已完成 '+valid+' s，仅补足有效冲洗')
  this.output();return true
 }
 requestEnd(){
  if(this.d!==2)return false
  this.preview=false;this.moving=true;this.goto('本片后停');this.log('人工请求本片后停');return true
 }
 abort(){
  if(!this.normal&&this.d!==4&&this.d!==7)return false
  this.trip('人工中止',2);this.output();return true
 }
 confirm(){
  for(const k of [...this.active,...this.latched])this.ack.add(k)
  this.log('确认当前报警，不改变动作许可');this.output()
 }
 clear(){
  this.sources.clear();this.overflow=false;this.safety={water:true,isolation:true,branches:true,compatible:true,doorLock:true}
  this.log('模拟排除故障源，锁存保留');this.step(0)
  if(this.active.includes('W01'))this.moving=true
 }
 reset(){
  this.step(0)
  if(this.resetReason)return false
  this.latched.clear();this.ack.clear();this.stop=null;this.r=1;this.s=0
  this.goto('复位',{permit:true,occupied:this.occupied})
  this.moving=false
  if(this.d===7){this.auto=this.rescued&&this.surface==='干燥已演示'&&!this.uncertain&&this.q.DI01&&this.q.DI02&&armOut(this.q)
   this.log(this.auto?'冲洗与干燥完成，待授权卸片':'需受控处置，禁止自行启动');this.r=2}
  else this.p=0
  this.output();return true
 }
 diagnose(){
  this.step(0)
  if(this.d!==8||!stopped(this.q)||this.faulty)return false
  this.goto('诊断通过',{permit:true});this.output();return true
 }
 get canVerify(){return this.hold&&this.ready&&!this.faulty&&!this.sources.has('W02')&&this.basic}
 verify(){
  if(!this.canVerify)return false
  this.hold=false;this.timers.W02=0;this.active=this.active.filter(k=>k!=='W02')
  this.log('独立模拟维护验证合格，解除下片禁启');this.output();return true
 }
 recover(){
  if(this.d!==7||this.r!==2||!this.basic||!stopped(this.q))return false
  this.r=this.auto?3:4;this.elapsed=0;this.moving=this.auto
  this.log('回收授权 · '+this.phase);this.output();return true
 }
 manualDone(){
  if(this.d!==7||this.r!==4||!this.basic||!stopped(this.q))return false
  // External handoff is an explicit simulated confirmation, never a motion on reset.
  if(!this.sources.has('T11')){this.plant=new Plant();this.uncertain=false}
  this.r=5;this.elapsed=0;this.moving=true;this.log('收到本次受控处置完成信号，复核空腔');this.step(0);return true
 }
 toggle(id){
  if(this.sources.has(id))this.sources.delete(id)
  else this.sources.add(id)
  this.preview=false;this.moving=true
  this.log((this.sources.has(id)?'注入 ':'撤除 ')+id)
  this.step(0)
 }
 tick(seconds){
  if(!this.moving||this.preview)return
  this.carry=(this.carry||0)+seconds
  while(this.carry>=dt-1e-9&&this.moving){this.carry-=dt;this.step(dt)}
 }
 has(k){return this.sources.has(k)&&(this.age[k]||0)>=(alarm(k)?.filter||0)-1e-9}
 read(){
  // Input filter: a fault source acts on the logic only after it has lasted alarm(id).filter seconds.
  const x=this.plant,has=k=>this.has(k)
  const rpm=Math.round(x.rpm)
  const zeroFault=has('T07')&&(this.p===19||[5,8].includes(this.d))
  const q=this.q={
   DI01:x.lift===0&&!has('H11'),DI02:x.open===0&&!has('H05'),DI03:x.open===1,
   DI04:!has('H01')&&!has('H02')&&!has('H06'),DI05:!zeroFault&&(!rpm||has('falseZero')),
   DI06:x.swing===0&&!has('H07'),DI07:x.swing===1,DI14:!has('H02'),DI15:!has('H01'),
   DI16:has('H03')||!!this.overflow,DI17:has('W01'),DI18:!has('H10'),
   AI01:has('H12')&&rpm?Math.round(rpm*.6):rpm,
   AI03:this.pressure??(this.sources.has('H04')?35:this.sources.has('W03')?70:105),AI04:has('W02')?72:24
  }
  // The table shows the raw inputs. Permits and alarms share the filtered ones.
  const raw=this.sources
  this.air=raw.has('H04')&&!has('H04')&&this.pressure==null?(raw.has('W03')?70:105):q.AI03
  this.leak=q.DI16;this.drain=q.DI18
  q.DI16=raw.has('H03')||!!this.overflow;q.DI18=!raw.has('H10')
  this.rawOK=!q.DI16&&q.DI18&&q.AI03>=60
  x.rings.forEach((r,i)=>{q[high[i]]=r===1;q[low[i]]=r===0})
  x.div.forEach((r,i)=>{q[divHi[i]]=r===1;q[divLo[i]]=r===0})
  if(has('H08'))q.DI12=false
  if(has('H14'))q.DI08=q.DI09=true
  this.basic=q.DI14&&q.DI15&&!this.leak&&this.drain&&this.air>=60&&q.DI04&&!pairFault(q)&&this.safety.doorLock&&!has('H15')&&!has('H13')
  this.held=q.DI01&&q.DI02&&!q.DI03
  this.wash=inBand(q.AI01,500)
  const now=this.normal?plan[this.p]:this.d===4?{route:this.keep}:{route:'park'}
  this.demand=this.normal?now.liq:this.d===4&&[4,5].includes(this.s)?'W':null
  // While the rings swap under running water, the outer ring stays up and both diverters stay on drain.
  this.ringsOK=now.move?q.DI12&&!q.DI13:fits(q,now.route)
  this.divOK=divFits(q,now.div,now.turn)
  this.flowOK=!!(this.demand&&this.basic&&this.held&&this.wash&&q.DI06&&this.ringsOK&&this.divOK)
  const blocked=has('common')||has('H09')&&(this.d!==4||this.demand!=='W')||has('water')&&this.demand==='W'
  this.target=this.demand==='W'?1.8:1.2
  this.flow=this.flowOK&&!blocked&&!has('H15')?(has('H16') ? .5 : this.target):0
  q.AI02=has('H13') ? .6 : has('H15')?NaN:this.flow
  this.qualified=this.flowOK&&this.safety.branches&&Math.abs(q.AI02-this.target)<=this.target*.1
 }
 get canRescue(){
  return this.normal&&['A','B'].includes(plan[this.p].liq)&&this.surface==='带 '+plan[this.p].liq&&this.sources.has('H09')&&
   !this.sources.has('common')&&this.basic&&this.held&&this.wash&&!this.sources.has('water')&&this.q.DI06&&Object.values(this.safety).every(Boolean)
 }

 // Source alarms, timers and actuator trips are evaluated before any sequence completion.
 detect(sec){
  const {q,p,s,d,normal,active,elapsed:t,stage,good}=this
  const has=k=>this.has(k)
  const on=(k,condition)=>{
   this.timers[k]=condition?clock(this.timers[k],sec):0
   return condition&&this.timers[k]>=limits(k)
  }
  const was=id=>active.includes(id)
  const needsGrip=normal&&p>=3&&p<=19||d===4||d===5&&!stopped(q)
  const monitorSpeed=normal&&p>=4&&p<=17||d===4&&s<=6
  const spin=(normal&&p===18||d===4&&s===7)&&stage===1
  const flowWindow=this.demand&&this.flowOK
  const validFlow=flowWindow&&this.qualified&&(normal?this.pour:t)>=.2
  const w1=on('W01',q.DI17)||was('W01')
  this.timers.clear=q.DI17?0:clock(this.timers.clear,sec)
  const air=this.air,weak=air>=60&&air<80
  const cause={
   W01:w1&&this.timers.clear<2,
   W02:was('W02')?!(validFlow&&q.AI04<55):on('W02',validFlow&&q.AI04>=60),
   W03:on('W03',weak)||was('W03')&&air>=60&&air<85,
   H01:!q.DI15,H02:!q.DI14||!this.safety.doorLock,H03:this.leak,
   H04:air<(was('H04')?65:60),H05:needsGrip&&!q.DI02,H06:!q.DI04,
   H07:(this.demand||d===4&&s<=5)&&!q.DI06,
   H08:this.demand&&!(this.ringsOK&&this.divOK)||(d===4&&s<=7||normal&&(p===17||p===18))&&!this.ringsOK,
   H09:on('H09',flowWindow&&q.AI02<.3),
   H10:!this.drain,H11:(needsGrip||normal&&(p===2||p===20&&!stage)||d===7&&this.r===3&&!stage)&&!q.DI01,
   H12:monitorSpeed&&!this.wash||spin&&!inBand(q.AI01,1900)||q.AI01>1995||
    (normal&&p===18||d===4&&s===7)&&!armOut(q),
   H13:!this.flowOK&&q.AI02>0,H14:pairFault(q),H15:!Number.isFinite(q.AI02),
   H16:on('H16',flowWindow&&q.AI02>=.3&&!this.qualified)
  }
  if(normal){
   if(p===1)cause.T08=t>=5&&!(q.DI01&&q.DI03)||t===0&&q.DI01
   if(p===2)cause.T01=t>=2&&!this.held
   if(p===3){
    cause.T03=t>=3&&!q.DI06
    cause.T05=t>=3&&!fits(q,'A')
    cause.T06=t>=5&&good<.2
    cause.T12=t>=1&&!divFits(q,plan[3].div)
   }
   if(plan[p].move)cause.T05=t>=1.5&&!fits(q,plan[p].route)
   if(plan[p].turn!=null)cause.T12=t>=1&&!divFits(q,plan[p].div)
   if(p===17)cause.T04=t>=3&&!q.DI07
   if(p===19)cause.T05=stage&&t>=1.5&&!fits(q,'park')
   if(p===18)cause.T06=!stage&&t>=5&&!inBand(q.AI01,1900)
   if(p===20){
    cause.T02=!stage&&t>=2&&!q.DI03
    cause.T09=stage&&t>=5&&(this.plant.lift!==1||!home(q)||!stopped(q)||!q.DI03)
   }
  }
  if(normal&&p===19&&!stage||d===5)cause.T07=t>=8&&!stopped(q)||q.DI05&&q.AI01!==0
  if(d===4){
   const valid=Object.values(this.safety).every(Boolean)
   const timeout=s===3&&t>=1&&!divFits(q)||s===4&&t>=.8&&!this.qualified||
    s===5&&!this.qualified||s===6&&t>=3&&!armOut(q)||s===7&&!stage&&t>=5&&!inBand(q.AI01,1900)
   cause.T10=!valid||timeout
  }
  if(d===7&&[3,5].includes(this.r))cause.T11=t>=5&&this.occupied
  return alarms.filter(a=>cause[a.id]).map(a=>a.id)
 }
 register(ids){
  const fresh=ids.filter(id=>!this.active.includes(id))
  for(const k of this.active)if(!ids.includes(k))this.log(k+' 检测条件退出'+(this.latched.has(k)?' · 锁存保留':''))
  this.active=ids
  for(const k of fresh){
   this.ack.delete(k)
   const a=alarm(k)
   if(a.heavy)this.latched.add(k)
   let relation=''
   if(k==='H06'&&!this.sources.has('H06'))relation=ids.includes('H01')?'随 H01':ids.includes('H02')?'随 H02':''
   if(k==='H03'&&this.overflow&&!this.sources.has('H03'))relation='随 H10 · 模拟积液'
   const reading=a.key.split(' ').map(key=>key+'='+Number(this.q[key])).join(' ')
   this.snapshots[k]={reading,relation,scan:this.scan,at:this.phase}
   this.log(k+' '+a.name+' · '+reading+(relation?' · '+relation:'')+(fresh.length>1?' · 同拍 '+fresh.join('/'):''))
   if(k==='W02'){this.hold=true;if(this.d===2&&!ids.some(id=>alarm(id).heavy))this.goto('本片后停')}
  }
  return fresh.filter(k=>alarm(k).heavy)
 }
 trip(first,kind,concurrent=[first]){
  const already=this.stop
  if(!already){
   this.stop={first,kind,initialKind:kind,at:this.d,p:this.p,concurrent,scan:this.scan}
   this.log('首次中断 '+concurrent.join(' / ')+' · 停法 '+kind)
   if(this.occupied)this.quality='中断待判'
  }else if(kind<already.kind){already.kind=kind;this.log('保护升级 · 停法 '+kind)}
  if(concurrent.includes('H11')||concurrent.includes('H05'))this.uncertain=true
  this.preview=false
  if(this.d===8||this.d===6)return
  if(this.d===4){this.log('救援中止于 '+this.phase);this.rescued=false}
  if(this.d===7){this.r=6;this.log('回收失败，重新判定');this.rescued=false}
  const event=kind===1?'停机报警':this.d===4?'救援失败':this.d===7?'回收失败':kind===3?'申请救援':'停机报警'
  if(kind===3){this.s=1;this.keep=plan[this.p].route}
  this.goto(event,{canRescue:kind===3})
  this.moving=this.d===4||this.d===5
  if(this.d===5&&stopped(this.q))this.goto('停稳确认')
 }
 enter(p){
  if(plan[p].liq!==plan[p-1]?.liq)this.pour=0
  this.p=p;this.elapsed=this.stage=this.good=this.effective=0
  this.log('进入 '+this.phase)
 }
 process(sec){
  const {p,q,stage}=this,{liq,dose,route,div,move:swap,turn}=plan[p]
  let done=false
  if(p===1)done=q.DI01&&q.DI03&&!q.DI02
  if(p===2)done=this.held
  if(p===3)done=this.good>=.2
  if(liq){
   if(this.qualified&&sec){
    this.pour=clock(this.pour,sec)
    if(liq!=='W')this.surface='带 '+liq
    else if(this.surface!=='已冲洗')this.surface=p<=9?'置换 A':'置换 B'
    if(dose&&this.pour>.2)this.effective=clock(this.effective,sec)
   }
   done=this.qualified&&(dose?this.effective>=dose:swap?fits(q,route):divFits(q,div))
   if(done&&liq==='W'&&dose&&route==='W')this.surface='已冲洗'
  }
  if(p===17)done=armOut(q)&&q.AI02===0
  if(p===18)done=this.dry(sec)
  if(p===19){
   if(!stage&&stopped(q)){this.stage=1;this.elapsed=0;this.log('已停稳，三环降下')}
   done=stage&&home(q)
  }
  if(p===20){
   if(!stage&&q.DI03&&!q.DI02){this.stage=1;this.elapsed=0;this.log('夹爪已松开，等待取片')}
   if(stage&&this.plant.lift===1&&!q.DI01&&q.DI03&&home(q)&&stopped(q)){
    this.quality='正常完成';this.completed=true;this.t=duration
    this.goto('本片完成');this.p=0
   }
   return
  }
  if(done)this.enter(p+1)
 }
 dry(sec){
  if(!this.stage&&inBand(this.q.AI01,1900)){
   this.stage=1;this.log('高速到达，开始累计有效甩干');return false
  }
  if(this.stage)this.effective=clock(this.effective,sec)
  if(this.effective<3)return false
  this.surface='干燥已演示';return true
 }
 rescue(sec){
  const {s,q,elapsed:t}=this
  let next=false
  if(s===1)next=t>=.25
  if(s===2)next=t>=.25&&this.safety.isolation&&q.AI02===0
  if(s===3)next=divFits(q)
  if(s===4)next=this.qualified&&t>=.2
  if(s===5&&this.qualified){
   this.effective=clock(this.effective,sec)
   this.surface=this.p<=9?'置换 A':'置换 B'
   next=this.effective>=6
   if(next)this.surface='已冲洗'
  }
  if(s===6)next=armOut(q)&&q.AI02===0
  if(s===7)next=this.dry(sec)
  if(s===8){
   this.rescued=true;this.log('冲洗、甩干完成，质量待判定')
   this.goto('救援完成');return
  }
  if(next){this.s++;this.stage=this.elapsed=this.effective=0;this.log(this.phase)}
 }
 recovery(){
  if(this.r===3&&this.q.DI03&&!this.stage){this.stage=1;this.log('已松开，等待移出')}
  if(this.r===3&&!this.occupied)this.r=5
  if(this.r===5&&!this.occupied&&stopped(this.q)&&this.basic){
   this.log('空腔确认 · 片质量待判定');this.p=this.r=0;this.goto('回收完成',{permit:true})
  }
 }
 step(sec){
  this.scan++;this.now=clock(this.now,sec)
  if(this.normal)this.t=Math.min(duration,clock(this.t,sec))
  this.elapsed=clock(this.elapsed,sec)
  this.age=Object.fromEntries([...this.sources].map(k=>[k,k in this.age?clock(this.age[k],sec):0]))
  if(sec)this.plant.advance(this.cmd,this.sources)
  if(this.sources.has('pool')&&this.sources.has('H10')){
   this.timers.pool=clock(this.timers.pool,sec)
   if(this.timers.pool>=5){this.overflow=true;if(this.d===6)this.moving=false}
  }else this.timers.pool=0
  this.read()
  if(this.normal&&this.p===3)this.good=this.q.DI06&&this.held&&fits(this.q,'A')&&this.wash?clock(this.good,sec):0
  const heavy=this.register(this.detect(sec))
  if(heavy.includes('T07')){
   if(!this.stop)this.stop={first:'T07',kind:2,p:this.p,at:this.d,concurrent:heavy}
   this.log('零速确认失败，保留全部保护');this.quality='中断待判';this.rescued=false;this.goto('停止超时')
  }else if(heavy.length){
   const safe=heavy.some(id=>alarm(id).stop===1)
   const save=heavy.length===1&&heavy[0]==='H09'&&this.canRescue
   this.trip(heavy[0],safe?1:save?3:2,heavy)
  }else if(this.normal)this.process(sec)
  else if(this.d===4)this.rescue(sec)
  else if(this.d===5&&stopped(this.q))this.goto('停稳确认')
  else if(this.d===7)this.recovery()
  else if(this.d===8&&!this.plant.rpm)this.moving=false
  if(sec)this.plant.fluid(this.demand,this.flow,this.stage&&(this.d===4&&this.s===7||this.normal&&this.p===18)||this.surface==='干燥已演示')
  this.output()
 }

 output(){
  this.read()
  const {p,s,d,q,plant:x,stage}=this
  const dry=d===4?s===7:this.normal&&p===18
  const normal=this.normal
  let cmd={...this.cmd,load:false,unload:false,freeze:true,speed:0,div:drained,preparing:false,coast:!q.DI04}
  if(normal){
   cmd={freeze:false,load:p===1,unload:p===20&&!!stage,clamp:p>=2&&p<=19,div:plan[p].div||drained,
    center:p>=3&&p<=16,route:routes[p===19&&stage?'park':plan[p].route],preparing:p===3,speed:p<3||p>=19?0:dry?1900:500}
  }else if(d===4){
   cmd={freeze:false,clamp:true,center:s<=5,speed:s<=6?500:dry?1900:0,route:routes[this.keep],div:drained}
  }else if(d===7&&this.r===3)cmd={...zeroCmd,freeze:false,clamp:!home(q),unload:!!stage}
  else if(d===1)cmd={...zeroCmd}
  if(!this.basic||!this.held||dry&&!(armOut(q)&&this.ringsOK))cmd.speed=0
  cmd.rescue=d===4
  cmd.recovery=d===7
  cmd.ramping=normal&&(p===3||p===18&&!stage)||d===4&&s===7&&!stage
  this.cmd=cmd
  const selected=this.flowOK?this.demand:null
  Object.assign(q,{
   DO01:cmd.clamp,DO02:cmd.speed>0,DO03:cmd.center,
   DO04:!!cmd.route[0],DO05:!!cmd.route[1],DO06:!!cmd.route[2],
   DO07:selected==='A',DO08:selected==='W',DO09:selected==='B',DO10:!!selected,DO11:!!selected,
   DO12:true,DO13:!!(this.latched.size||this.active.length),DO14:!!cmd.div[0],DO15:!!cmd.div[1],AO01:cmd.speed,AO02:selected?this.target:0
  })
  this.invalid=new Set(this.active.flatMap(id=>alarm(id).key.split(' ')))
  const route=x.rings[0]>.5?0:x.rings[1]>.5?1:2
  this.pose={t:this.t,step:d===1&&this.completed?7:lessonStep[p]||0,lift:x.lift*73,open:x.open,
   swing:x.swing,rings:x.rings,speed:x.rpm/500,supply:this.flow/this.target,fluid:selected||'off',film:this.flow?selected:x.film,
   previous:x.previous,wet:x.wet,replaced:x.replaced,route,dry,div:x.div,fling:x.wet>.04&&x.rpm>0,
   switching:normal&&(plan[p].move||plan[p].turn!=null)||d===4&&s===3,exhaust:q.AI03/105}
  const fixed=this.basic&&this.held
  this.locks=[
   ['启动周期',this.startOK,'D1、空腔、已停稳、防护正常、无锁存或维护禁启','DI01 DI05 DI14 DI15 DI16 DI18 AI03',false],
   ['旋转',fixed&&!!cmd.speed,'执行阶段允许且夹持在位、驱动就绪、排气及防护正常','DI01 DI02 DI04 DI14 DI15 AI03',q.DO02],
   ...['A','W','B'].map(k=>[k==='W'?'纯水供液':'药液 '+k,this.flowOK&&this.demand===k,'供液请求、洗速、夹持、中心位，环位和切换阀都符合本步。'+(k==='W'?'两只切换阀必须都在排废位':'只有主段才接回收，环位 '+routes[k].map(n=>n?'高':'低').join('')),'DI06 AI01 DI08 DI09 DI10 DI11 DI12 DI13 DI19 DI20 DI21 DI22',selected===k]),
   ['高速甩干',fixed&&armOut(q)&&this.ringsOK&&!selected&&dry,'有效冲洗、停液、退臂、环留在高位挡水、处于甩干段','DI07 DI12 DO10 DO11',cmd.speed===1900],
   ['松爪',this.basic&&stopped(q)&&home(q)&&(normal&&p===20||d===7&&this.r===3),'停稳、退避、低位且已获卸片授权','DI05 AI01 DI07 DI09 DI11 DI13',!cmd.clamp&&!cmd.freeze],
   ['救援申请',this.canRescue,'仅已沾药、H09 支路断供。另需虚拟水路、隔离、双支路、相容性和门锁许可','DI01 DI02 DI06 DI18 AI03',d===4],
   ['报警复位',!this.resetReason,'故障源消除、停稳、确认。复位不触发回收动作','DI05 AI01 DO13',false]
  ]
  this.reasons=this.locks.map(([,ok,desc],i)=>ok?[]:[i===8?this.resetReason:i===0&&this.hold?'W02 维护禁启':!this.basic?'防护、排气或测点异常':i>=2&&i<=4&&!this.demand?'当前无供液请求':'阶段或反馈未满足'])
 }
}

// Start time of each process step, found by running one wafer. The fault buttons jump by step, not by a fixed second.
let starts
export function startOf(p){
 if(!starts){
  starts={};const c=new Controller();c.start()
  for(;c.normal;c.step(dt))starts[c.p]??=c.t
 }
 return starts[p]
}
