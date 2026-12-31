// 恢复矩阵：每种起因 × 停在哪一步 × 停了多久，各跑一遍；再把四样慢慢变坏的，从第 0 片算到第 80 片。存进 src/back/矩阵.json。
// 改了湿洗的控制、设备、裁判、参数，或者 恢复.json 以后先跑它，再打包。用法：node matrix-back.mjs [同时跑几份，默认 2]，约一分钟
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { A } from './back-spec.mjs';
import { runBack, runDrift } from './src/back/run-back.js';
const me = fileURLToPath(import.meta.url), { B, S } = A; export const WAITS = [10, 120], NS = Array.from({ length: 21 }, (_, i) => i * 4), FS = Object.keys(B.faults);
const r3 = (x) => +x.toFixed(3), one = (j) => { if (j.k) { const q = runDrift(A, j.k, j.n); return [r3(q.read), r3(q.real), +q.found, +q.alarm, +q.bad]; } const r = runBack(A, j, true); return { end: r.end, way: r.plan?.way || '', red: r.red, dry: r.dry, dhf: r.c.dhf, done: r.end === 'ok' || r.go !== null, tank: r.tank }; };
// 同一列放在一起跑，前半段只算一次
export const cellJobs = () => S.cols.flatMap((c) => WAITS.flatMap((wait) => FS.map((f) => ({ f, c: c.k, wait })))), driftJobs = () => Object.keys(B.drift).flatMap((k) => NS.map((n) => ({ k, n })));
export async function sweep(jobs, n = 2) { const part = (j, i) => (j.c ? S.cols.findIndex((c) => c.k === j.c) : i) % n, parts = await Promise.all(Array.from({ length: n }, (_, p) => new Promise((ok, no) => { const w = new Worker(me, { workerData: { back: jobs.filter((j, i) => part(j, i) === p) } }); w.once('message', ok); w.once('error', no); }))), at = Array(n).fill(0); return jobs.map((j, i) => { const p = part(j, i); return parts[p][at[p]++]; }); }
export const pack = (jobs, out) => Object.fromEntries(FS.map((f) => [f, WAITS.map((w) => S.cols.map((c) => { const r = out[jobs.findIndex((j) => j.f === f && j.c === c.k && j.wait === w)]; return [r.end, r.way, r.red]; }))]));
export const packD = (out) => Object.fromEntries(Object.keys(B.drift).map((k, i) => [k, out.slice(i * NS.length, (i + 1) * NS.length)]));
// 页面上说的几个数：各处急停以后多久干
export const facts = (jobs, out) => { const d = (c) => { const x = out[jobs.findIndex((j) => j.f === 'emo' && j.c === c && j.wait === 120)].dry; return x === null ? null : Math.round(x); }, all = out.map((r, i) => (r.dry !== null && /sc1|rinse|dhf/.test(jobs[i].c) && !/prep/.test(jobs[i].c) ? r.dry : 999)); return { dryMin: Math.floor(Math.min(...all)), drySc1: d('sc1'), dryRinse: d('rinse1'), dryDhf: d('dhf'), dryIpa: d('ipa') }; };
if (!isMainThread && workerData?.back) parentPort.postMessage(workerData.back.map(one));
else if (isMainThread && process.argv[1] === me) {
  const jobs = cellJobs(), all = await sweep([...jobs, ...driftJobs()], +process.argv[2] || 2), out = all.slice(0, jobs.length), M = { _说明: '由 matrix-back.mjs 生成，不要手改。cells 每格是 [结局, 路线, 没守住的要求]，drift 每点是 [读数, 真值, 核对发现, 报警, 真的坏了]', waits: WAITS, ns: NS, cells: pack(jobs, out), drift: packD(all.slice(jobs.length)), facts: facts(jobs, out) };
  fs.writeFileSync(new URL('./src/back/矩阵.json', import.meta.url), JSON.stringify(M) + '\n'); for (const f of FS) M.cells[f].forEach((row, i) => console.log(f.padEnd(9), String(WAITS[i]).padStart(3), row.map((c) => (c[0] === 'bad' ? '✕' + c[2] : c[0] + ':' + c[1]).padEnd(10)).join(' '))); console.log(M.facts, Math.max(...out.flatMap((r) => r.tank))); for (const k in M.drift) console.log(k, ['发现', '报警', '真坏'].map((s, i) => s + (NS[M.drift[k].findIndex((q) => q[i + 2])] ?? '无')).join(' '));
}
