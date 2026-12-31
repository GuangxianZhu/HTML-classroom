// 干燥的故障矩阵：每种故障放到每一步各跑一遍，写进 src/dry/spec/矩阵.json。用法：node matrix-dry.mjs [核数，默认 2]，两核约二十秒
// 加 pairs 再把两种故障放在一起跑（只看底线），自检 test-dry.mjs 也用 sweep()
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { table, defaults } from './src/dry/model.js';
import { runDry, endOf } from './src/dry/run-dry.js';
const js = (f) => JSON.parse(fs.readFileSync(new URL('./src/dry/spec/' + f, import.meta.url), 'utf8'));
export const SP = { P: js('参数.json'), R: js('配方.json'), S: js('应对.json'), TT: js('时序表.json') }, tb = table(js('物性.json')), set0 = defaults(SP.R), FAULTS = Object.keys(SP.S.faults), COLS = SP.S.cols;
export const cellJobs = () => FAULTS.flatMap((f) => COLS.map((c) => ({ list: [f], c: c.k })));
export const pairJobs = (cols = ['slow', 'flow1', 'down1']) => cols.flatMap((c) => FAULTS.flatMap((a, i) => FAULTS.slice(i + 1).map((b) => ({ list: [a, b], c }))));
export const wayJobs = () => SP.S.tests.map((q) => ({ list: q.f ? [q.f] : [], c: q.c, way: q.way, set: q.set }));
export const one = (j) => { const r = runDry(SP, tb, { ...set0, ...j.set }, { list: j.list, col: COLS.find((k) => k.k === j.c) }, SP.S.ways[j.way || 'std'].cfg, true), e = endOf(SP.S, r); return { ...j, ...e, hit: r.hit, T: r.T, p: r.end.p, act: r.act, rk: r.rk, off: r.off, over: r.T > 1190, J: Object.fromEntries(Object.entries(r.J.req).map(([k, v]) => [k, v.got])) }; };
export async function sweep(jobs, n = 2) {
  const res = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { dry: jobs.filter((_, k) => k % n === i) } }); w.once('message', ok); w.once('error', no); })));
  return jobs.map((_, k) => res[k % n][Math.floor(k / n)]);
}
export const pack = (cells) => Object.fromEntries(FAULTS.map((f) => [f, COLS.map((c) => { const r = cells.find((x) => x.list[0] === f && x.c === c.k); return [r.end, r.alm, [...new Set([...r.red, ...r.floor])]]; })]));
if (!isMainThread && workerData?.dry) parentPort.postMessage(workerData.dry.map(one));
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 2, t = Date.now(), cells = await sweep(cellJobs(), n), say = (c) => console.log(c.list.join('+'), c.c, c.end, `${c.T.toFixed(0)} 秒`, c.alm.join(), '红', c.red.join(), c.act, c.rk, c.p.toFixed(2), c.J['REQ-105'] || '', c.J['REQ-108'], c.hit === null ? '没坏成' : '', c.over ? '没停下' : '');
  for (const f of FAULTS) console.log(f.padEnd(10), COLS.map((c) => cells.find((x) => x.list[0] === f && x.c === c.k).end).join(' '));
  cells.filter((c) => ['bad', 'lost', 'wet'].includes(c.end) || c.hit === null || c.over).forEach(say);
  const old = fs.existsSync(new URL('./src/dry/spec/矩阵.json', import.meta.url)) ? js('矩阵.json').pairs : null; let pairs = old;
  if (process.argv.includes('pairs')) { const L = await sweep(pairJobs(), n), ends = {}; for (const p of L) ends[p.end] = (ends[p.end] || 0) + 1; L.filter((p) => p.end === 'bad' || p.over).forEach(say); pairs = { n: L.length, ends, bad: L.filter((p) => p.end === 'bad').map((p) => [p.list, p.c, p.floor]) }; }
  fs.writeFileSync(new URL('./src/dry/spec/矩阵.json', import.meta.url), JSON.stringify({ _说明: '由 node matrix-dry.mjs 2 pairs 生成，不要手改', cells: pack(cells), pairs }) + '\n'); console.log(`${cells.length} 格，破底线 ${cells.filter((c) => c.end === 'bad').length}，用时 ${((Date.now() - t) / 1e3).toFixed(0)} 秒`, pairs?.ends || '');
}
