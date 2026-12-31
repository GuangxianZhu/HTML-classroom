// 干燥恢复矩阵：每种起因 × 停在哪一步 × 多久才处理好，各跑一遍；再把四样慢慢变坏的，从第 0 片算到第 80 片。存进 src/back/干燥矩阵.json。
// 改了干燥的控制、设备、裁判、参数，或者 干燥恢复.json 以后先跑它，再打包。用法：node matrix-backdry.mjs [同时跑几份，默认 2]
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { A, facts } from './backdry-spec.mjs';
import { runBackDry, runDriftDry } from './src/back/run-backdry.js';
const me = fileURLToPath(import.meta.url), { B, S } = A; export const WAITS = [60, 600], NS = Array.from({ length: 21 }, (_, i) => i * 4), FS = Object.keys(B.faults);
const r4 = (x) => +x.toFixed(4), one = (j) => { if (j.k) { const q = runDriftDry(A, j.k, j.n); return [r4(q.read), r4(q.real), +q.found, +q.alarm, +q.bad]; } const r = runBackDry(A, j, true); return { end: r.end, way: r.plan?.way || '', red: r.red, hit: r.hit, over: r.over, good: !r.pull && !r.risk, T: r.T, no: r.no }; };
export const cellJobs = () => FS.flatMap((f) => WAITS.flatMap((wait) => S.cols.map((c) => ({ f, c: c.k, wait })))), driftJobs = () => Object.keys(B.drift).flatMap((k) => NS.map((n) => ({ k, n })));
export async function sweep(jobs, n = 2) { const parts = await Promise.all(Array.from({ length: n }, (_, p) => new Promise((ok, no) => { const w = new Worker(me, { workerData: { bd: jobs.filter((_, i) => i % n === p) } }); w.once('message', ok); w.once('error', no); }))); return jobs.map((_, i) => parts[i % n][Math.floor(i / n)]); }
export const pack = (out) => Object.fromEntries(FS.map((f, a) => [f, WAITS.map((_, w) => S.cols.map((_, c) => { const r = out[(a * WAITS.length + w) * S.cols.length + c]; return [r.end, r.way, r.red, +r.good]; }))]));
export const packD = (out) => Object.fromEntries(Object.keys(B.drift).map((k, i) => [k, out.slice(i * NS.length, (i + 1) * NS.length)]));
if (!isMainThread && workerData?.bd) parentPort.postMessage(workerData.bd.map(one));
else if (isMainThread && process.argv[1] === me) {
  const t = Date.now(), jobs = cellJobs(), all = await sweep([...jobs, ...driftJobs()], +process.argv[2] || 2), out = all.slice(0, jobs.length), M = { _说明: '由 matrix-backdry.mjs 生成，不要手改。cells 每格是 [结局, 路线, 没守住的要求, 片子真的好不好]，drift 每点是 [读数, 真值, 核对发现, 报警, 真的出事了]', waits: WAITS, ns: NS, cells: pack(out), drift: packD(all.slice(jobs.length)), facts };
  fs.writeFileSync(new URL('./src/back/干燥矩阵.json', import.meta.url), JSON.stringify(M) + '\n'); for (const f of FS) M.cells[f].forEach((row, i) => console.log(f.padEnd(9), String(WAITS[i]).padStart(3), row.map((c) => (c[0] === 'bad' ? '✕' + c[2] : c[0] + ':' + c[1] + (c[3] ? '' : '*')).padEnd(12)).join(' ')));
  out.forEach((r, i) => { if (r.over || r.hit === null || ['bad', 'again', 'no'].includes(r.end)) console.log(jobs[i], r); }); console.log(M.facts, `${((Date.now() - t) / 1e3).toFixed(0)} 秒`); for (const k in M.drift) console.log(k, ['发现', '报警', '出事'].map((s, i) => s + (NS[M.drift[k].findIndex((q) => q[i + 2])] ?? '无')).join(' '), JSON.stringify(M.drift[k].filter((_, i) => i % 5 === 0)));
}
