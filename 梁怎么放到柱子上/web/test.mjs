// 自检：数字对不对、绳子和钢筋有没有穿进别的零件、每步文字是不是最多两句。node test.mjs
import { L1, C4, LOAD, BLOCK, rope, fallAngle, colTies, jointTies, beamTies, embed, strength } from './src/core.js';
import { lashing, resample, V } from './src/kit.js';
import { act1 } from './src/act1.js';
import { act4 } from './src/act4.js';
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
// 文案：每步最多两句，时间轴的键不重名，省一步能回到正常步骤
for (const a of [act1, act4]) { for (const L of [a.steps, ...a.faults.map((f) => f.steps)]) { ok(new Set(L.map((s) => s.key)).size === L.length, a.id + ' 步骤重名'); for (const s of L) { const k = (s.x.replace(/<[^>]+>/g, '').match(/[。！？]/g) || []).length; ok(k <= 2, `第 ${a.id} 幕「${s.t}」有 ${k} 句`); ok(s.view?.length === 7, s.t + ' 没有机位'); } } for (const f of a.faults) ok(a.steps.some((s) => s.key === f.back), f.id + ' 回不去'); }
console.log(bad.length ? bad.join('\n') : `${n} 项全部通过`); process.exit(bad.length ? 1 : 0);
