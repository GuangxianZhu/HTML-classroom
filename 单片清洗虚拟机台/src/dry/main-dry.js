// 干燥页面的界面：把 JSON 里的字和数填进页面，管播放、拖动、滑块
import { table, run, checks, defaults, derived, recAt, fill } from './model.js';
import { mountSafe } from './safe-dry.js';
import { walls, map, runMap, unmap, vial, chamber, trench, lanes, LX, LW } from './draw-dry.js';

const SPEC = /*SPEC*/null, { P, R, Q } = SPEC, tb = table(SPEC.TB), $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const still = new URLSearchParams(location.search).has('still'), slow = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tag = (b) => `<span class="tag ${b}">${b}</span>`, link = (k) => { const s = Q.sources[k]; return `<a class="src" href="${s.u}" target="_blank" rel="noopener">${s.t}</a>`; };
const set0 = defaults(R), base = run(P, R, tb, set0), ok0 = checks(base), W = SPEC.W;
const atm = (g) => Math.round(2 * g * 1e-3 / (W['wafer.gap'].v * 1e-9) / 101325), down = base.rec.filter((q) => q.t >= base.steps[6].t0 && q.t <= base.steps[6].t1), DEMO = { t: 20, hi: 7, lo: 2 };
const PP = { ...P, 'demo.t': { v: DEMO.t }, 'wet.wafer.gap': W['wafer.gap'] }, C = SPEC.TB.check;
const D0 = { ...derived(P, R, tb, set0), pullIpa: atm(W['ipa.gamma'].v), pullWater: atm(W['water.gamma'].v), pcAtm: Math.round(P['co2.pc'].v / .101325), crit40: tb.pcm(40).toFixed(1), crit120: tb.pcm(120).toFixed(1), boilGap: P['ipa.boil'].v - set0.temp, expN: C.n, expDy: (C.dy * 100).toFixed(1), hot: Math.round(down[0].T), cold: Math.round(Math.min(...down.map((q) => q.T))), total: Math.round(base.T), wetTotal: SPEC.wetTotal };
const F = (s, set = set0, D = D0) => fill(s, PP, R, set, D);
{ const w = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.includes('{{')) w.currentNode.data = F(w.currentNode.data); }
$$('[data-src]').forEach((e) => (e.outerHTML = link(e.dataset.src)));
let tab = '1', a = 0;

// 一次干燥的播放器：第 3、4 章各一个
function player(id, onDraw) {
  const el = (k) => $(`#${id}-${k}`), me = { r: base, t: 0, on: false, dirty: true }, cv = { cham: el('cham'), map: el('map'), tren: el('tren'), lanes: el('lanes') };
  me.play = (v) => { me.on = v; el('play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; me.dirty = true; };
  me.seek = (t) => { me.t = Math.max(0, Math.min(me.r.T, t)); me.dirty = true; };
  me.use = (r) => { me.r = r; el('scrub').max = r.T; me.seek(me.t); };
  me.draw = () => { if (cv.cham) chamber(cv.cham, me.r, me.t, a); runMap(cv.map, me.r, me.t); trench(cv.tren, me.r, me.t, a); lanes(cv.lanes, me.r, me.t); el('scrub').value = me.t; el('clock').textContent = `${me.t.toFixed(1)} 秒`; onDraw?.(me); me.dirty = false; };
  me.frame = (dt) => { if (me.on) { me.t += dt * (el('speed') ? +el('speed').value : 8); if (me.t >= me.r.T) { me.t = me.r.T; me.play(false); } me.dirty = true; } if (me.dirty) me.draw(); };
  el('play').onclick = () => { if (!me.on && me.t >= me.r.T - .1) me.t = 0; me.play(!me.on); }; el('scrub').oninput = (e) => { me.play(false); me.seek(+e.target.value); };
  let drag = false; const at = (e) => { const b = cv.lanes.getBoundingClientRect(); me.seek(((e.clientX - b.left) / b.width * 400 - LX) / LW * me.r.T); };
  cv.lanes.addEventListener('pointerdown', (e) => { drag = true; me.play(false); cv.lanes.setPointerCapture(e.pointerId); at(e); }); cv.lanes.addEventListener('pointermove', (e) => drag && at(e)); for (const k of ['pointerup', 'pointercancel']) cv.lanes.addEventListener(k, () => (drag = false));
  return me;
}

// 第 1 章
let wu = 0, won = !slow, hold = 0; const wPlay = (v) => { won = v; $('#w-play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; };
$('#w-play').onclick = () => { if (!won && wu >= 1) wu = 0; wPlay(!won); }; $('#w-scrub').oninput = (e) => { wPlay(false); wu = +e.target.value; walls($('#walls'), wu, a); };
const drawWalls = () => { walls($('#walls'), wu, a); $('#w-scrub').value = wu; };

// 第 2 章：两条路
const PATH = { cut: [[DEMO.t, DEMO.hi], [DEMO.t, DEMO.lo]], round: [[DEMO.t, DEMO.hi], [DEMO.t, 10], [50, 10], [50, DEMO.lo], [DEMO.t, DEMO.lo]] };
const demo = { t: DEMO.t, p: DEMO.hi, trail: [[DEMO.t, DEMO.hi]], key: '', d: 0, wait: 0, lv: null, hits: 0, marks: [] };
const liquid = (t, p) => t < tb.Tc && p > tb.psat(t);
const sayDemo = (s) => ($('#demo-say').innerHTML = s);
const started = '先按一个按钮，看管子里有没有液面。';
function reset() { Object.assign(demo, { t: DEMO.t, p: DEMO.hi, trail: [[DEMO.t, DEMO.hi]], d: 0, wait: 0, lv: null, hits: 0, marks: [] }); }
function drawDemo() { map($('#map0'), tb, { path: demo.key ? PATH[demo.key] : [], done: demo.trail, dot: { t: demo.t, p: demo.p }, marks: demo.marks }); vial($('#vial'), tb, demo.t, demo.p, a, demo.lv); }
function stepDemo(dt) {
  if (!demo.key) return; const L = PATH[demo.key]; if (demo.wait > 0) { demo.wait -= dt; demo.lv = Math.max(.02, demo.wait / 2.6); if (demo.wait <= 0) demo.lv = null; return; }
  let need = demo.d + dt * 26; const px = (q) => [q[0] * 3, q[1] * 13]; let left = need, i = 0; for (; i < L.length - 1; i++) { const A = px(L[i]), B = px(L[i + 1]), n = Math.hypot(B[0] - A[0], B[1] - A[1]); if (left <= n) { const u = left / n, was = liquid(demo.t, demo.p), t = L[i][0] + (L[i + 1][0] - L[i][0]) * u, p = L[i][1] + (L[i + 1][1] - L[i][1]) * u; demo.d = need; demo.t = t; demo.p = p; demo.trail.push([t, p]); if (was && !liquid(t, p) && t < tb.Tc && p < tb.Pc) { demo.hits++; demo.wait = 2.6; demo.lv = 1; demo.marks.push({ t, p: tb.psat(t), s: '出现液面' }); sayDemo('<b class="no">踩到线了。</b>一部分先变成气，和剩下的液体分成两层，液面从上往下退。沟里要是这样，墙就倒了。'); } return; } left -= n; }
  [demo.t, demo.p] = L.at(-1); demo.trail.push([demo.t, demo.p]); sayDemo(demo.hits ? `<b class="no">到了，液面出现过 ${demo.hits} 次。</b>液体是变成气了，代价是液面从头退到尾。` : '<b class="ok">到了，一次液面都没有。</b>起点是液体，终点是气体，中间只是一点一点变稀。'); demo.key = '';
}
$('#demo').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; reset(); demo.key = b.dataset.d; $$('#demo button').forEach((x) => x.classList.toggle('on', x === b)); sayDemo(b.dataset.d === 'cut' ? '温度不动，直接往下降压……' : '先加压、再加热，从临界点上面绕过去，然后降压、放凉……'); };
{ const cv = $('#map0'); let on = false; const at = (e) => { const b = cv.getBoundingClientRect(), k = 400 / b.width, q = unmap((e.clientX - b.left) * k, (e.clientY - b.top) * k), was = liquid(demo.t, demo.p); q.p = Math.max(.1, q.p); const now = liquid(q.t, q.p), cold = q.t < tb.Tc && q.p < tb.Pc && demo.t < tb.Tc; demo.t = q.t; demo.p = q.p; demo.trail.push([q.t, q.p]); if (demo.trail.length > 600) demo.trail.shift(); const gap = q.t < tb.Tc ? q.p - tb.psat(q.t) : 9; demo.lv = Math.abs(gap) < .22 ? .5 + gap / .5 : null; if (was !== now && (cold || (was && q.t < tb.Tc))) { demo.hits++; demo.marks.push({ t: q.t, p: Math.min(tb.Pc, tb.psat(q.t)) }); if (demo.marks.length > 8) demo.marks.shift(); } sayDemo(demo.hits ? `已经穿过那条线 <b class="no">${demo.hits} 次</b>，每次都有液面。` : '还没穿过线，<b class="ok">没出现液面</b>。'); drawDemo(); };
  cv.addEventListener('pointerdown', (e) => { on = true; demo.key = ''; demo.wait = 0; demo.hits = 0; demo.marks = []; demo.trail = []; $$('#demo button').forEach((x) => x.classList.remove('on')); const b = cv.getBoundingClientRect(), k = 400 / b.width, q = unmap((e.clientX - b.left) * k, (e.clientY - b.top) * k); demo.t = q.t; demo.p = Math.max(.1, q.p); cv.setPointerCapture(e.pointerId); at(e); }); cv.addEventListener('pointermove', (e) => on && at(e)); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (on = false)); }
function drawMix() { const v = +$('#r-w').value, w = v ? 10 ** (-3 + v / 100 * 2.3) : 0, top = (() => { const t = 80, z = (w / 60.1) / (w / 60.1 + (1 - w) / 44.01); let b = 0; for (let p = .5; p < tb.pcm(t); p += .1) if (z > tb.ys(t, p)) b = p; return b; })();
  map($('#map1'), tb, { w, tag: '' }); $('#o-w').textContent = w ? `${(w * 100).toFixed(w < .01 ? 2 : 1)}%` : '没有'; $('#w-say').innerHTML = !w ? '纯二氧化碳：只有一条黑线。' : top ? `80 ℃ 时，${top.toFixed(1)} MPa 以下会分成两层，冒出液面。` : w > .006 ? '80 ℃ 已经安全了。但凉的地方还有红色，所以降压时不能变凉。' : '红色几乎缩没了，可以降压。'; }
$('#r-w').oninput = drawMix;

// 第 3 章
let last = -1;
const p3 = player('p3', (me) => { const i = recAt(me.r, me.t).si; if (i === last) return; last = i; const s = me.r.steps[i]; $('#card').innerHTML = `<h2>${s.name}</h2><p>${F(s.do)}</p><p><span class="lab">为什么</span>${F(s.why)}</p><div class="n"><span><b>${s.sec}</b> 秒 ${tag(s.b)}</span><span>${s.p0 === s.p1 ? `<b>${s.p1}</b> MPa` : `<b>${s.p0} → ${s.p1}</b> MPa`}</span>${(s.src || []).map(link).join('')}</div>`; $$('#p3-chips button').forEach((b, k) => b.classList.toggle('on', k === i)); const b = $$('#p3-chips button')[i], c = $('#p3-chips'); if (c.scrollWidth > c.clientWidth) c.scrollTo({ left: b.offsetLeft - c.offsetLeft - 60, behavior: still ? 'auto' : 'smooth' }); });
$('#p3-chips').innerHTML = base.steps.map((s, i) => `<button data-i="${i}">${s.name}</button>`).join('');
const go = (i) => { const s = base.steps[Math.max(0, Math.min(7, i))]; p3.seek(s.t0 + Math.min(2, s.sec / 2)); };
$('#p3-chips').onclick = (e) => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); }; $('#p3-prev').onclick = () => go(recAt(p3.r, p3.t).si - 1); $('#p3-next').onclick = () => go(recAt(p3.r, p3.t).si + 1);
$('#steps').innerHTML = '<tr><th>步</th><th>名称</th><th>秒</th><th>压力 MPa</th><th>依据</th><th>做什么</th></tr>' + base.steps.map((s) => `<tr><td>${s.id}</td><td>${s.name}</td><td>${s.sec}</td><td>${s.p0 === s.p1 ? s.p1 : `${s.p0} → ${s.p1}`}</td><td>${tag(s.b)}</td><td>${F(s.do)}</td></tr>`).join('');

// 第 4 章
let set = { ...set0 }, kase = 'fastdown';
const p4 = player('p4', (me) => { const e = me.r.ev.pull, b = $('#p4-bad'), now = e && me.t >= e.t; b.className = 'badge' + (e ? ' no' : ''); b.textContent = !e ? '全程没有液面拉墙' : now ? `第 ${e.t.toFixed(0)} 秒，墙倒了` : `会在第 ${e.t.toFixed(0)} 秒出事`; $('#p4-jump').hidden = !e; });
$('#cases').innerHTML = R.cases.map((c) => `<button data-k="${c.key}">${c.name}</button>`).join('');
$('#sliders').innerHTML = Object.entries(R.set).map(([k, s]) => `<label>${s.name}<output id="o-${k}"></output><input data-k="${k}" type="range" min="${s.min}" max="${s.max}" step="${s.step}"></label>`).join('') + '<p><button id="s-reset">恢复照规划做</button></p>';
function rerun(jump) {
  const r = run(P, R, tb, set), k = checks(r); p4.use(r); for (const [n, s] of Object.entries(R.set)) { $(`#o-${n}`).textContent = `${set[n]} ${s.u}`; $(`[data-k="${n}"]`).value = set[n]; }
  const c = R.cases.find((q) => q.key === kase); $$('#cases button').forEach((b) => b.classList.toggle('on', b.dataset.k === kase)); $('#case-say').textContent = c ? c.say : '你自己调的。下面看哪条没做到。';
  $('#judge').innerHTML = Q.items.filter((q) => q.live).map((q) => ({ q, v: k[q.id] })).sort((x, y) => x.v.ok - y.v.ok).map(({ q, v }) => `<li class="${v.ok ? '' : 'bad'}"><span class="${v.ok ? 'ok' : 'no'}">${v.ok ? '✓' : '✕'}</span> ${q.name}<small>${v.got}${v.ok ? '' : `　<button class="jump" data-t="${v.t}">看那一刻</button>`}</small></li>`).join('');
  if (jump) { p4.play(false); p4.seek(r.ev.pull ? r.ev.pull.t + 2 : r.steps[6].t0); }
}
$('#cases').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kase = b.dataset.k; set = { ...set0, ...R.cases.find((c) => c.key === kase).set }; rerun(true); };
$('#sliders').oninput = (e) => { const k = e.target.dataset.k; if (!k) return; set[k] = +e.target.value; kase = R.cases.find((c) => Object.keys(set0).every((n) => ({ ...set0, ...c.set })[n] === set[n]))?.key; rerun(true); };
$('#s-reset').onclick = () => { kase = 'ok'; set = { ...set0 }; rerun(true); }; $('#judge').onclick = (e) => { const b = e.target.closest('.jump'); if (b) { p4.play(false); p4.seek(+b.dataset.t + .5); $('#p4-map').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); } };
$('#p4-jump').onclick = () => { p4.play(false); p4.seek(p4.r.ev.pull.t + 1.5); };

// 第 5 章：控制程序和故障
const safe = mountSafe({ SPEC, tb, set0, F, still }), broke = new Set(Object.values(SPEC.MX.cells).flat().flatMap((c) => c[2]));

// 第 6 章
{ const L = Q.items.filter((q) => q.live), bad = L.filter((q) => !ok0[q.id].ok), B = Q.items.filter((q) => q.by); $('#count').textContent = Q.items.length;
  $('#score').innerHTML = `按第 3 章的流程核对 ${L.length} 条：${bad.length ? `<span class="no">✕ ${bad.length} 条没做到</span>` : '<span class="ok">✓ 全部做到</span>'}。安全 ${B.length} 条，用第 5 章的故障查：${B.some((q) => broke.has(q.id)) ? '<span class="no">✕ 有没做到的</span>' : '<span class="ok">✓ 全部守住</span>'}。交接 ${Q.items.length - L.length - B.length} 条，在<a href="交接.html#3">湿片交接</a>那一页查。`;
  $('#reqs').innerHTML = Object.entries(Q.groups).map(([g, d]) => `<h3>${g}<small class="note">${d}</small></h3>` + Q.items.filter((q) => q.g === g).map((q) => `<div class="req" id="${q.id}"><h4><small>${q.id}</small>${q.name} ${tag(q.b)}</h4><p>${F(q.req)}</p><p class="why"><span class="lab">为什么</span>${F(q.why)}${q.src.map(link).join('')}</p><p class="st">${q.live ? `<span class="${ok0[q.id].ok ? 'ok">✓ 做到' : 'no">✕ 没做到'}</span>　${ok0[q.id].got}` : q.by ? `<span class="${broke.has(q.id) ? 'no">✕ 有故障破了它' : 'ok">✓ 守住'}</span>　用故障查：${q.by.map((f) => `<a href="#5-${f}-${f === 'lockStick' || f === 'lockLie' ? 'lock' : f.startsWith('gauge') ? 'down1' : 'flow1'}">${SPEC.S.faults[f].n}</a>`).join('、')}` : `<span class="lab">在交接页查</span>${q.link.map((k) => `<a href="交接.html#2-${k}">${k}</a>`).join('、')}`}</p></div>`).join('')).join('');
  const row = (p) => `<tr><td>${p.name}</td><td>${p.v} ${p.u}</td><td>${tag(p.b)}</td><td>${F(p.why)}${p.src ? link(p.src) : ''}</td></tr>`; $('#params').innerHTML = '<tr><th>名称</th><th>数值</th><th>依据</th><th>理由</th></tr>' + [...Object.values(R.set), R.kgmin, ...Object.values(P).filter((p) => p.name)].map(row).join('');
  $('#sources').innerHTML = Object.keys(Q.sources).map((k) => `<li>${link(k)}：${Q.sources[k].note}</li>`).join(''); }

function draw() { if (tab === '1') drawWalls(); if (tab === '2') { drawDemo(); drawMix(); } if (tab === '3') p3.draw(); if (tab === '4') p4.draw(); if (tab === '5') safe.draw(); }
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || '1', req = h.startsWith('REQ-'), was = tab; tab = req ? '6' : '123456'.includes(h[0]) ? h[0] : '1';
  $$('main>section').forEach((s) => s.classList.toggle('on', s.id === 'c' + tab)); $$('#tabs a').forEach((x) => x.classList.toggle('on', x.hash === '#' + tab)); p3.play(false); p4.play(false); safe.setPlay(false);
  if (h[1] === '-') { if (tab === '3') { const i = base.steps.findIndex((s) => s.key === h.slice(2)); if (i >= 0) go(i); } if (tab === '4') $(`#cases [data-k="${CSS.escape(h.slice(2))}"]`)?.click(); if (tab === '5') safe.load(h.slice(2)); }
  if (was !== tab) scrollTo(0, 0); if (req) document.getElementById(h)?.scrollIntoView(); draw();
}
// 离线合集把两页装进一个框里，# 链接要自己换（平时不起作用）
if (window.__jump__) { window.__jump__ = (id) => { location.hash = id; }; document.addEventListener('click', (e) => { const x = e.target.closest?.('a[href^="#"]'); if (x) { e.preventDefault(); location.hash = x.getAttribute('href').slice(1); } }); }
addEventListener('hashchange', route); addEventListener('resize', draw);
p3.use(base); go(2); sayDemo(started); set = { ...set0, ...R.cases.find((c) => c.key === kase).set }; rerun(true); route();
let pt = 0;
function frame(now) {
  const dt = Math.min(.1, (now - pt) / 1000 || 0); pt = now; a += dt;
  if (tab === '1' && won) { if (wu >= 1) { hold += dt; if (hold > 2.5) { hold = 0; wu = 0; } } else wu = Math.min(1, wu + dt / 9); drawWalls(); }
  if (tab === '2') { const live = demo.key; stepDemo(dt); if (live || !slow) drawDemo(); }
  if (tab === '3') p3.frame(dt); if (tab === '4') p4.frame(dt); if (tab === '5') safe.frame(dt); requestAnimationFrame(frame);
}
if (!still) requestAnimationFrame(frame);
window.__dry = { safe, p3, p4, demo, base, checks: ok0, walls(u) { wu = u; drawWalls(); }, snap(k, t, anim = 3) { a = anim; const p = k === 3 ? p3 : p4; p.play(false); p.seek(t); p.draw(); }, demoRun(key, sec) { reset(); demo.key = key; for (let i = 0; i < sec * 30; i++) stepDemo(1 / 30); drawDemo(); } };
