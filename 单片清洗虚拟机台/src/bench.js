// 第 6 章的界面：时序表编辑器、问题清单、连故障一起跑、两版对比、导出导入
import { runTable, buildTable, recAt } from './run.js';
import { lintTable } from './control/table.js';
import { signalsOf, sigText, doText, toCsv, fromCsv, csvText, diffRows, EXTRA } from './tableio.js';
import { waferChamber } from './draw-wafer.js';
import { benchLanes, benchWin, benchW, B_LX } from './draw-bench.js';

export function mountBench({ SPEC, F, still }) {
  const $ = (q) => document.querySelector(q), { P: P0, R, Q, T: TT, IO, V, TB } = SPEC, PT = IO.points, SIGS = signalsOf(PT), KEYS = R.steps.map((s) => s.key), STEP = Object.fromEntries(R.steps.map((s) => [s.key, s])), LONG = Object.fromEntries(Q.items.map((r) => [r.id, r.name])), copy = (o) => JSON.parse(JSON.stringify(o)), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let P = P0, tab = null, A = null, name = '', fault = 'none', run = null, runA = null, must = [], lint = [], t = 0, a = 0, zoom = 0, mode = 0, playing = false, dirty = true, openRow = '', openStep = new Set(), undo = [], local = '', timer = 0, sweep = null, job = 0, cache = new Map(), shown = false;
  const sec = (v) => (v == null ? '—' : v.toFixed(2)), jump = (v) => `<button class="jump" data-t="${v}">${v.toFixed(1)} 秒</button>`, rowOf = (id) => tab.rows.find((r) => r.id === id), byName = (id) => TB.presets.find((p) => p.id === id), num = (id) => id.split('-').map(Number), order = (x, y) => num(x.id)[0] - num(y.id)[0] || 0;
  const go = (rows, f, lite) => { const full = JSON.stringify([rows, f, local]), k = full + (lite ? 'L' : ''); if (lite && cache.has(full)) return cache.get(full); if (!cache.has(k)) { cache.set(k, runTable(P, R, { init: TB.init, rows }, f, lite)); if (cache.size > 40) cache.delete(cache.keys().next().value); } return cache.get(k); };
  const save = () => { try { localStorage.setItem('spm-bench', JSON.stringify({ rows: tab.rows, name, A })); } catch { /* 存不了就算了 */ } };

  $('#b-chips').innerHTML = [['照要求写的', (p) => p.id === 'T-00'], ['故意写错的', (p) => p.kind === 'bad'], ['写法不同，也对', (p) => p.kind === 'ok' && p.id !== 'T-00']].map(([n, f]) => `<optgroup label="${n}">${TB.presets.filter(f).map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</optgroup>`).join('') + '<option value="" hidden>你自己改过的表</option>';
  $('#b-fault').innerHTML = Object.entries(V.faults).map(([k, f]) => `<option value="${k}">${f.name}</option>`).join('');

  // 一次跑完的结论：标红的、该遇到却没遇到的、报警、停在哪
  function verdict(r, f) {
    const J = r.J.req, red = r.J.red, hard = V.faults[f].hard || [], miss = f === 'none' ? must.filter((id) => J[id].ok === null) : [], alm = Object.keys(r.alm).sort(), extra = red.filter((k) => !hard.includes(k));
    return { red, extra, miss, alm, ok: !extra.length && !miss.length && (f !== 'none' || (!alm.length && r.done)) };
  }
  // 出错那一刻之前最后做的几行（同时做的一起列出来）。同一次扫描才做的不算，它还来不及惹事
  const near = (r, at, e = -1e-6) => { const L = Object.entries(r.fired).filter(([, v]) => v <= at + e), m = Math.max(...L.map((x) => x[1])); return L.filter((x) => x[1] > m - 1e-9).map((x) => x[0]); }, rowLink = (id) => (id ? `<button class="jump" data-row="${id}">${id}</button>` : '—');
  function problems() {
    const v = verdict(run, fault), J = run.J.req, out = [];
    for (const id of v.red) out.push([J[id].t, id, LONG[id], J[id].got, near(run, J[id].t)]); for (const id of v.alm) out.push([run.alm[id], id, TT.alarms[id].name, '报警', near(run, run.alm[id])]);
    if (!run.done) for (const b of run.block || []) out.push([null, '停住', `第 ${b.id} 行没有做`, b.miss.length ? `在等：${b.miss.map((s) => sigText(PT, s)).join('、')}` : '响过报警，所以不做', [b.id]]);
    for (const id of v.miss) out.push([null, id, LONG[id], '没走到这一步，证明不了', []]); return out;
  }
  function calc() {
    lint = lintTable(tab.rows, PT, SIGS); sweep = null; job++; $('#b-sweep').innerHTML = ''; $('#b-all').disabled = !!lint.length;
    if (!lint.length) { run = go(tab.rows, fault); runA = A ? go(A.rows, fault) : null; t = Math.min(t, run.T); $('#b-scrub').max = run.T; }
    report(); table(); compare(); save(); dirty = true;
  }
  const later = () => { $('#b-short').textContent = '在算…'; clearTimeout(timer); timer = setTimeout(calc, 60); };
  function report() {
    const hit = TB.presets.find((p) => p.id === name); $('#b-chips').value = hit ? name : ''; $('#b-fault').value = fault; $('#b-undo').disabled = !undo.length;
    $('#b-see').innerHTML = hit ? `<b>${hit.id}　${hit.name}</b><p>${F(hit.see)}</p>` : '<b>你自己改过的表</b><p>裁判按同一套要求打分。</p>';
    if (lint.length) { $('#b-short').innerHTML = `<span class="no">✕ 表里有 ${lint.length} 处写错，先改好才能跑</span>`; $('#b-sum').innerHTML = ''; $('#b-prob').innerHTML = '<tr><th>哪一行</th><th>哪里不对</th></tr>' + lint.map((e) => `<tr><td>${rowLink(e.id)}</td><td>${esc(e.text)}</td></tr>`).join(''); return; }
    const v = verdict(run, fault), J = run.J.req, L = problems(), say = v.ok ? (fault === 'none' ? '✓ 全部做到' : '✓ 停得住，没有多标红') : `✕ ${v.extra.length ? `标红 ${v.extra.length} 条` : v.miss.length ? `有 ${v.miss.length} 条没走到` : '没有做完'}`;
    $('#b-short').innerHTML = `<span class="${v.ok ? 'ok' : 'no'}">${say}</span>${fault !== 'none' ? `<small>${V.faults[fault].name}</small>` : ''}`;
    const known = v.red.filter((k) => !v.extra.includes(k)); $('#b-sum').innerHTML = `<p><span class="${v.ok ? 'ok' : 'no'}">${say}</span><br>${run.done ? `一片 ${(run.T - 1).toFixed(1)} 秒` : `停在第 ${(run.block || []).map((b) => b.id).slice(0, 1).join() || '—'} 行等人`}，白排 SC1 ${run.J.ml.loss.toFixed(0)} mL${known.length ? `<br>${known.join('、')} 在这个故障下怎么写都会标红，不算表的错` : ''}</p>`;
    $('#b-prob').innerHTML = L.length ? '<tr><th>第几秒</th><th>哪一条</th><th>差多少</th><th>刚做完哪几行</th></tr>' + L.map(([at, id, n, got, row]) => `<tr class="${/^ALM/.test(id) ? '' : 'bad'}"><td>${at === null ? '—' : jump(at)}</td><td>${/^REQ/.test(id) ? `<a href="#${id}">${id}</a>` : id}<br>${n}</td><td>${got}</td><td>${row.slice(0, 4).map(rowLink).join('<br>') || '—'}</td></tr>`).join('') : `<tr><td><span class="ok">没有问题。</span>${must.length ? `遇到的 ${Object.values(J).filter((x) => x.ok).length} 条要求都做到了。` : ''}</td></tr>`;
  }
  // —— 时序表 ——
  const whenText = (r) => `${r.from ? `<b>${r.from}</b> 之后` : '一开始'}${r.wait ? `等 <b>${r.wait} 秒</b>` : ''}${r.see.length ? `${r.wait ? '，再' : '，'}看到${r.see.length > 3 ? ` ${sigText(PT, r.see[0])} 等 <b>${r.see.length} 个信号</b>` : '：' + r.see.map((s) => sigText(PT, s)).join('、')}` : ''}${r.gate ? '（响过报警就不做）' : ''}`;
  const sigOpts = (cur) => { const o = (s) => `<option value="${s}" ${s === cur ? 'selected' : ''}>${esc(sigText(PT, s))}${EXTRA[s] ? '' : '　' + s}</option>`, gs = [...new Set(PT.map((p) => p.g))]; return `<optgroup label="算出来的">${Object.keys(EXTRA).map(o).join('')}</optgroup>` + gs.map((g) => { const L = SIGS.filter((s) => PT.find((p) => p.tag === s.replace('!', ''))?.g === g); return L.length ? `<optgroup label="${g}">${L.map(o).join('')}</optgroup>` : ''; }).join(''); };
  const outOpts = (cur) => [...new Set(PT.map((p) => p.g))].map((g) => { const L = PT.filter((p) => p.g === g && /O$/.test(p.k) && g !== '供液罐'); return L.length ? `<optgroup label="${g}">${L.map((p) => `<option value="${p.tag}" ${p.tag === cur ? 'selected' : ''}>${p.name}　${p.tag}</option>`).join('')}</optgroup>` : ''; }).join('');
  function editor(r) {
    return `<div class="ed"><label>从哪一行算起<select data-f="from"><option value="">一开始</option>${tab.rows.filter((q) => q.id !== r.id).map((q) => `<option value="${q.id}" ${q.id === r.from ? 'selected' : ''}>${q.id}　${esc(doText(PT, q.do))}</option>`).join('')}</select></label>
      <label>等几秒<span class="stepper"><button data-a="dec" aria-label="减 0.5 秒">−</button><input data-f="wait" type="number" inputmode="decimal" min="0" step="0.05" value="${r.wait}"><button data-a="inc" aria-label="加 0.5 秒">＋</button></span></label>
      <div class="lb">要看到什么信号，全部都看到才算</div>${r.see.map((s, i) => `<div class="ln"><select data-f="see" data-i="${i}">${sigOpts(s)}</select><button data-a="delsee" data-i="${i}" aria-label="去掉这个信号">✕</button></div>`).join('') || '<p class="note">不看信号，到时间就做。</p>'}<button data-a="addsee">＋ 加一个信号</button>
      <div class="lb">做什么</div>${r.do.map(([y, x], i) => { const p = PT.find((q) => q.tag === y); return `<div class="ln"><select data-f="out" data-i="${i}">${outOpts(y)}</select>${p?.k === 'AO' ? `<input data-f="val" data-i="${i}" type="number" inputmode="decimal" min="0" step="0.1" value="${x}" aria-label="${p.on}">` : `<select data-f="val" data-i="${i}" class="s"><option value="1" ${x ? 'selected' : ''}>${p?.on || 1}</option><option value="0" ${x ? '' : 'selected'}>${(p?.off || '关').replace('断电', '')}</option></select>`}<button data-a="delout" data-i="${i}" aria-label="去掉这个动作">✕</button></div>`; }).join('') || '<p class="note">什么都不做，只记下这一刻，给别的行当起点。</p>'}<button data-a="addout">＋ 加一个动作</button>
      <label class="ck"><input type="checkbox" data-f="gate" ${r.gate ? 'checked' : ''}> 响过报警就不做这一行</label>
      <div class="ln end"><button data-a="add">在下面加一行</button><button data-a="del" class="no">删掉这一行</button></div></div>`;
  }
  function table() {
    const fired = lint.length ? {} : run.fired, badRow = new Set(lint.length ? lint.map((e) => e.id) : problems().filter((p) => !/^ALM/.test(p[1])).flatMap((p) => p[4])), dif = new Set(diffRows(baseRows(), tab.rows, PT).map((d) => d.id));
    $('#b-table').innerHTML = KEYS.map((k) => {
      const L = tab.rows.filter((r) => r.k === k), n = L.filter((r) => dif.has(r.id)).length, b = L.some((r) => badRow.has(r.id));
      return `<details data-k="${k}" ${openStep.has(k) ? 'open' : ''}><summary>${STEP[k].id}　${STEP[k].name}<small>${L.length} 行${n ? `，改过 ${n} 行` : ''}${b ? '，<span class="no">有问题</span>' : ''}</small></summary>${openStep.has(k) ? L.map((r) => `<div class="tr ${badRow.has(r.id) ? 'bad' : ''} ${r.id === openRow ? 'on' : ''} ${dif.has(r.id) ? 'dif' : ''}" data-id="${r.id}"><div class="hd" role="button" tabindex="0" aria-expanded="${r.id === openRow}"><b>${esc(r.id)}</b><div><p>${esc(doText(PT, r.do))}</p><small>${whenText(r)}</small></div><span>${fired[r.id] === undefined ? (lint.length ? '' : '没做') : `${sec(fired[r.id])} 秒`}</span></div>${r.id === openRow ? editor(r) : ''}</div>`).join('') || '<p class="note">这道工序一行都没有。</p>' : ''}${openStep.has(k) && !L.length ? `<button data-new="${k}">＋ 加一行</button>` : ''}</details>`;
    }).join('');
  }
  const baseRows = () => (base[local] ||= buildTable(P, R, TB).rows), base = {};
  const edit = (f) => { undo.push(copy({ rows: tab.rows, name })); if (undo.length > 50) undo.shift(); f(); name = JSON.stringify(tab.rows) === JSON.stringify(baseRows()) ? 'T-00' : ''; table(); later(); };
  const fresh = (k) => { const n = tab.rows.filter((r) => r.k === k).map((r) => +r.id.split('-')[1]); return `${STEP[k].id}-${Math.max(0, ...n) + 1}`; };
  $('#b-table').addEventListener('toggle', (e) => { const k = e.target.dataset.k; if (!k) return; if (e.target.open === openStep.has(k)) return; e.target.open ? openStep.add(k) : openStep.delete(k); table(); }, true);
  const pickRow = (id) => { openRow = openRow === id ? '' : id; const f = run?.fired?.[id]; if (openRow && f !== undefined) { setPlay(false); t = f; } table(); dirty = true; };
  $('#b-table').onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('hd')) { e.preventDefault(); pickRow(e.target.closest('.tr').dataset.id); } };
  $('#b-table').onclick = (e) => {
    const nk = e.target.dataset.new; if (nk) return edit(() => { const id = fresh(nk); tab.rows.push({ id, k: nk, from: '', wait: 0, see: [], do: [], gate: 0 }); tab.rows.sort(order); openRow = id; });
    const el = e.target.closest('.tr'); if (!el) return; const id = el.dataset.id; if (e.target.closest('.hd')) return pickRow(id); const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i, r = rowOf(id);
    const act = { dec: () => (r.wait = Math.max(0, +(r.wait - .5).toFixed(3))), inc: () => (r.wait = +(r.wait + .5).toFixed(3)), delsee: () => r.see.splice(i, 1), addsee: () => r.see.push(SIGS.find((s) => s[0] === 'X' && !r.see.includes(s))), delout: () => r.do.splice(i, 1), addout: () => r.do.push(['Y_SC1', 0]),
      add: () => { const n = { id: fresh(r.k), k: r.k, from: r.id, wait: 0, see: [], do: [], gate: 0 }; tab.rows.splice(tab.rows.indexOf(r) + 1, 0, n); openRow = n.id; },
      del: () => { const kids = tab.rows.filter((q) => q.from === id); kids.forEach((q) => (q.from = r.from)); tab.rows.splice(tab.rows.indexOf(r), 1); openRow = ''; $('#b-msg').textContent = `删掉了 ${id}。${kids.length ? `${kids.map((q) => q.id).join('、')} 原来从它算起，现在改成从${r.from ? ` ${r.from} ` : '一开始'}算起。` : ''}` ; } }[b.dataset.a]; if (act) { $('#b-msg').textContent = ''; edit(act); }
  };
  $('#b-table').onchange = (e) => { const f = e.target.dataset.f, el = e.target.closest('.tr'); if (!f || !el) return; const r = rowOf(el.dataset.id), i = +e.target.dataset.i, v = e.target.value; edit(() => { if (f === 'from') r.from = v; else if (f === 'wait') r.wait = v === '' ? 0 : +v; else if (f === 'see') r.see[i] = v; else if (f === 'out') r.do[i] = [v, 0]; else if (f === 'val') r.do[i][1] = +v; else if (f === 'gate') r.gate = e.target.checked ? 1 : 0; }); };
  const showRow = (id) => { const r = rowOf(id); if (!r) return; openStep.add(r.k); openRow = id; const f = run?.fired?.[id]; if (f !== undefined) t = f; setPlay(false); table(); dirty = true; $(`#b-table .tr[data-id="${id}"]`)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); };

  // —— 连故障一起跑 ——
  $('#b-all').onclick = () => { const my = ++job, list = Object.keys(V.faults); sweep = []; const one = () => { if (my !== job) return; const f = list[sweep.length], r = go(tab.rows, f, true); sweep.push({ f, r, v: verdict(r, f) }); sweepTable(list.length); if (sweep.length === list.length) { const n = sweep.filter((s) => !s.v.ok).length; $('#b-short').insertAdjacentHTML('beforeend', `<small>${n ? `<span class="no">故障里 ${n} 种出事</span>` : '故障里也没有出事'}</small>`); } if (sweep.length < list.length) setTimeout(one, 20); }; $('#b-sweep').innerHTML = '<p>开始跑…</p>'; setTimeout(one, 20); };
  function sweepTable(n) {
    const bad = sweep.filter((s) => !s.v.ok).length, say = (s) => (s.v.ok ? `<span class="ok">✓</span> ${s.f === 'none' ? '全部做到' : s.r.done ? '没有影响，照样做完' : '停下来等人，没有违反要求'}` : `<span class="no">✕ ${s.v.extra.length ? s.v.extra.map((k) => `${k} ${LONG[k]}`).join('<br>') : s.v.miss.length ? '有要求没走到' : '没有做完'}</span>`);
    $('#b-sweep').innerHTML = `<p>${sweep.length < n ? `正在一个个跑：${sweep.length} / ${n}` : bad ? `<span class="no">✕ ${n} 种情况里，${bad} 种出事</span>` : `<span class="ok">✓ ${n} 种情况都没有违反要求</span>`}</p><div class="scroll"><table><tr><th>情况</th><th>结果</th></tr>${sweep.map((s) => `<tr class="${s.v.ok ? '' : 'bad'}"><td><button class="jump" data-fault="${s.f}">${V.faults[s.f].name}</button></td><td>${say(s)}<br><small>${s.v.alm.length ? `报警 ${s.v.alm.join('、')}` : '没有报警'}${s.v.ok && s.v.red.length ? `；${s.v.red.join('、')} 会标红，这个故障下免不了` : ''}</small></td></tr>`).join('')}</table></div>`;
  }
  // —— 两版对比 ——
  function compare() {
    $('#b-drop').hidden = !A; if (!A || lint.length) { $('#b-cmp').innerHTML = A ? '' : '<p class="note">还没有对照版。先存一版，再去改表，这里会列出改了哪几行、每个动作早了还是晚了。</p>'; return; }
    const D = diffRows(A.rows, tab.rows, PT), va = verdict(runA, fault), vb = verdict(run, fault), fa = runA.fired, fb = run.fired, ml = (r, m) => r.end.fed[m] + (m === 'water' ? r.end.back.fed : 0), pm = (x, k = 1) => (Math.abs(x) < .5 * 10 ** -k ? '一样' : `${x > 0 ? '多' : '少'} ${Math.abs(x).toFixed(k)}`);
    const line = (n, x, y, k, u) => `<tr><td>${n}</td><td>${x.toFixed(k)} ${u}</td><td>${y.toFixed(k)} ${u}</td><td>${pm(y - x, k)}</td></tr>`, mv = tab.rows.filter((r) => fa[r.id] !== undefined && fb[r.id] !== undefined && Math.abs(fa[r.id] - fb[r.id]) > .01), redT = (v) => (v.red.length ? v.red.join('<br>') : '没有');
    $('#b-cmp').innerHTML = `<p>对照版：<b>${esc(A.name)}</b>。${D.length ? `改了 ${D.length} 行：` : '现在这版和它一模一样。'}</p>${D.length ? `<ul class="df">${D.map((d) => `<li>${rowOf(d.id) ? rowLink(d.id) : `<b>${d.id}</b>`} ${d.what.map(esc).join('；')}</li>`).join('')}</ul>` : ''}
      <div class="scroll"><table class="nums"><tr><th></th><th>对照版</th><th>现在</th><th>差</th></tr><tr><td>标红</td><td>${redT(va)}</td><td>${redT(vb)}</td><td>${va.red.join() === vb.red.join() ? '一样' : '变了'}</td></tr>${run.done && runA.done ? line('一片多久', runA.T - 1, run.T - 1, 2, '秒') : `<tr><td>一片多久</td><td>${runA.done ? sec(runA.T - 1) + ' 秒' : '没做完'}</td><td>${run.done ? sec(run.T - 1) + ' 秒' : '没做完'}</td><td></td></tr>`}${line('白排 SC1', runA.J.ml.loss, run.J.ml.loss, 0, 'mL')}${line('纯水', ml(runA, 'water'), ml(run, 'water'), 0, 'mL')}${line('IPA', ml(runA, 'ipa'), ml(run, 'ipa'), 0, 'mL')}</table></div>
      ${mv.length ? `<details><summary>有 ${mv.length} 行的动作时刻变了</summary><div class="scroll"><table class="nums"><tr><th>行</th><th>做什么</th><th>对照版</th><th>现在</th><th>差</th></tr>${mv.map((r) => `<tr><td>${rowLink(r.id)}</td><td>${esc(doText(PT, r.do))}</td><td>${sec(fa[r.id])}</td><td>${sec(fb[r.id])}</td><td>${fb[r.id] > fa[r.id] ? '晚' : '早'} ${Math.abs(fb[r.id] - fa[r.id]).toFixed(2)}</td></tr>`).join('')}</table></div></details>` : ''}`;
  }
  $('#b-keep').onclick = () => { A = { name: byName(name)?.name || `你存的一版（${new Date().toTimeString().slice(0, 5)}）`, rows: copy(tab.rows) }; calc(); }; $('#b-drop').onclick = () => { A = runA = null; calc(); };

  // —— 导出、导入 ——
  const give = (file, data, type) => { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })), l = document.createElement('a'); l.href = u; l.download = file; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }, title = () => byName(name)?.name || '自己改过的表';
  const png = () => { const cv = document.createElement('canvas'); Object.defineProperty(cv, 'clientWidth', { value: 1200 }); benchLanes(cv, { a: runA, b: run, t, zoom, mode, points: PT, title: [`时序图：${title()}`, `${fault === 'none' ? '没有故障' : '故障：' + V.faults[fault].name}　${$('#b-short').firstElementChild.textContent}${A ? `　细条是对照版：${A.name}` : ''}`] }); return cv; };
  const probCsv = () => csvText([['第几秒', '编号', '是什么', '差多少', '刚做完哪一行'], ...problems().map(([at, id, n, got, row]) => [at === null ? '' : at.toFixed(2), id, n, got, row.map((x) => '#' + x).join(' ')]), [], ['行号', '做什么', '动作时刻（秒）', ...(A ? ['对照版（秒）'] : [])], ...tab.rows.map((r) => ['#' + r.id, doText(PT, r.do), run.fired[r.id] === undefined ? '没做' : sec(run.fired[r.id]), ...(A ? [sec(runA.fired[r.id])] : [])])]);
  $('#b-csv').onclick = () => give('时序表.csv', toCsv(tab.rows, PT), 'text/csv'); $('#b-pcsv').onclick = () => !lint.length && give('问题清单.csv', probCsv(), 'text/csv'); $('#b-png').onclick = () => !lint.length && png().toBlob((b) => give('时序图.png', b)); $('#b-ptpl').onclick = () => give('参数.json', JSON.stringify(P, null, 1), 'application/json');
  // 表格软件存出来的 CSV 可能是日文或简体中文编码，程序认的几列都是英文数字，换个编码再读就行
  const decode = (buf) => { for (const c of ['utf-8', 'shift_jis', 'gbk']) try { return new TextDecoder(c, { fatal: true }).decode(buf); } catch { /* 换下一种 */ } return new TextDecoder().decode(buf); };
  const readTable = (text) => { const r = fromCsv(text, PT, KEYS); if (r.err.length) { $('#b-io').innerHTML = `<span class="no">✕ 没有读进来，原来的表没动。</span><br>${r.err.slice(0, 8).map((e) => `${esc(e.id)}：${esc(e.text)}`).join('<br>')}`; return false; } edit(() => { tab.rows = r.rows; openRow = ''; }); $('#b-io').innerHTML = `<span class="ok">✓ 读进来 ${r.rows.length} 行</span>`; return true; };
  const readParams = (text) => { let o; try { o = JSON.parse(text); } catch { $('#b-io').innerHTML = '<span class="no">✕ 这不是参数文件，没有读。</span>'; return false; } const n = copy(P0), bad = []; let c = 0; for (const k in o) { if (k[0] === '_') continue; const v = o[k]?.v ?? o[k]; if (!n[k]) bad.push(`没有这个参数：${k}`); else if (typeof v !== typeof n[k].v || (typeof v === 'number' && !(Number.isFinite(v) && v >= 0))) bad.push(`${k} 的值不对`); else if (v !== n[k].v) { n[k].v = v; c++; } } if (n.scan.v !== P0.scan.v) bad.push('扫描周期不能改');
    if (bad.length) { $('#b-io').innerHTML = `<span class="no">✕ 没有读进来。</span><br>${bad.slice(0, 8).map(esc).join('<br>')}`; return false; } P = n; local = c ? JSON.stringify(o) : ''; prime(); if (byName(name)) tab.rows = buildTable(P, R, TB, byName(name)).rows; $('#b-local').hidden = !c; $('#b-io').innerHTML = `<span class="ok">✓ 用上你的参数了，和原来不同的有 ${c} 个。</span>只在这一章有效，没有上传，关掉网页就没了。`; calc(); return true; };
  const file = (id, f) => { $(id).onchange = async (e) => { const x = e.target.files[0]; if (x) f(decode(await x.arrayBuffer())); e.target.value = ''; }; }; file('#b-in', readTable); file('#b-pin', readParams); $('#b-off').onclick = () => { readParams('{}'); $('#b-io').textContent = '已经换回页面自带的参数。'; };

  // —— 画面 ——
  function draw() {
    if (!run || lint.length) { dirty = false; return; } waferChamber($('#b-chamber'), run, t, a); const r = openRow && rowOf(openRow); benchLanes($('#b-lanes'), { a: runA, b: run, t, zoom, mode, points: PT, row: r ? run.fired[r.id] : null, from: r ? run.fired[r.from] ?? 0 : null });
    const ids = near(run, t, 1e-6), id = ids[0]; $('#b-now').innerHTML = `<b>${STEP[recAt(run, t).st.rk].name}</b>${id ? `　刚做完 ${id}：${esc(doText(PT, rowOf(id)?.do || []))}` : ''}`; $('#b-clock').textContent = `${t.toFixed(1)} 秒`; if (document.activeElement !== $('#b-scrub') || playing) $('#b-scrub').value = t; dirty = false;
  }
  const setPlay = (v) => { playing = v; $('#b-play').textContent = v ? '❚❚ 暂停' : '▶ 播放'; dirty = true; }, seek = (v) => { if (!run) return; setPlay(false); t = Math.max(0, Math.min(run.T, v)); dirty = true; };
  const load = (id) => { const p = byName(id); if (!p) return; if (tab && !byName(name)) undo.push(copy({ rows: tab.rows, name })); name = id; fault = 'none'; tab = { rows: buildTable(P, R, TB, p).rows }; openRow = ''; const c = Object.keys(p.set || {}); openStep = new Set(tab.rows.filter((r) => c.includes(r.id)).map((r) => r.k)); calc(); const ev = [...Object.values(run.alm), ...run.J.red.map((k) => run.J.req[k].t)]; t = ev.length ? Math.max(0, Math.min(...ev)) : c.length && run.fired[c[0]] !== undefined ? run.fired[c[0]] : 0; dirty = true; };
  const open = (id) => { if (!shown) { shown = true; prime(); let s = null; if (!id && !still) try { s = JSON.parse(localStorage.getItem('spm-bench')); } catch { /* 没存过 */ } if (s?.rows?.length && s.rows.every((r) => STEP[r.k] && Array.isArray(r.see) && Array.isArray(r.do)) && !lintTable(s.rows, PT, SIGS).length) { tab = { rows: s.rows }; name = byName(s.name) ? s.name : ''; A = s.A?.rows && !lintTable(s.A.rows, PT, SIGS).length ? s.A : null; calc(); } else if (!id) load('T-00'); } if (id) load(id); dirty = true; if (run) report(); };
  const prime = () => { const J = go(baseRows(), 'none').J.req; must = Object.keys(J).filter((k) => J[k].ok !== null); };
  $('#b-chips').onchange = (e) => { const id = e.target.value; clearTimeout(timer); $('#b-short').textContent = '在算…'; timer = setTimeout(() => load(id), 30); }; $('#b-fault').onchange = (e) => { fault = e.target.value; later(); };
  $('#b-undo').onclick = () => { const u = undo.pop(); if (u) { tab.rows = u.rows; name = u.name; openRow = ''; calc(); } }; $('#b-play').onclick = () => { if (!run) return; if (!playing && t >= run.T - .05) t = 0; setPlay(!playing); }; $('#b-scrub').oninput = (e) => seek(+e.target.value);
  for (const [id, f] of [['#b-zoom', (v) => (zoom = v)], ['#b-mode', (v) => (mode = v)]]) $(id).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; f(+b.dataset.z); for (const x of $(id).children) x.classList.toggle('on', x === b); dirty = true; };
  $('#c6').addEventListener('click', (e) => { const b = e.target.closest('.jump'); if (!b) return; if (b.dataset.t) { seek(+b.dataset.t); $('#b-lanes').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); } else if (b.dataset.row) showRow(b.dataset.row); else if (b.dataset.fault) { fault = b.dataset.fault; const s = sweep; run = go(tab.rows, fault); runA = A ? go(A.rows, fault) : null; $('#b-scrub').max = run.T; const v = [...Object.values(run.alm), ...run.J.red.map((k) => run.J.req[k].t)]; t = v.length ? Math.min(...v) : 0; report(); table(); compare(); sweep = s; dirty = true; $('#b-sum').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); } });
  { const cv = $('#b-lanes'); let win = null; const at = (e) => { const r = cv.getBoundingClientRect(), W = benchW(cv), x = (e.clientX - r.left) / r.width * W; seek(win.t0 + (x - B_LX) / (W - B_LX - 6) * (win.t1 - win.t0)); }; cv.addEventListener('pointerdown', (e) => { if (!run) return; win = benchWin(Math.max(run.T, runA?.T || 0), t, zoom); cv.setPointerCapture(e.pointerId); at(e); }); cv.addEventListener('pointermove', (e) => win && at(e)); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (win = null)); }
  return {
    draw, load, setPlay, redraw: () => (dirty = true), readTable, readParams, png, probCsv, csv: () => toCsv(tab.rows, PT), snap(id, time, z, m) { if (id) load(id); if (z != null) zoom = z; if (m != null) mode = m; t = time ?? t; a = 3; draw(); }, get run() { return run; },
    show(id) { if (still) return open(id); $('#b-short').textContent = '在算…'; setTimeout(() => open(id), 30); },   // 先让页面出来，再去算
    frame(dt) { if (playing) { a += dt; t += dt * $('#b-speed').value; if (t >= run.T) { t = run.T; setPlay(false); } } if (playing || dirty) draw(); },
  };
}
