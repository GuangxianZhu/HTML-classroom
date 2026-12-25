import {STEPS,tagH} from './steps.js';
import {mountStage,DWELL} from './three/stage.js';
const $=s=>document.querySelector(s);
const fmt=(n,d=0)=>n.toFixed(d);
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();

const GRP=[{n:'键盘与电脑',c:'--s1'},{n:'网络',c:'--s2'},{n:'服务器',c:'--s4'},{n:'渲染与显示',c:'--s3'}];
let stage=null;
// 三维开不起来时退回这张平面路线图。站位（U 形：上排 1–9 去程，下排 10–12 回程）
const POS=[[70,90],[180,90],[290,90],[400,90],[510,90],[620,90],[730,90],[840,90],[930,165],[730,245],[400,245],[70,245]];
let cur=0, done=-1, autoT=null, animStart=performance.now();

function buildMap(){
  const svg=$('#map'); let s='';
  // 路线
  const path=POS.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(' ');
  s+=`<path d="${path}" fill="none" stroke="${css('--line')}" stroke-width="6" stroke-linejoin="round"/>`;
  s+=`<path id="mapProg" d="${path}" fill="none" stroke="${css('--accent')}" stroke-width="6" stroke-linejoin="round" stroke-dasharray="0 9999"/>`;
  // 区域标签
  s+=`<text x="70" y="38" font-size="13" fill="${css('--ink3')}">你的桌子</text><text x="620" y="38" font-size="13" fill="${css('--ink3')}">家里的网 → 运营商</text><text x="930" y="38" font-size="13" text-anchor="middle" fill="${css('--ink3')}">机房</text><text x="70" y="300" font-size="13" fill="${css('--ink3')}">回到你的桌子</text>`;
  POS.forEach((p,i)=>{
    const st=STEPS[i], c=css(GRP[st.grp].c);
    s+=`<g class="node" data-i="${i}" style="cursor:pointer"><circle cx="${p[0]}" cy="${p[1]}" r="22" fill="${css('--panel')}" stroke="${c}" stroke-width="3"/>
    <text x="${p[0]}" y="${p[1]+5}" text-anchor="middle" font-size="14" font-weight="700" fill="${css('--ink')}" class="mono">${i+1}</text>
    <text x="${p[0]}" y="${p[1]+(i>=9?-32:42)}" text-anchor="middle" font-size="13" fill="${css('--ink2')}">${st.k}</text></g>`;
  });
  s+=`<circle id="mapDot" r="8" fill="${css('--accent')}"/>`;
  svg.innerHTML=s;
  svg.querySelectorAll('.node').forEach(n=>n.addEventListener('click',()=>go(+n.dataset.i)));
  $('#tlegend').innerHTML=GRP.map(g=>`<span><i style="background:${css(g.c)}"></i>${g.n}</span>`).join(' ');
}
function buildStepBtns(){
  $('#stepBtns').innerHTML=STEPS.map((s,i)=>`<button data-i="${i}" title="${s.k}">${i+1}</button>`).join('');
  $('#stepBtns').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{stopAuto();go(+b.dataset.i)}));
}
function go(i){
  cur=Math.max(0,Math.min(STEPS.length-1,i)); done=Math.max(done,cur); animStart=performance.now();
  const st=STEPS[cur];
  $('#pk').textContent=`第 ${cur+1} 站 / ${STEPS.length} · ${GRP[st.grp].n}`;
  $('#pq').textContent=st.q; $('#pt').textContent=st.t;
  $('#pms').textContent=`典型 ${st.lo} – ${st.hi} ms，本页按 ${st.typ} ms 累加`;
  $('#pb').innerHTML=st.b;
  let sum=0; for(let j=0;j<=cur;j++) sum+=STEPS[j].typ;
  $('#tsum').textContent=fmt(sum,1);
  $('#stepBtns').querySelectorAll('button').forEach((b,j)=>{b.setAttribute('aria-current',j===cur);b.classList.toggle('done',j<cur)});
  $('#prev').disabled=cur===0; $('#next').disabled=cur===STEPS.length-1;
  if(stage){stage.go(cur);return}
  // 地图进度
  const path=$('#mapProg'); const L=path.getTotalLength(); let acc=0;
  const segLen=[]; for(let j=1;j<POS.length;j++){segLen.push(Math.hypot(POS[j][0]-POS[j-1][0],POS[j][1]-POS[j-1][1]))}
  for(let j=0;j<cur;j++) acc+=segLen[j];
  path.setAttribute('stroke-dasharray',acc+' 9999');
  const d=$('#mapDot'); d.setAttribute('cx',POS[cur][0]); d.setAttribute('cy',POS[cur][1]);
  $('#map').querySelectorAll('.node circle').forEach((c,j)=>c.setAttribute('fill',j<=cur?css(GRP[STEPS[j].grp].c)+'33':css('--panel')));
}
$('#prev').addEventListener('click',()=>{stopAuto();go(cur-1)});
$('#next').addEventListener('click',()=>{stopAuto();go(cur+1)});
const stopAuto=()=>{clearTimeout(autoT);autoT=null;$('#auto').textContent='自动走一遍'};
const autoNext=()=>{autoT=setTimeout(()=>{ if(cur>=STEPS.length-1) return stopAuto(); go(cur+1); autoNext(); },stage?DWELL[cur]*1000:2600)};
$('#auto').addEventListener('click',()=>{ if(autoT) return stopAuto(); go(0); $('#auto').textContent='停下'; autoNext(); });
$('#v_in').addEventListener('click',()=>stage&&stage.zoom(.8)); $('#v_out').addEventListener('click',()=>stage&&stage.zoom(1.25)); $('#v_home').addEventListener('click',()=>stage&&stage.home());
$('#v_open').addEventListener('click',()=>{ if(!stage) return; const o=stage.toggle(); $('#v_open').textContent=o?'合上外壳':'打开外壳'; $('#v_open').setAttribute('aria-pressed',o); });

/* ---------- 每站的小动画（SVG 1000×300，t 秒） ---------- */
const ink=()=>css('--ink'), ink2=()=>css('--ink2'), ink3=()=>css('--ink3'), line=()=>css('--line'), acc=()=>css('--accent');
const txt=(x,y,s,o={})=>`<text x="${x}" y="${y}" font-size="${o.fs||14}" fill="${o.c||ink2()}" text-anchor="${o.a||'start'}" ${o.mono?'class="mono"':''} font-weight="${o.w||400}">${s}</text>`;
const rect=(x,y,w,h,f,o={})=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${o.s||'none'}" stroke-width="${o.sw||1}" rx="${o.r||3}" opacity="${o.op??1}"/>`;
const lineS=(x1,y1,x2,y2,c,w=2,o={})=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${o.dash?`stroke-dasharray="${o.dash}"`:''} opacity="${o.op??1}"/>`;
const circ=(x,y,r,f,o={})=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${o.s||'none'}" stroke-width="${o.sw||1}" opacity="${o.op??1}"/>`;
const ANIM=[
 // 1 键盘矩阵扫描
 (t)=>{let s=''; const rows=4,cols=8,x0=80,y0=50,cw=52,ch=44; const scanRow=Math.floor((t*6)%rows);
  const keys=['Q','W','E','R','T','Y','U','I','A','S','D','F','G','H','J','K','Z','X','C','V','B','N','M',',','Ctrl','Alt','空格','','','','',''];
  for(let r=0;r<rows;r++){ s+=lineS(x0-20,y0+r*ch+ch/2,x0+cols*cw,y0+r*ch+ch/2,r===scanRow?acc():line(),r===scanRow?3:1);
   s+=txt(x0-30,y0+r*ch+ch/2+5,'行'+(r+1),{a:'end',fs:12,c:ink3()});}
  for(let c=0;c<cols;c++) s+=lineS(x0+c*cw+cw/2,y0-10,x0+c*cw+cw/2,y0+rows*ch,line(),1);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const k=keys[r*cols+c]; if(!k)continue; const isD=k==='D'; const hit=isD&&r===scanRow;
   s+=rect(x0+c*cw+6,y0+r*ch+5,cw-12,ch-10,hit?acc():(isD?css('--accent-bg'):css('--stage')),{s:isD?acc():line()});
   s+=txt(x0+c*cw+cw/2,y0+r*ch+ch/2+5,k,{a:'middle',fs:13,c:hit?css('--bg'):ink(),w:isD?700:400});}
  // 去抖波形
  const wx=560,wy=70; s+=txt(wx,wy-20,'触点电平（去抖）',{fs:13});
  let d=`M${wx} ${wy+60}`; for(let i=0;i<=300;i++){const tt=i/300*12; let v; if(tt<3)v=0; else if(tt<6)v=(Math.sin(tt*25)>0)?1:0; else v=1; d+=` L${wx+i*1.2} ${wy+60-v*50}`;}
  s+=`<path d="${d}" fill="none" stroke="${css('--s2')}" stroke-width="2"/>`;
  s+=rect(wx+3*30,wy+2,3*30,66,css('--s2'),{op:.12}); s+=txt(wx+90,wy+90,'抖动 1 – 5 ms',{fs:12,a:'start',c:css('--s2')});
  s+=txt(wx+280,wy+90,'稳定，算按下',{fs:12,c:css('--ok')});
  s+=txt(80,270,`正在扫第 ${scanRow+1} 行，一遍扫完不到 1 ms；D 在第 2 行第 3 列`,{fs:13,c:ink3()});
  return s;},
 // 2 USB 轮询
 (t)=>{let s=''; const x0=80,W=840,y=120; const period=W/8; const ph=(t*0.9)%1; const keyX=x0+period*2.35;
  s+=lineS(x0,y,x0+W,y,line(),2); for(let i=0;i<=8;i++){s+=lineS(x0+i*period,y-18,x0+i*period,y+18,ink3(),2); s+=txt(x0+i*period,y+40,i+' ms',{a:'middle',fs:12,mono:1,c:ink3()});}
  s+=txt(x0,60,'电脑每 1 ms 问一次「有按键吗？」（1000 Hz）',{fs:14,c:ink()});
  s+=lineS(keyX,y-60,keyX,y+18,acc(),3); s+=txt(keyX,y-68,'按键在这里确认',{a:'middle',fs:12,c:acc()});
  const nextX=x0+period*3; s+=rect(keyX,y-10,nextX-keyX,20,acc(),{op:.2}); s+=txt((keyX+nextX)/2,y-24,'等 0.65 ms',{a:'middle',fs:12,c:acc()});
  // 主机询问脉冲
  const px=x0+period*((t*2)%8); s+=circ(px,y,7,css('--s2')); s+=txt(px,y-30,'问',{a:'middle',fs:12,c:css('--s2')});
  // 报告
  if(((t*2)%8)>3&&((t*2)%8)<3.6){const k=(((t*2)%8)-3)/0.6; s+=rect(nextX-40+k*0,y+55,120,34,css('--panel'),{s:css('--s2')}); s+=txt(nextX+20,y+77,'8 字节报告: D',{a:'middle',fs:12,mono:1,c:css('--s2')});}
  s+=txt(x0,250,'普通键盘 125 Hz 则每 8 ms 问一次，平均多等 3.5 ms',{fs:13,c:ink3()});
  return s;},
 // 3 操作系统层
 (t)=>{let s=''; const layers=['USB 主控器：中断','HID 驱动：扫描码 → 按键事件','内核输入系统：投递给前台窗口','游戏窗口消息队列 / Raw Input']; const n=layers.length;
  const x0=220,w=560,h=46,y0=250; const k=(t*1.1)%(n+0.8);
  layers.forEach((L,i)=>{const y=y0-i*(h+10); const on=k>=i&&k<i+1; s+=rect(x0,y-h,w,h,on?acc():css('--stage'),{s:on?acc():line()}); s+=txt(x0+16,y-h/2+5,L,{fs:14,c:on?css('--bg'):ink()});});
  const yy=Math.min(k,n-1); s+=circ(x0-30,y0-yy*(h+10)-h/2,9,acc());
  s+=txt(x0+w+20,y0-h/2+5,'↑ 一路向上，不到 1 ms',{fs:13,c:ink3()});
  s+=txt(x0,y0+40,'中断：硬件主动打断 CPU 说「有事」，CPU 才不用一直问',{fs:13,c:ink3()});
  return s;},
 // 4 帧时间线
 (t)=>{let s=''; const x0=80,W=840,y=130,F=6.9,n=6,fw=W/n; const keyF=2.4;
  s+=txt(x0,60,'游戏主循环：每帧开头读一次输入（144 fps，一帧 6.9 ms）',{fs:14,c:ink()});
  for(let i=0;i<n;i++){s+=rect(x0+i*fw+2,y-22,fw-4,44,css('--stage'),{s:line()}); s+=rect(x0+i*fw+2,y-22,18,44,css('--s2'),{op:.5}); s+=txt(x0+i*fw+fw/2,y+5,'更新 → 渲染',{a:'middle',fs:12,c:ink2()}); s+=txt(x0+i*fw+11,y+38,'读',{a:'middle',fs:11,c:css('--s2')});}
  const kx=x0+keyF*fw; s+=lineS(kx,y-60,kx,y+22,acc(),3); s+=txt(kx,y-68,'按键到达（这帧已经读过输入了）',{a:'middle',fs:12,c:acc()});
  const nx=x0+3*fw+2; s+=rect(kx,y-10,nx-kx,20,acc(),{op:.2}); s+=txt((kx+nx)/2,y+70,`等 ${(fw*(3-keyF)/fw*F).toFixed(1)} ms 到下一帧`,{a:'middle',fs:13,c:acc()});
  const px=x0+((t*120)%W); s+=circ(px,y-40,5,ink3());
  s+=txt(x0,250,'帧率越高，这一站等得越短；60 fps 时平均等 8 ms',{fs:13,c:ink3()});
  return s;},
 // 5 命令卡
 (t)=>{let s=''; const x=300,y=60,w=400,h=170; s+=rect(x,y,w,h,css('--panel'),{s:acc(),sw:2,r:8}); s+=txt(x+20,y+32,'命令（约几十字节）',{fs:14,c:ink(),w:700});
  const rows=[['技能槽','D（召唤师技能 2）'],['目标坐标','(8231, 4120)  鼠标所指'],['序号','#1842'],['发送方','你的客户端']]; const k=Math.min(rows.length,Math.floor((t*1.5)%(rows.length+2)));
  rows.slice(0,k).forEach((r,i)=>{s+=txt(x+20,y+66+i*28,r[0],{fs:13,c:ink3()}); s+=txt(x+120,y+66+i*28,r[1],{fs:13,mono:1,c:ink()});});
  s+=txt(x,y+h+40,'包里没有「闪现动画」，也没有「闪现成功」，只有「我想做什么」。字段是推测。',{fs:13,c:ink3()});
  s+=txt(x,y+h+62,'英雄此刻还站在原地。',{fs:13,c:acc(),w:700});
  return s;},
 // 6 封装
 (t)=>{let s=''; const L=[['以太网帧','目的 MAC = 路由器','#8E5BD6'],['IP 头','目的 IP = 服务器','#2A78D6'],['UDP 头','目的端口 5000 – 5500','#1BAF7A'],['游戏命令','技能 D，坐标，序号','#EB6834']]; const k=(t*0.8)%5;
  const cx=500,cy=150; for(let i=0;i<4;i++){const vis=k>=3-i; if(!vis)continue; const pad=i*24; const w=600-pad*2,h=210-pad*2; s+=rect(cx-w/2,cy-h/2,w,h,L[i][2],{op:.15,s:L[i][2]}); s+=txt(cx-w/2+10,cy-h/2+20,L[i][0]+'：'+L[i][1],{fs:13,c:L[i][2],w:700});}
  s+=txt(80,275,'由内向外一层层加头；每台路由器只看 IP 头，只有服务器拆到最里面。',{fs:13,c:ink3()});
  return s;},
 // 7 NAT
 (t)=>{let s=''; const k=(t*0.7)%3; s+=rect(60,70,220,150,css('--stage'),{s:line()}); s+=txt(170,95,'家里（内网）',{a:'middle',fs:13,c:ink3()});
  s+=rect(80,110,180,30,css('--panel'),{s:line()}); s+=txt(170,130,'你的电脑 192.168.1.5:51234',{a:'middle',fs:11,mono:1,c:ink()});
  s+=rect(80,160,180,30,css('--panel'),{s:line()}); s+=txt(170,180,'手机 192.168.1.8',{a:'middle',fs:11,mono:1,c:ink3()});
  s+=rect(360,100,160,90,css('--panel'),{s:acc(),sw:2}); s+=txt(440,125,'路由器',{a:'middle',fs:14,c:ink(),w:700}); s+=txt(440,148,'公网 203.0.113.7',{a:'middle',fs:11,mono:1,c:ink2()});
  s+=txt(440,172,'NAT 表',{a:'middle',fs:11,c:ink3()});
  s+=rect(620,100,320,90,css('--stage'),{s:line()}); s+=txt(780,125,'外面（公网）→ 服务器',{a:'middle',fs:13,c:ink3()});
  const px=k<1?260+k*100:(k<2?520+(k-1)*100:620); s+=circ(px,145,8,acc());
  const lbl=k<1?'来源 192.168.1.5:51234':'来源 203.0.113.7:40001'; s+=txt(px,172,lbl,{a:'middle',fs:11,mono:1,c:acc()});
  if(k>=1){s+=rect(300,230,400,36,css('--panel'),{s:acc()}); s+=txt(500,253,'192.168.1.5:51234  ⇄  203.0.113.7:40001  ⇄  服务器',{a:'middle',fs:12,mono:1,c:ink()});}
  s+=txt(300,290,'记下这一行，回来的包才知道该给哪台设备',{fs:12,c:ink3()});
  return s;},
 // 8 跳
 (t)=>{let s=''; const hops=[[80,200,'你家'],[170,150,'小区'],[260,190,'城域'],[370,120,'省骨干'],[480,170,'出口'],[590,110,'Riot Direct'],[700,160,'机房入口'],[820,130,'服务器']];
  const ms=[0.5,1,2,4,5,4,1.5]; let tot=0; for(let i=0;i<hops.length-1;i++){s+=lineS(hops[i][0],hops[i][1],hops[i+1][0],hops[i+1][1],line(),3); tot+=ms[i]; s+=txt((hops[i][0]+hops[i+1][0])/2,(hops[i][1]+hops[i+1][1])/2-10,'+'+ms[i]+' ms',{a:'middle',fs:11,mono:1,c:ink3()});}
  const k=(t*1.2)%(hops.length-1); const i=Math.floor(k),f=k-i; const px=hops[i][0]+(hops[i+1][0]-hops[i][0])*f, py=hops[i][1]+(hops[i+1][1]-hops[i][1])*f;
  hops.forEach((h,j)=>{s+=circ(h[0],h[1],10,j<=i?acc():css('--panel'),{s:acc(),sw:2}); s+=txt(h[0],h[1]+28,h[2],{a:'middle',fs:12,c:ink2()});});
  s+=circ(px,py,7,css('--s2'));
  s+=txt(80,60,'每跳：收下整个包 → 查路由表 → 从对应的口发出去，排队时再等一会儿',{fs:14,c:ink()});
  s+=txt(80,275,`合计约 ${tot} ms 单程（示意）。光纤里 1000 km 要 5 ms，这是物理下限。`,{fs:13,c:ink3()});
  return s;},
 // 9 服务器 tick
 (t)=>{let s=''; const x0=80,W=840,y=110,T=33,n=5,tw=W/n; s+=txt(x0,30,'服务器每 33 ms 跑一次模拟（约 30 tick/s）',{fs:14,c:ink()});
  s+=lineS(x0,y,x0+W,y,line(),2); for(let i=0;i<=n;i++){s+=lineS(x0+i*tw,y-16,x0+i*tw,y+16,ink3(),3); s+=txt(x0+i*tw,y+36,'tick '+(100+i),{a:'middle',fs:12,mono:1,c:ink3()});}
  const arr=x0+1.4*tw; s+=lineS(arr,y-50,arr,y+16,acc(),3); s+=txt(arr-6,y-40,'你的命令到达',{a:'end',fs:12,c:acc()});
  const opp=x0+1.75*tw; s+=lineS(opp,y-50,opp,y+16,css('--no'),3); s+=txt(opp+6,y-40,'对手的抓取到达',{fs:12,c:css('--no')});
  s+=rect(arr,y-8,x0+2*tw-arr,16,acc(),{op:.2}); s+=txt(x0+2*tw+6,y-16,'两条都等到 tick 102 一起处理',{fs:12,c:ink2()});
  const checks=['冷却好了？','没被晕/压制？','目标 ≤ 400 码？（超了就截短）','落点不在墙里？（在就就近改点）','→ 改写世界状态：英雄到新坐标']; const k=Math.floor((t*1.6)%(checks.length+2));
  checks.forEach((c,i)=>{const on=i<k; s+=txt(x0+40,185+i*22,(on?'☑ ':'☐ ')+c,{fs:13,c:on?css('--ok'):ink3()});});
  s+=txt(x0+520,185,'同一 tick 内先处理谁：推测',{fs:12,c:ink3()});
  s+=txt(x0+520,207,'你屏幕上「已经按下」不算数，',{fs:12,c:ink3()}); s+=txt(x0+520,229,'服务器只认到达时刻。',{fs:12,c:ink3()});
  return s;},
 // 10 广播
 (t)=>{let s=''; const sx=500,sy=150; const k=(t*0.8)%1.6; const cl=[];
  for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI*2/10; const r=90+((i*37)%5)*18; cl.push([sx+Math.cos(a)*r*1.9,sy+Math.sin(a)*r*0.95,r]);}
  cl.forEach((c,i)=>{const dist=c[2]/180; s+=lineS(sx,sy,c[0],c[1],line(),1.5); const f=Math.min(1,k/dist); if(k<1.3){s+=circ(sx+(c[0]-sx)*f,sy+(c[1]-sy)*f,5,css('--s2'));}
   const arrived=k>=dist&&k<1.3; s+=circ(c[0],c[1],13,arrived?css('--ok-bg'):css('--panel'),{s:i===0?acc():line(),sw:i===0?3:1}); s+=txt(c[0],c[1]+4,i===0?'你':'P'+(i+1),{a:'middle',fs:11,c:ink()});});
  s+=rect(sx-60,sy-24,120,48,acc()); s+=txt(sx,sy+5,'服务器',{a:'middle',fs:14,c:css('--bg'),w:700});
  s+=txt(80,290,'同一份状态发给 10 个人，各自的线长短不同（Ping 不同）。观战还要再延迟 3 分钟。',{fs:13,c:ink3()});
  return s;},
 // 11 渲染流水线
 (t)=>{let s=''; const x0=120,W=760,y1=90,y2=160,y3=230,fw=120; const k=(t*60)%fw;
  s+=txt(x0-100,y1+5,'CPU',{fs:13,c:ink()}); s+=txt(x0-100,y2+5,'GPU',{fs:13,c:ink()}); s+=txt(x0-100,y3+5,'交换链',{fs:13,c:ink()});
  for(let i=0;i<6;i++){const x=x0+i*fw-k; const cur=i===3; s+=rect(x,y1-18,fw-6,36,cur?acc():css('--stage'),{s:line()}); s+=txt(x+8,y1+5,cur?'收到新状态 → 组帧':'组帧 '+(i-3),{fs:12,c:cur?css('--bg'):ink2()});
   s+=rect(x+fw*0.6,y2-18,fw-6,36,cur?acc():css('--stage'),{s:line(),op:cur?0.8:1}); s+=txt(x+fw*0.6+8,y2+5,'渲染',{fs:12,c:cur?css('--bg'):ink2()});
   s+=rect(x+fw*1.2,y3-18,fw-6,36,cur?acc():css('--stage'),{s:line(),op:cur?0.6:1}); s+=txt(x+fw*1.2+8,y3+5,'排队等显示',{fs:12,c:cur?css('--bg'):ink2()});}
  s+=txt(x0,40,'三级流水线：这一帧 CPU 在组，上一帧 GPU 在画，再上一帧在队列里等显示器取',{fs:14,c:ink()});
  s+=txt(x0,280,'开垂直同步或帧率远高于刷新率，队列会多堆 1 – 2 帧，每帧 7 ms',{fs:13,c:ink3()});
  return s;},
 // 12 扫描线
 (t)=>{let s=''; const mx=120,my=40,mw=420,mh=236; const f=(t*0.8)%1; const sy=my+f*mh; const heroY=my+mh*0.55;
  s+=rect(mx-8,my-8,mw+16,mh+16,'#222',{r:8}); s+=rect(mx,my,mw,mh,'#0d1f2d',{r:2});
  s+=rect(mx,my,mw,Math.max(0,sy-my),'#17364a',{r:0}); // 已刷新的区域
  s+=lineS(mx,sy,mx+mw,sy,'#fff',2);
  const shown=sy>heroY; s+=circ(mx+mw*0.6,heroY,12,shown?'#f0c040':'#334'); s+=txt(mx+mw*0.6,heroY+42,shown?'新位置已显示':'还画着旧位置',{a:'middle',fs:12,c:shown?'#f0c040':'#889'});
  s+=txt(mx+mw+30,80,'144 Hz：从上到下扫一遍 6.9 ms',{fs:14,c:ink()});
  s+=txt(mx+mw+30,110,'新帧送到时扫描线可能在任何位置，',{fs:13,c:ink2()}); s+=txt(mx+mw+30,132,'要等它扫到英雄所在的那一行。',{fs:13,c:ink2()});
  s+=txt(mx+mw+30,170,'液晶分子翻转再 1 – 5 ms。',{fs:13,c:ink2()});
  s+=txt(mx+mw+30,210,`现在扫到 ${(f*100).toFixed(0)}%`,{fs:13,mono:1,c:ink3()});
  s+=txt(mx+mw+30,250,'到这里，你才「看见」闪现。',{fs:14,c:acc(),w:700});
  return s;},
];
function frame(){ const t=(performance.now()-animStart)/1000; try{$('#detail').innerHTML=ANIM[cur](t)}catch(e){} requestAnimationFrame(frame); }

/* ---------------- 实验 1：延迟预算 ---------------- */
const POLL=[125,500,1000], HZ=[60,144,240,360], TICK=[20,30,64,128];
const SEG=[['键盘扫描+去抖','--s1'],['USB 轮询','--s1'],['操作系统','--s1'],['等下一帧读输入','--s1'],['去程网络','--s2'],['等服务器 tick','--s4'],['回程网络','--s2'],['渲染流水线','--s3'],['显示器扫描+液晶','--s3']];
const L1=['poll','kb','fps','hz','vs','net','ping','tick'];
const L1def={poll:2,kb:0,fps:144,hz:2,vs:0,net:0,ping:20,tick:1};
function lab1(){
  const v={}; L1.forEach(k=>v[k]=+$('#s_'+k).value);
  $('#v_poll').textContent=POLL[v.poll]+' Hz'; $('#v_kb').textContent=v.kb?'蓝牙':'有线'; $('#v_fps').textContent=v.fps+' fps'; $('#v_hz').textContent=HZ[v.hz]+' Hz';
  $('#v_vs').textContent=v.vs?'开':'关'; $('#v_net').textContent=v.net?'Wi-Fi':'有线'; $('#v_ping').textContent=v.ping+' ms'; $('#v_tick').textContent=TICK[v.tick]+' tick/s';
  const seg=[3, 1000/POLL[v.poll]/2+(v.kb?20:0), 0.4, 1000/v.fps/2, v.ping+(v.net?4:0), 1000/TICK[v.tick]/2, v.ping+(v.net?4:0), 1000/v.fps+(v.vs?1000/HZ[v.hz]:0)+2, 1000/HZ[v.hz]/2+3];
  const tot=seg.reduce((a,b)=>a+b,0); let mi=0; seg.forEach((x,i)=>{if(x>seg[mi])mi=i});
  $('#l1total').textContent=fmt(tot,0)+' ms'; $('#l1max').textContent=SEG[mi][0]+' '+fmt(seg[mi],0)+' ms';
  $('#l1local').textContent=fmt(seg[0]+seg[1]+seg[2]+seg[3],1)+' ms'; $('#l1net').textContent=fmt(seg[4]+seg[5]+seg[6],0)+' ms'; $('#l1disp').textContent=fmt(seg[7]+seg[8],1)+' ms';
  let s='',x=0; const W=800; seg.forEach((val,i)=>{const w=val/tot*W; s+=`<rect x="${x}" y="20" width="${Math.max(w-1,0.5)}" height="50" fill="${css(SEG[i][1])}" opacity="${0.55+0.45*((i%2)?1:0.6)}"/>`; if(w>40) s+=`<text x="${x+w/2}" y="50" text-anchor="middle" font-size="13" fill="#fff" font-weight="700">${fmt(val,0)}</text>`; x+=w;});
  s+=`<text x="0" y="100" font-size="12" fill="${ink3()}">0 ms</text><text x="800" y="100" text-anchor="end" font-size="12" fill="${ink3()}">${fmt(tot,0)} ms</text>`;
  $('#budget').innerHTML=s;
  $('#l1legend').innerHTML=SEG.map((g,i)=>`<span><i style="background:${css(g[1])}"></i>${g[0]} ${fmt(seg[i],1)}</span>`).join('');
  const kbgain=(1000/125/2)-(1000/1000/2);
  $('#l1note').innerHTML=`把键盘从 125 Hz 换到 1000 Hz 只省 ${fmt(kbgain,1)} ms；Ping 从 60 降到 20 省 80 ms；tick 从 30 换到 128 省 ${fmt(1000/30/2-1000/128/2,0)} ms。谁在决定手感，一目了然。${tagH.sim}`;
}
L1.forEach(k=>$('#s_'+k).addEventListener('input',lab1));
$('#l1reset').addEventListener('click',()=>{L1.forEach(k=>$('#s_'+k).value=L1def[k]);lab1()});

/* ---------------- 实验 2：丢包抖动 ---------------- */
let proto='udp';
$('#proto').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{proto=b.dataset.v;$('#proto').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));lab2()}));
['loss','jit','ping2'].forEach(k=>$('#s_'+k).addEventListener('input',lab2));
$('#l2go').addEventListener('click',()=>{seed=Math.floor(Math.random()*1e9);lab2()});
let seed=12345; function rnd(){seed=(seed*1664525+1013904223)%4294967296; return seed/4294967296}
function lab2(){
  const loss=+$('#s_loss').value, jit=+$('#s_jit').value, ping=+$('#s_ping2').value;
  $('#v_loss').textContent=loss+' %'; $('#v_jit').textContent='±'+jit+' ms'; $('#v_ping2').textContent=ping+' ms';
  const s0=seed; const N=20, gap=50; const pk=[];
  for(let i=0;i<N;i++){const send=i*gap; const d1=ping+(rnd()*2-1)*jit, d2=ping+(rnd()*2-1)*jit; const lost=rnd()*100<loss; pk.push({send,d1:Math.max(1,d1),d2:Math.max(1,d2),lost});}
  // 生效时刻
  let eff=[]; if(proto==='udp'){pk.forEach(p=>eff.push(p.lost?null:p.send+p.d1+p.d2));}
  else{ // 简化 TCP：丢的包在 RTO（约 1 RTT + 20ms）后重传；后续包必须等它
    let gate=0; pk.forEach((p,i)=>{let arr=p.send+p.d1; if(p.lost){arr=p.send+2*ping+20+p.d1; p.retx=arr;} gate=Math.max(gate,arr); eff.push(gate+p.d2); p.arrive=gate;}); }
  const c=$('#c2'), g=c.getContext('2d'); const W=c.width,H=c.height; g.clearRect(0,0,W,H);
  const tmax=N*gap+4*ping+200; const X=t=>60+t/tmax*(W-80); const yC=60,yS=H-60;
  g.fillStyle=ink3(); g.font='13px sans-serif'; g.fillText('你的电脑',8,yC+4); g.fillText('服务器',8,yS+4);
  g.strokeStyle=line(); g.lineWidth=1; g.beginPath(); g.moveTo(60,yC);g.lineTo(W-20,yC);g.moveTo(60,yS);g.lineTo(W-20,yS);g.stroke();
  let lostN=0, worst=0, sum=0, cnt=0;
  pk.forEach((p,i)=>{ const x0=X(p.send); g.lineWidth=1.5;
    if(p.lost){lostN++; g.strokeStyle=css('--no'); g.setLineDash([4,4]); g.beginPath(); g.moveTo(x0,yC); g.lineTo(X(p.send+p.d1*0.6),yC+(yS-yC)*0.6); g.stroke(); g.setLineDash([]);
      if(proto==='tcp'){ g.strokeStyle=css('--s5'); g.beginPath(); g.moveTo(X(p.send+2*ping+20),yC); g.lineTo(X(p.retx),yS); g.stroke(); } }
    else { g.strokeStyle=css('--s2'); g.beginPath(); g.moveTo(x0,yC); g.lineTo(X(p.send+p.d1),yS); g.stroke(); }
    if(eff[i]!=null){ const xs=proto==='tcp'?X(p.arrive):X(p.send+p.d1); g.strokeStyle=css('--ok'); g.beginPath(); g.moveTo(xs,yS); g.lineTo(X(eff[i]),yC); g.stroke();
      const lat=eff[i]-p.send; worst=Math.max(worst,lat); sum+=lat; cnt++; g.fillStyle=lat>3*ping?css('--no'):ink2(); g.font='11px monospace'; g.fillText(fmt(lat,0),X(eff[i])-8,yC-8); }
    g.fillStyle=acc(); g.beginPath(); g.arc(x0,yC,3,0,7); g.fill();
  });
  g.fillStyle=ink3(); g.font='12px sans-serif'; g.fillText('橙点：按下 D   蓝线：命令去程   绿线：状态回程   红虚线：丢了'+(proto==='tcp'?'   黄线：重传':''),60,H-20);
  g.fillText('数字：这次按键到生效的毫秒数',60,yC-30);
  $('#l2worst').textContent=fmt(worst,0)+' ms'; $('#l2avg').textContent=cnt?fmt(sum/cnt,0)+' ms':'—'; $('#l2lost').textContent=lostN+' / 20';
  seed=s0;
}

/* ---------------- 实验 3：谁先闪 ---------------- */
['pa','pb','lead','tick3'].forEach(k=>$('#s_'+k).addEventListener('input',lab3));
function lab3(){
  const pa=+$('#s_pa').value,pb=+$('#s_pb').value,lead=+$('#s_lead').value,T=1000/TICK[+$('#s_tick3').value];
  $('#v_pa').textContent=pa+' ms'; $('#v_pb').textContent=pb+' ms'; $('#v_lead').textContent=(lead>=0?'A 早 ':'B 早 ')+Math.abs(lead)+' ms'; $('#v_tick3').textContent=TICK[+$('#s_tick3').value]+' tick/s';
  const tA=lead>=0?0:-lead, tB=lead>=0?lead:0; const arrA=tA+pa, arrB=tB+pb; const off=7; // tick 相位固定
  const tickOf=x=>Math.ceil((x-off)/T); const kA=tickOf(arrA),kB=tickOf(arrB); const procA=off+kA*T, procB=off+kB*T;
  const W=900,x0=120,xw=740,tmax=Math.max(procA+pa,procB+pb)+30; const X=t=>x0+t/tmax*xw; const yA=60,yS=150,yB=240;
  let s=''; s+=txt(20,yA+5,'A 的电脑',{fs:13,c:ink()}); s+=txt(20,yS+5,'服务器',{fs:13,c:ink()}); s+=txt(20,yB+5,'B 的电脑',{fs:13,c:ink()});
  [yA,yS,yB].forEach(y=>s+=lineS(x0,y,x0+xw,y,line(),2));
  for(let k=0;off+k*T<tmax;k++){const x=X(off+k*T); s+=lineS(x,yS-12,x,yS+12,ink3(),2); s+=txt(x,yS+28,'t'+k,{a:'middle',fs:10,mono:1,c:ink3()});}
  s+=lineS(X(tA),yA,X(arrA),yS,css('--s2'),2.5); s+=lineS(X(tB),yB,X(arrB),yS,css('--s1'),2.5);
  s+=circ(X(tA),yA,6,css('--s2')); s+=txt(X(tA),yA-14,'A 按下 D',{a:'middle',fs:12,c:css('--s2')});
  s+=circ(X(tB),yB,6,css('--s1')); s+=txt(X(tB),yB+26,'B 按下 D',{a:'middle',fs:12,c:css('--s1')});
  s+=circ(X(arrA),yS,5,css('--s2')); s+=circ(X(arrB),yS,5,css('--s1'));
  s+=rect(X(arrA),yS-5,X(procA)-X(arrA),10,css('--s2'),{op:.25}); s+=rect(X(arrB),yS-5,X(procB)-X(arrB),10,css('--s1'),{op:.25});
  s+=lineS(X(procA),yS,X(procA+pa),yA,css('--s2'),2.5,{dash:'5 4'}); s+=lineS(X(procB),yS,X(procB+pb),yB,css('--s1'),2.5,{dash:'5 4'});
  s+=txt(X(procA+pa),yA-14,'A 看到自己闪',{a:'middle',fs:11,c:css('--s2')}); s+=txt(X(procB+pb),yB+26,'B 看到自己闪',{a:'middle',fs:11,c:css('--s1')});
  $('#race').innerHTML=s;
  let v,bad=false;
  if(kA<kB) v=`<b>A 先。</b> A 的命令落在 tick ${kA}，B 的落在 tick ${kB}。`;
  else if(kB<kA){ v=`<b>B 先。</b> B 的命令落在 tick ${kB}，A 的落在 tick ${kA}。`; if(lead>0){v+=` A 明明早按了 ${lead} ms，但 Ping 高，到得晚。`; bad=true;} }
  else { v=`<b>同一个 tick（tick ${kA}）。</b> 谁先由服务器那一 tick 内的处理顺序决定，本页不知道，Riot 也没说。${tagH.guess}`; }
  v+=` 服务器只认到达时刻：A ${fmt(arrA,0)} ms，B ${fmt(arrB,0)} ms。${tagH.sim}`;
  $('#l3v').innerHTML=v; $('#l3v').classList.toggle('bad',bad);
}

/* ---------------- 其他路线图 ---------------- */
function routes(){
  const W=900,x0=200,xw=660,tmax=140; const X=t=>x0+t/tmax*xw; let s='';
  const rows=[['服务器权威（LoL）',[[0,'按 D'],[65,'看到闪现']],[[0,65,css('--s4')]]],['客户端预测（射击游戏）',[[0,'按 D'],[8,'先画出来'],[65,'服务器结果回来，对得上就不管']],[[0,8,css('--s3')],[8,65,css('--s3')+'55']]],['锁步（RTS）',[[0,'按 D'],[100,'所有人输入到齐才执行']],[[0,100,css('--s1')]]]];
  rows.forEach((r,i)=>{const y=50+i*70; s+=txt(x0-12,y+5,r[0],{a:'end',fs:13,c:ink()}); s+=lineS(x0,y,x0+xw,y,line(),2);
    r[2].forEach(b=>s+=rect(X(b[0]),y-9,X(b[1])-X(b[0]),18,b[2]));
    r[1].forEach((m,j)=>{s+=lineS(X(m[0]),y-16,X(m[0]),y+16,ink2(),2); s+=txt(X(m[0])+4,y-20,m[1],{fs:11,c:ink2()});});});
  for(let t=0;t<=tmax;t+=20) s+=txt(X(t),225,t+' ms',{a:'middle',fs:10,mono:1,c:ink3()});
  $('#routesSvg').innerHTML=s;
}

/* ---------------- 启动 ---------------- */
buildMap(); buildStepBtns();
try{ if(/[?&]flat=1/.test(location.search)) throw new Error('flat'); stage=mountStage($('#view3d')); window.__flash=stage; }
catch(e){ console.warn('三维没开起来，改用平面路线图：',e.message); stage=null; $('#view3d').hidden=true; $('.vbtn').hidden=true; $('#map').removeAttribute('hidden'); }
 go(0); requestAnimationFrame(frame); lab1(); lab2(); lab3(); routes();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{buildMap();go(cur);lab1();lab2();lab3();routes()});
