// 第 5 章的界面：两种降压对比、故障矩阵、点一格看经过、应对表、联锁表、正常流程的时序表
import { chamber, runMap } from './draw-dry.js';
import { runDry, endOf } from './run-dry.js';
import { buildRows, CFG } from './guard-dry.js';
import { downs, matrix, matrixHit, live, winOf, GX, GW, END } from './draw-guard.js';

export function mountSafe({ SPEC, tb, set0, F, still }) {
  const $ = (q) => document.querySelector(q), { P, R, Q, S, TT, IO, MX } = SPEC, SP = { P, R, S, TT }, REQ = Object.fromEntries(Q.items.map((q) => [q.id, q.name])), PT = Object.fromEntries(IO.points.map((p) => [p.tag, p])), FL = Object.keys(S.faults), COL = (k) => S.cols.find((c) => c.k === k), ALM = Object.fromEntries(S.events.map((e) => [e.alm, e]));
  REQ.LINE = '不许撞上二氧化碳的分界线'; const sec = (v) => v.toFixed(1), jump = (v) => `<button class="jump" data-t="${v}">${sec(v)} 秒</button>`, badge = (e) => `<i class="cell" style="background:${END[e][0]};color:${END[e][2]}">${END[e][1]}</i>`, num = (x) => +(+x).toFixed(3);
  const sig = (s) => IO.extra[s] || (s[0] === '!' ? `“${PT[s.slice(1)].name}”没有亮` : PT[s].name), act = (list) => list.map(([y, x]) => (PT[y].k === 'DO' ? `${PT[y].name}：${(x ? PT[y].on : PT[y].off).replace('断电', '')}` : `${PT[y].name} ${num(x)} ${PT[y].on}`)).join('；') || '只记下这一刻';
  const cond = (c) => (S.conds[c] ? F(S.conds[c]) : PT[c].name), rows = buildRows(P, R, TT, set0), ROW = Object.fromEntries(rows.map((r) => [r.id, r]));
  // 把控制器和设备的一次运行，换成剖面图、压力-温度图认得的样子
  const view = (r) => {
    const keys = R.steps.map((s) => s.key), seen = keys.filter((k) => r.seg[k] != null), V = P['cham.v'].v / 1e3, on = (x) => x > .5;
    r.dt = P.scan.v; r.tb = tb; r.steps = seen.map((k, i) => ({ ...R.steps.find((s) => s.key === k), t0: r.seg[k], t1: i + 1 < seen.length ? r.seg[seen[i + 1]] : r.T, sec: 1 }));
    r.liar = r.list.some((f) => /^gauge/.test(f)); r.hotLiar = r.list.includes('tempHigh');
    r.rec = r.rec.map(({ t, I, O, rk, act: a, sp, x }) => ({ t, O, sp: ['down', 'open'].includes(rk) && r.small ? 0 : sp, si: seen.indexOf(rk), p: x.p, T: x.T, Tf: x.Tf, Tw: x.Tw, rho: x.m / V, liq: x.liq, all: x.all, w: x.w, wl: x.wl, pc: x.pc, co2: x.dome ? 'dome' : '', dew: x.dew, pull: x.pull, free: x.free, melted: x.melted, ppm: x.ppm, say: a ? S.acts[a].n : '', v: { door: x.door, pin: x.pin, low: on(x.low), side: on(x.side), ex: on(x.ex), sv: on(x.sv), pump: on(x.pump), heat: x.heat, fin: x.fin, A: I.P_A, B: I.P_B, ta: I.T_A } }));
    return r;
  };
  let sel = { f: 'uaLow', c: 'flow2' }, f2 = '', way = 'std', at = 80, temp = set0.temp, run = null, t = 0, a = 0, zoom = 0, playing = false, dirty = true, grid = true, last = -1, D = null;

  // 固定的表
  const opts = (none) => (none ? '<option value="">没有</option>' : '') + [...new Set(FL.map((f) => S.faults[f].g))].map((g) => `<optgroup label="${g}">${FL.filter((f) => S.faults[f].g === g).map((f) => `<option value="${f}">${S.faults[f].n}</option>`).join('')}</optgroup>`).join('');
  $('#g-fault').innerHTML = opts(1); $('#g-f2').innerHTML = opts(1); $('#g-col').innerHTML = S.cols.map((c) => `<option value="${c.k}">${c.n}</option>`).join(''); $('#g-way').innerHTML = Object.entries(S.ways).map(([k, w]) => `<option value="${k}">${w.n}</option>`).join(''); $('#g-chips').innerHTML = S.tests.map((q) => `<button data-id="${q.id}">${q.n}</button>`).join('');
  $('#g-legend').innerHTML = Object.entries(S.ends).map(([k, e]) => `<li>${badge(k)}<b>${e.n}</b><span>${e.say}</span></li>`).join('');
  { const all = Object.values(MX.cells).flat(), n = (k) => all.filter((c) => c[0] === k).length, p = MX.pairs; $('#g-n').textContent = all.length; $('#g-nf').textContent = FL.length; $('#g-nc').textContent = S.cols.length; $('#g-ni').textContent = S.ilk.length;
    $('#g-total').innerHTML = `${n('bad') ? `<span class="no">✕ ${n('bad')} 格破了底线</span>` : `<span class="ok">✓ ${all.length} 格，没有一格破底线</span>`}　${Object.keys(S.ends).filter((k) => k !== 'bad').map((k) => `${badge(k)}${n(k)}`).join('　')}`;
    $('#g-pairs').innerHTML = `任选两种，放在慢升压、流通、降压时同时坏，一共 <b>${p.n}</b> 次。${p.ends.bad ? `有 <span class="no">${p.ends.bad} 次破了底线</span>：` : '<span class="ok">✓ 没有一次破底线</span>。'}`;
    $('#g-pbad').innerHTML = p.bad.map(([l, c, k]) => `<li><button class="jump" data-pair="${l.join()},${c}">${l.map((f) => S.faults[f].n).join(' + ')}</button>，坏在“${COL(c).n}”：${k.map((i) => REQ[i]).join('、')}</li>`).join(''); }
  { const ph = Object.keys(S.phases); $('#g-events').innerHTML = `<tr><th>出了什么事</th>${ph.map((k) => `<th>${S.phases[k]}</th>`).join('')}<th>为什么这样定</th></tr>` + S.events.map((e) => `<tr><td><b>${e.n}</b><br><small>${e.alm}：${F(e.w)}</small></td>${ph.map((k) => `<td class="act a-${e.act[k]}">${e.act[k] === 'na' ? '不看' : S.acts[e.act[k]].n}</td>`).join('')}<td class="why">${F(e.why)}</td></tr>`).join(''); $('#g-acts').innerHTML = Object.values(S.acts).map((x) => `<li><b>${x.n}</b>：${x.say}</li>`).join(''); }
  $('#g-ilk').innerHTML = '<tr><th>编号</th><th>联锁</th><th>要满足的条件</th></tr>' + S.ilk.map((k) => `<tr><td>${k.id}</td><td>${k.n}</td><td>${k.need.map(cond).join('；')}</td></tr>`).join('');
  $('#g-rows').innerHTML = '<tr><th>行</th><th>从哪一行算起</th><th>等几秒</th><th>看到什么信号</th><th>做什么</th></tr>' + rows.map((r) => `<tr><td>${r.id}</td><td>${r.from || '一开始'}</td><td>${num(r.wait)}</td><td>${r.see.map(sig).join('、') || '不看信号'}${r.gate ? '<br><small>响过报警就不做</small>' : ''}</td><td>${act(r.do)}</td></tr>`).join('');

  // 两种降压
  function compare() {
    const T = +$('#g-temp').value, u = +$('#g-ua').value, sp = { ...SP, P: { ...P, 'fault.ua': { v: u } } }, f = u < 100 ? { list: ['uaLow'], col: COL('soak'), at: 0 } : {};
    D = ['temp', 'time'].map((d) => { const r = runDry(sp, tb, { ...set0, temp: T }, f, { down: d }), q = r.rec.filter((k) => k.t >= r.seg.down && k.x.p > .13), t0 = r.seg.down; return { time: d === 'time', pts: q.filter((_, i) => i % 3 === 0).map((k) => ({ t: k.t - t0, T: k.x.T, p: k.x.p })), line: r.J.line ? r.J.line.t - t0 : null, cold: Math.min(...q.filter((k) => k.x.p >= P['co2.pc'].v).map((k) => k.x.T)), end: q.at(-1).t - t0 }; });
    const need = P['co2.tc'].v + P['lim.dt'].v, say = (d) => (d.line != null ? '<span class="no">✕ 撞线</span>' : d.cold < need ? '<span class="no">✕ 余量不够</span>' : '<span class="ok">✓ 绕过去了</span>'); $('#g-tempv').textContent = `${T} ℃`; $('#g-uav').textContent = u === 100 ? '正常' : `只剩 ${u}%`;
    $('#g-say').innerHTML = D.map((d) => `<b>${d.time ? '只看时间' : '看着温度降'}</b>：用了 ${d.end.toFixed(0)} 秒，过临界压力以前最凉 ${d.cold.toFixed(0)} ℃，${say(d)}`).join('<br>'); downs($('#g-down'), P, D);
  }
  $('#g-temp').oninput = (e) => ($('#g-tempv').textContent = `${e.target.value} ℃`); $('#g-ua').oninput = (e) => ($('#g-uav').textContent = `只剩 ${e.target.value}%`); $('#g-temp').onchange = $('#g-ua').onchange = compare;
  $('#g-pre').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; [$('#g-temp').value, $('#g-ua').value] = b.dataset.v.split(','); compare(); };

  // 点一格
  const same = (q) => q.f === sel.f && !f2 && q.way === way && q.c === sel.c && COL(q.c).at === at && (q.set?.temp || set0.temp) === temp;
  function build() {
    const c = COL(sel.c), list = [sel.f, f2].filter(Boolean); run = view(runDry(SP, tb, { ...set0, temp }, { list, col: c, at }, S.ways[way].cfg)); const e = endOf(S, run), hit = S.tests.find(same), J = { ...run.J.req, LINE: { got: '气和液同时出现', t: run.J.line?.t } }, cost = e.red.filter((k) => !S.floor.includes(k)); run.view = e; last = -1;
    $('#g-scrub').max = run.T; for (const [q, v] of [['#g-fault', sel.f], ['#g-f2', f2], ['#g-col', sel.c], ['#g-way', way], ['#g-t2', temp], ['#g-at', at]]) $(q).value = v; $('#g-atv').textContent = `进这一步 ${at} 秒后坏`; $('#g-t2v').textContent = `${temp} ℃`; for (const b of $('#g-chips').children) b.classList.toggle('on', b.dataset.id === hit?.id);
    const li = (k) => k.map((id) => `<a href="#${id === 'LINE' ? 'REQ-113' : id}">${REQ[id]}</a>（${J[id].got}，${jump(J[id].t)}）`).join('<br>');
    $('#g-see').innerHTML = `<b>${list.length ? `${list.map((f) => S.faults[f].n).join(' + ')}，坏在“${c.n}”` : '什么都没坏'}</b>${way === 'std' ? '' : `<br>程序写成：${S.ways[way].n}`}<p>${badge(e.end)} <b>${list.length || e.end !== 'ok' ? S.ends[e.end].n : '照常做完'}</b>，一共 ${run.T.toFixed(0)} 秒</p><p${hit ? '' : ' class="note"'}>${hit ? F(hit.see) : list.length ? list.map((f) => F(S.faults[f].say)).join('。') : '照规划走一遍，控制程序自己看信号。'}</p>`;
    $('#g-sum').innerHTML = `<p>${e.floor.length ? `<span class="no">✕ 底线破了</span><br>${li(e.floor)}` : '<span class="ok">✓ 底线都守住了</span>'}<br>报警：${e.alm.length ? e.alm.map((k, i) => `${i ? '' : '<b>先响的 </b>'}${ALM[k].n}（${jump(run.alm[k])}）`).join('、') : '没有响'}${cost.length ? `<br>片子的代价：<br>${li(cost)}` : ''}</p>`;
    $('#g-log').innerHTML = run.log.map((l) => `<li data-t="${l.t}" class="${l.row ? '' : 'bad'}">${jump(l.t)}<span>${l.row ? act(ROW[l.row].do) + `<small>${l.row}　${R.steps.find((s) => s.key === l.k).name}</small>` : l.bad ? '这里坏了：' + list.map((f) => S.faults[f].n).join('、') : l.alm ? `${ALM[l.alm].n} → ${S.acts[l.act].n}<small>${l.alm}</small>` : `联锁挡住：${S.ilk.find((k) => k.id === l.ilk).n}<small>${l.ilk}　${PT[l.y].name}</small>`}</span></li>`).join('');
    t = Math.max(0, (run.hit ?? run.seg.down ?? 0) - 1); dirty = grid = true;
  }
  const open = (o) => { sel = { f: o.f ?? sel.f, c: o.c || sel.c }; f2 = o.f2 ?? ''; if (f2 === sel.f) f2 = ''; way = o.way || way; at = o.at ?? COL(sel.c).at; temp = o.temp || temp; build(); };
  const cur = () => ({ f2, at }), setPlay = (v) => { playing = v; $('#g-play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; dirty = true; }, seek = (v) => { setPlay(false); t = Math.max(0, Math.min(run.T, v)); dirty = true; };
  const load = (id) => { const q = S.tests.find((k) => k.id === id); if (q) open({ f: q.f, c: q.c, way: q.way, temp: q.set?.temp || set0.temp }); else { const [f, c] = id.split('-'); if (!FL.includes(f) || !COL(c)) return false; open({ f, c, way: 'std', temp: set0.temp }); } setPlay(false); return true; };
  function draw() {
    if (grid) { matrix($('#g-matrix'), S, MX.cells, way === 'std' && temp === set0.temp && !f2 ? sel : null); grid = false; } if (!run) return;
    chamber($('#g-cham'), run, t, a); runMap($('#g-map'), run, t); live($('#g-lanes'), run, t, zoom); const after = run.hit != null && t >= run.hit - 1e-6, q = run.rec[Math.min(run.rec.length - 1, Math.round(t / run.dt))]; $('#g-bad').classList.toggle('no', after); $('#g-bad').textContent = after ? run.list.map((f) => S.faults[f].n).join('，') : run.hit == null ? '什么都没坏' : '到这一刻还没坏';
    $('#g-stat').innerHTML = `<b>${run.steps[q.si].name}${q.say ? `：${q.say}` : ''}</b><span>${q.ppm > .005 ? `外罩里二氧化碳 ${q.ppm.toFixed(2)}%` : `腔壁 ${q.Tw.toFixed(0)} ℃`}</span>`; $('#g-clock').textContent = `${sec(t)} 秒`; $('#g-scrub').value = t;
    const n = run.log.filter((l) => l.t <= t + 1e-6).length - 1; if (n !== last) { last = n;[...$('#g-log').children].forEach((x, i) => x.classList.toggle('on', i === n)); } dirty = false;
  }
  $('#g-chips').onclick = (e) => { const b = e.target.closest('button'); if (b) { load(b.dataset.id); if (!still) setPlay(true); } };
  $('#g-matrix').onclick = (e) => { const b = $('#g-matrix').getBoundingClientRect(), h = matrixHit(S, (e.clientX - b.left) / b.width * 400, (e.clientY - b.top) / b.width * 400); if (h) { open({ ...h, way: 'std', temp: set0.temp }); setPlay(false); $('#g-see').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' }); } };
  $('#g-fault').onchange = (e) => open({ f: e.target.value, ...cur() }); $('#g-col').onchange = (e) => open({ c: e.target.value, f2 }); $('#g-f2').onchange = (e) => open({ ...cur(), f2: e.target.value }); $('#g-way').onchange = (e) => open({ ...cur(), way: e.target.value }); $('#g-at').onchange = (e) => open({ f2, at: +e.target.value }); $('#g-at').oninput = (e) => ($('#g-atv').textContent = `进这一步 ${e.target.value} 秒后坏`); $('#g-t2').onchange = (e) => open({ ...cur(), temp: +e.target.value }); $('#g-t2').oninput = (e) => ($('#g-t2v').textContent = `${e.target.value} ℃`);
  $('#g-play').onclick = () => { if (!playing && t >= run.T - .1) t = 0; setPlay(!playing); }; $('#g-scrub').oninput = (e) => seek(+e.target.value); $('#g-hit').onclick = () => seek(Math.max(0, (run.hit ?? run.seg.down ?? 0) - .5)); const ev = (d) => { const L = run.log.map((l) => l.t), n = d > 0 ? L.find((k) => k > t + .05) : L.filter((k) => k < t - .05).at(-1); seek(n ?? (d > 0 ? run.T : 0)); }; $('#g-prev').onclick = () => ev(-1); $('#g-next').onclick = () => ev(1);
  $('#g-zoom').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; zoom = +b.dataset.z; for (const x of $('#g-zoom').children) x.classList.toggle('on', x === b); dirty = true; };
  $('#c5').addEventListener('click', (e) => { const b = e.target.closest('.jump'); if (!b) return; if (b.dataset.pair) { const [x, y, c] = b.dataset.pair.split(','); open({ f: x, f2: y, c, way: 'std', temp: set0.temp }); } else seek(+b.dataset.t); if (!e.target.closest('#g-log')) $('#g-bad').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); });
  { const cv = $('#g-lanes'); let w = null; const go = (e) => { const b = cv.getBoundingClientRect(); seek(w[0] + ((e.clientX - b.left) / b.width * 400 - GX) / GW * (w[1] - w[0])); }; cv.addEventListener('pointerdown', (e) => { w = winOf(run, t, zoom); cv.setPointerCapture(e.pointerId); go(e); }); cv.addEventListener('pointermove', (e) => w && go(e)); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (w = null)); }
  return {
    load, setPlay, draw() { grid = true; if (!D) compare(); else downs($('#g-down'), P, D); if (!run) load('TST-103'); draw(); },
    frame(dt) { if (playing) { a += dt; t += dt * $('#g-speed').value; if (t >= run.T) { t = run.T; setPlay(false); } } if (playing || dirty) draw(); },
    snap(id, dt = 3, z = 0, anim = 3) { load(id); zoom = z; a = anim; t = Math.min(run.T, (run.hit ?? run.seg.down) + dt); draw(); }, get run() { return run; }, get t() { return t; }, get down() { return D; },
  };
}
