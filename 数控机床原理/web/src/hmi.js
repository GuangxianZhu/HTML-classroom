// 五轴机床的操作面板：按键、联锁、开机到关机的 11 段流程。只有逻辑，不碰页面和三维；浏览器和 Node 通用
import { IMP, blade, spanH, bladeGap, changeAt, CHANGE_T } from './core.js';

const TAU = Math.PI * 2, D = Math.PI / 180, ease = (u) => u * u * (3 - 2 * u), mix = (a, b, u) => a + (b - a) * u;
export const PIV = 1075, SEAT = -60;             // 摇篮转轴离地高度；转盘面在转轴下面 60 mm
export const LEN = { ball: 146, probe: 172 };    // 主轴端面到刀尖
export const TOPZ = 63, RIM = 68, SETTER = { x: -400, y: 0, top: 1060 }; // 毛坯高、底盘半径、对刀仪位置
export const HOMEP = { x: 0, y: 170, n: 1400, a: 0, c: 0 }; // 回零后的位置；n = 主轴端面离地高度
const START = { x: -150, y: 40, n: 1300, a: 25 * D, c: 40 * D }, HI = 1400;
// 工件上的一点 → 机床要走到哪；反过来，刀尖现在压在工件上的哪一点
export function toPos(p, a, c, len) { const cc = Math.cos(c), sc = Math.sin(c), x = p[0] * cc + p[1] * sc, y = -p[0] * sc + p[1] * cc, z = p[2] + SEAT, ca = Math.cos(a), sa = Math.sin(a); return { x, y: y * ca - z * sa, n: PIV + y * sa + z * ca + len, a, c }; }
export function tipInPart(q, len) { const h = q.n - len - PIV, ca = Math.cos(q.a), sa = Math.sin(q.a), y = q.y * ca + h * sa, z = -q.y * sa + h * ca - SEAT, cc = Math.cos(q.c), sc = Math.sin(q.c); return [q.x * cc - y * sc, q.x * sc + y * cc, z]; }

// ---------- 刀路：七条流道，每条 3 层 × 11 刀。坐标是（第几条流道 + 横向比例，沿流道 s，离轮毂高度 t）----------
const NS = 20, NP = 11, LAY = [2 / 3, 1 / 3, 0], KEEP = 4.45; // 刀轴离叶片中面至少 4.45 mm（刀半径 3 + 半片叶厚 1.2 + 余量）
let side; // 每个 s 处，刀能靠到多边上
export function sides() {
  if (side) return side; side = [];
  const gap = (s, w) => { const b = blade(s, .4, w / IMP.n * TAU); return bladeGap(b.p, b.d); };
  for (let i = 0; i <= NS; i++) { const s = i / NS, find = (out) => { let a = .5, b = out; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; gap(s, m) >= KEEP ? a = m : b = m; } return a; }; side.push([find(0), find(1)]); }
  return side;
}
const sideAt = (s) => { const L = sides(), q = Math.min(NS - 1e-6, Math.max(0, s * NS)), i = q | 0, u = q - i; return [mix(L[i][0], L[i + 1][0], u), mix(L[i][1], L[i + 1][1], u)]; };
export function pose5(kp, s, t) { const b = blade(s, t, kp / IMP.n * TAU), d = b.d, a = Math.acos(Math.max(-1, Math.min(1, d[2]))); let c = Math.atan2(-d[0], d[1]); const c0 = kp / IMP.n * TAU - 2.2; while (c - c0 > Math.PI) c -= TAU; while (c - c0 < -Math.PI) c += TAU; return { p: b.p, d, a, c }; }
let path;
export function cutPath() {
  if (path) return path; const K = [], add = (k, w, s, t, cut) => K.push({ kp: k + w, k, w, s, t, cut });
  for (let k = 0; k < IMP.n; k++) {
    add(k, sideAt(1)[0], 1, spanH(1) + (k ? 40 : 5), 0);
    LAY.forEach((f, l) => { for (let j = 0; j < NP; j++) { const jj = l % 2 ? NP - 1 - j : j, out = (l * NP + j) % 2; for (let i = 0; i <= NS; i++) { const s = out ? i / NS : 1 - i / NS, [a, b] = sideAt(s); add(k, mix(a, b, jj / (NP - 1)), s, .4 + (spanH(s) - .4) * f, jj === 0 ? 2 : jj === NP - 1 ? 3 : 1); } } });
    const e = K.at(-1); add(k, e.w, e.s, spanH(e.s) + 40, 0);
  }
  let real = 0, play = 0, was; for (const q of K) { const m = pose5(q.kp, q.s, q.t); if (was) { const l = Math.hypot(...m.p.map((v, i) => v - was.p[i])), sec = l / (q.cut ? 25 : 90) + .02; real += sec; play += sec / (q.k ? 60 : 10); } q.real = real; q.T = play; was = m; } // F1500 = 25 mm/s；第一条流道快放 10 倍，后面 60 倍
  return path = { K, real, play };
}
// 还没切掉的料：每条流道一张高度网格
export class Blank {
  constructor() { this.ns = 48; this.nw = 44; this.reset(); }
  reset() { const { ns, nw } = this; this.h = Array.from({ length: IMP.n }, () => { const a = new Float32Array((ns + 1) * (nw + 1)); for (let i = 0; i <= ns; i++) a.fill(spanH(i / ns) + .7, i * (nw + 1), (i + 1) * (nw + 1)); return a; }); this.dirty = new Set(this.h.keys()); }
  cut(p, q) {
    const { ns, nw } = this, g = this.h[q.k]; if (p.k !== q.k) return; const n = Math.max(1, Math.ceil(Math.abs(q.s - p.s) * ns), Math.ceil(Math.abs(q.w - p.w) * nw));
    for (let e = 0; e <= n; e++) {
      const u = e / n, s = mix(p.s, q.s, u), w = mix(p.w, q.w, u), t = mix(p.t, q.t, u), i = Math.round(s * ns), [a, b] = sideAt(s), W = KEEP / Math.min(a, 1 - b);
      for (let j = 0; j <= nw; j++) { const x = j / nw, d = Math.abs(x - w) * W, edge = (q.cut === 2 && x <= w) || (q.cut === 3 && x >= w); if (d > 3.2 && !edge) continue; const v = t + (edge ? 0 : .04 * d * d), o = i * (nw + 1) + j; if (g[o] > v) g[o] = v; }
    }
    this.dirty.add(q.k);
  }
  left() { let v = 0; for (const a of this.h) for (const q of a) v += Math.max(0, q - 1); return v; }
}

// ---------- 键盘布局：网页和三维面板共用。[键, 中文, 英文, 样式] ----------
export const KEYS = [
  ['home', '回零', 'REF', 'mode'], ['jog', '手动', 'JOG', 'mode'], ['mpg', '手轮', 'MPG', 'mode'], ['mdi', '录入', 'MDI', 'mode'], ['auto', '自动', 'AUTO', 'mode'], ['reset', '复位', 'RESET', ''],
  ['X', 'X', '左右', 'ax'], ['Y', 'Y', '前后', 'ax'], ['Z', 'Z', '上下', 'ax'], ['A', 'A', '摇篮', 'ax'], ['C', 'C', '转盘', 'ax'], ['door', '门', 'DOOR', ''],
  ['minus', '−', '负向', 'big'], ['plus', '+', '正向', 'big'], ['tcp', '刀尖跟随', 'TCP', 'small'], ['sbk', '单段', 'SBK', ''], ['dry', '空跑', 'DRY', ''], ['clamp', '夹具', 'CLAMP', ''],
  ['estop', '急停', 'E-STOP', 'estop'], ['power', '电源', 'POWER', 'power'], ['servo', '伺服', 'SERVO', ''], ['mult', '手轮档', '', ''], ['hold', '保持', 'HOLD', 'hold'], ['start', '启动', 'START', 'start']];
export const SOFT = [['pos', '位置'], ['prog', '程序'], ['tool', '刀具'], ['wcs', '零点'], ['sim', '仿真']];
export const MODES = { home: '回零', jog: '手动', mpg: '手轮', mdi: '录入', auto: '自动' };
export const PROG = [['G90 G54 G17', 0], ['T5 M6', 0], ['S12000 M3', 1], ['G0 A@ C@', 2], ['G43.4 H5', 3], ['G0 X@ Y@ Z@', 3], ['G1 X.. Y.. Z.. A.. C.. F1500', 4], ['G0 Z200', 5], ['G49', 5], ['G0 A0 C0', 6], ['M5', 7], ['M30', 7]];

export const STAGES = [
  ['开机', '通电、松急停、清报警、给电机上力'], ['回零', '五个轴各回一次家，机床才知道自己在哪'], ['热机', '主轴空转，先把该长的长完'], ['装夹', '开门，毛坯压在转盘正中间'], ['量刀长', '刀尖碰一下对刀仪'], ['找零点', '探头碰毛坯，告诉机床料在哪'],
  ['选程序', '调出程序，先在屏幕上撞一遍'], ['试刀尖跟随', '五轴独有：工件歪了，刀尖自己追'], ['空跑', '抬高 80 毫米，真机走一遍'], ['切第一件', '单段、低倍率，手放在保持键上'], ['取件关机', '停稳、开门、按急停、断电']];
const T = (st, key, cn, why, done, need = {}) => ({ st, key, cn, why, done, need });
export const TASKS = [
  T(0, 'power', '按绿色的【电源】', '照着发亮的键按就行，按错了屏幕会说为什么。电柜背后的总开关已经合上，这一下是给系统通电。', (s) => s.power && !s.boot),
  T(0, 'estop', '拧一下红色的【急停】，让它弹起来', '上一班下班时把它按下了，这是好习惯。它按着，机床动不了。', (s) => !s.estop),
  T(0, 'reset', '按【复位】，清掉屏幕上的报警', '急停松开后，报警还留着，要人确认一次。清不掉就说明真有毛病。', (s) => !s.alarm),
  T(0, 'servo', '按【伺服】，给五个电机上力', '“咔”一声，接触器吸合，电机开始把轴牢牢抱住。', (s) => s.servo),
  T(1, 'Z', '先按【Z】，让主轴升到顶', '先把刀抬走，别的轴再动就碰不到东西。顺序错了，机床会拒绝。', (s) => s.homed.Z, { mode: 'home' }),
  T(1, 'X', '按【X】，桌子左右回零', '碰到零点开关，坐标归零。', (s) => s.homed.X, { mode: 'home' }), T(1, 'Y', '按【Y】，桌子前后回零', '停在靠门口的位置，方便等会放料。', (s) => s.homed.Y, { mode: 'home' }),
  T(1, 'A', '按【A】，摇篮放平', '三轴机床没有这一步。摇篮歪着，后面量什么都是错的。', (s) => s.homed.A, { mode: 'home' }), T(1, 'C', '按【C】，转盘转回 0 度', '五个轴都认得家了。用绝对值编码器的机床能记住位置，可以跳过回零。', (s) => s.homed.C, { mode: 'home' }),
  T(2, 'start', '屏幕上已经敲好一句 S6000 M3，按【启动】', '“录入”就是临时敲一两行、马上执行。主轴热了会变长，先转热再量，尺寸才稳。', (s) => s.warm, { mode: 'mdi', door: 0 }),
  T(3, 'door', '按【门】，打开', '主轴停稳了门锁才松开。', (s) => s.doorOpen || s.part), T(3, 'clamp', '按【夹具】，放上毛坯并压紧', '毛坯的外形已经车好，中间一颗螺栓压住。五轴会翻身，压不紧就会飞出来。', (s) => s.part && s.partK >= 1, { door: 1 }), T(3, 'door', '按【门】，关上', '门没关好，程序不让启动。', (s) => !s.doorOpen || s.toolLen),
  T(4, 'tool', '按屏幕下面的【刀具】', '这一页记着每把刀多长。5 号刀的长度还是空的。', (s) => s.page === 'tool' || s.toolLen, { mode: 'jog', door: 0 }), T(4, 'start', '按【启动】，刀尖自己去碰对刀仪', '左边立着的小圆柱就是对刀仪。碰到的一瞬间记下高度，算出刀长。五轴靠它推算刀尖在哪，差 0.1 毫米，歪着切时位置就跟着偏。', (s) => s.toolLen, { mode: 'jog', door: 0, page: 'tool' }),
  T(5, 'wcs', '按屏幕下面的【零点】', '程序里的 X0 Y0 Z0 指工件上的一点。机床还不知道它在哪。', (s) => s.page === 'wcs' || s.ready || s.wcs, { mode: 'jog', door: 0 }), T(5, 'start', '按【启动】，换上探头，停到毛坯上方', '探头像一根很灵敏的手指，一碰就发信号。', (s) => s.ready || s.wcs, { mode: 'jog', door: 0, page: 'wcs' }),
  T(5, 'Z', '按【Z】，手轮管上下', '手轮转一格走一小步，适合最后几毫米。', (s) => s.axis === 'Z' || s.touch || s.wcs, { mode: 'mpg' }), T(5, 'wheel', '逆时针转手轮，慢慢往下，碰到为止', '也可以点【−】，一下走一格。碰到会自动停。真机上快碰到时要换成小档。', (s) => s.touch || s.wcs, { mode: 'mpg' }),
  T(5, 'start', '按【启动】，剩下四边自动碰', '左右前后各碰一下，算出圆心，写进 G54。转盘的中心不用找，机床出厂校准过，定期用标准球复查。', (s) => s.wcs, { mode: 'jog', door: 0, page: 'wcs' }),
  T(6, 'prog', '按屏幕下面的【程序】', '程序一般由电脑软件算好，用网线或 U 盘送进来。', (s) => s.page === 'prog' || s.loaded, { mode: 'auto' }), T(6, 'load', '在屏幕上点 O0007 叶轮', '认准程序号和版本，拿错程序是新手最常见的事故。', (s) => s.loaded, { mode: 'auto', page: 'prog' }), T(6, 'sim', '按屏幕下面的【仿真】', '屏幕里先走一遍，机床不动。这里能查出大部分碰撞。', (s) => s.simOK, { mode: 'auto' }),
  T(7, 'start', '按【启动】，刀尖停到毛坯边上', '屏幕上敲好了：换 5 号刀，走到毛坯边缘上方 3 毫米。拿这一点做记号。', (s) => s.mark || s.seenOn, { mode: 'mdi', door: 0 }), T(7, 'A', '按【A】，选中摇篮', '接下来故意不开跟随，看会怎样。', (s) => s.axis === 'A' || s.seenOff, { mode: 'jog' }), T(7, 'plus', '按【+】，摇篮翻 30 度', '注意屏幕上的“偏离记号”。', (s) => s.seenOff, { mode: 'jog', axis: 'A' }),
  T(7, 'minus', '偏了一大截。按【−】，翻回来', '工件歪走了，刀还傻站在原地。', (s) => s.seenBack || s.seenOn, { mode: 'jog', axis: 'A' }), T(7, 'tcp', '按【刀尖跟随】，灯亮', '打开后，工件怎么歪，X、Y、Z 就自动跟着补。', (s) => s.tcp || s.seenOn, { mode: 'jog' }), T(7, 'plus', '再按【+】，同样翻 30 度', '这次盯着刀尖：桌子和主轴自己在追，偏离一直是 0。', (s) => s.seenOn, { mode: 'jog', axis: 'A' }),
  T(8, 'dry', '按【空跑】，灯亮', '整条刀路抬高 80 毫米，切不到料，专门看摇篮、刀柄、主轴会不会互相碰。', (s) => s.dry || s.dried, { mode: 'auto' }), T(8, 'start', '按【启动】，看它在空中走一遍', '眼睛看机床，手放在【保持】上。觉得不对就按，再按【启动】接着走。', (s) => s.dried, { mode: 'auto', door: 0 }),
  T(9, 'dry', '再按【空跑】，灯灭', '忘了关，第一刀就切在空气里。', (s) => !s.dry || s.cutDone, { mode: 'auto' }), T(9, 'sbk', '按【单段】，灯亮', '按一次【启动】只走一段，走完停下等你。', (s) => s.sbk || s.near, { mode: 'auto' }), T(9, 'ovr', '把倍率拖到 25% 或更低', '真机上是个旋钮。速度慢，出事才来得及按【保持】。', (s) => s.ovr <= 25 || s.near, { mode: 'auto' }),
  T(9, 'start', '按【启动】，一段一段走到毛坯边上', '停下就比一比：屏幕上的剩余距离，和你眼睛看到的对不对得上。', (s) => s.near, { mode: 'auto', door: 0 }), T(9, 'sbk', '离毛坯 5 毫米，看着对。按【单段】，灯灭', '最危险的一段过去了，后面可以连着走。', (s) => !s.sbk || s.cutDone, { mode: 'auto' }), T(9, 'start', '按【启动】，开始切', '先用低倍率听声音、看切屑。', (s) => s.cutting || s.cutDone, { mode: 'auto', door: 0 }),
  T(9, 'ovr', '声音正常，把倍率慢慢推到 100%', '七条流道，一条一条挖出来。五个轴一直在一起动。', (s) => s.ovr >= 100 || s.cutDone, { mode: 'auto' }), T(9, 'watch', '看它切完', '真的要切十几分钟，这里快放。随时可以按【保持】停下来看。', (s) => s.cutDone, { mode: 'auto' }),
  T(10, 'door', '按【门】，打开', '主轴停稳了才开得了。', (s) => s.doorOpen || !s.part), T(10, 'clamp', '按【夹具】，松开，取走叶轮', '取下来先量。第一件大了 0.02 毫米，就在【刀具】页的磨损里补 −0.02，再切下一件。', (s) => !s.part, { door: 1 }), T(10, 'door', '按【门】，关上', '清掉切屑，把门关好。', (s) => !s.doorOpen), T(10, 'estop', '按下红色的【急停】', '下班前按下它，电机断力，下一个人开机时也不会突然动。', (s) => s.estop), T(10, 'power', '按【电源】，关机', '屏幕黑了再拉电柜总开关。', (s) => !s.power)];
const NEED_CN = { home: '【回零】', jog: '【手动】', mpg: '【手轮】', mdi: '【录入】', auto: '【自动】', tool: '【刀具】', wcs: '【零点】', prog: '【程序】' };

export class Hmi {
  constructor() {
    this.s = { power: false, boot: 0, estop: true, alarm: '', servo: false, homed: { X: false, Y: false, Z: false, A: false, C: false }, mode: 'jog', axis: 'X', page: 'pos', doorOpen: false, warm: false, part: null, partK: 0, toolLen: 0, ready: false, touch: false, wcs: false, loaded: false, simOK: false, tcp: false, sbk: false, dry: false, ovr: 100, mult: 100, rpm: 0, mark: null, seenOff: false, seenBack: false, seenOn: false, dried: false, near: false, cutting: false, cutDone: false, fin: false, held: false, cyc: '', block: 0, dtg: 0, chan: 0, left: 0, wheel: 0 };
    this.pos = { ...START }; this.tool = 'ball'; this.ch = null; this.q = []; this.blank = new Blank(); this.i = 0; this.msg = { t: '机床没电', ok: true }; this.beep = 0;
  }
  get busy() { return this.q.length > 0; }
  get allHome() { return Object.values(this.s.homed).every(Boolean); }
  get tip() { return tipInPart(this.pos, LEN[this.tool]); }
  get off() { return this.s.mark ? Math.hypot(...this.tip.map((v, i) => v - this.s.mark[i])) : 0; }
  get stage() { return this.i >= TASKS.length ? STAGES.length : TASKS[this.i].st; }
  say(t, ok = true) { this.msg = { t, ok }; return ok; } no(t) { return this.say(t, false); }
  // ---------- 动作队列 ----------
  add(dur, f, o = {}) { this.q.push({ dur, f, u: 0, ...o }); }
  move(to, dur, o) { let a; this.add(dur, (u) => { a ??= { ...this.pos }; for (const k in to) this.pos[k] = mix(a[k], to[k], ease(u)); if (o?.dtg) this.s.dtg = o.dtg * (1 - ease(u)); }, o); }
  do(f, o) { this.add(.001, (u) => { if (u >= 1) f(); }, o); }
  change(to, o) { if (this.tool === to) return; let from; this.move({ n: 1350, x: 0, y: 120, a: 0, c: 0 }, .9, o); this.add(3.2, (u) => { from ??= this.tool; const c = changeAt(u * CHANGE_T); this.ch = u < 1 ? { c, from, to } : null; if (u >= 1) this.tool = to; }, o); this.move({ n: HI }, .3, o); }
  stop() { this.q = []; if (this.ch) { this.tool = this.ch.c.swapped ? this.ch.to : this.ch.from; this.ch = null; } Object.assign(this.s, { rpm: 0, cyc: '', held: false, block: 0, cutting: false, near: false, dtg: 0 }); if (this.s.touch !== true) this.s.ready = false; }
  tick(dt) {
    const s = this.s; if (s.boot) { s.boot = Math.max(0, s.boot - dt); if (!s.boot) { s.alarm = s.estop ? '急停按下' : ''; this.say(s.estop ? '系统好了。报警：急停按下' : '系统好了'); } }
    if (s.part && s.partK < 1) s.partK = Math.min(1, s.partK + dt / 1.1);
    let g = 0; while (dt > 1e-9 && this.q.length && g++ < 400) { const m = this.q[0]; if (m.pause) { if (s.held) break; if (s.sbk) { this.q.shift(); s.held = true; this.say('单段：这一段走完了，再按【启动】走下一段'); break; } this.q.shift(); continue; }
      if (m.cyc && s.held) break; const r = m.cyc ? s.ovr / 100 : 1; if (!r) break; const left = m.dur * (1 - m.u) / r, use = Math.min(dt, left); m.u = use >= left - 1e-9 ? 1 : m.u + use * r / m.dur; dt -= use; m.f(m.u); if (m.u >= 1 && this.q[0] === m) this.q.shift(); }
    this.guide();
  }
  // 做到第几件：不记进度，每次从机床的实际状态找第一件没做的，所以断电、取下工件、乱按之后也接得上
  guide() { const s = this.s; if (s.fin) { this.i = TASKS.length; return; } let i = s.cutDone ? TASKS.findIndex((t) => t.st === 10) : s.power && Object.values(s.homed).some(Boolean) ? TASKS.findIndex((t) => t.st === 1) : 0; while (i < TASKS.length && TASKS[i].done(s)) i++; this.i = i; if (i === TASKS.length) s.fin = true; }
  // ---------- 现在该按哪个键 ----------
  next() {
    const s = this.s, t = TASKS[this.i]; if (!t) return { st: STAGES.length, key: '', cn: '一轮走完了', why: '从开机到关机，真机上也是这个顺序。可以点【从头来】，这次自己按。' };
    const R = (key, cn, why) => ({ st: t.st, key, cn, why }), W = (cn, why = '') => R('', cn, why || t.why);
    if (s.boot) return W('等系统启动'); if (s.part && s.partK < 1) return W('毛坯放上去，压紧'); const low = t.key === 'clamp' && this.pos.n < HI - 1, base = t.st < 10 || low; if (base || t.key === 'door' || t.key === 'clamp') { if (!s.power && t.key !== 'power') return R('power', '先按【电源】', '没电，什么键都没反应。'); if (base && s.power && s.estop && t.key !== 'estop') return R('estop', '拧开【急停】', '急停按着，所有轴都没力。'); if (base && s.alarm && t.key !== 'reset' && t.key !== 'estop') return R('reset', '按【复位】清报警', '急停松开后要确认一次。'); if (base && !s.servo && t.st > 0) return R('servo', '按【伺服】上力', '急停之后要重新上力，零点还记得。'); }
    if (s.cyc && (!s.ovr || (s.cyc !== 'run' && s.ovr < 30))) return R('ovr', `倍率才 ${s.ovr}%，拖到 100%`, '倍率管着所有自动动作，0 就是全停。'); if (s.held && s.cyc && t.key !== 'sbk') return R('start', s.sbk ? '按【启动】，走下一段' : '按【启动】，接着走', t.why); if (t.key === 'watch') return s.cyc ? W(t.cn) : R('start', '按【启动】，重新开始切', '刚才中断了。'); if (t.key === 'ovr' && !(s.cyc && s.dry)) return R('ovr', t.cn, t.why);
    if (this.busy && !(s.cyc === 'run' && s.held)) return W({ warm: '主轴空转，等它热起来', len: '等刀尖碰到对刀仪', probe: '等探头走完', run: '看着它走' }[s.cyc] || '等它走到位');
    const n = low ? { mode: 'jog', axis: 'Z' } : t.need; if (n.mode && s.mode !== n.mode) return R(n.mode, `先切到${NEED_CN[n.mode]}`, { home: '左上角这排是“模式”，决定后面的键管什么。', jog: '手动模式：按住轴的方向键，它才动。测量也在这里做。', mpg: '手轮模式：转一格，走一小步。', mdi: '录入模式：临时敲一两行，马上执行。', auto: '自动模式：照着整份程序走。' }[n.mode]);
    if (n.door === 0 && s.doorOpen) return R('door', '先把【门】关上', '门开着，自动动作不让启动。'); if (n.door === 1 && !s.doorOpen) return R('door', '先把【门】打开', '隔着门够不着。'); if (n.page && s.page !== n.page) return R(n.page, `先按屏幕下面的${NEED_CN[n.page]}`, '启动键做什么，看屏幕停在哪一页。'); if (n.axis && s.axis !== n.axis) return R(n.axis, `先按【${n.axis}】`, '选好轴，方向键才知道动谁。');
    if (low) return R('plus', '按【+】，先把主轴抬起来', '刀还在工件旁边，手伸进去危险。');
    if (t.key === 'wheel') { const g = this.pos.n - (PIV + SEAT + TOPZ + LEN.probe); if (s.mult === 1 ? g > .05 : s.mult === 10 && g > 1) return R('mult', '按【手轮档】，换大一档', `还差 ${g.toFixed(1)} 毫米，这一档一格才 ${s.mult / 1000} 毫米。`); }
    if (t.key === 'plus' && this.pos.a > .02) return R('minus', '先按【−】，把摇篮翻平', '从 0 度开始，前后两次才好比。');
    return R(t.key, t.cn, t.why);
  }
  auto() { const k = this.next().key; if (!k) return k; if (k === 'ovr') { this.setOvr(this.next().cn.includes('100') ? 100 : 20); } else if (k === 'wheel') this.wheel(-3); else this.press(k); return k; }
  jump(st) { let g = 0; while (this.stage < st && g++ < 6000) { this.auto(); this.tick(this.s.cyc === 'run' ? 4 : .4); } for (g = 0; this.busy && g < 200; g++) this.tick(.4); this.tick(1e-6); this.say('前面几段已经替你做完'); return this; }
  setOvr(v) { this.s.ovr = v; this.say(`倍率 ${v}%` + (v ? '' : '：全停')); }
  // 手轮：一格 0.1 / 0.01 / 0.001 毫米
  wheel(d) {
    const s = this.s; if (!this.can()) return false; if (s.mode !== 'mpg') return this.no('手轮只在【手轮】模式下有效'); if (this.busy) return this.no('还在动，等它停'); if (!this.allHome) return this.no('还没回零，机床不知道自己在哪'); s.wheel += d;
    const st = d * s.mult / 1000, k = { X: 'x', Y: 'y', Z: 'n', A: 'a', C: 'c' }[s.axis]; if (s.ready && !s.touch && s.axis !== 'Z') return this.no('探头就在毛坯上面，先只动 Z');
    if (s.ready && s.axis === 'Z') { const stopN = PIV + SEAT + TOPZ + LEN.probe; this.pos.n = Math.min(stopN + 20, this.pos.n + st); if (this.pos.n <= stopN) { this.pos.n = stopN; if (!s.touch) { s.touch = true; this.beep++; } return this.say('嘀！碰到了，顶面高度记下来了'); } return this.say(`Z 走了 ${st.toFixed(3)} 毫米，离顶面还有 ${(this.pos.n - stopN).toFixed(2)}`); }
    return this.jog(k, 'AC'.includes(s.axis) ? st * D : st, 0);
  }
  jog(k, d, dur) {
    const s = this.s, L = LEN[this.tool], lim = { x: [-200, 200], y: [-100, 200], n: [1190 + L, HI], a: [0, (s.mark ? 30 : 90) * D], c: [-TAU, TAU] }[k], v = Math.max(lim[0], Math.min(lim[1], this.pos[k] + d)); if (s.mark && k === 'n' && d > 0) { s.mark = null; s.tcp = false; } if (s.mark && k !== 'a') return this.no('刀尖就在毛坯边上，只能动 A 轴，或者把 Z 抬起来'); if (Math.abs(v - this.pos[k]) < 1e-9) return this.no('到软限位了，这个方向不能再走');
    const go = (a, u) => { if (s.tcp && s.mark && k === 'a') { Object.assign(this.pos, toPos(s.mark, mix(a, v, u), this.pos.c, L)); } else this.pos[k] = mix(a, v, u); };
    if (!dur) { go(this.pos[k], 1); return this.say(`${s.axis} 走了一格`); } let a; this.add(dur, (u) => { a ??= this.pos[k]; go(a, ease(u)); if (u >= 1 && s.mark && k === 'a') { const e = this.off; if (v < .02) s.seenBack ||= s.seenOff; if (s.tcp) { s.seenOn ||= v > .4; this.say(`刀尖偏离记号 ${e.toFixed(3)} 毫米：跟住了`); } else if (v > .4) { s.seenOff = true; this.say(`刀尖偏离记号 ${e.toFixed(1)} 毫米`, false); } else this.say(v < .02 ? '翻回来了，偏离 0' : `刀尖偏离记号 ${e.toFixed(1)} 毫米`); } }); return this.say(`${s.axis} 在动`);
  }
  can() { const s = this.s; if (!s.power) return this.no('没电，按了没反应。先按【电源】'); if (s.boot) return this.no('系统还在启动，等几秒'); if (s.estop) return this.no('急停按着，动不了'); if (s.alarm) return this.no('有报警，先按【复位】'); if (!s.servo) return this.no('电机没上力，先按【伺服】'); return true; }
  // ---------- 按键 ----------
  press(k) {
    const s = this.s, run = s.cyc === 'run';
    if (k === 'estop') { if (s.estop) { s.estop = false; return this.say(s.alarm ? '急停松开了，报警还在，按【复位】' : '急停松开了'); } s.estop = true; s.servo = false; this.stop(); if (s.power && !s.boot) s.alarm = '急停按下'; return this.say('急停！所有电机断力，主轴停转', this.stage >= 10); }
    if (k === 'power') { if (!s.power) { if (s.fin) Object.assign(s, { fin: false, cutDone: false, warm: false, dried: false, seenOff: false, seenBack: false, seenOn: false }); s.power = true; s.boot = 2.2; return this.say('系统启动中'); } if (!s.estop) return this.no('先按下【急停】再断电，别让电机突然失力'); Object.assign(s, { power: false, boot: 0, alarm: '', servo: false, tcp: false, homed: { X: false, Y: false, Z: false, A: false, C: false } }); return this.say('机床没电'); }
    if (!s.power) return this.no('没电，按了没反应。先按【电源】'); if (s.boot) return this.no('系统还在启动，等几秒');
    if (k === 'reset') { if (s.estop) return this.no('急停还按着，报警清不掉'); s.alarm = ''; if (s.cyc) { this.stop(); this.move({ n: HI }, .8); return this.say('复位：动作取消，主轴停，刀抬起来'); } return this.say('报警清除'); }
    if (k === 'hold') { if (!s.cyc) return this.no('现在没有程序在走'); s.held = true; return this.say('保持：轴停住，主轴还在转。按【启动】接着走'); }
    if (SOFT.some((q) => q[0] === k)) { s.page = k; if (k === 'sim') { if (!s.loaded) return this.no('还没选程序'); s.simOK = true; this.simR ??= simulate(); return this.say(`仿真跑完：没有碰撞，摇篮最多翻 ${this.simR.A.toFixed(0)} 度`); } return this.say('屏幕切到' + SOFT.find((q) => q[0] === k)[1]); }
    if (k === 'load') { if (run) return this.no('程序在跑，不能换'); s.loaded = true; return this.say('已选 O0007 叶轮'); }
    if (k === 'sbk') { s.sbk = !s.sbk; return this.say(s.sbk ? '单段开：一次只走一段' : '单段关：连着走'); }
    if (k === 'mult') { s.mult = s.mult === 100 ? 1 : s.mult * 10; return this.say(`手轮一格 = ${s.mult / 1000} 毫米`); }
    if (s.cyc && MODES[k]) return this.no('还在自动动作。要停先按【保持】，要取消按【复位】');
    if (k === 'dry') { if (s.cyc) return this.no('动作走到一半，不能切换空跑'); s.dry = !s.dry; return this.say(s.dry ? '空跑开：整条刀路抬高 80 毫米' : '空跑关：这次是真切'); }
    if (k === 'door') { if (s.rpm > 0) return this.no('主轴还在转，门锁着'); if (this.busy) return this.no('轴还在动，门锁着'); if (s.part && s.partK < 1) return this.no('正在放毛坯，先别关'); s.doorOpen = !s.doorOpen; return this.say(s.doorOpen ? '门开了' : '门关了，锁上'); }
    if (k === 'clamp') { if (!s.doorOpen) return this.no('门关着，够不着'); if (s.part && s.partK < 1) return this.no('正在放，等它压紧'); if (!s.part) { if (s.ready || this.pos.n < HI - 1) return this.no('刀离得太近，先把 Z 抬起来'); this.blank.reset(); Object.assign(s, { part: 'blank', partK: 0, cutDone: false }); return this.say('毛坯放上，螺栓压紧'); } if (this.pos.n < HI - 1) return this.no('刀还在工件旁边，先把 Z 抬起来'); Object.assign(s, { part: null, partK: 0, wcs: false }); return this.say('松开了，工件取下来'); }
    if (k === 'servo') { if (s.estop) return this.no('急停按着，上不了力'); if (s.alarm) return this.no('有报警，先按【复位】'); s.servo = true; return this.say('咔。五个轴都上力了'); }
    if (!this.can()) return false;
    if (MODES[k]) { s.mode = k; return this.say(`模式：${MODES[k]}`); }
    if (k in s.homed) { if (s.mode !== 'home') { s.axis = k; return this.say(`选中 ${k} 轴`); } if (s.cyc) return this.no('还在动'); if (s.homed[k]) return this.no(`${k} 已经回过零了`); if (k !== 'Z' && !s.homed.Z && !this.q.some((m) => m.z)) return this.no('先回 Z。刀还在低处，桌子一动就可能撞上'); s.axis = k; this.move({ [{ X: 'x', Y: 'y', Z: 'n', A: 'a', C: 'c' }[k]]: HOMEP[{ X: 'x', Y: 'y', Z: 'n', A: 'a', C: 'c' }[k]] }, 1.3, { z: k === 'Z' }); this.do(() => { s.homed[k] = true; this.say(`${k} 到零点了`); }); return this.say(`${k} 正在回零`); }
    if (!this.allHome) return this.no('五个轴还没回零，机床不知道自己在哪');
    if (k === 'tcp') { if (s.cyc) return this.no('程序里用 G43.4 开关它，现在别按'); if (!s.toolLen || !s.wcs) return this.no('刀长和零点都有了才能开'); if (!s.mark) return this.no('先选好程序，再到工件上试'); s.tcp = !s.tcp; return this.say(s.tcp ? '刀尖跟随：开' : '刀尖跟随：关'); }
    if (k === 'plus' || k === 'minus') { const d = k === 'plus' ? 1 : -1; if (s.mode === 'mpg') return this.wheel(d); if (s.mode !== 'jog') return this.no('方向键只在【手动】和【手轮】模式有效'); if (this.busy) return this.no('还在动，等它停'); if (s.ready) { if (s.axis !== 'Z' || d < 0) return this.no('探头就在毛坯上面，用【手轮】慢慢走'); s.ready = s.touch = false; } const a = 'AC'.includes(s.axis); return this.jog({ X: 'x', Y: 'y', Z: 'n', A: 'a', C: 'c' }[s.axis], d * (a ? 30 * D : 40), 1.4); }
    if (k === 'start') return this.start(); return false;
  }
  start() {
    const s = this.s; if (s.cyc && s.held) { s.held = false; return this.say(s.ovr ? '接着走' : '倍率是 0，按了也不动', !!s.ovr); } if (this.busy) return this.no('还在动'); if (s.doorOpen) return this.no('门没关，不能启动');
    const o = { cyc: true }, end = (f) => this.do(() => { s.cyc = ''; s.rpm = 0; f(); }, o);
    if (s.mode === 'mdi') {
      if (!s.warm) { s.cyc = 'warm'; s.rpm = 6000; this.move({ x: 120, y: 60 }, 1, o); this.move({ x: -120 }, 1.4, o); this.move({ x: HOMEP.x, y: HOMEP.y }, 1, o); end(() => { s.warm = true; this.say('热好了（真机约 10 分钟，这里快放）'); }); return this.say('主轴 6000 转，空转热机'); }
      if (!s.loaded || !s.wcs) return this.no('录入框是空的，没有要执行的'); if (s.mark) return this.no('已经停在记号上了');
      s.cyc = 'mdi'; this.change('ball', o); const p = [0, -40, IMP.h0 + 3], q = toPos(p, 0, 0, LEN.ball); this.move({ x: q.x, y: q.y, a: 0, c: 0 }, 1, o); this.move({ n: q.n }, 1.2, o); end(() => { s.mark = p; s.tcp = s.seenOff = s.seenBack = false; this.say('刀尖停在毛坯边上，记号定好了'); }); return this.say('换刀，走到毛坯边上');
    }
    if (s.mode === 'jog') {
      if (s.page === 'tool') { s.cyc = 'len'; s.tcp = false; s.mark = null; const n = SETTER.top + LEN.ball; this.change('ball', o); this.move({ n: HI }, .5, o); this.move({ x: SETTER.x, y: SETTER.y }, 1.3, o); this.move({ n: n + 12 }, 1.2, o); this.move({ n }, 1.3, o); this.do(() => { s.toolLen = LEN.ball; this.beep++; this.say('嘀！碰到了，5 号刀长 146.000'); }, o); this.move({ n: HI }, 1, o); this.move({ x: 0, y: HOMEP.y }, 1.1, o); end(() => {}); return this.say('刀尖去碰对刀仪'); }
      if (s.page === 'wcs') {
        if (!s.part) return this.no('还没装毛坯'); const seat = PIV + SEAT, top = seat + TOPZ + LEN.probe; s.mark = null; s.tcp = false;
        if (!s.touch) { if (s.ready) return this.no('探头已经到位了。切到【手轮】，自己往下碰'); s.cyc = 'probe'; this.change('probe', o); this.move({ x: 15, y: 0, a: 0, c: 0 }, 1, o); this.move({ n: top + 5 }, 1.2, o); end(() => { s.ready = true; s.wcs = false; this.say('探头停在毛坯上方 5 毫米'); }); return this.say('换探头'); }
        s.cyc = 'probe'; const safe = top + 16, low = seat + 7 + LEN.probe; for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { this.move({ n: safe }, .3, o); this.move({ x: x * 88, y: y * 88 }, .7, o); this.move({ n: low }, .45, o); this.move({ x: x * (RIM + 2), y: y * (RIM + 2) }, .5, o); this.do(() => { this.beep++; this.say('嘀！'); }, o); this.move({ x: x * 88, y: y * 88 }, .25, o); } this.move({ n: HI }, .7, o); this.move({ x: 0, y: HOMEP.y }, .7, o); end(() => { s.wcs = true; s.ready = s.touch = false; this.say('零点写进 G54：毛坯顶面圆心'); }); return this.say('自动碰四边');
      }
      return this.no('手动模式下，先在屏幕选【刀具】或【零点】');
    }
    if (s.mode !== 'auto') return this.no('这个模式下启动键不管用');
    if (!s.loaded) return this.no('还没选程序'); if (!s.part) return this.no('还没装毛坯'); if (!s.toolLen) return this.no('5 号刀还没量长度'); if (!s.wcs) return this.no('还没找零点'); if (!s.dry && s.cutDone) return this.no('这件已经切完了，先取下来');
    // ---------- 跑程序 ----------
    const P = cutPath(), K = P.K, L = LEN.ball, up = s.dry ? 80 : 0, dry = s.dry, at = (kp, ss, t) => { const m = pose5(kp, ss, t), q = toPos(m.p, m.a, m.c, L); q.n += up; return q; }, k0 = K[0], q0 = at(k0.kp, k0.s, k0.t), B = (i) => this.do(() => { s.block = i; s.dtg = 0; }, o), E = () => this.q.push({ pause: true, cyc: true });
    s.cyc = 'run'; s.held = false; s.tcp = false; s.mark = null; s.near = false; B(0); this.move({ n: HI }, .8, o); this.change('ball', o); this.move({ x: 0, y: HOMEP.y, a: 0, c: 0 }, .8, o); E(); B(1); this.add(.9, (u) => { s.rpm = Math.round(12000 * u); }, o); E(); B(2); this.move({ a: q0.a, c: q0.c }, 1.2, o); E();
    B(3); this.do(() => { s.tcp = true; }, o); this.move({ x: q0.x, y: q0.y }, .9, { ...o, dtg: Math.hypot(q0.x, q0.y - HOMEP.y) }); this.move({ n: q0.n }, 1.1, { ...o, dtg: HI - q0.n }); this.do(() => { if (!dry) { s.near = true; this.say('刀尖离毛坯 5 毫米'); } }, o); E(); B(4);
    let j = 0, prev = K[0]; const speed = dry ? 3 : 1;
    this.add(P.play / speed, (u) => { s.cutting = !dry; const t = u * P.play; while (j < K.length - 1 && K[j + 1].T <= t) { j++; if (!dry && K[j].cut) this.blank.cut(prev, K[j]); prev = K[j]; } const a = K[j], b = K[Math.min(K.length - 1, j + 1)], v = b.T > a.T ? (t - a.T) / (b.T - a.T) : 0; Object.assign(this.pos, at(mix(a.kp, b.kp, v), mix(a.s, b.s, v), mix(a.t, b.t, v))); s.chan = a.k + 1; s.fast = (a.k ? 60 : 10) * speed; s.left = P.real - mix(a.real, b.real, v); }, { ...o, cutBlock: true });
    E(); B(5); this.move({ n: HI }, .7, o); this.do(() => { s.tcp = false; }, o); E(); B(6); this.move({ x: 0, y: HOMEP.y, a: 0, c: TAU }, 1.2, o); this.do(() => { this.pos.c = 0; }, o); E(); B(7); end(() => { s.block = 0; s.chan = 0; s.cutting = false; if (dry) { s.dried = true; this.say('空跑完，没碰到任何东西'); } else { s.cutDone = true; s.part = 'done'; s.near = false; this.say('M30 程序结束。绿灯灭，可以开门'); } });
    return this.say(s.ovr ? (dry ? '空跑开始' : '程序开始') : '倍率是 0，按了也不动', !!s.ovr);
  }
  // 屏幕上那行正在执行的程序
  live() { const m = this.tip, f = (v, n = 1) => v.toFixed(n); return `G1 X${f(m[0])} Y${f(m[1])} Z${f(m[2] - TOPZ)}…`; }
}
// 屏幕仿真：最里面一层刀路，离叶片还剩多少、摇篮翻多少
export function simulate() { let gap = Infinity, A = 0; for (const q of cutPath().K) { if (q.k || !q.cut) continue; const m = pose5(q.kp, q.s, q.t); A = Math.max(A, m.a / D); if (q.t <= .41 && Math.round(q.s * NS) % 3 === 0) gap = Math.min(gap, bladeGap(m.p, m.d) - IMP.toolR - IMP.thick / 2); } return { gap, A }; }
