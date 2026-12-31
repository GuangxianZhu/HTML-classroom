// 第 5 章的画面：剖面图上的记号、供液罐、整片时序图、液体账本。只看传进来的 run 和 t，不存状态
import { DEST_NAME, MEDS, MED_NAME } from './core.js';
import { begin, chamber, text, rr, COL, INK, SUB } from './draw.js';
import { recAt } from './run.js';

const RED = '#b3261e', HOT = '#c2410c', GREY = '#d5dce3', cl = (x, a, b) => Math.max(a, Math.min(b, x));
export const DCOL = { sc1Rec: '#7a35ad', baseWaste: '#cbb8dc', dhfRec: '#c4491f', acidWaste: '#f0b8a2', waterDrain: '#2f7fc8', orgWaste: '#12805e' }, DINK = { baseWaste: INK, acidWaste: INK };
const SHORT = { place: '等片', clamp: '夹紧', ready: '准备', chem: '开药液', chead: '头段', main: '主段', tail: '收尾', hold: '保湿', reroute: '改道', water: '开水', head: '水头段', ring1: '降环', ring2: '降环', rinse: '水洗', prep: '换路', wait: '等人', ipaopen: '开 IPA', ipa: 'IPA', dry1: '低速甩', dry2: '高速甩', stop: '停', down: '降环', release: '松爪', done: '取片', safe: '全停', check: '确认', rewet: '冲水' };

export function waferChamber(cv, run, t, a) {
  chamber(cv, run.sim, t, a); const g = cv.getContext('2d'), r = recAt(run, t), x = r.x, f = run.hit != null && t < run.hit ? 'none' : run.ids?.length > 1 ? run.ids.find((k) => /Stuck|valve|lsLie/.test(k)) || run.fault : run.fault, lab = (s, X, Y, al = 'left') => text(g, s, X, Y, { a: al, b: 1, s: 13, c: RED, halo: '#fff' }), ring = (X, Y, q) => { g.strokeStyle = RED; g.lineWidth = 2.6; g.beginPath(); g.arc(X, Y, q, 0, 7); g.stroke(); };
  if ((/valveStuck|lsLie/.test(f) && !r.O.Y_DV && x.dv > .5) || (f === 'recStuck' && r.O.Y_DV)) { ring(332, 262, 14); lab('卡住', 350, 250); }
  if (f === 'valveSlow' && !r.O.Y_DV && x.dv > .001) { ring(332, 262, 14); lab('走得慢', 350, 250); }
  if (f === 'dhfStuck' && !r.O.Y_DA && x.da > .5) { ring(200, 262, 14); lab('卡住', 218, 250); }
  if (f === 'exhStuck' && r.O.Y_EA) { ring(352, 105, 12); lab('打不开', 334, 92, 'right'); }
  if (f === 'armStuck' && r.O.Y_A1 && x.a1 < .7) lab('手臂停在半路', 40, 88);
  if (f === 'ringStuck' && !r.O.Y_RA && x.acid > .5) { ring(267, 88, 13); lab('卡住', 283, 76); }
  if (r.O.Y_IPA && f === 'noIpa') lab('没有 IPA', 192, 92); if (r.O.Y_WTR && f === 'noWater') lab('没有水', 186, 92); if (r.O.Y_WTR && f === 'lowWater') lab('水太小', 186, 92); if (f === 'rpmLow' && r.O.A_RPM) lab('转速偏低', 200, 214);
  if (!r.I.X_WAF) text(g, '等机械手放片', 170, 98, { b: 1, s: 13, halo: '#eef2f5' }); else if (x.back.vol > .4) text(g, '背面水', 170, 143, { b: 1, c: '#1f5f99', halo: '#e3e9ee' }); else if (r.O.Y_BSN) text(g, '背面氮气', 170, 143, { c: SUB, halo: '#e3e9ee' });
  const old = recAt(run, t - 1.2).x; if (x.drips > old.drips) { const n = x.drip.m, X = /sc1|dhf/.test(n) ? 165 : 175; g.fillStyle = COL[n]; g.beginPath(); g.arc(X, 92, 4, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.stroke(); lab(`${MED_NAME[n]}滴下来了`, X + (X < 170 ? -10 : 10), 92, X < 170 ? 'right' : 'left'); }
}

// 两只供液罐：泵出去、收回来、补新液、加热
export function supply(cv, run, t, a) {
  const W = 400, H = 176, g = begin(cv, W, H), r = recAt(run, t), P = run.P, st = (x0, x1) => { const q = g.createLinearGradient(x0, 0, x1, 0); [[0, '#8f9aa5'], [.2, '#eef2f5'], [.55, '#b8c1ca'], [.8, '#e4e9ed'], [1, '#7d8893']].forEach(([k, c]) => q.addColorStop(k, c)); return q; };
  const pipe = (pts, on, c) => { g.beginPath(); pts.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y))); g.strokeStyle = '#7f8b96'; g.lineWidth = 7; g.stroke(); g.strokeStyle = on ? c : '#eef2f5'; g.lineWidth = 4.4; g.stroke(); if (on) { g.setLineDash([3, 9]); g.lineDashOffset = -a * 40; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]); } };
  [['sc1', 0, r.O.Y_F1], ['dhf', 200, r.O.Y_F2]].forEach(([m, X, fill]) => {
    const k = r.x.tk[m], c = COL[m], out = r.x.flow[m] > 0, back = r.x.last.dest === m + 'Rec', x0 = X + 62, w = 76, y0 = 44, h = 92, p = k.V / (P['tank.vol'].v * 1.12), ly = y0 + h * (1 - p);
    text(g, `${MED_NAME[m]} 罐`, x0 + w / 2, 11, { b: 1, s: 13 });
    pipe([[X + 100, 20], [X + 100, 40]], fill, c); text(g, '补新液', X + 107, 29, { a: 'left', c: fill ? INK : SUB, b: fill });
    pipe([[X + 8, 62], [x0, 62]], back, c); text(g, '收回来', X + 30, 48, { c: back ? INK : SUB, b: back }); pipe([[x0 + w, 124], [X + 192, 124]], out, c); text(g, '去喷嘴', X + 168, 140, { c: out ? INK : SUB, b: out });
    rr(g, x0 - 3, y0 - 5, w + 6, h + 10, 9); g.fillStyle = st(x0 - 3, x0 + w + 3); g.fill(); g.strokeStyle = '#66727e'; g.lineWidth = 1; g.stroke(); rr(g, x0 + 7, y0 + 3, w - 14, h - 6, 5); g.fillStyle = '#f4f7f9'; g.fill(); g.save(); g.clip(); g.fillStyle = c; g.globalAlpha = .3; g.fillRect(x0, ly, w, h); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i <= 20; i++) g.lineTo(x0 + i * 4, ly + Math.sin(i * .9 + a * 3) * (out || back ? 1.4 : .5)); g.stroke(); g.restore();
    if (m === 'sc1') { g.beginPath(); for (let i = 0; i < 6; i++) { g.lineTo(x0 + 14 + i * 9, i % 2 ? 126 : 118); } g.strokeStyle = r.x.tk.sc1.heat ? '#e2541b' : '#7d8893'; g.lineWidth = 3; g.stroke(); if (r.O.Y_H1 && run.fault !== 'tankCold') for (let i = 0; i < 5; i++) { const u = (a * .7 + i / 5) % 1; g.fillStyle = `rgba(226,84,27,${.6 * (1 - u)})`; g.beginPath(); g.arc(x0 + 18 + i * 10, 114 - u * 34, 1.8, 0, 7); g.fill(); } }
    const bad = m === 'sc1' && Math.abs(k.T - P['sc1.temp'].v) > P['sc1.tempTol'].v; text(g, `${k.V.toFixed(2)} L`, x0 + w / 2, 80, { b: 1, s: 13 }); text(g, `${k.T.toFixed(1)} ℃`, x0 + w / 2, 97, { b: 1, s: 13, c: bad ? RED : INK });
    text(g, m === 'sc1' ? (run.fault === 'tankCold' && r.O.Y_H1 ? '加热器坏了' : r.x.tk.sc1.heat ? '正在加热' : '温度够，不加热') : '常温，不用加热', x0 + w / 2, 152, { c: bad ? RED : SUB, b: bad });
    text(g, `混进别的液体 ${k.w < .001 ? '0' : k.w < .1 ? '不到 0.1' : k.w.toFixed(0)} mL`, x0 + w / 2, 167, { c: k.w > .01 ? RED : SUB, b: k.w > .01 });
  });
}

// 整片时序图。z 为真时只看当前时刻前后 6 秒
const ROWS = [['step', '程序在做'], ['sc1', 'SC1'], ['dhf', 'DHF'], ['water', '水'], ['ipa', 'IPA'], ['back', '背面'], ['sb', '回吸'], ['rpm', '转速'], ['gap', '接液环'], ['dv', 'SC1 阀'], ['da', 'DHF 阀'], ['ex', '排气'], ['a1', '药液臂'], ['a2', '水 / IPA 臂'], ['alm', '报警'], ['dest', '液体去向']];
const H1 = 19, TOP = 6;
export const W_LX = 68;
const W_H = TOP + ROWS.length * H1 + 18;
const pos = (p) => (p > .999 ? 1 : p < .001 ? 0 : .5);
export const GAP = { base: ['碱', '#7a35ad'], acid: ['酸', '#c4491f'], water: ['水', '#2f7fc8'], org: ['有机', '#12805e'], down: ['', GREY], mv: ['换', '#4a5561'] };
export const GET = {
  step: (r) => r.st.step, back: (r) => (r.O.Y_BSW ? 'w' : r.O.Y_BSN ? 'n' : ''), sb: (r) => (r.O.Y_SB_S ? 'sc1' : r.O.Y_SB_D ? 'dhf' : r.O.Y_SB_W ? 'water' : r.O.Y_SB_I ? 'ipa' : ''), gap: (r) => ([r.x.base, r.x.acid, r.x.water, r.x.org].some((p) => p > .001 && p < .999) ? 'mv' : r.x.gap), dv: (r) => pos(r.x.dv), da: (r) => pos(r.x.da), a1: (r) => pos(r.x.a1), a2: (r) => pos(r.x.a2), dest: (r) => r.x.last.dest || '',
  ex: (r) => (r.x.eb > .999 && r.x.ea < .001 && r.x.eo < .001 ? 'base' : r.x.ea > .999 && r.x.eb < .001 && r.x.eo < .001 ? 'acid' : r.x.eo > .999 && r.x.ea < .001 && r.x.eb < .001 ? 'org' : 'mv'), alm: (r) => Object.keys(r.st.alm).at(-1) || '',
}; for (const m of MEDS) GET[m] = (r) => (r.x.flow[m] > 0 ? 1 : 0);
export const winOf = (run, t, z) => { const t0 = z ? cl(t - 6, 0, Math.max(0, run.T - 12)) : 0; return { t0, t1: z ? Math.min(run.T, t0 + 12) : run.T }; };
export function waferLanes(cv, run, t, z) {
  const W = 400, g = begin(cv, W, W_H), { t0, t1 } = winOf(run, t, z), T = run.T, X = (k) => W_LX + (k - t0) / (t1 - t0) * (W - W_LX - 6), end = TOP + ROWS.length * H1 - 3;
  const runs = (k) => (run._r ||= {})[k] ||= (() => { const o = []; let p; for (const r of run.rec) { const v = GET[k](r); if (!p || p.v !== v) { if (p) p.b = r.t; o.push(p = { v, a: r.t, b: T }); } } return o; })();
  ROWS.forEach(([k, name], i) => {
    const y = TOP + i * H1, h = H1 - 3; g.fillStyle = '#f1f4f7'; g.fillRect(W_LX, y, W - W_LX - 6, h); text(g, name, W_LX - 5, y + h / 2 + .5, { a: 'right', c: k === 'step' || k === 'alm' ? INK : SUB, b: k === 'step' || k === 'alm' });
    const box = (r, c, label, ink = '#fff') => { const a = Math.max(W_LX, X(r.a)), b = Math.min(W - 6, X(r.b)), w = b - a; if (w <= 0) return; g.fillStyle = c; g.fillRect(a, y, Math.max(1, w - .8), h); g.font = '600 12px system-ui'; if (label && w > g.measureText(label).width + 5) text(g, label, a + w / 2, y + h / 2 + .5, { b: 1, c: ink }); };
    if (k === 'rpm') { const m = 2150; g.beginPath(); run.rec.forEach((r, j) => { if (r.t >= t0 && r.t <= t1 && (z || j % 4 === 0)) g.lineTo(X(r.t), y + h - 1.5 - r.x.rpm / m * (h - 3)); }); g.strokeStyle = '#33475b'; g.lineWidth = 1.8; g.stroke(); return; }
    runs(k).forEach((r, j) => {
      if (k === 'step') box(r, r.v === 'safe' ? RED : /hold|reroute|wait/.test(r.v) ? HOT : j % 2 ? '#7a8896' : '#5b6875', SHORT[r.v]); else if (MEDS.includes(k)) { if (r.v) box(r, COL[k], MED_NAME[k]); } else if (k === 'back') { if (r.v) box(r, r.v === 'w' ? COL.water : GREY, r.v === 'w' ? '水' : '氮气', r.v === 'w' ? '#fff' : INK); } else if (k === 'sb') { if (r.v) box(r, COL[r.v], z ? '吸' : ''); }
      else if (k === 'gap' || k === 'ex') box(r, GAP[r.v][1], z || r.v !== 'mv' ? GAP[r.v][0] : ''); else if (k === 'dv' || k === 'da') box(r, r.v === 1 ? '#1f2d3a' : r.v ? '#8793a0' : GREY, r.v === 1 ? '回收' : r.v ? (z ? '走' : '') : '排废', r.v ? '#fff' : INK);
      else if (k === 'a1' || k === 'a2') box(r, r.v === 1 ? '#33475b' : r.v ? '#8793a0' : GREY, r.v === 1 ? '在中心' : r.v ? '' : '在外面', r.v ? '#fff' : INK); else if (k === 'alm') { if (r.v) box(r, RED, r.v); } else if (k === 'dest' && r.v) box(r, r.v === 'spill' ? RED : DCOL[r.v], r.v === 'spill' ? '溅出' : DEST_NAME[r.v], DINK[r.v] || '#fff');
    });
  });
  const s = z ? 2 : 20; for (let k = Math.ceil(t0 / s) * s; k <= t1; k += s) if (X(k) < W - 10 && (X(k) > W_LX + 6 || !z)) text(g, `${k}`, X(k), end + 11, { c: SUB }); text(g, '秒', W_LX - 5, end + 11, { a: 'right', c: SUB });
  if (run.hit != null && run.ids.length && run.hit >= t0 && run.hit <= t1) { g.setLineDash([4, 3]); g.strokeStyle = RED; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(run.hit), 2); g.lineTo(X(run.hit), end + 4); g.stroke(); g.setLineDash([]); const q = Math.min(W - 36, X(run.hit)); g.fillStyle = '#fff'; g.fillRect(q - 26, end + 4, 52, 14); text(g, '这里坏了', q, end + 11, { b: 1, c: RED }); }
  g.strokeStyle = HOT; g.lineWidth = 2; g.beginPath(); g.moveTo(X(t), 2); g.lineTo(X(t), end); g.stroke();
}

// 液体账本：一行一种液体，喷出去的全部 = 一整条，按去向切开
export function ledgerBars(cv, run, t) {
  const W = 400, H = 188, g = begin(cv, W, H), x = recAt(run, t).x, L = 46, R = 336; const rows = [['sc1'], ['dhf'], ['water'], ['ipa']];
  text(g, '喷出去的，都去了哪里', L, 11, { a: 'left', b: 1, s: 13 }); text(g, '共喷', 398, 11, { a: 'right', c: SUB });
  rows.forEach(([m], i) => {
    const y = 24 + i * 33, tot = x.fed[m] + (m === 'water' ? x.back.fed : 0); text(g, MED_NAME[m], L - 6, y + 12, { a: 'right', b: 1 }); g.fillStyle = '#eef1f4'; g.fillRect(L, y, R - L, 24); text(g, `${tot.toFixed(0)} mL`, 398, y + 12, { a: 'right', b: 1 }); if (tot < 1) return;
    let b = L; for (const d of Object.keys(DEST_NAME)) { const v = x.led[d]?.[m] || 0, w = (R - L) * v / tot; if (w < .4) continue; g.fillStyle = DCOL[d]; g.fillRect(b, y, Math.max(1, w - .8), 24); g.font = '600 12px system-ui'; const s = `${v.toFixed(0)}`; if (w > g.measureText(s).width + 4) text(g, s, b + w / 2, y + 12.5, { b: 1, c: DINK[d] || '#fff' }); b += w; }
  });
  Object.keys(DEST_NAME).forEach((d, i) => { const X = L + (i % 3) * 112, y = 163 + Math.floor(i / 3) * 17; g.fillStyle = DCOL[d]; g.fillRect(X, y - 5, 11, 11); text(g, DEST_NAME[d], X + 16, y + 1, { a: 'left' }); });
}
