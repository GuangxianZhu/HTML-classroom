// 十步：文字、控件、画面。数字都从 core.js 算，不在文案里写死
import { phoneSheet } from '../../../手机抽屉/sheet.js';
import { Stage } from './stage.js';
import * as C from './core.js';
import { PARTS, BLOCKS, SRC } from './parts.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], qs = new URLSearchParams(location.search), still = qs.has('still'), body = $('#body');
const tag = (s) => `<span class="tag">${s}</span>`, pct = (v) => v >= .0995 ? Math.round(v * 100) + '%' : v >= .001 ? (v * 100).toFixed(1) + '%' : '几乎 0', names = Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, p.n])), of = (b) => Object.keys(PARTS).filter((k) => PARTS[k].b === b);
const S = new Stage($('#gl'), $('#stage'), still, qs.has('lite')); let cur = 0, live = null, tags = true, tour = null; const base = { hide: [], cut: 1, exp: 0, skin: 0, light: 1 };
const row = (id, list, on) => `<div class="row" id="${id}">${list.map(([k, n]) => `<button data-k="${k}" aria-pressed="${k === on}">${n}</button>`).join('')}</div>`;
const pick = (id, fn) => $$(`#${id} button`).forEach((b) => { b.onclick = () => { $$(`#${id} button`).forEach((x) => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.k); }; });
const slide = (id, name, a, b, v, st) => `<label class="s" for="${id}">${name}<output id="${id}o"></output></label><input type="range" id="${id}" min="${a}" max="${b}" step="${st}" value="${v}">`;
const bind = (id, fn) => { const e = $('#' + id); e.oninput = () => fn(+e.value); e.oninput(); };
const cap = (h) => { const e = $('#cap'); e.hidden = !h; if (h && e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } if (!h) e.dataset.h = ''; };
const cvs = (id, h) => { const c = $('#' + id), k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth || 340; c.width = w * k; c.height = h * k; c.style.height = h + 'px'; const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.font = '13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'; return [x, w, h]; };
const n = C.N, D = C.FOC, MX = C.W[0] - C.GAP;
const TOUR = [['锡滴被打中', '变成一小团等离子体，往四面八方发光'], ['收集镜', '把往后跑的光收回来，聚向一个点'], ['中间焦点', '光从这个小孔进扫描机'], ['场镜', '几百片小镜子把光切碎、叠匀'], ['瞳镜', '决定光从哪几个角度照'], ['中继镜', '光擦着镜面，折向上面的掩模'], ['掩模', '照到图案上：有线的地方暗，没线的地方亮'], ['投影镜 1', '带着图案往下走'], ['投影镜 2', '开始一点点缩小'], ['投影镜 3', '接着折返'], ['投影镜 4', '接着折返'], ['投影镜 5', '把光散开，铺满下一面大镜子'], ['投影镜 6', '最大的一面，把光猛地收到一点'], ['晶圆', '图案缩小 4 倍，印上去了']];
const REFL = [0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 11];

const STEPS = [
  { nav: '整机', title: '一台机器，只为送一束光', cam: [[1.2, 2.6, 12.2], [1.75, 1.35, 0]], look: { skin: 1, cut: 0, light: 1 }, tags: [],
    html: () => `<p>楼上楼下加起来，<b>8 大块，${Object.keys(PARTS).length} 个关键部件</b>，全都围着一件事转：<b>造出一束 EUV 光，送到晶圆上，路上别丢、别偏</b>。</p>
      <div class="row"><button id="tour" aria-pressed="false">▶ 跟着光走一遍</button><button id="open">脱掉外罩</button></div>
      <p>EUV 是波长 ${n.lambda} 纳米的光，肉眼看不见，画面里用紫色表示。橙色是激光，也看不见。</p>
      <h3>8 大块</h3><p class="sm">点一块，只亮这一块。再点一次恢复。分块是按功能归的，官方没有统一数法。</p><div class="blk">${BLOCKS.map(([k, t, c]) => `<button data-b="${k}" style="--c:${c}" aria-pressed="false">${t}<small>${of(k).length} 个</small></button>`).join('')}</div>
      <p class="sm">拖动转着看，双指或滚轮缩放，点零件看它是干什么的。左下角可以剖开、拆开。</p>`,
    init() {
      $('#open').onclick = () => { S.look({ ...base }); setTags(['laser', 'collector', 'field', 'mask', 'mirrors', 'wstage', 'whandler']); S.view([1.7, 2.4, 11], [1.75, 1.2, 0]); sync(); };
      $('#tour').onclick = () => tour === null ? startTour() : stopTour();
      $$('.blk button').forEach((b) => { b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; $$('.blk button').forEach((x) => x.setAttribute('aria-pressed', x === b && on)); stopTour(); S.look({ ...base, focus: on ? of(b.dataset.b) : null, light: on ? .5 : 1, cut: b.dataset.b === 'vac' && on ? 0 : 1 }); setTags(on ? of(b.dataset.b) : ['laser', 'collector', 'field', 'mask', 'mirrors', 'wstage', 'whandler']); S.view([1.7, 2.4, 11], [1.75, 1.2, 0]); sync(); }; });
    }, tick(dt) { if (tour === null) return; tour += dt; const per = 2.6, N = TOUR.length - 1, i = Math.min(N, Math.floor(tour / per)), u = Math.min(1, (tour - i * per) / per), x = Math.min(N, i + (u < .5 ? 0 : (u - .5) * 2)); S.tourAt(Math.max(.001, x)); const j = Math.min(N, Math.floor(x + .02)), e = C.left(n.refl, REFL[j]); cap(`<b>${j + 1} / ${N + 1}　${TOUR[j][0]}</b>${TOUR[j][1]}${j ? `　还剩 ${pct(e)}` : ''}`); if (tour > per * N + 4) stopTour(); }, leave() { stopTour(true); } },

  { nav: '1 打锡滴', title: '光是打锡滴打出来的', cam: [[-.05, 1.02, 1.55], [-.17, .90, 0]], look: { hide: ['skin', 'floor'], focus: ['dropgen', 'collector', 'catcher', 'beam', 'hydrogen'] }, tags: ['dropgen', 'collector', 'catcher'], slow: 1,
    html: () => `<p>没有灯泡能发 EUV。办法是：<b>用激光打一颗飞着的锡滴，锡烧成等离子体，就发出这种光</b>。</p>
      <p>一颗锡滴挨两下：第一下轻轻打，把它<b>拍成薄饼</b>；第二下狠狠打，薄饼整个烧起来。先拍扁，是因为饼的面积大，激光能打到更多的锡。${tag('资料')}</p>
      ${row('tin', [['go', '▶ 连续放'], ['.18', '飞来'], ['.41', '第一下'], ['.585', '拍扁了'], ['.64', '第二下']], 'go')}
      <div class="box"><p>每秒 <b>${n.rate / 10000} 万颗</b>，每颗直径约 ${n.dropUm} 微米，一根头发的三分之一粗，飞得有每秒 ${n.dropV} 米。${tag('资料')}</p><p>算一下：两颗之间隔 ${C.dropGapUs} 微秒，在空中只差 <b>${C.dropGapMM.toFixed(1)} 毫米</b>。激光要在这个节奏里，一颗不漏地打中两次。</p></div>
      <p>这也是光源最难的地方。专利里举过一个例子：40 千瓦的激光，换来 ${n.powerIF} 瓦 EUV，99% 以上变成了热。${tag('资料')}</p>
      <p class="sm">画面里锡滴放大了几百倍，动作放慢了几十万倍。真的那一串，肉眼看就是一根细线。</p>`,
    init() { pick('tin', (k) => { S.tin.on = k === 'go'; if (k !== 'go') S.tin.u = +k; }); },
    tick() { const u = S.tin.u; cap(u < .36 ? '<b>锡滴飞过来</b>激光等着它到位' : u < .44 ? '<b>第一下：预脉冲</b>很弱，只负责拍扁' : u < .60 ? '<b>变成一张薄饼</b>' : u < .70 ? '<b>第二下：主脉冲</b>锡烧成等离子体，EUV 亮了' : '<b>等下一颗</b>碎锡被氢气带走'); } },

  { nav: '2 收集镜', title: '一只大碗，把光收成一点', cam: [[.75, 1.75, 3.6], [.18, 1.28, 0]], look: { hide: ['skin', 'floor'], focus: ['collector', 'chamber', 'hydrogen', 'beam', 'catcher', 'dropgen'] }, tags: ['collector', 'hydrogen', 'chamber'],
    html: () => `<p>锡滴发光是朝四面八方的。<b>收集镜把打到它身上的光，全部送到右上方的一个小孔</b>，这个孔叫中间焦点。孔的左边是光源，右边是扫描机。</p>
      <p>能做到这一点，靠的是形状。它是椭球的一截，椭球有两个焦点：<b>从一个焦点出发的光，怎么反射都会到另一个焦点</b>。锡滴就在第一个焦点上挨打。</p>
      ${slide('off', '锡滴打歪了多少', 0, 4, 0, .1)}<canvas class="c" id="spot"></canvas><p id="spotT"></p>
      <h3>为什么要吹氢气</h3><p>每一次爆炸都会溅锡。锡糊在镜子上，反射率马上往下掉。氢气和锡结合成气体，被泵抽走，镜子边工作边自己洗。${tag('通识')}</p>
      <p class="sm">光斑是按模型里的椭球逐条追出来的 ${tag('估算')}，真机尺寸不同，放大倍数会变。</p>`,
    init() { bind('off', (v) => { $('#offo').value = v.toFixed(1) + ' 毫米'; const t = S.collectorRays(v), [x, w, h] = cvs('spot', 150), k = 3.2, R = 4, cx = w / 2, cy = h / 2 + 6; let inn = 0; x.fillStyle = '#93a6b0'; x.fillText('在中间焦点看到的光斑', 10, 20); x.strokeStyle = '#7d8f99'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R * k, 0, 7); x.stroke(); x.fillStyle = '#b79cff'; for (const r of t) { const d = C.sub(r.hit, C.IF), a = C.dot(d, C.NX) * 1000, b = d[2] * 1000; if (Math.hypot(a, b) <= R) inn++; x.beginPath(); x.arc(cx + b * k, cy - a * k, 2.6, 0, 7); x.fill(); } const m = C.missMM(v); $('#spotT').innerHTML = v < .05 ? '<b>正中焦点</b>：所有光线穿过同一个点。' : `歪 ${v.toFixed(1)} 毫米，光斑平均跑开 <b>${m.toFixed(0)} 毫米</b>，被放大了 ${(m / v).toFixed(1)} 倍。能穿过小孔（模型里半径 ${R} 毫米）的只剩 <b>${pct(inn / t.length)}</b>。`; }); }, leave() { S.setRays(null); } },

  { nav: '3 照明', title: '先切碎，再叠匀', cam: [[3.35, 3.55, 3.0], [1.80, 2.18, 0]], look: { hide: ['skin', 'floor', 'mchuck', 'mstage', 'mhandler', 'mframe'], focus: ['field', 'pupil', 'relay', 'mask'] }, tags: ['field', 'pupil', 'relay', 'mask'], light: .35,
    html: () => `<p>光进来时中间亮、边上暗，直接用，芯片的线就会有粗有细。照明部分用三面镜子把它理顺。</p>
      <p><b>场镜管“匀”。</b>几百片小镜子，每片切走一小块光，再各自铺满同一条狭缝。亮的块和暗的块叠在一起，就平均了。${tag('通识')}</p>
      <p><b>瞳镜管“角度”。</b>场镜的小镜片能转向，光送到瞳镜的哪几片，掩模就从哪几个方向被照亮。换一种图案，就换一种排法：</p>
      ${row('sh', Object.entries(C.SHAPES).map(([k, v]) => [k, v.name]), 'ring')}<div class="box"><p id="shT"></p></div>${row('shv', [['a', '全貌'], ['p', '凑近瞳镜'], ['f', '凑近场镜']], 'a')}
      <p><b>中继镜管“拐弯”。</b>光几乎擦着它过去，再往上照到掩模。擦着走，反射得更多。${tag('通识')}</p>
      <p class="sm">瞳镜上亮着的是用到的小镜片。细线是抽出来的 26 条光路。模型里小镜片的片数比真机少。${tag('示意')}</p>`,
    init() { const f = (k) => { S.shape(k); $('#shT').innerHTML = `<b>${C.SHAPES[k].name}</b>：${C.SHAPES[k].use}。`; }; pick('sh', f); f('ring'); pick('shv', (k) => S.view(...{ a: STEPS[3].cam, p: [[2.02, 2.52, .85], [1.47, 1.52, 0]], f: [[.95, 1.35, 1.5], [1.82, 2.55, 0]] }[k])); }, leave() { S.shape(null); } },

  { nav: '4 掩模', title: '底片是一面镜子', cam: [[2.72, 2.72, 1.25], [2.46, 3.20, 0]], look: { hide: ['skin', 'floor', 'mframe'], focus: ['mask', 'pellicle', 'mchuck', 'mstage', 'mhandler', 'relay'] }, tags: ['mask', 'pellicle', 'mchuck', 'mstage', 'relay'], light: .8, scan: .35,
    html: () => `<p>掩模是电路的底片，图案是真实的 ${n.mag} 倍大。玻璃会把 EUV 吃光，所以它<b>不能像幻灯片那样透光，只能做成镜子</b>：没线的地方反光，有线的地方盖一层吸光的材料。</p>
      <p>既然是反射，进来的光和出去的光就得错开，不然会撞在一起。所以光是<b>斜着大约 6 度</b>照上去的。${tag('资料')}</p>
      <p>光只有一条弯弯的细缝，盖不住整张图。<b>掩模台带着它来回扫</b>，像复印机那样一条一条过。画面里它正在动。</p>
      <h3>保护膜和吸盘</h3><p>保护膜离图案有几毫米。灰落在膜上，离焦点远，印出来是虚的，看不见；要是落在图案上，每颗芯片都有同一个毛病。${tag('通识')}</p><p>吸盘用静电。真空里没有大气压，靠抽气的吸盘在这里吸不住东西。${tag('通识')}</p>` },

  { nav: '5 投影镜', title: '六面镜子接力，缩小 4 倍', cam: [[3.45, 2.45, 3.9], [3.12, 2.28, 0]], look: { hide: ['skin', 'floor'], focus: ['mirrors', 'actuators', 'msensor', 'mframe', 'mask', 'encoder'] }, tags: ['mirrors', 'actuators', 'msensor', 'mframe', 'mask'], light: 1,
    html: () => `<p>图案从掩模出发，在六面镜子之间折返，每次都修一点误差，最后<b>缩小 ${n.mag} 倍，印到晶圆上</b>。最大的一面在最后，它把光从很宽的角度收到一点，角度越大，线能印得越细。</p>
      <h3>镜子有多平</h3><p>把一面镜子放大到德国那么大，最高的起伏只有 0.1 毫米。${tag('资料')}<span class="sm">另一家的公开网页写的是 1 毫米，反正都平得离谱。</span></p>
      <h3>最心疼的一件事：光在一路丢</h3><p>镜子上镀了约一百层膜，最好也只能反射 ${n.refl * 100}%。从收集镜到晶圆，光一共反射 ${n.bounces} 次。</p>
      ${slide('re', '每次能反射多少', 60, 72, 70, 1)}<div class="bars" id="bars"></div><p id="barT"></p><p class="sm">每次都按同一个数算 ${tag('估算')}。中继镜是擦着反射，真机这一面会高一些。</p>`,
    init() { bind('re', (v) => { const r = v / 100, nm = ['收集镜', '场镜', '瞳镜', '中继镜', '掩模', '投影 1', '投影 2', '投影 3', '投影 4', '投影 5', '投影 6'], last = C.left(r, n.bounces); $('#reo').value = v + '%'; $('#bars').innerHTML = nm.map((k, i) => `<div>${k}<i style="width:${C.left(r, i + 1) * 100}%"></i><u>${pct(C.left(r, i + 1))}</u></div>`).join(''); $('#barT').innerHTML = `最后剩 <b>${pct(last)}</b>。${v === 70 ? '每次只丢三成，丢 11 次就只剩五十分之一。所以光源要那么猛。' : `和 70% 比，晶圆上的光${last > C.left(.7, 11) ? '多' : '少'}了 <b>${Math.round(Math.abs(last / C.left(.7, 11) - 1) * 100)}%</b>。一面镜子只差 ${Math.abs(v - 70)} 个百分点，乘 11 次就差这么多。`}`; }); } },

  { nav: '6 晶圆台', title: '两张台子，一张曝光一张测量', cam: [[3.25, 2.55, 3.1], [3.12, 1.30, 0]], look: { hide: ['skin', 'floor', 'mframe', 'mirrors', 'actuators', 'msensor', 'mask', 'pellicle', 'mchuck', 'mstage', 'mhandler', 'field', 'pupil', 'relay'], focus: ['wstage', 'maglev', 'wchuck', 'encoder', 'align', 'level', 'whandler'] }, tags: ['wstage', 'maglev', 'wchuck', 'whandler', 'encoder'], light: .6, scan: .5,
    html: () => `<p>右边的台子在曝光，左边的在量下一片。<b>右边曝完，两张台子一换，马上接着干</b>，测量不占曝光的时间。</p>
      ${row('sc', [['slow', '一格一格看'], ['fast', '快进'], ['stop', '停'], ['swap', '⇄ 换台子']], 'slow')}<div class="box"><p class="big" id="fN"></p><p id="fT"></p></div>
      <p>每一格最大 ${n.field[0]} × ${n.field[1]} 毫米，一片晶圆要印近 100 格。每格都是：先走位，再匀速扫过那条光缝。</p>
      <h3>两张台子对着跑</h3><p>掩模的图案大 ${n.mag} 倍，所以<b>晶圆走 1 毫米，掩模同时反方向走 ${n.mag} 毫米</b>。晶圆台加速到 ${n.waferG} g，掩模台约 ${n.maskG} g。战斗机飞行员最多扛 9 g。两边步调差一点点，图就糊了。${tag('资料')}</p>
      <h3>为什么要浮起来</h3><p>台子下面全是磁铁，线圈通电就把它托起来推着走。不碰到任何东西，就没有摩擦，也不掉粉末。</p>`,
    init() { S.scan.t = 0; S.scan.on = true; pick('sc', (k) => { if (k === 'swap') { S.scan.on = false; S.scan.t = 0; S.meas.t = 0; S.meas.on = false; S.to.swap = S.to.swap ? 0 : 1; } else { if (S.scan.t > 95.9) S.scan.t = 0; S.scan.on = k !== 'stop'; S.scan.speed = k === 'fast' ? 9 : .5; } }); },
    tick() { const q = S.q, sw = Math.abs(S.k.swap - S.to.swap) > .001; $('#fN').textContent = sw ? '换台子中' : `第 ${q.i + 1} / ${C.FIELDS.length} 格`; $('#fT').textContent = sw ? '两张台子互相绕开，换到对方的位置' : q.scan ? `扫描中：晶圆走了 ${Math.round(q.k * n.field[1])} 毫米，掩模反方向走了 ${Math.round(q.k * n.field[1]) * n.mag} 毫米` : '走位：挪到下一格'; if (!sw && S.to.swap !== S._sw) { S._sw = S.to.swap; S._fp = null; S.mapPaint(); if ($('#sc [data-k=swap]')?.getAttribute('aria-pressed') === 'true') $('#sc [data-k=slow]').click(); } } },

  { nav: '7 测量', title: '先量准，再曝光', cam: [[MX + .25, 1.95, 1.75], [MX, 1.42, 0]], look: { hide: ['skin', 'floor', 'mframe', 'mirrors', 'actuators', 'msensor', 'mask', 'pellicle', 'mchuck', 'mstage', 'mhandler', 'field', 'pupil', 'relay'], focus: ['wstage', 'wchuck', 'encoder', 'align', 'level', 'maglev'] }, tags: ['align', 'level', 'encoder', 'wchuck'], light: .5,
    html: () => `<p>三种传感器，各回答一个问题：</p><p><b>对准传感器：上一层在哪？</b>芯片有几十层，它找上一层留下的记号，算出这一片平移、转角、伸缩了多少。</p><p><b>高度传感器：这里高还是低？</b>橙色光斜着打到晶圆，高一点低一点，反射光落的位置就不同。画面里正在一行一行量，红的高，蓝的低。</p><p><b>位置传感器：台子现在在哪？</b>四个读头看着上方的光栅板，每秒量约 ${n.sense / 10000} 万次。${tag('资料')}</p>
      <h3>为什么非量高度不可</h3><p>光只在很薄的一层里是清楚的，大约 <b>${Math.round(C.depthOfFocus)} 纳米厚</b> ${tag('估算')}。晶圆看着平，放大了看也有坡。</p>${row('hz', [['off', '不量，直接曝'], ['on', '量完，跟着调高度']], 'off')}<canvas class="c" id="hc"></canvas><p id="hT"></p><p class="sm">晶圆的起伏是编的一条线，用来说明道理。${tag('示意')}</p>`,
    init() { const f = (k) => { const [x, w, h] = cvs('hc', 170), nmPx = .30, mid = 92, hh = (i) => 95 * Math.sin(i / w * 5.2 + .5) + 38 * Math.sin(i / w * 13), half = C.depthOfFocus / 2; let ok = 0; x.fillStyle = '#93a6b0'; x.fillText('紫色带子 = 光清楚的那一层', 10, 20); const bw = w / 8; for (let s = 0; s < 8; s++) { const m = s * bw + bw / 2, a = k === 'on' ? hh(m) : 0, sl = k === 'on' ? (hh(m + bw / 2) - hh(m - bw / 2)) / bw : 0; x.fillStyle = '#8f6bff55'; x.beginPath(); const L = s * bw + 1, R = L + bw - 2, y = (i, o) => mid - (a + sl * (i - m) + o) * nmPx; x.moveTo(L, y(L, half)); x.lineTo(R, y(R, half)); x.lineTo(R, y(R, -half)); x.lineTo(L, y(L, -half)); x.fill(); } x.lineWidth = 3; for (let i = 0; i < w; i += 2) { const s = Math.floor(i / bw), m = s * bw + bw / 2, a = k === 'on' ? hh(m) + (hh(m + bw / 2) - hh(m - bw / 2)) / bw * (i - m) : 0, good = Math.abs(hh(i) - a) < half; ok += good ? 2 : 0; x.strokeStyle = good ? '#9be08a' : '#ff6b5e'; x.beginPath(); x.moveTo(i, mid - hh(i) * nmPx); x.lineTo(i + 2.5, mid - hh(i + 2.5) * nmPx); x.stroke(); } x.fillStyle = '#9be08a'; x.fillText('绿 = 清楚', 10, h - 10); x.fillStyle = '#ff6b5e'; x.fillText('红 = 糊了', 90, h - 10); $('#hT').innerHTML = k === 'on' ? `台子一边扫一边升降、歪头，让晶圆始终待在带子里。清楚的部分：<b>${Math.round(ok / w * 100)}%</b>。` : `台子高度不变，晶圆高的地方、低的地方都跑出了带子。清楚的部分只有 <b>${Math.round(ok / w * 100)}%</b>。`; }; pick('hz', f); f('off'); S.meas.t = 0; S.meas.on = true; }, tick() { if (S.meas.t >= 1 && !S.meas.on) { S._mw = (S._mw || 0) + 1; if (S._mw > 240) { S._mw = 0; S.meas.t = 0; S.meas.on = true; } } }, leave() { S.meas.on = false; S.meas.t = 0; } },

  { nav: '8 真空和控制', title: '剩下的都在伺候这束光', cam: [[-1.6, 3.6, 10.6], [1.75, 1.35, 0]], look: { hide: ['skin'], focus: ['chamber', 'hydrogen', 'computer', 'isolation', 'cooling', 'floor', 'laser', 'beam'], cut: 1, light: .8 }, tags: ['chamber', 'hydrogen', 'computer', 'isolation', 'cooling'],
    html: () => `<p>EUV 什么都能把它吃掉，<b>连空气也不行</b>。所以整条光路都关在真空腔里。可是腔里又要吹氢气清锡，这不矛盾吗？自己拧一下：</p>
      ${row('gas', [['air', '空气'], ['h2', '氢气']], 'air')}${slide('pa', '腔里的气压', 0, 5, 5, .1)}<div class="box"><p class="big" id="gN"></p><p id="gT"></p></div>
      <p class="sm">按光走 ${C.PATHLEN} 米、吸收截面取大概的量级算 ${tag('估算')}。</p>
      <h3>热：水一直在转</h3><p>光丢掉的那些，全变成了镜子和台子的热。热了就胀，胀一点就对不准，所以恒温水到处流。</p>
      <h3>抖：底座浮着</h3><p>地面一直在轻轻抖。底座下面垫着减振器，把地面和机器隔开。${tag('通识')}</p>
      <h3>算：几柜子计算机</h3><p>台子怎么走、镜子推多少、激光什么时候打，都要踩在同一个节拍上。</p>`,
    init() { let g = 'air'; const f = () => { const p = 10 ** +$('#pa').value, t = C.through(g, p); $('#pao').value = p >= 9e4 ? '一个大气压' : p >= 1000 ? (p / 1000).toFixed(p >= 1e4 ? 0 : 1) + ' 千帕' : p.toFixed(p < 10 ? 1 : 0) + ' 帕'; $('#gN').textContent = '到晶圆前还剩 ' + pct(t); $('#gT').innerHTML = t > .9 ? (g === 'h2' ? '<b>氢气几乎是透明的。</b>稀薄的氢气既能带走锡，又不怎么挡光，所以选它。' : '够稀薄了，光能过去。') : t > .05 ? '丢了不少，还得再抽。' : g === 'air' ? '光被空气吃光了，机器白开。' : '氢气太浓也不行，几帕就好。'; }; pick('gas', (k) => { g = k; f(); }); $('#pa').oninput = f; f(); } },

  { nav: '零件表', title: `${Object.keys(PARTS).length} 个关键部件`, cam: [[3.6, 3.6, 15.2], [1.9, 1.75, -.6]], look: { hide: ['skin', 'floor'], exp: 1, cut: 1, light: 0 }, tags: ['laser', 'collector', 'field', 'mask', 'mirrors', 'wstage', 'whandler', 'chamber', 'computer', 'isolation'],
    html: () => `<p>机器拆开了。点名字，它会亮起来，镜头飞过去。</p><div class="list">${BLOCKS.map(([k, t, c]) => `<h3 style="--c:${c}">${t}</h3>${of(k).map((p) => `<button data-p="${p}" aria-pressed="false"><b>${PARTS[p].n}</b><span>${PARTS[p].t}</span></button>`).join('')}`).join('')}</div>
      <h3>这些数字从哪来</h3><ul class="src">${SRC.map(([a, b, c, u]) => `<li>${tag(a)}${b}${c ? `<br><a href="${u}" target="_blank" rel="noopener">${c}</a>` : ''}</li>`).join('')}</ul><p class="sm">“通识”是教科书和公开综述里都有的说法，没有逐条列出处。</p>`,
    init() { $$('.list button').forEach((b) => { b.onclick = () => { S.select(b.dataset.p); const [g, p] = S.anch[b.dataset.p], v = p.clone().applyMatrix4(g.matrixWorld), d = ['chamber', 'computer', 'laser', 'isolation', 'maglev', 'mframe', 'cooling'].includes(b.dataset.p) ? 6 : 2.6; const lo = innerWidth <= 820 ? d * .3 : 0; S.view([v.x + d * .15, v.y + d * .28 - lo, v.z + d], [v.x, v.y - lo, v.z]); if (sheet.at === 'high') sheet.set('mid'); }; }); } },
];
function setTags(l) { S._tl = l; S.setTags(tags ? l : [], names); }
function startTour() { sheet.play(); S.look({ ...base, focus: null, hide: ['skin', 'floor'] }); setTags([]); tour = 0; $('#tour').textContent = '■ 停下'; $('#tour').setAttribute('aria-pressed', 'true'); sync(); }
function stopTour(q) { if (tour === null) return; tour = null; if (!q) sheet.step(); S.tourEnd(); cap(''); const b = $('#tour'); if (b) { b.textContent = '▶ 跟着光走一遍'; b.setAttribute('aria-pressed', 'false'); } if (!q) S.view([1.7, 2.4, 11], [1.75, 1.2, 0]); }
function sync() { const k = S.to; for (const [t, v] of [['skin', k.skin], ['cut', k.cut], ['exp', k.exp], ['tags', tags]]) $(`#tools [data-t=${t}]`).setAttribute('aria-pressed', !!v); }
function go(i, now) {
  STEPS[cur]?.leave?.(); cap(''); $('#tip').hidden = true; cur = Math.min(STEPS.length - 1, Math.max(0, i)); const s = STEPS[cur]; live = null; S.tin.slow = !!s.slow; S.tin.on = true; S.scan.on = !!s.scan; S.scan.speed = s.scan || .5; S.touched = false;
  S.look({ ...base, ...s.look, light: s.look.light ?? s.light ?? 1 }, now); body.innerHTML = `<h2>${s.title}</h2>${s.html()}`; body.scrollTop = 0; s.init?.(); setTags(s.tags); sheet.step(); S.view(...s.cam, now); live = s;
  $$('#nav button').forEach((b, j) => { b.setAttribute('aria-current', j === cur); if (j === cur) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); $('#prev').disabled = !cur; $('#next').disabled = cur === STEPS.length - 1; sync(); if (!still) history.replaceState(null, '', '#' + cur);
}
$('#nav').innerHTML = STEPS.map((s) => `<button>${s.nav}</button>`).join(''); $$('#nav button').forEach((b, i) => { b.onclick = () => go(i); }); $('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => go(cur + 1);
addEventListener('keydown', (e) => { if (e.target.matches('input')) return; if (e.key === 'ArrowRight') go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1); });
$$('#tools button').forEach((b) => { b.onclick = () => { const t = b.dataset.t; stopTour(); if (t === 'home') { S.touched = false; S.view(...STEPS[cur].cam); return; } if (t === 'tags') { tags = !tags; setTags(S._tl); } else { S.to[t] = S.to[t] ? 0 : 1; if (t === 'skin' && S.to.skin) { S.hide.delete('skin'); S.to.exp = 0; } if (t !== 'skin' && S.to[t]) S.to.skin = 0; if (t === 'exp' && S.to.exp) S.view([1.6, 3.9, 17.2], [1.75, 2.3, -.6]); S.paint(); } sync(); }; });
S.onpick = (p) => { const e = $('#tip'); $$('.list button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.p === p)); if (!p) { e.hidden = true; return; } const q = PARTS[p], b = BLOCKS.find((x) => x[0] === q.b); e.innerHTML = `<button aria-label="关闭">×</button><b>${q.n}</b><span class="sm">${b[1]} ${tag(q.s)}</span><p>${q.t}</p><p>${q.y}</p>`; e.hidden = false; $('button', e).onclick = () => S.select(null); };
new ResizeObserver(() => { S.resize(); if (still) S.render(); }).observe($('#stage'));
const sheet = phoneSheet({ stage: '#stage', panel: '#panel', scroll: '#body', foot: '#panel footer', top: 'header', title: '#body h2', mid: .42 });
$('#load').remove(); go(Math.min(STEPS.length - 1, +location.hash.slice(1) || 0), true);
const step = (dt) => { live?.tick?.(dt); S.tick(dt); };
if (!still) { let t0 = performance.now(); const loop = (t) => { const dt = Math.min(.05, (t - t0) / 1000); t0 = t; if (!document.hidden) step(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
window.__euv = { S, C, STEPS, go: (i) => go(i, true), run: (s, d = .05) => { const r = S.render; S.render = () => {}; for (let t = 0; t < s; t += d) step(d); S.render = r; S.render(); }, get tour() { return tour; } }; window.__ready = true;
