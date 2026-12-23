import * as L from './logic.js';
import {makeLaunch} from './rocket3d.js';
import {still} from '../stage3.js';
import {$, $$, el, clamp, lerp, css, plot, font, loop, quiz, card, copy, done, initBar, seen} from '../ui.js';
initBar();

// ---------- 发射
const view = $('#v'), hud = el('div', {class: 'hud'}), say = el('div', {class: 'say'}), H = {};
for (const [k, n] of [['t', '起飞后'], ['a', '高度'], ['f', '三个燃料电池'], ['s', '地面屏幕']]) { H[k] = el('span', {}); hud.append(H[k].box = el('div', {}, el('small', {}, n), H[k])); }
view.append(hud, say); const W = makeLaunch(view), S = {t: L.T.from, play: false};
const READ = [['燃料电池 1', 25, 'A'], ['母线 A', 28, 'V'], ['电池', 0, 'A'], ['氧罐', 900, 'psi'], ['氢罐', 245, 'psi'], ['冷却液', 75, '°F']], cells = READ.map(([n]) => { const b = el('span', {}); const d = el('div', {}, el('small', {}, n), b); $('#ee').append(d); d.b = b; return d; });
let junk = 0; const J = '0123456789-/?#*';
function show(dt = 0) {
  const t = S.t, s = L.state(t), mm = Math.floor(t / 60), ss = Math.floor(t % 60); if (W) W.time = t;
  H.t.textContent = `${mm} 分 ${String(ss).padStart(2, '0')} 秒`; H.a.textContent = `约 ${L.alt(t).toFixed(1)} km`; H.f.textContent = s.cells ? '接着' : '全断开'; H.f.box.className = s.cells ? 'good' : 'bad'; H.s.textContent = s.garbled ? '乱码' : '正常'; H.s.box.className = s.garbled ? 'bad' : 'good';
  junk += dt; const roll = junk > .11; if (roll) junk = 0;
  cells.forEach((c, i) => { const [, v, u] = READ[i]; if (s.garbled) { if (roll || !c.g) c.b.textContent = Array.from({length: 4}, () => J[Math.random() * J.length | 0]).join(''); c.g = 1; c.className = 'g'; } else { c.g = 0; c.className = ''; const x = s.cells ? v : [0, 24, 38, v, v, v][i]; c.b.textContent = `${i < 3 ? (x + (x ? Math.sin(t * 3 + i) * .3 : 0)).toFixed(1) : x} ${u}`; } });
  const a = [[L.T.hit1, 3.6, '雷击！闪电顺着塔尖穿过火箭，从尾焰接到地面。'], [L.T.hit2, 3.6, '第二下。飞船的姿态平台也转晕了。'], [L.T.aux - 7, 6, '阿伦：“把 SCE 拨到辅助档。”'], [L.T.aux, 8, '开关一拨，数全回来了。'], [L.T.fc, 9, '燃料电池一个一个接回来。继续去月球。']].find(([k, d]) => t >= k && t < k + d); say.textContent = a ? a[2] : ''; say.className = 'say' + (t >= L.T.aux - 7 ? ' good' : a ? ' bad' : '');
  $('#h-t').value = (t - L.T.from) / (L.T.to - L.T.from) * 1000;
}
const TELL = t => t < L.T.hit1 ? '起飞顺利，数都正常。外面在下雨。' : t < L.T.hit2 ? '六个数在同一瞬间变乱。燃料电池、氧罐、冷却液，彼此没什么关系，偏偏一起乱。' : t < L.T.aux - 7 ? '火箭还在稳稳往上飞。它有自己的制导，不归飞船管。' : t < L.T.fc ? '现在能看清了：燃料电池断开，电池在硬撑。看得清，才修得了。' : '先把“眼睛”修好，再修真正的毛病。顺序不能反。';
const tick = dt => { if (S.play) { S.t += dt * (Math.abs(S.t - 37.5) < 2.5 || Math.abs(S.t - 53) < 2.5 ? 1 : S.t > 60 && S.t < 100 ? 7 : 2.6); if (S.t >= L.T.to) { S.t = L.T.to; S.play = false; $('#h-play').textContent = '再来一遍'; done('s1'); } } show(dt); W?.frame(dt); };
if (W) W.S.onframe = tick; else loop(view, tick).go();
$('#h-play').onclick = () => { if (S.play) { S.play = false; $('#h-play').textContent = '接着飞'; return; } if (S.t >= L.T.to - .1) S.t = L.T.from; S.play = true; $('#h-play').textContent = '暂停'; };
$$('[data-j]').forEach(b => b.onclick = () => { S.t = +b.dataset.j; S.play = true; $('#h-play').textContent = '暂停'; if (S.t > 100) done('s1'); });
$('#h-t').oninput = e => { S.play = false; $('#h-play').textContent = '接着飞'; S.t = lerp(L.T.from, L.T.to, e.target.value / 1000); show(); };
setInterval(() => { $('#h-tell').textContent = TELL(S.t); }, 200); show();

// ---------- 猜谁坏了
const gTry = new Set(); let g0 = null;
const gb = L.GUESS.map(([k, n]) => el('button', {class: 'btn', type: 'button', onclick() { g0 = k; gTry.add(k); gdraw(); }}, n)); $('#g-o').append(...gb);
function gdraw() {
  const g = L.GUESS.find(x => x[0] === g0); gb.forEach((b, i) => b.setAttribute('aria-pressed', L.GUESS[i][0] === g0));
  $('#g-tab').replaceChildren(el('thead', {}, el('tr', {}, el('th', {}, '看什么'), el('th', {}, '真的看到'), el('th', {}, g ? '它坏了应该是' : ''))), el('tbody', {}, L.SEE.map(([k, n]) => el('tr', {}, el('th', {scope: 'row'}, n), el('td', {}, L.REAL[k]), el('td', {class: g ? g[2][k] === L.REAL[k] ? 'y' : 'n' : ''}, g ? g[2][k] : '')))));
  if (!g) return; const m = L.match(g0), t = $('#g-tell'); t.className = 'tell ' + (m === 10 ? 'good' : 'bad'); t.innerHTML = `<b>十样对上 ${m} 样。</b>${g[3]}`; if (m === 10) done('s2');
}
gdraw();

// ---------- SCE 电压
const Q = {v: 28, m: 'pri', run: 0}; let ph = 0;
const sce = plot($('#sce'), .42, (c, w, h) => {
  const ok = L.sceOk(Q.v, Q.m), ink = css('--ink'), n = 5, bx = w * .5, bw = Math.min(118, w * .27), sx = w * .17, ex = w * .86, y = i => h * .16 + i * h * .17, live = ok ? css('--go') : css('--stop'); c.textBaseline = 'middle'; c.font = font(13);
  ['电流', '电压', '氧罐', '氢罐', '温度'].forEach((s, i) => { c.fillStyle = ink; c.textAlign = 'left'; c.fillText(s, 6, y(i)); c.strokeStyle = css('--go'); c.lineWidth = 2; c.beginPath(); for (let x = sx; x <= bx - bw / 2; x += 3) { const q = y(i) + Math.sin(x * .09 - ph * 5 + i * 1.7) * 4; x === sx ? c.moveTo(x, q) : c.lineTo(x, q); } c.stroke(); c.strokeStyle = live; c.beginPath(); for (let x = bx + bw / 2; x <= ex - 34; x += 3) { const q = y(i) + (ok ? Math.sin(x * .09 - ph * 5 + i * 1.7) * 4 : (Math.sin(x * 12.9 + i * 78 + Math.floor(ph * 12) * 3.1) * 43758 % 1) * 8); x === bx + bw / 2 ? c.moveTo(x, q) : c.lineTo(x, q); } c.stroke(); });
  c.fillStyle = css('--plate'); c.beginPath(); c.roundRect(bx - bw / 2, h * .06, bw, h * .88, 7); c.fill(); c.fillStyle = css('--plate-ink'); c.textAlign = 'center'; c.font = font(19, 700); c.fillText('SCE', bx, h * .36); c.font = font(13.5); c.fillText(Q.m === 'pri' ? '正常档' : '辅助档', bx, h * .53); c.fillStyle = ok ? css('--lamp-go') : css('--lamp-stop'); c.beginPath(); c.arc(bx, h * .72, 7, 0, 7); c.fill();
  c.strokeStyle = css('--ink3'); c.lineWidth = 6; c.beginPath(); c.roundRect(ex - 30, h * .2, Math.min(68, w - ex + 24), h * .48, 5); c.stroke(); c.fillStyle = css('--crt'); c.fill(); c.fillStyle = ok ? css('--crt-ink') : '#F3B35A'; c.font = font(15); c.fillText(ok ? Q.v.toFixed(0) + ' V' : '?#/9', ex + 1, h * .44); c.fillStyle = ink; c.font = font(13); c.fillText('地面', ex + 1, h * .8);
}, 170, 260);
function vUpd() { const ok = L.sceOk(Q.v, Q.m), t = $('#v-tell'); $('#v-v').value = Q.v; $('#v-o').textContent = Q.v.toFixed(1) + ' 伏'; $('#v-pri').setAttribute('aria-pressed', Q.m === 'pri'); $('#v-aux').setAttribute('aria-pressed', Q.m === 'aux'); t.className = 'tell ' + (ok ? 'good' : 'bad'); t.innerHTML = ok ? Q.v < L.VMIN.pri ? '<b>低电压也能干活。</b>地面看清楚了，才发现真正的毛病是燃料电池断开。' : '<b>电够，数都对。</b>' : '<b>传感器都好好的，出来的数全是乱的。</b>五根线同时乱，因为它们共用一个盒子。'; sce(); }
const sl = loop($('#sce'), dt => { ph += dt; if (Q.run) { Q.v = Math.max(18.5, Q.v - dt * 26); if (Q.v <= 18.5) Q.run = 0; vUpd(); } else sce(); }); sl.go();
$('#v-v').oninput = e => { Q.v = +e.target.value; Q.run = 0; vUpd(); }; $('#v-pri').onclick = () => { Q.m = 'pri'; vUpd(); }; $('#v-aux').onclick = () => { Q.m = 'aux'; vUpd(); }; $('#v-hit').onclick = () => { Q.v = 28; Q.m = 'pri'; Q.run = 1; vUpd(); }; vUpd();

// ---------- 传送带
const F = {f: null, obs: {}, cost: 0, over: false, hint: null, wins: 0}, order = [];
function pickF() { if (!order.length) order.push(...L.FAULTS.map(x => x.id).sort(() => Math.random() - .5)); return order.pop(); }
function newF(id) { Object.assign(F, {f: id || pickF(), obs: {motor: 0}, cost: 0, over: false, hint: null}); $('#f-tell').className = 'tell'; $('#f-tell').textContent = '早上八点，传送带按了启动不转。从哪看起？'; fdraw(); }
function probe(n) {
  if (F.over || n in F.obs) return; const v = L.read(n, F.f); F.obs[n] = v; F.cost += L.NODES[n][1]; F.hint = null; const r = L.rest(F.obs), t = $('#f-tell');
  const what = n === 'cond' ? v === 'ok' ? '条件全满足，程序该输出了。' : `“${L.BR[+v[1]][0]}”这一条没满足，别的都满足。` : v ? '好的。' : '不对。';
  if (r.length === 1) { F.over = true; F.wins++; const f = L.FAULTS.find(x => x.id === F.f), e = L.expert(F.f).cost; t.className = 'tell good'; t.innerHTML = `<b>找到了：${f.t}。</b>${f.fix} 你用了 ${F.cost} 分钟，老手 ${e} 分钟。${F.cost <= e ? '和老手一样快。' : F.cost > 20 ? '下次先看中间，再往两头走。' : ''}`; if (F.wins >= 2) done('s4'); else t.innerHTML += ' 再换一个试试。'; }
  else { t.className = 'tell'; t.innerHTML = `<b>${L.NODES[n][0]}：${what}</b>还剩 ${r.length} 种可能。`; }
  fdraw();
}
function fdraw() {
  const r = L.rest(F.obs), col = v => v === 0 || typeof v === 'string' && v !== 'ok' ? 'var(--lamp-stop)' : v === undefined ? 'var(--lamp-off)' : 'var(--lamp-go)';
  $('#f-score').innerHTML = `<span>已经花了<b>${F.cost} 分钟</b></span><span>还剩可能<b>${r.length} 种</b></span>`;
  const WW = 400, X = i => 52 + i * 98.6, bw = 92, out = [], posn = {motor: [200, 34], relay: [200, 104], out: [200, 174], cond: [200, 244]}; L.BR.forEach((_, i) => { posn['in' + i] = [X(i), 340]; posn['sen' + i] = [X(i), 420]; posn['real' + i] = [X(i), 500]; });
  const ln = (a, b) => { const [x1, y1] = posn[a], [x2, y2] = posn[b]; out.push(x1 === x2 ? `<path d="M${x1} ${y1 + 24}V${y2 - 24}" stroke="var(--ink3)" stroke-width="2" fill="none"/>` : `<path d="M${x1} ${y1 + 24}V${y1 + 44}H${x2}V${y2 - 24}" stroke="var(--ink3)" stroke-width="2" fill="none"/>`); };
  ln('motor', 'relay'); ln('relay', 'out'); ln('out', 'cond'); L.BR.forEach(([n], i) => { ln('cond', 'in' + i); ln('in' + i, 'sen' + i); ln('sen' + i, 'real' + i); const [x] = posn['in' + i], bad = F.obs.cond === 'b' + i; out.push(`<rect x="${x - 47}" y="293" width="94" height="20" rx="3" fill="${bad ? 'var(--stop)' : 'var(--panel2)'}"/><text x="${x}" y="308" text-anchor="middle" style="font-weight:700${bad ? ';fill:var(--panel)' : ''}">${n}</text>`); });
  for (const k in posn) { const [x, y] = posn[k], [t, c] = L.NODES[k], v = F.obs[k], w = y < 300 ? 168 : bw, can = !F.over && v === undefined, dead = F.over ? k === F.f || k === 'cond' && false : false, dim = can && !new Set(r.map(f => String(L.read(k, f)))).size; out.push(`<g ${can ? 'role="button" tabindex="0"' : ''} data-n="${k}" aria-label="${t}，${v === undefined ? `看一眼要 ${c} 分钟` : v === 0 ? '不对' : v === 1 || v === 'ok' ? '好的' : '有一条没满足'}"><rect x="${x - w / 2}" y="${y - 24}" width="${w}" height="48" rx="6" fill="${dead ? 'var(--stop-soft)' : v === undefined ? 'var(--panel2)' : 'var(--panel)'}" stroke="${dead ? 'var(--stop)' : F.hint === k ? 'var(--blue)' : 'var(--line)'}" stroke-width="${dead || F.hint === k ? 3 : 1}"/><circle cx="${x - w / 2 + (w > 100 ? 18 : w / 2)}" cy="${y + (w > 100 ? 0 : 11)}" r="6" fill="${col(v)}"/><text x="${w > 100 ? x - w / 2 + 34 : x}" y="${y + (w > 100 ? 5 : -5)}" ${w > 100 ? '' : 'text-anchor="middle"'}>${t}</text>${can ? `<text x="${w > 100 ? x + w / 2 - 10 : x + w / 2 - 6}" y="${y + (w > 100 ? 5 : 16)}" text-anchor="end" style="fill:var(--ink3);font-size:12px">${c} 分</text>` : ''}</g>`); }
  $('#f-map').innerHTML = `<svg viewBox="0 0 ${WW} 530" role="group" aria-label="从电机到现场的检查点">${out.join('')}</svg>`;
  $$('#f-map g[role=button]').forEach(g => { g.onclick = () => probe(g.dataset.n); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); probe(g.dataset.n); } }; });
}
$('#f-new').onclick = () => newF(); $('#f-hint').onclick = () => { if (F.over) return; const p = L.plan(L.rest(F.obs)); F.hint = p.node; $('#f-tell').className = 'tell'; $('#f-tell').innerHTML = `<b>老手会先看“${L.NODES[p.node][0]}”。</b>花 ${L.NODES[p.node][1]} 分钟，能把剩下的可能砍掉最多。`; fdraw(); }; newF();

// ---------- 故障卡
const K = {ex: true, lang: 'zh'}; function kd() { const c = L.CARD[K.lang]; $('#k-card').lang = K.lang; $('#k-card').replaceChildren(...c.f.map((n, i) => el('div', {}, el('b', {}, n), el('span', {}, K.ex ? c.ex[i] : '')))); [['#k-ex', K.ex], ['#k-bl', !K.ex], ['#k-zh', K.lang === 'zh'], ['#k-ja', K.lang === 'ja']].forEach(([s, v]) => $(s).setAttribute('aria-pressed', v)); }
$('#k-ex').onclick = () => { K.ex = true; kd(); }; $('#k-bl').onclick = () => { K.ex = false; kd(); }; $('#k-zh').onclick = () => { K.lang = 'zh'; kd(); }; $('#k-ja').onclick = () => { K.lang = 'ja'; kd(); }; $('#k-cp').onclick = e => { copy(e.currentTarget, L.cardText(K.lang, K.ex)); done('s5'); }; kd();

seen($('#s3 .motto'), () => done('s3'));
quiz($('#quiz'), [
  {q: '一台设备上，温度、压力、流量的读数在同一秒全部跳变。先查什么？', o: ['挨个查三个传感器', '查它们共用的电源、模块和通信线', '先把三个传感器都换了'], a: 1, w: ['三个传感器在同一秒一起坏，机会太小了。', '同一秒、没关系的几样一起变，毛病多半在它们共用的东西上。', '换完大概率还是乱，还多了三个新变量。']},
  {q: '阀门没开。程序里“开阀”条件全满足，输出点的灯也亮着。故障在哪一段？', o: ['程序里', '传感器那边', '输出点以后：线、电磁阀、气源'], a: 2, w: ['输出灯亮着，说明程序已经下了命令。', '条件都满足了，传感器那边没问题。', '这边还好，那边坏了，交界就在输出点和阀之间。']},
  {q: '故障修好了，记录怎么写最有用？', o: ['更换 SCE 后恢复正常', '写清楚当时哪些数乱、哪些没乱、怎么确认的', '写上谁修的、几点修好'], a: 1, w: ['下一个人看不出：怎么认出是它，凭什么换它。', '“哪些没乱”最容易漏，它正是用来排除别的可能的。', '该写，但救不了下一次。']},
]);
card($('#card'), '查故障：动手前过一遍', ['现象写准了吗：哪个输出没动，几点几分？', '哪些还是正常的？', '同时出问题的几样，共用什么：电源、模块、线、程序？', '我的猜想，能不能解释看到的全部？', '下一步看哪里，能把可能砍掉一半？', '交界处找到了吗：这边好，那边坏？', '写下来了吗：下次怎么三十秒认出它？']);
if (still) window.__ch = {S, W, L, show, set(t) { S.t = t; S.play = false; W.run = t; show(1); W.S.draw(0); }, newF, probe, F, guess: i => gb[i].click(), Q, vUpd};
