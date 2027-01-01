// 记录页的界面。示范的两班是存好的（班次.json），“自己排一次”当场跑。画面只由：哪一班、选了第几次停机、看哪一段、怎么记 决定
import { makeBook } from '../man/recipe.js';
import { makeShift } from './run-rec.js';
import { rank, timeOf } from './recorder.js';
import { TABLES } from './tables.js';
import { toCSV, stamp } from './csv.js';
import { names } from './names.js';
import { strip, lanes, wear, ST } from './draw-rec.js';
const SPEC = /*SPEC*/null, { N: M, AL, S, B, R: RC, X } = SPEC, P = { ...SPEC.P, ...B.P, ...SPEC.M.P, ...M.P }, A = { P, R: RC, S, B, M: SPEC.M }, NM = names(SPEC), $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)], still = new URLSearchParams(location.search).has('still'), H = M.host;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), tag = (b) => `<span class="tag ${b}">${b}</span>`, F = (s) => s.replace(/\{\{([\w.]+)\}\}/g, (_, k) => { if (!P[k]) throw new Error('没有这个数：' + k); return P[k].v; }), v = (k) => P[k].v, sec = (x) => (x < 90 ? `${Math.round(x)} 秒` : `${Math.floor(Math.round(x) / 60)} 分 ${Math.round(x) % 60} 秒`), tab = (q, head, rows) => { $(q).innerHTML = `<tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>` + rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join(''); };
{ const w = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.includes('{{')) w.currentNode.data = F(w.currentNode.data); }
const FN = (f) => S.faults[f]?.name || SPEC.OF[f]?.name || f, book = makeBook(RC, SPEC.M.fields), rcp = { id: book.live.id, sum: book.sign(book.live.val), R: book.recipe(book.live) };
let k = 'day', R = X.day, sel = 1, how = 'stop', by = 'sec', view = 'shot', mode = 'all', cur = null, seen = 5, wf = 1, page = '1', L = null, hit = [], pv = '';
const down = (s) => (s.go ?? R.T) - (s.halt ?? s.t), seg = (q, list, on) => { $(q).innerHTML = list.map(([id, n]) => `<button data-k="${id}" class="${id === on ? 'on' : ''}" aria-pressed="${id === on}">${n}</button>`).join(''); }, onSeg = (q, f) => { $(q).onclick = (e) => { const b = e.target.closest('button'); if (b) f(b.dataset.k); }; };
const shiftName = () => (k === 'mine' ? '自己排的' : M.shifts[k].n);
function pick(id) { k = id; R = X[k]; sel = R.stops[0]?.n || 0; cur = null; wf = R.stops[0]?.w || 1; view = R.stops.length ? 'shot' : 'all'; mode = view === 'shot' ? 'all' : 'mm'; seen = k === 'slow' ? 5 : seen; pv = ''; $('#prev').innerHTML = ''; show(); }
function bar() { seg('#shift', [...Object.keys(M.shifts).map((q) => [q, M.shifts[q].n]), ...(X.mine ? [['mine', '自己排的']] : [])], k); }
onSeg('#shift', pick);

// —— 第 1 章 ——
const clock = (t) => stamp(M.base, t).slice(11, 19);
function one(s) {
  const al = R.alms.filter((a) => a.stop === s.n), on = s.n === sel, rel = (t) => (t - s.t < .025 ? '同一拍' : `+${(t - s.t).toFixed(t - s.t < 10 ? 2 : 0)} 秒`), a0 = AL[s.first], row = (t, w, c = '') => `<li class="${c}"><time>${t}</time><span>${w}</span></li>`;
  return `<div class="st${on ? ' on' : ''}" id="st-${s.n}"><button data-n="${s.n}" aria-expanded="${on}"><span class="no2">${s.n}</span><span><b>${NM.alm[s.first]}</b><small>${clock(s.t)}　第 ${s.w} 片，${NM.rk[s.rk]}${al.length > 1 ? `，一共响了 ${al.length} 条` : ''}</small></span><span class="sec">停 ${sec(down(s))}</span></button>${on ? `<div class="in"><ol>${al.map((a, i) => row(i ? rel(a.t) : '0', `${a.first ? '<b>第一条</b>　' : ''}${a.id} ${NM.alm[a.id]}<br><small>看的是：${NM.pt[a.from] || a.from}</small>`, a.first ? 'f' : '')).join('')}${s.halt - s.t > .5 ? row(rel(s.halt), '程序停下，等人。之前还在照规矩往下走') : ''}${s.reset === null ? '' : row(rel(s.reset), `${s.who} 复位。${al.some((a) => a.clr === null) ? '可是马上又响，<b>起因还在</b>' : '画面上的报警灭了，<b>这几行还在</b>'}`)}${s.go === null ? row('', '到这里为止，没有再动') : row(rel(s.go), `重新动起来：${NM.way[s.way]}`)}</ol>${s.first === 'ALM-027' && al.length > 1 ? `<p><b>这次的起因看第二条。</b>联锁挡住 ${v('lim.ilk')} 秒就报，比它报得早。</p>` : ''}<p><span class="lab">怎样才报</span>${F(a0.when)}</p><p><span class="lab">机器怎么做</span>${F(a0.do)}</p><button data-go="${s.n}">看出事前后的曲线</button></div>` : ''}</div>`;
}
function ch1() {
  const o = timeOf(R), G = rank(R); $('#h-title').textContent = R.alms.length ? `响了 ${R.alms.length} 条，其实停了 ${R.stops.length} 次` : '这一班一条报警都没有'; $('#h-key').innerHTML = `${shiftName()}：${k === 'mine' ? '' : M.shifts[k].say}报警按“哪次停机”归到一起，每次先看第一条。`;
  hit = strip($('#line'), R, sel); $('#leg').innerHTML = [['run', '在洗'], ['stop', '停着'], ['idle', '闲着，换片子']].map(([q, n]) => `<li><i style="background:${ST[q]}"></i>${n} <b>${sec(o[q])}</b>（${Math.round(o[q] / (o.run + o.stop + o.idle) * 100)}%）</li>`).join('') + '<li>圆圈是第几次停机，下面的数字是第几片</li>'; seg('#how', [['stop', '按停机归好'], ['all', '一条一条看']], how);
  $('#stops').innerHTML = !R.stops.length ? '<p>没有停过。</p>' : how === 'stop' ? R.stops.map(one).join('') : `<div class="scroll"><table class="nums" id="alms"></table></div>`; if (how === 'all' && R.alms.length) tab('#alms', ['什么时候', '报警', '第几片', '第几次停机', '复位'], R.alms.map((a) => [clock(a.t), `${a.first ? '<b>第一条</b><br>' : ''}${a.id} ${NM.alm[a.id]}`, `${a.w}<br><small>${NM.rk[a.rk]}</small>`, a.stop, a.clr === null ? '还没清' : clock(a.clr)]));
  seg('#by', [['sec', '按停了多久排'], ['n', '按停了几次排']], by); const Q = [...G].sort((a, b) => b[by] - a[by] || b.sec - a.sec), mx = Q[0]?.[by] || 1; $('#rank').innerHTML = Q.map((g) => `<div class="rk"><span>${g.id} ${NM.alm[g.id]}</span><span>${by === 'sec' ? sec(g.sec) : g.n + ' 次'}</span><span class="b"><i style="width:${(g[by] / mx * 100).toFixed(1)}%"></i></span></div>`).join('');
  const a = [...G].sort((x, y) => y.sec - x.sec)[0], b = [...G].sort((x, y) => y.n - x.n || y.sec - x.sec)[0]; $('#rk-say').innerHTML = !a ? '没有停机，就没有先后。' : a.id === b.id ? `这一班停得最久、也最多的都是“${NM.alm[a.id]}”。` : `停得最多的是“${NM.alm[b.id]}”，${b.n} 次，一共才 ${sec(b.sec)}。最耽误事的是“${NM.alm[a.id]}”，只有 ${a.n} 次，却停了 ${sec(a.sec)}。<b>先修后面这一样。</b>`;
}
const choose = (n, go) => { sel = n; wf = R.stops.find((s) => s.n === n)?.w || wf; view = 'shot'; mode = 'all'; cur = null; if (go) location.hash = '2'; else ch1(); };
$('#stops').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) choose(+b.dataset.go, true); else choose(+b.dataset.n === sel ? 0 : +b.dataset.n); };
$('#line').onclick = (e) => { const x = e.offsetX * 1; const h = hit.map((q) => [Math.abs(q.x - x), q.n]).sort((a, b) => a[0] - b[0])[0]; if (h && h[0] < 40) { how = 'stop'; choose(h[1]); document.getElementById('st-' + h[1])?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); } };
onSeg('#how', (q) => { how = q; ch1(); }); onSeg('#by', (q) => { by = q; ch1(); });
$('#h-odd').innerHTML = `也有例外。漏液和排液不通，坏在各步一共 ${M.swept.two} 种，有 <b>${M.swept.ilk} 种</b>是联锁那条抢在前面：漏液要连着 ${v('lim.leak')} 秒才报，联锁挡住命令 ${v('lim.ilk')} 秒就报。看到第一条是“${NM.alm['ALM-027']}”，就接着看第二条。`;
// 自己排一次：分小段跑，画面不卡
$('#m-f').innerHTML = SPEC.FL.map((f) => `<option value="${f}"${f === 'pwr' ? ' selected' : ''}>${FN(f)}</option>`).join(''); $('#m-c').innerHTML = S.cols.map((c) => `<option value="${c.k}"${c.k === 'prep1' ? ' selected' : ''}>${c.n}</option>`).join('');
let busy = null; function mine(f, c, take, done) { const q = S.cols.find((x) => x.k === c), T = makeShift(A, { n: 2, take, bad: [{ w: 1, rk: q.rk, at: q.at, f, take }] }, rcp); clearTimeout(busy); const go = () => { const e = performance.now() + 30; while (!T.over && performance.now() < e) T.step(); $('#m-say').textContent = T.over ? '' : `跑到 ${Math.round(T.D.t)} 秒…`; if (T.over) { busy = null; X.mine = T.Q.pack(); $('#m-say').textContent = X.mine.stops.length ? `跑完了：响了 ${X.mine.alms.length} 条，停了 ${X.mine.stops.length} 次` : '跑完了：这一步用不到坏掉的东西，没有报警'; pick('mine'); done?.(); } else busy = setTimeout(go, 0); }; go(); }
$('#m-go').onclick = () => mine($('#m-f').value, $('#m-c').value, +$('#m-t').value, () => $('#h-title').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }));

// —— 第 2 章 ——
const MODES = { one: '每秒记一个数', mm: '每秒记最小和最大', all: '每拍都记' };
function draw2() {
  const shot = view === 'shot' ? R.shots.find((q) => q.n === sel) : null, a = shot ? shot.t0 : 0, b = shot ? shot.t0 + shot.rows.length * .05 : R.T, bits = M.bits.filter((q) => ['Y_SC1', 'Y_WTR', 'Y_IPA'].includes(q) || R.chg.some((c) => c[1] === q && c[0] > a && c[0] <= b));
  L = lanes($('#lanes'), R, { a, b, mode: shot ? mode : mode === 'all' ? 'mm' : mode, shot, cur, lanes: M.lanes, bits, lim: v, pt: NM.pt }); const t = cur ?? (shot ? shot.t0 + shot.at * .05 : 0), z = shot ? t - shot.t0 - shot.at * .05 : 0; $('#read').innerHTML = `<span><b>${stamp(M.base, t).slice(11, shot ? 22 : 19)}</b>${shot ? `（${z >= 0 ? '+' : ''}${z.toFixed(2)} 秒）` : ''}</span>` + L.read(t).map(([n, x, u]) => `<span>${n} <b>${x}</b> ${u}</span>`).join('');
}
// 报警以后，喷嘴断流了几秒：每拍记看得到，每秒一个数看得到吗
function gapOf(q) { const fl = (r) => r[1] + r[2] + r[3] + r[4], n = q.rows.filter((r, i) => i > q.at && i < q.at + 60 && fl(r) === 0).length * .05; return fl(q.rows[q.at]) > 0 && q.rows.slice(q.at + 1).some((r) => fl(r) > 0) && fl(q.rows.at(-1)) > 0 ? n : 0; }
function ch2() {
  const s = R.stops.find((q) => q.n === sel) || R.stops[0]; if (view === 'shot' && !s) view = 'all'; if (view === 'shot') sel = s.n;
  seg('#range', [['all', '整班'], ...R.stops.map((q) => [q.n, `第 ${q.n} 次`])], view === 'all' ? 'all' : sel); seg('#mode', Object.entries(MODES).filter(([q]) => view === 'shot' || q !== 'all'), view === 'shot' ? mode : mode === 'all' ? 'mm' : mode); draw2();
  $('#t-key').innerHTML = `${k === 'day' ? '' : '“八片，停了六次”那一班里，'}喷 IPA 时抽气不足，机器关掉 IPA、换成水，中间断流 <b>${M.gap} 秒</b>。<b>每秒记一个数，这一段根本看不见。</b>选第 1 次停机，换三种记法比一比。`;
  const g = view === 'shot' ? gapOf(R.shots.find((q) => q.n === sel)) : 0; $('#t-say').innerHTML = view === 'all' ? (k === 'slow' ? '整班看下来，曲线片片一样。阀变慢藏在 0.05 秒的差别里，要看下面那张图。' : '整班只适合找位置：哪里停过，停之前和平时像不像。细节要点某一次停机。') : `第 ${s.w} 片，${NM.rk[s.rk]}，${NM.alm[s.first]}。${g > 0 && g < 1 ? { one: `水接上之前断过 ${g.toFixed(2)} 秒，<b>这种记法看不出来</b>：两个点之间直接连过去了。`, mm: `那一秒的最小值掉到 0，<b>看得出断过</b>，可是分不清断了多久。`, all: `红线右边有一小段，四路流量都是 0，一共 ${g.toFixed(2)} 秒。<b>看得到，也量得出。</b>` }[mode] : '红线是第一条报警响的那一刻。下面的横条是开关和阀，深色是亮着或开着。'}`;
  const n = R.sec.length, day = (x) => (x >= 1e9 ? `${(x / 1e9).toFixed(1)} GB` : `${Math.round(x / 1e6)} MB`), c = (per) => per * 4 * n * 86400; tab('#cost', ['怎么记', `${n} 样东西，记一天`, '断流一小会儿'], [[MODES.one, day(c(1)), '看不见'], [MODES.mm, day(c(2)), '知道断过'], [MODES.all + '（0.05 秒）', day(c(20)), '量得出多久']]);
  const near = v('rec.near'), lim = v('lim.valve'), mx = R.wafers.length; seen = Math.min(seen, mx); $('#seen').max = mx; $('#seen').value = seen; $('#n-out').textContent = `看到第 ${seen} 片`; const f = wear($('#wear'), R, seen, near, lim), W = R.wafers.filter((w) => w.n <= seen), w = W.at(-1), bad = W.find((q) => q.alm && q.dv >= lim);
  $('#told').innerHTML = k === 'mine' ? '只跑了两片，看不出快慢的变化。换到“阀一片比一片慢”。' : k === 'day' ? '这一班每片都是 0.5 秒，没有变慢。换到“阀一片比一片慢”那一班看。' : bad ? `第 ${bad.n} 片走了 ${bad.dv} 秒，超时，停机 ${sec(down(R.stops[0]))}。<b>第 ${R.wafers.find((q) => q.dv > near).n} 片就过了提醒线</b>，要是那时候安排换阀，这一次可以不停。` : f ? `这一片走了 ${w.dv} 秒，一条报警都没有。照这样慢下去，<b>大约第 ${f.hit} 片超时</b>${w.dv > near ? '。已经过了提醒线，趁换班把阀换了' : ''}。` : `才 ${seen} 片，还看不出是真的变慢，还是每次有点不一样。至少看四片。`;
}
onSeg('#range', (q) => { cur = null; if (q === 'all') { view = 'all'; if (mode === 'all') mode = 'mm'; } else { view = 'shot'; sel = +q; mode = 'all'; } ch2(); }); onSeg('#mode', (q) => { mode = q; ch2(); });
{ const at = (e) => { cur = L.at(e.offsetX); draw2(); }; $('#lanes').addEventListener('pointerdown', at); $('#lanes').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) at(e); }); } $('#seen').oninput = (e) => { seen = +e.target.value; ch2(); };

// —— 第 3 章 ——
const FILE = { stops: ['停机', '一次停机一行。停了多久、第一条是什么、后来怎么走'], alms: ['报警履历', '一条报警一行，属于哪次停机、哪片、哪版配方'], wafers: ['每片小结', '一片一行。药液流了几秒、阀走了几秒、结果'], sec: ['每秒', '九样东西，每秒一行，最小和最大各一列'], shot: ['出事前后', '选中的那次停机，0.05 秒一行'], chg: ['开关和阀的变化', '变一次记一行，不变不记'], msgs: ['告诉工厂的话', '每句带时刻、编号、内容'] };
const rowsOf = (t) => TABLES[t](R, NM, sel || R.stops[0]?.n), give = (t) => { const a = document.createElement('a'), s = new Blob([toCSV(rowsOf(t))], { type: 'text/csv' }); a.href = URL.createObjectURL(s); a.download = `${shiftName()}-${FILE[t][0]}${t === 'shot' ? `-第${sel || 1}次` : ''}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); };
function ch3() { $('#files').innerHTML = Object.entries(FILE).map(([t, [n, w]]) => { const none = t === 'shot' && !R.stops.length, c = none ? 0 : rowsOf(t).length - 1; return `<div><b>${n}${t === 'shot' && !none ? `（第 ${sel || R.stops[0].n} 次）` : ''}</b><small>${w}。这一班 ${c} 行</small><span class="bt">${none ? '' : `<button data-see="${t}">先看看</button><button data-get="${t}">下载</button>`}</span></div>`; }).join(''); if (pv) prev(pv); }
function prev(t) { pv = t; const r = rowsOf(t), s = t === 'shot' ? R.shots.find((q) => q.n === (sel || R.stops[0]?.n)).at : 1, c = r.slice(s, s + 8); $('#prev').innerHTML = `<h3>${FILE[t][0]}：${t === 'shot' ? '报警那一刻起' : '开头'} ${c.length} 行</h3><div class="scroll"><table>${`<tr>${r[0].map((x) => `<th>${esc(x)}</th>`).join('')}</tr>` + c.map((q) => `<tr>${q.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></div>`; }
$('#files').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.get) give(b.dataset.get); else { prev(b.dataset.see); $('#prev h3').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); } };

// —— 第 4 章 ——
function ch4() {
  wf = Math.min(wf, R.wafers.length); const w = R.wafers[wf - 1], to = R.wafers[wf]?.t ?? 1e9, q = R.msgs.filter((m) => m.t >= w.t - 1e-6 && m.t < to - 1e-6); seg('#m-w', R.wafers.map((x) => [x.n, `第 ${x.n} 片${x.alm ? '（停过）' : ''}`]), wf);
  $('#msgs').innerHTML = `<table><tr><th>时刻</th><th>说什么（这片 ${q.length} 句）</th></tr>${q.map((m) => `<tr class="${/alarm|halt/.test(m.ev) ? 'al' : ''}"><td>${clock(m.t)}</td><td><b>${NM.ev[m.ev].n}</b> <small>${NM.ev[m.ev].id}</small><br>${NM.say(m)}</td></tr>`).join('')}</table>`;
}
onSeg('#m-w', (q) => { wf = +q; ch4(); });
tab('#evs', ['事件', '什么时候说', '带什么'], [...Object.entries(H.evs).map(([q, e]) => [`<b>${e.n}</b><br><small>${NM.ev[q].id}</small>`, F(e.w), e.d]), [`<b>${H.alarm.n}</b><br><small>AL</small>`, H.alarm.w, H.alarm.d]]);
tab('#cls', ['哪一类', '意思', '有哪些'], H.cls.map((c) => { const L0 = Object.keys(NM.cls).filter((q) => NM.cls[q] === c.k); return [`<b>${c.n}</b><br><small>${L0.length} 条</small>`, c.w, `<small>${L0.map((q) => `${q.slice(4)} ${NM.alm[q]}`).join('；')}</small>`]; }));
tab('#vars', ['问什么', '单位', '从哪来'], H.vars.map((q) => [`<b>${q.n}</b>`, q.u, q.f || `点表 ${q.k}`])); tab('#cmds', ['命令', '什么时候收', '不收就回', '机器里走哪道关'], H.cmds.map((q) => [`<b>${q.n}</b><br><small>${q.msg}</small>`, q.ok, q.no, q.via])); tab('#never', ['没有这个命令', '为什么'], H.never.map((q) => [`<b>${q.n}</b>`, q.w])); tab('#ctl', ['哪一档', '意思', '收哪些'], H.ctl.map((q) => [`<b>${q.n}</b>`, q.w, q.a])); tab('#cutoff', ['什么', '怎么办', '依据'], H.cut.map((q) => [`<b>${q.n}</b>`, F(q.a), tag(q.b)])); tab('#std', ['标准', '管什么', '用在这里'], H.std.map((q) => [`<b>${q.id}</b>`, q.n, `${q.w} ${tag(q.b)}`]));

// —— 第 5 章 ——
$('#reqs').innerHTML = M.req.map((q) => `<div class="req" id="${q.id}"><h4><small>${q.id}</small>${q.name} ${tag(q.b)}</h4><p>${F(q.req)}</p><p class="why"><span class="lab">为什么</span>${q.why}</p><p class="st">怎么查：${q.by.replace(/TST-\d+/g, (x) => `<a href="#${x}">${x}</a>`)}</p></div>`).join(''); tab('#params', ['名称', '数值', '依据', '理由'], Object.values(M.P).map((p) => [p.name, `${p.v} ${p.u}`, tag(p.b), p.why]));
const CH = { 1: ch1, 2: ch2, 3: ch3, 4: ch4 }; function show() { bar(); CH[page]?.(); }
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || '1', was = page; if (h === 'TST-601') { page = '1'; pick('day'); } else if (h === 'TST-602') { page = '2'; pick('slow'); } else page = h.startsWith('REQ-') ? '5' : '12345'.includes(h[0]) ? h[0] : '1';
  $$('main>section').forEach((s) => s.classList.toggle('on', s.id === 'c' + page)); $$('#tabs a').forEach((x) => x.classList.toggle('on', x.hash === '#' + page)); $('#shift').hidden = page === '5'; show(); if (was !== page) scrollTo(0, 0); if (h.startsWith('REQ-')) document.getElementById(h)?.scrollIntoView(); if (h === 'TST-602') $('#n-row').scrollIntoView({ block: 'center' });
}
if (window.__jump__) { window.__jump__ = (id) => { location.hash = id; }; document.addEventListener('click', (e) => { const x = e.target.closest?.('a[href^="#"]'); if (x) { e.preventDefault(); location.hash = x.getAttribute('href').slice(1); } }); }   // 离线合集里，# 链接要自己换
addEventListener('hashchange', route); let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(show); }); route();
window.__rec = { pick, choose, mine, snap(id, n, v2, m, t) { page = '2'; location.hash = '2'; pick(id); sel = n || sel; view = v2 || view; mode = m || mode; cur = t ?? null; route(); }, get R() { return R; }, get L() { return L; } };
