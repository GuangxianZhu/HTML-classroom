// 第 7 步「五轴上手」：网页上的操作面板。按键规则在 hmi.js，三维在 stage.js，这里只管画屏幕、接按键、换机位
import { Hmi, KEYS, SOFT, MODES, PROG, STAGES, TOPZ, PIV, SEAT, LEN, cutPath, pose5 } from './hmi.js';

const D = Math.PI / 180, MONO = 'ui-monospace,Consolas,Menlo,monospace', CN = 'system-ui,"Microsoft YaHei","Noto Sans CJK SC",sans-serif';
let pic; // 仿真页的刀路俯视图，线多，只画一次
function simPic() {
  if (pic) return pic; pic = document.createElement('canvas'); pic.width = pic.height = 376; const g = pic.getContext('2d'); g.translate(188, 188); g.scale(2.7, 2.7); g.lineWidth = .75;
  cutPath().K.forEach((k, i, A) => { const q = A[i - 2]; if (!k.cut || i % 2 || !q?.cut || q.k !== k.k) return; const a = pose5(k.kp, k.s, k.t).p, b = pose5(q.kp, q.s, q.t).p; g.strokeStyle = k.k === 0 ? '#ffb52e' : '#3b8fa6'; g.beginPath(); g.moveTo(b[0], -b[1]); g.lineTo(a[0], -a[1]); g.stroke(); }); return pic;
}
// ---------- 屏幕：600 × 330，网页和三维操作台画的是同一张 ----------
export function drawScreen(g, h, want) {
  const s = h.s, R = (x, y, w, q, c) => { g.fillStyle = c; g.fillRect(x, y, w, q); }, X = (t, x, y, px = 19, c = '#d6e9f0', f = CN, w = '') => { g.font = `${w} ${px}px ${f}`; g.fillStyle = c; g.fillText(t, x, y); }, right = (t, x, y, px, c, f, w) => { g.textAlign = 'right'; X(t, x, y, px, c, f, w); g.textAlign = 'left'; };
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; if (!s.power) return R(0, 0, 600, 330, '#080c0f');
  R(0, 0, 600, 330, '#0d1a24'); if (s.boot) { X('系统启动中', 230, 150, 28); R(150, 180, 300, 10, '#1d3a4c'); R(150, 180, 300 * (1 - s.boot / 2.2), 10, '#4cc3a5'); return; }
  // 顶栏
  R(0, 0, 600, 38, '#1d3a4c'); X(MODES[s.mode], 12, 27, 22, '#fff', CN, '700'); X(s.loaded ? 'O0007 叶轮' : '未选程序', 84, 26, 18, '#a9c8d4'); const st = s.estop ? ['急停', '#ff7a66'] : s.alarm ? ['报警', '#ff7a66'] : !s.servo ? ['未上力', '#ffc35c'] : s.cyc ? (s.held ? ['保持', '#ffc35c'] : ['运行中', '#7ff0b0']) : ['就绪', '#7ff0b0']; right(st[0], 588, 27, 21, st[1], CN, '700');
  let x = 208; for (const [on, t] of [[s.sbk, '单段'], [s.dry, '空跑'], [s.tcp, '跟随']]) { if (!on) continue; R(x, 8, 52, 23, '#e8a33c'); X(t, x + 7, 26, 18, '#201503', CN, '600'); x += 60; }
  // 坐标
  const tip = h.tip, q = h.pos, L = LEN[h.tool], w = s.wcs ? (s.tcp ? [tip[0], tip[1], tip[2] - TOPZ] : [q.x, q.y, q.n - L - PIV - SEAT - TOPZ]) : [q.x, q.y - 170, q.n - 1400]; X(s.wcs ? '工件坐标 G54' : '机床坐标', 12, 60, 16, '#8fb0bd');
  ['X', 'Y', 'Z', 'A', 'C'].forEach((n, i) => { const y = 92 + i * 37, home = s.homed[n], v = i < 3 ? w[i] : i === 3 ? q.a / D : ((q.c / D) % 360 + 360.0005) % 360, sel = s.axis === n && ['jog', 'mpg', 'home'].includes(s.mode); if (sel) R(6, y - 28, 272, 35, '#22485c'); X(n, 14, y, 28, i < 3 ? '#8ff0c0' : '#ffd07a', MONO, '700'); right(home ? (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3) : '- - - -', 246, y, 28, home ? (i < 3 ? '#8ff0c0' : '#ffd07a') : '#64808b', MONO, '700'); if (i > 2 && home) X('°', 248, y, 22, '#ffd07a'); });
  X(`S ${s.rpm}`, 14, 268, 18, '#d6e9f0', MONO); X(`倍率 ${s.ovr}%`, 124, 268, 18, s.ovr < 100 ? '#ffc35c' : '#d6e9f0'); X(h.tool === 'ball' ? 'T5' : 'T10', 236, 268, 18, '#d6e9f0', MONO);
  // 右半边：看停在哪一页
  const px = 296, row = (i) => 72 + i * 30; R(286, 46, 2, 228, '#1d3a4c');
  const page = s.cyc === 'run' ? 'run' : s.mode === 'mdi' ? 'mdi' : s.mark && s.mode === 'jog' ? 'mark' : s.page;
  if (page === 'run' || (page === 'prog' && s.loaded)) {
    const cur = s.block, first = PROG.findIndex((p) => p[1] === cur), top = Math.max(0, Math.min(PROG.length - 7, first - 2)); PROG.slice(top, top + 7).forEach(([c, b], i) => { const on = page === 'run' && b === cur; if (on) R(290, row(i) - 21, 304, 28, '#27414c'); X(on && b === 4 ? h.live() : c.replaceAll('@', '..'), px, row(i), 18, on ? '#fff' : '#9fb9c4', MONO); });
    if (page === 'run') X(s.chan ? `第 ${s.chan}/7 条流道 · 快放 ${s.fast} 倍` : '剩余距离', px, 282 - 6, 17, '#ffc35c'); if (page === 'run') s.chan ? 0 : right(s.dtg.toFixed(2) + ' mm', 590, 276, 20, '#ffc35c', MONO, '700');
  } else if (page === 'prog') { X('程序列表', px, row(0), 18, '#8fb0bd'); R(290, 82, 300, 40, want === 'load' ? '#e8a33c' : '#22485c'); X('O0007  叶轮', px + 4, 109, 20, want === 'load' ? '#201503' : '#fff', CN, '600'); X('O0012  支架', px + 4, 150, 20, '#6f8a95'); X('O0031  热机', px + 4, 188, 20, '#6f8a95'); }
  else if (page === 'mdi') { X('录入', px, row(0), 18, '#8fb0bd'); R(290, 84, 300, 92, '#08121a'); (!s.warm ? ['S6000 M3', 'G4 P600'] : !s.loaded ? ['（空）'] : ['T5 M6', 'G0 X0 Y-40 Z..']).forEach((t, i) => X(t, px + 6, 116 + i * 34, 22, '#fff', MONO)); X(!s.warm ? '主轴转起来，保持 10 分钟' : s.loaded ? '换刀，停到毛坯边上' : '', px, 208, 18, '#a9c8d4'); }
  else if (page === 'mark') { const e = h.off, bad = e > .01; X('刀尖偏离记号', px, row(0), 20, '#8fb0bd'); X(e < .001 ? '0.000' : e.toFixed(bad && e > 1 ? 1 : 3), px, 142, 58, bad ? '#ff7a66' : '#7ff0b0', MONO, '700'); X('毫米', px + (e > 1 ? 160 : 190), 142, 20, '#a9c8d4'); X(s.tcp ? '跟随开：X Y Z 自动补' : '跟随关：只有摇篮在动', px, 190, 20, '#d6e9f0'); }
  else if (page === 'tool') { X('刀号', px, row(0), 17, '#8fb0bd'); X('长度', 390, row(0), 17, '#8fb0bd'); X('磨损', 520, row(0), 17, '#8fb0bd'); [['T1', '95.000', '0.000'], ['T3', '130.000', '0.000'], ['T5', s.toolLen ? '146.000' : '- - -', '0.000'], ['T10 探头', '172.000', '']].forEach((r, i) => { if (i === 2) R(290, 84 + i * 36, 304, 32, '#22485c'); X(r[0], px, 108 + i * 36, 19, i === 2 ? '#fff' : '#9fb9c4', CN); right(r[1], 488, 108 + i * 36, 19, i === 2 ? '#8ff0c0' : '#9fb9c4', MONO); right(r[2], 590, 108 + i * 36, 19, '#9fb9c4', MONO); }); X(s.mode === 'jog' ? '按【启动】测量 T5' : '到【手动】模式才能测量', px, 260, 18, '#ffc35c'); }
  else if (page === 'wcs') { X('G54 工件零点', px, row(0), 18, '#8fb0bd'); [['顶面 Z', s.wcs || s.touch], ['圆心 X', s.wcs], ['圆心 Y', s.wcs], ['转盘中心', true]].forEach(([n, ok], i) => { X(n, px, 108 + i * 34, 20); right(i === 3 ? '出厂已校准' : ok ? '已测' : '- - -', 590, 108 + i * 34, 20, ok ? '#8ff0c0' : '#64808b'); }); X(s.wcs ? '都有了' : s.ready && !s.touch ? '切到【手轮】，往下碰' : s.mode === 'jog' ? '按【启动】测量' : '到【手动】模式才能测量', px, 260, 18, '#ffc35c'); }
  else if (page === 'sim') { if (!s.simOK) X('先选程序', px, row(0), 20); else { g.drawImage(simPic(), 346, 48, 188, 188); X(`碰撞 0 处 · 摇篮翻到 ${h.simR.A.toFixed(0)}°`, px, 268, 19, '#7ff0b0'); } }
  else { X('现在的状态', px, row(0), 18, '#8fb0bd'); [['五轴回零', h.allHome], ['毛坯夹紧', !!s.part && s.partK >= 1], ['5 号刀长', !!s.toolLen], ['工件零点', s.wcs], ['程序', s.loaded], ['门', !s.doorOpen]].forEach(([n, ok], i) => { X(n, px, 104 + i * 31, 20); right(ok ? (n === '门' ? '关好' : '好了') : n === '门' ? '开着' : '还没', 590, 104 + i * 31, 20, ok ? '#7ff0b0' : '#ffc35c'); }); }
  // 底下的消息栏
  const m = h.msg; R(0, 284, 600, 46, m.ok ? '#132c3a' : '#8d2418'); let z = 22; g.font = `600 ${z}px ${CN}`; while (z > 13 && g.measureText(m.t).width > 576) g.font = `600 ${--z}px ${CN}`; X(m.t, 12, 315, z, '#fff', CN, '600');
}

const VIEW = { panel: [[.66, 1.45, 2.1], [1.02, 1.3, .83]], wide: [[1.75, 1.75, 2.35], [0, 1.13, 0]], door: [[.5, 1.72, 2.25], [0, 1.12, .05]], take: [[.3, 1.42, .86], [0, 1.05, .16]], setter: [[.5, 1.42, .86], [.02, 1.13, 0]], probe: [[.3, 1.25, .5], [0, 1.09, 0]], mark: [[.36, 1.26, .5], [0, 1.08, .01]], air: [[.62, 1.55, 1.05], [0, 1.16, 0]], cut: [[.3, 1.36, .5], [0, 1.1, 0]] };
const STV = ['panel', 'wide', 'wide', 'door', 'setter', 'probe', 'panel', 'mark', 'air', 'cut', 'door', 'panel'];

export const html = `<h2>先让它认得家，再让它切</h2><p class="lead">照着发亮的键按。按错没事，屏幕会说为什么。</p>
<div class="hmi"><div class="chips" id="chips" role="group" aria-label="跳到某一段">${STAGES.map((q, i) => `<button data-st="${i}" title="${q[1]}">${i + 1} ${q[0]}</button>`).join('')}</div>
<div class="do"><div><small id="doS"></small><b id="doT" aria-live="polite"></b></div><button id="help" class="go">替我按</button></div>
<div class="op"><div class="scr"><canvas id="scr" width="600" height="330" role="img" aria-label="操作屏"></canvas><p id="dead" hidden></p><button id="load0007" data-key="load" aria-label="选中程序 O0007 叶轮" hidden></button></div>
<div class="soft">${SOFT.map(([k, t]) => `<button data-key="${k}">${t}</button>`).join('')}</div>
<div class="keys">${KEYS.map(([k, cn, en, c]) => `<button data-key="${k}" class="k ${c}">${cn}<small>${en}</small></button>`).join('')}</div>
<div class="knobs"><div class="dial" id="dial" role="slider" tabindex="0" aria-label="手轮，左右方向键转动" aria-valuenow="0" hidden><i></i><span id="dialT"></span></div><label class="sl">倍率：走多快<output id="ovro">100%</output><input type="range" id="ovr" min="0" max="120" step="5" value="100"></label></div></div>
<p class="why card" id="why"></p>
<div class="row" id="ctl"><button id="film">自动演示</button><button id="fresh">从头来</button><button id="eyeP" aria-pressed="false">凑近看操作台</button></div></div>
<h3>整个流程就一句话</h3><p>先保证<b>机床自己</b>没问题（开机、回零、热机），再告诉它<b>刀和料</b>在哪（装夹、刀长、零点），最后<b>一点点放手</b>（仿真、空跑、单段、全速）。</p>
<h3>五轴比三轴多出来的事</h3><ul><li><b>A、C 也要回零</b>：摇篮歪一点，后面全歪。</li><li><b>刀长必须准</b>：三轴差一点只是切深了；五轴一歪头，左右也跟着偏。</li><li><b>转盘中心必须准</b>：机床靠它推算工件转到了哪，要定期校准。</li><li><b>刀尖跟随要打开</b>：工件歪了，X、Y、Z 自动去追。程序里是 G43.4 这一行。</li><li><b>空跑要盯摇篮</b>：三轴只怕刀往下扎，五轴还怕工件和转盘翻上来撞主轴。</li></ul>
<h3>按错会怎样</h3><ul><li>没回 Z 就想动桌子：拒绝，刀还在低处。</li><li>门开着按启动：拒绝。</li><li>主轴还在转就开门：门锁着。</li><li>没量刀长、没找零点就按启动：拒绝。</li></ul><p>这几条都能在上面试。真机的拦截没这么全：<b>零点找错了、刀长写错了，它照样走</b>。所以才有后面的仿真、空跑、单段。</p>
<h3>换一家机床，名字不一样</h3><table><tr><th>这里叫</th><th>别家的写法</th></tr><tr><td>刀尖跟随</td><td>FANUC：G43.4<br>西门子：TRAORI<br>海德汉：M128<br>Haas：G234</td></tr><tr><td>回零</td><td>REF、ZERO RETURN、过参考点</td></tr><tr><td>录入</td><td>MDI、MDA</td></tr><tr><td>保持</td><td>FEED HOLD、进给停止</td></tr></table>
<div class="row"><button data-go="8">下一步：仿真算什么</button></div>
<p class="src">面板是原创示意，键的位置和联锁各厂不同，上真机以那台的说明书为准。依据：松急停、复位清报警、再回零，见 <a href="https://www.haascnc.com/service/online-operator-s-manuals/hdc-3-5ax-operator-s-service-manual/hdc-3-5ax---operation.html">Haas 五轴机操作手册</a>；开机后确认断电信息、上控制电压、过参考点，见 <a href="https://manualsdir.com/manuals/798980/heidenhain-itnc-530-606-42x-02.html?page=53">海德汉 iTNC 530 手册</a>；首件用单段和低倍率，见 <a href="https://mmsonline.com/columns/verifying-cnc-program-correctness-step-3">Modern Machine Shop</a> 和 <a href="https://www.cimco.com/documentation/online/cncbook/en/Ch06_RunCNCProgram.html">CIMCO</a>；G234 见 <a href="https://www.haascnc.com/service/codes-settings.type=gcode.machine=mill.value=G234.html">Haas</a>。刀长、转速、时间是示意值；挖流道的刀路是网页现算的，只算粗挖，真零件还有精修。</p>`;

export function enter({ S, $, $$, sub, still, setTick }) {
  let h, want = '', was = '', eye = '', close = false, film = false, wait = 0, down = '', downT = 0, acc = 1, rep = 0, held = null, shown = -1, seen = ''; const g = $('#scr').getContext('2d'), g3 = S.mc.screen.g, ovr = $('#ovr'), dial = $('#dial'), keys = $$('[data-key]');
  S.setFive(true);
  const lit = () => { const s = h.s, L = new Set(); if (!s.power || s.boot) return L; L.add(s.mode).add(s.page); for (const k of ['servo', 'tcp', 'sbk', 'dry']) if (s[k]) L.add(k); if (s.part) L.add('clamp'); if (s.doorOpen) L.add('door'); L.add(s.axis); if (s.cyc && !s.held) L.add('start'); if (s.held) L.add('hold'); L.add('power'); return L; };
  const look = (now) => { const st = h.stage, k = close ? 'panel' : h.s.part === 'done' ? 'take' : h.s.doorOpen ? 'door' : (st === 5 || st === 7 || st === 9) && (h.ch || h.pos.n > 1310) ? 'air' : STV[st], sh = close || h.s.doorOpen || k === 'panel' || k === 'door'; S.shell(sh, h.s.doorOpen ? 1 : 0, now); if (k !== eye) { eye = k; S.view(...VIEW[k], now); } };
  const ui = () => {
    const s = h.s, n = h.next(), L = lit(); want = n.key; drawScreen(g, h, want); drawScreen(g3, h, want); S.mc.screen.tex.needsUpdate = true; S.panelKeys(L, want, down); S.g.estop.position.z = s.estop ? -7 : 0; S.lamp(s.estop || s.alarm ? 2 : s.cyc && !s.held ? 0 : 1); if (!s.power) S.lamp(-1);
    for (const b of keys) { const k = b.dataset.key; b.classList.toggle('want', k === want || (want === 'wheel' && k === 'minus')); b.classList.toggle('on', L.has(k)); if (k === 'estop') b.classList.toggle('in', s.estop); if (k === 'mult') b.innerHTML = `×${s.mult}<small>手轮档</small>`; }
    dial.hidden = s.mode !== 'mpg'; $('#dead').hidden = s.power; $('#dead').textContent = h.msg.t; if (want !== was) { was = want; const e = want === 'wheel' ? dial : want === 'ovr' ? ovr.parentNode : keys.find((b) => b.dataset.key === want && b.id !== 'load0007'), b = $('#body').getBoundingClientRect(), r = e?.getBoundingClientRect(); if (r?.height && r.bottom > b.bottom - 6) $('#body').scrollBy({ top: r.bottom - b.bottom + 12, behavior: still ? 'auto' : 'smooth' }); }
    $('#load0007').hidden = !(s.power && !s.boot && s.page === 'prog' && !s.loaded && !s.cyc && s.mode !== 'mdi'); dial.classList.toggle('want', want === 'wheel'); $('i', dial).style.transform = `rotate(${s.wheel * 3.6}deg)`; $('#dialT').textContent = `一格 ${s.mult / 1000}`; dial.setAttribute('aria-valuenow', s.wheel); if (+ovr.value !== s.ovr) ovr.value = s.ovr; $('#ovro').textContent = s.ovr + '%'; ovr.parentNode.classList.toggle('want', want === 'ovr');
    $('#doS').textContent = n.st < STAGES.length ? `第 ${n.st + 1} 段，共 ${STAGES.length} 段 · ${STAGES[n.st][0]}` : '做完了'; if (seen !== n.cn + n.why) { seen = n.cn + n.why; $('#doT').textContent = n.cn; $('#why').innerHTML = `<b>为什么</b>${n.why}`; } $('#help').disabled = !n.key || film; $('#film').textContent = film ? '停下，我自己按' : '自动演示';
    if (shown !== n.st) { shown = n.st; $$('#chips button').forEach((b, i) => { b.setAttribute('aria-current', i === n.st); b.classList.toggle('past', i < n.st); if (i === n.st) $('#chips').scrollTo({ left: b.offsetLeft - $('#chips').clientWidth / 2 + b.offsetWidth / 2, behavior: still ? 'auto' : 'smooth' }); }); }
  };
  const flash = (k) => { down = k; downT = .18; const b = keys.find((q) => q.dataset.key === k); if (b) { b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 160); } };
  const act = (k) => { if (k) flash(k); h.tick(1e-6); look(); ui(); };
  const bring = () => { const b = $('#body'), at = (q) => q.getBoundingClientRect(), room = at(b).height; if (at($('.op')).bottom - at(b).top <= room) return; b.scrollTop += at(at($('.op')).bottom - at($('.chips')).top < room + 60 ? $('.chips') : $('.do')).top - at(b).top - 4; }; // 一屏放不下时，直接停在面板上
  const press = (k) => { film = false; const ok = h.press(k); act(k); if (!ok) { const c = $('.scr'); c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); } };
  const load = (st) => { h = new Hmi(); if (st) h.jump(st); eye = ''; close = false; $('#eyeP').setAttribute('aria-pressed', false); S.poseHmi(h); look(still); ui(); };
  S.onKey = press; keys.forEach((b) => { const k = b.dataset.key; b.onclick = () => { if (rep > 1) { rep = 0; return; } press(k); }; if (k === 'minus' || k === 'plus') { b.onpointerdown = () => { rep = 0; held = k; }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { held = null; }; } });
  ovr.oninput = () => { film = false; h.setOvr(+ovr.value); act(); };
  let a0 = null, left = 0; const ang = (e) => { const r = dial.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) / D; };
  dial.onpointerdown = (e) => { dial.setPointerCapture(e.pointerId); a0 = ang(e); left = 0; film = false; }; dial.onpointermove = (e) => { if (a0 === null) return; const a = ang(e); let d = a - a0; if (d > 180) d -= 360; if (d < -180) d += 360; a0 = a; left += d / 3.6; const n = Math.trunc(left); if (n) { left -= n; h.wheel(n); act(); } }; dial.onpointerup = dial.onpointercancel = () => { a0 = null; };
  dial.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); h.wheel(d); act(); } };
  $('#help').onclick = () => { if (want === 'wheel') { wait = -1; return; } act(h.auto()); }; $('#film').onclick = () => { if (!film && h.stage >= STAGES.length) load(0); film = !film; wait = .4; ui(); }; $('#fresh').onclick = () => { film = false; load(0); $('.chips').scrollIntoView({ block: 'start' }); }; $('#eyeP').onclick = (e) => { close = !close; e.currentTarget.setAttribute('aria-pressed', close); look(); };
  $$('#chips button').forEach((b) => { b.onclick = () => { film = false; load(+b.dataset.st); }; });
  load(/^s\d+$/.test(sub || '') ? Math.min(STAGES.length - 1, +sub.slice(1) - 1) : 0); bring();
  setTick((dt) => {
    const i = h.i, m = h.msg; h.tick(dt); if (held) { rep += dt * 14; if (h.s.mode === 'mpg' && rep > 5) { h.wheel(held === 'plus' ? 1 : -1); } else if (rep > 5) rep = 5; }
    if (want === 'wheel' && (film || wait === -1)) { h.wheel(-1); } else if (wait === -1) wait = 0; else if (film) { wait -= dt; if (wait <= 0) { const k = h.next().key; if (k) { act(h.auto()); wait = h.stage === 9 ? 1.1 : 1.5; } else if (h.stage >= STAGES.length) film = false; else wait = .3; } }
    if (downT > 0 && (downT -= dt) <= 0) down = ''; S.poseHmi(h); look(); if (h.s.cutting && !h.s.held && h.s.ovr) S.spray([0, S.noseY - LEN.ball + 2, 0], 2);
    acc += dt; if (acc > .1 || i !== h.i || m !== h.msg) { acc = 0; ui(); } return h.s.rpm ? 38 : 0;
  });
  return { get h() { return h; }, load };
}
