import assert from 'node:assert/strict'
import {Controller,startOf,alarms,alarm,events,states,transition} from './control.js'
import {dt} from './cycle.js'
// node test-controls.mjs 1/2 and 2/2 split the injection grid, so both halves can run side by side.
const [part,parts]=(process.argv[2]||'1/1').split('/').map(Number)
const eq=assert.equal
const at=(t=11.6)=>{
 const c=new Controller();c.select(t);c.preview=false;c.moving=true;return c
}
function until(c,predicate,limit=25){
 for(let i=0;i<limit/dt&&!predicate(c);i++)c.tick(dt)
 assert(predicate(c),[c.d,c.phase,c.elapsed,c.now,...c.latched].join(' '))
}
// Inject and wait for the input filter, so the fault really reaches the logic.
const hit=(c,k)=>{c.toggle(k);c.tick(alarm(k).filter)}
const has=(c,k)=>assert(c.latched.has(k),k+' missing in '+c.phase)
function cleared(c){c.clear();c.confirm();assert(c.reset());eq(c.d,7)}
function save(n=5){
 const c=at();c.toggle('H09');until(c,x=>x.d===4&&x.s===n)
 return c
}
// Reads the simulated hardware, not the controller: whatever leaves the edge while a recovery line is open must be pure.
function pure(c){
 const {rings:[inner,mid,outer],div,wet,rpm,film,previous,replaced}=c.plant
 if(wet<=.01||!rpm)return
 eq(outer,1,'liquid thrown over the rings in '+c.phase)
 const only=k=>film===k&&(replaced>=1||previous===k)
 if(mid<1&&div[0]>0)assert(only('A'),'mixture into A recovery in '+c.phase)
 if(mid>0&&inner<1&&div[1]>0)assert(only('B'),'mixture into B recovery in '+c.phase)
 if(inner>0)assert(only('W'),'chemical into the water drain in '+c.phase)
}
function safe(c){
 const q=c.q
 assert([q.DO07,q.DO08,q.DO09].filter(Boolean).length<=1)
 eq(q.DO10,q.DO11)
 if(q.DO10){
  assert(q.DI01&&q.DI02&&q.DI06&&q.DI14&&q.DI15&&!c.leak&&c.drain&&c.air>=60)
  // A raw fault may coexist with an open valve only while its filter is counting.
  c.rawTime=q.DI16||!q.DI18||q.AI03<60?(c.rawTime||0)+dt:0
  assert(c.rawTime<=1+1e-6)
  assert(c.normal||c.d===4&&q.DO08)
  assert(q.DI12)
  if(q.DO07)assert(q.DI09&&q.DI11&&q.DI22)
  if(q.DO09)assert(q.DI09&&q.DI10&&q.DI20)
  if(q.DO08)assert(q.DI20&&q.DI22,'water with a diverter off drain')
 }
 if(q.AO01===1900)assert(!q.DO10&&q.DI07&&q.DI12&&q.DI02)
 pure(c)
 if([5,6,8].includes(c.d))assert(!q.DO10&&!q.DO02&&!c.startOK)
}
for(const [d] of states.entries())for(const [e] of events.entries()){
 const r=transition(d,e);assert(r.result&&r.desc&&states[r.to])
}
const tests=[]
function test(n,fn){tests.push(n);try{fn()}catch(err){console.error('FAIL case',n);throw err}}
test(1,()=>{const c=at(3.2);c.toggle('T01');c.tick(3);has(c,'T01');eq(c.d,6);eq(c.q.DO01,true)})
test(2,()=>{const c=save(8);c.plant.rpm=0;c.tick(.2);eq(c.d,6);assert(c.rescued)})
test(3,()=>{
 for(const id of ['T07','falseZero']){
  const c=at();c.toggle(id);c.toggle('H04');c.tick(10)
  eq(c.d,8);has(c,'T07');assert(!c.reset());assert(!c.diagnose())
  c.clear();assert(c.diagnose());eq(c.d,6)
 }
})
test(4,()=>{const c=at();hit(c,'H04');c.toggle('H06');assert(c.cmd.coast);c.toggle('H01');eq(c.stop.first,'H04');eq(c.stop.kind,1);has(c,'H01')})
test(5,()=>{const c=new Controller();c.toggle('H03');assert(!c.start());eq(c.d,1);c.tick(.5);eq(c.d,6);c.clear();c.confirm();c.sources.add('H01');assert(!c.reset());assert(!c.ack.has('H01'))})
test(6,()=>{
 // W02 enters D3 at the final qualifying sample. Shutdown must retain the maintenance block.
 const c=at();c.toggle('W02');c.tick(2);eq(c.d,3);c.tick(50);eq(c.d,1);assert(c.hold)
 const b=at(53.75);b.sources.add('H02');b.tick(.05);eq(b.d,6);assert(!b.completed)
})
test(7,()=>{for(const k of ['wafer','unknown']){const c=new Controller({[k]:true});eq(c.d,6);assert(!c.start());eq(c.surface,'未知')}})
test(8,()=>{const c=save();c.tick(20);eq(c.d,6);cleared(c);c.tick(3);eq(c.r,2);assert(c.q.DO01&&!c.q.DO02&&!c.q.DO10&&c.q.DI01)})
test(9,()=>{
 const c=new Controller({unknown:true});assert(c.reset());assert(!c.manualDone());c.recover();c.toggle('T11');c.manualDone();c.tick(6);has(c,'T11');eq(c.d,6);assert(!c.manualDone())
 const b=save();b.tick(20);cleared(b);b.recover();hit(b,'H03');eq(b.d,6);assert(!b.rescued)
})
test(10,()=>{const c=at();hit(c,'H04');assert(!c.q.DO08&&c.q.DO12);eq(c.q.AI03,35);c.tick(5);eq(c.d,6);assert(!c.rescued)})
test(11,()=>{for(const t of [11.6,30]){const c=at(t);c.toggle('H09');until(c,x=>x.s===3);eq(c.d,4);assert(!c.q.DO08);until(c,x=>x.s===4);assert(c.q.DO08);safe(c)}})
test(12,()=>{
 for(const id of ['common','H15','water']){const c=at();if(id==='water')c.sources.add('H09');c.toggle(id);c.tick(2);eq(c.d,6);assert(!c.rescued)}
 for(const k of ['water','compatible','isolation']){const c=at();c.safety[k]=false;c.toggle('H09');c.tick(2);eq(c.d,6)}
})
test(13,()=>{
 // Rescue leaves the rings where they are. Water waits for the diverter to report drain.
 const c=at();const rings=c.plant.rings.join();c.toggle('H09');until(c,x=>x.q.DO08)
 assert(c.q.DI20&&!c.q.DI19);until(c,x=>x.d===6);eq(c.plant.rings.join(),rings);assert(c.rescued)
 const b=at();b.sources.add('T12');b.toggle('H09')
 for(let i=0;i<200&&b.d!==6;i++){b.tick(dt);assert(!b.q.DO08);safe(b)}
 has(b,'T10');assert(!b.rescued&&!b.q.DI19&&!b.q.DI20)
})
test(14,()=>{const c=save(4);c.toggle('water');c.tick(1);has(c,'H09');has(c,'T10');assert(!c.rescued);eq(c.stop.first,'H09')})
test(15,()=>{for(const k of ['H07','H08','H03','H10','H01','H04','water']){
 const c=save();k==='water'?c.toggle(k):hit(c,k);assert(!c.q.DO08);eq(c.d,5);eq(c.stop.kind,k==='H01'?1:2);c.tick(5);eq(c.d,6);assert(!c.rescued)
}})
test(16,()=>{const c=save();until(c,x=>x.d===6);eq(c.latched.size,1);eq(c.surface,'干燥已演示');assert(c.rescued);cleared(c);c.recover();c.tick(5);eq(c.d,1);eq(c.quality,'中断待判')})
test(17,()=>{for(const [n,k] of [[6,'T04'],[7,'T06']]){const c=save(n);c.toggle(k);c.tick(10);has(c,'T10');eq(c.surface,'已冲洗');assert(!c.rescued);eq(c.d,6)}})
test(18,()=>{
 // Head 2 s counts toward the 6 s total. A break inside the head keeps the ring and stays on that drain.
 for(const [t,ring] of [[18.1,'0,0,1'],[34.9,'0,1,1']]){
  const b=at(t);eq(b.effective,1);assert(b.finishRinse());eq(b.effective,1);b.tick(4.9);eq(b.s,5);b.tick(.2);eq(b.s,6);eq(b.plant.rings.join(),ring)
 }
 for(const t of [22,38.8]){
  const c=at(t);eq(c.effective,2);c.toggle('H09');c.tick(3);eq(c.d,6);assert(!c.rescued&&c.surface.startsWith('置换'))
  const b=at(t);assert(b.finishRinse());eq(b.effective,4);b.tick(2);eq(b.s,6);eq(b.surface,'已冲洗')
 }
})
test(19,()=>{
 const c=at(0);c.plant.lift=0;c.step(0);has(c,'T08')
 for(const [t,k] of [[0,'T08'],[51.45,'T09'],[50.3,'T02']]){const b=at(t);b.toggle(k);b.tick(6);has(b,k);eq(b.latched.size,1)}
})
test(20,()=>{const c=at(7.3);c.plant.rings[0]=1;c.step(0);assert(!c.q.DO07);hit(c,'H14');has(c,'H14');assert(!c.q.DO07)})
test(21,()=>{const c=at(7.15);assert(c.q.DI06);c.toggle('H07');c.tick(1);has(c,'T03');eq(c.q.DO07,false)})
test(22,()=>{for(const t of [16.2,33]){const c=at(t);c.toggle('H09');c.tick(.4);assert([4,12].includes(c.p));eq(c.effective,t===16.2?8.6:5.6);c.tick(.45);has(c,'H09')}})
test(23,()=>{const c=at(40.75);c.sources.add('H13');c.tick(.05);has(c,'H13');eq(c.plant.swing,0);eq(c.q.AO01,0)})
test(24,()=>{const c=at(42.8);c.toggle('T06');c.tick(3);eq(c.p,18);eq(c.effective,0);c.tick(2);has(c,'T06');const b=at(45);hit(b,'H12');has(b,'H12');assert(!b.completed)})
test(25,()=>{const c=at(48);assert(c.q.AI01>0&&!c.q.DO02);hit(c,'H05');has(c,'H05');eq(c.q.DO01,true)})
test(26,()=>{const c=at();c.toggle('W02');c.tick(1.95);assert(!c.hold);c.tick(.05);eq(c.d,3);c.tick(50);assert(!c.start());eq(c.d,1)})
test(27,()=>{const c=at();c.toggle('W02');c.tick(50);c.clear();assert(!c.start());assert(c.verify());assert(c.start())})
test(28,()=>{
 const c=at();c.pressure=70;c.tick(5);assert(c.active.includes('W03'))
 c.pressure=35;c.tick(.05);has(c,'H04');assert(!c.active.includes('W03'))
 for(const [v,active] of [[62,true],[65,false],[85,false]]){c.pressure=v;c.step(0);eq(c.active.includes('H04'),active)}
 const b=at();b.toggle('H04');b.tick(5);assert(!b.snapshots.W03)
})
test(29,()=>{
 for(const extra of [-dt,0,dt]){
  const c=at(3.2);c.toggle('T01');c.tick(1.5);c.plant.open=.5+extra;c.toggle('T01');c.tick(.55)
  eq(c.latched.has('T01'),extra>0)
 }
 for(const rate of [.5,1,2]){
  const c=at();c.toggle('H09');c.moving=false;c.tick(50);eq(c.now,0);assert(!c.select(0));c.moving=true
  for(let i=0;i<80/rate;i++)c.tick(.01*rate)
  eq(c.d,4);eq(c.now,.8)
 }
})
test(30,()=>{
 const c=at();c.toggle('H06');c.toggle('H01');eq(c.stop.first,'H06');eq(c.snapshots.H06.relation,'')
 const b=at();b.sources.add('H06');b.toggle('H01');eq(b.stop.concurrent.length,2);eq(b.snapshots.H06.relation,'')
 const a=at();a.toggle('H01');eq(a.snapshots.H06.relation,'随 H01')
})
test(31,()=>{
 const c=at();c.sources.add('pool');c.toggle('H10');c.tick(5);has(c,'H03');assert(c.snapshots.H03.relation.includes('H10'))
 const b=at();b.toggle('H10');b.tick(6);assert(!b.snapshots.H03);hit(b,'H03');eq(b.snapshots.H03.relation,'')
})
test(32,()=>{
 const c=at();c.toggle('W02');c.tick(2);c.toggle('H09');c.tick(.8);eq(c.d,4);c.toggle('H01');c.tick(5)
 eq(c.stop.first,'H09');eq(c.stop.kind,1);assert(c.hold);cleared(c);assert(c.history.some(h=>h.text.includes('保护升级')))
})
test(33,()=>{
 // A flicker shorter than the filter neither closes a valve nor raises an alarm. The full time does both.
 for(const a of alarms.filter(a=>a.filter)){
  const c=at(),q0=c.effective
  c.toggle(a.id);c.tick(a.filter-dt);eq(c.d,2);eq(c.latched.size,0);assert(c.q.DO10,a.id)
  c.toggle(a.id);c.tick(.5);eq(c.d,2);assert(c.effective>q0)
  hit(c,a.id);has(c,a.id);assert(!c.q.DO10,a.id)
 }
 // The table already shows the raw reading while the filter is still counting.
 const c=at();c.toggle('H04');c.tick(.5);eq(c.q.AI03,35);eq(c.d,2);assert(!c.startOK)
 for(const id of ['H01','H02']){const b=at();b.toggle(id);eq(b.d,5)}
})
test(34,()=>{
 // Warnings do not hold back reset, diagnosis or a new wafer. A heavy source still does.
 for(const id of ['W01','W03']){
  const c=at();c.toggle(id);c.tick(5.5);assert(c.active.includes(id));hit(c,'H05');c.tick(3);eq(c.d,6)
  assert(!c.reset());c.toggle('H05');c.confirm();assert(c.reset());eq(c.d,7);assert(c.active.includes(id))
  assert(c.recover());c.manualDone();c.tick(1);eq(c.d,1);assert(c.start())
 }
 const c=at();c.toggle('W01');c.tick(3);hit(c,'H05');hit(c,'H03');c.tick(3);c.toggle('H05');c.confirm();assert(!c.reset())
})
test(35,()=>{
 // Stop 1 coasts, stop 2 brakes. The stop table quotes these times.
 const time=id=>{const c=at();hit(c,id);let n=0;while(c.d===5){c.tick(dt);n++}return n*dt}
 for(const [id,t] of [['H01',1.25],['H02',1.25],['H03',.55],['H04',.55]])assert(Math.abs(time(id)-t)<dt/2,id+' '+time(id))
})
test(36,()=>{
 // One clean wafer: from the first drop of A to the end of rinse 2 the flow never stops, and each litre lands where the table says.
 const c=new Controller();c.start();const got={}
 while(c.normal){
  c.step(dt);safe(c)
  const {rings,div}=c.plant,film=c.demand
  if(c.p>=5&&c.p<=16)assert(c.flow>0,c.phase)
  if(c.flow){const to=rings[1]<1&&rings[0]<1?div[0]===1?'A 回收':'A 排废':rings[0]<1?div[1]===1?'B 回收':'B 排废':'水排放';got[film+'>'+to]=(got[film+'>'+to]||0)+c.flow*dt/60}
 }
 assert(c.completed)
 for(const k of ['A>A 回收','W>A 排废','W>水排放','B>B 排废','B>B 回收','W>B 排废'])assert(got[k]>.02,k)
 for(const k of Object.keys(got))assert(!k.endsWith('回收')||k[0]===k[2],k)
 console.log('litres by destination',Object.fromEntries(Object.entries(got).map(([k,v])=>[k,+v.toFixed(3)])))
})
test(37,()=>{
 // A stuck diverter raises T12 with the chemical still running into its own line, and water never opens.
 for(const p of [5,11,13]){const c=at(startOf(p));c.toggle('T12');for(let i=0;i<160&&c.moving;i++){c.tick(dt);safe(c);assert(!c.q.DO08)}has(c,'T12');eq(c.d,6)}
 // Losing the drain position under water closes the valve.
 const c=at(18);c.plant.div[0]=.5;c.step(0);assert(!c.q.DO08);has(c,'H08')
})
test(38,()=>{
 // Spin-dry keeps a ring facing the edge. Rings come down only after the spindle has stopped.
 const c=at(45);eq(c.plant.rings[0],1);until(c,x=>x.plant.rings[0]<1);eq(c.plant.rpm,0);eq(c.p,19)
})
eq(tests.length,38)
console.log('PASS 38 directed scenarios')
let count=0,n=0
for(const a of alarms)for(const t of [0,3.2,4.2,11.6,16.65,18,19.5,22,24.4,26,27.2,30,33.5,35,36.2,39,41.8,43.5,48.4,50.3]){
 if(n++%parts!==part-1)continue
 const c=at(t)
 c.toggle(a.id)
 for(let k=0;k<1500&&c.moving;k++){c.tick(dt);safe(c)}
 assert([1,6,8].includes(c.d),a.id+' '+t+' '+c.phase)
 if(c.d!==1){
  c.clear();if(c.d===8)assert(c.diagnose());c.confirm();assert(c.reset(),a.id+' '+t)
  if(c.d===7){assert(c.recover());if(c.r===4)c.manualDone();c.tick(6)}
  eq(c.d,1)
 }
 count++
}
console.log('PASS',count,'alarm / phase injections, safety invariants and recovery')
