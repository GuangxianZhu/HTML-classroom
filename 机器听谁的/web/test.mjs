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

// ---- 第 2 章
const B2 = await import('./src/ch02/logic.js');
ok(!B2.story(10).lamp && B2.story(10).real === 1, '灯灭了，阀还开着'); ok(Math.abs(B2.story(6 + 17 * 100 / 142).leak - .36) < .01, '100 分钟漏掉三分之一以上'); ok(B2.story(B2.DUR).block, '142 分钟关上游阀');
ok(B2.score('cmd') === 3 && B2.score('stem') === 5 && B2.score('flow') === 5, '三种接法说对几次：' + B2.WIRE.map(w => B2.score(w[0]))); ok(!B2.honest('stem', B2.CASES[4]) && !B2.honest('flow', B2.CASES[5]), '另外两种各有一种情况会骗人');
const all2 = {open: 1, close: 1, drift: 1, both: 1}, m2 = (r, T) => B2.TESTS.filter(x => !B2.monitor(r, T, x.id).ok).map(x => x.id);
for (const T of [2.5, 3, 3.5, 4]) ok(!m2(all2, T).length, `时限 ${T} 秒全过 ${m2(all2, T)}`); for (const T of [1, 1.5, 2]) ok(m2(all2, T).includes('cold'), `${T} 秒会误报`); for (const T of [4.5, 6]) ok(m2(all2, T).length > 0, `${T} 秒太晚`); for (const k in all2) ok(m2({...all2, [k]: 0}, 3).length > 0, `少了 ${k} 就漏`);
// ---- 第 3 章
const C3 = await import('./src/ch03/logic.js'); { const one = C3.fly('one'), two = C3.fly('two'); ok(one.at(-1).h <= 60 && two.at(-1).h >= 1500, '只听一个会掉下去，两边对一对不会'); ok(one[0].L - one[0].R === 21 && C3.GAP < 21, '左右差 21 度'); }
ok(C3.vote(1, 1).go === false && C3.vote(2, 1).find && !C3.vote(2, 1).who && C3.vote(3, 1).go && !C3.vote(3, 2).go, '一个、两个、三个作证'); { const on = {range: 1, rate: 1, freeze: 1, diff: 1}, lim = {range: 300, rate: 8, freeze: 8, diff: 8}, r = C3.REC6.map(x => C3.check(on, lim, x)); ok(C3.REC6.every((x, i) => x.want === !!r[i]), '四道检查抓四个坏的，不冤枉两个好的'); ok(C3.check({rate: 1}, {rate: 1}, C3.REC6[1]) && C3.check({rate: 1}, {rate: 1}, C3.REC6[0]), '界限太紧会冤枉'); }
ok(C3.FT.every(f => C3.oven('mid', f[0]) === 200) && C3.oven('avg', 'zero') === 300 && C3.oven('max', 'full') < 60, '取中间的不怕坏一个');
// ---- 第 9 章
const T9 = await import('./src/ch09/logic.js'); ok(T9.roll('push', 20).x > 10 && T9.roll('auto', 20).x === 0 && T9.roll('auto', 20).brake === 1, '断开以后滑走 / 刹住'); { const a = T9.settle(5), b = T9.settle(4.2), c = T9.settle(3.4), d = T9.settle(0); ok(a.C === 0 && b.C > 1 && c.C > b.C && d.C >= c.C - .01 && b.st === 'hold', '减压越多刹得越重'); }
{ const g = (t, w) => T9.EF.map(f => T9.estop(t, w, f[0]).r); ok(g('nc', 2).every(x => x === 'ok') && g('nc', 1).filter(x => x === 'bad').length === 2 && g('no', 1).filter(x => x === 'bad').length === 3 && g('no', 2).includes('bad'), '急停四种接法 ' + g('no', 1) + ' | ' + g('no', 2)); } ok(T9.FAIL.length === 8 && new Set(T9.FAIL.map(f => T9.OPT3[f.k][f.a])).size >= 4, '八样东西答案不全一样');
// ---- 第 1 章
const A1 = await import('./src/ch01/logic.js'); ok(A1.race(12, 3, 30).ok && !A1.race(20, 6, 45).ok && !A1.race(5, 3, 30).ok && !A1.race(12, 3, 15).ok, '三段时间各有上下限'); ok(Math.abs(A1.deadline(50 / 3.6) - 57) < 1, '50 公里/时，57 毫秒'); ok(A1.crash('run', 46).bag === 1 && A1.crash('acc', 90).bag === 0, '没电就没有气囊');
for (const v of [.5, 1, 1.5, 2]) { ok(A1.kick('time', A1.best(v), v).ok && A1.kick('dist', A1.D - v * A1.LAT, v).ok, `皮带 ${v} 踢得中`); if (v !== 1) ok(!A1.kick('time', A1.best(1), v).ok, '按时间等，换速度就歪'); }
// ---- 第 4 章
const D4 = await import('./src/ch04/logic.js'); ok(D4.COURSE.every(c => D4.drive(D4.RIGHT, c.id).ok), '对的四根箭头五段路全过'); for (const a of D4.ARROW) for (const o of a.o) if (o[0] !== a.a) { const b = D4.COURSE.map(c => D4.drive({...D4.RIGHT, [a.id]: o[0]}, c.id)).filter(r => !r.ok); ok(b.length && b.some(r => r.why[0] === a.id), `${a.id}=${o[0]} 要出事并怪到自己 ${b.map(r => r.why[0])}`); }
{ const s = D4.shift('time', true, 3), p = D4.shift('pos', true, 6); ok(s.prog === 2 && s.real !== 2 && p.prog === 2 && p.real === 2, '程序以为的和真的'); } ok(D4.USE.every(u => D4.comp(6, 8.2, u[1]).ok) && D4.USE.some(u => !D4.comp(6.8, 7.2, u[1]).ok), '空压机两个数要拉开');
// ---- 第 6 章
const E6 = await import('./src/ch06/logic.js'); ok(E6.SC.every(s => E6.fry({start: 'oil', reset: true, pause: true}, s[0]).ok), '计时器三个开关都对'); for (const [k, v] of [['start', 'cmd'], ['reset', false], ['pause', false]]) ok(E6.SC.some(s => !E6.fry({start: 'oil', reset: true, pause: true, [k]: v}, s[0]).ok), k + ' 错了就炸不好');
ok(E6.judge(E6.GOODW).every(x => x.ok), '洗车机对的等法'); for (const s of E6.STEP) for (const [w] of E6.WAIT) if (w !== E6.GOODW[s.id]) ok(E6.judge({...E6.GOODW, [s.id]: w}).some(x => !x.ok) || s.mv && w === 'sig', `${s.id}=${w}`); ok(['door', 'air'].every(f => !E6.bake(f, true).ok) && E6.bake('part', true).ok && E6.bake('part', false).ok, '从零件热了开始数');
// ---- 第 7 章
const F7 = await import('./src/ch07/logic.js'); { const w = (k, a, b) => F7.engine(k).filter(p => p.t > a && p.t < b).map(p => p.w), sp = x => Math.max(...x) - Math.min(...x); ok(w('none', 20, 26).at(-1) > 1.8 && sp(w('calm', 20, 26)) < .04 && sp(w('hot', 14, 26)) > .2, '三种调速器 ' + sp(w('hot', 14, 26)).toFixed(2)); } ok(F7.tune(6, 1.5, 4).ok && !F7.tune(12, 0, 0).ok && !F7.tune(4, 2, 0).ok, '三个旋钮要配合'); ok(F7.climb(false).max > 120 && F7.climb(true).max < 96, '到底就停止记账');
// ---- 第 10 章
const G10 = await import('./src/ch10/logic.js'); ok(Math.abs(G10.decay(1) - .06) < .004 && Math.abs(G10.decay(3600) - .01) < .001 && G10.heat(1) / .002 > 40000, '刚停约 6%，一小时约 1%，四万多个电热水壶'); ok(G10.boil(G10.heat(3600)) > 20 && G10.boil(G10.heat(86400)) > 8, '一小时后每小时二十多吨，一天后十来吨'); ok(!G10.story(false, 20).ic && G10.story(true, 20).ic && G10.story(false, 39).melt > .9 && G10.story(true, 39).level === 1, '断电时阀关 / 不关'); ok(G10.coast(20, 45, true, true).ok && G10.coast(20, 45, false, false).ok && !G10.coast(20, 45, false, true).ok && !G10.coast(10, 60, true, false).ok, '停机后的油泵和冷却');
// ---- 第 11 章
const H11 = await import('./src/ch11/logic.js'); { const o = (a, b) => H11.out(a, b).hit; ok(o('atc', 'tcas') && !o('tcas', 'tcas') && !o('atc', 'atc') && !o('tcas', 'atc'), '四种听法只有一种会撞'); ok(Math.round(H11.alt('tu', 'atc', 50)) === 34890 && Math.round(H11.alt('dh', 'tcas', 50)) === 34890, '相撞高度 34890 英尺'); ok(H11.clock(0) === '21:34:42' && H11.clock(50) === '21:35:32', '时刻'); } ok(H11.judge(H11.RIGHT).every(x => x.ok) && H11.judge(H11.START).some(x => !x.ok) && !H11.judge(['hand', 'es', 'lim', 'room', 'auto']).every(x => x.ok), '五个老板的顺序'); ok(H11.RISK.every(k => H11.safe('lock', k[0])[0] === 2) && ['none', 'tag', 'local'].every(w => H11.RISK.some(k => H11.safe(w, k[0])[0] === 0)), '只有一人一锁四种都挡得住');
// ---- 第 12 章
const I12 = await import('./src/ch12/logic.js'); ok(I12.SAFE === 315 && I12.LINE.reduce((s, l) => s + l[2], 0) === 485, '五条线安全上限 ' + I12.SAFE); ok(I12.LINE.some((_, i) => !I12.fall(I12.SAFE + 5, i).ok) && I12.fall(380, 0).dark, '超过就连着倒'); { const all = {beat: 1, shed: 1, split: 1}, bad = d => I12.DAY.filter(x => !I12.day(d, x.id).ok).length; ok(!bad(all) && bad({}) === 3 && bad({shed: 1, beat: 1}) && bad({beat: 1, split: 1}) && !I12.day({}, 'mute').ok, '三道防线'); } ok(I12.FAULT.every(f => I12.trip({dev: .1, shop: .4, main: .7}, f[2]).ok) && !I12.FAULT.every(f => I12.trip({dev: .3, shop: .3, main: .1}, f[2]).ok), '三级开关'); ok(I12.story(false, 38).people === 5000 && I12.story(true, 38).people === 0, '约五千万人');
// ---- 第 13 章
const J13 = await import('./src/ch13/logic.js'); ok(Math.round(J13.guess(60)) === 57 && J13.guess(0) === 226, '226 → 57'); { const f = k => J13.agree(Object.fromEntries(J13.CL.map(c => [c[0], k !== c[0]]))).same; ok(J13.agree({hi: 1, hold: 1, lo: 1, ack: 1}).same === 1 && J13.CL.every(c => f(c[0]) < 1), '四句缺一不可'); } ok(J13.link({unit: 'mm', dir: 'right', rate: 'fast', lost: 'stop'}).every(x => x.ok) && J13.link({unit: 'none', dir: 'none', rate: 'none', lost: 'last'}).every(x => !x.ok), '接口表');
console.log(`通过 ${n} 项`);
