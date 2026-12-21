import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {effects} from './alarm-tables.js'
import {Controller,points,alarms,alarmRule,seq,transition,states,events,LOCK,STOP,READY} from './control.js'
const plant=new Controller()
const ids=points.map(p=>p.id)
assert.deepEqual(Object.keys(plant.q).sort(),ids.sort())
assert.equal(new Set(ids).size,37)
for(const [i] of states.entries())for(const [k] of events.entries()){
 const r=transition(i,k)
 assert(r.result&&r.desc&&states[r.to])
}
for(const [i] of states.entries())for(const a of alarms){
 const r=alarmRule(i,a.id)
 assert(r.desc&&r.result&&(r.to===null||states[r.to]))
 if(i>=seq.length)continue
 const sim=new Controller()
 const t=i===2?8:i===12?47:seq[i][0]+(seq[i+1]?Math.min(1.4,(seq[i+1][0]-seq[i][0])*.6):0)
 sim.select(t);sim.toggle(a.id)
 if(a.id==='H09')sim.tick(.81)
 assert.equal(sim.active.includes(a.id),r.result!=='—',i+' '+a.id)
 if(r.to!==null)assert.equal(sim.state,r.to,i+' '+a.id)
}
console.log('PASS: 234 Alarm cells, 195 process-state injection comparisons')
function outputs(c){
 const {q,pose}=c
 for(let i=0;i<7;i++)assert.equal(c.locks[i][1],!c.reasons[i].length,'Gate / reason mismatch '+i+' at '+c.t)
 assert.equal([q.DO07,q.DO08,q.DO09].filter(Boolean).length,+q.DO10)
 assert.equal(q.DO10,q.DO11)
 if(q.DO10){
  assert(q.DI06&&q.DI02&&q.DI01&&q.DO02)
  assert.equal(q.AI01,500)
  assert(q.DI12)
  if(q.DO07)assert(q.DI09&&q.DI11)
  if(q.DO09)assert(q.DI09&&q.DI10)
  if(q.DO08)assert(q.DI08&&q.DI10)
 }
 assert.equal(pose.supply>0,q.AI02>0)
 assert.equal(pose.speed*500>=.5,q.AI01>0)
 if(q.AO01===1900)assert(q.DI07&&q.DI09&&q.DI11&&q.DI13&&!q.DO10)
 if(q.AI01>0)assert(q.DO01)
 if(c.locked)assert(!q.DO10&&!q.DO11&&!q.DO02&&!q.AO01&&!q.AO02&&q.DO12&&q.DO13)
}
for(let k=0;k<=5200;k++){
 plant.select(k/100);outputs(plant);assert(!plant.locked,'Nominal trip '+k)
}
for(const a of alarms){
 const c=new Controller()
 const prev=effects.map(e=>e[3](c.q,c))
 c.toggle(a.id)
 if(a.id==='H09'){
  assert(c.q.DO10&&c.q.AI02===0)
  for(let j=0;j<7;j++)c.tick(.1)
  assert(!c.locked);c.tick(.11)
 }
 assert(c.active.includes(a.id),a.id)
 outputs(c)
 if(a.heavy){
  assert.equal(c.state,STOP)
  if(a.id==='H07')assert.equal(effects[4][3](c.q,c),'未确认')
  if(a.id==='H08')assert.equal(effects[5][3](c.q,c),'低低—')
  c.start();c.select(44);assert.equal(c.t,13)
  c.confirm();assert(!c.reset());c.clear();assert(!c.reset())
  c.tick(1);assert.equal(c.state,LOCK);outputs(c)
  assert.deepEqual(effects.map(e=>e[3](c.q,c)),['全关','关','关','0 rpm',prev[4],prev[5],prev[6],'开','中断','闭锁'])
  assert(c.reset());assert.equal(c.state,READY)
  c.tick(1);assert.equal(c.t,0);assert(!c.moving)
  c.start();assert(c.moving&&c.run)
 }else{
  assert.deepEqual(effects.map(e=>e[3](c.q,c)),prev)
  assert(!c.locked&&c.q.DO07&&c.q.AI02>0)
  c.clear();assert(!c.q.DO13)
 }
}
for(const t of [0,4.2,5.7,7,8.99,9,13,18.2,20,25,31,34.2,38,41,44,47,48,51,52]){
 const c=new Controller();c.select(t);c.toggle('H01');outputs(c)
 c.tick(3);assert.equal(c.state,LOCK);c.clear();assert(!c.reset());c.confirm();assert(c.reset())
}
const multi=new Controller()
multi.toggle('W03');multi.toggle('H04');assert(!multi.active.includes('W03'))
multi.confirm();multi.toggle('H01');multi.tick(1);multi.clear()
assert.equal(multi.stop.first,'H04');assert(!multi.reset());multi.confirm();assert(multi.reset())
for(const t of [8.98,18.87,25.88,34.87]){
 const c=new Controller();c.select(t,true);c.toggle('H08');assert(!c.locked);c.tick(.08)
 assert(c.locked&&!c.q.DO10);outputs(c)
}
console.log('PASS: 37 points, 144 cells, 5201 nominal samples, 13 alarm scenarios, 19 interrupts and 4 blocked transitions.')
const browser=await chromium.launch({executablePath:[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(x=>x&&existsSync(x)),args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1360,height:820},offline:true})
 p.setDefaultTimeout(9000)
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.goto(new URL('../index.html',import.meta.url).href)
 await p.waitForSelector('#steps button')
 const tab=i=>p.locator('#nav button').nth(i).click()
 const op=x=>p.click('[data-op="'+x+'"]')
 const fault=id=>p.click('[data-fault="'+id+'"]')
 async function shot(n){
  await p.waitForTimeout(180)
  await p.screenshot({path:join(tmpdir(),'spin-'+n+'.png'),fullPage:true})
  const widths=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
  assert(widths[0]<=widths[1],n+widths)
 }
 await tab(1);await shot('objects')
 await p.click('[data-object="ring"]')
 assert.equal(await p.locator('.points tr[id]').count(),9)
 assert.equal(await p.innerText('#vDI12'),'1')
 await tab(2);await shot('io')
 assert.equal(await p.locator('.points tr[id]').count(),37)
 await p.click('[data-type="AO"]')
 assert.equal(await p.innerText('#vAO01'),'500 rpm')
 await tab(3);await shot('matrix')
 assert.equal(await p.locator('[data-cell]').count(),144)
 await p.click('[data-cell="5-1"]');assert((await p.innerText('#rule')).includes('切 B'))
 await p.click('[data-cell="9-1"]');assert((await p.innerText('#rule')).includes('收臂'))
 await op('detail')
 assert.equal(await p.locator('[data-cell]').count(),234)
 await p.click('[data-cell="11-11"]');assert((await p.innerText('#rule')).includes('没有供液请求'))
 await op('track');await shot('alarm-events')
 await tab(4)
 const rows=async()=>await p.locator('#faultGrid tbody tr').evaluateAll(rs=>rs.map(r=>[r.dataset.row,r.querySelector('.device').innerText]))
 const list=await rows()
 assert.equal(list.length,13);assert(list.every(([key,part])=>key&&part))
 assert.equal(await p.innerText('#deviceH08'),'外挡液环')
 await p.locator('#steps button').nth(3).click()
 assert.equal(await p.innerText('#deviceH08'),'内挡液环')
 await p.locator('#steps button').nth(4).click()
 assert.equal(await p.innerText('#deviceH08'),'中挡液环')
 await p.locator('#steps button').nth(2).click()
 await fault('W01');assert(await p.isEnabled('#play'))
 await fault('H04');await p.waitForFunction(()=>document.querySelector('#live').innerText.includes('重故障锁定'))
 await shot('alarm')
 await op('effects')
 assert.deepEqual(await rows(),list)
 assert.equal(await p.locator('#faultGrid tr.chosen').getAttribute('id'),'aH04')
 assert.equal(await p.locator('#faultGrid .unchanged').count(),30)
 assert.equal(await p.locator('#faultGrid .cutoff').count(),60)
 assert((await p.innerText('#alarmFocus')).includes('500 rpm → 0 rpm'))
 await shot('effects')
 await op('expand');await shot('wide')
 await op('expand')
 await op('causes')
 assert((await p.innerText('#inputH04')).includes('35 Pa'))
 await op('events')
 assert.equal(await p.locator('.matrix .chosen').getAttribute('data-cell'),'3-6')
 assert.equal(await p.locator('.matrix .current').getAttribute('data-state'),'16')
 assert((await p.innerText('#rule')).includes('H04'))
 await shot('trip-events')
 for(const selector of ['#scrub','#play','#pause','#steps button','[data-op="reset"]'])assert(await p.locator(selector).first().isDisabled())
 await tab(2);assert.equal(await p.innerText('#vAI01'),'0 rpm');assert.equal(await p.innerText('#vDO10'),'0');assert.equal(await p.innerText('#vDO01'),'1')
 await tab(5);await shot('locks')
 assert((await p.innerText('#why0')).includes('抽力低于'))
 assert(await p.locator('[data-point="AI03"].abnormal').isVisible())
 await op('clear');assert(await p.isDisabled('[data-op="reset"]'))
 await op('confirm');await op('reset')
 assert((await p.innerText('#live')).includes('待机'))
 await p.click('#play');await p.locator('#steps button').nth(2).click()
 await tab(4);await op('effects');await fault('H09')
 await p.waitForFunction(()=>document.querySelector('#live').innerText.includes('重故障锁定'))
 await op('history');assert((await p.innerText('#history')).includes('H09'))
 await op('clear');await op('confirm');await op('reset')
 await tab(0);await p.locator('#steps button').nth(2).click();await p.locator('.tag').first().click()
 assert.equal(await p.inputValue('#group'),'arm')
 for(const width of [820,390,320]){
  await p.setViewportSize({width,height:800})
  for(const i of [1,2,3,4,5]){await tab(i);await shot('lab'+width+'-'+i)}
  await tab(4);await op('effects');await shot('stop'+width)
  await op('events');await shot('events'+width)
 }
 assert.deepEqual(errors,[])
 console.log('PASS: offline browser control panels, linked objects, recovery, state table and narrow layouts')
}finally{await browser.close()}
