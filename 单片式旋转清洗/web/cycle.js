// Time is for the lesson only. Ring order: inner / middle / outer.
export const steps=[
 ['装片','晶圆落到支点上','上喷嘴停在片外，三道挡液环降下。晶圆水平落在周边支点上，中央留空，给背面供液留出通路。','槽式用载具带着一批晶圆移动。这里一次只交接一片，动画省略了搬送手臂。',3.2],
 ['夹持','夹住边缘，喷嘴入位','夹爪从外侧靠住晶圆边缘。喷嘴摆到中心上方，外环升起，环下的切换阀接到 A 回收，主轴带动晶圆开始旋转。','可以把卡盘看成这片晶圆的载具。接下来的清洗、漂洗和甩干都在同一个位置完成。',4.2],
 ['药液 A','药液如何覆盖正反两面？','上喷嘴向下供液，背面喷嘴穿过中空主轴向上供液。液膜从中心向外更新，越过片缘后被外环截住，流回 A 回收。最后 0.3 秒药液还在流，切换阀先改到排废。','槽内靠循环更新晶圆周围的液体。这里靠连续供液和旋转更新薄膜，药液与表面接触并发生作用。',9.5],
 ['水洗 1','环先不动，头 2 秒走 A 排废','刚开水时，甩出来的是 A 和水的混合液，所以挡液环留在 A 的位置，切换阀已经改到排废。片上换成水以后，边冲水边升起内环和中环，改走水排放。','和槽式的经验一样：刚放纯水时先留在原来的去向，过一会儿再换。混合液既不进 A 回收，也不进水排放。',8],
 ['药液 B','头 2 秒先排废，再回收','内环在冲水时已经降下。药液 B 撞上中环内壁，沿壁流下。头 2 秒片上还有水，B 被冲稀，先走 B 排废。之后切换阀接到 B 回收，结束前再切回排废。','槽式靠独立槽体分开药液。单腔共用一个空间，靠环分开 A、B、水，靠环下的阀分开回收和排废。',8.8],
 ['水洗 2','同样的做法，再来一次','头 2 秒环不动，B 和水的混合液走 B 排废。片上换成水以后内环升起，改走水排放。换环时水一直开着，片子不会断流。','供液切成纯水时，片上仍有旧液膜。要给置换留出时间，2 秒是教学取值，真机要靠实验定。',7.1],
 ['甩干','停液以后，水去了哪里？','停止供水，摆臂退回，挡液环留在高位。晶圆加速旋转，甩出的水几乎水平飞出，被内环挡住，流进水排放。主轴停稳以后，三道环才降下。','槽式设备可能另设干燥单元。这里演示同一卡盘上的旋转甩干，实际干燥方式取决于晶圆表面和工艺。',9.4],
 ['卸片','停稳后松开夹爪','主轴停转，喷嘴已退避，挡液环处于低位。夹爪退开后晶圆向上移出，完成这一片的处理。','回想整段流程，晶圆只在首尾交接。中间几次“换槽”由喷嘴、挡液环和环下的切换阀共同完成。',3.6]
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
  this.open=1;this.lift=1;this.swing=1;this.rings=[0,0,0];this.div=[0,0];this.rpm=0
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
  // Spring return: a stop drops both diverters to drain even while the arm and rings are frozen.
  this.div=this.div.map((x,i)=>jam('T12',x)||cmd.rescue&&jam('T10',x)?x:move(x,cmd.div[i],.3))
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
