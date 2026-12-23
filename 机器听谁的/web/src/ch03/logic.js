// 第 3 章的规则（浏览器和 Node 通用）
export const BIAS = 21, GAP = 5.5, DUR = 58, CYC = 6; // 左边传感器装歪 21 度；改后的软件：两边差到 5.5 度就停手
// 把 10 多分钟压成一分钟。one = 只听左边；two = 两边对一对，差太多就停手
const REC = [2.5, 2.5, 2.5, 2.5, 2.5, 2.4, 1.2, .4, 0];
export function fly(mode, dt = .05) {
  const o = []; let trim = 0, pitch = 0, h = 1500, n = 0;
  for (let t = 0; t <= DUR + 1e-6; t += dt) {
    let act = 0, up = 0; const real = 3 + (pitch < -4 ? 1 : 0), L = real + BIAS, Rr = real;
    if (mode === 'one' && t >= 4) { const c = Math.floor((t - 4) / CYC), u = (t - 4) % CYC; if (u < 2.6) { act = 1; trim -= 2.5 / 2.6 * dt; if (u < dt) n++; } else if (u < 4.8) { const q = REC[Math.min(c, REC.length - 1)]; up = q > 0; trim += q / 2.2 * dt; } trim = Math.max(-7, Math.min(0, trim)); }
    pitch += (trim * 4.2 - pitch) * dt * .9; h += Math.sin(pitch * Math.PI / 180) * 330 * dt + (trim > -.4 && h < 1500 ? 60 * dt : 0); if (h < 60) h = 60;
    o.push({t, trim, pitch, h, L, R: Rr, act, up, n});
  }
  return o;
}
export const at = (F, t) => F[Math.min(F.length - 1, Math.round(t / DUR * (F.length - 1)))];
// 几个传感器、坏几个：能不能发现、能不能知道是谁、能不能接着干
export function vote(n, bad) {
  if (bad >= n && n) return {find: n > 1 && false, who: false, go: false, t: n === 1 ? '只有它一个人说话。它说谎，你也只能信。' : '全坏了，几个传感器帮不上忙。'};
  if (!bad) return {find: true, who: true, go: true, t: n === 1 ? '现在没坏。可是万一它坏了，没人知道。' : n === 2 ? '两个说的一样，放心干。' : '三个说的一样，放心干。'};
  if (n === 2) return {find: true, who: false, go: false, t: '两个吵起来了，肯定有一个不对，可是不知道是谁。只能停手，交给人。'};
  if (bad === 1) return {find: true, who: true, go: true, t: '两个一样，一个不一样。少数服从多数，机器接着干，再报个修。'};
  return {find: true, who: false, go: false, t: '坏了两个。要是它们错得一样，还会把那个好的投下去。'};
}

// 四道检查，六段温度记录（每 0.5 秒一个点，共 60 秒）
export const N = 120, STEP = .5; const rip = (i, k) => Math.sin(i * .7 + k) * .6 + Math.sin(i * 1.9 + k * 2) * .4;
const door = i => i < 50 ? 0 : i < 80 ? -(i - 50) * .75 : -22.5 + (i - 80) * .5;
export const REC6 = [
  {id: 'ok', n: '正常', want: false, a: i => 180 + rip(i, 1), b: i => 181 + rip(i, 4)},
  {id: 'door', n: '有人开了炉门', want: false, a: i => 180 + door(i) + rip(i, 1), b: i => 181 + door(i) * .96 + rip(i, 4)},
  {id: 'open', n: '线断了', want: true, a: i => i < 60 ? 180 + rip(i, 1) : 850, b: i => 181 + rip(i, 4)},
  {id: 'spike', n: '焊机一干扰', want: true, a: i => 180 + rip(i, 1) + (i === 66 ? 46 : 0), b: i => 181 + rip(i, 4)},
  {id: 'stuck', n: '读数冻住了', want: true, a: i => i < 40 ? 180 + rip(i, 1) : 180 + rip(40, 1), b: i => 181 + rip(i, 4)},
  {id: 'drift', n: '探头慢慢松脱', want: true, a: i => 180 + rip(i, 1) - Math.max(0, i - 30) * .28, b: i => 181 + rip(i, 4)},
];
export const CHECKS = [['range', '范围：高过这个数，不可能', 200, 900, 20, 900, v => v + ' ℃'], ['rate', '快慢：一秒变这么多，不可能', 1, 60, 1, 60, v => v + ' ℃'], ['freeze', '动静：这么久一点没变，不可能', 1, 40, 1, 40, v => v + ' 秒'], ['diff', '对比：和旁边那个差这么多，不可能', 1, 40, 1, 40, v => v + ' ℃']];
export function check(on, lim, rec) {
  let same = 0, dif = 0;
  for (let i = 1; i < N; i++) {
    const v = rec.a(i), p = rec.a(i - 1); same = Math.abs(v - p) < 1e-6 ? same + STEP : 0; dif = Math.abs(v - rec.b(i)) > lim.diff ? dif + STEP : 0;
    if (on.range && v > lim.range) return {i, by: 'range'}; if (on.rate && Math.abs(v - p) / STEP > lim.rate) return {i, by: 'rate'}; if (on.freeze && same >= lim.freeze) return {i, by: 'freeze'}; if (on.diff && dif >= 3) return {i, by: 'diff'};
  }
  return null;
}
// 三只热电偶，要把炉子稳在 200 度：用哪种办法合成一个数
export const HOW = [['one', '只用 1 号'], ['avg', '三个求平均'], ['max', '取最高的'], ['mid', '取中间的']];
export const FT = [['ok', '都是好的', T => T], ['zero', '1 号断线，读 0', () => 0], ['full', '1 号断线，读满格', () => 850], ['hi', '1 号偏高 40', T => T + 40], ['lo', '1 号偏低 40', T => T - 40]];
export const mix = (h, r) => h === 'one' ? r[0] : h === 'avg' ? (r[0] + r[1] + r[2]) / 3 : h === 'max' ? Math.max(...r) : [...r].sort((a, b) => a - b)[1];
export function oven(h, f) { const g = FT.find(x => x[0] === f)[2]; let T = 25; for (let k = 0; k < 4000; k++) { const m = mix(h, [g(T), T, T]); T += (m < 200 ? 1 : -1) * .2; T = Math.max(25, Math.min(420, T)); } return Math.round(T); }
export const taste = T => T < 170 ? ['生的', 'bad'] : T > 230 ? ['烤焦了', 'bad'] : ['正好', 'good'];
