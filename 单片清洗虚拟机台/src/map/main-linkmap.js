// 交接图纸：跑的是交接页那一份（两只腔的控制程序、机械手、交接程序），这里只换画法
import { table, defaults } from '../dry/model.js';
import { runLink } from '../link/run-link.js';
import { nowLink, wiringLink } from './hw-link.js';
import { wiring } from './hw.js';
import { pipesLink, pipeViewLink } from './pipes-link.js';
import { LINK3 } from './model3-link.js';
import { startMap } from './main-map.js';
const SPEC = /*SPEC*/null, { M, IO, FAR, J } = SPEC, A = { W: SPEC.W, D: { ...SPEC.D, set: defaults(SPEC.D.R) }, J, tb: table(SPEC.D.TB) };
// 从换水那一刻开始看，时间从 0 算；换手时柱子升降的那半米，补成慢慢走
function run(q) {
  const r = runLink(A, { f: q.f, c: q.c, prev: q.prev, short: true }), t0 = r.t0, n = r.rec.findIndex((z) => !z.d.prev); let b = null; for (const z of r.rec) { z.t -= t0; const k = z.h.use === 'D' ? 1 : 0; b = b === null ? k : b + Math.max(-.25, Math.min(.25, k - b)); z.h.base = b; }
  for (let i = Math.max(0, n - 40); i < n; i++) { const k = (i - n + 40) / 40; r.rec[i].d.pin = Math.max(0, 1 - k * 2.5); r.rec[i].d.door = Math.min(1, (1 - k) / .55); }   // 上一片的托盘退出来，也补成慢慢走 for (const e of r.log) e.t -= t0;
  r.T = r.rec.at(-1).t; if (r.hit !== null) r.hit -= t0; r.log = r.log.filter((e) => e.t >= 0); return r;
}
const pad = (n) => String(n + 1).padStart(2, '0'), who = (d) => ({ wet: '在湿洗腔里', hand: '在手上', dry: '在干燥腔', done: '干好了' }[d]);
startMap({
  run, recAt: (r, t) => r.rec[Math.max(0, Math.min(r.rec.length - 1, Math.round((t - r.rec[0].t) / .1)))], now: (r) => nowLink(r, M), pipes: pipesLink, pipeView: pipeViewLink, stage: LINK3(FAR), stops: [['pwr', '断电'], ['rob', '机械手停机']], wiring: (m, W, d, q) => wiringLink(m, W, d, q, FAR, wiring),
  stepOf: (r) => `湿片${who(r.where)}${r.ml > .3 ? `，盖着 ${r.ml.toFixed(0)} mL` : ''}${r.h.n ? ' · 机械手：' + r.h.n : ''}`, mechs: ['sig', 'axis', 'two', 'pick'], first: ['s_L_OFF', (r) => r.rec.find((z) => z.L.L_OFF).t + .2],
  tail: (d, W) => { const s = M.sigs.find((x) => x.tag === d.tags[0]); if (!s) return ''; const e = (c) => { const w = c === 'rob' ? W[s.tag] : FAR[s.tag][c]; return `${M.cabs[c]} ${w.term}`; }; return `${e(s.from)} → ${s.to.map(e).join('、')}`; },
}, M, IO);
document.querySelector('#sigs').innerHTML = '<tr><th>信号</th><th>从哪到哪</th><th>什么时候算“是”</th></tr>' + M.sigs.map((s, i) => { const e = (c) => { const w = c === 'rob' ? SPEC.ROB[s.tag] : FAR[s.tag][c]; return `<small>${M.cabs[c]}：${w.card}·${pad(w.ch)}，线 ${w.wire}，${w.term}</small>`; }; return `${i === 0 || M.sigs[i - 1].g !== s.g ? `<tr><th colspan="3">${M.groups['sig' + s.g]}</th></tr>` : ''}<tr><td><a href="#1-s_${s.tag}">${s.name}</a><small>${s.tag}${s.inv ? '，反着发' : ''}</small></td><td>${[s.from, ...s.to].map(e).join('')}</td><td>${s.on}</td></tr>`; }).join('');
