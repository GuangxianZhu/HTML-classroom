// 恢复页的界面：前三章共用一个舞台，选哪一场就现跑一遍
import { STEP_NAME } from '../control/controller.js';
import { waferChamber, waferLanes } from '../draw-wafer.js';
import { runBack, recNow } from './run-back.js';
import { filmChart, driftChart, segOf, tAt } from './draw-back.js';
const SPEC = /*SPEC*/null, { B, S, R, MX } = SPEC, P = { ...SPEC.P, ...B.P }, A = { P, R, S, B }, $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)], still = new URLSearchParams(location.search).has('still'), tag = (b) => `<span class="tag ${b}">${b}</span>`;
const F = (s) => s.replace(/\{\{(=?)([\w.]+)\}\}/g, (_, e, k) => { const v = e ? MX.facts[k] : P[k]?.v; if (v == null) throw new Error('没有这个数：' + k); return v; });
{ const w = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.includes('{{')) w.currentNode.data = F(w.currentNode.data); }
const ALM = { ...SPEC.WALM, ...Object.fromEntries(Object.entries(B.alm).map(([k, v]) => [k, v.name])) }, NAME = { ...SPEC.WQ, ...Object.fromEntries(B.req.map((q) => [q.id, F(q.name)])) }, COL = (k) => S.cols.find((c) => c.k === k), PLACE = (w) => B.places[w]?.n || { lost: '夹紧或在位信号没了', blank: '不记得做到哪' }[w], cache = new Map();
const SAY = { run: '正常地洗。', bad: '出事了。硬件或程序先把该关的关掉。', wait: '机器停着，片子在里面等人。', fix: '人处理起因，按复位。复位只解锁，什么都不动。', go: '' };
let tab = '1', o = {}, r = null, t = 0, a = 0, on = false, dirty = true, zoom = 1, wait = 1, sel = {}, last = '';
function use(n) {
  o = { ...n }; const k = JSON.stringify(o); if (!cache.has(k)) { if (cache.size > 12) cache.clear(); cache.set(k, runBack(A, o)); } r = cache.get(k); last = '';
  $('#scrub').max = r.T; const b = $('#bad'), e = B.ends[r.end]; b.className = 'badge' + (r.end === 'bad' ? ' no' : r.end === 'full' || r.end === 'ok' ? '' : ' mid'); b.textContent = r.end === 'bad' ? `没守住 ${r.red.length} 条：${NAME[r.red.find((i) => i > 'REQ-3') || r.red[0]]}` : e.n;
  const p = r.plan, L = []; if (p) L.push(`<li><b>停在：${PLACE(p.w)}</b><small>${p.w === 'lost' || p.w === 'blank' ? '' : `${o.f === 'hang' ? `记忆停在 ${p.dry.toFixed(0)} 秒前` : `停水 ${p.dry.toFixed(0)} 秒`}，${p.col === 'dry' ? '当作干过' : '还是湿的'}，`}${p.mine ? '你改选了' : '走'}“${B.ways[p.way].n}”：${B.ways[p.way].say}</small></li>`);
  if (r.c.dhf > 0) { const nm = 24, long = r.c.dhf > nm + 4; L.push(`<li><b>DHF 碰了 ${r.c.dhf.toFixed(0)} 秒</b><small>正常一片约 ${nm} 秒，算上还没冲干净的那一会儿${long ? `。多出来的，${o.prog === 'nowd' ? '是没人发现、一直在流的时候' : '多半是停着的时候'}` : ''}</small></li>`); }
  for (const i of r.red) L.push(`<li class="bad"><span class="no">✕</span> ${NAME[i]}<small>${i}${r.bad[i] ? `　<button class="jump" data-t="${r.bad[i]}">看那一刻</button>` : ''}</small></li>`); if (!r.red.length && r.end !== 'no') L.push('<li><span class="ok">✓</span> 人、罐、排废都守住了</li>'); if (r.cost.length) L.push(`<li>片子的代价<small>没做到：${r.cost.map((i) => NAME[i]).join('；')}</small></li>`);
  $('#judge').innerHTML = L.join(''); $('#log').innerHTML = r.log.filter((e) => e.t >= r.hit - .01 && (e.text || e.alm)).map((e) => `<li class="${e.alm || e.bad ? 'bad' : ''}"><button class="jump" data-t="${e.t}">${e.t.toFixed(1)}</button><small>${e.who || ''}</small><span>${e.alm ? `${e.alm} ${ALM[e.alm]}` : e.text}</span></li>`).join(''); seek(r.hit - 1.5);
}
const seek = (x) => { t = Math.max(0, Math.min(r.T, x)); dirty = true; }, play = (v) => { on = v; $('#play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; };
function draw() {
  if (tab === '4' || !r) return; const q = recNow(r, t), s = segOf(r, t); waferChamber($('#chamber'), r, t, a); filmChart($('#film'), r, t); if ($('#d-lanes').open) waferLanes($('#lanes'), r, t, zoom); if (document.activeElement !== $('#scrub') || on) $('#scrub').value = t; $('#clock').textContent = `${t.toFixed(1)} 秒`;
  const e = r.log.findLast((x) => x.t <= t + .01 && x.text && x.t >= r.hit - .01), k = s + q.st.step + (e ? e.t + e.text : '') + q.x.vol.toFixed(1) + q.hang; if (k !== last) { last = k; $('#card').innerHTML = `<h2>${q.hang ? '死机了，输出不变' : STEP_NAME[q.st.step]}<small>片上 ${q.x.vol < .05 ? '没有液体' : `${q.x.vol.toFixed(1)} mL`}</small></h2><p>${e && t - e.t < 6 ? `<b>${e.who ? '人：' : ''}${e.text}</b>` : s === 'go' && r.plan ? `正在走“${B.ways[r.plan.way].n}”` : q.hang ? (q.x.cut ? '看门狗或急停已经切断，液体不流了。' : '程序不扫描了，开着的阀还开着，液体还在流。') : SAY[s]}</p>`; } dirty = false;
}
const marks = () => [r.hit - 1.5, ...r.log.filter((e) => e.t > r.hit && e.text && !e.gap).map((e) => e.t)], step = (d) => { play(false); const M = marks(), x = d > 0 ? M.find((m) => m > t + .06) : M.filter((m) => m < t - .06).at(-1); seek(x ?? (d > 0 ? r.T : 0)); };
$('#play').onclick = () => { if (!on && t >= r.T - .1) t = Math.max(0, r.hit - 3); play(!on); }; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#scrub').oninput = (e) => { play(false); seek(+e.target.value); }; $('#d-lanes').ontoggle = () => { dirty = true; };
$('#zoom').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; zoom = +b.dataset.z; for (const x of $('#zoom').children) x.classList.toggle('on', x === b); dirty = true; };
{ const c = $('#film'); let hold = false; const at = (e) => { const b = c.getBoundingClientRect(); seek(tAt(r, (e.clientX - b.left) / b.width * 400)); }; c.addEventListener('pointerdown', (e) => { hold = true; play(false); c.setPointerCapture(e.pointerId); at(e); }); c.addEventListener('pointermove', (e) => hold && at(e)); for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, () => (hold = false)); }
$('#stage').addEventListener('click', (e) => { const b = e.target.closest('.jump'); if (!b) return; play(false); seek(+b.dataset.t); $('#chamber').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); });

// 第 1 章：自己试
const FS = Object.keys(B.faults), opt = (l) => l.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
$('#tune').innerHTML = `<label>出了什么事<select id="t-f">${opt(FS.map((f) => [f, B.faults[f].n]))}</select></label><label>停在哪一步<select id="t-c">${opt(S.cols.map((c) => [c.k, c.n]))}</select></label><label>人用了多久处理好<output id="t-wv"></output><input id="t-w" type="range" min="10" max="300" step="5"></label><label>走哪条路线<select id="t-way">${opt([['', '查表决定'], ['out', '改成：冲净甩干，退出'], ['hand', '改成：不转了，人来取']])}</select></label><p id="t-say"></p>`;
let mine = { f: 'emo', c: 'rinse1', wait: 60, way: '' }; const show = () => { $('#t-f').value = mine.f; $('#t-c').value = mine.c; $('#t-w').value = mine.wait; $('#t-wv').textContent = `${mine.wait} 秒`; $('#t-way').value = mine.way; };
const tune = () => { show(); play(false); use({ f: mine.f, c: mine.c, wait: mine.wait, ...(mine.way ? { way: mine.way } : {}) }); $('#t-say').innerHTML = r.plan ? `停在“${PLACE(r.plan.w)}”，${r.dry === null ? '片子没有干过' : `停下约 ${r.dry.toFixed(0)} 秒就干了`}。走“${B.ways[r.plan.way].n}”，结局：<b>${B.ends[r.end].n}</b>。` : B.ends[r.end].say + '。'; };
$('#t-w').oninput = (e) => { mine.wait = +e.target.value; $('#t-wv').textContent = `${mine.wait} 秒`; }; $('#tune').addEventListener('change', () => { mine = { f: $('#t-f').value, c: $('#t-c').value, wait: +$('#t-w').value, way: $('#t-way').value }; tune(); });

// 第 2 章：恢复表、场景、矩阵；第 3 章前半：死机
$('#tb').innerHTML = '<tr><th>停在哪</th><th>还湿着</th><th>干过，或者等久了</th><th>为什么</th></tr>' + Object.entries(B.table).map(([w, q]) => `<tr><td><b>${PLACE(w)}</b></td>${q.wet === q.dry ? `<td class="w-${q.wet}" colspan="2">${B.ways[q.wet].n}</td>` : ['wet', 'dry'].map((k) => `<td class="w-${q[k]}">${B.ways[q[k]].n}</td>`).join('')}<td class="why">${q.why}</td></tr>`).join('');
$('#ways').innerHTML = Object.values(B.ways).map((w) => `<li><b>${w.n}</b>：${w.say}</li>`).join('') + `<li>停水 ${P['back.wet'].v} 秒以内算“还湿着”。程序看不见片子，只能数秒。</li><li>人可以改选更保守的路线，不能改选更冒险的：查出来是“人来取”，就改不了。</li>`;
const T3 = (q) => q.tab === 3, runT = (q) => ({ f: q.f, c: q.c, wait: q.wait, ...(q.prog ? { prog: q.prog } : {}), ...(q.nofix ? { nofix: 1 } : {}) }); for (const n of [2, 3]) { $(`#tests${n}`).innerHTML = B.tests.filter((q) => T3(q) === (n === 3)).map((q) => `<button data-id="${q.id}">${q.n}</button>`).join(''); $(`#tests${n}`).onclick = (e) => { const b = e.target.closest('button'); if (b) load(b.dataset.id); }; }
$('#m-wait').innerHTML = MX.waits.map((w, i) => `<button data-i="${i}">${w} 秒处理好</button>`).join(''); $('#m-wait').onclick = (e) => { const b = e.target.closest('button'); if (b) { wait = +b.dataset.i; grid(); } };
const WS = { fresh: '重开', again: '重洗', on: '接着', out: '退出', reipa: '重 IPA', redry: '再甩', hand: '人取' };
function grid() { $$('#m-wait button').forEach((b, i) => b.classList.toggle('on', i === wait)); $('#mx').innerHTML = `<tr><th>起因</th>${S.cols.map((c) => `<th>${c.n}</th>`).join('')}</tr>` + FS.map((f) => `<tr><td>${B.faults[f].n}</td>${MX.cells[f][wait].map((c, i) => `<td><button class="e-${c[0]}${sel.f === f && sel.c === S.cols[i].k && !sel.id ? ' on' : ''}" data-f="${f}" data-c="${S.cols[i].k}">${c[0] === 'ok' ? '没停' : c[0] === 'bad' ? '没守住' : WS[c[1]]}</button></td>`).join('')}</tr>`).join(''); }
{ const all = Object.values(MX.cells).flat(2), n = (k) => all.filter((c) => c[0] === k).length; $('#m-sum').innerHTML = `${all.length} 格都真的跑过：出事、停下、处理、复位、恢复，一直到结束。${n('bad') ? `<span class="no">✕ ${n('bad')} 格没守住</span>` : '<span class="ok">✓ 没有一格破要求</span>'}。做完 ${n('full')} 格，退出等判定 ${n('out')} 格，人取 ${n('hand')} 格，没停下来 ${n('ok')} 格。`; $('#m-leg').innerHTML = Object.entries(B.ends).filter(([k]) => n(k)).map(([k, e]) => `<li><i class="e-${k}">${e.s}</i>${e.n}<span>${e.say}</span></li>`).join(''); }
$('#mx').onclick = (e) => { const b = e.target.closest('button'); if (b) { load(`${b.dataset.f}-${b.dataset.c}-${MX.waits[wait]}`); $('#see2').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); } };
function load(id) {
  const q = B.tests.find((x) => x.id === id); play(false); if (q) { sel = q; use(runT(q)); $(T3(q) ? '#see3' : '#see2').innerHTML = `<b>看什么：</b>${F(q.see)}`; } else { const [f, c, w] = id.split('-'); if (!B.faults[f] || !COL(c)) return; sel = { f, c }; use({ f, c, wait: +w || 120 }); $('#see2').innerHTML = `<b>${B.faults[f].n}</b>，坏在“${COL(c).n}”，${o.wait} 秒后处理好。`; }
  $$('.chips button').forEach((b) => b.classList.toggle('on', b.dataset.id === sel.id)); grid();
}
// 第 3 章后半：慢慢变坏
const DK = Object.keys(B.drift), LIM = { T_TK1: [[P['sc1.temp'].v + P['sc1.tempTol'].v, '允许上限']], F_WTR: [[2 * (1 - P['lim.flow'].v / 100), '允许下限']], P_EXH: [[P['lim.exhPa'].v, '低于这条才报警']], valve: [[P['lim.valve'].v, '超时报警'], [P['lim.trend'].v, '提醒保养']] };
$('#drift').innerHTML = DK.map((k) => { const d = B.drift[k]; return `<div><h3>${d.n}</h3><canvas class="fig" data-k="${k}" role="img" aria-label="${d.n}：读数和真值随片数的变化"></canvas><p class="now"></p><p>${F(d.say)}</p><p><b>怎么核对：</b>${F(d.chk)}。</p></div>`; }).join('');
function drift() { const n = +$('#d-n').value; $('#d-nv').textContent = n; $$('#drift canvas').forEach((c) => { const k = c.dataset.k, d = B.drift[k], rows = MX.drift[k], q = rows[MX.ns.indexOf(n)], u = (v) => `${v.toFixed(k === 'P_EXH' ? 0 : k === 'T_TK1' ? 1 : 2)} ${d.u}`; driftChart(c, d, MX.ns, rows, n, LIM[k]); c.nextElementSibling.innerHTML = `第 ${n} 片：${k === 'valve' ? `走了 ${u(q[1])}` : `${d.read} ${u(q[0])}，${d.true} ${u(q[1])}`}。${q[4] ? `<span class="no">✕ ${F(d.bad)}</span>` : q[2] ? '<span class="ok">✓ 核对已经发现，还没出事</span>' : '还在范围内'}`; }); }
$('#d-n').oninput = drift;

// 第 4 章：表
$('#score').innerHTML = `${B.req.length} 条，都在前三章里查。湿洗原来的 ${Object.keys(SPEC.WQ).length} 条，恢复的时候照样管。`;
$('#reqs').innerHTML = B.req.map((q) => { const T = B.tests.filter((x) => x.red.includes(q.id)); return `<div class="req" id="${q.id}"><h4><small>${q.id}</small>${F(q.name)} ${tag(q.b)}</h4><p>${F(q.req)}</p><p class="why"><span class="lab">为什么</span>${F(q.why)}</p>${T.length ? `<p class="st">故意写错来查：${T.map((x) => `<a href="#${T3(x) ? 3 : 2}-${x.id}">${x.n.replace('写错：', '')}</a>`).join('、')}</p>` : q.id === 'REQ-302' ? '<p class="st">用场景查：<a href="#2-TST-307">门还开着就按复位</a>、<a href="#2-TST-311">写错的复位也被下一道拦住</a></p>' : q.id === 'REQ-308' ? '<p class="st">看第 3 章下半的四张图</p>' : '<p class="st">矩阵每一格都查</p>'}</div>`; }).join('');
$('#io').innerHTML = '<tr><th>点</th><th>谁发</th><th>给谁</th><th>什么时候亮，或者做什么用</th></tr>' + B.io.map((s) => `<tr><td><b>${s.name}</b><br>${s.tag}（${s.k}）</td><td>${s.from}</td><td>${s.to}</td><td>${s.on}</td></tr>`).join('');
$('#alms').innerHTML = '<tr><th>编号</th><th>什么时候响</th><th>响了以后</th></tr>' + Object.entries(B.alm).map(([k, v]) => `<tr><td>${k}<br>${v.name}</td><td>${F(v.when)}</td><td>${F(v.do)}</td></tr>`).join('');
$('#params').innerHTML = '<tr><th>名称</th><th>数值</th><th>依据</th><th>理由</th></tr>' + Object.values(B.P).map((p) => `<tr><td>${p.name}</td><td>${p.v} ${p.u}</td><td>${tag(p.b)}</td><td>${F(p.why)}</td></tr>`).join('');

function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || '1', req = h.startsWith('REQ-'), was = tab; tab = req ? '4' : '1234'.includes(h[0]) ? h[0] : '1'; play(false); $$('main>section').forEach((s) => s.classList.toggle('on', s.id === 'c' + tab)); $$('#tabs a').forEach((x) => x.classList.toggle('on', x.hash === '#' + tab)); $('#stage').hidden = tab === '4'; if (tab !== '4') $('#slot' + tab).append($('#stage'));
  if (tab === '1') tune(); if (tab === '2') load(h[1] === '-' ? h.slice(2) : 'TST-303'); if (tab === '3') { load(h[1] === '-' ? h.slice(2) : 'TST-321'); drift(); } if (was !== tab) scrollTo(0, 0); if (req) document.getElementById(h)?.scrollIntoView(); draw();
}
if (window.__jump__) { window.__jump__ = (id) => { location.hash = id; }; document.addEventListener('click', (e) => { const x = e.target.closest?.('a[href^="#"]'); if (x) { e.preventDefault(); location.hash = x.getAttribute('href').slice(1); } }); }   // 离线合集里，# 链接要自己换
addEventListener('hashchange', route); addEventListener('resize', () => { draw(); if (tab === '3') drift(); }); route(); let pt = 0;
function frame(now) { const dt = Math.min(.1, (now - pt) / 1000 || 0); pt = now; if (tab !== '4') { if (on) { a += dt; t += dt * +$('#speed').value; if (t >= r.T) { t = r.T; play(false); } dirty = true; } if (dirty) draw(); } requestAnimationFrame(frame); }
if (!still) requestAnimationFrame(frame);
window.__back = { load, use, tune, snap(id, s, anim = 2) { a = anim; load(id); seek(r.hit + s); draw(); }, get r() { return r; }, get t() { return t; } };
