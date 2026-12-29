// 自检：CPU 模型 + 三段课程（清单能不能全打勾、每一步的画面和文字、五行程序的结果、课号引用）。
// 运行：node test_core.mjs
import { CPU, EXAMPLE_PROGRAM, alu, assemble, disassemble, displayChar } from './src/core.js';
import { CHAPTERS } from './src/chapters.js';
import { BASICS } from './src/basics.js';
import { FLOW, PROGRAM, machineAt, say } from './src/flow.js';
import { COURSE, PART_START, refs } from './src/course.js';
import { describePhase, describeDetail } from './src/teach.js';

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('OK  ' + msg); else { fail++; console.log('NG  ' + msg); } };
const run = (src, regs) => { const c = new CPU(); c.load(assemble(src)); if (regs) c.regs = [...regs]; while (!c.halted) c.step(); return c; };
const shown = (c) => c.display.map(displayChar).join('');
const dirty = (s) => /NaN|undefined|null|\{\{|\[object/.test(s);

// ─── CPU 模型 ───
ok(shown(run(EXAMPLE_PROGRAM)) === '324606', '示例程序显示 3 2 4 6 0 6');
const codes = assemble(EXAMPLE_PROGRAM).map(([c]) => c);
ok(codes.slice(0, 7).join() === [0x1000, 0x1101, 0x1203, 0x1303, 0x3023, 0x2420, 0xF441].join(), '示例程序前 7 条机器码');
ok(alu(1, 3, 3, 5).result === 14, '3 - 5 = 14（4 位回绕）');
ok(alu(0, 3, 15, 1).result === 0, '15 + 1 = 0（溢出丢掉最高位）');
ok(codes.every((c) => assemble(disassemble(c))[0][0] === c), '反汇编再汇编得到同一条机器码');

// ─── 课表 ───
ok(PART_START.join() === `0,${BASICS.length},${BASICS.length + FLOW.length}` && new Set(COURSE.map((c) => c.lesson.key)).size === COURSE.length, `${COURSE.length} 课，三段连续编号，key 不重复`);
let bad = [];
for (const { lesson: l } of COURSE) for (const s of [l.title, l.one ?? l.point, l.body]) { try { if (!s || dirty(refs(s).replace(/NULL/g, ''))) bad.push(l.key); } catch (e) { bad.push(e.message); } }
ok(!bad.length, `标题、结论、讲解齐全，课号引用都对得上 ${bad.join('；')}`);

// ─── 基础课：照着点，清单要全打勾；再乱点 400 下，画面不能出现坏数字 ───
const n = (k, c) => Array(c).fill(k);
const PLAY = {
  wire: ['a', 'a'], bits: ['b0', 'b1', 'b1', 'v=15'], gate: ['a', 'b', 'a', 'b', 'a'], half: ['b'], add: [...n('next', 4), 'a2', 'a3', ...n('next', 4)], sub: n('b+', 4),
  mux: ['s', 's=0'], clock: ['clk', 'we', 'clk', 'x+'], addr: ['A0', 'B1'], hand: ['pre0', 'clk', 'pre1', 'clk', 'pre2', 'clk'], instr: ['r2', 'i15'],
};
let seed = 7; const rnd = (m) => (seed = (seed * 48271) % 2147483647) % m;
bad = [];
for (const l of [...BASICS, ...FLOW]) {
  const s = l.init(), done = l.tries.map(([, f]) => !!f(s));
  const keys = PLAY[l.key] ?? l.cases.flatMap((_, i) => [`c${i}`, ...n('next', l.many ? 25 : 5)]);
  for (const k of keys) { l.on(k, s); if (dirty(l.view(s))) bad.push(`${l.key} 点 ${k} 后画面有坏数字`); l.tries.forEach(([, f], i) => { if (f(s)) done[i] = true; }); }
  if (done.includes(false)) bad.push(`${l.key} 清单做不完`);
  const r = l.init();
  for (let i = 0; i < 400; i++) {
    const v = l.view(r), ks = [...v.matchAll(/data-k="([^"]+)"/g)].map((m) => m[1]);
    if (dirty(v)) { bad.push(`${l.key} 乱点后画面有坏数字`); break; }
    l.on(ks[rnd(ks.length)], r);
  }
}
ok(!bad.length, `前 ${BASICS.length + FLOW.length} 课：清单都做得完，乱点 400 下画面正常 ${bad.join('；')}`);

// ─── 手动开机器和指令走出来的是同一个结果 ───
const hand = BASICS.find((l) => l.key === 'hand'), hs = hand.init();
PLAY.hand.forEach((k) => hand.on(k, hs));
const p = run(PROGRAM);
ok(hs.regs.slice(0, 4).join() === '0,3,1,4' && p.regs.slice(0, 5).join() === '0,3,1,4,3' && shown(p) === '4', '手动三趟 R3 = 4；五行程序 R3 = 4，屏幕打出 4');
const disp = FLOW.find((l) => l.key === 'disp');
ok(disp.cases.every((c) => `打出 ${shown(run(c.src, c.regs))}` === c.name), '屏幕那一课：每个按钮写的字和真打出来的一致');
bad = [];
for (const l of FLOW) for (const c of l.cases) { const g = assemble(c.src); for (let q = 1; q <= g.length * 5; q++) { const m = machineAt(g, c.regs, q), t = say(m.t, m.ph, l.many); if (m.line !== Math.floor((q - 1) / 5) || t.length !== 2 || dirty(t.join())) bad.push(`${l.key} 第 ${q} 步`); } }
ok(!bad.length, `每一步都有“发生了什么”和“为什么” ${bad.join('；')}`);

// ─── 三维电路板用的坐标（board() 的 geo）：一课之内走线的条数和位置不能变，数字都要有效 ───
bad = [];
for (const l of [hand, ...FLOW]) {
  const s = l.init(), shape = (g) => JSON.stringify([g.wires.map((w) => w.pts), g.chips.map((c) => [c.y, c.to]), g.H]), geo = () => (l.board ? l.board(s) : l.frame(s).b).geo, first = shape(geo());
  if (/null/.test(first)) bad.push(`${l.key} 有坏坐标`);
  for (const k of PLAY[l.key] ?? l.cases.flatMap((_, i) => [`c${i}`, ...n('next', l.many ? 25 : 5)])) { l.on(k, s); if (shape(geo()) !== first) { bad.push(`${l.key} 点 ${k} 后走线位置变了`); break; } }
}
ok(!bad.length, `三维电路板的坐标：每课从头到尾不变，没有坏数字 ${bad.join('；')}`);

// ─── 第三段 ───
bad = [];
for (const ch of CHAPTERS) if (ch.program) {
  try { const c = new CPU(); c.load(assemble(ch.program)); while (!c.halted) { const t = c.preview(); for (let k = 0; k < 5; k++) if (!describePhase(t, k) || !describeDetail(t, k)) throw new Error('讲解为空'); c.commit(t); } } catch (e) { bad.push(`${ch.key}：${e.message}`); }
}
ok(!bad.length, `原电路 ${CHAPTERS.length} 课：示例程序都能跑完，每一步都有讲解 ${bad.join('；')}`);
ok(shown(run(CHAPTERS.find((c) => c.key === 'ascii').program)) === 'HI!', '“显示”那一课的示例程序打出 HI!');

if (fail) { console.log(`\n${fail} 项不通过`); process.exit(1); }
console.log('\n全部通过');
