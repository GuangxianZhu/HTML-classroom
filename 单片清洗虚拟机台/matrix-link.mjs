// 交接矩阵：每种故障 × 片子在哪，各跑一遍，存进 src/link/矩阵.json。改了控制、设备、裁判、参数以后先跑它，再打包。
// 用法：node matrix-link.mjs [同时跑几份，默认 2]，约半分钟
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { A } from './link-spec.mjs';
import { runLink, cut, onTray, powerUp } from './src/link/run-link.js';
const J = A.J, me = fileURLToPath(import.meta.url), one = (o) => { const r = runLink(A, o, true); return { end: r.end, red: r.red, alm: Object.keys(r.alm), wetSec: r.wetSec, min: r.min, spill: r.spill, hit: r.hit, T: r.T }; };
export const cellJobs = () => Object.keys(J.faults).flatMap((f) => J.cols.map((c) => ({ f, c: c.k }))), testJobs = () => J.tests.map((q) => ({ f: q.f, c: q.c, way: q.way, prev: q.prev, rpm: q.rpm, v: q.v }));
export async function sweep(jobs, n = 2) { const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(me, { workerData: jobs.filter((_, i) => i % n === k) }); w.on('message', ok); w.on('error', no); }))); return jobs.map((_, i) => parts[i % n][Math.floor(i / n)]); }
export const pack = (cells) => Object.fromEntries(Object.keys(J.faults).map((f, i) => [f, J.cols.map((_, j) => { const c = cells[i * J.cols.length + j]; return [c.hit === null ? 'none' : c.end, c.alm, c.red]; })]));
export const facts = (ok, back) => ({ up: powerUp(A, ok.min, A.D.P['ipa.need'].v).map((x) => x && +x.toFixed(1)), normal: Math.round(ok.wetSec), min: +ok.min.toFixed(0), spill: +ok.spill.toFixed(1), back, tray10: Math.round(onTray(A, 20, A.D.P['ipa.need'].v)), hand10: Math.round(cut(A, 20, A.D.P['ipa.need'].v) / 60) });
export const backSec = () => { const r = runLink(A, { f: 'lockStick', c: 'tray' }), a = r.rec.findLast((q) => q.w.fi > 0).t, b = r.rec.find((q) => q.t > a && q.w.fw > 0).t; return Math.round(b - a); };
if (!isMainThread && workerData) parentPort.postMessage(workerData.map(one));
else if (process.argv[1] === me) { const cells = await sweep([...cellJobs(), {}], +process.argv[2] || 2), ok = cells.pop(), out = { _说明: '由 matrix-link.mjs 生成，不要手改。每格是 [结局, 报警, 标红的要求]', cells: pack(cells), facts: facts(ok, backSec()) }; fs.writeFileSync(new URL('./src/link/矩阵.json', import.meta.url), JSON.stringify(out).replace(/("\w+":\[\[)/g, '\n$1') + '\n'); for (const [f, r] of Object.entries(out.cells)) console.log(f.padEnd(10), r.map((c) => (c[0] + (c[0] === 'bad' ? '(' + c[2] + ')' : '')).padEnd(7)).join(' ')); console.log(out.facts); }
