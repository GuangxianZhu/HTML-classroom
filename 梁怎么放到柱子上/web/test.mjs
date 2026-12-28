// 自检：数字对不对、绳子和钢筋有没有穿进别的零件、每步文字是不是最多两句。node test.mjs
import { W2, B3, S5, course, wall3, spread3, crush3, sag5, clamp5, L1, C4, LOAD, BLOCK, rope, fallAngle, colTies, jointTies, beamTies, embed, strength } from './src/core.js';
import { lashing, resample, V } from './src/kit.js';
import { act1 } from './src/act1.js';
import { act2 } from './src/act2.js';
import { act3 } from './src/act3.js';
import { act4 } from './src/act4.js';
import { act5 } from './src/act5.js';
let n = 0; const bad = [], ok = (c, m) => { n++; if (!c) bad.push(m); }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}：${a} 应约等于 ${b}`);
near(BLOCK.w * BLOCK.h * BLOCK.d * BLOCK.rho, LOAD, LOAD * .03, '铁块体积 × 密度');
const r = rope(); ok(r.press * L1.mu >= LOAD / 2, '压紧力不够'); ok(r.each > 5 && r.each < 40, '每段绳子的拉力不合理 ' + r.each);
{ const a = fallAngle(), L = L1.span + L1.overR; ok(L * Math.cos(a) > L1.span, '梁滑到地上时已经够不着右柱'); }
{ const s = L1.h * Math.cos(L1.alpha); near(L1.h * Math.sin(L1.alpha), L1.rb + L1.rbr, 1e-9, '梁靠住树杈'); ok(s < .5, '接触点超出树杈长度'); }
// 绳子中心线离梁、柱表面至少大半个绳半径（绳子会压扁一点）
const clear = (cfg, name) => { const { P } = lashing({ ...cfg, rb: L1.rb, rr: L1.rr }), q = resample(P.map((p) => V(p.x, p.y, p.z)), .009, 3).pts; let b = 9, c = 9; for (const p of q) { b = Math.min(b, Math.hypot(p.y, p.z - L1.rb) - L1.rb); c = Math.min(c, Math.hypot(p.x, p.z + cfg.rp) - cfg.rp); } ok(b > L1.rr * .45, `${name} 绳子陷进梁 ${b.toFixed(4)}`); ok(c > L1.rr * .45, `${name} 绳子陷进柱 ${c.toFixed(4)}`); };
clear({ rp: L1.rp, turns: L1.turns, frap: L1.frap, slack: 0 }, '右柱勒紧'); clear({ rp: L1.rp, turns: L1.turns, frap: L1.frap, slack: .02 }, '右柱松'); clear({ rp: L1.rp, turns: L1.turns, frap: 0, slack: .018 }, '右柱没勒'); clear({ rp: L1.rbr, turns: 2, frap: 0, slack: .001 }, '左柱');
// 钢筋
ok(embed() >= .4 * 35 * 2 * C4.db - .001, '梁筋水平伸进柱子不够长 ' + embed()); near(C4.bend, 15 * 2 * C4.db, 1e-9, '弯折 15d');
for (const z of [-C4.zr, 0, C4.zr]) for (const x of [-C4.cr, 0, C4.cr]) for (const w of [-1, 1]) ok(Math.abs(z - w * C4.cr) > C4.db + C4.dc, '梁筋撞柱筋');
ok(C4.cr - C4.reachT >= C4.dc + C4.db, '上排弯钩撞外侧柱筋'); ok(C4.reachT - C4.reachB >= 2 * C4.db, '上下排弯钩相撞'); ok(C4.yBot + C4.bend < C4.yTop - 2 * C4.db, '下排弯钩顶到上排');
for (const y of [...colTies, ...jointTies]) for (const b of [C4.yTop, C4.yBot]) ok(Math.abs(y - b) >= C4.db + C4.tie, `柱箍筋 ${y} 撞梁筋`); ok(jointTies.every((y) => y > C4.yBot && y < C4.yTop) && jointTies.length >= 3, '节点箍筋不在节点里');
ok(Math.max(...beamTies) < C4.face && beamTies.every((x, i) => !i || x - beamTies[i - 1] < .151), '梁箍筋间距'); near(strength(28), 1, .02, '28 天强度'); ok(strength(7) > .65 && strength(7) < .75, '7 天强度');
// 木构：燕尾榫拔不出、直榫拔得出；榫槽不碰柱头中间的短榫；柱歪的幅度够把直榫拔出来
{ const w = W2; ok(w.wide > w.neck + 2 * w.gap + .01, '燕尾榫头不够宽，会被拔出来'); ok(w.r - w.dep - w.gap > w.tn / 2 + .006, '榫槽挖到凸榫了'); ok(w.top - w.ty > .005 && w.top - w.ty < .04, '横木顶到梁底'); ok(Math.sin(.062) * (w.ty - w.base) > w.dep, '柱子歪得不够，直榫没拔出来'); ok(w.hh < w.top - w.base && w.wide < 2 * w.r * .8, '榫头太大，柱头会裂'); }
// 砖墙：一皮砖正好铺满、互不重叠；砖不插进梁和垫块；上下皮竖缝错开；垫块伸出梁边不超过它的厚度（45 度以内才摊得开）
{ const hit = (a, b) => Math.abs(a[0] - b[0]) < (a[2] + b[2]) / 2 - 1e-6 && Math.abs(a[1] - b[1]) < (a[3] + b[3]) / 2 - 1e-6; for (const i of [0, 1]) { const c = course(i); ok(!c.some((a, k) => c.slice(k + 1).some((b) => hit(a, b))), '砖重叠 ' + i); near(Math.max(...c.map((a) => a[1] + a[3] / 2)), B3.len / 2, 1e-6, '砖没铺到墙头'); }
  const ends = [0, 1].map((i) => course(i).map((a) => a[1] + a[3] / 2).filter((z) => z < B3.len / 2 - .01)); ok(ends[0].every((z) => ends[1].every((y) => Math.abs(y - z) > .02)), '上下皮通缝');
  for (const pd of [true, false]) for (const b of wall3(pd)) { const k = b.i - B3.below, h = k >= 0 && k < B3.pad ? (pd ? B3.padL / 2 : 0) : k >= B3.pad && k < B3.pad + B3.beam ? B3.bwid / 2 : 0; ok(!h || Math.abs(b.z) - b.lz / 2 >= h - 1e-9, '砖插进梁或垫块'); }
  near((B3.padL - B3.bwid) / 2, B3.pad * B3.c - B3.j, .03, '垫块伸出和厚度'); ok(spread3() > 2.5 && spread3() < 3, '垫块放大倍数'); ok(crush3() > 3 && crush3() < 10, '压碎的重量 ' + crush3()); }
// 钢架：螺栓避开腹板、翼缘、加腋；螺母拧得下；张开时螺栓够长；锚栓在底板里、不碰柱子
{ const q = S5, R = q.nut / Math.sqrt(3); ok(q.bz - R > q.btw / 2 && q.bz - .024 > q.btw / 2, '螺母或扳手撞腹板'); ok(q.bz + .0185 < q.epw / 2 && q.epw <= q.cb, '螺栓出了端板'); for (const y of q.rows) { ok(y - .02 > q.ep0 && y + .02 < q.ep1, '螺栓排出了端板 ' + y); for (const f of [q.top - q.btf / 2, q.top - q.bh + q.btf / 2]) ok(Math.abs(y - f) > .024 + q.btf / 2, `套筒撞翼缘 ${y}`); } ok(q.rows[3] - .024 > q.top - q.bh - q.hd + .009, '最下排撞加腋');
  ok((q.rows[2] - q.ep0) * q.theta + .022 + .001 < q.out, '接头张开时螺母会脱出螺栓'); ok(q.ax - .026 > q.ch / 2 && q.ax + .026 < q.bpl / 2 && q.az + .026 < q.bpw / 2, '锚栓位置'); near(sag5(q.theta), .076, .01, '下垂'); near(clamp5(), 15.8, .1, '螺栓夹紧力（吨）'); ok(q.colTop > q.ep1, '端板高过柱顶'); }
// 文案：每步最多两句，时间轴的键不重名，省一步能回到正常步骤
for (const a of [act1, act2, act3, act4, act5]) { for (const L of [a.steps, ...a.faults.map((f) => f.steps)]) { ok(new Set(L.map((s) => s.key)).size === L.length, a.id + ' 步骤重名'); for (const s of L) { const k = (s.x.replace(/<[^>]+>/g, '').match(/[。！？]/g) || []).length; ok(k <= 2, `第 ${a.id} 幕「${s.t}」有 ${k} 句`); ok(s.view?.length === 7, s.t + ' 没有机位'); } } for (const f of a.faults) ok(a.steps.some((s) => s.key === f.back), f.id + ' 回不去'); }
console.log(bad.length ? bad.join('\n') : `${n} 项全部通过`); process.exit(bad.length ? 1 : 0);
