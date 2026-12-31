// 界面：把 JSON 里的字和数填进页面，管播放、拖动、滑块
import { simulate, stateAt, derived, checks, fill, MED_NAME, RING_NAME, EXH_NAME, DEST_NAME } from './core.js';
import { mountAct } from './act.js';
import { mountWafer } from './wafer.js';
import { mountBench } from './bench.js';
import { mountSafe } from './safe.js';
import { chamber, micro, lanes, leftCurve, gapCurve, defect, compare, COL, LX, begin } from './draw.js';

const SPEC = /*SPEC*/null;
const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)], Q = new URLSearchParams(location.search), still = Q.has('still');
const copy = (o) => JSON.parse(JSON.stringify(o));
let P = SPEC.P, R = copy(SPEC.R), sim, D, C, t = 0, a = 0, playing = false, zoom = 0, group = '', tab = '1', dirty = true, last = -1;
const hov = { left: null, gap: null };
const tag = (b) => `<span class="tag ${b}">${b}</span>`;
const link = (k) => { const s = SPEC.Q.sources[k]; return `<a class="src" href="${s.u}" target="_blank" rel="noopener">${s.t}</a>`; };
const sim0 = simulate(P, R), D0 = derived(sim0);                    // 第 4 章按原来的配方算，不跟第 2 章的滑块走
const F = (s) => fill(s, sim, D);

// 静态文字里的 {{…}}：第一次记住模板，之后每次改参数都重填
const act = mountAct({ SPEC, F: (s) => fill(s, sim0, D0), still }), waf = mountWafer({ SPEC, F: (s) => fill(s, sim0, D0), still, ideal: sim0.steps, busy: () => playing || act.playing, onResults: () => { if (tab === '3') reqs(); } }), ben = mountBench({ SPEC, F: (s) => fill(s, sim0, D0), still }), saf = mountSafe({ SPEC, F: (s) => fill(s, sim0, D0), still });
const tpl = []; { const w = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.includes('{{')) tpl.push([w.currentNode, w.currentNode.data]); }
$$('[data-src]').forEach((e) => (e.outerHTML = link(e.dataset.src)));

function rebuild() {
  sim = simulate(P, R); D = derived(sim); C = checks(sim);
  for (const [n, s] of tpl) n.data = F(s);
  $('#scrub').max = sim.T; t = Math.min(t, sim.T);
  const mL = (x) => `${x.toFixed(0)} mL`;
  $('#cost').innerHTML = `<tr><th>每片用掉的 SC1</th><th>数量</th><th>怎么算的</th></tr>
    <tr><td>单片，用完就排</td><td>${mL(D.sc1Fed)}</td><td>流量 × 时间</td></tr>
    <tr><td>单片，主段回收</td><td><b>${mL(D.sc1Loss)}</b></td><td>只有头段、收尾和片上那层膜白排</td></tr>
    <tr><td>槽式</td><td>${mL(D.batchMl)}</td><td>一槽药液摊给 ${D.batchWafers.toFixed(0)} 片</td></tr>`;
  $('#chips').innerHTML = sim.steps.map((s, i) => `<button data-i="${i}" style="border-left-color:${COL[s.med] || '#b9c3cd'}">${s.name}</button>`).join('');
  const sup = (b) => `<sup title="${b}">${b[0]}</sup>`, dr = { base: ['SC1 回收', '碱排废'], acid: ['DHF 回收', '酸排废'], water: ['水排放', '水排放'], org: ['有机排废', '有机排废'], down: ['', ''] };
  const to = (s) => (s.med || s.key.startsWith('dry') ? dr[s.ring][s.drain === 'rec' ? 0 : 1] : '');
  $('#recipe').innerHTML = '<tr><th>步</th><th>名称</th><th>喷什么</th><th>转/分</th><th>L/min</th><th>秒</th><th>环</th><th>液体去哪</th><th>排气</th></tr>' + sim.steps.map((s) => `<tr><td>${s.id}</td><td>${s.name}</td><td>${s.med ? MED_NAME[s.med] : s.key.startsWith('dry') ? '氮气' : ''}</td><td>${s.rpm}${sup(s.b.rpm)}</td><td>${s.flow}${sup(s.b.flow)}</td><td>${s.sec}${sup(s.b.sec)}</td><td>${RING_NAME[s.ring]}${s.end?.ring ? ` → ${RING_NAME[s.end.ring]}` : ''}</td><td>${to(s)}</td><td>${EXH_NAME[s.exh]}${s.end?.exh ? ` → ${EXH_NAME[s.end.exh]}` : ''}</td></tr>`).join('');
  $('#params').innerHTML = '<tr><th>名称</th><th>数值</th><th>依据</th><th>理由</th></tr>' + Object.values(P).filter((p) => p.name).map((p) => `<tr><td>${p.name}</td><td>${p.v} ${p.u}</td><td>${tag(p.b)}</td><td>${F(p.why)}${p.src ? link(p.src) : ''}</td></tr>`).join('');
  $('#sources').innerHTML = Object.entries(SPEC.Q.sources).map(([k, s]) => `<li id="src-${k}">${link(k)}：${s.note}</li>`).join('');
  reqs(); verdict(); last = -1; dirty = true;
  $('#edited').hidden = JSON.stringify(R) === JSON.stringify(SPEC.R);
}

function reqs() {
  const it = SPEC.Q.items, live = it.filter((r) => r.live), inAct = it.filter((r) => r.act), inSaf = it.filter((r) => r.saf), cells = Object.values(SPEC.MX.cells).flat(), seen = (id) => [...act.results(), ...waf.results()].filter((k) => k.r.J.req[id]?.ok).map((k) => k.s.id), chap = (id) => (id > 'TST-016' ? 5 : 4), prog = waf.results()[0]?.r.J.req, bad = live.filter((r) => !C[r.id].ok);
  $('#count').textContent = it.length;
  $('#score').innerHTML = `现在能核对的 ${live.length} 条：${bad.length ? `<span class="no">✕ ${bad.length} 条没做到</span>：${bad.map((r) => `<a href="#${r.id}">${r.id}</a>`).join('、')}` : '<span class="ok">✓ 全部做到</span>'}<br>另有 ${inAct.length} 条管的是“出了毛病怎么办”，在<a href="#4">第 4 章</a>和<a href="#5">第 5 章</a>跑场景来查。<br>还有 ${inSaf.length} 条管安全，在<a href="#7">第 7 章</a>的故障矩阵里查。`;
  const some = (L) => L.slice(0, 4).map((k) => `<a href="#${chap(k)}-${k}">${k}</a>`).join('、') + (L.length > 4 ? ` 等 ${L.length} 个` : '');
  const gs = ['', ...Object.keys(SPEC.Q.groups)];
  $('#filter').innerHTML = gs.map((g) => `<button data-g="${g}" class="${g === group ? 'on' : ''}">${g || '全部'} ${it.filter((r) => !g || r.g === g).length}</button>`).join('');
  $('#reqs').innerHTML = it.filter((r) => !group || r.g === group).map((r) => `<div class="req" id="${r.id}"><h4><small>${r.id}</small>${r.name} ${tag(r.b)}</h4><p>${F(r.req)}</p><p class="why"><span class="lab">为什么</span>${F(r.why)}${(r.src || []).map(link).join('')}</p><p class="st">${r.live ? (C[r.id].ok ? `<span class="ok">✓ 理想流程做到</span>　${C[r.id].got}${prog?.[r.id]?.ok ? `<br><span class="ok">✓ 程序跑整片也做到</span>　${prog[r.id].got}` : ''}` : `<span class="no">✕ 没做到</span>　${C[r.id].got}`) : r.act ? (seen(r.id).length ? `<span class="ok">✓ 场景里做到了</span>　${some(seen(r.id))}` : waf.ready() ? '<span class="no">✕ 没有场景能证明</span>' : '正在跑场景…') : r.saf ? (cells.some((c) => c[2].includes(r.id)) ? '<span class="no">✕ 故障矩阵里有格子没做到</span>' : `<span class="ok">✓ <a href="#7">故障矩阵</a>的 ${cells.length} 格里，没有一格违反</span>`) : `<span class="lab">以后查</span>${r.later}`}</p></div>`).join('');
}

// 滑块：两处水洗头段一起改
const heads = () => R.steps.filter((s) => s.key === 'rinse1head' || s.key === 'rinse2head');
function verdict() {
  const h = heads()[0]; $('#r-sec').value = h.sec; $('#r-rpm').value = h.rpm; $('#r-flow').value = h.flow;
  $('#o-sec').textContent = `${h.sec} 秒`; $('#o-rpm').textContent = `${h.rpm} 转/分`; $('#o-flow').textContent = `${h.flow} L/min`;
  const w = sim.ledger.waterDrain, ml = w.sc1 + w.dhf, ids = ['REQ-003', 'REQ-004'], ok = ids.every((i) => C[i].ok);
  $('#verdict').innerHTML = `${ok ? '<span class="ok">✓ 够长</span>' : '<span class="no">✕ 不够</span>'}　换干净要 ${D.need.toFixed(1)} 秒，现在给了 ${h.sec} 秒。换环以后，混进水排放的药液有 <b>${ml < .01 ? '不到 0.01' : ml.toFixed(2)} mL</b>。`;
}
for (const [id, k] of [['#r-sec', 'sec'], ['#r-rpm', 'rpm'], ['#r-flow', 'flow']]) $(id).addEventListener('input', (e) => { heads().forEach((s) => (s[k] = +e.target.value)); rebuild(); });
$('#reset').onclick = () => { R = copy(SPEC.R); rebuild(); };

function card(i) {
  const s = sim.steps[i], ex = [];
  if (s.med) ex.push(`${MED_NAME[s.med]} <b>${s.flow}</b> L/min ${tag(s.b.flow)}`);
  ex.unshift(`<b>${s.rpm}</b> 转/分 ${tag(s.b.rpm)}`); ex.push(`<b>${s.sec}</b> 秒 ${tag(s.b.sec)}`);
  $('#card').innerHTML = `<h2>${s.name}</h2><p>${F(s.do)}</p><p><span class="lab">为什么</span>${F(s.why)}</p>${s.skip ? `<p><span class="lab">不这样做</span>${F(s.skip)}</p>` : ''}<div class="n">${ex.map((x) => `<span>${x}</span>`).join('')}</div>${s.src ? `<div class="n" style="border:0;margin:0;padding-top:2px">出处${s.src.map(link).join('')}</div>` : ''}`;
  $$('#chips button').forEach((b, k) => b.classList.toggle('on', k === i));
  const b = $$('#chips button')[i], c = $('#chips'); if (c.scrollWidth > c.clientWidth) c.scrollTo({ left: b.offsetLeft - c.offsetLeft - 60, behavior: still ? 'auto' : 'smooth' });
}
function draw() {
  if (tab === '4') act.draw(); if (tab === '5') waf.draw(); if (tab === '6') ben.draw(); if (tab === '7') saf.draw();
  if (tab === '1') { compare($('#compare'), sim, a); if (dirty) defect($('#defect')); }
  if (tab === '2') {
    chamber($('#chamber'), sim, t, a); micro($('#micro'), sim, t, a); lanes($('#lanes'), sim, t, zoom);
    if (dirty) { leftCurve($('#left'), sim, hov.left); gapCurve($('#gap'), sim, hov.gap); }
    const i = stateAt(sim, t).step; if (i !== last) card(last = i);
    $('#clock').textContent = `${t.toFixed(1)} 秒`; if (document.activeElement !== $('#scrub') || playing) $('#scrub').value = t;
  }
  dirty = false;
}
const setPlay = (v) => { playing = v; $('#play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; dirty = true; };
const seek = (v) => { t = Math.max(0, Math.min(sim.T, v)); dirty = true; };
// 换步时停在这一步稍后一点，画面上已经是这一步的样子
const goStep = (i) => { i = Math.max(0, Math.min(sim.steps.length - 1, i)); const s = sim.steps[i]; seek(s.t0 + Math.min(1, s.sec / 2)); };
$('#play').onclick = () => { if (!playing && t >= sim.T - .1) t = 0; setPlay(!playing); };
$('#prev').onclick = () => goStep(stateAt(sim, t).step - 1); $('#next').onclick = () => goStep(stateAt(sim, t).step + 1);
$('#scrub').oninput = (e) => { setPlay(false); seek(+e.target.value); };
$('#chips').onclick = (e) => { const b = e.target.closest('button'); if (b) goStep(+b.dataset.i); };
$('#zoom').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; zoom = +b.dataset.z; $$('#zoom button').forEach((x) => x.classList.toggle('on', x === b)); dirty = true; };
$('#filter').onclick = (e) => { const b = e.target.closest('button'); if (b) { group = b.dataset.g; reqs(); } };
{ // 时序图上拖动换时间：窗口在按下时定住，不然“前后 6 秒”会跟着手指跑
  const cv = $('#lanes'); let win = null; const at = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 400; seek(win.t0 + (x - LX) / (400 - LX - 6) * (win.t1 - win.t0)); };
  cv.addEventListener('pointerdown', (e) => { setPlay(false); win = lanes(cv, sim, t, zoom); cv.setPointerCapture(e.pointerId); at(e); }); cv.addEventListener('pointermove', (e) => win && at(e)); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (win = null));
}
for (const k of ['left', 'gap']) { const cv = $('#' + k), f = (e) => { const r = cv.getBoundingClientRect(); hov[k] = (e.clientX - r.left) / r.width; dirty = true; }; cv.addEventListener('pointermove', f); cv.addEventListener('pointerdown', f); cv.addEventListener('pointerleave', () => { hov[k] = null; dirty = true; }); }

function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || '1', req = h.startsWith('REQ-'), was = tab; tab = req ? '3' : '1234567'.includes(h[0]) ? h[0] : '1';
  $$('main>section').forEach((s) => s.classList.toggle('on', s.id === 'c' + tab)); $$('#tabs a').forEach((x) => x.classList.toggle('on', x.hash === '#' + tab));
  dirty = true; last = -1; if (tab !== '2') setPlay(false); act.setPlay(false); waf.setPlay(false); ben.setPlay(false); saf.setPlay(false); if (tab !== '7') saf.stop(); if (tab === '7') { if (h[1] === '-') saf.load(h.slice(2)); saf.show(); if (was !== tab || h[1] === '-') scrollTo(0, 0); return; } if (tab === '6') { ben.show(h[1] === '-' ? h.slice(2) : ''); if (was !== tab) scrollTo(0, 0); return; } if (tab === '4') act.show(); if (tab === '5') waf.show(); if (tab === '3') waf.calc();
  if (req) { group = ''; reqs(); document.getElementById(h)?.scrollIntoView(); } else if (tab === '4' || tab === '5') { if (h[1] === '-') (tab === '4' ? act : waf).load(h.slice(2)); if (was !== tab || h[1] === '-') scrollTo(0, 0); } else { if (h[1] === '-') { const i = sim.steps.findIndex((s) => s.key === h.slice(2)); if (i >= 0) goStep(i); } if (was !== tab) scrollTo(0, 0); }
}
// 离线合集把两页装进一个框里，# 链接要自己换（平时不起作用）
if (window.__jump__) { window.__jump__ = (id) => { location.hash = id; }; document.addEventListener('click', (e) => { const x = e.target.closest?.('a[href^="#"]'); if (x) { e.preventDefault(); location.hash = x.getAttribute('href').slice(1); } }); }
addEventListener('hashchange', route); addEventListener('resize', () => { dirty = true; act.redraw(); waf.redraw(); ben.redraw(); saf.redraw(); });
rebuild(); goStep(1); route(); draw();
let pt = 0; const slow = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(now) {
  const dt = Math.min(.1, (now - pt) / 1000 || 0); pt = now;
  if (playing) { a += dt; t += dt * $('#speed').value; if (t >= sim.T) { t = sim.T; setPlay(false); } }
  else if (tab === '1' && !slow) { const r = $('#compare').getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) { a += dt; compare($('#compare'), sim, a); } }
  if (tab === '4') act.frame(dt); else if (tab === '5') waf.frame(dt); else if (tab === '6') ben.frame(dt); else if (tab === '7') saf.frame(dt); else if (playing || dirty) draw(); requestAnimationFrame(frame);
}
if (!still) requestAnimationFrame(frame);
window.__spm = { act, waf, ben, saf, snap(time, anim = 3, z) { if (z != null) zoom = z; t = time; a = anim; dirty = true; draw(); }, get sim() { return sim; }, get checks() { return C; }, get d() { return D; } };
