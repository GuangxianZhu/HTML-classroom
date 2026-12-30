// 故障矩阵：每种故障放到每一步各跑一遍，再把两种故障放在一起跑。用法：node matrix.mjs [核数，默认 2]，写进 src/spec/矩阵.json，两核约两分钟
// 自检（node test.mjs 4）也用 sweep() 重算一遍来比对
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { runSafe, endOf } from './src/run.js';
const js = (f) => JSON.parse(fs.readFileSync(new URL('./src/spec/' + f, import.meta.url), 'utf8')), P = js('参数.json'), R = js('配方.json'), S = js('应对.json'), SAF = js('要求.json').items.filter((q) => q.saf).map((q) => q.id);
export const FAULTS = Object.values(S.groups).flat(), PCOL = ['sc1', 'dhf'];                // 两种一起坏，放在这两步
export const cellJobs = () => FAULTS.flatMap((f) => S.cols.map((c) => ({ list: [f], c: c.k })));
export const pairJobs = () => PCOL.flatMap((c) => FAULTS.flatMap((a, i) => FAULTS.slice(i + 1).map((b) => ({ list: [a, b], c }))));
const one = (j) => { const c = S.cols.find((k) => k.k === j.c), r = runSafe(P, R, S, { list: j.list, col: c, at: c.at }, {}, true), e = endOf(S, r); return { ...j, end: e.end, alm: e.alm, red: e.red, floor: e.floor, hit: r.hit, met: Object.keys(r.J.req).filter((k) => r.J.req[k].ok && SAF.includes(k)), tank: [r.end.tk.sc1.w, r.end.tk.dhf.w], done: r.done }; };
export async function sweep(jobs, n = 2) {
  const res = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { sweep: jobs.filter((_, k) => k % n === i) } }); w.once('message', ok); w.once('error', no); })));
  return jobs.map((_, k) => res[k % n][Math.floor(k / n)]);
}
export const pack = (cells) => Object.fromEntries(FAULTS.map((f) => [f, S.cols.map((c) => { const r = cells.find((x) => x.list[0] === f && x.c === c.k); return [r.end, r.alm, r.red]; })]));
if (!isMainThread && workerData?.sweep) parentPort.postMessage(workerData.sweep.map(one));
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 2, cells = await sweep(cellJobs(), n), bad = cells.filter((c) => c.end === 'bad' || c.hit === null); bad.forEach((b) => console.log('✕', b.list.join('+'), b.c, b.floor.join(), b.alm.join()));
  const pairs = process.argv[3] === 'cells' ? [] : await sweep(pairJobs(), n), ends = {}; for (const p of pairs) { ends[p.end] = (ends[p.end] || 0) + 1; if (p.end === 'bad') console.log('✕✕', p.list.join('+'), p.c, p.floor.join(), p.alm.join()); }
  const out = { _说明: '由 node matrix.mjs 生成，不要手改', cells: pack(cells), pairs: { n: pairs.length, ends, bad: pairs.filter((p) => p.end === 'bad').map((p) => [p.list, p.c, p.floor]), tank: Math.max(0, ...pairs.map((p) => p.tank[0]), ...pairs.map((p) => p.tank[1])) } };
  fs.writeFileSync(new URL('./src/spec/矩阵.json', import.meta.url), JSON.stringify(out) + '\n'); console.log(`${cells.length} 格，出事 ${bad.length}；两种一起坏 ${pairs.length} 次`, ends, out.pairs.tank);
}
