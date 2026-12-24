// 自检：变形公式和 Blender 导出的齿形对得上、一圈里任何时刻都不穿齿、减速比、文案里的数字
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { P, SPEC, TAU, deform, bodies, ratio, engaged, depth, bendStress, flexCyclesPerHour } from './src/core.js';
let n = 0;
const ok = (name, f) => { f(); n++; console.log('ok  ' + name); };
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

// 刚轮齿槽在半径 r 处的半宽角
const H = SPEC.circ_half, slot = (r) => {
  for (let i = 1; i < H.length; i++) if (r <= H[i][0]) { const [r0, s0] = H[i - 1], [r1, s1] = H[i]; return s0 + (s1 - s0) * (r - r0) / (r1 - r0); }
  return -1;
};
// 柔轮外轮廓加密后逐点查：伸进刚轮齿顶圆以内的点，必须落在某个齿槽里
const dense = SPEC.flex.flatMap(([r, a], i, L) => { const [r1, a1] = L[(i + 1) % L.length], d = ((a1 - a + Math.PI * 3) % TAU) - Math.PI; return [0, .25, .5, .75].map((t) => [r + (r1 - r) * t, a + d * t]); });
function worst(amp, extra = 0) {
  let m = Infinity;
  for (let k = 0; k < 90; k++) {
    const th = Math.PI * k / 90 + .003, f = bodies(th).flex + extra;
    for (const [r, a] of dense) {
      const [x, y] = deform(r, a + f, th, amp), R = Math.hypot(x, y);
      if (R <= P.circ.tip) continue;
      const A = Math.atan2(y, x), p = TAU / P.zc, d = Math.abs(A - Math.round(A / p) * p);
      m = Math.min(m, (slot(R) - d) * R);
    }
  }
  return m;
}
ok('转一整圈，柔轮齿和刚轮齿最小间隙 > 0', () => { const g = worst(1); console.log('    最小间隙', g.toFixed(4), 'mm'); assert.ok(g > .002); });
ok('检查有效：故意转错半个齿，必须报穿齿', () => assert.ok(worst(1, TAU / P.zf / 2) < -.1));
ok('没压扁时齿顶够不着刚轮，能装进去', () => { assert.ok(P.flex.tip < P.circ.tip); assert.equal(engaged(0, 0, 0), 0); });
ok('短轴处的齿完全离开', () => assert.ok(depth(P.zf / 4, 0, 0) < -.9));
ok('30 圈柔轮正好退一圈，方向相反', () => near(bodies(30 * TAU).flex, -TAU, 1e-9));
ok('减速比', () => { assert.equal(ratio(60, 62), -30); assert.equal(ratio(60, 62, 'flex'), 31); assert.equal(ratio(200, 202), -100); assert.equal(ratio(320, 322), -160); near(bodies(TAU, 'flex').circ, TAU / 31, 1e-12); });
ok('柔轮中线变形后周长几乎不变', () => {
  let L = 0, p = deform(P.rm, 0, 0);
  for (let i = 1; i <= 3600; i++) { const b = deform(P.rm, TAU * i / 3600, 0); L += Math.hypot(b[0] - p[0], b[1] - p[1]); p = b; }
  near(L / (TAU * P.rm), 1, .002);
});
ok('钢球能装下，和两个轴承圈都不碰', () => { const b = P.bearing; assert.ok(TAU * b.rb / b.n > 2 * b.ball + 1); assert.ok(b.out_edge < b.rb + b.ball && b.in_edge > b.rb - b.ball); });
ok('疲劳：0.4 mm 壁在疲劳带以下，加厚到 1.2 mm 进去；3000 转每小时 36 万次', () => { near(bendStress(.4), 150, 3); assert.ok(bendStress(1.2) > 400); assert.equal(flexCyclesPerHour(3000), 360000); });
const page = readFileSync(new URL('./src/page.html', import.meta.url), 'utf8') + readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
ok('文案数字和参数表一致', () => {
  for (const s of [`${P.zc} 个齿`, `${P.zf} 个齿`, `外径 ${P.circ.od * 2} mm`, `${P.bearing.n} 颗`, `${P.material.wall} mm 厚`, `±${P.w0} mm`, `长 ${P.w0 * 2} mm`]) assert.ok(page.includes(s), s);
  near(P.flex.wall_out - P.flex.wall_in, P.material.wall, 1e-9);
});
ok('不受力时伸进槽里的约一半', () => near(engaged(0, 0) / P.zf, .5, .05));
console.log(n + ' 项全部通过');
