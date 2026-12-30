// 第 5 章的界面：整片流程、供液罐、液体账本、场景
import { DEST_NAME, MEDS, MED_NAME } from './core.js';
import { STEP_NAME } from './control/controller.js';
import { runWafer, scoreWafer, recAt, CFG } from './run.js';
import { waferChamber, supply, waferLanes, ledgerBars, winOf, W_LX } from './draw-wafer.js';

export function mountWafer({ SPEC, F, still, onResults, ideal, busy }) {
  const $ = (q) => document.querySelector(q), { P, R, Q, T: TT, IO } = SPEC, V = { faults: SPEC.V.faults, tests: SPEC.V.tests.filter((s) => s.whole) }, OPTS = TT.opts.filter((o) => o.ch.includes('5')), HEAD = R.steps.find((s) => s.key === 'sc1head').sec, LONG = Object.fromEntries(Q.items.map((r) => [r.id, r.name]));
  const base = () => ({ ...CFG, chead: HEAD }), KEYS = [...OPTS.map((o) => o.key), 'chead'], res = [], sec = (v) => v.toFixed(1);
  let cfg = base(), fault = 'none', run = null, t = 0, a = 0, playing = false, dirty = true, zoom = 0, lastEv = -1, lastStep = -1, lastLed = '';
  const same = (s) => s.fault === fault && KEYS.every((k) => ({ ...base(), ...s.cfg })[k] === cfg[k]), jump = (v) => `<button class="jump" data-t="${v}">${sec(v)} 秒</button>`;
  $('#w-fault').innerHTML = Object.entries(V.faults).map(([k, f]) => `<option value="${k}">${f.name}${f.say ? '：' + F(f.say) : ''}</option>`).join('');
  $('#w-opts').innerHTML = OPTS.map((o) => `<label>${o.name}<select data-k="${o.key}">${o.pick.map(([v, n]) => `<option value="${v}">${F(n)}</option>`).join('')}</select></label>`).join('');
  $('#w-chips').innerHTML = V.tests.map((s) => `<button data-id="${s.id}">${s.name}</button>`).join('');
  $('#w-alarms').innerHTML = '<tr><th>编号</th><th>什么时候响</th><th>响了以后做什么</th></tr>' + Object.entries(TT.alarms).map(([k, v]) => `<tr><td>${k}<br>${v.name}</td><td>${F(v.when)}</td><td>${F(v.do)}</td></tr>`).join('');
  { let g = ''; $('#w-io').innerHTML = '<tr><th>点名</th><th>类型</th><th>是什么</th><th>亮 / 单位</th><th>灭</th></tr>' + IO.points.map((p) => `${p.g !== g ? `<tr><th colspan="5">${g = p.g}</th></tr>` : ''}<tr><td>${p.tag}</td><td>${p.k}</td><td>${p.name}</td><td>${p.on}</td><td>${p.off || ''}</td></tr>`).join(''); $('#w-ion').textContent = IO.points.length; }

  function rebuild() {
    run = runWafer(P, R, cfg, fault); t = Math.min(t, run.T); $('#w-scrub').max = run.T; dirty = true; lastEv = lastStep = -1; lastLed = '';
    const hit = V.tests.find(same), J = run.J.req, red = run.J.red, ids = Object.keys(J), alm = Object.keys(run.alm).sort(), li = (id) => { const j = J[id]; return `<li class="${j.ok === false ? 'bad' : ''}"><span class="${j.ok ? 'ok' : 'no'}">${j.ok ? '✓' : '✕'}</span> <a href="#${id}">${id}</a> ${LONG[id]}<br><small>${j.got}${j.ok === false ? `，从 ${jump(j.t)} 开始` : ''}</small></li>`; };
    for (const e of document.querySelectorAll('#w-opts select')) e.value = cfg[e.dataset.k]; $('#w-fault').value = fault; $('#w-chead').value = cfg.chead; $('#w-cheadv').textContent = `${cfg.chead} 秒`;
    const chips = $('#w-chips'); for (const b of chips.children) { const on = b.dataset.id === hit?.id; b.classList.toggle('on', on); if (on && chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: b.offsetLeft - chips.offsetLeft - 60, behavior: still ? 'auto' : 'smooth' }); }
    $('#w-see').innerHTML = hit ? `<b>${hit.id}　${hit.name}</b><p>${F(hit.see)}</p>` : '<b>你自己的组合</b><p>裁判照样按同一套要求打分。</p>';
    $('#w-sum').innerHTML = `<p>${red.length ? `<span class="no">✕ 裁判标红 ${red.length} 条</span>：${red.map((k) => `${LONG[k]}（${jump(J[k].t)}）`).join('、')}` : '<span class="ok">✓ 裁判没有标红</span>'}<br>报警：${alm.length ? alm.map((k) => `${k} ${TT.alarms[k].name}（${jump(run.alm[k])}）`).join('、') : '没有响'}<br>${run.done ? `片子做完，用了 ${sec(run.T - 1)} 秒` : '片子没有做完，停下来等人'}</p>`;
    $('#w-judge').innerHTML = `<ul>${red.map(li).join('')}${ids.filter((k) => J[k].ok).map(li).join('')}</ul><p class="note">这次没遇到、没法打分的：${ids.filter((k) => J[k].ok === null).map((k) => `${k} ${LONG[k]}`).join('、') || '没有'}。</p>`;
    $('#w-log').innerHTML = run.log.map((e) => `<li data-t="${e.t}" class="${e.alm ? 'bad' : ''}">${jump(e.t)}<span>${e.alm ? `${e.alm} ${TT.alarms[e.alm].name}` : e.text}${e.from ? `<small>${e.from}${e.to ? ' → ' + e.to : ''}</small>` : e.to ? `<small>→ ${e.to}</small>` : ''}</span></li>`).join('');
    $('#w-steps').innerHTML = run.sim.steps.map((s, i) => `<button data-i="${i}" ${s.t0 === null ? 'disabled' : ''}>${s.name}</button>`).join('');
  }
  function ledger(x) {
    const f = (v) => (v < .001 ? '' : v < .1 ? '<0.1' : v < 10 ? v.toFixed(1) : v.toFixed(0)), D = Object.keys(DEST_NAME), all = (o) => MEDS.reduce((s, m) => s + (o?.[m] || 0), 0), fed = all(x.fed) + x.back.fed, got = D.reduce((s, d) => s + all(x.led[d]), 0) + all(x.led.spill), film = x.vol + x.back.vol;
    const row = (n, tot, get, tail = '') => `<tr><td>${n}</td><td><b>${f(tot) || 0}</b></td>${D.map((d) => `<td class="${(d === 'sc1Rec' && n !== 'SC1' && n !== '合计' && get(d) > .001) || (d === 'dhfRec' && n !== 'DHF' && n !== '合计' && get(d) > .01) ? 'no' : ''}">${f(get(d))}</td>`).join('')}<td>${tail}</td></tr>`;
    $('#w-ledger').innerHTML = `<tr><th>mL</th><th>喷了</th>${D.map((d) => `<th>${DEST_NAME[d]}</th>`).join('')}<th style="white-space:nowrap">片上和挥发</th></tr>` + MEDS.map((m) => row(MED_NAME[m], x.fed[m] + (m === 'water' ? x.back.fed : 0), (d) => x.led[d]?.[m] || 0)).join('') + row('合计', fed, (d) => all(x.led[d]), f(film + x.evap));
    const diff = Math.abs(fed + x.start - got - film - x.evap), pct = fed > 1 ? diff / fed * 100 : 0; $('#w-diff').innerHTML = `${pct < .1 ? '<span class="ok">✓ 账是平的</span>' : '<span class="no">✕ 账不平</span>'}　喷出去 ${fed.toFixed(0)} mL，收到 ${got.toFixed(0)} mL，片上和挥发的 ${(film + x.evap).toFixed(1)} mL，差 ${pct < .001 ? '不到 0.001' : pct.toFixed(3)}%。`;
    const k = x.tk, tr = (n, q, own) => `<tr><td>${n}</td><td>${f(q.out) || 0}</td><td>${f(q.in) || 0}</td><td>${f(q.fill) || 0}</td><td class="${q.w > .01 ? 'no' : ''}">${f(q.w) || 0}</td><td>${q.V.toFixed(2)} L</td><td>${q.T.toFixed(1)} ℃</td></tr>`; $('#w-tanks').innerHTML = '<tr><th>罐</th><th>泵出去 mL</th><th>收回来 mL</th><th>补新液 mL</th><th>混进别的 mL</th><th>现在有</th><th>温度</th></tr>' + tr('SC1', k.sc1) + tr('DHF', k.dhf);
  }
  function draw() {
    if (!run) rebuild(); const r = recAt(run, t); waferChamber($('#w-chamber'), run, t, a); supply($('#w-supply'), run, t, a); waferLanes($('#w-lanes'), run, t, zoom); ledgerBars($('#w-bars'), run, t);
    const key = Math.round(playing ? t * 4 : t * 20) + fault; if (key !== lastLed) { lastLed = key; ledger(r.x); }
    const al = Object.keys(r.st.alm); $('#w-stat').innerHTML = `<b>${STEP_NAME[r.st.step]}</b>${al.length ? `<span class="no">${al.sort().join('、')} 响着</span>` : ''}`; $('#w-clock').textContent = `${sec(t)} 秒`; if (document.activeElement !== $('#w-scrub') || playing) $('#w-scrub').value = t;
    const n = run.log.filter((e) => e.t <= t + 1e-6).length - 1; if (n !== lastEv) { lastEv = n;[...$('#w-log').children].forEach((e, i) => e.classList.toggle('on', i === n)); $('#w-now').textContent = n >= 0 ? run.log[n].text || `${run.log[n].alm} ${TT.alarms[run.log[n].alm].name}` : ''; }
    const s = run.sim.S[Math.min(run.sim.S.length - 1, Math.round(t / P.scan.v))].step; if (s !== lastStep) { lastStep = s; const c = $('#w-steps');[...c.children].forEach((e, i) => e.classList.toggle('on', i === s)); if (c.scrollWidth > c.clientWidth) c.scrollTo({ left: c.children[s].offsetLeft - c.offsetLeft - 60, behavior: still ? 'auto' : 'smooth' }); }
    dirty = false;
  }
  // 全部场景要算好几秒，一个一个来，不卡页面
  const wetOf = (s) => s.find((k) => k.key === 'unload').t0 - s.find((k) => k.key === 'sc1head').t0; let going = false; const calc = () => { if (going || res.length === V.tests.length) return; going = true; const one = () => { const s = V.tests[res.length], r = scoreWafer(P, R, s.cfg, s.fault); res.push({ s, r, alm: Object.keys(r.alm).sort() }); table(); if (res.length < V.tests.length) setTimeout(one, busy() || playing ? 350 : 30); else { going = false; onResults(); } }; setTimeout(one, 60); };
  function table() {
    const eq = (p, q) => p.join() === q.join(), good = res.filter(({ s, r, alm }) => eq(r.J.red, s.red) && eq(alm, s.alm)).length; $('#w-count').textContent = V.tests.length;
    $('#w-match').innerHTML = res.length < V.tests.length ? `正在一个个跑：${res.length} / ${V.tests.length}` : good === res.length ? `<span class="ok">✓ ${good} 个都和预期一致</span>：该标红的标红，不该响的没响。` : `<span class="no">✕ 有 ${res.length - good} 个和预期不一样</span>`;
    $('#w-all').innerHTML = '<tr><th>场景</th><th>裁判标红</th><th>响的报警</th><th>片子</th></tr>' + res.map(({ s, r, alm }) => `<tr><td><a href="#5-${s.id}">${s.name}</a></td><td>${r.J.red.length ? `<span class="no">${r.J.red.map((q) => `<a href="#${q}">${q}</a>`).join('<br>')}</span>` : '<span class="ok">没有</span>'}</td><td>${alm.join('<br>') || '没有'}</td><td>${r.done ? '做完' : '停下等人'}</td></tr>`).join('');
    if (res[0]) { const T = res[0].r.wet; $('#w-total').textContent = sec(T); $('#w-more').textContent = sec(T - wetOf(ideal)); }
  }
  const setPlay = (v) => { playing = v; $('#w-play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; dirty = true; }, seek = (v) => { setPlay(false); t = Math.max(0, Math.min(run.T, v)); dirty = true; };
  // 打开场景：停在第一件出毛病的事之前 2 秒；没毛病就从头开始
  const load = (id, go) => { const s = V.tests.find((k) => k.id === id); if (!s) return; cfg = { ...base(), ...s.cfg }; fault = s.fault; rebuild(); const ev = [...Object.values(run.alm), ...run.J.red.map((k) => run.J.req[k].t)]; t = ev.length ? Math.max(0, Math.min(...ev) - 2) : 0; setPlay(!!go); };
  $('#w-chips').onclick = (e) => { const b = e.target.closest('button'); if (b) load(b.dataset.id, !still); }; $('#w-steps').onclick = (e) => { const b = e.target.closest('button'); if (b) { const s = run.sim.steps[b.dataset.i]; seek(s.t0 + Math.min(1, (s.t1 - s.t0) / 2)); } };
  $('#w-zoom').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; zoom = +b.dataset.z; for (const x of $('#w-zoom').children) x.classList.toggle('on', x === b); dirty = true; };
  const changed = () => { rebuild(); dirty = true; }; $('#w-opts').onchange = (e) => { cfg[e.target.dataset.k] = e.target.value; changed(); }; $('#w-fault').onchange = (e) => { fault = e.target.value; changed(); }; $('#w-chead').onchange = (e) => { cfg.chead = +e.target.value; changed(); }; $('#w-chead').oninput = (e) => ($('#w-cheadv').textContent = `${e.target.value} 秒`);
  $('#w-play').onclick = () => { if (!playing && t >= run.T - .05) t = 0; setPlay(!playing); }; $('#w-scrub').oninput = (e) => seek(+e.target.value);
  const ev = (d) => { const L = run.log.map((e) => e.t), n = d > 0 ? L.find((k) => k > t + .01) : L.filter((k) => k < t - .01).at(-1); seek(n ?? (d > 0 ? run.T : 0)); }; $('#w-prev').onclick = () => ev(-1); $('#w-next').onclick = () => ev(1);
  $('#c5').addEventListener('click', (e) => { const b = e.target.closest('.jump'); if (b) { seek(+b.dataset.t); if (!e.target.closest('#w-log')) $('#w-chamber').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); } });
  { const cv = $('#w-lanes'); let win = null; const at = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 400; seek(win.t0 + (x - W_LX) / (400 - W_LX - 6) * (win.t1 - win.t0)); }; cv.addEventListener('pointerdown', (e) => { win = winOf(run, t, zoom); cv.setPointerCapture(e.pointerId); at(e); }); cv.addEventListener('pointermove', (e) => win && at(e)); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (win = null)); }
  return {
    results: () => res, ready: () => res.length === V.tests.length, calc, draw, load, setPlay, redraw: () => (dirty = true), show() { if (!run) { load('TST-017'); t = run.sim.steps.find((s) => s.key === 'sc1').t0 + 8; } table(); calc(); dirty = true; },
    frame(dt) { if (playing) { a += dt; t += dt * $('#w-speed').value; if (t >= run.T) { t = run.T; setPlay(false); } } if (playing || dirty) draw(); },
    snap(id, time, anim = 3, z) { if (id) load(id); if (z != null) zoom = z; t = time; a = anim; draw(); }, get run() { return run; },
  };
}
