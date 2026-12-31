// 交接矩阵：每种故障 × 片子在哪、每根线断掉 × 片子在哪，再加“线先断、事后来”，各跑一遍，存进 src/link/矩阵.json。改了控制、设备、裁判、参数以后先跑它，再打包。
// 用法：node matrix-link.mjs [同时跑几份，默认 2]，约四分半
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { A } from './link-spec.mjs';
import { wiresOf } from './src/link/wires.js';
import { runLink, cut, onTray, powerUp } from './src/link/run-link.js';
const J = A.J, WIRES = wiresOf(J.sigs), me = fileURLToPath(import.meta.url), one = ({ at, ...o }) => { if (at !== undefined) { const r = runLink({ ...A, J: { ...J, cols: [{ k: 'any', at }] } }, o, true); return { end: r.end, red: r.red, alm: Object.keys(r.alm) }; } const r = runLink(A, o, true), k = r.end === 'mark' && runLink(A, { ...o, short: true }, true).end !== 'mark'; return { long: k, end: r.end, red: r.red, alm: Object.keys(r.alm), wetSec: r.wetSec, min: r.min, spill: r.spill, hit: r.hit, cutAt: r.cutAt, T: r.T }; };
export const cellJobs = () => Object.keys(J.faults).flatMap((f) => J.cols.map((c) => ({ f, c: c.k }))), lineJobs = () => WIRES.flatMap((w) => J.cols.map((c) => ({ cut: w.w, cc: c.k }))), twiceJobs = () => J.twice.flatMap((q) => [true, false].map((plain) => ({ cut: q.cut, cc: 'water', f: q.f, c: q.c, way: plain ? 'plain' : 'std' })));
export async function sweep(jobs, n = 2) { const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(me, { workerData: jobs.filter((_, i) => i % n === k) }); w.on('message', ok); w.on('error', no); }))); return jobs.map((_, i) => parts[i % n][Math.floor(i / n)]); }
// 一格是 [结局, 报警, 标红的要求]；第四个写 1 的，要跑完一整片才看得到报警
const rowOf = (cs) => cs.map((c) => [c.hit === null ? 'none' : c.end, c.alm, c.red, ...(c.long ? [1] : [])]), rows = (keys, cells) => Object.fromEntries(keys.map((f, i) => [f, rowOf(cells.slice(i * J.cols.length, (i + 1) * J.cols.length))]));
export const pack = (cells) => rows(Object.keys(J.faults), cells), packLines = (cells) => rows(WIRES.map((w) => w.w), cells), packTwice = (cells) => J.twice.map((_, i) => rowOf(cells.slice(i * 2, i * 2 + 2)));
export const facts = (ok, back) => ({ up: powerUp(A, ok.min, A.D.P['ipa.need'].v).map((x) => x && +x.toFixed(1)), normal: Math.round(ok.wetSec), min: +ok.min.toFixed(0), spill: +ok.spill.toFixed(1), back, ...paceOf(), tray10: Math.round(onTray(A, 20, A.D.P['ipa.need'].v)), hand10: Math.round(cut(A, 20, A.D.P['ipa.need'].v) / 60) });
// 放好到升压几秒；手进出一趟几秒，变慢时几秒
const paceOf = () => { const span = (r, on) => { let a = null, m = 0; for (const q of r.rec) { if (on(q)) { a ??= q.t; m = Math.max(m, q.t - a); } else a = null; } return Math.round(m); }, ok = runLink(A, { short: true }), hand = (q) => q.L.L_HND; return { tray: span(ok, (q) => q.L.L_PUT), trip: span(ok, hand), slow: span(runLink(A, { f: 'robSlow', c: 'reach' }), hand) }; };
export const backSec = () => { const r = runLink(A, { f: 'lockStick', c: 'tray' }), a = r.rec.findLast((q) => q.w.fi > 0).t, b = r.rec.find((q) => q.t > a && q.w.fw > 0).t; return Math.round(b - a); };
if (!isMainThread && workerData) parentPort.postMessage(workerData.map(one));
else if (process.argv[1] === me) {
  const F = cellJobs(), N = lineJobs(), all = await sweep([...F, ...N, ...twiceJobs(), {}], +process.argv[2] || 2), ok = all.pop(), a = F.length, b = a + N.length;
  const out = { _说明: '由 matrix-link.mjs 生成，不要手改。cells 是故障，lines 是断线（信号:收的柜子），twice 是先断线再出事（[不反着发, 反着发]）。每格是 [结局, 报警, 标红的要求]，第四个写 1 的要跑完一整片', cells: pack(all.slice(0, a)), lines: packLines(all.slice(a, b)), twice: packTwice(all.slice(b)), facts: facts(ok, backSec()) };
  fs.writeFileSync(new URL('./src/link/矩阵.json', import.meta.url), JSON.stringify(out).replace(/("[\w:]+":\[\[)/g, '\n$1') + '\n');
  for (const [f, r] of [...Object.entries(out.cells), ...Object.entries(out.lines), ...out.twice.map((r, i) => [J.twice[i].cut, r])]) console.log(f.padEnd(11), r.map((c) => (c[0] + (c[0] === 'bad' ? '(' + c[2] + ')' : '') + (c[1].length ? '' : ' 没报警')).padEnd(9)).join(' ')); console.log(out.facts);
}
