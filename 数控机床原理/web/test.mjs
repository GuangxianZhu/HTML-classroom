// 自检：程序走得对、切出来等于图纸、两种错误真的会被查出来、误差数字、颤振、五轴、换刀
import assert from 'node:assert/strict';
import * as C from './src/core.js';
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok  ' + name); };
const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b}`);
const run = (bug) => { const r = C.interpret(C.program(bug)), s = new C.Stock(.5); const a = C.advance(r, s, 0, r.total); return { r, s, ...a }; };
const good = run('');
ok('每段首尾相接', () => good.r.segs.forEach((g, i, L) => { if (i) g.a.forEach((v, k) => near(v, L[i - 1].b[k], 1e-6)); C.at(g, 1).forEach((v, k) => near(v, g.b[k], 1e-6, '第 ' + g.line + ' 行终点')); C.at(g, 0).forEach((v, k) => near(v, g.a[k], 1e-6)); }));
ok('正确的程序：不撞、不切多', () => { assert.equal(good.hit, null); assert.equal(good.s.over, 0); });
ok('切出来和图纸一致（离边界一格以外逐点比）', () => {
  let bad = 0, all = 0; const { w, d } = C.M.stock;
  for (let y = -d / 2; y <= d / 2; y += 1) for (let x = -w / 2; x <= w / 2; x += 1) {
    const t = C.targetZ(x, y); let edge = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = C.targetZ(x + a, y + b); if (q > -1e9 && q !== t) edge = true; } if (edge) continue;
    all++; if (Math.abs(good.s.h[Math.round((y + d / 2) / .5) * good.s.nx + Math.round((x + w / 2) / .5)] - t) > .01) bad++;
  }
  console.log('    不一致', bad, '/', all); assert.ok(bad / all < .002);
});
ok('漏抬刀：切多被查出来', () => { const b = run('lift'); console.log('    切多格数', b.s.over); assert.ok(b.s.over > 200); });
ok('深度写错：撞虎钳', () => { const b = run('depth'); assert.ok(b.hit); console.log('    撞在第', b.hit.line + 1, '行', b.hit.p.map((v) => v.toFixed(1))); });
ok('总时长', () => console.log('    ', good.r.total.toFixed(1), 's，', good.r.segs.length, '段'));
ok('误差数字', () => { near(C.bendUm(1000, 26.6), 38, .5); near(C.bendUm(1000, 41.87), 24, .5); near(C.heatUm(1, 1), 11, 1e-9); });
ok('颤振：浅了停，深了越抖越凶', () => { let lim = 0; for (let d = .2; d <= 6; d += .1) { const c = C.chatter(d); if (!c.grows) { assert.ok(!lim, '界限不单调 ' + d); } else if (!lim) lim = d; } console.log('    界限 ≈', lim.toFixed(1), 'mm', C.chatter(.5).amp.map((v) => v.toFixed(1)).join(' '), '|', C.chatter(4).amp.map((v) => v.toFixed(1)).join(' ')); assert.ok(lim > .6 && lim < 5); });
ok('五轴：歪着头不碰叶片，竖着就碰；反解后刀轴竖直', () => {
  let g5 = Infinity, g3 = Infinity, Amax = 0;
  for (let i = 0; i <= 40; i++) { const s = i / 40, a = C.five(s), b = C.five(s, 0, false); g5 = Math.min(g5, C.bladeGap(a.p, a.d)); g3 = Math.min(g3, C.bladeGap(b.p, b.d)); Amax = Math.max(Amax, a.A); const u = C.toMachine(a.d, a.A, a.C); near(u[2], 1, 1e-6, '刀轴'); }
  const lim = C.IMP.toolR + C.IMP.thick / 2; console.log('    离叶片中面：五轴', g5.toFixed(2), '三轴', g3.toFixed(2), '要求 >', lim, '最大倾角', (Amax * 57.3).toFixed(0)); assert.ok(g5 > lim); assert.ok(g3 < lim);
});
ok('换刀：正常不撞；不等松刀就撞', () => { for (let t = 0; t <= 5; t += .02) { const c = C.changeAt(t); assert.ok(!c.crash); if (c.up > .01) assert.ok(c.open > .99 && c.mag > .99); if (c.mag < .99) assert.ok(c.open < .01); } assert.ok(C.changeAt(3, true).crash); assert.equal(C.changeSeq().at(-1).b, C.CHANGE_T); });
console.log(n, '项通过');
