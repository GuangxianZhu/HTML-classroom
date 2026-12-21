// practice.html 的自检：答案表、约定、场景、和三维演示的状态表对得上。
// node test-practice.mjs         只查数据
// 设了 CHROME（或装了 Chrome / Edge）时，再开浏览器把答案填一遍、跑 8 段经过。
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {transition,events} from './sequence.js'
const html=readFileSync(new URL('../practice.html',import.meta.url),'utf8')
const src=html.split('/*DATA-BEGIN*/')[1].split('/*DATA-END*/')[0]
const DATA=new Function(src+';return DATA')()
const ST=DATA.states,EV=DATA.events,SID=ST.map(s=>s.id),conds=DATA.conds
const col=id=>{const e=EV.find(x=>x.id===id);assert(e,'事件 '+id);return e}
assert.deepEqual([ST.length,EV.length,DATA.rules.length,DATA.cands.length,DATA.quiz.length,DATA.scenarios.length],[8,11,9,15,11,8])
for(const e of EV){
 assert.equal(e.key.length,8,e.n)
 assert(DATA.groups[e.g],e.n+' 的分组')
 ;[...e.key].forEach((c,i)=>{
  assert(c==='-'||c==='x'||SID.includes(c)||conds[c],`${e.n} × ${ST[i].n}：${c}`)
  assert.notEqual(c,e.g==='btn'?'-':'x',`${e.n} × ${ST[i].n}：按钮写拒绝，其他写不换状态`)
  assert(DATA.why[e.id][SID[i]]||DATA.why[e.id]._,`${e.n} × ${ST[i].n} 要有理由`)
 })
 for(const r of e.rule.split('、'))assert(DATA.rules[r-1],e.n+' 引用的约定 '+r)
}
const targets=c=>conds[c]?[conds[c].yes,conds[c].no]:SID.includes(c)?[c]:[]
const next=id=>new Set(EV.flatMap(e=>targets(e.key[SID.indexOf(id)])).filter(x=>x!==id))
const seen=new Set(['I']),todo=['I']
while(todo.length)for(const n of next(todo.pop()))if(!seen.has(n)){seen.add(n);todo.push(n)}
assert.equal(seen.size,8,'从待机出发每个状态都到得了')
for(const id of SID)assert(next(id).size,id+' 有出口')
// 场景按答案跑到哪
const step=(s,tok)=>{const id=tok.replace(/[+-]$/,''),c=col(id).key[SID.indexOf(s)]
 if(conds[c])assert.match(tok,/[+-]$/,`${s} × ${tok} 要写明条件`)
 return conds[c]?conds[c][tok.endsWith('-')?'no':'yes']:SID.includes(c)?c:s}
assert.deepEqual(DATA.scenarios.map(x=>x.seq.reduce(step,'I')),['I','I','A','C','I','I','R','I'])
// 候选和选择题
const yes=DATA.cands.filter(c=>c.ok).map(c=>c.n)
assert.deepEqual([...yes].sort(),ST.map(s=>s.n).sort())
assert(DATA.cands.every(c=>c.ok||c.fb))
assert(DATA.quiz.every(q=>q.o[q.a]&&q.fb&&q.no))
const spots=[0,1,2,3].map(i=>DATA.quiz.filter(q=>q.a===i).length)
assert(Math.max(...spots)<=5,'正确答案的位置要分散：'+spots)
// 和三维演示的设备层逐格比。去处不同的只许是页尾写明的那几处简化
const D={I:1,R:2,F:3,L:4,D:5,Z:8,A:6,C:7}
const all=SID,pairs=[
 ['start','启动',all],['reset','复位',all],['sure','诊断通过',all],['done','本片完成',all],['resc','救援完成',all],
 ['emp','回收完成',all],['trip','停机报警',all],['dp','本片后停',all],['zero','停稳确认',all],
 ['dry','申请救援',['R','F']],['tout','救援失败',['L']],['tout','停止超时',['D']],['tout','回收失败',['C']]
]
const diff=new Set()
for(const [id,name,list] of pairs){
 const e=events.indexOf(name);assert(e>=0,'三维演示里的事件 '+name)
 for(const s of list)for(const cond of [true,false]){
  const mine=step(s,id+(cond?'+':'-'))
  const its=transition(D[s],e,{permit:true,occupied:cond,canRescue:cond,clean:cond}).to
  if(its!==D[mine])diff.add(s+' × '+id)
 }
}
assert.deepEqual([...diff].sort(),['C × tout','C × trip','F × done'],'和三维演示不同的格子')
console.log('PASS practice table: 88 cells, 9 rules, 15 candidates, 11 questions, 8 scenarios')

const exe=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(x=>x&&existsSync(x))
if(!exe){console.log('没找到浏览器，跳过页面检查');process.exit(0)}
const {chromium}=await import('playwright-core')
const browser=await chromium.launch({executablePath:exe})
try{
 const errors=[],p=await browser.newPage({viewport:{width:1280,height:860},offline:true})
 p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.goto(new URL('../practice.html',import.meta.url).href)
 const fits=async n=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' 不横向溢出')
 const shot=async n=>process.env.SHOTS&&p.screenshot({path:`${process.env.SHOTS}/practice-${n}.png`,fullPage:true})
 const tab=i=>p.click(`#nav [data-go="${i}"]`)
 await fits('约定');await shot(0)
 await tab(1);await p.click('#showCands')
 await p.click('[data-c="1"][data-v="1"]');assert.match(await p.innerText('#cands'),/再想想/)
 for(let i=0;i<DATA.cands.length;i++)await p.click(`[data-c="${i}"][data-v="${DATA.cands[i].ok}"]`)
 assert(await p.isVisible('#stList'));await fits('定行');await shot(1)
 await tab(2)
 await p.click('[data-q="0"][data-v="1"]');assert((await p.innerText('#qs')).includes(DATA.quiz[0].no))
 for(let i=0;i<DATA.quiz.length;i++)await p.click(`[data-q="${i}"][data-v="${DATA.quiz[i].a}"]`)
 assert(await p.isVisible('#diag1 svg'));await fits('定列');await shot(2)
 await tab(3)
 await p.click('#judge');assert.match(await p.innerText('#judge'),/没填/)
 // 先错一次：条件格写成一个去处
 await p.click('#colChips [data-col="7"]')
 await p.selectOption('#fillV','L');await p.click('#fillB');await p.click('#judge')
 assert.match(await p.innerText('#colEd'),/去处不止一个/);await shot('wrong')
 await p.click('#judge');assert.match(await p.innerText('#colEd'),/应该是/)
 for(let k=0;k<EV.length;k++){
  await p.click(`#colChips [data-col="${k}"]`)
  for(let i=0;i<8;i++)await p.selectOption(`select[data-si="${i}"]`,EV[k].key[i])
  await p.click('#judge')
 }
 assert.match(await p.innerText('#prog'),/88 \/ 88 格，判对 11 \/ 11 列/)
 assert(await p.isVisible('#stats'));await fits('填格');await shot(3)
 await tab(4)
 for(let i=0;i<8;i++)await p.click(`[data-sc="${i}"]`)
 assert.equal(await p.locator('#scs .fb.ok').count(),8)
 for(const [id,name] of [['start','运行'],['dry','救援中'],['trip','停止中'],['tout','停稳未证实'],['reset','停稳未证实'],['sure','报警锁定'],['reset','回收中'],['emp','待机']]){
  await p.click(`[data-fe="${EV.findIndex(e=>e.id===id)}"]`);assert.equal(await p.innerText('#nowS'),name)
 }
 for(const id of ['start','dry','trip'])await p.click(`[data-fe="${EV.findIndex(e=>e.id===id)}"]`)
 await fits('跑一遍');await shot(4)
 await p.reload();assert.equal(await p.locator('#nav .ok').count(),3,'进度留得住')
 await p.setViewportSize({width:390,height:800})
 for(let i=0;i<5;i++){await tab(i);await fits('手机 '+i);await shot('m'+i)}
 assert.deepEqual(errors,[])
 console.log('PASS practice page: every column filled and judged, 8 scenarios, free play, 390 px')
}finally{await browser.close()}
