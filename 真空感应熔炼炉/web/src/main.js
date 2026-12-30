// 界面：十二页的文字、控件、机位、记录曲线、播放。工艺各页的画面都来自同一张时间表 core.heatAt(分钟)
import { Stage } from './stage.js';
import * as C from './core.js';
import { PARTS, CHECKS, SRC, REV } from './text.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], Q = new URLSearchParams(location.search), still = Q.has('still'), { G } = C, tag = (t) => `<span class="tag">${t}</span>`, F = (v, d = 0) => v.toFixed(d);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('vim-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('vim-' + k, JSON.stringify(v)); } catch { /* 无痕模式存不了就算了 */ } } };

// ───────── 机位：[相机, 看哪, 想看全需要的宽高比] ─────────
const VW = {
  all: [[1.6, 4.0, 13.4], [-1.15, 2.05, 0], 1.9], body: [[1.5, 2.9, 8.2], [.75, 2.2, 0], 1.5], crucible: [[-.1, 2.15, 2.9], [-.53, 1.50, 0], 1.0], mouth: [[.35, 2.65, 2.5], [-.45, 1.65, 0], 1.0], top: [[.2, 3.8, 6.9], [-.3, 2.75, 0], .95], pumps: [[-3.5, 2.4, 7.2], [-3.85, 1.5, 0], 1.55], pumpsNear: [[-4.6, 1.5, 4.4], [-4.85, 1.1, 0], 1.45], pour: [[.62, 2.15, 4.2], [.10, 1.42, 0], 1.2], mould: [[2.3, 2.4, 6.4], [1.7, 1.45, 0], 1.4], out: [[3.3, 2.5, 6.6], [2.75, 1.3, 0], 1.35], wall: [[-.25, 1.55, 1.15], [-.27, 1.42, 0], 1.0],
};
// 竖屏另配机位：侧着看，长的那一头往远处收，炉子才放得大。最后一个数越小，凑得越近
const VP = {
  all: [[6.75, 4.4, 7.4], [-.55, 2.05, 0], 1.12], body: [[3.4, 3.1, 7.2], [.55, 2.25, 0], 1.05], pumps: [[-8.6, 3.0, 6.0], [-4.1, 1.5, 0], .95],
  pump1: [[-5.6, 1.7, 3.6], [-5.9, 1.05, 0], .8], pump2: [[-4.5, 1.7, 3.6], [-4.85, 1.1, 0], .8], pump3: [[-3.2, 2.2, 4.2], [-3.55, 1.6, 0], .95],
  pour: [[1.5, 2.3, 4.0], [.2, 1.38, 0], 1.0], mould: [[3.6, 2.6, 5.4], [1.55, 1.4, 0], 1.05], out: [[1.7, 2.45, 5.1], [2.7, 1.3, 0], 1.0], crucible: [[-.12, 1.93, 1.75], [-.50, 1.45, 0], 1.0], mouth: [[.12, 2.35, 1.75], [-.48, 1.62, 0], 1.0],
};
for (const k of [1, 2, 3]) VW['pump' + k] = VW.pumps;
const L = { // 标签：[字, 位置, 跟着哪个组动, 零件]
  main: [['顶加料室', [G.cx, 4.5, 0], '', 'chargebox'], ['熔炼室', [.75, 2.72, .1], '', 'chamber'], ['坩埚和线圈', [G.cx, 1.3, 0], '', 'coil'], ['锭模', [.66, .95, 0], 'car', 'mould'], ['隔离阀', [1.74, 3.0, 0], '', 'gate'], ['锭模室', [2.9, 1.95, 0], '', 'mouldroom'], ['除尘器', [-2.33, 3.0, 0], '', 'filter1'], ['油增压泵', [-3.7, 1.9, 0], '', 'booster'], ['罗茨泵', [-4.85, 1.2, 0], '', 'roots'], ['滑阀泵', [-6, 1.2, 0], '', 'slide'], ['操作台', [4.6, 1.3, 2.3], '', 'desk']],
  coil: [['钢液', [G.cx, 1.45, 0], '', 'melt'], ['铜管线圈', [-.265, 1.36, 0], '', 'coil'], ['磁轭', [-.95, 1.5, 0], '', 'yoke'], ['炉嘴', [-.2, 1.79, 0], '', 'spout'], ['耐火砖', [G.cx, 1.01, 0], '', 'brick']],
  wall: [['烧结层', [-.351, 1.60, 0], '', 'sinter'], ['半烧结层', [-.332, 1.53, 0], '', 'semi'], ['松散层', [-.309, 1.46, 0], '', 'loose'], ['线圈胶泥', [-.284, 1.39, 0], '', 'grout'], ['铜管，中间走水', [-.264, 1.32, 0], '', 'coil']],
  pumps: [['抽气口', [-1.65, 2.35, 0], '', 'vacpipe'], ['除尘器', [-2.33, 2.9, 0], '', 'filter1'], ['主阀', [-3.06, 2.9, 0], '', 'mainvalve'], ['3 油增压泵', [-3.7, 1.95, 0], '', 'booster'], ['2 罗茨泵', [-4.85, 1.3, 0], '', 'roots'], ['1 滑阀泵', [-6, 1.33, 0], '', 'slide']],
  top: [['加料室', [G.cx, 4.6, 0], '', 'chargebox'], ['闸板阀', [G.cx + .3, 3.17, 0], '', 'topvalve'], ['料篮', [G.cx, 3.9, 0], 'basket', 'basket'], ['测温取样枪', [-1.42, 4.05, 0], '', 'lance'], ['合金料仓', [.74, 3.95, 0], '', 'hopper'], ['坩埚', [G.cx, 1.5, 0], '', 'crucible']],
  pour: [['炉嘴', [-.18, 1.84, 0], '', 'spout'], ['中间包', [.9, 1.58, 0], 'car', 'tundish'], ['挡渣墙', [.112, 1.6, 0], 'car', 'weir'], ['过滤片', [.18, 1.46, 0], 'car', 'filter'], ['水口', [.66, 1.34, 0], 'car', 'nozzle'], ['保温帽', [1.13, 1.17, 0], 'car', 'hottop'], ['铸铁锭模', [.66, .75, 0], 'car', 'mould']],
  mould: [['隔离阀', [1.74, 2.8, 0], '', 'gate'], ['锭模车', [.66, .53, 0], 'car', 'car'], ['钢锭', [.66, .9, 0], 'car', 'ingot'], ['锭模室', [3.3, 1.95, 0], '', 'mouldroom']],
};
// ───────── 放一遍：每一段真实多少分钟、放几秒；旁白 ─────────
const SEC = { pump: 11, leak: 5, melt1: 12, charge: 10, melt2: 9, refine: 12, alloy: 15, sample: 6, argon: 6, pour: 17, cool: 6, out: 9 };
const rate = (t) => { const p = C.phaseAt(t); return (p[2] - p[1]) / SEC[p[0]]; };
const CAPS = [[0, 7, '滑阀泵先抽，从大气压抽到 1000 Pa', 'pump1'], [7, 14, '罗茨泵接上，越抽越稀', 'pump2'], [14, 22, '油增压泵喷油蒸气，抽到 1 Pa 以下', 'pump3'], [22, 27, '关主阀，看压力回升多快：测压升率', 'pumps'], [27, 50, '送电。功率一档一档加，让潮气先跑掉', 'crucible'], [50, 72, '底下先化，上面的料慢慢往下沉', 'crucible'], [72, 75, '开闸板，第二篮料往下送', 'top'], [75, 80, '活底打开，料落进钢液', 'top'], [80, 125, '功率再加上来，全部化清', 'crucible'], [125, 183, '精炼：碳抓走氧，变成一氧化碳冒泡跑掉', 'mouth'], [183, 188, '停电，让钢液降一降温', 'mouth'], [188, 194, '加铝', 'top'], [194, 199, '加钛', 'top'], [199, 207, '加铌，送小功率搅匀', 'top'], [207, 213, '枪插下去：测温、取样', 'top'], [213, 215, '充氩气，加一点点镁', 'mould'], [215, 219.4, '隔离阀打开，锭模车开进来', 'mould'], [219.4, 226, '倾翻浇注：过挡渣墙、过滤片，再进锭模', 'pour'], [226, 240, '不动它，等锭子凝固', 'pour'], [240, 250, '锭模车退回锭模室，关阀', 'mould'], [250, 262.1, '锭模室放气，开门出锭', 'out']];

// ───────── 十二页 ─────────
const slider = (id, name, min, max, step, val) => `<label class="s" for="${id}">${name}<output id="${id}-o"></output></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">`;
const seg = (id, items, on) => `<div class="row" id="${id}">${items.map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
const bindSeg = (id, fn) => $$(`#${id} button`).forEach((b) => b.onclick = () => { $$(`#${id} button`).forEach((o) => o.setAttribute('aria-pressed', o === b)); fn(b.dataset.k); });
const cv2 = (id, h) => { const c = $('#' + id), w = c.clientWidth || 360, d = still ? 2 : Math.min(devicePixelRatio || 1, 2); c.style.height = h + 'px'; c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d); x.font = '13px system-ui,"Noto Sans CJK SC",sans-serif'; return [x, w, h]; };
const goBtn = '<button class="act main" id="run">放一遍</button>';
const chargeTable = `<table><tr><th>炉料</th><th>什么时候加</th><th>kg</th></tr>${C.ALLOY.slice().sort((a, b) => a[3] - b[3]).map(([el, n, p, w]) => `<tr><td>${n}</td><td>${w === 1 ? '开头装炉' : '精炼完再加'}</td><td>${F(p / 100 * C.TOTAL, p < 2 ? 1 : 0)}</td></tr>`).join('')}<tr><td><b>合计</b></td><td></td><td><b>${C.TOTAL}</b></td></tr></table>`;

export const STEPS = [
  { nav: '整机', title: '把坩埚关进抽空的罐子里炼钢', view: 'all', cut: 1, labels: L.main, t: 160, range: [0, C.END], html: `
    <button class="act main" id="run">从头炼一炉</button><p>钢罐先抽成真空，再给坩埚里的金属加热。坩埚外面绕着线圈，线圈一通电，里面的金属自己发热，一直到化成钢液。</p>
    <p>为什么要抽真空？铝、钛这些元素碰到空气就烧掉，还会变成渣夹在钢里。抽空以后它们才留得住，钢里原来溶着的氧和氮也会跑出来。航空发动机的高温合金就是这样炼的。</p>
    <p class="sm">一炉 ${F(C.END / 60, 1)} 小时，压成大约两分钟。画面底下的时间条能左右拖，拖到哪，炉子就到哪。</p>
    <h3>这一炉</h3><div class="out"><div>装炉量<b>${C.TOTAL} kg</b></div><div>牌号<b>GH4169</b></div><div>电源<b>${C.RATED} kW、${C.FREQ} Hz</b></div><div>熔化时实际用<b>${C.MELT} kW</b></div><div>最高温度<b>${C.key(C.KT, 160)} ℃</b></div></div>
    <p class="sm">炉型是三室半连续式：加料室、熔炼室、锭模室各隔着一道阀。尺寸参照公开专利和厂家规格表画成一台示意炉，不对应任何一台真炉子。</p>
    <p class="say">懂行的师傅请直接翻到「请师傅检查」，每个数字都能打勾打叉。</p>`, bind() { $('#run').onclick = () => tour(); } },
  { nav: '线圈', title: '线圈不烫，烫的是钢', view: 'crucible', cut: 1, labels: L.coil, t: 170, range: [0, C.END], html: `
    <p>线圈里的电流一秒钟来回 ${C.FREQ} 次，磁场也跟着变。变化的磁场在金属里推出电流，金属就被自己的电流烧热。铜管里一直通着水，摸上去是凉的。</p>
    <p>磁场还有一股往里挤的劲。四周往里推，中间没处去，就鼓起来，同时上下翻两个圈。钢液不用搅拌棒也能搅匀。</p>
    ${slider('fq', '频率', 150, 4000, 50, C.FREQ)}${slider('pw', '功率', 20, C.RATED, 10, C.MELT)}<p class="sm">一开始停在这台炉子熔化时的位置：${C.FREQ} Hz、${C.MELT} kW。${tag('师傅')}</p>
    <canvas class="c" id="pen"></canvas><p class="sm">坩埚的横切面，从左壁到右壁，颜色越深发热越多。${tag('估算')}</p>
    <div class="out"><div>发热集中在外圈<b id="o-d"></b></div><div>中间鼓起<b id="o-h"></b></div><div>线圈端电压<b id="o-v"></b></div><div>线圈电流<b id="o-a"></b></div></div>
    <p class="say" id="o-s"></p>
    <h3>电压为什么不能高</h3><p>空气抽到几十、几百 Pa 的时候，最容易放电。电压一高，线圈对着炉架冒紫光，绝缘就烧了。所以这种炉子宁可用大电流、低电压。1957 年的美国专利里写，早先只敢用 300～400 V。${tag('资料')}</p>
    <p>办法是把 ${G.turns} 匝分成两组并联，每组只有 ${G.turns / 2} 匝，电压低一半。</p><p>频率越高，发热越贴着表面，搅得越轻，电压也越高。这一页按 ${G.turns} 匝算，${C.FREQ} Hz 熔化时有 ${F(C.coilV(C.MELT, C.FREQ) / 10) * 10} V 左右，比常说的 ${C.VOLT} V 高。算法粗，也可能是真炉子匝数更少，这一条还等师傅看。${tag('估算')}</p>`, bind() {
      const run = () => { const f = +$('#fq').value, p = +$('#pw').value, d = C.skin(f), h = C.hump(p, f), v = C.coilV(p, f); $('#fq-o').textContent = f + ' Hz'; $('#pw-o').textContent = p + ' kW'; $('#o-d').textContent = F(d * 1000) + ' mm'; $('#o-h').textContent = F(h * 1000) + ' mm'; $('#o-v').textContent = F(v / 10) * 10 + ' V'; $('#o-a').textContent = F(C.coilA(p, f) / 100) * 100 + ' A';
        $('#o-s').textContent = (h > .075 ? '鼓得太高、翻得太凶：钢液冲刷坩埚壁，渣皮也会卷进去。' : h < .008 ? '几乎不动，加进去的合金不容易搅匀。' : '搅得动，也不算太凶。') + (v > C.VOLT * 1.1 ? `算出来的电压比 ${C.VOLT} V 高，真空里容易放电。要压下来，就减匝数、多并几组，或者降频率。` : `电压压在 ${C.VOLT} V 上下，放电的危险小。`);
        const [x, w, H] = cv2('pen', 70), R = G.R; for (let i = 0; i < w; i++) { const r = (i / w - .5) * 2 * R, k = Math.exp(-2 * (R - Math.abs(r)) / d); x.fillStyle = `rgb(${255 - 50 * k},${226 - 165 * k},${190 - 165 * k})`; x.fillRect(i, 0, 1.5, H); } x.fillStyle = '#1d2628'; x.textAlign = 'center'; x.fillText('中间主要靠搅动传热', w / 2, H / 2 + 5);
        S.force = { hump: h, kW: p }; S.cid = 0; S.set(170); hud(); }; $('#fq').oninput = $('#pw').oninput = run; run(); } },
  { nav: '坩埚', title: '坩埚是砂打出来的，靠第一炉烧硬', view: 'wall', cut: 1, labels: L.wall, t: 170, range: [0, C.END], mark: 'sinter', html: `
    <p>镁砂倒进线圈里，中间放一个铁皮筒当模子，一层一层捣实。头一次升温，挨着铁筒的砂烧结成硬壳，铁筒自己化掉，坩埚就成了。</p>
    <h3>切开看五层 ${tag('资料')}</h3><p class="sm">点一层，模型上会亮。</p><div id="lay">${[['sinter', '烧结层', '硬壳，不漏钢', '#e9ddc6'], ['semi', '半烧结层', '过渡', '#d4c5a7'], ['loose', '松散层', '砂，挡裂缝', '#bdac8d'], ['grout', '玻璃布和线圈胶泥', '隔开、绝缘', '#f0ece2'], ['coil', '线圈铜管', '通水冷却', '#e0935c']].map(([k, a, b, c]) => `<button class="layer" data-k="${k}"><i style="background:${c}"></i>${a}<span>${b}</span></button>`).join('')}</div>
    <p class="say">外面那层砂要一直松着。烧结层裂了，裂缝走到松砂就断了；钢液渗过来，也会在凉砂里冻住。要是整层都烧硬，一条缝就能通到线圈。</p>
    <h3>打一个坩埚</h3><ol><li>查线圈：水压试验不漏，匝间绝缘完好，抹胶泥，烘干。</li><li>贴一层玻璃布或石棉布，坩埚坏了好拆，也让砂能滑动。</li><li>铺底砂，捣实、刮平、量高度。</li><li>放铁皮坩埚模，对正中心，四周距离一样。</li><li>分层加砂，每层先叉出气，再捣实。加新砂前把上一层表面耙毛。</li><li>打炉领、炉嘴，慢慢烘干。</li><li>装一炉干净的铁或返回料，慢升温，烧结。头一两炉当洗炉料。</li></ol>
    <p class="sm">${tag('假设')} 粗细砂的配比、粘结剂、每层厚度、烘烤曲线，各厂都有自己的方子，这里没写死，请师傅补。</p>`, bind() { $$('#lay button').forEach((b) => b.onclick = () => { $$('#lay button').forEach((o) => o.setAttribute('aria-pressed', o === b)); S.mark(b.dataset.k); }); $('#lay button').setAttribute('aria-pressed', true); } },
  { nav: '抽真空', title: '三台泵接力，一台抽不到底', view: 'pumps', cut: 1, labels: L.pumps, t: 0, range: [0, 27], run: 1, html: `
    ${goBtn}<p>气浓的时候和气稀的时候，要用两种办法抽。所以泵排成一队，前一台抽到它抽不动了，后一台接上。</p>
    ${seg('pm', [['slide', '滑阀泵'], ['roots', '罗茨泵'], ['booster', '油增压泵'], ['filter1', '除尘器']], '')}<p id="pm-t" class="sm">点一台，看它肚子里怎么动。</p>
    <table><tr><th>泵</th><th>接手时的炉压</th><th>抽到</th></tr><tr><td>滑阀泵</td><td>大气压</td><td>约 1000 Pa</td></tr><tr><td>罗茨泵</td><td>约 1000 Pa</td><td>约 10 Pa</td></tr><tr><td>油增压泵</td><td>约 10 Pa</td><td>1 Pa 以下</td></tr></table>
    <h3>抽好了，先别急着送电</h3><p>把主阀一关，看压力往回走多快，这叫压升率。这一炉是 ${F(C.pressureRise(), 1)} Pa/h，合格线取 5 Pa/h。${tag('资料')}</p>
    <p>压力回升有两个原因，看曲线的样子就能分开：</p>${slider('lk', '漏孔大小', 0, 10, 1, 1)}${slider('wt', '炉里的潮气', 0, 10, 1, 7)}<canvas class="c" id="rise"></canvas><p class="say" id="rise-s"></p>`, bind() {
      const run = () => { const a = +$('#lk').value, b = +$('#wt').value, f = (m) => .5 + a * .06 * m + b * .22 * (1 - Math.exp(-m / 5)); $('#lk-o').textContent = a ? a : '没有'; $('#wt-o').textContent = b ? b : '烘干了'; const [x, w, h] = cv2('rise', 170), X = (m) => 44 + m / 30 * (w - 58), Y = (p) => h - 28 - p / 21 * (h - 44); x.strokeStyle = '#d5dcdc'; x.fillStyle = '#56656a'; x.lineWidth = 1; for (const p of [0, 10, 20]) { x.beginPath(); x.moveTo(44, Y(p)); x.lineTo(w - 14, Y(p)); x.stroke(); x.textAlign = 'right'; x.fillText(p, 36, Y(p) + 4); } x.textAlign = 'center'; for (const m of [0, 10, 20, 30]) x.fillText(m + (m === 30 ? ' 分' : ''), Math.min(X(m), w - 22), h - 9); x.textAlign = 'left'; x.fillText('Pa', 48, 14); x.strokeStyle = '#1f6fb2'; x.lineWidth = 2; x.beginPath(); for (let m = 0; m <= 30; m++) x.lineTo(X(m), Y(f(m))); x.stroke();
        const r = (f(30) - f(20)) * 6; $('#rise-s').innerHTML = `后 10 分钟折合 <b>${F(r, 1)} Pa/h</b>。` + (r > 5 && a > 1 ? '一直直着往上走，是漏气。去查密封圈、动密封、水冷管接头。' : b > 3 ? '开头快、后面平下来，是潮气和油污在放气。接着抽、烘一烘就好。' : '又低又平，可以送电。'); }; $('#lk').oninput = $('#wt').oninput = run; run();
      bindSeg('pm', (k) => { S.mark(k); look({ slide: [[-5.9, 1.3, 2.9], [-6, .9, 0], 1], roots: [[-4.8, 1.3, 2.5], [-4.85, 1.05, 0], 1], booster: [[-3.4, 1.7, 4.4], [-3.7, 1.35, 0], .9], filter1: [[-2.0, 2.4, 4.6], [-2.33, 1.95, 0], .9] }[k]); $('#pm-t').textContent = PARTS[k][1]; if (k !== 'filter1' && cur.t < 20) seek(k === 'slide' ? 3 : k === 'roots' ? 10 : 20); }); } },
  { nav: '装料熔化', title: '化得慢一点，气才跑得掉', view: 'crucible', cut: 1, labels: L.top, t: 27, range: [27, 125], run: 1, html: `
    ${goBtn}<p>一送电就开大功率，料里的气一下子全冒出来，钢液会溅得到处都是，压力也压不住。所以功率一档一档加，盯着真空表走：压力往上窜，就先把功率降一降。</p>
    <h3>怎么装</h3><ul><li>底下装小料，装紧，先化出一池钢液。</li><li>上面装大料，装松，别互相卡住。</li><li>一篮装不下。第一篮 ${C.FIRST} kg 化得差不多，再从加料室送第二篮 ${F(C.BASE - C.FIRST)} kg。</li><li>容易烧掉的铝、钛、铌先不装，留到精炼完。</li></ul>
    <h3>料单（示例牌号 GH4169）</h3>${chargeTable}<p class="sm">按公开的成分范围取中间值。碳是故意放的，下一页就用它。没算烧损。</p>
    <h3>第二篮怎么进去不漏气</h3><p>加料室就是一道气闸。闸板关着的时候装料，把加料室也抽空，再开闸板。熔炼室从头到尾没见过空气。</p>
    <h3>要多少电</h3><p>把 ${F(C.BASE)} kg 料从常温化成 ${C.key(C.KT, 125)} ℃ 的钢液，要 ${F(C.BASE * C.enthalpy(1440) / 3600)} 度电的热。线圈自己发热、坩埚散热，还要多花不少，熔化期电表走了 ${F(C.energy(27, 125) / 3600)} 度。${tag('估算')}</p>` },
  { nav: '精炼', title: '让碳把氧带走', view: 'mouth', cut: 1, labels: [['钢液', [G.cx, 1.45, 0], '', 'melt']], t: 125, range: [125, 185], run: 1, html: `
    ${goBtn}<p>钢液里的碳和氧碰到一起，变成一氧化碳。它是气体，在真空里一冒出来就被抽走，不留渣。这是真空炉最值钱的本事：平常炼钢要靠铝去抓氧，抓完的氧化铝会留在钢里当夹杂。</p>
    <div class="out"><div>氧<b id="r-o"></b></div><div>氮<b id="r-n"></b></div></div><p class="sm">随上面的时间走。${tag('假设')}</p>
    <h3>真空表读数很低，锅底却冒不出泡</h3><p>钢液很重，每深 1 厘米就多压 ${F(C.RHO * 9.8 * .01)} Pa。气泡要顶得住这个重量才长得出来。拉一拉看：</p>
    ${slider('px', '炉内压力', 0, 4, .1, .2)}${slider('ox', '钢液里的氧', 5, 80, 1, 40)}<canvas class="c" id="deep"></canvas><p class="say" id="deep-s"></p><p class="sm">碳按 ${C.key(C.KC, 160).toFixed(3)}% 算。平衡常数借用铁液的，只看个大概。${tag('估算')}</p>
    <h3>所以到后面靠搅</h3><p>氧越少，气泡越只能在表面那一层长。把底下的钢液翻上来见见真空，比把真空再抽低一点管用。</p>
    <h3>也不能一直炼</h3><p>温度高、时间长，坩埚里的氧化镁会反过来被碳啃掉，把氧和镁送回钢里。氧降到底以后又往回走，就该收手了。锰这类容易挥发的元素也一直在跑。</p>`, bind() {
      const run = () => { const p = 10 ** +$('#px').value, o = +$('#ox').value, pco = C.key(C.KC, 160) * o / 1e4 / .0023 * 101325, d = C.bubbleDepth(p, pco), D = C.TOTAL / C.RHO / G.area; $('#px-o').textContent = C.fmtP(p); $('#ox-o').textContent = o + ' ppm'; const [x, w, h] = cv2('deep', 190), x0 = w * .2, x1 = w * .8, y0 = 16, y1 = h - 12, dd = Math.min(1, d / D) * (y1 - y0); x.fillStyle = '#e9ddc6'; x.fillRect(x0 - 16, y0 - 10, x1 - x0 + 32, y1 - y0 + 20); const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#f6b25a'); g.addColorStop(1, '#d9631f'); x.fillStyle = g; x.fillRect(x0, y0, x1 - x0, y1 - y0); x.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const v = ((i * .618) % 1), y = y0 + dd - v * dd; if (dd > 3) { x.globalAlpha = .9; x.beginPath(); x.arc(x0 + 8 + ((i * .377) % 1) * (x1 - x0 - 16), y + 2, 1.5 + 4 * v * Math.min(1, dd / 60), 0, 7); x.fill(); } } x.globalAlpha = 1; x.strokeStyle = '#1d2628'; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(x0, y0 + dd); x.lineTo(w - 4, y0 + dd); x.stroke(); x.setLineDash([]); x.fillStyle = '#1d2628'; x.textAlign = 'left'; x.fillText(d <= 0 ? '不冒泡' : d >= D ? '到底' : F(d * 100, 1) + ' cm', x1 + 20, Math.min(h - 6, y0 + dd + (dd > 24 ? -6 : 18)));
        $('#deep-s').textContent = d <= 0 ? '压力太高，气泡一个也长不出来。' : `气泡最深只能在 ${d >= D ? '锅底' : F(d * 100, 1) + ' 厘米'} 处长出来。` + (p < 100 ? '压力已经很低，再往下抽，这个深度也几乎不变。' : '把压力再抽低，还能更深一些。'); }; $('#px').oninput = $('#ox').oninput = run; run(); } },
  { nav: '加合金', title: '最怕烧的，最后才加', view: 'top', cut: 1, labels: L.top, t: 185, range: [185, 219], run: 1, html: `
    ${goBtn}<p>铝和钛抢氧抢得最凶。要是一开始就装进去，它们会变成渣。等碳把氧收拾干净了再加，才能留在钢里起作用。</p>
    <table><tr><th>时间</th><th>动作</th><th></th></tr>${[[183, '停电降温', '1540 → 1500 ℃'], [189.5, '加铝', F(C.kg('Al'), 1) + ' kg'], [195, '加钛', F(C.kg('Ti'), 1) + ' kg'], [200, '加铌', F(C.kg('Nb'), 1) + ' kg'], [208, '测温、取样', F(C.key(C.KT, 209)) + ' ℃'], [213, '充氩、加镁', '约 20 kPa']].map(([t, a, b]) => `<tr><td>${C.fmtT(t)}</td><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <p>每加一样，送点功率搅几分钟，再加下一样。加铝的时候会自己发热，温度往上跳，所以先降温再加。${tag('资料')} 顺序和加入温度各厂不同，请师傅看。</p>
    <h3>测温取样</h3><p>枪从斜管插下来，热电偶只在钢液里待几秒，读完就烧掉，下次换新的。枪和炉子之间有自己的阀，换枪头不用破真空。</p>
    <h3>为什么要充氩</h3><p>镁在这个温度早就该变成气了，真空里一加就飞光。先充一点氩气压住，再加，马上浇。锰也是这个道理。</p>
    <p class="say">倾翻之前，枪、溜管、料篮都要收回去。它们没退到位，倾翻就不许动，这是必须有的联锁。</p>` },
  { nav: '浇注', title: '绕着炉嘴翻，钢流不挪窝', view: 'pour', cut: 1, labels: L.pour, t: 218.8, range: [218.8, 227], run: 1, html: `
    ${goBtn}<p>翻转的轴心就在炉嘴尖上。这样从头倒到尾，出钢点几乎不动，中间包才接得住。</p>
    <div class="out"><div>倾角<b id="r-a"></b></div><div>坩埚里还剩<b id="r-m"></b></div></div>
    <h3>一路上的三道关</h3><ol><li><b>挡渣墙</b>：渣轻，浮在上面，被墙拦住，干净的钢液从墙底下钻过去。</li><li><b>过滤片</b>：像海绵的陶瓷，拦住小渣。</li><li><b>水口</b>：孔径约 ${F(G.nozzle * 1000)} mm，三个一样大，三支锭子一起涨。</li></ol>
    <p>浇的时候线圈还留着一点电。磁场把浮渣推向坩埚后侧，不跟着钢流出来，钢液温度也更匀。${tag('资料')} 功率给多少没查到，这里画的是 ${F(C.key(C.KW, C.POUR[0]))} kW 慢慢降到 ${F(C.key(C.KW, C.POUR[1]))} kW。${tag('假设')}</p>
    <h3>快慢怎么定</h3><p>浇太慢，钢液在路上就凉了，锭子表面起皱、分层。浇太快，会溅、会卷渣，缩孔也深。这一炉 ${C.TOTAL} kg 浇 ${C.POURMIN} 分钟，${tag('资料')} 出钢 ${C.key(C.KT, C.POUR[0])} ℃，比开始凝固的温度高 ${C.key(C.KT, C.POUR[0]) - C.LIQ} ℃。${tag('假设')}</p>
    <h3>浇之前要做的</h3><ul><li>中间包烤到发红。凉的、潮的都会让第一股钢液炸溅。</li><li>锭模干净、干燥，对准水口。</li><li>隔离阀开到位，锭模车锁住。</li></ul>` },
  { nav: '出锭', title: '锭子红着的时候不能见空气', view: 'mould', cut: 1, labels: L.mould, t: 226, range: [226, C.END], run: 1, html: `
    ${goBtn}<p>浇完先不动。锭子从外往里、从下往上凝固，最后缩的地方在头上，留下一个坑，叫缩孔。保温帽就是为了把缩孔赶到最上头，回头切掉。</p>
    <ol><li>等锭子凝透，这一炉等 ${C.ph('cool')[2] - C.ph('cool')[1]} 分钟。</li><li>开隔离阀，锭模车退回锭模室，关阀。</li><li>只给锭模室放气。熔炼室还是真空，马上能装下一炉。</li><li>开门，吊出锭模，脱模，切头去尾，送去重熔或锻造。</li></ol>
    <h3>坩埚也要歇一歇</h3><p>看一看里面：有没有裂缝，炉领有没有结瘤，渣线那一圈吃掉多深。别让它急冷，一凉一热最容易裂。</p>
    <h3>要停炉开盖的话</h3><ul><li>关增压泵的加热，等油凉了再停前级泵。热油碰上空气会氧化，甚至着火。</li><li>慢慢放气，等炉内降下来再开盖。</li><li>炉壁和除尘器里的黑灰是极细的金属粉，猛一见空气可能自燃。别用普通吸尘器吸。</li><li>进炉膛前先通风、测氧。氩气比空气重，沉在底下，人进去没有感觉就会晕倒。</li></ul>` },
  { nav: '出毛病', title: '三种最要命的毛病', view: 'crucible', cut: 1, labels: L.coil, t: 60, range: [0, C.END], html: `
    ${seg('ft', [['bridge', '搭桥'], ['leak', '漏炉'], ['arc', '线圈放电']], 'bridge')}<div id="ft-t"></div>
    <h3>必须有的联锁</h3><table><tr><th>条件不满足</th><th>炉子就不许</th></tr>${[['线圈水流量、水温正常', '送电'], ['炉压够低，或已充够氩', '送高功率'], ['料篮、测温枪、溜管收回', '倾翻'], ['隔离阀开到位', '锭模车过门'], ['锭模车在位、锁住', '倾翻'], ['两边压力一样', '开隔离阀、闸板阀']].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <p class="say">最怕的是水碰到钢液。水一下子变成汽，体积涨一千多倍，加上生成的氢气，罐子关着就是一颗炸弹。所以炉上都有防爆口，水路也要能远远地切断。</p>`, bind() {
      const T = { bridge: ['底下化了，上面的料互相卡住，架成一座桥。桥和钢液中间是空的，热传不上去。功率还照样给，底下那点钢液就越烧越烫，能把坩埚底烧穿。', ['看得出来：压力和料面都不动，观察孔里看见料壳', '马上降功率，不要硬加', '用捣料杆捅，或者把坩埚往前倾一点，让热钢液去化它', '根子在装料：大料横着放、装太紧']], leak: ['烧结层裂了，钢液顺着缝往外钻，碰到铜管就把它烧穿，管里的水喷进来。', ['看得出来：漏炉报警（线圈对钢液的绝缘突然掉下来），真空忽然变坏，电流乱跳', '立刻停电', '还能倾翻就赶快把钢液倒进锭模或接盘', '按本厂规程处理线圈水：铜管已经破了就切断，没破就保住冷却']], arc: ['炉压在几十到几百 Pa 这一段，气体最容易导电。线圈和炉架之间冒紫光，接着就打火，把绝缘烧成黑道。', ['看得出来：观察孔里有紫光，功率表乱跳，电源跳闸', '降电压，或者停电继续抽', '清掉线圈上的金属粉和水汽，破损的绝缘重新包', '充氩以后也要小心这一段压力']] };
      const run = (k) => { $('#ft-t').innerHTML = `<p>${T[k][0]}</p><ul>${T[k][1].map((s) => `<li>${s}</li>`).join('')}</ul>`; S.cid = 0; S.set(k === 'bridge' ? 60 : k === 'arc' ? 45 : 170, k); cur.t = S.s.t; hud(); look(k === 'leak' ? [[-.05, 1.35, 2.1], [-.38, 1.15, 0], 1] : 'crucible'); }; bindSeg('ft', run); run('bridge'); } },
  { nav: '请师傅检查', title: '请师傅挑毛病', view: 'body', cut: 1, labels: L.main, t: 160, range: [0, C.END], html: `
    <p>页面是照专利和公开资料做的，做的人没炼过钢。上次您指出来的已经改好，您认可的不用再看。这次只剩 ${CHECKS.filter((c) => c.todo).length} 条，不对的写上该是多少。写了就存在这台设备上，关掉再开还在。</p>
    <p class="sm">依据分五种：${tag('师傅')} 照您说的改的；${tag('资料')} 专利、厂家表里有；${tag('通识')} 书上常见；${tag('估算')} 按公式算的；${tag('假设')} 查不到，先按常见做法填的，最需要您看。</p>
    <p id="ck-n" class="say"></p>${seg('ck-f', [['todo', '这次要看的'], ['left', '还没看的'], ['all', '全部']], 'todo')}<div id="ck"></div>
    <h3>还有什么漏了、画错了</h3><textarea id="ck-all" rows="4" placeholder="比如：缺了哪个零件，哪一步顺序反了，您当年的炉子是怎么做的"></textarea>
    <div class="row"><button class="act main" id="ck-copy">复制检查结果</button></div><p class="sm" id="ck-m">复制以后粘贴到微信或邮件，发回来就能照着改。</p><textarea id="all" hidden readonly rows="8" aria-label="检查结果"></textarea>`, bind() { checks(); } },
  { nav: '依据', title: '东西是照什么做的', view: 'all', cut: 0, labels: L.main, t: 160, range: [0, C.END], html: `
    <ul class="src">${SRC.map(([k, n, d, u]) => `<li>${tag(k)}${u ? `<a href="${u}" target="_blank" rel="noopener">${n}</a>` : `<b>${n}</b>`}<br>${d}</li>`).join('')}</ul>
    <h3>哪些是画的人自己定的</h3><ul><li>整台炉子是按上面几份资料拼出来的示意炉，尺寸自己配的。</li><li>气泡、流动的小点、油蒸气都放大了，数量也少得多。</li><li>${F(C.END / 60, 1)} 小时的时间表是编的一炉，前后数字互相对得上，但不是哪一炉的真记录。</li><li>锭模车、泵、电缆的外形是示意。</li></ul>
    <h3>一炉的时间表</h3><table><tr><th>开始</th><th>阶段</th><th>分钟</th></tr>${C.PH.map(([, a, b, n]) => `<tr><td>${C.fmtT(a)}</td><td>${n}</td><td>${b - a}</td></tr>`).join('')}</table>` },
];

// ───────── 请师傅检查 ─────────
const data = store.get('check', { a: {}, n: {}, all: '' }); let filt = 'todo';
{ const old = data.rev || {}; let ch = false; for (const [n, v] of Object.entries(REV)) if (old[n] !== v) { delete data.a[n - 1]; delete data.n[n - 1]; ch = true; } if (ch) { data.rev = { ...REV }; store.set('check', data); } } // 改过数字的条目，旧答案作废
const seen = (i) => data.a[i] || !CHECKS[i].todo;
function checks() {
  const W = { ok: '对', no: '不对', q: '说不准' }, count = () => { const td = CHECKS.map((_, i) => i).filter((i) => CHECKS[i].todo), k = td.filter((i) => data.a[i]).length; $('#ck-n').textContent = k ? `这次要看的，看了 ${k} / ${td.length} 条，不对的 ${td.filter((i) => data.a[i] === 'no').length} 条` : `这次要看 ${td.length} 条，还没开始`; }, save = () => { store.set('check', data); count(); };
  const draw = () => { let g = ''; $('#ck').innerHTML = CHECKS.map((c, i) => { if (filt === 'todo' && !c.todo || filt === 'left' && seen(i)) return ''; const h = c.g !== g ? `<h3>${g = c.g}</h3>` : ''; return `${h}<div class="chk" data-i="${i}"><p>${i + 1}. ${c.q}</p><p class="v">${c.v}${tag(c.tag)}${c.todo ? '' : tag('师傅认可')}</p>${c.why ? `<p class="sm">${c.why}</p>` : ''}<div class="row">${Object.entries(W).map(([k, t]) => `<button data-a="${k}" aria-pressed="${data.a[i] === k}">${t}</button>`).join('')}</div><textarea rows="1" aria-label="该是多少" placeholder="该是多少，为什么" ${data.a[i] && data.a[i] !== 'ok' || data.n[i] ? '' : 'hidden'}></textarea></div>`; }).join('') || '<p>这一类都看完了。</p>';
    $$('#ck .chk').forEach((el) => { const i = el.dataset.i, ta = $('textarea', el); ta.value = data.n[i] || ''; ta.oninput = () => { data.n[i] = ta.value; save(); }; $$('button', el).forEach((b) => b.onclick = () => { const k = b.dataset.a; if (data.a[i] === k) delete data.a[i]; else data.a[i] = k; $$('button', el).forEach((o) => o.setAttribute('aria-pressed', data.a[i] === o.dataset.a)); ta.hidden = !(data.a[i] && data.a[i] !== 'ok') && !ta.value; save(); }); }); };
  filt = 'todo'; draw(); count(); bindSeg('ck-f', (k) => { filt = k; draw(); }); const al = $('#ck-all'); al.value = data.all; al.oninput = () => { data.all = al.value; save(); };
  $('#ck-copy').onclick = async () => { const s = report(), o = $('#all'); let ok = false; try { await navigator.clipboard.writeText(s); ok = true; } catch { o.hidden = false; o.value = s; o.select(); try { ok = document.execCommand('copy'); } catch { /* 手动复制 */ } } if (!ok) { o.hidden = false; o.value = s; } $('#ck-m').textContent = ok ? '已经复制，去粘贴发送就行。' : '这个浏览器不让自动复制，请长按下面的框，全选、复制。'; };
}
const report = () => { const W = { ok: '对', no: '不对', q: '说不准' }, bad = [], good = []; CHECKS.forEach((c, i) => { const a = data.a[i], n = (data.n[i] || '').trim(); if (!a && !n) return; if (a === 'ok' && !n) good.push(i + 1); else bad.push(`${i + 1}. [${a ? W[a] : '备注'}] ${c.q}：${c.v}\n   师傅说：${n || '（没写）'}`); }); return ['真空感应熔炼炉 检查结果', '', ...(bad.length ? bad : ['没有打叉的']), '', `打勾的：${good.length ? good.join('、') : '无'}`, `没看的：${CHECKS.map((_, i) => i + 1).filter((k) => !seen(k - 1)).join('、') || '无'}`, '', '其他意见：' + (data.all.trim() || '无')].join('\n'); };

// ───────── 记录曲线：三条各用各的刻度，上面一条是阶段 ─────────
const chart = $('#chart'), INK = { p: '#1f6fb2', T: '#c2491d', k: '#6b4fa0' }; let geo = null;
function drawChart() {
  const w = chart.clientWidth, h = chart.clientHeight; if (!w) return; const d = still ? 2 : Math.min(devicePixelRatio || 1, 2); if (chart.width !== Math.round(w * d) || chart.height !== Math.round(h * d)) { chart.width = Math.round(w * d); chart.height = Math.round(h * d); } const x = chart.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
  if (sheet.on && !sheet.curve) return drawBar(x, w, h);
  const small = sheet.on || h < 110, [a, b] = cur.range, L0 = small ? 46 : 62, R0 = w - 10, top = small ? 18 : 22, bot = h - (small ? 14 : 18), X = (t) => L0 + (t - a) / (b - a) * (R0 - L0), n = 3, gap = 5, H = (bot - top - gap * 2) / n; geo = { L0, R0, a, b }; x.font = `${small ? 11 : 12}px system-ui,"Noto Sans CJK SC",sans-serif`; x.textBaseline = 'middle';
  const pn = C.phaseAt(cur.t); C.PH.forEach(([k, p, q, name]) => { const x0 = Math.max(L0, X(p)), x1 = Math.min(R0, X(q)); if (x1 - x0 < 1) return; const on = pn[0] === k; x.fillStyle = on ? '#2f6656' : '#d9e1df'; x.fillRect(x0 + .5, 0, x1 - x0 - 1, top - 5); x.fillStyle = on ? '#fff' : '#3d4a4e'; x.textAlign = 'center'; if (x.measureText(name).width < x1 - x0 - 4) x.fillText(name, (x0 + x1) / 2, (top - 5) / 2 + .5); if (on) { x.fillStyle = '#2f665614'; x.fillRect(x0, top - 5, x1 - x0, bot - top + 5); } });
  const lanes = [['压力', 'p', (t) => 1 - Math.log10(Math.max(.3, C.heatAtLite(t).p) / .3) / Math.log10(4e5)], ['料温', 'T', (t) => 1 - C.heatAtLite(t).T / 1650], ['功率', 'k', (t) => 1 - C.heatAtLite(t).kW / (C.MELT * 1.1)]];
  lanes.forEach(([name, k, f], i) => { const y = top + i * (H + gap); x.fillStyle = '#fff'; x.fillRect(L0, y, R0 - L0, H); x.fillStyle = '#3d4a4e'; x.textAlign = 'left'; x.fillText(name, small ? 6 : 16, y + H / 2); x.fillStyle = INK[k]; x.fillRect(small ? 34 : 46, y + H / 2 - 4, 8, 8); x.strokeStyle = INK[k]; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); for (let q = 0; q <= 420; q++) { const t = a + (b - a) * q / 420; x.lineTo(X(t), y + 2 + clampY(f(t)) * (H - 4)); } x.stroke(); const cx = X(cur.t), cy = y + 2 + clampY(f(cur.t)) * (H - 4); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, 5.5, 0, 7); x.fill(); x.fillStyle = INK[k]; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill(); });
  x.strokeStyle = '#1d2628'; x.lineWidth = 1; x.beginPath(); x.moveTo(X(cur.t), top - 5); x.lineTo(X(cur.t), bot); x.stroke(); x.fillStyle = '#56656a'; const st = [1, 2, 5, 10, 20, 30, 60].find((q) => X(a + q) - X(a) >= 46) || 60; for (let t = Math.ceil(a / st) * st; t <= b + .01; t += st) { const px = X(t); x.textAlign = px > R0 - 16 ? 'right' : px < L0 + 14 ? 'left' : 'center'; x.fillText(C.fmtT(t), Math.min(px, R0), h - (small ? 6 : 8)); } x.textAlign = 'left'; if (!small) x.fillText('时:分', 16, h - 8);
}
const clampY = (v) => C.clamp(v);
// 竖屏平时只留一条时间条：一格一段，手指拖着走
function drawBar(x, w, h) {
  const [a, b] = cur.range, L0 = 6, R0 = w - 14, X = (t) => L0 + (t - a) / (b - a) * (R0 - L0), y0 = 7, y1 = 28, pn = C.phaseAt(cur.t), cx = X(cur.t); geo = { L0, R0, a, b }; x.font = '12px system-ui,"Noto Sans CJK SC",sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
  for (const [k, p, q, name] of C.PH) { const x0 = Math.max(L0, X(p)), x1 = Math.min(R0, X(q)), on = pn[0] === k; if (x1 - x0 < 1) continue; x.fillStyle = on ? '#2f6656' : '#d3dcda'; x.fillRect(x0 + .5, y0, x1 - x0 - 1, y1 - y0); x.fillStyle = on ? '#fff' : '#3d4a4e'; if (on) { x.fillStyle = '#e8794a'; x.fillRect(cx - 1.5, 3, 3, y1); x.fillStyle = '#fff'; } if (x.measureText(name).width < x1 - x0 - 4) x.fillText(name, (x0 + x1) / 2, (y0 + y1) / 2 + .5); }
  x.fillStyle = '#c2491d'; x.beginPath(); x.arc(cx, y1 + 1, 6, 0, 7); x.fill(); const s = pn[3], sw = x.measureText(s).width; if (sw < Math.min(R0, X(pn[2])) - Math.max(L0, X(pn[1])) - 4) return; x.fillStyle = '#1d2628'; x.textAlign = 'left'; x.fillText(s, cx + 11 + sw > w ? cx - 11 - sw : cx + 11, h - 9);
}

// ───────── 状态、播放 ─────────
const cur = { i: -1, t: 160, range: [0, C.END], play: false, tour: false, view: '' }; let S;
function hud() { const s = S.s; $('#g-t').textContent = C.fmtT(s.t); $('#g-p').textContent = C.fmtP(s.p); $('#g-T').textContent = F(S.fault === 'bridge' ? 1620 : s.T) + ' ℃'; $('#g-k').textContent = F(s.kW) + ' kW'; const put = (id, v) => { const e = $(id); if (e) e.textContent = v; }; put('#r-o', F(s.O) + ' ppm'); put('#r-n', F(s.N) + ' ppm'); put('#r-a', F(s.tilt * 180 / Math.PI) + '°'); put('#r-m', F(s.M) + ' kg'); chart.setAttribute('aria-valuenow', F(s.t)); chart.setAttribute('aria-valuetext', C.fmtT(s.t) + ' ' + s.phase[3]); drawChart(); const c = CAPS.find((q) => s.t >= q[0] && s.t < q[1]), show = (cur.play || cur.tour || STEPS[cur.i].run && s.t > STEPS[cur.i].range[0] + .01) && c; $('#cap').hidden = !show; if (sheet.on) { S.top = 34; S.pad = sheet.h + $('#dock').offsetHeight + (show ? 40 : 0); } else S.top = show ? 128 : 68; if (show) $('#cap').textContent = c[2]; if (show && cur.play && cur.view !== c[3]) { cur.view = c[3]; look(c[3]); } }
export function seek(t, keep) { cur.t = C.clamp(t, cur.range[0], cur.range[1]); if (S.fault || S.force) { S.fault = null; S.force = null; S.cid = 0; } S.set(cur.t, null); if (!keep) stop(); hud(); }
// ───────── 竖屏的说明抽屉：low 只露标题，mid 露几行字，high 全是字 ─────────
const mq = matchMedia('(max-width:600px), (max-width:820px) and (orientation:portrait)'), sheet = { on: false, at: 'mid', h: 0, auto: false, curve: false }, sheetH = (k) => { const H = $('main').clientHeight; return k === 'high' ? H : k === 'low' ? $('#grab').offsetHeight + $('#body h2').offsetHeight + 6 + $('#panel footer').offsetHeight : Math.round(C.clamp(H * .37, 236, H * .6)); };
const look = (v, now) => { cur.look = v; S.view(typeof v === 'string' ? sheet.on && VP[v] || VW[v] : v, now); };
function applySheet(h) { sheet.h = h; document.documentElement.style.setProperty('--sh', h + 'px'); S.setInset([28, h + $('#rec').offsetHeight]); if (S.s) S.pad = h + $('#dock').offsetHeight + ($('#cap').hidden ? 0 : 40); }
function setSheet(k, now) { if (!sheet.on) return; sheet.at = k; $('#panel').dataset.at = k; $('#less').textContent = { low: '看说明', mid: '只看模型', high: '回到模型' }[k]; if (k === 'low') $('#body').scrollTop = 0; const a = sheet.h, b = sheetH(k), t0 = performance.now(), id = sheet.id = (sheet.id || 0) + 1; if (now || still) return applySheet(b); const f = (t) => { if (sheet.id !== id) return; const q = C.clamp((t - t0) / 260); applySheet(a + (b - a) * C.ease(q)); if (q < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
function layout() { const on = mq.matches, flip = on !== sheet.on; sheet.on = on; $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', false); if (on) { S.size(); setSheet(sheet.at, true); } else { delete $('#panel').dataset.at; S.inset = null; S.pad = $('#dock').offsetHeight; S.size(); } if (flip && cur.look) look(cur.look, true); if (S.s) hud(); }
function bindSheet() {
  let d = null, moved = false, low = false; const down = (e) => { moved = false; low = e.currentTarget.id === 'body'; d = { y: e.clientY, h: sheet.h, v: 0, py: e.clientY, pt: e.timeStamp, id: e.pointerId, el: e.currentTarget }; }, move = (e) => { if (!d || e.pointerId !== d.id) return; const dy = d.y - e.clientY; if (!moved && Math.abs(dy) < 7) return; if (!moved) { moved = true; sheet.id = (sheet.id || 0) + 1; d.el.setPointerCapture(d.id); } d.v = (d.py - e.clientY) / Math.max(1, e.timeStamp - d.pt); d.py = e.clientY; d.pt = e.timeStamp; applySheet(C.clamp(d.h + dy, sheetH('low'), sheetH('high'))); };
  const up = () => { if (d && moved) { const ks = ['low', 'mid', 'high'], aim = sheet.h + d.v * 180; sheet.auto = false; setSheet(ks.reduce((a, b) => Math.abs(sheetH(b) - aim) < Math.abs(sheetH(a) - aim) ? b : a)); } d = null; };
  for (const el of [$('#grab'), $('#body')]) { el.addEventListener('pointerdown', (e) => { if (el.id === 'grab' || sheet.on && sheet.at === 'low') down(e); }); } addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const tap = (k) => { if (moved) return; sheet.auto = false; setSheet(k); }; $('#more').onclick = () => tap('high'); $('#less').onclick = () => tap(sheet.at === 'mid' ? 'low' : 'mid'); $('#body').addEventListener('click', () => { if (low && sheet.at === 'low') tap('mid'); low = false; }); // 要求按下时就是收起的，免得“从头炼一炉”刚收起又弹开
  const m = $('#menu'), n = $('#nav'), open = (v) => { n.classList.toggle('open', v); m.setAttribute('aria-expanded', v); }; m.onclick = (e) => { e.stopPropagation(); open(!n.classList.contains('open')); }; addEventListener('pointerdown', (e) => { if (!e.target.closest('header')) open(false); });
}
function stop() { cur.play = false; $('[data-t=play]').textContent = '播放'; const r = $('#run'); if (r && cur.i > 0) r.textContent = '放一遍'; if (r && !cur.i) r.textContent = '从头炼一炉'; }
function play() { if (cur.t >= cur.range[1] - .05) cur.t = cur.range[0]; cur.play = true; cur.view = ''; S.fault = null; S.force = null; S.cid = 0; if (!S.cutTo) tool('cut'); $('[data-t=play]').textContent = '暂停'; const r = $('#run'); if (r) r.textContent = '暂停'; $('#tip').hidden = true; S.mark(null); if (sheet.on && sheet.at !== 'low') { sheet.auto = true; setSheet('low'); } }
function tour() { if (cur.play) return stop(); cur.t = 0; S.setLabels([], false); play(); }
function tool(t) { if (t === 'play') return cur.play ? stop() : play(); if (t === 'home') { look(STEPS[cur.i].view); return; } if (t === 'curve') { sheet.curve = !sheet.curve; document.documentElement.classList.toggle('curve', sheet.curve); $('[data-t=curve]').setAttribute('aria-pressed', sheet.curve); if (sheet.curve && sheet.at === 'mid') { sheet.auto = true; setSheet('low'); } else applySheet(sheet.h); hud(); return; } if (t === 'cut') { S.cutTo = S.cutTo ? 0 : 1; if (still) { S.cutNow = S.cutTo ? 0 : 3; } } if (t === 'tags') { S.showLab = !S.showLab; if (!S.labels.length) S.setLabels(STEPS[cur.i].labels, true); } $('[data-t=cut]').setAttribute('aria-pressed', !!S.cutTo); $('[data-t=tags]').setAttribute('aria-pressed', !!S.showLab); S.dirty = 60; }
function tip(part) { const p = PARTS[part]; $('#tip').hidden = !p; S.mark(p ? part : null); if (p) { $('#tip').innerHTML = `<button aria-label="关掉">×</button><b>${p[0]}</b><p>${p[1]}</p>`; $('#tip button').onclick = () => tip(null); } }
export function go(i, now) {
  cur.i = i; const s = STEPS[i]; stop(); $$('#nav button').forEach((b, k) => { b.setAttribute('aria-current', k === i); if (k === i) { const n = $('#nav'); n.scrollLeft = b.offsetLeft - n.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2; } }); $('#body').innerHTML = `<h2>${s.title}</h2>${s.html}`; $('#body').scrollTop = 0; $('#menu').textContent = (i ? i + ' ' : '') + s.nav; $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', false); document.documentElement.classList.toggle('home', !i); $('#prev').disabled = !i; $('#next').disabled = i === STEPS.length - 1; $('#next').textContent = STEPS[i + 1] ? '下一步：' + STEPS[i + 1].nav : '完'; tip(null);
  cur.range = s.range; cur.t = s.t; S.fault = null; S.force = null; S.cid = 0; S.cutTo = s.cut; if (still) S.cutNow = s.cut ? 0 : 3; S.setLabels(s.labels, !sheet.on || i !== 0); S.set(cur.t, null); $('[data-t=cut]').setAttribute('aria-pressed', !!s.cut); $('[data-t=tags]').setAttribute('aria-pressed', !!S.showLab); hud(); if (s.run) { $('#run').onclick = () => cur.play ? stop() : (cur.t = s.range[0], play()); } s.bind?.(); if (sheet.on) { const k = i > 9 ? 'high' : sheet.at === 'low' && !sheet.auto ? 'low' : 'mid'; sheet.auto = false; setSheet(k, now); } if (s.mark) S.mark(s.mark); look(s.view, now); try { history.replaceState(null, '', '#' + i); } catch { /* file:// 不让改也没关系 */ }
}
function step(dt) { if (cur.play) { const p = cur.i === 7 ? .42 : rate(cur.t); cur.t = Math.min(cur.range[1], cur.t + p * dt); S.set(cur.t, null); hud(); if (cur.t >= cur.range[1]) { stop(); hud(); } } S.tick(dt); }

function boot() {
  $('#nav').innerHTML = STEPS.map((s, i) => `<button>${i ? i + ' ' : ''}${s.nav}</button>`).join(''); const big = store.get('big', false), setBig = (v) => { document.documentElement.classList.toggle('big', v); $('#big').setAttribute('aria-pressed', v); store.set('big', v); }; setBig(big);
  S = new Stage($('#gl'), $('#stage'), { still, lite: Q.has('lite') }); S.pad = $('#dock').offsetHeight; bindSheet(); S.onpick = (p) => tip(p); $('#load').remove();
  $$('#nav button').forEach((b, i) => b.onclick = () => go(i)); $('#prev').onclick = () => go(cur.i - 1); $('#next').onclick = () => go(cur.i + 1); $$('#tools button').forEach((b) => b.onclick = () => tool(b.dataset.t)); $('#big').onclick = () => { setBig(!document.documentElement.classList.contains('big')); layout(); };
  let dn = null; $('#gl').addEventListener('pointerdown', (e) => dn = [e.clientX, e.clientY]); $('#gl').addEventListener('pointerup', (e) => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 7) tip(S.pick(e.clientX, e.clientY)); dn = null; });
  const at = (e) => { const r = chart.getBoundingClientRect(); seek(geo.a + (e.clientX - r.left - geo.L0) / (geo.R0 - geo.L0) * (geo.b - geo.a)); }; let drag = false; chart.addEventListener('pointerdown', (e) => { drag = true; chart.setPointerCapture(e.pointerId); at(e); }); chart.addEventListener('pointermove', (e) => drag && at(e)); for (const n of ['pointerup', 'pointercancel']) chart.addEventListener(n, () => drag = false); chart.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[e.key]; if (k) { seek(cur.t + k * (cur.range[1] - cur.range[0]) / 200); e.preventDefault(); } });
  const h = parseInt(location.hash.slice(1)); sheet.on = mq.matches; go(STEPS[h] ? h : 0, true); new ResizeObserver(layout).observe($('#stage')); addEventListener('hashchange', () => { const k = parseInt(location.hash.slice(1)); if (STEPS[k] && k !== cur.i) go(k); });
  // 显卡资源被系统收回后重画
  $('#gl').addEventListener('webglcontextlost', (e) => e.preventDefault()); $('#gl').addEventListener('webglcontextrestored', () => { S.shadow = true; S.dirty = 60; });
  if (!still) { let last = performance.now(); const loop = (n) => { requestAnimationFrame(loop); if (document.hidden) { last = n; return; } S.adapt(n - last); const dt = Math.max(0, Math.min(.1, (n - last) / 1000)); last = n; step(dt); }; requestAnimationFrame(loop); }
  window.__vim = { S, C, VW, VP, sheet, setSheet, look, STEPS, cur, go: (i) => go(i, true), seek, play, report, run: (s, q = .05) => { for (let k = 0; k < s; k += q) step(q); }, snap: (i, t, v) => { go(i, true); if (t !== undefined) seek(t); look(v || STEPS[i].view, true); S.clock = 3; S.tick(.016); } }; window.__ready = true;
}
boot();
