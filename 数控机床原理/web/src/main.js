// 九步讲解的文字和界面；三维都在 stage.js，数字都在 core.js
import { phoneSheet } from '../../../手机抽屉/sheet.js';
import * as C from './core.js';
import { Stage } from './stage.js';
import * as Panel from './panel.js';
import pOut from './photos/outside.webp'; import pIn from './photos/inside.webp'; import pCra from './photos/cradle.webp'; import pShop from './photos/shop.webp';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], qs = new URLSearchParams(location.search), still = qs.has('still');
const body = $('#body'), wrap = $('#stage'), S = new Stage($('#gl'), wrap, still, qs.has('lite')); let tick = () => 0, cur = null, sub = null;
const seg = (id, items, on) => `<div class="row" id="${id}">${items.map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
const pick = (id, fn) => { const bs = $$(`#${id} button`), set = (k) => { bs.forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); fn(k); }; bs.forEach((b) => { b.onclick = () => set(b.dataset.k); }); return set; };
const slide = (id, label, min, max, step, v) => `<label class="sl">${label}<output id="${id}o"></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
const onSlide = (id, fn) => { const e = $('#' + id); e.oninput = () => fn(+e.value); fn(+e.value); return e; };
const photo = (src, alt, cap, by) => `<figure class="ph"><img src="${src}" alt="${alt}" loading="lazy"><figcaption>${cap}<div class="src">${by}</div></figcaption></figure>`;
const fig = (id, h) => { const c = $('#' + id), g = c.getContext('2d'), k = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth; c.width = w * k; c.height = h * k; c.style.height = h + 'px'; g.setTransform(k, 0, 0, k, 0, 0); g.font = '13px system-ui,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'; return [g, w, h]; };

// ---------- 点零件 ----------
const PARTS = {
  bed: ['床身', '最底下那块又大又重的铸铁。它越重越硬，上面的东西越稳。'], column: ['立柱', '竖着的铸铁柱子，主轴箱挂在它前面上下走。'], saddle: ['滑鞍', '夹在床身和桌子中间的一层。它管前后，桌子骑在它上面管左右。'], table: ['工作台', '放工件的桌子。上面几条 T 形槽是用来塞螺栓、压住东西的。'],
  rail: ['直线导轨', '钢轨加滑块，滑块里有滚动体。它只让东西沿一条直线走。'], screw: ['滚珠丝杠', '一根很准的长螺杆。它转，套在上面的螺母就带着桌子走。'], motor: ['电机', '带动丝杠或主轴。尾巴上的小盒子是编码器，随时报告转到了哪。'], head: ['主轴箱', '抱着主轴的箱子，整个上下走。'], spindle: ['主轴', '夹着刀高速转的那根轴。'],
  tool: ['刀和刀柄', '上半截锥形的是刀柄，换刀时连刀柄一起换。'], coolant: ['冷却液管', '加工时对着刀喷液体，降温、冲走切屑。这里没画液体，免得挡视线。'], mag: ['刀库', '一圈备用的刀。换刀时整个盘子横着伸到主轴下面。'], vise: ['虎钳', '夹住工件，防止被刀推跑。'], stock: ['工件', '正在加工的那块料。暗的是原来的表面，亮的是刚切出来的。'],
  shell: ['外壳', '铁皮罩子，挡飞出来的切屑和冷却液。它不承重。'], door: ['门', '加工时关着，隔着玻璃看。'], panel: ['操作台', '上面看坐标，下面按键。左下角红色蘑菇头是急停。第 7 步教你怎么按。'], conveyor: ['排屑机', '把切下来的铁屑铝屑运出去。'], cabinet: ['电气柜', '驱动电机的电路和控制器都在里面。'], man: ['1.72 米的人', '站在这当尺子用。'],
  aaxis: ['摇篮（A 轴）', '两头架着，能前后翻，带着工件歪过来。'], caxis: ['转盘（C 轴）', '带着工件自己转圈。'], setter: ['对刀仪', '刀尖碰一下顶上的小圆柱，机床就知道刀有多长。'], impeller: ['叶轮', '涡轮、压缩机里那种扭来扭去的零件。'],
};
S.onPick = (k) => { const t = $('#tip'), p = PARTS[k]; t.hidden = !p; if (p) t.innerHTML = `<b>${p[0]}</b>${p[1]}`; };

// ---------- 共用：跑一段程序 ----------
class Job {
  constructor(bug = '') { this.lines = C.program(bug); this.run = C.interpret(this.lines); this.st = new C.Stock(.5); S.setStock(this.st); S.setPath(this.run, C.at); this.t = 0; this.hit = null; this.show(); }
  seek(t) { if (t < this.t) { this.st.reset(); this.t = 0; this.hit = null; } this.step(t - this.t); }
  step(dt) { if (this.hit) return 0; const t = Math.min(this.run.total, this.t + dt), r = C.advance(this.run, this.st, this.t, t); if (r.hit) this.hit = r.hit; this.t = r.hit ? r.hit.t : t; this.vol = r.vol; this.show(); return r.vol; }
  get seg() { return this.run.segs[C.find(this.run.segs, this.t)]; }
  show() { const g = this.seg, u = Math.min(1, (this.t - g.t0) / g.dur); this.p = C.at({ ...g, kind: g.kind === 'arc' ? 'arc' : 'line' }, u); if (g.kind === 'change') { const c = C.changeAt(u * C.CHANGE_T), a = Math.min(1, c.t / .7), b = Math.min(1, (C.CHANGE_T - c.t) / .8); S.poseChange(this.p, g.from, g.tool, c, Math.min(a, b)); } else S.pose(...this.p, g.tool); }
}
const until = (job, line) => job.run.segs.find((s) => s.line === line).t0;
const lineOf = (lines, code) => lines.findIndex((l) => l.code.startsWith(code));
const codeBox = (el, lines, wrong = -1) => { el.innerHTML = lines.map((l, i) => `<div class="${i === wrong ? 'wrong' : ''}"><i>${i + 1}</i>${l.code}</div>`).join(''); let last = -1; return (i, hit) => { if (i !== last) { el.children[last]?.classList.remove('on', 'hit'); el.children[i].classList.add('on'); el.scrollTop = el.children[i].offsetTop - el.clientHeight / 2 + 12; last = i; } el.children[i].classList.toggle('hit', !!hit); }; };
const VIEW = { all: [[2.5, 1.95, 3.1], [0, 1.12, -.12]], tip: [[.3, 1.31, .5], [0, 1.03, 0]], side: [[4.6, 1.6, 1.0], [0, 1.2, -.3]] };
const V = (k, now) => S.view(...VIEW[k], now);

const STEPS = [
  { t: '先看真东西', h: `<h2>一个铁皮柜子，里面是拿着刀的大机器人</h2>
<p class="lead">它干的事只有一件：夹住一块金属，用转着的刀，把不要的地方一点点削掉。</p>${seg('sh', [['close', '关着门'], ['open', '开门看'], ['off', '脱掉外壳']], 'close')}<p id="shT"></p>
<h3>真机照片</h3>${photo(pOut, '一台立式加工中心的外观', '<b>外面</b>：灰色铁皮挡切屑和冷却液，右边是操作屏，顶上三色灯报告状态。', '照片：Mike Zielinski，<a href="https://commons.wikimedia.org/wiki/File:Kent_USA_MACHINING_CENTER_KVR-4020A.jpg">CC BY-SA 4.0</a>，缩小过')}
${photo(pIn, '机床内部，钻头正对着一块圆柱形工件', '<b>门里面</b>：上面吊着的是主轴，夹着一根细长钻头。下面圆盘压着一块金属，周围一地都是切屑。', '照片：Millermaster，<a href="https://commons.wikimedia.org/wiki/File:Tiefbohren_auf_Bearbeitungszentrum.JPG">公有领域</a>')}
${photo(pShop, '车间里一排数控机床', '<b>车间里</b>：一人看好几台很常见，机床自己照着程序走。', '照片：Marcin Wichary，<a href="https://commons.wikimedia.org/wiki/File:TGFT25_Fadal_CNC_machines_-_Taylor_Guitar_Factory.jpg">CC BY 2.0</a>，缩小过')}`,
    enter() { S.man(true); const T = { close: '加工时就是这样，门关着。旁边站的人 1.72 米高，机器比人高一截。', open: '开门只为两件事：放料，取件。', off: '外壳只是雨衣。真正干活的是里面这副铸铁骨架，后面几步都看它。' }; tick = () => 3; pick('sh', (k) => { S.man(k !== 'open'); S.shell(k !== 'off', k === 'open' ? 1 : 0); $('#shT').textContent = T[k]; S.view(...(k === 'close' ? [[2.5, 1.9, 5.5], [0, 1.08, 0]] : k === 'open' ? [[.75, 1.7, 3.9], [0, 1.15, 0]] : [[2.7, 1.9, 4.2], [0, 1.05, 0]])); })('close'); } },

  { t: '五个主角', h: `<h2>床身稳，导轨直，丝杠准，主轴切，刀尖背锅</h2><p class="lead">拆开看就五样东西。前面四个的误差，最后都落在刀尖上。</p>${seg('five', [['bed', '床身'], ['rail', '导轨'], ['screw', '丝杠'], ['spindle', '主轴'], ['tool', '刀尖'], ['all', '全部']], 'bed')}<div class="card" id="fiveT"></div>
<h3>谁在动</h3><p>点一个方向看。刀自己只管上下，左右和前后是<b>桌子</b>在走。从刀的角度看，效果一样。</p>${seg('ax', [['x', '左右 X'], ['y', '前后 Y'], ['z', '上下 Z']], '')}`,
    enter() {
      let ax = '', t = 0; const D = {
        bed: [['bed', 'column'], [[2.9, 1.7, 3.1], [0, .95, -.25]], '<b>床身和立柱：负责稳</b><p>大块铸铁，整台机器几吨重，大半在这里。桌子和主轴箱来回跑，它得纹丝不动。像一张打不晃的工作台。</p>'],
        rail: [['rail'], [[2.0, 1.7, 2.3], [0, 1.0, -.15]], '<b>导轨：负责直</b><p>六根钢轨：前后两根，左右两根，上下两根。滑块卡在轨上，只能沿一条线走。像抽屉的滑轨，精细得多。</p>'],
        screw: [['screw', 'motor'], [[2.0, 1.7, 2.3], [0, 1.05, -.1]], '<b>丝杠：负责准</b><p>三个方向各一根长螺杆，头上各带一个电机。电机转一点，桌子走一点。下一步专门讲它。</p>'],
        spindle: [['spindle', 'head', 'motor', 'tool'], [[1.0, 1.55, 1.35], [0, 1.4, -.05]], '<b>主轴：负责切</b><p>夹着刀高速转，这台演示里每分钟几千圈。它抖一点，刀就抖一点。</p>'],
        tool: [['tool', 'stock', 'vise'], [[.42, 1.3, .62], [0, 1.04, 0]], '<b>刀尖：真正碰到工件的地方</b><p>机床这行的核心烦恼就一句话：刀尖没走到它该到的位置。</p>'],
        all: [null, [[2.5, 1.95, 3.1], [0, 1.1, -.1]], '<b>拼起来</b><p>从侧面看像个 C 字：床身在下，立柱在后，主轴箱从上面伸出来。</p>'] };
      const set = pick('five', (k) => { S.focus(D[k][0]); S.view(...D[k][1]); $('#fiveT').innerHTML = D[k][2]; });
      pick('ax', (k) => { ax = k; t = 0; S.focus(null); S.view(...VIEW.all); $$('#five button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === 'all')); $('#fiveT').innerHTML = { x: '<b>左右：工作台在走</b><p>桌子骑在滑鞍上，被左右方向的丝杠推着跑。</p>', y: '<b>前后：滑鞍驮着桌子一起走</b><p>下面一层动，上面一层跟着动。</p>', z: '<b>上下：主轴箱沿立柱升降</b><p>桌子不动，刀自己下来。</p>' }[k]; });
      set(sub in D ? sub : 'bed'); S.pose(0, 0, 8, 2); tick = (dt) => { if (ax) { t += dt; const s = Math.sin(t * 1.5); S.pose(ax === 'x' ? s * 220 : 0, ax === 'y' ? s * 120 : 0, ax === 'z' ? 60 + s * 52 : 60, 2); } return ax ? 0 : 6; };
    } },

  { t: '转一圈走一步', h: `<h2>电机转一圈，桌子走 10 毫米</h2><p class="lead">拖动滑块，自己当电机。银色螺杆在原地转，套在上面的铜色螺母不能跟着转，只好往前走，桌子就被带走了。</p>${slide('turn', '电机转了', 0, 12, .01, 0)}<div class="nums"><div>转过的角度<b id="n1"></b></div><div>桌子走了<b id="n2"></b></div><div>编码器数到<b id="n3"></b></div></div><div class="row"><button id="one">只转 1 格</button><button id="turn1" class="go">转 1 圈</button></div><p id="oneT" class="card">编码器把一圈分成 10000 格。</p>
<h3>为什么能这么准</h3><p>因为“转角度”比“推距离”好控制。一圈 360 度对应 10 毫米，那转 36 度就是 1 毫米。编码器一圈数 10000 格，一格就是 <b>1 微米</b>，一根头发的几十分之一。</p><p>控制器一直在比：命令要走到哪，编码器说到了哪。差一点就补一点。</p><p class="src">10 毫米一圈、10000 格是这台演示机的取值，真机各有不同。螺纹画粗了一倍，方便看清转动。编码器装在电机上，看不见丝杠自己变长或变弯，这正是第 5 步的麻烦。</p>`,
    enter() {
      S.focus(['screw', 'motor', 'rail', 'saddle']); S.view([1.25, 1.35, 1.35], [.22, .78, 0]); S.setLabels([['电机', [660, 850, 0], 'saddle'], ['丝杠', [330, 800, 0], 'saddle'], ['螺母', [0, 730, 60], 'table']]);
      let v = 0, to = 0; const show = () => { const mm = v * C.M.lead; S.pose(-mm + 60, 0, 60, 2); $('#turno').textContent = v.toFixed(2) + ' 圈'; $('#n1').textContent = Math.round(v * 360 * 100) / 100 + '°'; $('#n2').textContent = mm.toFixed(3) + ' mm'; $('#n3').textContent = Math.round(v * C.M.enc); };
      const e = onSlide('turn', (q) => { v = to = q; show(); }); $('#turn1').onclick = () => { to = to + 1 > 12 ? 0 : Math.round(to) + 1; $('#oneT').textContent = '一圈，10 毫米，大概一个指甲盖的宽度。'; }; $('#one').onclick = () => { v = to = Math.min(12, to + 1 / C.M.enc); show(); $('#oneT').textContent = '桌子动了 1 微米。你看不见，编码器数到了。'; };
      tick = (dt) => { if (v !== to) { v += Math.sign(to - v) * Math.min(Math.abs(to - v), dt * (to < v ? 8 : .55)); if (Math.abs(to - v) < 1e-9) v = to; e.value = v; show(); } return 0; };
    } },

  { t: '程序变零件', h: `<h2>程序就是一张“去哪、走多快”的清单</h2><p class="lead">一行一个动作，机床从上往下照做。按播放，看一块方料怎么变成零件。</p><p class="say card" id="say"></p><div class="code" id="code" tabindex="0" aria-label="加工程序"></div><div class="row"><button id="play" class="go">播放</button><button id="again">重来</button></div>${seg('spd', [['1', '真实速度'], ['4', '4 倍'], ['12', '12 倍']], '4')}${slide('pos', '进度', 0, 100, .1, 0)}${seg('eye', [['tip', '盯着刀尖'], ['all', '看全景'], ['path', '显示刀路']], 'tip')}<p class="src">刀路里橙色是空走，蓝色是在切。</p>
<div class="nums"><div>刀尖 X<b id="cx"></b></div><div>刀尖 Y<b id="cy"></b></div><div>刀尖 Z<b id="cz"></b></div></div>
<h3>只要认识这几个词</h3><ul><li><b>G0</b>：空走，越快越好</li><li><b>G1</b>：走直线，边走边切</li><li><b>G2 / G3</b>：走圆弧</li><li><b>X Y Z</b>：去哪。0 点在工件顶面正中间</li><li><b>F</b>：走多快，<b>S</b>：刀转多快</li><li><b>T2 M6</b>：换 2 号刀</li></ul><p>这种程序叫 <b>G 代码</b>。复杂零件的程序有几十万行，都是软件算出来的，人只画图、选刀。</p><p class="src">程序由网页里的小解释器真的一行行执行，工件上每个点的高度都是刀走过之后算出来的。转速和进给是示意值。</p>`,
    enter() {
      const j = new Job(), mark = codeBox($('#code'), j.lines); let on = !still, k = 4, eye = 'tip'; const pos = $('#pos');
      const ui = () => { const g = j.seg; mark(g.line); $('#say').textContent = j.lines[g.line].say; ['cx', 'cy', 'cz'].forEach((q, i) => { $('#' + q).textContent = j.p[i].toFixed(1); }); pos.value = j.t / j.run.total * 100; $('#poso').textContent = Math.round(j.t / j.run.total * 100) + '%'; $('#play').textContent = on ? '暂停' : j.t >= j.run.total ? '再看一遍' : '播放'; };
      $('#play').onclick = () => { if (j.t >= j.run.total) j.seek(0); on = !on; ui(); }; $('#again').onclick = () => { j.seek(0); on = true; ui(); }; pick('spd', (q) => { k = +q; }); let want = null; pos.oninput = () => { want = +pos.value / 100 * j.run.total; on = false; };
      pick('eye', (q) => { eye = q; S.path.visible = q === 'path'; q === 'path' ? S.view([.2, 1.62, .5], [0, 1.0, 0]) : V(q); })('tip'); ui(); this.job = j; this.ui = ui;
      tick = (dt) => { if (want !== null) { j.seek(want); want = null; ui(); return 0; } if (!on) return 0; const vol = j.step(dt * k); if (vol > 1) S.spray([0, C.at(j.seg, 0) && S.noseY - C.TOOLS[j.seg.tool].len + 2, 0], Math.min(5, 1 + (vol / 60 | 0))); if (j.t >= j.run.total) on = false; ui(); return j.seg.on ? 38 : 0; };
    } },

  { t: '为什么走不准', h: `<h2>三个敌人：推一下会让，热了会长，切着会抖</h2><p class="lead">程序写的是理想位置。真的铁会变形，刀尖就差了几微米到几十微米。</p>${seg('en', [['force', '受力'], ['heat', '发热'], ['shake', '抖动']], 'force')}<div id="en1"></div>`,
    enter() {
      const j = new Job(), L = lineOf(j.lines, `G1 Y${C.PART.HY + 6 - 16}`); j.seek(until(j, L) + 2.2); const P = [...j.p], box = $('#en1');
      const lens = (dx, dy, txt) => { const [g, w, h] = fig('lens', 170), k = 1.35, cx = w * .56, cy = dy > 0 ? 58 : 100; g.clearRect(0, 0, w, h); g.fillStyle = '#d9cbb8'; g.fillRect(14, 0, C.M.hair * k, h); g.fillStyle = '#6b5a44'; g.save(); g.translate(14 + C.M.hair * k / 2 + 5, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('一根头发，约 70 微米', 0, 0); g.restore(); g.strokeStyle = '#1f6f7d'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.moveTo(cx - 16, cy); g.lineTo(cx + 16, cy); g.moveTo(cx, cy - 16); g.lineTo(cx, cy + 16); g.stroke(); const X = cx + dx * k, Y = cy + dy * k; g.strokeStyle = '#d0402b'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(X, Y); g.stroke(); g.fillStyle = '#d0402b'; g.beginPath(); g.arc(X, Y, 6, 0, 7); g.fill(); g.textAlign = 'left'; g.fillText(txt, cx + 24, h - 14); g.fillStyle = '#1f6f7d'; g.fillText('该到的位置', cx + 24, 20); };
      const M = {
        force: () => { box.innerHTML = `${slide('N', '切削推刀的力', 0, 2000, 20, 0)}<canvas class="fig" id="lens"></canvas><p class="card" id="NT"></p><p>刀推工件，工件也推刀。整台机器像一个 C 字夹子，被从开口处撑开一点。所以床身和立柱要做得又大又厚。</p><p class="src">画面里的变形放大了约 1200 倍。按 33 N/微米计算，取自一篇论文实测的 26.6～41.9 N/微米。真机随结构和方向变化。</p>`; S.view(...VIEW.side); onSlide('N', (N) => { const u = C.bendUm(N); $('#No').textContent = N + ' N'; S.setErr({ bend: u * 1.2, heat: 0, shake: 0 }); lens(u * .85, -u * .5, `差 ${u.toFixed(0)} 微米`); $('#NT').textContent = N < 20 ? '往右拖，加点力。' : `约等于压上 ${Math.round(N / 9.8)} 公斤，刀尖让开 ${u.toFixed(0)} 微米。`; }); tick = () => 5; },
        heat: () => { box.innerHTML = `${slide('dT', '主轴箱升温', 0, 15, .1, 0)}<canvas class="fig" id="lens"></canvas><p class="card" id="TT"></p><p>主轴转久了会发热，铁热了会变长，刀尖就悄悄往下伸。早上切的和下午切的不一样深，常常是它干的。</p><p>应对办法：开工前先空转热机，用油或水带走热量，或者量温度、算出伸长量，让程序反着补回去。</p><p class="src">1 米铸铁升 1 ℃ 约长 11 微米，这里按 0.35 米受热计算。画面放大约 500 倍。有综述认为，工件的几何误差最多可达 75% 来自发热。</p>`; S.view([1.35, 1.35, 1.5], [0, 1.22, -.05]); onSlide('dT', (T) => { const u = C.heatUm(T); $('#dTo').textContent = '+' + T.toFixed(1) + ' ℃'; S.setErr({ heat: u * .5, bend: 0, shake: 0 }); lens(0, u, `往下 ${u.toFixed(0)} 微米`); $('#TT').textContent = T < .1 ? '往右拖，让它热起来。' : `升 ${T.toFixed(1)} ℃，刀尖往下伸 ${u.toFixed(0)} 微米，零件就被多切这么深。`; }); tick = () => 25; },
        shake: () => { box.innerHTML = `${slide('dp', '一刀吃多深', .4, 5, .1, 1)}<canvas class="fig" id="wave"></canvas><p class="card" id="WT"></p><p>刀轻轻弹了一下，在工件上留下一道波纹。下一刀切到这道波纹，厚一下薄一下，又把刀推得更抖。像话筒对着音箱，越叫越响。这叫<b>颤振</b>。</p><p>现场能听到尖叫声，表面会留下一道道振纹。常用的办法：吃浅一点，换个转速，用更短更粗的刀。</p><p class="src">波纹由一个“弹簧上的刀”小模型现场算出，界限约 2.6 毫米只对这组假设成立。</p>`; S.setErr({ bend: 0, heat: 0, shake: 0 }); S.view([.3, 1.22, .42], [.02, 1.04, 0]); let c, n = 0; const draw = () => { const [g, w, h] = fig('wave', 190); g.clearRect(0, 0, w, h); const N = Math.min(c.rows.length, Math.floor(n) + 1), k = Math.min(1.2, 26 / Math.max(5, ...c.amp)); g.fillStyle = '#4c5c63'; g.fillText('切过的表面，一行是一刀', 10, 18); for (let r = 0; r < N; r++) { const q = c.rows[r], y0 = 40 + r * 10; g.strokeStyle = r === N - 1 ? (c.grows ? '#d0402b' : '#1f8a55') : '#9fb0b7'; g.lineWidth = r === N - 1 ? 2.4 : 1.1; g.beginPath(); for (let i = 0; i < q.length; i += 2) g.lineTo(10 + i / q.length * (w - 20), y0 + q[i] * k * .3); g.stroke(); } };
          onSlide('dp', (d) => { c = C.chatter(d); n = 0; $('#dpo').textContent = d.toFixed(1) + ' mm'; $('#WT').textContent = c.grows ? '一刀比一刀抖得厉害：颤振了。' : '弹一下就平静了，表面是平的。'; $('#WT').className = 'card ' + (c.grows ? 'bad' : 'good'); draw(); }); tick = (dt) => { if (n < c.rows.length) { n += dt * 4; draw(); } S.setErr({ shake: Math.min(1.6, c.amp[Math.min(c.amp.length - 1, n | 0)] / 90) }); return 38; }; } };
      pick('en', (k) => { S.setErr({ bend: 0, heat: 0, shake: 0 }); S.pose(...P, 2); M[k](); })(sub in M ? sub : 'force'); if (sub in M) $$('#en button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === sub));
    } },

  { t: '五轴', h: `<h2>多两个旋转，刀就能歪着头切</h2><p class="lead">三轴的刀永远竖着。碰到叶轮这种扭着的叶片，竖着下去就会切到旁边那片。五轴让工件自己翻身，刀总能顺着叶片伸进去。</p>${seg('tilt', [['5', '五轴：工件翻身'], ['3', '三轴：刀竖着']], '5')}<p class="card" id="tiltT"></p>${slide('sp', '沿叶片走到', 0, 100, .5, 0)}<div class="row"><button id="fp" class="go">暂停</button></div><div class="nums"><div>摇篮翻 A<b id="fa"></b></div><div>转盘转 C<b id="fc"></b></div><div>离叶片<b id="fg"></b></div></div>
${photo(pCra, '五轴机床的摇篮式工作台', '<b>真的五轴</b>：两边白色支座架着中间的平台，平台能前后翻，上面的圆盘还能自己转。和模型是同一种结构。', '照片：据 Wikimedia Commons 登记为 ReinoldTomberg，<a href="https://commons.wikimedia.org/wiki/File:Metaalbewerking_frezen.jpg">公有领域</a>')}
<div class="row"><button data-go="7" class="go">真机上怎么开始用？去按面板</button></div><h3>难在哪</h3><p>五个方向同时动。工件一翻，原来的位置全变了，另外三个方向得同时追过去，刀尖才能留在叶片上。看模型：明明只想沿叶片走一小段，桌子、主轴全在动。也因为都在动，更容易撞。</p><p class="src">五轴有好几种结构，也有让刀头自己歪的。这里只画摇篮式。刀路是演示用的一条线，没有算切削。</p>`,
    enter() {
      S.setFive(true); S.view([.4, 1.5, .8], [0, 1.09, 0]); let tilt = true, u = 0, dir = 1, on = !still, C0 = null; const e = $('#sp');
      const show = () => { const s = .15 + u * .85, f = S.poseFive(s, 5, tilt, C0); C0 = f.C; const gap = C.bladeGap(f.p, f.d) - C.IMP.toolR - C.IMP.thick / 2, bad = gap < 0; $('#fa').textContent = (f.A * 57.3).toFixed(0) + '°'; $('#fc').textContent = (((f.C * 57.3) % 360 + 360) % 360).toFixed(0) + '°'; $('#fg').textContent = bad ? '撞上了' : gap.toFixed(1) + ' mm'; $('#spo').textContent = Math.round(u * 100) + '%'; e.value = u * 100; const m = S.g.impeller.children[1].material; m.emissive.setHex(bad ? 0xd02010 : 0); m.emissiveIntensity = .75; const t = $('#tiltT'); t.className = 'card ' + (bad ? 'bad' : 'good'); t.textContent = bad ? '刀杆穿过了旁边的叶片。真机上这片就废了，刀也断了。' : tilt ? '刀顺着两片叶子中间伸进去，两边都没碰到。' : '这一小段碰巧没碰到，再往前就不行了。'; };
      pick('tilt', (k) => { tilt = k === '5'; C0 = null; show(); })(sub === '3' ? '3' : '5'); $$('#tilt button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === (tilt ? '5' : '3'))); e.oninput = () => { on = false; $('#fp').textContent = '播放'; u = +e.value / 100; show(); }; $('#fp').onclick = () => { on = !on; $('#fp').textContent = on ? '暂停' : '播放'; }; if (still) $('#fp').textContent = '播放';
      tick = (dt) => { if (on) { u += dir * dt * .16; if (u > 1 || u < 0) { u = Math.max(0, Math.min(1, u)); dir = -dir; } show(); } return 38; };
    } },

  { t: '五轴上手', h: Panel.html, enter() { this.panel = Panel.enter({ S, $, $$, sub, still, setTick: (f) => { tick = f; } }); } },

  { t: '仿真算什么', h: `<h2>在电脑里先把机床用坏，真的就不用坏了</h2><p>机床仿真常见三种，算的东西完全不同。</p>${seg('sim', [['a', '算机器'], ['b', '算加工'], ['c', '算程序']], 'a')}<div id="simB"></div>`,
    enter() {
      const box = $('#simB');
      const M = {
        a() { box.innerHTML = `<h3>机器会不会变形、会不会抖</h3><p>把大铁块切成很多小块，一块块算受力，再拼起来。这叫<b>有限元</b>。蓝色几乎没动，红色动得最多。</p><div class="row"><button id="push" class="go">推一下</button><button id="knock">敲一锤</button></div><p class="card" id="simT"></p>
<h3>最难算的是接缝</h3><p>铁块本身好算。两个零件贴在一起的地方，会错动、会压紧，这叫<b>结合面</b>。用 1000 N 推，看三个答案：</p><div class="bar"><span>真机实测</span><u style="width:100%"></u><b>30</b></div><div class="bar"><span>接缝当焊死</span><u style="width:83%;background:#d0402b"></u><b>25</b></div><div class="bar"><span>算上接缝</span><u style="width:96%;background:#1f8a55"></u><b>29</b></div><p>单位是微米。把接缝当成焊死，算出来的机器比真的硬，差了快两成。</p><p class="src">差多少按一篇论文的结果示意：不考虑结合面误差接近 17%，考虑后在 5% 以内。“算得偏硬”是按道理推的方向。颜色和变形是示意动画，放大约 1500 倍，没有在网页里真算有限元。</p>`;
          S.setFE(true); S.view([3.3, 1.75, 2.4], [0, 1.1, -.3]); S.pose(0, 0, 5, 2); S.mc.tools[2].visible = false; let mode = 'push', t = 0; const T = { push: '持续推着。最红的在刀尖，因为一路上每个零件让的那一点，全加在它身上。', knock: '敲完它按自己的节奏晃，慢慢停下。这个节奏叫<b>固有频率</b>。真机上也真的这么干：拿带传感器的锤子敲，叫<b>锤击试验</b>。转速要是正好踩上这个节奏，就容易抖起来。' }; const set = (m) => { mode = m; t = 0; $('#simT').innerHTML = T[m]; }; $('#push').onclick = () => set('push'); $('#knock').onclick = () => set('knock'); set('push');
          tick = (dt) => { t += dt; S.feLoad(mode === 'push' ? 46 * (1 - Math.exp(-t * 3)) * (.82 + .18 * Math.cos(t * 1.6)) : 60 * Math.exp(-t * .75) * Math.sin(t * 9)); return 0; }; },
        b() { box.innerHTML = `<h3>刀会不会撞，会不会切多</h3><p>在电脑里搭一台一样的机床，把程序先跑一遍。下面三份程序，只差一行。</p>${seg('bug', [['', '正确的'], ['lift', '漏了一行抬刀'], ['depth', '深度写错']], '')}<div class="code" id="code2" style="height:128px"></div><p class="card say" id="bugT"></p><div class="row"><button id="rerun">再放一次</button></div><p><b>过切</b>：切多了，红色的地方，零件多半报废。<b>撞刀</b>：刀碰到虎钳或桌子，轻则断刀，重则主轴要大修。</p><p>机床只会照做，不会问“你确定吗”。所以软件先跑一遍，再上真机<b>试切</b>。</p><p class="src">过切和碰撞都是网页真的比出来的：工件每个点和图纸比高低，刀的位置和虎钳比有没有重叠。</p>`;
          let j, mark, hold = 0, end = 0, done, bad = -1; const load = (bug) => { S.shakeT = 0; j = new Job(bug); const L = bug === 'lift' ? j.lines.findIndex((l) => l.say.includes('漏了')) : bug === 'depth' ? lineOf(j.lines, 'G1 Z-40') : -1; bad = L; mark = codeBox($('#code2'), j.lines, L); j.seek(L < 0 ? until(j, lineOf(j.lines, 'T3') - 1) - 6 : until(j, L) - 1.6); end = L < 0 ? j.run.total : bug === 'lift' ? until(j, L) + j.run.segs.find((s) => s.line === L).dur + .5 : j.run.total; hold = 0; done = false; const t = $('#bugT'); t.className = 'card say'; t.textContent = '正在跑……'; S.view(...(bug === 'depth' ? [[-.32, 1.3, .62], [-.03, 1.02, 0]] : [[.2, 1.4, .42], [0, 1.01, 0]])); };
          const set = pick('bug', load); set(''); $('#rerun').onclick = () => load($('#bug [aria-pressed=true]').dataset.k);
          tick = (dt) => { const g = j.seg, bug = $('#bug [aria-pressed=true]').dataset.k; if (!done) { const v = j.step(Math.min(dt, .05) * (bug ? .55 : 8)); mark(g.line, j.hit); if (v > 1) S.spray([0, S.noseY - C.TOOLS[g.tool].len + 2, 0], 3); if (j.hit || j.t >= end) { done = true; mark(j.st.over > 200 ? bad : j.seg.line, j.hit || j.st.over > 200); const t = $('#bugT'); if (j.hit) { t.className = 'card say bad'; t.textContent = `第 ${j.hit.line + 1} 行撞了：刀扎到虎钳上。Z-15 写成了 Z-40，多扎 25 毫米。`; } else if (j.st.over > 200) { t.className = 'card say bad'; t.textContent = `第 ${bad + 1} 行过切：红色这一条是不该切的，约 ${(j.st.over * .25 / 100).toFixed(1)} 平方厘米。零件报废。`; } else { t.className = 'card say good'; t.textContent = '跑完了：没撞，没切多。可以上真机试切。'; } } } S.setErr({ shake: j.hit ? 1.2 * Math.max(0, 1 - (hold += dt) * 1.5) : 0 }); return j.hit ? 0 : g.on ? 38 : 0; }; },
        c() { box.innerHTML = `<h3>机器还没造好，先调控制程序</h3><p>给假机床接上真的控制程序，让它换刀、开门、报警。程序有错，坏的是屏幕里的那台。这叫<b>虚拟调试</b>。看一次换刀：</p>${seg('wait', [['ok', '等“已松刀”再抬'], ['bug', '不等就抬']], 'ok')}<canvas class="fig" id="sig"></canvas><p class="card say" id="sigT"></p>${slide('ct', '时间', 0, 5, .01, 0)}<div class="row"><button id="cp" class="go">暂停</button></div><p>每个动作都要等上一个的<b>到位信号</b>。时间差十分之几秒，平时没事，气压低一点、动作慢一点就撞。这种毛病在真机上很难碰巧抓到，在虚拟机床上可以故意调慢来试。</p><p>控制器也是电脑里模拟的，叫<b>软件在环</b>。接上真控制器，叫<b>硬件在环</b>。</p><p class="src">斗笠式刀库的动作顺序是通用做法，每步的时间是示意值。</p>`;
          let bug = false, t = 0, on = !still, rest = 0; S.view([.62, 1.66, 1.75], [-.16, 1.33, 0]); const e = $('#ct');
          const show = () => { const c = C.changeAt(t, bug); S.poseChange([0, 0, 60], 2, 1, c); S.setErr({ shake: c.crash && t - c.t < .6 ? 1.4 : 0 }); e.value = t; $('#cto').textContent = t.toFixed(2) + ' 秒'; const seq = C.changeSeq(bug), T = $('#sigT'); if (c.crash) { T.className = 'card say bad'; T.textContent = '爪子还夹着刀，主轴就往上抬。刀柄被刀库抓着，两边硬拽。停机报警。'; } else { T.className = 'card say'; T.textContent = (seq.find((q) => t < q.b) || seq.at(-1)).cn + '。'; }
            const [g, w, h] = fig('sig', 214), x0 = 88, X = (s) => x0 + s / 5 * (w - x0 - 10); g.clearRect(0, 0, w, h); C.SIG.forEach(([n, id, off], i) => { const y = 28 + i * 31; g.fillStyle = '#33444c'; g.fillText(n, 8, y + 4); g.strokeStyle = '#d5dee1'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y + 9); g.lineTo(w - 10, y + 9); g.stroke(); g.strokeStyle = '#1f6f7d'; g.lineWidth = 2.4; g.beginPath(); const lim = c.crash ? c.t : t; let was = null; for (let s = 0; s <= lim; s += .02) { const v = C.sigLevel(id, off, s, bug) ? -9 : 9; if (was !== null && was !== v) g.lineTo(X(s), y + was); g.lineTo(X(s), y + v); was = v; } g.stroke(); }); g.strokeStyle = c.crash ? '#d0402b' : '#e8a33c'; g.lineWidth = 2; g.beginPath(); const q = X(c.crash ? c.t : t); g.moveTo(q, 12); g.lineTo(q, h - 12); g.stroke(); if (c.crash) { g.fillStyle = '#d0402b'; g.fillText('还没松刀就抬', q + 6, h - 6); } };
          pick('wait', (k) => { bug = k === 'bug'; t = 0; if (!still) on = true; show(); })('ok'); e.oninput = () => { on = false; $('#cp').textContent = '播放'; t = +e.value; show(); }; $('#cp').onclick = () => { on = !on; $('#cp').textContent = on ? '暂停' : '播放'; if (t >= 5) t = 0; };
          tick = (dt) => { if (on) { if (t >= 5) { rest += dt; if (rest > 1.2) { t = 0; rest = 0; } } else { t = Math.min(5, t + Math.min(dt, .1) * .6); show(); } } return t < .4 ? 20 * (1 - t / .4) : 0; }; } };
      const run = (k) => { S.setFE(false); S.setErr({ bend: 0, heat: 0, shake: 0 }); S.setFive(false); S.pose(0, 0, 60, 2); M[k](); }; pick('sim', run)(sub in M ? sub : 'a'); if (sub in M) $$('#sim button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === sub));
    } },

  { t: '听到的词', h: `<h2>听到这些词，脑子里要有画面</h2><p class="lead">忘了就点一下，回去看那个画面。</p><dl>${[
    ['加工中心', '带刀库、能自己换刀的数控铣床。这页讲的就是它。', 1], ['主轴', '夹着刀转的那根轴。', 2, 'spindle'], ['导轨、丝杠', '一个管直，一个管准。', 2, 'rail'], ['进给', '边切边走的速度，程序里的 F。', 4], ['G 代码', '写给机床的动作清单。', 4], ['刀路', '刀尖走的路线，点“显示刀路”能看到。', 4], ['后处理', '把通用的刀路翻译成某一台机床听得懂的程序。同一个零件，换台机床就要重新翻译。'], ['试切', '第一次真的切，常拿便宜材料，速度放慢，手放在急停旁边。'],
    ['刚度', '用多大力推，才会让开 1 微米。越大越硬。', 5, 'force'], ['热变形、热机', '热了会变长，所以开工前先空转一会。', 5, 'heat'], ['颤振、振纹', '越切越抖，表面留下一道道纹。', 5, 'shake'], ['五轴、摇篮', '多两个旋转，工件能翻身。', 6], ['刀尖跟随、RTCP', '工件歪了，刀尖自动追着原来那一点。', 7, 's8'], ['回零、对刀、找零点', '让机床知道自己、刀、料各在哪。', 7], ['有限元', '切成很多小块，逐块算再拼起来。', 8, 'a'], ['模态、固有频率', '机器天生爱按什么节奏晃。', 8, 'a'], ['结合面', '零件贴着零件的接缝，最难算。', 8, 'a'], ['过切、撞刀', '切多了；碰到不该碰的。', 8, 'b'], ['虚拟调试', '拿假机床调真程序。', 8, 'c'], ['数字孪生', '跟真机对应的电脑模型。这个词用得很宽，具体指什么要看上下文。']].map(([a, b, s, k]) => `<dt>${a}</dt><dd>${b}${s ? ` <button data-go="${s}" data-sub="${k || ''}">去看</button>` : ''}</dd>`).join('')}</dl>
<h3>哪些是真的，哪些是示意</h3><p>结构、动作顺序、G 代码的写法是行业通用的。机床外形是原创的，尺寸、转速、时间是示意值。引用的数字来自：</p><ul class="src"><li>主轴端刚度、结合面误差：<a href="https://search.napstic.cn/literature/periodical/010jdgc202404019">考虑结合面特性影响的机床整机有限元静力学分析模型（《机电工程》2024）</a></li><li>发热误差最多占 75%：<a href="https://www.research-collection.ethz.ch/server/api/core/bitstreams/7a83c00d-c8b4-43e6-8645-5c0e29b512ae/content">苏黎世联邦理工的会议论文，转引 Mayr 等人的综述</a></li></ul>`,
    enter() { S.shell(false); V('all'); if (!done) { done = new C.Stock(.5); const r = C.interpret(C.program()); C.advance(r, done, 0, r.total); } S.setStock(done); S.pose(0, 0, 60, 3); tick = () => 5; } },
];

const nav = $('#nav'); nav.innerHTML = STEPS.map((s, i) => `<button data-i="${i + 1}">${i + 1} ${s.t}</button>`).join(''); $$('button', nav).forEach((b) => { b.onclick = () => go(+b.dataset.i); });
let base, done; // 没切过的毛坯、切好的成品，都只算一次
function go(n, k = null, now) {
  n = Math.max(1, Math.min(STEPS.length, n)); cur = n; sub = k; tick = () => 0; S.setLabels(); S.setFE(false); S.setFive(false); S.lamp(0); S.onKey = null; $('main').classList.toggle('panelmode', n === 7); S.setErr({ bend: 0, heat: 0, shake: 0 }); S.focus(null); S.man(false); S.path.visible = false; S.shell(false); $('#tip').hidden = true;
  if (!base) { base = new C.Stock(.5); } S.setStock(base); base.dirty = [0, base.ny - 1]; S.pose(0, 0, 60, 2); body.innerHTML = STEPS[n - 1].h; body.scrollTop = 0; const h2 = $('h2', body); h2.innerHTML = h2.textContent.split(/(?<=[，：])/).map((q) => `<span>${q}</span>`).join(''); sheet.step(); STEPS[n - 1].enter();
  $$('[data-go]').forEach((b) => { b.onclick = () => go(+b.dataset.go, b.dataset.sub || null); });
  $$('button', nav).forEach((b) => { const on = +b.dataset.i === n; b.setAttribute('aria-current', on); if (on) nav.scrollTo({ left: b.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); });
  $('#prev').disabled = n === 1; $('#next').textContent = n === STEPS.length ? '从头再看' : '下一步：' + STEPS[n].t; history.replaceState(null, '', '#' + n + (k || ''));
  if (now) { S.shell(S.shellTo > .5, S.doorTo, true); if (S.want) S.view(...S.want, true); }
}
$('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => go(cur === STEPS.length ? 1 : cur + 1);
new ResizeObserver(() => S.resize()).observe(wrap);
const parse = () => { const m = location.hash.match(/^#(\d)(\w*)/); return m ? [+m[1], m[2] || null] : [1, null]; }; addEventListener('hashchange', () => { const [n, k] = parse(); if (n !== cur || (k && k !== sub)) go(n, k); });
const sheet = phoneSheet({ stage: '#stage', panel: '#panel', scroll: '#body', foot: '#panel footer', top: 'header', title: '#body h2', mid: () => cur === 7 ? .66 : .42 });
go(...parse(), true); $('#load').remove();
const step = (dt) => S.frame(dt, tick(dt) || 0); let last = 0; const loop = (ms) => { const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (!document.hidden) step(dt); requestAnimationFrame(loop); };
if (!still) requestAnimationFrame(loop); else step(0);
window.__cnc = { S, go: (n, k) => go(n, k, true), run: (s, h = .1) => { for (let i = 0; i < s - 1e-9; i += h) { const v = tick(h) || 0; S.spinA += v * h; S._chipTick(h); } step(0); }, STEPS }; window.__ready = true;
