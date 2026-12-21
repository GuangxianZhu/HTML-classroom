// Time is for the lesson only. Ring order: inner / middle / outer.
export const steps=[
 ['装片','晶圆落到支点上','上喷嘴停在片外，三道挡液环降下。晶圆水平落在周边支点上，中央留空，给背面供液留出通路。','槽式用载具带着一批晶圆移动。这里一次只交接一片，动画省略了搬送手臂。',3.2],
 ['夹持','夹住边缘，喷嘴入位','夹爪从外侧靠住晶圆边缘。喷嘴摆到中心上方，外环升起，主轴带动晶圆开始旋转。','可以把卡盘看成这片晶圆的载具。接下来的清洗、漂洗和甩干都在同一个位置完成。',4.2],
 ['药液 A','药液如何覆盖正反两面？','上喷嘴向下供液，背面喷嘴穿过中空主轴向上供液。液膜从中心向外更新，越过片缘后被外环截住，流入 A 回收槽。','槽内靠循环更新晶圆周围的液体。这里靠连续供液和旋转更新薄膜，药液与表面接触并发生作用。',9.2],
 ['水洗 1','先切去向，再用水置换','内环和中环升起，纯水（DIW）从两面置换药液 A。最先甩出的水仍含残液，由内环导向排废槽。','这一步相当于从药液槽转到水洗槽。晶圆保持原位，改变的是供液介质和接液入口。',7.1],
 ['药液 B','同一个腔，怎样分开回收？','内环下降，中环和外环保持高位。药液 B 飞过内环，撞上中环内壁，沿壁进入 B 回收槽。','槽式可通过独立槽体分隔药液。单腔共用处理空间，这里用不同环槽分流，仍需控制残液和飞沫。',9.1],
 ['水洗 2','把残留的 B 带走','内环再次升起，关闭通往 B 回收槽的入口。纯水持续补入，夹带残液进入排废槽，排气口带走一部分雾滴。','供液切成纯水时，片上仍有旧液膜。要给置换留出时间，动画中的颜色变化只示意这一过程。',7.1],
 ['甩干','停液以后，水去了哪里？','停止供水，摆臂退回，挡液环下降。晶圆加速旋转，残余水膜变薄，水滴离开片缘，随后主轴减速。','槽式设备可能另设干燥单元。这里演示同一卡盘上的旋转甩干，实际干燥方式取决于晶圆表面和工艺。',8.5],
 ['卸片','停稳后松开夹爪','主轴停转，喷嘴已退避，挡液环处于低位。夹爪退开后晶圆向上移出，完成这一片的处理。','回想整段流程，晶圆只在首尾交接。中间几次“换槽”由喷嘴供液和挡液环的动作共同完成。',3.6]
]

export const fluids={A:'#fa961f',B:'#a470e0',W:'#089fc9',off:'#75ded5'}
export const times=[0]
for(const s of steps)times.push(+(times.at(-1)+s[4]).toFixed(2))
export const duration=times.at(-1)
export const dt=.05
const move=(v,target,seconds)=>{
 const inc=dt/seconds
 return Math.abs(v-target)<=inc+1e-8?target:v+Math.sign(target-v)*inc
}
// Local actuator motion. A jammed axis cannot complete just because the lesson clock advanced.
export class Plant{
 constructor(){
  this.open=1;this.lift=1;this.swing=1;this.rings=[0,0,0];this.rpm=0
  this.wet=0;this.film='off';this.previous='off';this.replaced=1
 }
 advance(cmd,f){
  const jam=(id,x)=>f.has(id)&&Math.abs(x-.5)<.06
  if(!cmd.freeze){
   if(cmd.load&&!jam('T08',this.lift))this.lift=move(this.lift,0,3.2)
   if(cmd.unload&&!jam('T09',this.lift)&&!f.has('T11'))this.lift=move(this.lift,1,2.4)
   if(cmd.recovery||!jam(cmd.clamp?'T01':'T02',this.open))this.open=move(this.open,cmd.clamp?0:1,cmd.clamp?1:1.2)
   if(!jam(cmd.center?'T03':'T04',this.swing)&&!(cmd.rescue&&jam('T10',this.swing)))this.swing=move(this.swing,cmd.center?0:1,cmd.center?2.9:2)
   this.rings=this.rings.map((x,i)=>(jam('T05',x)||cmd.rescue&&jam('T10',x))?x:move(x,cmd.route[i],cmd.preparing?1.8:.9))
  }
  const target=cmd.speed
  const delta=target===0?dt*(cmd.coast?400:950):dt*(target===500?500/3.2:1400/1.6)
  const speed=f.has('T06')&&cmd.ramping?target*.7:target
  this.rpm=Math.abs(speed-this.rpm)<=delta+1e-7?speed:this.rpm+Math.sign(speed-this.rpm)*delta
 }
 fluid(key,flow,drying){
  if(flow>0&&key){
   if(this.film!==key){this.previous=this.film;this.film=key;this.replaced=this.wet?0:1}
   this.replaced=move(this.replaced,1,2)
   this.wet=move(this.wet,1,1.35)
  }else if(drying)this.wet=move(this.wet,0,3)
 }
}
