// 第 4 章的界面：选场景、改时序、播放、裁判结果、九层对照
import { DEST_NAME, RING_NAME } from './core.js';
import { STEP_NAME } from './control/controller.js';
import { runAction, recAt, CFG } from './run.js';
import { actChamber, actLanes, ACT_LX } from './draw-act.js';

export function mountAct({ SPEC, F, still }) {
  const V = { faults: Object.fromEntries(Object.entries(SPEC.V.faults).filter(([, f]) => !f.whole)), tests: SPEC.V.tests.filter((s) => !s.whole) }, OPTS = SPEC.T.opts.filter((o) => o.ch.includes('4'));
  const $ = (q) => document.querySelector(q), { P, R, Q, T: TT, IO } = SPEC, HEAD = R.steps.find((s) => s.key === 'rinse1head').sec, LONG = Object.fromEntries(Q.items.map((r) => [r.id, r.name]));
  let cfg = { ...CFG, head: HEAD }, fault = 'none', run = null, t = 0, a = 0, playing = false, dirty = true, all = null, lastEv = -1;
  const same = (s) => s.fault === fault && ['order', 'off', 'ring', 'head'].every((k) => (s.cfg[k] ?? (k === 'head' ? HEAD : CFG[k])) === cfg[k]);
  const jump = (v) => `<button class="jump" data-t="${v}">${v.toFixed(2)} 秒</button>`, sec = (v) => v.toFixed(2);
  const results = () => (all ||= V.tests.map((s) => { const r = runAction(P, R, s.cfg, s.fault); return { s, r, alm: Object.keys(r.alm).sort() }; }));

  // 固定的表：故障名单、点表、报警表、全部场景
  $('#a-fault').innerHTML = Object.entries(V.faults).map(([k, f]) => `<option value="${k}">${f.name}${f.say ? '：' + F(f.say) : ''}</option>`).join('');
  $('#a-opts').innerHTML = OPTS.map((o) => `<label>${o.name}<select data-k="${o.key}">${o.pick.map(([v, n]) => `<option value="${v}">${F(n)}</option>`).join('')}</select></label>`).join('');
  $('#a-chips').innerHTML = V.tests.map((s) => `<button data-id="${s.id}">${s.name}</button>`).join('');
  $('#a-alarms').innerHTML = '<tr><th>编号</th><th>什么时候响</th><th>响了以后做什么</th></tr>' + Object.entries(TT.alarms).slice(0, 6).map(([k, v]) => `<tr><td>${k}<br>${v.name}</td><td>${F(v.when)}</td><td>${F(v.do)}</td></tr>`).join('');
  $('#a-io').innerHTML = '<tr><th>点名</th><th>类型</th><th>是什么</th><th>亮 / 单位</th><th>灭</th></tr>' + IO.points.filter((p) => p.act).map((p) => `<tr><td>${p.tag}</td><td>${p.k}</td><td>${p.name}</td><td>${p.on}</td><td>${p.off || ''}</td></tr>`).join('');
  $('#a-layers').innerHTML = TT.layers.map(([n, w]) => `<div><b>${n}</b><p>${F(w)}</p><p class="now"></p></div>`).join('');
  const live = [...document.querySelectorAll('#a-layers .now')];

  function rebuild() {
    run = runAction(P, R, cfg, fault); t = Math.min(t, run.T); $('#a-scrub').max = run.T; dirty = true; lastEv = -1;
    const hit = V.tests.find(same), J = run.J.req, red = run.J.red, ids = Object.keys(J), alm = Object.keys(run.alm).sort(), li = (id) => { const j = J[id]; return `<li class="${j.ok === false ? 'bad' : ''}"><span class="${j.ok ? 'ok' : 'no'}">${j.ok ? '✓' : '✕'}</span> <a href="#${id}">${id}</a> ${LONG[id]}<br><small>${j.got}${j.ok === false ? `，从 ${jump(j.t)} 开始` : ''}</small></li>`; };
    for (const e of document.querySelectorAll('#a-opts select')) e.value = cfg[e.dataset.k]; $('#a-fault').value = fault; $('#a-head').value = cfg.head; $('#a-headv').textContent = `${cfg.head} 秒`;
    const chips = $('#a-chips'); for (const b of chips.children) { const on = b.dataset.id === hit?.id; b.classList.toggle('on', on); if (on && chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: b.offsetLeft - chips.offsetLeft - 60, behavior: still ? 'auto' : 'smooth' }); }
    $('#a-see').innerHTML = hit ? `<b>${hit.id}　${hit.name}</b><p>${F(hit.see)}</p>` : '<b>你自己的组合</b><p>裁判照样按同一套要求打分。</p>';
    $('#a-sum').innerHTML = `<p>${red.length ? `<span class="no">✕ 裁判标红 ${red.length} 条</span>` : '<span class="ok">✓ 裁判没有标红</span>'}　报警：${alm.length ? alm.map((k) => `${k} ${TT.alarms[k].name}（${jump(run.alm[k])}）`).join('、') : '没有响'}</p>`;
    $('#a-judge').innerHTML = `<ul>${red.map(li).join('')}${ids.filter((k) => J[k].ok).map(li).join('')}</ul><p class="note">这次没遇到、没法打分的：${ids.filter((k) => J[k].ok === null).map((k) => `${k} ${LONG[k]}`).join('、') || '没有'}。</p>`;
    $('#a-log').innerHTML = run.log.map((e) => `<li data-t="${e.t}" class="${e.alm ? 'bad' : ''}">${jump(e.t)}<span>${e.alm ? `${e.alm} ${TT.alarms[e.alm].name}` : e.text}${e.from ? `<small>${e.from}${e.to ? ' → ' + e.to : ''}</small>` : e.to ? `<small>→ ${e.to}</small>` : ''}</span></li>`).join('');
  }
  // 九层对照：每一层现在是什么样
  const lamp = (n, v) => `<span class="lamp ${v ? 'on' : ''}">${n}</span>`, pos = (p) => (p > .999 ? '高位' : p < .001 ? '低位' : '半路');
  function layers(r) {
    const x = r.x, st = r.st, l = x.led, flow = x.flow.sc1 + x.flow.water, wait = { main: '主段计时', tail: cfg.order === 'gate' ? '等 X_DV_WST 亮、X_DV_REC 灭' : '等时间到，不看到位', hold: `已等 ${sec(st.ts)} / ${P['rescue.hold'].v} 秒，等阀到位`, reroute: '等 X_RB_DN 亮', water: '等 F_WTR 有读数', head: `已冲 ${sec(st.ts)} / ${cfg.head + (st.moved ? P['rescue.flush'].v : 0)} 秒，${st.ml.toFixed(0)} / ${st.needMl.toFixed(0)} mL`, ring1: `等 ${r.O.Y_RB ? 'X_RA_DN' : 'X_RB_DN'} 亮`, ring2: '等第二道环到低位', rinse: '往下走', wait: '不自动往下走' }[st.step], al = Object.keys(st.alm).sort();
    const tm = [['切换阀到位', st.tm.dv, 'lim.valve', !r.O.Y_DV], ['等水流', st.seen ? 0 : st.tm.water, 'lim.flowOn', r.O.Y_WTR], ['流量偏差', st.tm.flow, 'lim.flowTime', 1], ['转速偏差', st.tm.rpm, 'lim.rpmTime', 1], ['环到位', st.tm.ring, 'lim.ring', 1]].filter((k) => k[3] && k[1] > 0 && k[1] < P[k[2]].v).map((k) => `${k[0]} ${sec(k[1])} / ${P[k[2]].v} 秒`);
    const rec = l.sc1Rec?.water || 0, dr = l.waterDrain?.sc1 || 0, ml = (q) => (q < .001 ? '0' : q < .1 ? '不到 0.1' : q.toFixed(1)), stuck = fault === 'valveStuck' || fault === 'lsLie';
    return [`SC1 占 ${(x.frac.sc1 * 100).toFixed(x.frac.sc1 > .02 ? 0 : 1)}%，水占 ${(x.frac.water * 100).toFixed(0)}%${flow ? '' : '。<b class="no">没有液体在流，膜正在变薄</b>'}`,
      `回收罐进水 <b class="${rec > .001 ? 'no' : ''}">${ml(rec)} mL</b>，水排放进药液 <b class="${dr > .001 ? 'no' : ''}">${ml(dr)} mL</b>`,
      `${RING_NAME[x.gap]}在接液。碱环${pos(x.base)}，酸环${pos(x.acid)}`, x.last.dest ? `液体流向：${DEST_NAME[x.last.dest]}` : '没有液体甩出来',
      `切换阀其实在${x.dv > .999 ? '回收' : x.dv < .001 ? '排废' : '半路'}${stuck && !r.O.Y_DV ? '，<b class="no">卡住了</b>' : ''}`,
      lamp('Y_DV', r.O.Y_DV) + lamp('X_DV_REC', r.I.X_DV_REC) + lamp('X_DV_WST', r.I.X_DV_WST), `${STEP_NAME[st.step]}：${wait}`,
      al.length ? `<b class="no">${al.map((k) => `${k} ${TT.alarms[k].name}`).join('、')}</b>` : tm.length ? `正在计时：${tm.join('、')}` : '没有异常', r.red.length ? `<b class="no">✕ ${r.red.join('、')}</b>` : '<b class="ok">到现在没有标红</b>'];
  }
  function draw() {
    if (!run) rebuild(); const r = recAt(run, t); actChamber($('#a-chamber'), run, t, a); actLanes($('#a-lanes'), run, t); layers(r).forEach((h, i) => (live[i].innerHTML !== h ? (live[i].innerHTML = h) : 0));
    const al = Object.keys(r.st.alm); $('#a-stat').innerHTML = `<b>${STEP_NAME[r.st.step]}</b>${al.length ? `<span class="no">${al.sort().join('、')} 响着</span>` : ''}`; $('#a-clock').textContent = `${t.toFixed(2)} 秒`; if (document.activeElement !== $('#a-scrub') || playing) $('#a-scrub').value = t;
    const n = run.log.filter((e) => e.t <= t + 1e-6).length - 1; if (n !== lastEv) { lastEv = n;[...$('#a-log').children].forEach((e, i) => e.classList.toggle('on', i === n)); }
    dirty = false;
  }
  function table() {
    const eq = (p, q) => p.join() === q.join(), A = results(), good = A.filter(({ s, r, alm }) => eq(r.J.red, s.red) && eq(alm, s.alm)).length, k = A.find((q) => q.s.id === 'TST-002').r;
    $('#a-count').textContent = A.length; $('#a-match').innerHTML = good === A.length ? `<span class="ok">✓ ${good} 个都和预期一致</span>：该标红的标红，不该响的没响。` : `<span class="no">✕ 有 ${A.length - good} 个和预期不一样</span>`;
    $('#a-all').innerHTML = '<tr><th>场景</th><th>裁判标红</th><th>响的报警</th></tr>' + A.map(({ s, r, alm }) => `<tr><td><a href="#4-${s.id}">${s.name}</a></td><td>${r.J.red.length ? `<span class="no">${r.J.red.map((q) => `<a href="#${q}">${q}</a>`).join('<br>')}</span>` : '<span class="ok">没有</span>'}</td><td>${alm.join('<br>') || '没有'}</td></tr>`).join('');
    $('#a-acid').textContent = k.J.ml.acid.toFixed(0);
  }
  const setPlay = (v) => { playing = v; $('#a-play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; dirty = true; }, seek = (v) => { setPlay(false); t = Math.max(0, Math.min(run.T, v)); dirty = true; };
  const load = (id, go) => { const s = V.tests.find((k) => k.id === id); if (!s) return; cfg = { ...CFG, head: HEAD, ...s.cfg }; fault = s.fault; rebuild(); t = Math.max(0, P['act.main'].v - 1); setPlay(!!go); };
  $('#a-chips').onclick = (e) => { const b = e.target.closest('button'); if (b) load(b.dataset.id, !still); };
  const changed = () => { rebuild(); if (!playing) dirty = true; };
  $('#a-opts').onchange = (e) => { cfg[e.target.dataset.k] = e.target.value; changed(); }; $('#a-fault').onchange = (e) => { fault = e.target.value; changed(); }; $('#a-head').oninput = (e) => { cfg.head = +e.target.value; changed(); };
  $('#a-play').onclick = () => { if (!playing && t >= run.T - .05) t = 0; setPlay(!playing); }; $('#a-scrub').oninput = (e) => seek(+e.target.value);
  const ev = (d) => { const L = run.log.map((e) => e.t), n = d > 0 ? L.find((k) => k > t + .01) : L.filter((k) => k < t - .01).at(-1); seek(n ?? (d > 0 ? run.T : 0)); }; $('#a-prev').onclick = () => ev(-1); $('#a-next').onclick = () => ev(1);
  $('#c4').addEventListener('click', (e) => { const b = e.target.closest('.jump'); if (b) { seek(+b.dataset.t); if (!e.target.closest('#a-log')) $('#a-see').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); } });
  { const cv = $('#a-lanes'); let on = false; const at = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 400; seek((x - ACT_LX) / (400 - ACT_LX - 6) * run.T); }; cv.addEventListener('pointerdown', (e) => { on = true; cv.setPointerCapture(e.pointerId); at(e); }); cv.addEventListener('pointermove', (e) => on && at(e)); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (on = false)); }
  return {
    results, draw, load, setPlay, redraw: () => (dirty = true), show() { if (!run) load('TST-001'); table(); dirty = true; },
    frame(dt) { if (playing) { a += dt; t += dt * $('#a-speed').value; if (t >= run.T) { t = run.T; setPlay(false); } } if (playing || dirty) draw(); },
    snap(id, time, anim = 3) { if (id) load(id); t = time; a = anim; draw(); }, get run() { return run; }, get playing() { return playing; },
  };
}
