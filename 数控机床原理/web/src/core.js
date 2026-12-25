// 唯一的数字来源：机床尺寸、G 代码解释器、切削网格、误差估算、颤振仿真、五轴反解、换刀时序。浏览器和 Node 通用
export const M = {
  lead: 10,            // 丝杠导程 mm/圈
  enc: 10000,          // 编码器每圈计数
  rapid: 24000,        // 快移 mm/min
  stock: { w: 150, d: 100, h: 45 },      // 毛坯，顶面中心是工件零点
  jaw: { top: -26, w: 170, t: 34 },      // 虎钳口：顶面比毛坯顶面低 26 mm，夹在前后两侧
  hair: 70,            // 一根头发 µm
  stiff: { lo: 26.6, hi: 41.87, use: 33 }, // 主轴端刚度 N/µm（论文实测范围，演示取中间值）
  alpha: 11,           // 铸铁热胀 µm/(m·℃)
  spindleL: 0.35,      // 主轴箱受热的一段 m
};
export const TOOLS = {
  1: { n: 1, cn: '面铣刀', use: '一次刮一大片，把顶面刮平', d: 63, len: 95 },
  2: { n: 2, cn: '立铣刀', use: '侧面和底面都能切，铣轮廓、挖坑', d: 12, len: 125 },
  3: { n: 3, cn: '钻头', use: '只往下扎，打孔', d: 9, len: 130 },
};

// ---------- 加工程序 ----------
const R = 10, HX = 70, HY = 45, TR = 6;      // 成品外形半宽 / 半深 / 圆角，立铣刀半径
export const PART = { HX, HY, R, depth: 15, top: -1, pocketR: 26, pocketD: 10, holes: [[-54, -31], [54, -31], [54, 31], [-54, 31]], holeR: 4.5, holeD: 22 };
export function program(bug = '') {
  const o = [], P = (code, say) => o.push({ code, say });
  P('T1 M6', '换上 1 号刀：面铣刀。');
  P('S3000 M3', '主轴正转，每分钟 3000 圈。');
  P('G0 X-110 Y-22', 'G0 是空走，越快越好。先到毛坯左边外面。');
  P('G0 Z5', '快速下到离顶面 5 mm。');
  P('G1 Z-1 F2000', 'G1 是切着走，要按给定速度。刀尖到 -1：比毛坯顶面低 1 mm。');
  P('G1 X110 F1500', '横着刮过去，前半边平了。');
  P('G0 Y22', '挪到后半边。');
  P('G1 X-110', '再刮回来，整个顶面都平了。');
  P('G0 Z60', '抬刀。');
  P('T2 M6', '换 2 号刀：立铣刀，直径 12。');
  P('S8000 M3', '细刀要转得快，8000 转。');
  P(`G0 X${-HX - TR - 14} Y${-HY - TR}`, '到外形的左前角外面。刀有粗细，所以刀心要比轮廓多让出 6 mm。');
  P('G0 Z5', '下到安全高度。');
  const z = bug === 'depth' ? -40 : -15;
  P(`G1 Z${z} F2000`, bug === 'depth' ? '这里本该是 Z-15，写成了 Z-40。机床不会怀疑你，照走。' : '下到 -15，准备切外形。');
  const X = HX + TR, Y = HY + TR, r = R + TR;
  P(`G1 X${X - r} F900`, '沿前边切一条直线。');
  P(`G3 X${X} Y${-Y + r} R${r}`, 'G3 是逆时针走圆弧，切出圆角。');
  P(`G1 Y${Y - r}`, '切右边。');
  P(`G3 X${X - r} Y${Y} R${r}`, '圆角。');
  P(`G1 X${-X + r}`, '切后边。');
  P(`G3 X${-X} Y${Y - r} R${r}`, '圆角。');
  P(`G1 Y${-Y + r}`, '切左边。');
  P(`G3 X${-X + r} Y${-Y} R${r}`, '最后一个圆角，外形闭合。');
  P('G0 Z5', '抬刀，准备去中间挖坑。');
  P('G0 X0 Y0', '走到正中间。');
  for (const d of [-6, -11]) {
    P(`G1 Z${d} F400`, `慢慢扎到 ${d}。一次吃太深刀会断，所以分两层挖。`);
    for (const q of [9, 18, 20]) { P(`G1 X${q} F900`, q === 20 ? '最后一圈，多切 2 mm，把坑壁修光。' : '往外挪一点。'); P(`G3 X${q} Y0 I${-q} J0`, `绕中心走一整圈，坑变大了。`); }
    if (d === -6) P('G1 X0', '回到中心，再往下一层。');
  }
  if (bug !== 'lift') P('G0 Z60', '挖完，先抬刀。');
  if (bug === 'lift') P(`G0 X${PART.holes[2][0] + 40} Y${PART.holes[2][1]}`, '上一行漏了抬刀。刀还插在坑里，就全速横着冲出去了。');
  P('G0 Z60', '抬到高处。');
  P('T3 M6', '换 3 号刀：钻头。');
  P('S3500 M3', '3500 转。');
  PART.holes.forEach(([x, y], i) => {
    P(`G0 X${x} Y${y}`, `去第 ${i + 1} 个孔的正上方。`);
    if (!i) P('G0 Z4', '下到离工件几毫米。');
    P('G1 Z-22 F350', '往下钻。');
    P('G0 Z4', '退出来。');
  });
  P('G0 Z60', '抬刀。');
  P('M5', '主轴停。');
  P('G0 X0 Y0', '桌子回到中间。');
  P('M30', '程序结束，开门取件。');
  return o;
}

// ---------- 解释器：文字 → 一段段运动 ----------
export const CHANGE_T = 5;
export function interpret(lines, start = { x: 0, y: 0, z: 60, tool: 2 }) {
  let { x, y, z, tool } = start, f = 1000, s = 0, on = false, g = 0, t = 0; const segs = [];
  lines.forEach((ln, i) => {
    const w = {}; for (const m of ln.code.matchAll(/([A-Z])(-?[\d.]+)/g)) (w[m[1]] ??= []).push(+m[2]);
    const has = (k, v) => w[k]?.includes(v);
    if (w.F) f = w.F[0]; if (w.S) s = w.S[0];
    if (has('M', 3)) on = true; if (has('M', 5) || has('M', 30)) on = false;
    if (w.G) g = w.G[0];
    const base = { line: i, t0: t, tool, s, on };
    if (has('M', 6)) { on = false; const from = tool; tool = w.T[0]; segs.push({ ...base, kind: 'change', from, tool, on: false, a: [x, y, z], b: [x, y, z], dur: CHANGE_T }); t += CHANGE_T; return; }
    if (w.X || w.Y || w.Z) {
      const a = [x, y, z], b = [w.X?.[0] ?? x, w.Y?.[0] ?? y, w.Z?.[0] ?? z], v = (g === 0 ? M.rapid : f) / 60;
      let sg;
      if (g >= 2) {
        let cx, cy; const dir = g === 3 ? 1 : -1;
        if (w.I || w.J) { cx = x + (w.I?.[0] || 0); cy = y + (w.J?.[0] || 0); }
        else { const r = w.R[0], dx = b[0] - x, dy = b[1] - y, q = Math.hypot(dx, dy), h = Math.sqrt(Math.max(0, r * r - q * q / 4)) * dir; cx = x + dx / 2 - dy / q * h; cy = y + dy / 2 + dx / q * h; }
        const r = Math.hypot(x - cx, y - cy), a0 = Math.atan2(y - cy, x - cx); let da = (Math.atan2(b[1] - cy, b[0] - cx) - a0) * dir;
        while (da <= 1e-6) da += Math.PI * 2;
        sg = { kind: 'arc', cx, cy, r, a0, da: da * dir, len: r * da };
      } else sg = { kind: 'line', len: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) };
      const dur = Math.max(g === 0 ? .25 : .08, sg.len / v);
      segs.push({ ...base, ...sg, g, f, a, b, dur }); t += dur; [x, y, z] = b; return;
    }
    segs.push({ ...base, kind: 'wait', on, a: [x, y, z], b: [x, y, z], dur: .6 }); t += .6;
  });
  return { segs, total: t };
}
export function at(sg, u) {
  if (sg.kind === 'arc') { const q = sg.a0 + sg.da * u; return [sg.cx + sg.r * Math.cos(q), sg.cy + sg.r * Math.sin(q), sg.a[2] + (sg.b[2] - sg.a[2]) * u]; }
  return sg.a.map((v, i) => v + (sg.b[i] - v) * u);
}
export function find(segs, t) { let l = 0, h = segs.length - 1; while (l < h) { const m = (l + h + 1) >> 1; if (segs[m].t0 <= t) l = m; else h = m - 1; } return l; }

// ---------- 切削：毛坯是一张高度网格，刀走过的地方取更低值 ----------
export function targetZ(x, y) {
  const { w, d } = M.stock; if (Math.abs(x) > w / 2 || Math.abs(y) > d / 2) return -Infinity;
  for (const [a, b] of PART.holes) if (Math.hypot(x - a, y - b) <= PART.holeR) return -PART.holeD;
  if (Math.hypot(x, y) <= PART.pocketR) return -PART.pocketD - 1;
  const qx = Math.abs(x) - (HX - R), qy = Math.abs(y) - (HY - R), out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - R;
  return out <= 0 ? PART.top : -PART.depth;
}
export class Stock {
  constructor(step = .5) {
    const { w, d } = M.stock; this.step = step; this.nx = Math.round(w / step) + 1; this.ny = Math.round(d / step) + 1;
    this.h = new Float32Array(this.nx * this.ny); this.tgt = new Float32Array(this.nx * this.ny);
    if (Stock.memo?.step === step) { this.tgt = Stock.memo.tgt; this.reset(); return; }
    // 目标往外让一格，网格取整不算切多
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) { let m = Infinity; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { const v = targetZ(i * step - w / 2 + a * step, j * step - d / 2 + b * step); if (v > -1e9) m = Math.min(m, v); } this.tgt[j * this.nx + i] = m; }
    Stock.memo = { step, tgt: this.tgt };
    this.reset();
  }
  reset() { this.h.fill(0); this.over = 0; this.removed = 0; this.dirty = [0, this.ny - 1]; }
  // 沿一小段从 p 到 q 切；返回这次切掉的体积 mm³
  cut(p, q, r) {
    r -= .06; // 刀边正好压在网格线上时会时切时不切，让一点点
    const { w, d } = M.stock, s = this.step, len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(len / Math.max(s, r * .12))); let vol = 0;
    for (let k = 0; k <= n; k++) {
      const u = k / n, z = p[2] + (q[2] - p[2]) * u; if (z >= 0) continue;
      const x = p[0] + (q[0] - p[0]) * u + w / 2, y = p[1] + (q[1] - p[1]) * u + d / 2;
      const j0 = Math.max(0, Math.ceil((y - r) / s)), j1 = Math.min(this.ny - 1, Math.floor((y + r) / s)); if (j0 > j1) continue;
      for (let j = j0; j <= j1; j++) {
        const dy = j * s - y, hx = Math.sqrt(Math.max(0, r * r - dy * dy)), i0 = Math.max(0, Math.ceil((x - hx) / s)), i1 = Math.min(this.nx - 1, Math.floor((x + hx) / s));
        for (let i = i0; i <= i1; i++) { const o = j * this.nx + i; if (this.h[o] > z) { vol += (this.h[o] - z) * s * s; if (z < this.tgt[o] - .01 && this.h[o] >= this.tgt[o] - .01) this.over++; this.h[o] = z; } }
      }
      this.dirty = this.dirty ? [Math.min(this.dirty[0], j0), Math.max(this.dirty[1], j1)] : [j0, j1];
    }
    this.removed += vol; return vol;
  }
}
// 刀（圆柱）碰没碰到虎钳口
export function hitsJaw(p, r) {
  const { jaw, stock } = M; if (p[2] >= jaw.top || Math.abs(p[0]) > jaw.w / 2 + r) return false;
  const y = Math.abs(p[1]); return y + r > stock.d / 2 && y - r < stock.d / 2 + jaw.t;
}
// 把一段程序从 t0 跑到 t1（可跨多段），边走边切；撞上就停在撞的时刻
export function advance(run, stock, t0, t1) {
  let k = find(run.segs, t0), hit = null, vol = 0;
  for (; k < run.segs.length && run.segs[k].t0 < t1; k++) {
    const g = run.segs[k]; if (g.kind === 'change' || g.kind === 'wait') continue;
    const u0 = Math.max(0, (t0 - g.t0) / g.dur), u1 = Math.min(1, (t1 - g.t0) / g.dur); if (u1 <= u0) continue;
    const r = TOOLS[g.tool].d / 2, n = Math.max(1, Math.ceil(g.len * (u1 - u0) / 2)); let p = at(g, u0);
    for (let i = 1; i <= n; i++) {
      const u = u0 + (u1 - u0) * i / n, q = at(g, u);
      if (hitsJaw(q, r)) { hit = { t: g.t0 + g.dur * u, line: g.line, p: q }; return { hit, vol }; }
      vol += stock.cut(p, q, r); p = q;
    }
  }
  return { hit, vol };
}

// ---------- 误差 ----------
export const bendUm = (N, k = M.stiff.use) => N / k;
export const heatUm = (dT, L = M.spindleL) => M.alpha * L * dT;
// 颤振：刀是弹簧上的一块铁，这一圈切多厚 = 该切的厚度 + 上一圈留下的波纹 - 现在的位移
export function chatter(depth, turns = 14) {
  const f = 400, w = 2 * Math.PI * f, z = .04, k = 9e6, Kc = 7e8, T = 1 / 130, dt = T / 400, h0 = 8e-5; // 400 Hz，刚度 9 N/µm，每 1/130 秒来一刀
  const n = Math.round(T / dt), rows = []; let prev = new Float64Array(n), x = 0, v = 0, burst = false; const b = depth * 1e-3, F0 = Kc * b * h0 / k;
  x = 0;
  for (let r = 0; r < turns; r++) {
    const cur = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const h = Math.max(0, h0 + prev[i] - x), a = (Kc * b * h / k - x) * w * w - 2 * z * w * v; v += a * dt; x += v * dt; cur[i] = x;
    }
    rows.push(Float64Array.from(cur, (q) => (q - F0) * 1e6)); prev = cur;
  }
  const amp = rows.map((q) => { let a = Infinity, c = -Infinity; for (const e of q) { a = Math.min(a, e); c = Math.max(c, e); } return (c - a) / 2; });
  return { rows, amp, grows: amp.at(-1) > amp[3] * 1.05 };
}

// ---------- 五轴：叶轮，叶片是扭着的直纹面 ----------
export const IMP = { n: 7, s0: 0, r0: 20, r1: 66, h0: 62, h1: 14, thick: 2.4, toolR: 3 };
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
// 轮毂母线和叶高方向，s = 0 顶上进口，1 外缘出口；坐标 z 向上，单位 mm，原点在叶轮底面中心
export function hub(s) { const q = s * Math.PI / 2; return { r: IMP.r0 + (IMP.r1 - IMP.r0) * (1 - Math.cos(q)), z: IMP.h1 + (IMP.h0 - IMP.h1) * (1 - Math.sin(q)) }; }
export const wrapA = (s) => -.95 * s + .25 * s * s;
export function blade(s, t, ang) {        // t = 离轮毂的高度 mm，ang = 第几片的角度
  const e = 1e-3, a = hub(Math.max(0, s - e)), b = hub(Math.min(1, s + e)), tr = b.r - a.r, tz = b.z - a.z, l = Math.hypot(tr, tz);
  const nr = -tz / l, nz = tr / l, lean = .5 * (1 - .4 * s), c = Math.cos(lean), sn = Math.sin(lean), h = hub(s), f = ang + wrapA(s), cf = Math.cos(f), sf = Math.sin(f);
  const d = [nr * c * cf - sn * sf, nr * c * sf + sn * cf, nz * c];
  return { p: [h.r * cf + d[0] * t, h.r * sf + d[1] * t, h.z + d[2] * t], d: norm(d) };
}
export const spanH = (s) => 26 - 12 * s;
export function five(s, k = 0, tilt = true) {   // 第 k 条流道中间，刀尖贴轮毂
  const ang = (k + .5) / IMP.n * Math.PI * 2, b = blade(s, 1.5, ang), d = tilt ? b.d : [0, 0, 1];
  const A = Math.acos(Math.min(1, Math.max(-1, d[2]))), C = tilt ? Math.atan2(-d[0], d[1]) : 0;  // 先绕 Z 转 -C，再绕 X 翻 A（顶面朝操作者翻），刀轴方向就竖直了
  return { p: b.p, d, A, C, ang };
}
export const toMachine = ([x, y, z], A, C) => { const c = Math.cos(-C), s = Math.sin(-C), x1 = x * c - y * s, y1 = x * s + y * c, ca = Math.cos(A), sa = Math.sin(A); return [x1, y1 * ca - z * sa, y1 * sa + z * ca]; };
let cloud; // 叶片采样点
export function bladeGap(p, d) {   // 刀轴离最近叶片中面有多远
  if (!cloud) { cloud = []; for (let k = 0; k < IMP.n; k++) for (let i = 0; i <= 40; i++) for (let j = 0; j <= 14; j++) cloud.push(blade(i / 40, spanH(i / 40) * j / 14, k / IMP.n * Math.PI * 2).p); }
  let m = Infinity; for (const c of cloud) { const v = c.map((q, i) => q - p[i]), a = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; if (a < 0) continue; m = Math.min(m, Math.hypot(v[0] - a * d[0], v[1] - a * d[1], v[2] - a * d[2])); }
  return m;
}

// ---------- 换刀（斗笠式刀库）：信号和动作，单位秒 ----------
// on / off 是输出，okXxx 是到位信号。bug = 不等「已松刀」就抬主轴
export function changeSeq(bug = false) {
  const steps = [
    ['stop', '主轴停转，转到固定角度', 0, .7], ['in', '刀库伸过来，抓住旧刀', .7, 1.4], ['unclamp', '松开夹刀的爪子', 1.4, 1.9],
    ['up', '主轴抬高，刀留在刀库里', bug ? 1.5 : 1.9, bug ? 2.0 : 2.4], ['index', '刀库转，新刀对准主轴', 2.4, 3.2], ['down', '主轴落下，套住新刀', 3.2, 3.7], ['clamp', '爪子拉紧新刀', 3.7, 4.2], ['out', '刀库退回去', 4.2, 5]];
  return steps.map(([id, cn, a, b]) => ({ id, cn, a, b }));
}
const ramp = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export function changeAt(t, bug = false) {
  const q = Object.fromEntries(changeSeq(bug).map((s) => [s.id, s])), r = (id) => ramp(t, q[id].a, q[id].b);
  const crash = bug && t >= q.up.a + .08;
  if (crash) t = q.up.a + .08;
  const g = (id) => ramp(t, q[id].a, q[id].b);
  return { mag: g('in') - g('out'), open: g('unclamp') - g('clamp'), up: g('up') - g('down'), index: g('index'), swapped: t >= q.index.b, held: t < q.unclamp.b || t >= q.clamp.b, crash, t };
}
export const SIG = [['主轴停稳', 'stop', 0], ['刀库到位', 'in', 'out'], ['已松刀', 'unclamp', 'clamp'], ['主轴在高位', 'up', 'down'], ['新刀对准', 'index', 0], ['已夹紧', 'clamp', 'unclamp']];
export function sigLevel(id, off, t, bug) { const q = Object.fromEntries(changeSeq(bug).map((s) => [s.id, s])); if (id === 'clamp') return t < q.unclamp.a || t >= q.clamp.b; return t >= q[id].b && !(off && t >= q[off].a); }
