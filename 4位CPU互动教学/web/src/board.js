// 竖着排的小机器：第 10～15 课的主图，也是前面各课“它装在哪里”的小地图。
// 从上往下 = 指令 → 盒子 → 计算器 → 岔路口 → 存回盒子；右边一列是控制（领班，或者第 10 课里你自己）。
// 画面只由传进来的 v 决定，不存状态。返回的 geo 是各零件的坐标，三维电路板照着它摆。
import { C, T, R, L } from './draw.js';
import { bits, hex } from './core.js';

const CELL = 22.5, fieldOf = (b) => (b >= 12 ? 'op' : b >= 8 && b <= 10 ? 'D' : b >= 4 && b <= 6 ? 'A' : b <= 2 ? 'B' : 'none');
export const SRC = ['数字', '计算结果', '复制数1', '复制数1'];

/* v = {
     show: { prog, instr, screen }, prog: [{ code, text, cn }], pc,
     code, A, B, D, data, a, b, op, r, rss, we, dwe,  use: { A, B, D, alu, data, disp, copy },
     regs, wrote（第⑤步刚存进去）, screen（屏幕上的字）,
     ph: -1 还没开始 / 0～4 五小步 / 9 全部接通（手动）, focus: 只突出某个零件, hand: 手动模式
   } */
export function board(v) {
  const { show = {}, ph = 9, use = {}, focus = null, hand = false } = v;
  const live = ph === 9, tokens = [];
  let o = '', y = 4;
  const at = (p) => live || ph >= p;
  // 一根数据线：在第 phases 步用到
  const col = (used, phases) => (focus ? C.off : live ? (used ? C.on : C.off)
    : used && phases.includes(ph) ? C.on : used && ph > Math.min(...phases) ? C.done : C.faint);
  const line = (pts, used, phases, val) => {
    const s = col(used, phases);
    if (used && phases.includes(ph) && val !== undefined && !focus) tokens.push({ pts, val: String(val) });
    return L(pts, { s, w: s === C.on ? 4 : 2.5, arrow: 1 });
  };
  // 线先记下来，最后统一画在零件下面；没用到的先画，免得灰线盖住共用同一段的橙线
  const wires = [], raw = [], chips = [];       // raw / chips：同一批坐标原样交给三维电路板（three/machine.js），两边不会对不上
  const W = (name, used, pts, phases, val) => {
    raw.push({ name, used: !!used, pts, val, hot: !!used && (live || phases.includes(ph)), past: !!used && !live && ph > Math.min(...phases) });
    wires.push([used ? 1 : 0, part(name, used, line(pts, used, phases, val))]);
  };
  const part = (name, used, body) => `<g opacity="${focus ? (focus === name ? 1 : 0.25) : used || live || ph < 1 ? 1 : 0.3}">${body}</g>`;
  const edge = (hot) => (hot ? C.on : '#8a949e');
  const late = (hot) => (hot ? 'late' : '');

  // ── 程序和书签 ──
  if (show.prog) {
    const n = v.prog.length, h = 28 + n * 22;
    let g = R(8, y, 384, h, { s: edge(ph === 0), sw: ph === 0 ? 3 : 1.5 }) + T(18, y + 14, '程序（一行一条指令）', { a: 'start', z: 13, b: 1 });
    v.prog.forEach((p, i) => {
      const yy = y + 36 + i * 22, cur = i === v.pc;
      if (cur) g += R(12, yy - 11, 376, 22, { f: '#fff1e6', r: 3 }) + `<polygon points="16,${yy - 6} 28,${yy} 16,${yy + 6}" fill="${C.on}"/>`;
      g += T(42, yy, i, { z: 13, m: 1, f: C.muted });
      ['op', 'D', 'A', 'B'].forEach((k, j) => { g += T(62 + j * 10, yy, hex((p.code >> (12 - 4 * j)) & 15), { z: 14, m: 1, b: 1, f: C[k] }); });
      g += T(114, yy, p.text, { a: 'start', z: 13, m: 1, f: cur ? C.ink : C.muted }) + T(382, yy, p.cn, { a: 'end', z: 13, f: cur ? C.ink : C.muted });
    });
    o += part('prog', true, g);
    y += h;
    W('prog', true, [[200, y], [200, y + 16]], [0]);
    y += 20;
  }

  // ── 指令的 16 格 ──
  let cy = 0;
  if (show.instr) {
    cy = y + 9;
    let g = '';
    const lit = at(0) && v.code !== undefined;
    for (let i = 0; i < 16; i++) {
      const b = 15 - i, x = 8 + i * CELL;
      g += R(x, cy, CELL - 1.5, 28, { f: lit ? C[fieldOf(b)] : '#eef1f4', r: 3 });
      if (lit) g += T(x + CELL / 2 - 1, cy + 15, (v.code >> b) & 1, { z: 15, m: 1, b: 1, f: '#fff' });
    }
    [['做什么', 'op'], ['存到几号', 'D'], ['数1 几号', 'A'], ['数2 几号/数字', 'B']].forEach(([s, k], j) => { g += T(8 + (j * 4 + 2) * CELL, cy + 38, s, { z: 12, f: C[k] }); });
    o += part('instr', true, g);
    y = cy + 46;
  } else if (hand) {
    o += R(196, y, 96, 24, { s: use.data ? C.on : '#8a949e' }) + T(244, y + 13, `数字 ${v.data}`, { z: 13, b: 1 });
    y += 24;
  }

  // ── 各块的位置 ──
  const fy = y + (show.instr ? 26 : hand ? 16 : 6), fh = 138;      // 盒子外框
  const dy = fy + 74;                                            // 盖子
  const yb = fy + fh + 12, ay = yb + 22, ah = 56;                 // 计算器
  const my = ay + ah + 24, mh = 50, oy = my + mh + 14;             // 岔路口
  const sy = oy + 16, sh = 40;                                    // 屏幕
  const H = show.screen ? sy + sh + 6 : oy + 8;

  // ── 指令分出去的线 ──
  if (show.instr) {
    const lane = fy - 12, bx = 8 + 14 * CELL;
    W('ctrl', true, [[8 + 2 * CELL, cy], [8 + 2 * CELL, cy - 6], [386, cy - 6], [386, fy]], [1]);
    W('boxes', use.D, [[8 + 6.5 * CELL, y], [8 + 6.5 * CELL, fy]], [4]);
    W('boxes', use.A, [[8 + 10.5 * CELL, y], [8 + 10.5 * CELL, fy]], [2]);
    W('boxes', use.B, [[bx, y], [bx, lane], [279, lane], [279, fy + 34], [264, fy + 34]], [2]);
    W('fork', use.data, [[bx, y], [bx, lane], [279, lane], [279, my - 12], [236, my - 12], [236, my]], [2, 4], v.data);
  } else {
    W('fork', use.data, [[279, hand ? y : fy], [279, my - 12], [236, my - 12], [236, my]], [2, 4], v.data);
  }
  if (use.data && at(2)) o += T(256, my - 21, v.data, { a: 'middle', z: 15, b: 1, f: C.ink });

  // ── 8 个盒子 ──
  {
    const hot = (ph === 2 && (use.A || use.B)) || (ph === 4 && use.D);
    let g = R(34, fy, 230, fh, { f: '#fbfcfd', s: edge(hot), sw: hot ? 3 : 1.5 }) + T(42, fy + 12, '8 个盒子（寄存器）', { a: 'start', z: 12.5, b: 1 });
    for (let i = 0; i < 8; i++) {
      const x = 40 + (i % 4) * 55.5, yy = fy + 32 + (i >> 2) * 54, w = 52;
      const tags = [];
      if (use.A && at(2) && i === v.A) tags.push(['数1', C.A]);
      if (use.B && at(2) && i === v.B) tags.push(['数2', C.B]);
      if (use.D && at(4) && i === v.D) tags.push([v.wrote ? '存好' : '存这', C.D]);
      const c = tags.length ? tags[tags.length - 1][1] : '#c5ccd5', fresh = v.wrote && i === v.D && use.D;
      g += R(x, yy, w, 42, { f: fresh ? '#e7f5ff' : '#fff', s: c, sw: tags.length ? 2.5 : 1.2 });
      g += T(x + 5, yy + 14, `R${i}`, { a: 'start', z: 12, f: C.muted });
      g += T(x + 35, yy + 14, v.regs[i], { z: 18, b: 1, f: fresh ? C.D : C.ink, cls: late(fresh && ph === 4) });
      g += T(x + w / 2, yy + 32, bits(v.regs[i]), { z: 12, m: 1, f: C.muted });
      tags.forEach(([s, k], j) => { const tx = x + w - 2 - (tags.length - j) * 29; g += R(tx, yy - 9, 28, 14, { f: k, r: 3 }) + T(tx + 14, yy - 1.5, s, { z: 11, b: 1, f: '#fff' }); });
    }
    o += part('boxes', use.A || use.B || use.D, g);
  }

  // ── 数1、数2 → 计算器 ──
  const n1 = [106, fy + fh], n2 = [194, fy + fh];
  if (show.screen) {
    W('screen', use.disp, [n1, [106, yb], [46, yb], [38, yb + 8], [38, sy]], [4], v.a);
    W('screen', use.disp, [n2, [194, yb], [267, yb], [267, sy]], [4], v.b);
  }
  W('fork', use.copy, [n1, [106, yb], [62, yb], [62, my]], [2, 4], v.a);
  W('calc', use.alu, [n1, [106, ay]], [2, 3], v.a);
  W('calc', use.alu, [n2, [194, ay]], [2, 3], v.b);
  W('calc', use.alu, [[150, ay + ah], [150, my]], [3, 4], v.r);
  if (at(2) && use.A) o += T(113, yb - 1, v.a, { a: 'start', z: 15, b: 1, cls: late(ph === 2) });
  if (at(2) && use.B) o += T(187, yb - 1, v.b, { a: 'end', z: 15, b: 1, cls: late(ph === 2) });
  {
    const hot = ph === 3 && use.alu;
    let g = `<polygon points="84,${ay} 138,${ay} 150,${ay + 12} 162,${ay} 216,${ay} 184,${ay + ah} 116,${ay + ah}" fill="#fff" stroke="${edge(hot)}" stroke-width="${hot ? 3 : 1.5}" stroke-linejoin="round"/>`;
    const done = use.alu && at(3);
    g += T(150, ay + 22, done ? `${v.a} ${v.sign} ${v.b}` : '计算器', { z: 13, b: 1 });
    g += T(150, ay + 41, done ? `= ${v.r}` : '（ALU）', { z: done ? 17 : 12, b: done, f: done ? C.on : C.muted, cls: late(hot) });
    o += part('calc', use.alu, g);
  }

  // ── 岔路口 ──
  {
    const hot = ph === 4 && use.D, ex = [236, 150, 62, 62][v.rss ?? 1], open = use.D && at(4);
    let g = `<polygon points="42,${my} 258,${my} 196,${my + mh} 104,${my + mh}" fill="#fff" stroke="${edge(hot)}" stroke-width="${hot ? 3 : 1.5}" stroke-linejoin="round"/>`;
    [[74, '复制', 2], [150, '计算结果', 1], [226, '数字', 0]].forEach(([x, s, k]) => { const sel = open && k === (v.rss === 3 ? 2 : v.rss); g += T(x, my + 12, s, { z: 12, b: sel, f: sel ? C.on : C.muted }); });
    if (open) g += L([[ex === 236 ? 218 : ex === 62 ? 82 : 150, my + 22], [150, my + mh - 2]], { s: C.on, w: 5 });
    g += T(82, my + 39, '岔路口', { a: 'end', z: 12.5, b: 1 });
    const out = [[150, my + mh], [150, oy], [12, oy], [12, dy], [33, dy]];
    // 盖子：开着 = 横杆让开，盖着 = 横杆拦住
    const shut = !(v.we && at(1));
    W('fork', use.D, out, [4], v.w);
    g += T(17, dy - 36, '盖子', { z: 12, b: 1 })
      + (shut ? L([[23, dy - 11], [23, dy + 11]], { s: '#495057', w: 5 }) : L([[23, dy - 11], [30, dy - 25]], { s: C.ok, w: 5 }));
    if (open) g += T(160, oy - 1, `要存的数 ${v.w}`, { a: 'start', z: 13, b: 1 });
    o += part('fork', use.D, g);
  }

  // ── 屏幕 ──
  if (show.screen) {
    const hot = ph === 4 && use.disp;
    o += part('screen', use.disp || !!v.screen, R(20, sy, 256, sh, { f: '#1f2a24', s: edge(hot), sw: hot ? 3 : 1.5 }) + T(30, sy + 21, '屏幕', { a: 'start', z: 12, f: '#9fb3a6' })
      + T(150, sy + 21, (v.screen || '') + '▌', { z: 20, m: 1, b: 1, f: '#8ce99a', cls: late(hot) }));
  }

  // ── 控制（领班） ──
  {
    const bot = show.screen ? sy + sh : my + mh;
    let g = R(296, fy, 96, bot - fy, { f: '#fff8f0', s: edge(ph === 1), sw: ph === 1 ? 3 : 1.5 });
    g += T(344, fy + 13, hand ? '你来拨开关' : '领班', { z: 13, b: 1 }) + (hand ? '' : T(344, fy + 28, '（译码器）', { z: 12, f: C.muted }));
    const know = at(1) && !focus;
    const chip = (yy, q, val, on, to) => {
      const s = know && on ? C.on : C.off;
      chips.push({ y: yy, to, q, val: know ? val : '…', on: !!(know && on) });
      return L([[302, yy], [to, yy]], { s, w: 2, dash: '4 4' }) + R(302, yy - 19, 84, 38, { s, sw: 2 })
        + T(344, yy - 9, q, { z: 12, f: C.muted }) + T(344, yy + 8, know ? val : '…', { z: 14, b: 1, f: know && on ? C.on : C.muted, cls: late(ph === 1) });
    };
    g += chip(dy, '盖子开？', v.we ? '开' : '关', v.we, 265);
    g += chip(ay + 28, '算哪种？', use.alu ? v.op : '不用', use.alu, 202);
    g += chip(my + 25, '哪路通过？', v.we ? SRC[v.rss] : '不用', v.we, 230);
    if (show.screen) g += chip(sy + 20, '上屏幕？', v.dwe ? '写' : '不写', v.dwe, 277);
    o += part('ctrl', true, g);
  }
  return { svg: `<svg viewBox="0 0 400 ${H}" class="board" role="img" aria-label="小机器的数据通路图">${wires.sort((p, q) => p[0] - q[0]).map((w) => w[1]).join('')}${o}<g class="tokens"></g></svg>`, tokens, H, v,
    geo: { H, progH: show.prog ? 28 + v.prog.length * 22 : 0, cy, fy, fh, dy, yb, ay, ah, my, mh, oy, sy, sh, bot: show.screen ? sy + sh : my + mh, wires: raw, chips } };
}

// 各课末尾的小地图：只突出一个零件
export function placeMap(name) {
  const instr = name === 'instr' || name === 'prog';
  return board({ show: { instr, prog: name === 'prog', screen: name === 'screen' }, prog: [], ph: -1, focus: name, regs: Array(8).fill(0), rss: 1 }).svg;
}
