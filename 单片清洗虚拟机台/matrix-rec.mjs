// 示范的两班：真的跑一遍，把记录器抄下来的东西存进 src/rec/班次.json，网页直接读。改了湿洗的控制、联锁、设备、参数，或者 记录.json 以后先跑它，再打包。
// 用法：node matrix-rec.mjs，两班同时跑，约十秒。sweep() 是自检用的：每种故障 × 每一步各跑一片，看记不记得全
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { A, M, rcpOf } from './rec-spec.mjs';
import { makeShift } from './src/rec/run-rec.js';
const me = fileURLToPath(import.meta.url);
export const FAULTS = [...new Set([...Object.keys(A.S.faults), 'valveSlow', 'valveStuck', 'lsLie', 'noWater', 'lowWater', 'rpmLow', 'ringStuck', 'dhfStuck', 'recStuck', 'exhStuck', 'tankCold', 'armStuck', 'noIpa'])], JOBS = FAULTS.flatMap((f) => A.S.cols.map((c) => ({ f, c: c.k, rk: c.rk, at: c.at })));
export const cell = (j) => { const S = makeShift(A, { n: 1, take: 20, bad: [{ w: 1, rk: j.rk, at: j.at, f: j.f }] }, rcpOf(), { max: 1500 }).run(); return { f: j.f, c: j.c, R: S.Q.pack() }; };
export const shiftOf = (k, o) => makeShift(A, M.shifts[k].q, rcpOf(), o).run();
const job = (k) => new Promise((ok, no) => { const w = new Worker(me, { workerData: { rec: k } }); w.once('message', ok); w.once('error', no); });
if (!isMainThread && workerData?.rec) { const S = shiftOf(workerData.rec, { judge: 1 }); parentPort.postMessage({ R: S.Q.pack(), red: Object.keys(S.D.red()) }); }
else if (isMainThread && process.argv[1] === me) {
  const K = Object.keys(M.shifts), L = await Promise.all(K.map(job)), out = { _说明: '由 matrix-rec.mjs 生成，不要手改' }; K.forEach((k, i) => { if (L[i].red.length) throw new Error(`${k} 有底线没守住：${L[i].red}`); const R = (out[k] = L[i].R); console.log(k, `${R.wafers.length} 片，停 ${R.stops.length} 次，报警 ${R.alms.length} 条，${Math.round(R.T)} 秒，说了 ${R.msgs.length} 句`); });
  fs.writeFileSync(new URL('./src/rec/班次.json', import.meta.url), JSON.stringify(out) + '\n'); console.log((fs.statSync(new URL('./src/rec/班次.json', import.meta.url)).size / 1024).toFixed(0), 'KB');
}
