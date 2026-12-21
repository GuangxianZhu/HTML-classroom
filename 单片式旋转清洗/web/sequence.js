// Teaching model. Limits in seconds, measured on the simulation clock.
export const states=['初始化检查','待机','自动运行','本片后停','异常救援','停止中','报警锁定','回收处理','停稳未证实']
export const events=['初始化判定','启动','本片完成','提示','本片后停','停机报警','申请救援','救援完成','救援失败','停稳确认','停止超时','确认报警','复位','启动回收','回收完成','回收失败','诊断通过']
export const E=Object.fromEntries(events.map((name,i)=>[name,i]))
// Columns of the device table, grouped by where the event comes from. 提示 and 确认报警 never change the state, so they get no column.
export const eventGroups=[
 ['人按的',['启动','复位','启动回收','诊断通过']],
 ['下面一层做完了',['初始化判定','本片完成','救援完成','停稳确认','回收完成']],
 ['报警',['停机报警','申请救援','本片后停']],
 ['没做成',['救援失败','停止超时','回收失败']]
].map(([name,list])=>[name,list.map(e=>E[e])])
const keep=['保持','条件或事件不属于当前阶段，保留原状态。']
const log=['记录','保留事件，继续执行当前保护。']
const refuse=['拒绝','当前阶段不接受该命令。']
const stop=['D5','关液、冻结机构、主轴停车。停法 1 和 2 都来这里，区别在主轴怎么停：1 是撤掉驱动自由停，2 是驱动还能用时受控减速。']
const lock=['D6','已停稳，保留报警锁存，等待确认和复位。']
const ready=['D1','确认空腔后待机，维护禁启单独保留。']
const rescue=['D4 / D5','沾药后支路异常须独立保障有效。水洗中若水路连续且独立工艺中断，可补足时间。其余停止。']
const protect=states.map((_,d)=>[0,1].includes(d)?lock:d===6?['记录','已经锁定。补记这一条，复位前要重新确认。']:d===8?log:d===5?['升级','重新评估保护，首发记录不变。']:stop)
const grid=states.map((_,d)=>[
 d===0?['D1 / D6','空腔且初始反馈可信才待机，否则锁定判定。']:keep,
 d===1?['D2','无锁存、无禁启，空腔且许可满足。']:refuse,
 d===2||d===3?ready:keep,log,
 d===2?['D3','本片继续。W02 另锁存维护禁启。']:log,
 protect[d],
 d===2||d===3?rescue:d===4?['判定','不重入。水路失效或许可丢失立即中止。']:protect[d],
 d===4?stop:keep,d===4?stop:keep,
 d===5?lock:keep,
 d===5||d===2||d===3?['D8','停稳未证实，禁止松爪、复位和移载。']:keep,
 ['已读','确认本次已出现的报警，不撤销保护。'],
 d===6?['D7 / D1','原因消除、重报警确认且停稳。有片或待判定进 D7，已空腔回 D1。']:refuse,
 d===7?['R3 / R4','先判定。授权后才允许模拟卸片或受控人工处置。']:refuse,
 d===7?ready:keep,d===7?stop:keep,
 d===8?['D6','故障已排除且停稳独立复核通过，仍需确认与复位。']:refuse
])
export function transition(d,e,ctx={}){
 const [result,desc]=grid[d][e]
 let to=/^D\d$/.test(result)?Number(result[1]):d
 if(result==='D4 / D5')to=ctx.canRescue?4:5
 if(result==='D7 / D1')to=ctx.occupied?7:1
 if(result==='D1 / D6')to=ctx.clean?1:6
 if((e===E.启动||e===E.复位||e===E.诊断通过||e===E.回收完成)&&!ctx.permit)to=d
 return {result,desc,to}
}
export const routes={A:[0,0,1],B:[0,1,1],W:[1,1,1],park:[0,0,0]}
export const phases=[
 null,
 ['装片','模拟交接','由空腔到 DI01 在位，DI03 松开','5 s · T08','无'],
 ['夹持','DO01 夹紧','在位，DI02 闭合且 DI03 解除','2 s · T01','无'],
 ['进位与起转','DO03、06、02，500 rpm','中心、低低高、洗速 ±5% 稳定 0.2 s','臂/环 3 s · T03/05，整步 5 s · T06','无'],
 ['药液 A','A 阀＋上下阀，1.2 L/min','有效供液 9 s','建立 0.8 s · H09','可能带 A'],
 ['切排废 1','断流后升内、中环','高高高','1.5 s · T05','带 A'],
 ['水洗 1','纯水＋上下阀，1.8 L/min','有效冲洗 6 s','建立 0.8 s · H09','置换 A'],
 ['切 B 回收','断流后降内环','低高高','1.5 s · T05','已冲洗'],
 ['药液 B','B 阀＋上下阀，1.2 L/min','有效供液 8 s','建立 0.8 s · H09','可能带 B'],
 ['切排废 2','断流后升内环','高高高','1.5 s · T05','带 B'],
 ['水洗 2','纯水＋上下阀，1.8 L/min','有效冲洗 6 s','建立 0.8 s · H09','置换 B'],
 ['收臂降环','断流后退臂、降环','退避、低低低','3 s · T04/05','已冲洗'],
 ['高速甩干','先升速，再计时','1900 rpm ±5% 达速后保持 3 s','升速 5 s · T06，掉速 H12','水膜'],
 ['减速','请求停止，保持夹紧','DI05 且实测零速','8 s · T07','干燥已演示'],
 ['卸片','先松开，再移交','DI03 且 DI02 解除，再等无片','松开 2 s · T02，取走 5 s · T09','交接']
]
export const rescueSteps=['','资格复核','确认药液隔离','切换排废','建立纯水','有效冲洗','断流退避','有条件甩干','交给 D5 停止']
export const recoverySteps=['','判定片况','等待回收授权','模拟自动卸片','等待受控处置确认','核实空腔','回收失败']
export const lessonStep=[0,0,1,1,2,3,3,4,4,5,5,6,6,6,7]
export const liquid={4:'A',6:'W',8:'B',10:'W'}
export const exposure={4:9,6:6,8:8,10:6}
export const actionNames=['提示','即停保护','停止不救援','条件救援','本片后停']
// Valve, spindle, arm and rings, chuck, exhaust, wafer, basis. Stop times from 500 rpm are checked in test 35.
export const stops=[
 ['照常','照常','照常','照常','照常','继续做，继续看','本课假设'],
 ['全关','撤驱动，自由停，约 1.25 s','停在原位','保持夹紧','保持开','锁定，等人判定','保护人优先、复位不自动重启：公认'],
 ['全关','受控减速，约 0.55 s；驱动坏了只能自由停','停在原位','保持夹紧','保持开','锁定，等人判定','减速方式：本课假设'],
 ['关药液，切好排废后开纯水','保持 500 rpm 冲 6 s，再甩干 3 s','升到排废位，冲完退开','保持夹紧','保持开','已冲洗甩干，质量待判','异常后冲洗、甩干：资料（专利 JP2010109347A）'],
 ['照常','照常','照常','照常','照常','做完这片，不让投下一片','本课假设']
]
export const autoDo=['只记录，工序照常走','撤掉驱动、关液，主轴自由停，机构停在原位','关液，主轴受控减速，机构停在原位','能救就切排废、冲水、甩干再停；条件不够按停法 2 停','做完这一片，然后不让投下一片']
