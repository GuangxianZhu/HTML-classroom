import * as L from './logic.js';
import {makeMachine} from './machine3d.js';
import {pressView} from './press.js';
import {still} from '../stage3.js';
import {$, $$, el, clamp, css, plot, font, loop, quiz, card, done, initBar, seen} from '../ui.js';
initBar();

// ---------- 三维：一个画面两个位置
const view = el('div', {class: 'view'}), hud = el('div', {class: 'hud'}), say = el('div', {class: 'say'}), H = {};
for (const [k, n] of [['c', '束流'], ['p', '转到束流下面的'], ['d', '水箱里的剂量']]) { H[k] = el('span', {}); hud.append(H[k].box = el('div', {}, el('small', {}, n), H[k])); }
view.append(hud, say); const slots = Object.fromEntries($$('.slot').map(s => [s.dataset.slot, s])); slots.hero.append(view);
const W = makeMachine(view); let cur = 'hero';
const M = {hero: {cur: 'high', pos: 'target', on: false, d: null}, lab: {cur: 'low', pos: 'scan', on: false, d: null}};
const nm = p => L.POS.find(x => x[0] === p)[1], cn = c => L.CUR.find(x => x[0] === c)[1];
const dtx = d => d ? d.x >= 100 ? '处方的约 100 倍' : d.x < .1 ? '几乎没有' : d.spot ? '挤在一点上' : '和处方一样' : '还没出束';
function apply(now) { const m = M[cur]; if (W) { W.cur = m.cur; W.turn(m.pos, now); W.on = m.on; } H.c.textContent = cn(m.cur); H.p.textContent = nm(m.pos); H.d.textContent = dtx(m.d); H.d.box.className = m.d ? m.d.ok ? 'good' : 'bad' : ''; }
function mount(k) { if (cur === k) return; cur = k; slots[k].append(view); say.textContent = ''; apply(true); }
for (const k in slots) new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) mount(k); }, {rootMargin: '-15% 0px -15% 0px'}).observe(slots[k]);
const hold = () => { slots.hero.style.minHeight = view.offsetHeight + 'px'; }; addEventListener('resize', hold); setTimeout(hold, 50); apply(true);

// ---------- 八秒赛跑
const R = {te: 5, t: -1, end: 0}, PRE = 2.2;
const crt = $('#crt'), cur1 = c => `<b>${c}</b>`;
function screen() {
  const t = R.t, r = L.race(R.te), run = t >= 0, te = R.te, ed = run && t >= te - 1.4 && t < te, E = run && t >= te - .7, ready = run && t >= Math.max(r.ready, te), go = run && t >= R.fire, mal = go && t >= R.fire + 1.1;
  const cmd = !run ? '_' : go ? 'B' : ed ? '' : '_';
  crt.innerHTML = `治疗方式  BEAM TYPE     ${!run || t < -PRE + .6 ? '_' : ed ? cur1(E ? 'E' : 'X') : E ? 'E' : 'X'}\n能量      ENERGY (MeV)  ${run ? E ? '22' : '25' : '_'}\n剂量      DOSE (rad)    180\n转盘      TURNTABLE     ${ready ? '已核对' : run ? '...' : '_'}\n\n状态      ${mal ? (r.seen ? 'TREATMENT OK' : '<i>MALFUNCTION 54</i>') : go ? 'BEAM ON' : ready ? 'BEAM READY' : run ? 'SETTING...' : ''}\nCOMMAND:  ${ed ? '' : cur1(cmd)}`;
}
const lane = plot($('#lane'), .3, (c, w, h) => {
  const N = 21, l = 12, r = w - 12, X = s => l + (r - l) * s / N, rw = 26, y1 = 24, y2 = y1 + rw + 26, ink = css('--ink'), o = L.race(R.te), t = R.t, bar = (a, b, y, col, txt, on = 1) => { c.globalAlpha = on; c.fillStyle = col; c.beginPath(); c.roundRect(X(a), y, X(b) - X(a), rw, 4); c.fill(); c.globalAlpha = 1; c.fillStyle = css('--panel'); c.save(); c.beginPath(); c.rect(X(a), y, X(b) - X(a), rw); c.clip(); c.fillText(txt, X(a) + 8, y + rw / 2 + 1); c.restore(); };
  c.textBaseline = 'middle'; c.font = font(13); c.fillStyle = ink; c.fillText('定束流、摆磁铁的程序', l, y1 - 13); c.fillText('管转盘的程序', l, y2 - 13); c.font = font(13, 700);
  if (o.seen) { bar(0, 8, y1, css('--stop'), '照 X 光摆 8 秒'); bar(R.te, R.te + 8, y1, css('--go'), '看见了，照电子重摆'); } else bar(0, 8, y1, css('--stop'), '照 X 光摆 8 秒');
  bar(0, Math.max(.6, R.te), y2, css('--stop'), '靶'); bar(R.te, N, y2, css('--go'), '看见改动，换成扫描磁铁');
  if (!o.seen) { c.font = font(13, 700); c.fillStyle = css('--stop'); c.fillText('没看见改动，束流还是“大”', X(8) + 8, y1 + rw / 2 + 1); }
  c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); c.moveTo(X(R.te), y1 - 4); c.lineTo(X(R.te), y2 + rw + 5); c.stroke(); c.fillStyle = ink; c.font = font(13, 700); c.textAlign = X(R.te) > w - 60 ? 'right' : 'left'; c.fillText('改完', X(R.te) + (c.textAlign === 'right' ? -5 : 5), y2 + rw + 13); c.textAlign = 'left';
  if (t >= 0) { c.strokeStyle = css('--blue'); c.lineWidth = 3; c.beginPath(); c.moveTo(X(Math.min(N, t)), y1 - 4); c.lineTo(X(Math.min(N, t)), y2 + rw + 5); c.stroke(); }
}, 138, 138);
function hero() {
  const r = L.race(R.te), t = R.t, m = M.hero; if (t < 0) { Object.assign(m, {cur: 'high', pos: 'target', on: false, d: null}); say.textContent = cur === 'hero' ? '机器停在 X 光的位置。' : ''; }
  else { m.pos = t < R.te ? 'target' : 'scan'; m.cur = r.seen && t >= R.te ? 'low' : 'high'; const f = t >= R.fire; m.on = f && t < R.fire + 1.5; m.d = f ? L.dose(r.cur, r.pos) : null; if (cur === 'hero') { say.textContent = t < R.te - 1.4 ? '打成了 X。机器开始照 X 光摆磁铁，要 8 秒。' : t < R.te ? '发现打错了，按上箭头，改成 E。' : t < R.fire ? r.seen ? '磁铁已经摆完一轮，程序回头看见改动，重新来过。' : '转盘换走了靶。束流那边没有动静。' : r.seen ? '小束流，扫开。正常。' : '大束流，没有靶。'; say.className = 'say ' + (t >= R.fire ? r.seen ? 'good' : 'bad' : ''); } }
  if (cur === 'hero') apply(false);
}
const lp = loop($('#lane'), dt => { R.t += dt * (R.t > R.te + .5 && R.t < R.fire - 1 ? 3 : 1.5); if (R.t > R.fire + 4) { lp.stop(); const r = L.race(R.te); $('#r-tell').className = 'tell ' + (r.seen ? 'good' : 'bad'); $('#r-tell').innerHTML = r.seen ? `<b>${R.te} 秒改完，没事。</b>8 秒已经过去，程序回头看了一眼，全部重摆。生手慢慢来，机器反而好好的。` : `<b>${R.te} 秒改完，出事。</b>屏幕只报了一个 MALFUNCTION 54，手册里没解释。操作员以为没打出去，按 P 继续，又打了一次。`; $('#r-go').textContent = '再来一遍'; done('s1'); } step(); });
const step = () => { hero(); screen(); lane(); };
const setTe = v => { R.te = v; R.t = -1; R.fire = Math.max(L.race(v).ready, v) + 2; $('#r-teo').textContent = v + ' 秒'; step(); };
$('#r-te').oninput = e => { lp.stop(); setTe(+e.target.value); $('#r-tell').className = 'tell'; $('#r-tell').textContent = `这次 ${R.te} 秒改完。猜猜会怎样，再按开始。`; };
$('#r-go').onclick = () => { mount('hero'); R.t = 0; $('#r-tell').className = 'tell'; $('#r-tell').textContent = '同时看屏幕、上面的机器和这两条线。'; lp.go(); }; setTe(5);

// ---------- 六种组合
const tried = {}; let off = 0;
const seg = (root, list, key) => { const bs = list.map(([k, n, s]) => el('button', {class: 'btn', type: 'button', onclick() { mount('lab'); M.lab[key] = k; M.lab.on = false; M.lab.d = null; say.textContent = ''; upd(); }}, `${key === 'cur' ? '束流' : ''}${n}`)); root.append(...bs); return () => bs.forEach((b, i) => b.setAttribute('aria-pressed', M.lab[key] === list[i][0])); };
const s1 = seg($('#c-cur'), L.CUR, 'cur'), s2 = seg($('#c-pos'), L.POS, 'pos');
function upd() { s1(); s2(); if (cur === 'lab') apply(false); $('#c-tab').replaceChildren(el('thead', {}, el('tr', {}, el('th', {}, '束流'), L.POS.map(p => el('th', {}, p[1])))), el('tbody', {}, L.CUR.map(([c, n]) => el('tr', {}, el('th', {}, n), L.POS.map(([p]) => { const d = tried[c + p]; return el('td', {}, el('button', {type: 'button', class: 'cell' + (d ? d.ok ? ' yes' : ' bad' : '') + (M.lab.cur === c && M.lab.pos === p ? ' sel' : ''), onclick() { mount('lab'); Object.assign(M.lab, {cur: c, pos: p, on: false, d: null}); say.textContent = ''; upd(); }}, d ? d.ok ? '能用' : '不许' : '没试')); }))))); }
$('#c-go').onclick = () => {
  mount('lab'); const m = M.lab, d = L.dose(m.cur, m.pos), fire = () => { m.on = true; m.d = d; tried[m.cur + m.pos] = d; upd(); say.textContent = d.t; say.className = 'say ' + (d.ok ? 'good' : 'bad'); const n = Object.keys(tried).length, t = $('#c-tell'); t.className = 'tell ' + (d.ok ? 'good' : 'bad'); t.innerHTML = `<b>${d.ok ? '能用。' : '不许。'}</b>${d.t}` + (n < 6 ? ` 还剩 ${6 - n} 种没试。` : ' 六种都试过了，能用的只有两种。'); if (n === 6) done('s2'); clearTimeout(off); off = setTimeout(() => { m.on = false; if (cur === 'lab') apply(false); }, 2600); };
  if (!W || W.settled !== false) fire(); else setTimeout(fire, 900);
}; upd();

// ---------- 一个字节
let cnt = 1, spin = 0; const cntShow = () => { $('#cnt b').textContent = cnt; $('#cnt').className = 'count' + (cnt ? '' : ' zero'); $('#cnt-t').textContent = cnt ? '要检查转盘' : '等于 0：这次不用检查'; if (!cnt) { $('#cnt-tell').className = 'tell bad'; $('#cnt-tell').innerHTML = '<b>255 再加 1，一个字节装不下，变回 0。</b>0 恰好被规定成“不用检查”。改法也简单：每次直接写成固定的 1，不再累加。'; } };
$('#cnt-1').onclick = () => { clearInterval(spin); cnt = L.next(cnt); cntShow(); if (cnt) { $('#cnt-tell').className = 'tell'; $('#cnt-tell').textContent = `第 ${cnt} 次，检查了。`; } };
$('#cnt-n').onclick = () => { clearInterval(spin); spin = setInterval(() => { cnt = L.next(cnt); cntShow(); if (!cnt) clearInterval(spin); }, 12); };

// ---------- 装锁
const lk = {s1: true}, ft = {};
const tog = (root, list, o, fn) => { const bs = list.map(([k, n]) => el('button', {class: 'btn', type: 'button', onclick() { o[k] = !o[k]; fn(); }}, n)); root.append(...bs); return () => bs.forEach((b, i) => b.setAttribute('aria-pressed', !!o[list[i][0]])); };
const t1 = tog($('#k-l'), L.LOCKS, lk, () => locks()), t2 = tog($('#k-f'), L.FAULTS, ft, () => locks());
const RES = {stop: ['good', '拦住了。', '束流出不来。'], pulse: ['warn', '漏出一个脉冲，马上切断。', '前面的锁没拦住，硬件剂量闸兜了底。要停机查原因，但病人没事。'], over: ['bad', '打出去了，过量约 100 倍。', '电路一路通到底，没有东西拦它。']};
function chainSvg(p) {
  // 横着画（宽屏）或竖着画（手机）：u 沿电路方向，side 是标注的方向
  const tall = innerWidth < 620, col = v => v ? 'var(--lamp-stop)' : 'var(--ink3)', items = [['s1', '软件检查'], ['s2', '第二道软件检查'], ['h1', '转盘开关'], ['h2', '硬件剂量闸']], g = tall ? 76 : 126, U = i => (tall ? 80 : 150) + i * g, h = tall ? 20 : 30, end = U(3) + (tall ? 62 : 96), P = (u, d = 0) => tall ? [64 + d, u] : [u, 74 + d], out = [];
  const line = (u1, d1, u2, d2, c, w = 5, x = '') => { const [a, b] = P(u1, d1), [e, f] = P(u2, d2); out.push(`<line x1="${a}" y1="${b}" x2="${e}" y2="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>`); }, dot = (u, r, c) => { const [a, b] = P(u); out.push(`<circle cx="${a}" cy="${b}" r="${r}" fill="${c}"/>`); };
  const label = (u, a, b, c, w) => { const [x, y] = P(u); out.push(tall ? `<text x="${x + 40}" y="${y - 2}" style="font-weight:${w}">${a}</text><text x="${x + 40}" y="${y + 17}" style="fill:${c}">${b}</text>` : `<text x="${x}" y="${y + 34}" text-anchor="middle" style="font-weight:${w}">${a}</text><text x="${x}" y="${y + 52}" text-anchor="middle" style="fill:${c}">${b}</text>`); };
  out.push(tall ? `<rect x="26" y="${U(0) - 38}" width="300" height="${g + 76}" rx="8" fill="var(--blue-soft)"/><text x="316" y="${U(0) - 18}" text-anchor="end">同一台电脑里</text>` : `<rect x="${U(0) - 52}" y="26" width="${g + 104}" height="110" rx="8" fill="var(--blue-soft)"/><text x="${U(0) - 50}" y="17">同一台电脑里</text>`);
  let live = true; dot(tall ? 18 : 24, 8, col(true)); line(tall ? 18 : 24, 0, U(0) - h, 0, col(true));
  items.forEach(([k, n], i) => {
    const has = !!lk[k], open = k === 'h2' ? has && live && p.r === 'pulse' : !!p.by[k], dead = has && k !== 'h2' && !p.by[k], on = live && !open, u = U(i);
    has ? line(u - h, 0, open ? u + h * .7 : u + h, open ? (tall ? -h * 1.2 : -h * .9) : 0, open ? 'var(--go)' : col(live)) : line(u - h, 0, u + h, 0, col(live), 3, 'stroke-dasharray="2 8"');
    dot(u - h, 5, col(live)); dot(u + h, 5, col(on)); line(u + h, 0, i < 3 ? U(i + 1) - h : end, 0, col(on)); label(u, n, has ? open ? '断开' : dead ? '失灵' : k === 'h2' ? '待命' : '接通' : '没装', open ? 'var(--go)' : dead ? 'var(--stop)' : 'var(--ink3)', has ? 700 : 400); live = on;
  });
  dot(end, 20, p.r === 'over' ? 'var(--lamp-stop)' : p.r === 'pulse' ? 'var(--lamp-warn)' : 'var(--lamp-off)'); label(end, '束流', {over: '打出去了', pulse: '漏了一下', stop: '出不来'}[p.r], 'var(--ink3)', 700);
  return `<svg viewBox="0 0 ${tall ? `340 ${end + 30}` : `${end + 50} 146`}" role="img" aria-label="出束电路">${out.join('')}</svg>`;
}
function locks() {
  t1(); t2(); const p = L.pass(lk, ft), r = RES[p.r]; $('#chain').innerHTML = chainSvg(p); $('#k-tell').className = 'tell ' + r[0]; $('#k-tell').innerHTML = `<b>${r[1]}</b>${r[2]}`;
  $('#k-all').replaceChildren(...L.ALLF.map(f => { const q = L.pass(lk, f), n = L.FAULTS.filter(x => f[x[0]]).map(x => ({f2: '标志溢出', f3: '电脑死机', f4: '开关粘住'})[x[0]]); return el('div', {class: q.r}, el('b', {}, {stop: '拦住', pulse: '一个脉冲', over: '过量'}[q.r]), n.length ? n.join(' + ') : '都没坏'); }));
  const c = L.tally(lk), on = L.LOCKS.filter(x => lk[x[0]]); $('#k-cap').textContent = `装了 ${on.length} 道锁：8 种坏法里，过量 ${c.over} 种，漏一个脉冲 ${c.pulse} 种，拦住 ${c.stop} 种。`;
  const g = $('#k-goal'); if (on.length !== 2) { g.className = 'tell'; g.textContent = on.length < 2 ? '现在不到两道，再装。' : '超过两道了，拆掉几道。'; } else if (c.over) { g.className = 'tell bad'; g.innerHTML = `<b>还漏 ${c.over} 种。</b>` + (lk.s1 && lk.s2 ? '和只装一道软件检查时一模一样，第二道白装了。' : '看看是哪种坏法同时放倒了它们。'); } else { g.className = 'tell good'; g.innerHTML = '<b>一次过量都没有。</b>关键是硬件剂量闸：它不关心前面为什么错，只管“太大就切断”。'; done('s4'); }
}
locks(); addEventListener('resize', locks);

// ---------- 冲床
let C = L.START_ONLY(), P = null; const pv = pressView($('#press'));
function ptab() {
  const bad = new Set((P || []).filter(x => !x.ok).map(x => x.cell)); $('#p-tab').replaceChildren(el('thead', {}, el('tr', {}, el('th', {}, '条件'), el('th', {}, '启动时查'), el('th', {}, '运行中一直查'))), el('tbody', {}, L.CONDS.map(([k, n]) => el('tr', {}, el('th', {scope: 'row'}, n), ['s', 'r'].map(w => { const i = el('input', {type: 'checkbox', 'aria-label': `${n}，${w === 's' ? '启动时' : '运行中'}`, onchange() { C[k][w] = i.checked; P = null; ptab(); pruns(); $('#p-tell').className = 'tell'; $('#p-tell').textContent = '改好了就再测一遍。'; }}); i.checked = C[k][w]; return el('td', {}, el('label', {class: bad.has(`${k}.${w}`) ? 'bad' : ''}, i)); })))));
  $('#p-auto').checked = C.auto;
}
function pruns() { $('#p-runs').replaceChildren(...(P || []).map((x, i) => el('li', {}, el('button', {class: 'btn', type: 'button', onclick() { pv.play({...x, n: L.TESTS[i].n}); }}, el('i', {class: 'lamp ' + (x.ok ? 'go' : 'stop')}), el('b', {}, L.TESTS[i].n), el('small', {}, x.t))))); }
$('#p-auto').onchange = e => { C.auto = e.target.checked; P = null; ptab(); pruns(); };
$('#p-old').onclick = () => { C = L.START_ONLY(); P = null; ptab(); pruns(); $('#p-tell').className = 'tell'; $('#p-tell').textContent = '条件全写在“启动时”。'; };
$('#p-all').onclick = () => { P = L.press(C); ptab(); pruns(); const b = P.filter(x => !x.ok), t = $('#p-tell'); if (b.length) { t.className = 'tell bad'; t.innerHTML = `<b>${P.length} 项里有 ${b.length} 项出事。</b>表里标红的就是要改的。点下面任何一项，看它怎么出的事。`; const i = P.findIndex(x => !x.ok); pv.play({...P[i], n: L.TESTS[i].n}); } else { t.className = 'tell good'; t.innerHTML = '<b>全过。</b>看一眼这张表：“滑块在最上面”只在启动时查，其他四条从头查到尾。两列不一样，所以得分成两张表写。'; pv.play({...P[0], n: L.TESTS[0].n}); done('s5'); } };
ptab();

seen($('#s3 .motto'), () => done('s3'));
quiz($('#quiz'), [
  {q: '安全门上装了一个开关，程序里读它两遍，两遍都说“关着”才启动。这算几道保险？', o: ['两道', '一道', '零道'], a: 1, w: ['两遍读的是同一个开关、同一根线、同一台电脑。开关一粘住，两遍一起错。', '共用一个开关，就只有一道。要两道，得换一个开关，最好连线路也分开。', '还是有用的，开关没坏的时候它能拦住。只是别数成两道。']},
  {q: '“滑块在最上面”为什么不能放进运行中联锁？', o: ['因为它不重要', '因为机器一动，这个条件就不成立了', '因为传感器太贵'], a: 1, w: ['它很重要，不在最上面就启动会压坏零件。只是只该在启动时问。', '运行起来一定会离开最上面。放进去，机器每次刚动就停。', '和价钱没关系。']},
  {q: '设备因为门开了停下来。门关上以后，它该怎么做？', o: ['自动接着跑，节省时间', '停着，等人确认后重新启动', '等 10 秒再自动接着跑'], a: 1, w: ['关门的人可能就站在里面。', '复位是“我看过了”，启动是“开始吧”。两个动作，两个按钮。', '10 秒对站在里面的人没有帮助。']},
]);
card($('#card'), '联锁：动手前过一遍', ['会动的东西能摆出几种组合？能用的是哪几种？', '写的是“只有这几种才许动”，还是“出了某种错才不许动”？', '几道锁之间，有没有共用的开关、线、电脑、标志？', '有没有一道锁不经过控制用的那台电脑？', '启动条件和运行中联锁，分成两张表了吗？', '停下来以后，谁确认，谁重新启动？']);
if (still) window.__ch = {M, W, L, R, mount, apply, step, setTe, locks, lk, ft, pv, set(k, o, z = 1) { mount(k); Object.assign(M[k], o); apply(true); W.zoom = z; W.beam = o.on ? 1 : 0; W.t = 1.3; W.S.draw(0); }, C: f => { C = f(); $('#p-all').click(); }};
