import {chromium} from 'playwright-core'
import {existsSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {duration} from './cycle.js'
import {Controller} from './control.js'
const glb=readFileSync(new URL('../blender/out/chamber.glb',import.meta.url))
const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
function bound(n,which){
 const node=doc.nodes.find(o=>o.name===n)
 return (node.translation?.[1]||0)+doc.accessors[doc.meshes[node.mesh].primitives[0].attributes.POSITION][which][1]
}
const high=Math.max(...doc.nodes.filter(n=>/^Edge(\.|$)/.test(n.name)).map(o=>bound(o.name,'max')))
const bottom=bound('Outlet','min')
console.log('Vertical clearance over highest lip (mm)',bottom-high)
assert(bottom-high>=5)
assert(new Set(doc.materials.map(m=>m.pbrMetallicRoughness.baseColorFactor.join())).size>=9)
const sim=new Controller();sim.start()
for(let k=0;k<=duration*100;k++){
 if(k)sim.tick(.01)
 const s=sim.pose
 if(s.supply>.001){
  assert(s.route==={A:2,B:1}[s.fluid]||s.fluid==='W')
  assert.equal(s.swing,0);assert.equal(s.lift,0);assert.equal(s.open,0)
  assert.equal(s.rings[2],1)
  if(!s.switching)assert.equal(s.rings[s.route],1)
 }
 if(s.speed>.001)assert.equal(s.open,0)
 assert(s.rings[0]<=s.rings[1]&&s.rings[1]<=s.rings[2])
}
assert(sim.completed);assert.equal(sim.now,duration)
const browser=await chromium.launch({executablePath:[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(x=>x&&existsSync(x)),args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const errors=[],slow=process.env.LITE?3:1
try{
 const p=await browser.newPage({viewport:{width:1360,height:820},offline:true})
 p.setDefaultTimeout(30000*slow)
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.on('console',e=>{if(e.type()==='error'){console.error(e.text());errors.push(e.text())}})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.goto(new URL('../index.html'+(process.env.LITE?'?lite=1':''),import.meta.url).href)
 await p.locator('#steps button').last().waitFor({timeout:12000*slow})
 // The first frame compiles shaders, which can take many seconds without a graphics card. Start the clocks after it.
 await p.evaluate(()=>new Promise(r=>{let n=0;const f=()=>++n<6?requestAnimationFrame(f):r();f()}))
 const click=(id,i)=>p.locator('#'+id+' button').nth(i).click()
 const shot=async name=>{
   // The model must have been redrawn at the current size: the wafer label's anchor lies inside the stage, near its middle.
   if(name!=='back')await p.waitForFunction(()=>{
    const w=document.querySelector('#stage').clientWidth,dot=document.querySelectorAll('#lines circle')[1]
    return Math.abs(Number(dot.getAttribute('cx'))-w/2)<w*.25&&Math.abs(parseFloat(document.querySelectorAll('.tag')[1].style.left)-w*.965)<1
   })
   await p.waitForTimeout(300)
   await p.screenshot({path:join(tmpdir(),'spin-'+name+'.png'),fullPage:true})
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await shot('desktop')
 for(let i=0;i<8;i++){
  await click('steps',i)
  assert((await p.locator('#number').innerText()).includes('0'+(i+1)))
  assert.equal(await p.locator('#dest').innerText(),['停止供液','停止供液','→ A 回收','→ A 排废','→ B 回收','→ 水排放','→ 水排放','停止供液'][i])
 }
 await click('steps',4)
 await click('views',3);await shot('side')
 await click('views',1);await shot('full')
 await click('views',2);await shot('top')
 await click('views',4);await shot('back')
 await click('views',0);await click('steps',3)
 await p.setViewportSize({width:390,height:844});await shot('mobile')
 await p.setViewportSize({width:320,height:660});await shot('small')
 await p.locator('#tags').click()
 assert(await p.locator('#labels').isHidden())
 await p.locator('#about').click();await p.locator('#notes button').click()
 await p.locator('#play').click();await click('speed',2)
 await p.waitForTimeout(550);await p.locator('#pause').click()
 const t=await p.locator('#scrub').inputValue()
 assert(Number(t)>0);await p.waitForTimeout(250)
 assert.equal(await p.locator('#scrub').inputValue(),t)
 await p.locator('#scrub').focus();await p.keyboard.press('End')
 assert.equal(await p.locator('#pause').innerText(),'重播')
 await p.setViewportSize({width:1280,height:740})
 await p.locator('#tags').click()
 await p.locator('#play').click()
 for(let i=0;i<8;i++){
  await p.waitForFunction(k=>document.querySelector('#steps button.sel')===document.querySelectorAll('#steps button')[k],i,{timeout:24000*slow})
 }
 await p.waitForFunction(()=>document.querySelector('#pause').innerText==='重播',null,{timeout:24000*slow})
 assert.equal(await p.locator('#pause').innerText(),'重播')
 assert.deepEqual(errors,[])
 console.log('Offline browser OK, 8 steps, 5 views, desktop + mobile, playback and 5381 cycle samples')
}finally{await browser.close()}
