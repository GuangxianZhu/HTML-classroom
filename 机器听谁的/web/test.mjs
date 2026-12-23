// node test.mjs：仿真和文案里的数字对得上
import assert from 'node:assert/strict';
import * as L from './src/ch05/logic.js';
let n = 0; const ok = (c, m) => { n++; assert.ok(c, m); };
// ---- 第 5 章
const o = L.fly(L.ORIGINAL, L.RUNS[0]);
ok(o.out === 'crash' && o.cause.id === 'td.leg', '1999 年的表：撞毁，怪在 放腿中×触地');
ok(Math.abs(o.vi - 22) < 1, `撞击速度约 22 m/s，得到 ${o.vi}`);
for (const r of L.RUNS) { const f = L.fly(L.GOOD, r); ok(f.out === 'safe' && f.vi < 2.6, `${r.name} 用好表应安全：${f.out} ${f.vi} ${JSON.stringify(f.cause)}`); }
ok(L.CELLS.every(c => L.RUNS.some(r => c in L.fly(L.GOOD, r).used)), '四次试飞把 10 格全用到');
// 每个错选项至少有一次试飞会出事，而且怪到这一格；例外：两道保险互相兜底的那两格
const cover = new Set(['td.leg:keep', 'td.pwr:keep', 'h40.pwr:go']);
for (const c of L.CELLS) for (const op of L.OPT[c]) if (op.k !== L.GOOD[c]) {
  const res = L.RUNS.map(r => L.fly({...L.GOOD, [c]: op.k}, r)), bad = res.filter(r => r.out !== 'safe');
  if (cover.has(`${c}:${op.k}`)) ok(!bad.length, `${c}=${op.k} 应被另一格兜住`);
  else ok(bad.length && bad.some(b => b.cause?.id === c), `${c}=${op.k} 应出事并怪到自己：${res.map(r => r.out + ':' + r.cause?.id)}`);
}
ok(L.fly({...L.GOOD, 'td.leg': 'keep', 'h40.pwr': 'go'}, L.RUNS[0]).out === 'crash', '两道保险都没有就出事');
ok(L.fly({...L.GOOD, 'td.pwr': 'keep', 'h40.pwr': 'go'}, L.RUNS[2]).cause?.id === 'td.pwr', '半路那一抖');
ok(L.fly({}, L.RUNS[0]).out !== 'safe', '空表不安全');
ok(L.chance(5) === 0 && L.chance(15) === .5 && L.chance(25) === 1, '采样机会');
const total = L.STATES.length * L.EVENTS.length; ok(total === 15 && L.CELLS.length === 10 && Object.keys(L.GIVEN).length === 5, '15 格 = 10 + 5');
console.log(`通过 ${n} 项`);
// ---- 第 8 章
const K = await import('./src/ch08/logic.js');
ok(K.POS.flatMap(p => K.CUR.map(c => K.dose(c[0], p[0]))).filter(d => d.ok).length === 2, '六种组合只有两种能用');
ok(K.race(5).cur === 'high' && K.race(5).pos === 'scan' && K.race(9).cur === 'low', '8 秒内改，机器看不见');
let z = 1; for (let i = 0; i < 255; i++) z = K.next(z); ok(z === 0, '一个字节加到 256 变 0');
const tl = o => K.tally(o); ok(tl({}).over === 8 && tl({s1: 1}).over === 6 && tl({s1: 1, s2: 1}).over === 6 && tl({s1: 1, h1: 1}).over === 3 && tl({h1: 1}).over === 4, '第二道软件检查一种都没多拦'); ok(tl({h1: 1, h2: 1}).over === 0 && tl({s1: 1, h1: 1, h2: 1}).pulse === 3, '硬件剂量闸');
ok(K.press(K.RIGHT()).every(t => t.ok), '冲床正确配置全过'); const so = K.press(K.START_ONLY()); ok(so.filter(t => !t.ok).length === 5, '只在启动时查：5 项出事 ' + so.filter(t => !t.ok).map(t => t.id));
for (const [c] of K.CONDS) for (const w of ['s', 'r']) { const g = K.RIGHT(); g[c][w] = !g[c][w]; const bad = K.press(g).filter(t => !t.ok); ok(bad.some(b => b.cell === `${c}.${w}`), `${c}.${w} 改错要有测试抓到`); }
console.log(`通过 ${n} 项`);
// ---- 第 14 章
const A = await import('./src/ch14/logic.js');
ok(A.match('sce') === 10 && A.GUESS.every(g => g[0] === 'sce' || A.match(g[0]) < 10), '只有 SCE 十样全对上：' + A.GUESS.map(g => g[0] + A.match(g[0])));
ok(!A.sceOk(18.5, 'pri') && A.sceOk(18.5, 'aux') && A.sceOk(28, 'pri'), 'SCE 两档');
ok(A.FAULTS.length === 15, '15 种故障'); for (const f of A.FAULTS) { const e = A.expert(f.id), o = {}; e.path.forEach(n => { o[n] = A.read(n, f.id); }); ok(A.rest(o).length === 1 && A.rest(o)[0] === f.id, f.id + ' 能查到底'); ok(e.cost <= 14, f.id + ' 老手用时 ' + e.cost); }
const mean = A.FAULTS.reduce((s, f) => s + A.expert(f.id).cost, 0) / 15; console.log('老手平均', mean.toFixed(1), '分钟；第一步', A.plan(A.FAULTS.map(f => f.id)).node, '；全量一遍', A.BRUTE, '分钟'); ok(mean < A.BRUTE / 3, '老手比全量快得多');
ok(A.CARD.zh.f.length === A.CARD.zh.ex.length && A.CARD.ja.f.length === A.CARD.ja.ex.length && A.CARD.zh.f.length === A.CARD.ja.f.length, '故障卡中日对齐');
console.log(`通过 ${n} 项`);
