const paths={
undo:'M3 5v6h6 M3 11a9 9 0 1 1 3 8',info:'M12 11v6 M12 7v.2 M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0',full:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',eye:'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',off:'M3 3l18 18M9 5.7Q16 4 22 12l-3 4M15 18.6Q8 21 2 12l3-4',x:'M5 5l14 14M5 19 19 5',search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0',swap:'M3 7h17l-4-4M21 17H4l4 4',layers:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',fit:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M8 8h8v8H8Z',tag:'M3 3h9l10 10-9 9L3 12ZM8 7v1',orbit:'M20 6v5h-5M20 11C18 3 2 5 2 12s16 8 19 2M12 9v6',adjust:'M3 7h9m4 0h5M3 17h4m4 0h10M12 4h4v6h-4ZM7 14h4v6H7Z',flow:'M2 7h9l5 10h6m-4-4 4 4-4 4M2 17h6l2-4m4-6h8l-4-4m4 4-4 4',play:'M7 4l12 8-12 8Z',pause:'M6 4h4v16H6ZM15 4h4v16h-4Z',step:'M5 5l10 7-10 7ZM19 5v14',
core:'M12 2l9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',ice:'M3 9h3l3-3h7v3h3v3h3v6h-6l-2 2H8l-3-4H3ZM9 3h7M12 3v3M1 11v4',dual:'M15 12a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0M14 5.8a6.5 6.5 0 1 1 0 12.4M6 12h5M8.5 9.5v5',gear:'M8 5l2-3h4l2 3 4 .5 2 4-2 2.5 2 2.5-2 4-4 .5-2 3h-4l-2-3-4-.5-2-4L4 12 2 9.5l2-4ZM16 12a4 4 0 1 0-8 0a4 4 0 1 0 8 0',chip:'M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',bat:'M2 6h17v12H2ZM22 10v4M5 12h4m-2-2v4m5-2h4',wheel:'M3 6h4v12H3ZM17 6h4v12h-4ZM7 12h3m4 0h3m-7-2h4v4h-4Z',layout:'M3 3h6v6H3ZM15 15h6v6h-6ZM9 6h9v5M6 9v9h5',idle:'M12 2v10M7 5a9 9 0 1 0 10 0',ev:'M13 2 4 14h7l-1 8 10-13h-8Z',boost:'M3 17a10 10 0 1 1 18 0M11 15l6-7M13.5 16a2 2 0 1 0-4 0a2 2 0 1 0 4 0',direct:'M8 3 4 21M16 3l4 18M12 4v3m0 4v3m0 4v3',regen:'M4 11a8 8 0 1 1 2 7M1 7l3 5 5-3M12 9v7m-3-3 3 3 3-3',lock:'M3 8h5v8H3Zm13 0h5v8h-5ZM8 12h8m-4-6v12'
};
const $=id=>document.getElementById(id);
const icon=n=>'<svg class="ic" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
const all=q=>Array.from(document.querySelectorAll(q));
const on=(id,fn)=>$(id).onclick=fn, act=(el,v)=>el.classList.toggle('on',v);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
function rng(el,v){if(v!==undefined)el.value=v;el.style.setProperty('--val',(el.value-el.min)*100/(el.max-el.min)+'%')}
all('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const views={
 core:['动力总成','core','ice tim air mg1 mg2 gear lock diff case pcu','POWER UNIT','',[.56,-1,.38]],
 ice:['四缸发动机','ice','ice tim air','LEB   /   1.496 L','观察 1、4 缸与 2、3 缸反向运动。拖动曲轴角，查看气门延迟关闭。',[-.39,-1,.24]],
 dual:['双电机','dual','mg1 mg2','GENERATOR   +   TRACTION','发电机长轴与驱动电机空心轴同轴布置，两者可独立旋转。',[1,-.95,.42]],
 gear:['齿轮与离合器','gear','gear lock diff case','ELECTRIC CVT','切换混动和直驱，比较两条传力路径。下拉菜单可单独查看直连离合器。',[1,-.32,-.44]],
 pcu:['电力控制单元','chip','pcu','PCU   /   INVERTER','顶部为控制板，分解后可观察下层功率模块、铜排与水冷底座。',[.46,-.69,.92]],
 ipu:['高压电池','bat','ipu','IPU   /   4 × 12 CELLS','四组电芯串联。沿铜色汇流排查看接线，右侧为监控电路和冷却风扇。',[.44,-.76,.92]],
 wheel:['前桥与半轴','wheel','diff axle wheel','FINAL DRIVE   /   FF','直线行驶时左右前轮同速，回收时动力从车轮传回电机。',[.56,-1,.43]],
 layout:['全系统布局','layout','ice tim air mg1 mg2 gear lock diff case pcu ipu hv axle wheel','GR3   /   FRONT WHEEL DRIVE','前舱通过橙色高压线连接后部电池。车身和底盘留空。',[1.35,-.42,1.24]],
 lock:['直连离合器','lock','lock','LOCK-UP CLUTCH','红色压盘靠向摩擦片时，直驱从动轮与中间轴同步。选「高速直驱」观察。',[.52,-1,.2]],
 mg1:['发电电机','dual','mg1','GENERATOR','外侧为发电电机，转子通过长轴连接发动机的增速齿轮。',[1,-.52,.28]],
 mg2:['驱动电机','dual','mg2','TRACTION   /   H5','内侧为驱动电机，空心轴带动减速齿轮。回收时由车轮反拖发电。',[1,-.52,.28]],
 diff:['差速器','gear','diff','DIFFERENTIAL','环形大齿轮带动差速器壳体和两侧半轴齿轮。',[.72,-1,.39]],
 timing:['正时传动','ice','ice tim','DOHC   /   2 : 1','曲轴转两周，进、排气凸轮轴各转一周。',[-1,-.27,.19]]
};
const modes=[
 ['静止待机','待机','READY','idle',0,0,'车轮与发动机静止，直连离合器断开。高压系统处于就绪状态。'],
 ['纯电起步','纯电','EV','ev',22,21,'电池约 173 V 的直流电在 PCU 里升压、变成三相交流，驱动电机。发动机停止。'],
 ['混动行驶','混动','HYBRID','flow',45,37,'发动机带发电机发电，交流电经 PCU 整流后送给驱动电机，多余的充进电池。'],
 ['全力加速','加速','BOOST','boost',72,100,'发电机整流后的电和电池升压后的电在母线上汇合，一起供给驱动电机。'],
 ['高速直驱','直驱','ENGINE','direct',96,30,'离合器接合，发动机经齿轮直接推车轮。电机仍连着车轮，可空转、助力或发电。'],
 ['减速回收','回收','REGEN','regen',56,42,'车轮反拖驱动电机发电，经 PCU 整流、降压后充进电池。']
];
const groups={ice:'发动机',tim:'正时机构',air:'进排气',mg1:'发电电机',mg2:'驱动电机',gear:'传动齿轮',lock:'直连离合器',diff:'差速器',axle:'传动半轴',wheel:'前轮',pcu:'电力控制单元',hv:'高压线束',ipu:'高压电池',case:'变速器壳体'};
const parse=v=>new Set(views[v][2].split(' '));
const spec={rpm:['发动机','rpm'],gen:['发电电机','rpm'],motor:['驱动电机','rpm'],pe:['发动机功率','kW'],pm:['驱动电机功率','kW'],pb:['电池功率','kW'],vbus:['母线电压 · 电池电流','bus'],cl:['直连离合器','']};
const color=['#93a9bf','#5ae0f5','#61e0f5','#ffb267','#ffba73','#68e4ad'];
const cM='#ffb25d',cE='#63d6ff',cP='#ffe27b',cR='#69ebb6',cN='#9cb3c5';
export {views,groups,modes,parse,icon,rng,spec,color,cM,cE,cP,cR,cN,$,all,act,on,clamp,mix};
