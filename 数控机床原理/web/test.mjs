// 自检：程序走得对、切出来等于图纸、两种错误真的会被查出来、误差数字、颤振、五轴、换刀
import assert from 'node:assert/strict';
import * as C from './src/core.js';
import * as H from './src/hmi.js';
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
// ---------- 五轴面板 ----------
const play = (h, stop, dt = .05, each = () => {}) => { let t = 0; while (!stop(h) && t < 400) { h.auto(); for (let i = 0; i < 4; i++) { h.tick(dt); each(h); t += dt; } } assert.ok(stop(h), '卡住了：' + JSON.stringify(h.next())); return t; };
ok('面板：照着提示按，能从开机走到关机，没有一步被拒绝', () => {
  const h = new H.Hmi(), box = { n: [1e9, -1e9], a: [1e9, -1e9] }; let bad = 0; const t = play(h, (q) => q.i >= H.TASKS.length, .05, () => { if (!h.msg.ok && !h.msg.t.includes('偏离')) { bad++; console.log('    ', h.stage, h.msg.t); } for (const k in box) { box[k][0] = Math.min(box[k][0], h.pos[k]); box[k][1] = Math.max(box[k][1], h.pos[k]); } });
  assert.equal(bad, 0); assert.ok(!h.s.power && h.s.estop && !h.s.part); assert.ok(box.n[1] <= 1401 && box.n[0] > 1140, '主轴高度 ' + box.n); assert.ok(box.a[0] > -1e-6 && box.a[1] < 1.5709); console.log('    用时', t.toFixed(0), 's');
});
ok('面板：每一段都能直接跳到，跳完状态齐', () => { for (let i = 0; i < H.STAGES.length; i++) { const h = new H.Hmi().jump(i); assert.equal(h.stage, i, '第 ' + i + ' 段'); assert.ok(!h.busy); } });
ok('面板：联锁该拒绝就拒绝', () => {
  const no = (h, k, re) => { assert.equal(h.press(k), false, k); assert.match(h.msg.t, re); }; let h = new H.Hmi(); no(h, 'start', /没电/); h.press('power'); no(h, 'servo', /启动/); h.tick(3); no(h, 'reset', /急停/); h.press('estop'); no(h, 'servo', /报警/); h.press('reset'); no(h, 'plus', /伺服/); h.press('servo'); no(h, 'plus', /回零/); h.press('home'); no(h, 'X', /先回 Z/);
  h = new H.Hmi().jump(2); h.press('mdi'); h.press('start'); h.tick(.5); no(h, 'door', /门锁着/); h = new H.Hmi().jump(3); h.press('door'); h.press('mdi'); no(h, 'start', /门没关/); h.press('door'); h.press('auto'); no(h, 'start', /程序/); h.press('load'); no(h, 'start', /毛坯/); h.press('door'); h.press('clamp'); h.tick(2); h.press('door'); no(h, 'start', /长度/);
  h = new H.Hmi().jump(5); h.press('auto'); h.press('load'); no(h, 'start', /零点/);
});
ok('面板：急停和保持、倍率 0 都能停住，复位后能重来', () => {
  let h = new H.Hmi().jump(9); h.press('dry'); h.setOvr(100); h.press('auto'); h.press('start'); play({ auto() {}, tick: (d) => h.tick(d), next: () => h.next(), h }, () => h.s.cutting); h.tick(2); h.press('hold'); const p = { ...h.pos }; h.tick(1); assert.deepEqual(h.pos, p); h.press('start'); h.setOvr(0); h.tick(1); assert.deepEqual(h.pos, p); h.setOvr(100); h.tick(.5); assert.notDeepEqual(h.pos, p);
  h.press('estop'); assert.equal(h.s.rpm, 0); assert.ok(!h.busy && !h.s.servo && h.s.alarm); play(h, () => h.s.cutDone); h = new H.Hmi().jump(5); h.press('jog'); h.press('wcs'); h.press('start'); h.tick(2); h.press('estop'); play(h, () => h.stage === 6);
});
ok('刀尖跟随：关着偏一截，开着一直是 0', () => { const h = new H.Hmi().jump(7); let on = 0; play(h, () => h.s.seenOff); const off = h.off; play(h, () => h.s.seenOn, .05, () => { if (h.s.tcp) on = Math.max(on, h.off); }); console.log('    关', off.toFixed(1), '开', on.toExponential(1)); assert.ok(off > 20 && off < 22); assert.ok(on < 1e-6); });
ok('工件点和机床位置互相换算得回来，和 toMachine 一致', () => { for (const [a, c] of [[.3, 1], [1.5, -2], [0, 0]]) { const p = [12, -30, 40], q = H.toPos(p, a, c, 146); H.tipInPart(q, 146).forEach((v, i) => near(v, p[i], 1e-9)); const m = C.toMachine([p[0], p[1], p[2] + H.SEAT], a, c); near(q.x, m[0], 1e-9); near(q.y, m[1], 1e-9); near(q.n - 146 - H.PIV, m[2], 1e-9); } });
ok('挖流道：整条刀路不碰叶片、刀轴竖直，料挖干净', () => {
  let gap = Infinity; const { K } = H.cutPath(); for (const q of K) { const m = H.pose5(q.kp, q.s, q.t); near(C.toMachine(m.d, m.a, m.c)[2], 1, 1e-6); if (q.k === 0 && q.cut) gap = Math.min(gap, C.bladeGap(m.p, m.d)); } console.log('    离叶片中面最近', gap.toFixed(2)); assert.ok(gap > 4.2);
  const b = new H.Blank(), v0 = b.left(); K.forEach((q, i) => { if (i && q.cut) b.cut(K[i - 1], q); }); const max = Math.max(...b.h.map((a) => a.reduce((x, y) => Math.max(x, y), 0))); console.log('    剩料', (b.left() / v0 * 100).toFixed(2) + '%，最高', max.toFixed(2)); assert.ok(max < 2);
});
ok('整个流程里，刀、刀柄、主轴、主轴箱不碰摇篮、转盘、轴承座、对刀仪、毛坯', () => {
  // 主轴侧：同轴圆柱 [半径, 离主轴端面的下沿, 上沿]，主轴箱按外接圆柱算；工作台侧：在各件表面撒点。尺寸抄 machine.js
  const nose = { ball: [[3, -143, -73], [22, -73, -23], [31, -23, 0]], probe: [[1.2, -170, -118], [20, -116, -96], [22, -96, -24], [31, -24, 0]] }, top = [[60, 0, 6], [100, 6, 137]], fix = [], cra = [], rot = [], box = (L, w, h, d, x, y, z) => { for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) for (const s of [-.5, .5]) for (const [a, b, c] of [[s, i / 8 - .5, j / 8 - .5], [i / 8 - .5, s, j / 8 - .5], [i / 8 - .5, j / 8 - .5, s]]) L.push([x + a * w, y + b * h, z + c * d]); }, cylX = (L, r, len, x, y) => { for (let i = 0; i < 48; i++) for (let j = 0; j <= 6; j++) L.push([x + (j / 6 - .5) * len, y + r * Math.sin(i / 48 * 6.2832), r * Math.cos(i / 48 * 6.2832)]); };
  for (const s of [-1, 1]) { cylX(fix, 100, 88, s * 265, H.PIV); cylX(fix, 92, 40, s * 325, H.PIV); cylX(cra, 60, 40, s * 206, 0); box(cra, 40, 150, 130, s * 176, -50, 0); } box(cra, 380, 40, 150, 0, -106, 0); for (let i = 0; i < 48; i++) for (const r of [20, 60, 100]) rot.push([r * Math.cos(i / 48 * 6.2832), H.SEAT, r * Math.sin(i / 48 * 6.2832)]); for (let i = 0; i < 24; i++) for (const r of [6, 12]) fix.push([H.SETTER.x + r * Math.cos(i / 24 * 6.2832), H.SETTER.top - .1, r * Math.sin(i / 24 * 6.2832)]);
  const part = []; for (let i = 0; i < 48; i++) for (let j = 0; j <= 12; j++) { const b = C.blade(j / 12, C.spanH(j / 12), i / 48 * 6.2832).p; part.push([b[0], b[2] + H.SEAT, -b[1]]); }
  const h = new H.Hmi(), hits = {}; let near1 = Infinity, k = 0; play(h, (q) => q.i >= H.TASKS.length, .05, () => {
    if (h.ch || k++ % 2) return; const q = h.pos, ca = Math.cos(q.a), sa = Math.sin(q.a), cc = Math.cos(-q.c), sc = Math.sin(-q.c), tilt = ([x, y, z]) => [x, H.PIV + y * ca - z * sa, y * sa + z * ca], chk = (name, L, f, cy) => { for (const p0 of L) { const p = f(p0), r = Math.hypot(p[0] - q.x, p[2] + q.y), y = p[1] - q.n; for (const [R, a, b] of cy) if (y > a && y < b) { near1 = Math.min(near1, r - R); if (r < R) (hits[name] ??= [h.stage, h.tool, R, y.toFixed(0), r.toFixed(0), (q.a * 57.3).toFixed(0)]); } } }, all = [...nose[h.tool], ...top], spin = ([x, y, z]) => [x * cc + z * sc, y, -x * sc + z * cc];
    chk('轴承座', fix, (p) => p, all); chk('摇篮', cra, tilt, all); chk('转盘', rot, (p) => tilt(spin(p)), all); if (h.s.part && h.s.partK >= 1) chk('毛坯', part, (p) => tilt(spin(p)), h.s.cutting || h.s.cutDone ? [...nose[h.tool].slice(1), ...top] : all);
  }); console.log('    最近', near1.toFixed(1), 'mm', JSON.stringify(hits)); assert.deepEqual(hits, {});
});
ok('先乱按 40 下，再照着提示走，照样能走到关机', () => {
  let seed = +process.env.SEED || 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ks = [...H.KEYS, ...H.SOFT].map((k) => k[0]).concat('load'), stuck = {}, N = +process.env.FUZZ || 44;
  for (let r = 0; r < N; r++) { const h = new H.Hmi().jump(r % 11); for (let i = 0; i < 40; i++) { rnd() < .2 ? h.wheel(rnd() < .5 ? -9 : 9) : h.press(ks[rnd() * ks.length | 0]); if (rnd() < .1) h.setOvr(rnd() * 24 * 5 | 0); h.tick(rnd() * 1.5); } let g = 0; while (h.i < H.TASKS.length && g++ < 900) { h.auto(); h.tick(h.s.cyc === 'run' ? 3 : .4); } if (h.i < H.TASKS.length) { const q = h.next(); stuck[[h.i, q.key, q.cn, h.msg.t].join('|')] = r; } }
  assert.deepEqual(stuck, {});
});
console.log(n, '项通过');
