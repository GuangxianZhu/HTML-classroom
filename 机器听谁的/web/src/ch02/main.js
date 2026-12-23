import * as L from './logic.js';
import {makeValve} from './valve3d.js';
import {still} from '../stage3.js';
import {stageView, player, tell, seg, slide, runs, G2} from '../kit.js';
import {$, el, css, plot, quiz, card, done, initBar, seen, loop, clamp} from '../ui.js';
initBar();
const V = stageView(makeValve, [['t', '时间'], ['c', '命令'], ['l', '控制台上的灯'], ['v', '阀真的'], ['w', '漏掉的水']]), {W} = V;
// ---------- 那两个多小时
const TX = [[0, '泵停了，压力往上冲。'], [2, '压力太高，线圈通电，阀打开。灯亮。'], [5, '压力回来了，断电。<b>灯灭了。阀没回去。</b>'], [8, '操作员看着灯：阀关了。那水位怎么不对？'], [14, '水还在往外跑。大家在查别的地方。'], [23, '142 分钟，上游的截止阀关上了。']];
const P1 = player(V, 'hero', {dur: L.DUR, btn: '#h-play', slider: '#h-t', speed: t => t < 6 ? .8 : 1.5, end: () => done('s1'), draw(t) {
  const s = L.story(t); if (W) Object.assign(W, {cmd: s.cmd, lamp: s.lamp, disc: s.real, stem: s.real, flow: s.flow, block: s.block, leak: s.leak, press: s.press, wire: 'cmd'});
  V.h('t', t < 6 ? '第 1 分钟' : `${Math.round(s.m)} 分钟`); V.h('c', s.cmd ? '开' : '关'); V.h('l', s.lamp ? '亮：阀开' : '灭：阀关'); V.h('v', s.block ? '被上游截断' : s.real > .5 ? '开着' : '关着', !s.cmd && s.real > .5 && !s.block ? 'bad' : ''); V.h('w', s.m < 1 ? '还没有' : `约 ${Math.round(s.leak * 100)}%`, s.leak > .15 ? 'bad' : '');
  tell('#h-tell', t >= 5 && t < 23 ? 'bad' : '', TX.filter(x => t >= x[0]).pop()[1]);
}});
$('#h-stuck').onclick = () => { V.mount('hero'); P1.set(4.2); P1.play(); }; P1.set(0);
// ---------- 控制台
const I = [['灯：阀开', '灭', '意思是“没给它送电”。所有人都读成“阀关了”。', ''], ['排水管温度', '偏高', '这根管子平时就有点漏，一直偏高。大家以为是老毛病。', 'warn'], ['稳压器水位', '很高', '水位高，看上去水很多。其实是蒸汽把水顶上去的，堆里正在变空。', 'warn'], ['排水罐压力', '在背后那排柜子上', '这块表说了实话：罐子快撑破了。可它装在盘的背面，坐着看不见。', 'bad']], got = new Set();
$('#insts').append(...I.map(([n, v, w, c], i) => el('button', {class: 'inst', type: 'button', onclick(e) { got.add(i); e.currentTarget.classList.add('on'); tell('#i-tell', c, `<b>${n}：${v}。</b>${w}` + (got.size === 4 ? ' 四样里没有一样直接写着“阀还开着”。' : '')); }}, el('small', {}, n), el('b', {}, i === 3 ? '看不见' : v))));
// ---------- 灯的接法
const Z = {w: 'cmd', c: 'so'}, tried = {}; const cs = () => L.CASES.find(x => x.id === Z.c);
const u1 = seg('#w-w', L.WIRE.map(x => [x[0], x[1]]), () => Z.w, k => { Z.w = k; lab(1); }), u2 = seg('#w-c', L.CASES.map(x => [x.id, x.n]), () => Z.c, k => { Z.c = k; lab(1); });
function lab(go) {
  if (go) V.mount('lab'); u1(); u2(); const c = cs(), on = L.lamp(Z.w, c), ok = L.honest(Z.w, c); if (go) tried[Z.w + Z.c] = ok;
  if (V.cur === 'lab') { if (W) Object.assign(W, {cmd: c.cmd, lamp: on, disc: c.disc, stem: c.stem, flow: c.disc ? 1 : c.leak || 0, block: false, wire: Z.w}); V.h('c', c.cmd ? '开' : '关'); V.h('l', on ? '亮：开着' : '灭：关着', ok ? 'good' : 'bad'); V.h('v', c.disc ? '开着' : c.leak ? '关着，有点漏' : '关着'); }
  tell('#w-tell', ok ? 'good' : 'bad', `<b>${ok ? '灯说的是真的。' : '灯在骗你。'}</b>` + (Z.w === 'cmd' ? '它只知道线圈有没有电。' : Z.w === 'stem' ? '它知道阀杆在哪，不知道杆和阀芯还连不连着。' : '它看的是结果。阀怎么坏都瞒不住它，只是有点漏也会亮。'));
  $('#w-tab').replaceChildren(el('thead', {}, el('tr', {}, el('th', {}, '灯接在'), L.CASES.map((x, i) => el('th', {}, x.n)))), el('tbody', {}, L.WIRE.map(([k, n]) => el('tr', {}, el('th', {}, n.replace('接在', '')), L.CASES.map(x => { const t = tried[k + x.id]; return el('td', {}, el('button', {type: 'button', class: 'cell' + (t == null ? '' : t ? ' yes' : ' bad') + (Z.w === k && Z.c === x.id ? ' sel' : ''), 'aria-label': `${n}，${x.n}`, onclick() { Z.w = k; Z.c = x.id; lab(1); }}, t == null ? '试' : t ? '真' : '骗人')); })))));
  if (Object.keys(tried).length >= 6 && Object.values(tried).includes(true)) done('s2');
}
lab(); V.onmount = k => { for (const n of ['t', 'w']) V.show(n, k === 'hero'); if (k === 'lab') lab(); else P1.set(P1.t); };
// ---------- 监视条件
const R = {open: true}; let T = 1, res = null, sel = 0, mt = 0;
L.RULES.forEach(([k, n]) => { const i = el('input', {type: 'checkbox', onchange() { R[k] = i.checked; res = null; upd(); }}); i.checked = !!R[k]; $('#m-r').append(el('label', {}, i, n)); });
slide('#m-T', '时限', .5, 8, .5, T, v => v + ' 秒', v => { T = v; res = null; upd(); });
const paint = plot($('#m-cv'), .42, (c, w, h) => {
  const g = G2(c), id = L.TESTS[sel].id, r = L.monitor(R, T, id), l = 84, X = t => l + (w - l - 12) * t / L.END, rows = [['命令', s => s.cmd, '--blue'], ['真的位置', s => s.p, '--ink'], ['“全开”灯', s => s.o, '--go'], ['“全关”灯', s => s.c, '--go']], rh = (h - 58) / 4;
  g.text(L.TESTS[sel].n + '：' + L.TESTS[sel].t, 0, 16, css('--ink'), 14, 700);
  rows.forEach(([n, f, col], i) => { const y1 = 34 + i * rh, y2 = y1 + rh * .66; g.text(n, 0, y2 - 3, css('--ink2'), 13); g.line([[l, y2], [w - 12, y2]], css('--line'), 1); const p = []; for (let t = 0; t <= Math.min(L.END, mt); t += .05) p.push([X(t), y2 - (y2 - y1) * +f(L.sw(id, t))]); if (p.length) g.line(p, css(col), 2.6); });
  for (let t = 0; t <= L.END; t += 2) g.text(t + (t ? '' : ' 秒'), X(t), h - 4, css('--ink3'), 11.5, 400, 'center');
  if (r.al != null && mt >= r.al) { g.line([[X(r.al), 26], [X(r.al), h - 18]], css('--stop'), 2.5); const rt = X(r.al) > w - 80; g.text('报警', X(r.al) + (rt ? -6 : 6), 34, css('--stop'), 13, 700, rt ? 'right' : 'left'); }
}, 230, 330);
const lp = loop($('#m-cv'), dt => { mt += dt * 6; if (mt > L.END) { mt = L.END; lp.stop(); } paint(); });
const show = i => { sel = i; mt = still ? L.END : 0; upd(); if (!still) lp.go(); };
function upd() { runs('#m-runs', L.TESTS.map((x, i) => ({n: x.n, t: res ? res[i].say : x.t, ok: res ? res[i].ok : null})), show, sel); paint(); }
$('#m-go').onclick = () => { res = L.TESTS.map(x => L.monitor(R, T, x.id)); const b = res.filter(x => !x.ok), i = res.findIndex(x => !x.ok); show(i < 0 ? 4 : i); if (b.length) tell('#m-tell', 'bad', `<b>七种里有 ${b.length} 种没过。</b>红灯的那几条，点开看时间线。`); else { tell('#m-tell', 'good', '<b>七种全过。</b>四条规则少一条都不行，时限卡在 2.5 到 4 秒之间：比最慢的长，比出事的短。'); done('s4'); } }; mt = L.END; upd();
// ---------- 四台机器
const PIC = {
  fan: '<circle cx="86" cy="40" r="26"/><path d="M86 40c-4-14 6-22 12-20s2 14-12 20c14-4 22 6 20 12s-14 2-20-12c4 14-6 22-12 20s-2-14 12-20c-14 4-22-6-20-12s14-2 20 12" fill="currentColor" opacity=".25"/><circle cx="26" cy="52" r="10"/><path d="M27 42l22-9M30 61l22 1" stroke-dasharray="5 5"/><path d="M120 28h14M122 40h18M120 52h14"/>',
  grip: '<path d="M62 6h36v14H62zM70 20v12M90 20v12M58 32h16v30h-8V44h-8zM102 32H86v30h8V44h8z"/><rect x="70" y="62" width="20" height="12" rx="2" stroke-dasharray="4 4"/>',
  heat: '<rect x="34" y="10" width="92" height="58" rx="5"/><path d="M46 58h14l4-8 8 14 8-14 6 8" /><path d="M96 58h18"/><path d="M88 52l6 12M94 52l-6 12"/><path d="M60 38c-4-6 4-8 0-14M80 38c-4-6 4-8 0-14M100 38c-4-6 4-8 0-14" opacity=".5"/>',
  lock: '<rect x="28" y="10" width="44" height="60" rx="3"/><path d="M92 10v60M92 10h20v60H92"/><rect x="58" y="34" width="26" height="12" rx="2" fill="currentColor" opacity=".3"/><path d="M84 40h-6"/><path d="M76 20l12 0M84 16l4 4-4 4" opacity=".6"/>',
}, right = new Set();
$('#ev').append(...L.EVID.map(e => { const t = el('p', {class: 'tell', hidden: true}), bs = e.o.map((o, i) => el('button', {class: 'btn', type: 'button', onclick() { bs.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); t.hidden = false; tell(t, i === e.a ? 'good' : 'bad', `<b>${i === e.a ? '就是它。' : '会被骗。'}</b>${e.w[i]}`); if (i === e.a) { right.add(e.id); if (right.size === 4) done('s5'); } }}, o)); return el('div', {class: 'bench'}, el('div', {class: 'bd'}, el('div', {class: 'ico', html: `<svg viewBox="0 0 160 80" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[e.id]}</svg>`}), el('h3', {}, e.n), el('p', {class: 'cap'}, e.f), el('div', {class: 'col'}, bs), t)); }));
seen($('#s3 .motto'), () => done('s3'));
quiz($('#quiz'), [
  {q: '画面上写着“泵：运行中”。你去查程序，它显示的是“启动命令 = 开”。这行字该改成什么？', o: ['不用改，命令开了泵就会转', '“泵：已发启动命令”，另加一个转速或流量信号', '“泵：正常”'], a: 1, w: ['三里岛那盏灯就是这么想的。', '名字和它量的东西要对上。想说“运行中”，就去接能证明在转的信号。', '更糟，连命令都看不出来了。']},
  {q: '阀最慢要走 2 秒，时限定成 2 秒整，会怎样？', o: ['刚刚好', '偶尔误报，最后大家把报警关掉', '发现故障会太晚'], a: 1, w: ['一点余量都没有，哪天气压低一点就误报。', '误报多了，没人再信它。这比没有报警还糟。', '2 秒很快了，问题在太急。']},
  {q: '“全开”和“全关”两个到位灯同时亮，说明什么？', o: ['阀正好在中间', '阀没问题，灯多亮一个', '至少有一个开关或一根线坏了'], a: 2, w: ['在中间的时候，两个都不亮。', '一只阀不可能又开又关。', '阀做不到的事，信号说做到了，坏的就是信号。这种时候阀在哪都不能信。']},
]);
card($('#card'), '反馈：动手前过一遍', ['这个信号量的是命令、动作，还是结果？', '画面上的名字，和它量的东西对得上吗？', '正常要多久？最慢的那天要多久？', '到时间没到位，谁报警，机器做什么？', '没人叫它，它自己动了，会不会有人知道？', '两个信号互相矛盾时，按什么处理？']);
if (still) window.__ch = {V, W, L, P1, Z, lab, tried, R, setT: v => { T = v; }, show, set(k, t) { V.mount(k); if (k === 'hero') P1.set(t); W.rig.snap(); W.cur.d = W.disc; W.cur.s = W.stem; W.cur.c = W.cmd ? 1 : 0; for (let i = 0; i < 3; i++) W.S.draw(.3); }};
