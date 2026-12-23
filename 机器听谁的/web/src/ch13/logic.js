// 第 13 章的规则（浏览器和 Node 通用）
export const LBF = 4.45, PLAN = 226, REAL = 57, MIN = 80, DUR = 30;
// s 0~1：掠过火星的那一段；h0 最低点高度
export const path = (s, h0) => h0 + 5200 * (s - .5) ** 2 * 4;
// 九个月里每次小修正记错一点：估的最低点和真的最低点（公里），示意地按次数平方偏下去
export const N = 60, guess = (k, unit) => unit ? PLAN : PLAN - (PLAN - REAL) * (k / N) ** 2;
export const EST = [[.8, 170], [.93, 150], [.985, 110], [1, 57]];
// 一句话，三个人做：缺哪一条，就各用各的习惯
export const CL = [['hi', '高过 80 度才算'], ['hold', '要连续超过 3 秒'], ['lo', '降到 75 度以下才解除'], ['ack', '解除以后，灯留到有人按“知道了”']];
export const WHO = [['小王', {hi: 80, hold: 0, lo: 80, ack: false}], ['田中', {hi: 85, hold: 5, lo: 70, ack: true}], ['老李', {hi: 78, hold: 1, lo: 77, ack: false}]];
const SPEC = {hi: 80, hold: 3, lo: 75, ack: true};
export const T = t => 68 + 9 * Math.exp(-((t - 9) ** 2) / 1.2) + 15.5 / (1 + Math.exp(-(t - 20) * 1.1)) - 13 / (1 + Math.exp(-(t - 41) * .8)) + 3.2 * Math.sin(t * 1.35) * (t > 24 && t < 40 ? 1 : .35) + (t > 8.7 && t < 9.4 ? 6 : 0);
export const ACK = 52, TT = 60;
export function alarm(who, on) { const r = {...WHO[who][1]}; for (const k in SPEC) if (on[k]) r[k] = SPEC[k]; let a = 0, since = -1, latch = 0; const o = []; for (let t = 0; t <= TT + 1e-9; t += .1) { const v = T(t); if (v > r.hi) { if (since < 0) since = t; if (t - since >= r.hold - 1e-9) a = 1; } else since = -1; if (a && v < r.lo) { a = 0; if (r.ack) latch = 1; } if (latch && t >= ACK) latch = 0; o.push(a ? 1 : latch ? .5 : 0); } return o; }
export function agree(on) { const A = WHO.map((_, i) => alarm(i, on)); let bad = 0; A[0].forEach((v, i) => { if (A[1][i] !== v || A[2][i] !== v) bad++; }); return {A, same: 1 - bad / A[0].length, times: A.map(a => a.filter((v, i) => v === 1 && a[i - 1] !== 1).length)}; }
// 两个组之间的接口表：四格，每格不写清楚就有一种出错的方式
export const FIELD = [
  {id: 'unit', n: '位置，单位', o: [['none', '没写'], ['mm', '毫米']], a: 'mm', bad: '机械手说“120”，指的是毫米。传送带当成厘米，跑到头撞了。'},
  {id: 'dir', n: '位置，从哪量、往哪算正', o: [['none', '没写'], ['right', '从左边挡块量起，向右为正']], a: 'right', bad: '一边从左往右量，一边从右往左量，正好反了。'},
  {id: 'rate', n: '多久说一次', o: [['none', '没写'], ['fast', '每 0.1 秒一次']], a: 'fast', bad: '一边一秒才说一次，等听到新位置，零件已经过去了。'},
  {id: 'lost', n: '听不到对方时', o: [['none', '没写'], ['last', '用最后一次的数接着干'], ['stop', '0.5 秒没听到，就停下报警']], a: 'stop', bad: '网线松了，传送带拿着旧位置接着跑。'},
];
export const JOB = [['unit', '放一个零件'], ['dir', '放到偏左的位置'], ['rate', '边走边放'], ['lost', '网线松了一下']];
export const link = f => JOB.map(([k, n]) => { const x = FIELD.find(q => q.id === k), ok = f[k] === x.a; return {k, n, ok, t: ok ? {unit: '位置对上了。', dir: '两边想的是同一个方向。', rate: '跟得上。', lost: '半秒后停下，报警。'}[k] : k === 'lost' && f[k] === 'last' ? '拿着旧位置接着干，零件放到了空气里。' : x.bad}; });
