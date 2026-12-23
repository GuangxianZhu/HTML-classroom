// 第 7 章的规则（浏览器和 Node 通用）。转速都按“额定 = 1”算
export const DUR = 40, STEPT = 8, RPM = 60;
// 一台带飞轮的蒸汽机：kind none 没调速器 / calm 稳当 / hot 太灵敏。第 8 秒，一半织机停了
export const LOAD = t => t < STEPT ? 1 : t < 26 ? .55 : .95;
const G = {none: 0, calm: 3.4, hot: 34};
export function engine(kind, dt = .02) { const o = []; let w = 1, m = 1, u = 1, s = 1; for (let t = 0; t <= DUR + 1e-6; t += dt) { const L = LOAD(t); w += (u * 1.0 - L - .22 * (w - 1)) / 4.4 * dt; m += (w - m) / .85 * dt; const c = Math.max(0, Math.min(1.5, 1 + G[kind] * (1 - m))); u += (c - u) / .85 * dt; w = Math.max(0, Math.min(2.6, w)); o.push({t, w, u, L}); } return o; }
export const at = (F, t) => F[Math.max(0, Math.min(F.length - 1, Math.round(t / DUR * (F.length - 1))))];
// 淋浴：龙头开多大 x（0~1），水走管子要 delay 秒
export const GOAL = 38; export const temp = x => 14 + 44 * x; export const good = T => Math.abs(T - GOAL) <= 1.5;
export function auto(k, delay, T = 60) { const o = [], q = []; let x = .1; const dt = .1, n = Math.max(1, Math.round(delay / dt)); for (let i = 0; i < n; i++) q.push(temp(x)); for (let t = 0; t < T; t += dt) { q.push(temp(x)); const y = q.shift(); x = Math.max(0, Math.min(1, x + k * (GOAL - y) * dt)); o.push({t, y, x}); } return o; }
// 三个旋钮：看现在差多少 P、记旧账 I、看势头 D
export function tune(P, I, D, dt = .02) {
  const o = []; let w = 1, m = 1, u = 1, a = 0, pm = 1; for (let t = 0; t <= 40; t += dt) { const L = t < 4 ? 1 : .55; w += (u - L - .22 * (w - 1)) / 4.4 * dt; m += (w - m) / .7 * dt; const e = 1 - m, d = (m - pm) / dt; pm = m; const c0 = 1 + P * e + a - D * d, c = Math.max(0, Math.min(1.35, c0)); if (c === c0) a += I * e * dt; u += (c - u) / .6 * dt; w = Math.max(0, Math.min(2.6, w)); o.push({t, w}); }
  const A = o.filter(p => p.t >= 4), peak = Math.max(...A.map(p => p.w)) - 1, end = A.slice(-150).reduce((s, p) => s + p.w, 0) / 150 - 1; let set = 0; for (const p of A) if (Math.abs(p.w - 1) > .02) set = p.t - 4; const tail = A.filter(p => p.t > 26), osc = Math.max(...tail.map(p => p.w)) - Math.min(...tail.map(p => p.w));
  const r = [['peak', '冲高不超过 9%', peak <= .09, `冲高 ${(peak * 100).toFixed(0)}%`], ['end', '最后回到原来的转速', Math.abs(end) <= .006, Math.abs(end) <= .006 ? '回来了' : `还差 ${(end * 100).toFixed(1)}%`], ['osc', '不来回晃', osc <= .012, osc <= .012 ? '稳' : '一直在晃'], ['set', '10 秒内安稳', set <= 10, set > 35 ? '一直没稳' : `${set.toFixed(0)} 秒`]];
  return {o, r, ok: r.every(x => x[2])};
}
// 定速巡航爬坡：满油门也爬不动，账越记越多，过了坡顶收不住
export const HILL = t => t < 12 ? 0 : t < 20 ? (t - 12) / 8 : t < 48 ? 1 : t < 54 ? 1 - (t - 48) / 6 : 0, HT = 110;
export function climb(stop, dt = .05) { const o = []; let v = 90, a = .42, u = .42; for (let t = 0; t <= HT; t += dt) { const e = 90 - v, c0 = .05 * e + a, c = Math.max(0, Math.min(1, c0)); if (!stop || c === c0 || c0 > 1 && e < 0 || c0 < 0 && e > 0) a += .012 * e * dt; u = c; v += (u * 9 - .042 * v - HILL(t) * 6.6) * .55 * dt; o.push({t, v, u, a, h: HILL(t)}); } return {o, max: Math.max(...o.map(p => p.v)), min: Math.min(...o.map(p => p.v))}; }
