// 第 7 章的界面：故障矩阵、点一格看经过、联锁表、状态事件表、写错程序看联锁拦不拦得住
import { STEP_NAME } from './control/controller.js';
import { condOk } from './control/guard.js';
import { runSafe, endOf, recAt, CFG } from './run.js';
import { waferChamber, waferLanes, winOf, W_LX } from './draw-wafer.js';
import { matrix, matrixHit, END } from './draw-safe.js';

export function mountSafe({ SPEC, F, still }) {
  const $ = (q) => document.querySelector(q), { P, R, Q, T: TT, IO, MX } = SPEC, S = { ...SPEC.S, old: SPEC.V.faults }, LONG = Object.fromEntries(Q.items.map((r) => [r.id, r.name])), PT = Object.fromEntries(IO.points.map((p) => [p.tag, p.name]));
  const FN = (f) => S.short[f] || S.faults[f]?.name || S.old[f].name, FS = (f) => F((S.faults[f] || S.old[f]).say), FL = Object.values(S.groups).flat(), COL = (k) => S.cols.find((c) => c.k === k), sec = (v) => v.toFixed(1), jump = (v) => `<button class="jump" data-t="${v}">${sec(v)} 秒</button>`;
  const WAY = S.ways, live = {}, cellsOf = (w) => (w === 'std' ? { ...MX.cells, ...live.std } : live[w] || {}), badge = (e) => `<i class="cell" style="background:${END[e][0]};color:${END[e][2]}">${END[e][1]}</i>`;
  let way = 'std', sel = { f: 'emo', c: 'dhf' }, f2 = '', at = 8, run = null, t = 0, a = 0, zoom = 0, playing = false, dirty = true, grid = true, lastEv = -1, lastKey = '', job = 0, hitTest = null;
  $('#s-legend').innerHTML = Object.entries(S.ends).map(([k, e]) => `<li>${badge(k)}<b>${e.n}</b><span>${e.say}</span></li>`).join('');
  const opts = (none) => (none ? '<option value="">没有第二种</option>' : '') + Object.entries(S.groups).map(([g, l]) => `<optgroup label="${g}">${l.map((f) => `<option value="${f}">${FN(f)}</option>`).join('')}</optgroup>`).join('');
  $('#s-fault').innerHTML = opts(); $('#s-f2').innerHTML = opts(1); $('#s-col').innerHTML = S.cols.map((c) => `<option value="${c.k}">${c.n}</option>`).join(''); $('#s-way').innerHTML = Object.entries(WAY).map(([k, w]) => `<option value="${k}">${w.name}</option>`).join('');
  $('#s-chips').innerHTML = S.tests.map((s) => `<button data-id="${s.id}">${s.name}</button>`).join('');
  $('#s-alarms').innerHTML = '<tr><th>编号</th><th>什么时候响</th><th>响了以后做什么</th></tr>' + Object.entries(TT.alarms).filter(([k]) => k > 'ALM-013').map(([k, v]) => `<tr><td>${k}<br>${v.name}</td><td>${F(v.when)}</td><td>${F(v.do)}</td></tr>`).join(''); $('#s-aln').textContent = Object.keys(TT.alarms).length;
  { const ph = Object.keys(S.phases), row = (n, act, why, hw) => `<tr><td><b>${n}</b>${hw ? '<br><small>硬件先动手</small>' : ''}</td>${ph.map((p) => `<td class="act a-${act[p]}">${S.acts[act[p]].n}</td>`).join('')}<td class="why">${why}</td></tr>`;
    $('#s-events').innerHTML = `<tr><th>出了什么事</th>${ph.map((p) => `<th>${S.phases[p]}</th>`).join('')}<th>为什么这样定</th></tr>` + S.events.map((e) => row(TT.alarms[e.alm].name, e.act, e.why, e.hw)).join('') + row(S.other.name, S.other.act, S.other.why); $('#s-acts').innerHTML = Object.values(S.acts).map((x) => `<li><b>${x.n}</b>：${x.say}</li>`).join(''); }
  const cond = (c) => c.split('|').map((k) => S.conds[k] || PT[k]).join(' 或 ');
  $('#s-ilk').innerHTML = '<tr><th>编号</th><th>联锁</th><th>这一刻的条件</th><th>这次</th></tr>' + S.ilk.map((k) => `<tr data-id="${k.id}"><td>${k.id}<br><small>${k.kind === 'hold' ? '一直查' : '动手前查'}</small></td><td>${k.name}${k.why ? `<br><small>${k.why}</small>` : ''}</td><td>${k.need.map((c) => `<span class="lamp" data-c="${c}">${cond(c)}</span>`).join('')}</td><td class="hit"></td></tr>`).join('');
  { const n = FL.length * S.cols.length, std = Object.values(MX.cells).flat(), bad = std.filter((c) => c[0] === 'bad').length, e = MX.pairs.ends; $('#s-n').textContent = n; $('#s-nf').textContent = FL.length; $('#s-nc').textContent = S.cols.length;
    $('#s-total').innerHTML = `${bad ? `<span class="no">✕ ${bad} 格破了底线</span>` : `<span class="ok">✓ ${n} 格，没有一格破底线</span>`}　${Object.keys(S.ends).filter((k) => k !== 'bad').map((k) => `${badge(k)}${std.filter((c) => c[0] === k).length}`).join('　')}`;
    $('#s-pairs').innerHTML = `任选两种故障，放在 SC1 主段和 DHF 主段同时坏，一共 <b>${MX.pairs.n}</b> 次。${MX.pairs.tank < .01 ? '<span class="ok">✓ 两只回收罐一次都没有进别的液体</span>。' : '<span class="no">✕ 有回收罐进了别的液体</span>。'}${e.bad ? `但是有 <span class="no">${e.bad} 次破了别的底线</span>。` : '也没有一次破了别的底线。'}其中 ${e.lost || 0} 次片子保不住，${e.wet || 0} 次停下来时片子还湿着。`;
    $('#s-pbad').innerHTML = MX.pairs.bad.length ? '<table><tr><th>一起坏的两样</th><th>哪一步</th><th>破了哪条</th></tr>' + MX.pairs.bad.map(([l, c, r]) => `<tr><td><button class="jump" data-pair="${l.join()},${c}">${l.map(FN).join(' + ')}</button></td><td>${COL(c).n}</td><td>${r.map((k) => `<a href="#${k}">${k}</a> ${LONG[k]}`).join('<br>')}</td></tr>`).join('') + '</table>' : ''; }

  const same = (s) => s.list[0] === sel.f && (s.list[1] || '') === f2 && s.c === sel.c && s.way === way && COL(sel.c).at === at;
  function build() {
    const c = COL(sel.c); run = runSafe(P, R, S, { list: [sel.f, f2].filter(Boolean), col: c, at }, WAY[way].cfg); const e = endOf(S, run), hit = S.tests.find(same), J = run.J.req, cost = e.red.filter((k) => S.lost.includes(k)); run.view = e; lastEv = -1; lastKey = '';
    $('#s-scrub').max = run.T; for (const [q, v] of [['#s-fault', sel.f], ['#s-f2', f2], ['#s-col', sel.c], ['#s-way', way]]) $(q).value = v; $('#s-at').value = at; $('#s-atv').textContent = `进这一步 ${at} 秒后`;
    for (const b of $('#s-chips').children) b.classList.toggle('on', b.dataset.id === hit?.id);
    const list = (k) => k.map((id) => `<a href="#${id}">${id}</a> ${LONG[id]}（${J[id].got}，${jump(J[id].t)}）`).join('<br>');
    $('#s-see').innerHTML = `<b>${[sel.f, f2].filter(Boolean).map(FN).join(' + ')}，坏在“${c.n}”</b><p>${badge(e.end)} <b>${S.ends[e.end].n}</b>${e.end === 'ok' && !e.alm.length ? '。这片用不到它，所以也没有报警，要到下次用到才发现' : ''}</p>${hit ? `<p>${F(hit.see)}</p>` : `<p class="note">${FS(sel.f)}</p>`}`;
    $('#s-sum').innerHTML = `<p>${e.floor.length ? `<span class="no">✕ 底线破了</span><br>${list(e.floor)}` : '<span class="ok">✓ 底线都守住了</span>：人、排气、回收罐都没事'}<br>报警：${e.alm.length ? e.alm.map((k, i) => `${i ? '' : '<b>先响的 </b>'}${k} ${TT.alarms[k].name}（${jump(run.alm[k])}）`).join('、') : '没有响'}${cost.length ? `<br>片子的代价：<br>${list(cost)}` : ''}</p>`;
    $('#s-log').innerHTML = run.log.map((l) => `<li data-t="${l.t}" class="${l.alm || l.bad || l.ilk ? 'bad' : ''}">${jump(l.t)}<span>${l.alm ? `${l.alm} ${TT.alarms[l.alm].name}` : l.text}${l.from || l.to ? `<small>${[l.from, l.to].filter(Boolean).join(' → ')}</small>` : ''}</span></li>`).join('');
    const blk = {}; for (const l of run.log) if (l.ilk) (blk[l.ilk] ||= []).push(l.t); for (const tr of $('#s-ilk').querySelectorAll('tr[data-id]')) { const b = blk[tr.dataset.id]; tr.classList.toggle('bad', !!b); tr.lastChild.innerHTML = b ? `挡住了<br>${jump(b[0])}` : WAY[way].cfg.ilk === false ? '拆掉了' : '没挡过'; }
    t = Math.max(0, (run.hit ?? 0) - 1); dirty = grid = true;
  }
  const open = (f, c, o = {}) => { sel = { f, c }; f2 = o.f2 || ''; way = o.way || way; at = o.at ?? COL(c).at; build(); };
  function draw() {
    if (grid) { matrix($('#s-matrix'), S, cellsOf(way), FN, sel); const n = Object.values(cellsOf(way)).flat().filter(Boolean), b = n.filter((c) => c[0] === 'bad').length; $('#s-wayst').innerHTML = way === 'std' ? '' : `${WAY[way].name}：${n.length ? `跑了 ${n.length} 格，<span class="${b ? 'no' : 'ok'}">${b} 格破底线</span>` : '这种写法还没跑过，按“全部重跑”'}`; grid = false; }
    if (!run) return; const r = recAt(run, t), I = r.I, after = t >= (run.hit ?? 1e9) - 1e-6; waferChamber($('#s-chamber'), run, t, a); $('#s-bad').classList.toggle('on', after); $('#s-bad').textContent = after ? run.ids.map((f) => S.faults[f]?.on || FN(f)).join('，') : '到这一刻还没坏'; waferLanes($('#s-lanes'), run, t, zoom);
    $('#s-stat').innerHTML = `<b>${STEP_NAME[r.st.step]}</b><span>${r.x.rpm.toFixed(0)} 转/分　抽力 ${r.x.pa.toFixed(0)} Pa</span>`; $('#s-clock').textContent = `${sec(t)} 秒`; if (document.activeElement !== $('#s-scrub') || playing) $('#s-scrub').value = t;
    const n = run.log.filter((e) => e.t <= t + 1e-6).length - 1; if (n !== lastEv) { lastEv = n;[...$('#s-log').children].forEach((e, i) => e.classList.toggle('on', i === n)); $('#s-now').textContent = n >= 0 ? run.log[n].text || `${run.log[n].alm} ${TT.alarms[run.log[n].alm].name}` : ''; }
    const key = S.ilk.map((k) => k.need.map((c) => +condOk(P, c, I, r.O)).join('')).join(); if (key !== lastKey) { lastKey = key; for (const e of $('#s-ilk').querySelectorAll('.lamp')) e.classList.toggle('on', condOk(P, e.dataset.c, I, r.O)); }
    dirty = false;
  }
  const setPlay = (v) => { playing = v; $('#s-play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; dirty = true; }, seek = (v) => { setPlay(false); t = Math.max(0, Math.min(run.T, v)); dirty = true; };
  const load = (id, go) => { const s = S.tests.find((k) => k.id === id); if (s) open(s.list[0], s.c, { f2: s.list[1], way: s.way }); else { const [f, c] = id.split('-'); if (FL.includes(f) && COL(c)) open(f, c, { way: 'std' }); else return; } setPlay(!!go); };
  // 重跑：一格一格来，不卡页面
  const sweep = (rows) => { if (job) { job = 0; return; } const my = job = Date.now(), w = way, jobs = rows.flatMap((f) => S.cols.map((c, k) => [f, c, k])), res = live[w] ||= {}; let i = 0, diff = 0, bad = 0; $('#s-all').textContent = '■ 停'; for (const f of rows) res[f] = w === 'std' ? [...MX.cells[f]] : [];
    const one = () => {
      const [f, c, k] = jobs[i++], e = endOf(S, runSafe(P, R, S, { list: [f], col: c, at: c.at }, WAY[w].cfg, true)); res[f][k] = [e.end, e.alm, e.red]; if (e.end === 'bad') bad++; if (w === 'std' && JSON.stringify(res[f][k]) !== JSON.stringify(MX.cells[f][k])) diff++; grid = dirty = true;
      const end = i === jobs.length || job !== my; $('#s-run').innerHTML = `${end ? (i === jobs.length ? '跑完了' : '停下了') : '正在跑'}：${i} / ${jobs.length} 格，${bad ? `<span class="no">✕ ${bad} 格破底线</span>` : '<span class="ok">✓ 没有破底线的</span>'}${w === 'std' && end ? (diff ? `，<span class="no">${diff} 格和自带的结果不一样</span>` : '，和自带的结果一样') : ''}`; if (end) { if (job === my) job = 0; $('#s-all').textContent = '▶ 全部重跑'; } else setTimeout(one, 0);
    }; setTimeout(one, 30); };
  $('#s-all').onclick = () => sweep(FL); $('#s-row').onclick = () => { if (!job) sweep([sel.f]); };
  { const cv = $('#s-matrix'); cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(), h = matrixHit(S, (e.clientX - r.left) / r.width * 400, (e.clientY - r.top) / r.width * 400); if (h) { open(h.f, h.c); setPlay(false); } }); }
  $('#s-chips').onclick = (e) => { const b = e.target.closest('button'); if (b) load(b.dataset.id, !still); };
  $('#s-fault').onchange = (e) => open(e.target.value, sel.c, { f2 }); $('#s-col').onchange = (e) => open(sel.f, e.target.value, { f2 }); $('#s-f2').onchange = (e) => open(sel.f, sel.c, { f2: e.target.value === sel.f ? '' : e.target.value, at }); $('#s-way').onchange = (e) => { job = 0; way = e.target.value; open(sel.f, sel.c, { f2, at, way }); }; $('#s-at').onchange = (e) => open(sel.f, sel.c, { f2, at: +e.target.value }); $('#s-at').oninput = (e) => ($('#s-atv').textContent = `进这一步 ${e.target.value} 秒后`);
  $('#s-zoom').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; zoom = +b.dataset.z; for (const x of $('#s-zoom').children) x.classList.toggle('on', x === b); dirty = true; };
  $('#s-play').onclick = () => { if (!playing && t >= run.T - .05) t = 0; setPlay(!playing); }; $('#s-scrub').oninput = (e) => seek(+e.target.value); $('#s-hit').onclick = () => seek(Math.max(0, (run.hit ?? 0) - .5));
  const ev = (d) => { const L = run.log.map((e) => e.t), n = d > 0 ? L.find((k) => k > t + .01) : L.filter((k) => k < t - .01).at(-1); seek(n ?? (d > 0 ? run.T : 0)); }; $('#s-prev').onclick = () => ev(-1); $('#s-next').onclick = () => ev(1);
  $('#c7').addEventListener('click', (e) => { const b = e.target.closest('.jump'); if (!b) return; if (b.dataset.pair) { const [x, y, c] = b.dataset.pair.split(','); open(x, c, { f2: y, way: 'std' }); } else seek(+b.dataset.t); if (!e.target.closest('#s-log')) $('#s-chamber').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); });
  { const cv = $('#s-lanes'); let win = null; const go = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 400; seek(win.t0 + (x - W_LX) / (400 - W_LX - 6) * (win.t1 - win.t0)); }; cv.addEventListener('pointerdown', (e) => { win = winOf(run, t, zoom); cv.setPointerCapture(e.pointerId); go(e); }); cv.addEventListener('pointermove', (e) => win && go(e)); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (win = null)); }
  return {
    draw, load, setPlay, redraw: () => (dirty = grid = true), show() { if (!run) { load('TST-031'); setPlay(false); } dirty = grid = true; }, stop: () => { job = 0; },
    frame(dt) { if (playing) { a += dt; t += dt * $('#s-speed').value; if (t >= run.T) { t = run.T; setPlay(false); } } if (playing || dirty) draw(); },
    snap(id, dt = 1, z = 1, anim = 3) { load(id); zoom = z; t = Math.min(run.T, (run.hit ?? 0) + dt); a = anim; grid = true; draw(); }, get run() { return run; }, get end() { return run?.view; },
  };
}
