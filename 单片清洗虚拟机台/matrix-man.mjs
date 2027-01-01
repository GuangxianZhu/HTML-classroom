// 按钮矩阵：机器停在各种状态，把手动台上每一颗按钮都按一次，看照做、挡住、还是闯祸；同一张图再用补之前的 18 条联锁跑一遍来比。最后让“乱按的人”随便按。
// 存进 src/man/矩阵.json。改了湿洗的控制、联锁、设备、裁判、参数，或者 管理.json 以后先跑它，再打包。用法：node matrix-man.mjs [同时跑几份，默认 2]，约一分半
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { A } from './man-spec.mjs';
import { pressCell, oldTable, atState } from './src/man/run-man.js';
const me = fileURLToPath(import.meta.url), { M } = A;
export const BTNS = [...M.groups.flatMap((g) => g.b.flatMap(([y]) => [`${y}=1`, `${y}=0`])), ...M.rpm.map((x) => `A_RPM=${x}`)], STATES = Object.keys(M.states), MONKEYS = 90;
const rnd = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
// 乱按的人：从一个正经状态开始，按 40 下，每下隔 0.1～3 秒；其中三分之一的人，中途还会碰上一种故障
export function monkey(n, o = {}) {
  const r = rnd(n * 7919 + 17), F = ['valveStuck', 'dhfStuck', 'ringStuck', 'exhLow', 'noWater', 'gas', 'leak', 'servo', 'air', 'emo'], st = STATES[n % STATES.length], D = atState(A, st, o), L = [], bad = n % 3 === 0 ? F[Math.floor(r() * F.length)] : null, at = Math.floor(r() * 40);
  for (let i = 0; i < 40; i++) { if (i === at && bad) { D.inject(bad); L.push('!' + bad); } if (D.hand.step === 'safe') { D.run(4); D.fix(); D.reset(); L.push('fix', 'reset'); } const b = BTNS[Math.floor(r() * BTNS.length)], [y, x] = b.split('='); D.press(y, +x); L.push(b); D.run(Math.round((.1 + r() * 2.9) * 20) / 20); if (Object.keys(D.red()).length) break; }
  D.run(3); const q = D.hand.log; return { st, bad, red: Object.keys(D.red()), L, did: q.filter((e) => e.did).length, no: q.filter((e) => e.no && !e.drop).length, drop: q.filter((e) => e.drop).length };
}
const one = (j) => (j.m != null ? monkey(j.m, j.old ? { S: oldTable(A.S) } : {}) : pressCell(A, j.s, j.b, j.old ? { S: oldTable(A.S) } : {}));
export const cellJobs = (old) => STATES.flatMap((s) => BTNS.map((b) => ({ s, b, old }))), monkeyJobs = (n = MONKEYS, old) => Array.from({ length: n }, (_, m) => ({ m, old }));
export async function sweep(jobs, n = 2) { const res = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(me, { workerData: { man: jobs.filter((_, k) => k % n === i) } }); w.once('message', ok); w.once('error', no); }))); return jobs.map((_, k) => res[k % n][Math.floor(k / n)]); }
export const pack = (out) => Object.fromEntries(STATES.map((s, i) => [s, BTNS.map((_, k) => { const r = out[i * BTNS.length + k]; return [r.end, r.ids, r.no, r.red]; })]));
if (!isMainThread && workerData?.man) parentPort.postMessage(workerData.man.map(one));
else if (isMainThread && process.argv[1] === me) {
  const a = cellJobs(), b = cellJobs(1), c = monkeyJobs(), out = await sweep([...a, ...b, ...c], +process.argv[2] || 2), X = out.slice(0, a.length), Y = out.slice(a.length, a.length * 2), Z = out.slice(a.length * 2), n = (l, k) => l.filter((r) => r.end === k).length;
  X.forEach((r, i) => { if (r.end === 'bad') console.log('✕', a[i].s, a[i].b, r.red.join()); }); [...X].forEach((r, i) => { if (r.side.length) console.log('✕ 挡住了，别的却动了', a[i].s, a[i].b, r.side.join()); }); Z.forEach((r, i) => { if (r.red.length) console.log('✕ 乱按', i, r.st, r.bad, r.red.join(), r.L.slice(-9).join(' ')); });
  const sum = (k) => Z.reduce((p, r) => p + r[k], 0), D = { _说明: '由 matrix-man.mjs 生成，不要手改。每格是 [结局, 挡住它的联锁, 差什么, 没守住的]', btns: BTNS, cells: pack(X), old: pack(Y), monkey: { n: Z.length, did: sum('did'), no: sum('no'), drop: sum('drop'), bad: Z.filter((r) => r.red.length).length } };
  if (process.argv[3] !== 'dry') fs.writeFileSync(new URL('./src/man/矩阵.json', import.meta.url), JSON.stringify(D) + '\n'); for (const [t, l] of [['现在', X], ['补之前', Y]]) console.log(t, l.length, ['did', 'no', 'same', 'bad'].map((k) => k + n(l, k)).join(' ')); const q = {}; Y.forEach((r) => r.red.forEach((k) => (q[k] = (q[k] || 0) + 1))); console.log('补之前漏的', q, D.monkey);
}
