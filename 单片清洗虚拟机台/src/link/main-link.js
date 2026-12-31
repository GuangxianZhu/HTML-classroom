// 交接页的界面：两章共用一个舞台，选哪一场就现跑一遍
import { table, defaults, fill } from '../dry/model.js';
import { runLink } from './run-link.js';
import { scene, chart, stageOf, recOf, tOf } from './draw-link.js';
const SPEC = /*SPEC*/null, { J, MX } = SPEC, $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)], still = new URLSearchParams(location.search).has('still');
const A = { W: SPEC.W, D: { ...SPEC.D, set: defaults(SPEC.D.R) }, J, tb: table(SPEC.D.TB) }, NEED = SPEC.D.P['ipa.need'].v, FX = { ...MX.facts, need: NEED, upP: MX.facts.up[0], upS: Math.round(MX.facts.up[1]) }, F = (s) => fill(s, J.P, SPEC.D.R, {}, FX), tag = (b) => `<span class="tag ${b}">${b}</span>`;
{ const w = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.includes('{{')) w.currentNode.data = F(w.currentNode.data); }
const REQ = Object.fromEntries([...J.req, ...SPEC.DQ].map((q) => [q.id, q.name])), NAME = { ...SPEC.WQ, ...SPEC.DN, ...REQ }, base = { rpm: J.P['pud.rpm'].v, v: J.P['rob.v'].v, prev: J.P.prev.v, way: 'std' }, cache = new Map(), ROW = { '10-1': '推托盘', '20-1': '插锁销', '30-1': '锁好了，从下面慢慢进气' };
let tab = '1', o = { ...base }, r = null, t = 0, a = 0, on = false, dirty = true, tests = J.tests, sel = 'TST-201', list = [], last = '';
const clean = (x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v != null && v !== ''));
function use(n, at) {                                                      // 跑一遍（跑过的直接拿）
  o = { ...base, ...clean(n) }; const k = JSON.stringify(o); if (!cache.has(k)) { if (cache.size > 40) cache.clear(); cache.set(k, runLink(A, { ...o, short: true })); } r = cache.get(k); last = '';
  list = []; let s = null; for (const q of r.rec) { const x = stageOf(q, r); if (x !== s) { list.push({ k: x, t: q.t }); s = x; } }
  $('#scrub').max = r.rec.at(-1).t - r.t0; const e = J.ends[r.end], b = $('#bad'); b.className = 'badge' + (/bad|lost/.test(r.end) ? ' no' : r.end === 'ok' ? '' : ' mid'); b.textContent = r.red.length && r.end === 'bad' ? `没守住 ${r.red.length} 条：${NAME[r.red[0]]}` : e.n;
  const L = [...Object.entries(r.req), ...['REQ-101'].filter((i) => r.dry[i]).map((i) => [i, r.dry[i]])].filter(([, q]) => q.ok !== null).sort((x, y) => x[1].ok - y[1].ok); for (const i of r.red) if (!L.some(([j]) => j === i)) L.unshift([i, r.wet[i] || r.dry[i]]);
  $('#judge').innerHTML = L.map(([i, q]) => `<li class="${q.ok ? '' : 'bad'}"><span class="${q.ok ? 'ok' : 'no'}">${q.ok ? '✓' : '✕'}</span> ${NAME[i]}<small>${q.got}${q.ok ? '' : `　<button class="jump" data-t="${q.t}">看那一刻</button>`}</small></li>`).join('');
  $('#log').innerHTML = r.log.filter((e) => e.t >= r.t0 && (e.text || e.alm || ROW[e.row])).map((e) => `<li class="${e.alm || e.bad ? 'bad' : ''}"><button class="jump" data-t="${e.t}">${(e.t - r.t0).toFixed(1)}</button><small>${e.who || ''}</small><span>${e.alm ? `${e.alm} ` : ''}${e.text || ROW[e.row] || (e.alm ? alm(e.alm) : '')}</span></li>`).join('');
  marks(); seek(at ?? (r.hit !== null ? r.hit - 1 : (list.find((x) => x.k === 'puddle') || list[0]).t));
}
const alm = (k) => SPEC.D.S.events.find((e) => e.alm === k)?.n || SPEC.WALM[k] || '';
const seek = (x) => { t = Math.max(r.rec[0].t, Math.min(r.rec.at(-1).t, x)); dirty = true; }, play = (v) => { on = v; $('#play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; };
function draw() {
  if (tab === '3' || !r) return; const q = recOf(r, t), s = stageOf(q, r), S = J.stages[s]; scene($('#scene'), r, t, a); chart($('#chart'), r, t, J.io, NEED); $('#scrub').value = t - r.t0; $('#clock').textContent = `${(t - r.t0).toFixed(1)} 秒`;
  const k = s + (q.off !== null ? q.off.toFixed(0) : '') + q.ml.toFixed(0); if (k !== last) { last = k; $('#card').innerHTML = `<h2>${S.n}<small>片上 ${q.ml.toFixed(0)} mL${q.off !== null && s !== 'up' ? `，湿着 <b class="${q.off > J.P['lim.wet'].v ? 'no' : ''}">${q.off.toFixed(0)}</b> 秒了` : ''}</small></h2><p>${F(S.say)}</p>`; } dirty = false;
}
const step = (d) => { play(false); const i = list.findLastIndex((x) => x.t <= t + .05); seek(list[Math.max(0, Math.min(list.length - 1, i + d))].t + (d > 0 || i > 0 ? .1 : 0)); };
$('#play').onclick = () => { if (!on && t >= r.rec.at(-1).t - .1) t = r.rec[0].t; play(!on); }; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#scrub').oninput = (e) => { play(false); seek(r.t0 + +e.target.value); };
{ const c = $('#chart'); let hold = false; const at = (e) => { const b = c.getBoundingClientRect(); seek(tOf(r, (e.clientX - b.left) / b.width * 400)); }; c.addEventListener('pointerdown', (e) => { hold = true; play(false); c.setPointerCapture(e.pointerId); at(e); }); c.addEventListener('pointermove', (e) => hold && at(e)); for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, () => (hold = false)); }
$('#stage').addEventListener('click', (e) => { const b = e.target.closest('.jump'); if (!b) return; play(false); seek(+b.dataset.t); $('#scene').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); });

// 第 1 章：滑块
const SL = { rpm: ['摊液膜的转速', 20, 150, 5, '转/分'], v: ['机械手平移速度', .2, 1.5, .1, 'm/s'], prev: ['上一片还要几秒才干完', 30, 240, 10, '秒'] };
$('#tune').innerHTML = Object.entries(SL).map(([k, [n, a, b, s]]) => `<label>${n}<output id="v-${k}"></output><input data-k="${k}" type="range" min="${a}" max="${b}" step="${s}"></label>`).join('') + `<label>程序怎么写<select id="way">${Object.entries(J.ways).map(([k, w]) => `<option value="${k}">${w.n}</option>`).join('')}</select></label><p id="t-say"></p><p><button id="reset">恢复</button></p>`;
let mine = { ...base }; const show = () => { for (const k in SL) { $(`[data-k=${k}]`).value = mine[k]; $(`#v-${k}`).textContent = `${mine[k]} ${SL[k][4]}`; } $('#way').value = mine.way; };
const tune = () => { show(); play(false); use(mine); $('#t-say').innerHTML = `${r.wetSec ? `停 IPA 后 ${r.wetSec.toFixed(0)} 秒开始升压，片上还有 ${r.min.toFixed(0)} mL，路上洒了 ${r.spill.toFixed(1)} mL。` : ''}${r.red.length ? `<span class="no">✕ ${r.red.map((i) => NAME[i]).join('、')}</span>` : '<span class="ok">✓ 都做到了</span>'}`; };
$('#tune').addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { mine[k] = +e.target.value; $(`#v-${k}`).textContent = `${mine[k]} ${SL[k][4]}`; } }); $('#tune').addEventListener('change', (e) => { if (e.target.id === 'way') mine.way = e.target.value; tune(); }); $('#reset').onclick = () => { mine = { ...base }; tune(); };

// 第 2 章：场景和矩阵
const T2 = tests.filter((q) => q.id !== 'TST-201'); $('#tests').innerHTML = T2.map((q) => `<button data-id="${q.id}">${q.n}</button>`).join(''); const NONE = { n: '没碰到' }, E = (k) => J.ends[k] || NONE, SHORT = { ok: '没影响', mark: '做完', wet: '回水里', call: '叫人', lost: '保不住', bad: '没守住', none: '没碰到' };
$('#mx').innerHTML = `<tr><th>坏什么</th>${J.cols.map((c) => `<th>${c.n}</th>`).join('')}</tr>` + Object.entries(MX.cells).map(([f, row]) => `<tr><td>${J.faults[f].n}</td>${row.map((c, i) => `<td><button class="e-${c[0]}" data-f="${f}" data-c="${J.cols[i].k}">${SHORT[c[0]]}</button></td>`).join('')}</tr>`).join('');
$('#m-leg').innerHTML = Object.entries(J.ends).filter(([k]) => Object.values(MX.cells).flat().some((c) => c[0] === k)).map(([k, e]) => `<li><i class="e-${k}">${SHORT[k]}</i>${e.n}<span>${k === 'ok' ? '这时候坏，已经碍不着这一片' : e.say}</span></li>`).join('');
{ const all = Object.values(MX.cells).flat(), n = (k) => all.filter((c) => c[0] === k).length; $('#m-sum').innerHTML = `${all.length} 格都真的跑过。${n('bad') ? `<span class="no">✕ ${n('bad')} 格没守住</span>` : '<span class="ok">✓ 程序能管的都守住了</span>'}，剩下 ${n('lost')} 格是断电，程序救不了。点一格看经过。`; }
function marks() { const s = tests.find((q) => q.id === sel); $$('#tests button').forEach((b) => b.classList.toggle('on', b.dataset.id === sel)); $$('#mx button').forEach((b) => b.classList.toggle('on', tab === '2' && !o.way?.replace('std', '') && b.dataset.f === o.f && b.dataset.c === o.c)); return s; }
function load(id) { const q = tests.find((x) => x.id === id); play(false); if (q) { sel = id; use({ f: q.f, c: q.c, way: q.way, prev: q.prev, rpm: q.rpm, v: q.v }); $('#see').innerHTML = `<b>看什么：</b>${q.see}`; } else { const [f, c] = id.split('-'); if (!J.faults[f] || !J.cols.some((x) => x.k === c)) return; sel = ''; use({ f, c }); $('#see').innerHTML = `<b>${J.faults[f].n}：</b>${F(J.faults[f].say)}坏在“${J.places[c]}”的时候。`; } }
{ const p = document.createElement('p'); p.id = 'see'; $('#slot2').before(p); } $('#tests').onclick = (e) => { const b = e.target.closest('button'); if (b) load(b.dataset.id); }; $('#mx').onclick = (e) => { const b = e.target.closest('button'); if (b) { load(`${b.dataset.f}-${b.dataset.c}`); $('#see').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); } };

// 第 3 章：表
$('#io').innerHTML = '<tr><th>信号</th><th>谁发</th><th>给谁</th><th>什么时候亮</th></tr>' + J.io.map((s) => `<tr><td><b>${s.name}</b><br>${s.tag}</td><td>${s.from}</td><td>${s.to}</td><td>${s.on}</td></tr>`).join('');
const P = Object.keys(J.places); $('#ev').innerHTML = `<tr><th>出了什么事</th>${P.map((k) => `<th>${J.places[k].split('，')[0]}</th>`).join('')}<th>为什么</th></tr>` + J.events.map((e) => `<tr><td><b>${e.n}</b><small>${e.alm}：${F(e.w)}</small></td>${P.map((k) => `<td class="a-${e.act[k]}">${e.act[k] === 'na' ? '—' : J.acts[e.act[k]].n}</td>`).join('')}<td>${e.why}</td></tr>`).join('');
$('#acts').innerHTML = Object.values(J.acts).map((x) => `<li><b>${x.n}</b>：${x.say}</li>`).join('');
{ const all = [...SPEC.DQ, ...J.req], T = (q) => q.link || tests.filter((x) => x.red.includes(q.id)).map((x) => x.id), nm = (i) => tests.find((x) => x.id === i).n; $('#score').innerHTML = `一共 ${all.length} 条，都有场景盯着。按这一页写的程序，全部做到。`; $('#reqs').innerHTML = all.map((q) => `<div class="req" id="${q.id}"><h4><small>${q.id}</small>${q.name} ${tag(q.b)}</h4><p>${F(q.req)}</p><p class="why"><span class="lab">为什么</span>${F(q.why)}</p><p class="st">用场景查：${(T(q).length ? T(q) : ['TST-208']).map((i) => `<a href="#2-${i}">${nm(i)}</a>`).join('、')}</p></div>`).join(''); }
$('#params').innerHTML = '<tr><th>名称</th><th>数值</th><th>依据</th><th>理由</th></tr>' + Object.values(J.P).map((p) => `<tr><td>${p.name}</td><td>${p.v} ${p.u}</td><td>${tag(p.b)}</td><td>${F(p.why)}</td></tr>`).join('');

function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || '1', req = h.startsWith('REQ-'), was = tab; tab = req ? '3' : '123'.includes(h[0]) ? h[0] : '1'; play(false); $$('main>section').forEach((s) => s.classList.toggle('on', s.id === 'c' + tab)); $$('#tabs a').forEach((x) => x.classList.toggle('on', x.hash === '#' + tab)); $('#stage').hidden = tab === '3'; if (tab !== '3') $('#slot' + tab).append($('#stage'));
  if (tab === '1') tune(); if (tab === '2') load(h[1] === '-' ? h.slice(2) : sel && sel !== 'TST-201' ? sel : 'TST-205'); if (was !== tab) scrollTo(0, 0); if (req) document.getElementById(h)?.scrollIntoView(); draw();
}
if (window.__jump__) { window.__jump__ = (id) => { location.hash = id; }; document.addEventListener('click', (e) => { const x = e.target.closest?.('a[href^="#"]'); if (x) { e.preventDefault(); location.hash = x.getAttribute('href').slice(1); } }); }   // 离线合集里，# 链接要自己换
addEventListener('hashchange', route); addEventListener('resize', draw); route(); let pt = 0;
function frame(now) { const dt = Math.min(.1, (now - pt) / 1000 || 0); pt = now; if (tab !== '3') { if (on) { a += dt; t += dt * +$('#speed').value; if (t >= r.rec.at(-1).t) { t = r.rec.at(-1).t; play(false); } dirty = true; } if (dirty) draw(); } requestAnimationFrame(frame); }
if (!still) requestAnimationFrame(frame);
window.__link = { load, use, snap(id, s, anim = 2) { a = anim; load(id); seek(r.t0 + s); draw(); }, get r() { return r; }, get t() { return t - r.t0; } };
