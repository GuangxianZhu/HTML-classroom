// 第 4 章的规则（浏览器和 Node 通用）
// 一挡的齿套：good 顺滑 / sticky 今天发涩。time = 到时间就当咬上了；pos = 看到到位才算，没到就退回来再推
export const DUR = 7;
export function shift(rule, sticky, t) {
  const go = Math.max(0, t - 1), s = x => Math.max(0, Math.min(1, x)); let p, prog, v = 0, note = '';
  if (!sticky) { p = s(go / .4); prog = rule === 'time' ? go >= .8 ? 2 : go > 0 ? 1 : 0 : p >= 1 ? 2 : go > 0 ? 1 : 0; v = go > .8 ? 5 * (go - .8) : 0; }
  else if (rule === 'time') { p = go < 4 ? Math.min(.46, go / .4 * .5) + (go > .3 && go < 4 ? .015 * Math.sin(go * 60) : 0) : s(.46 + (go - 4) * 8); prog = go >= .8 ? 2 : go > 0 ? 1 : 0; v = go > 4.07 ? 14 * Math.min(1, (go - 4.07) * 6) + 5 * (go - 4.07) : 0; note = go > .8 && go < 4 ? 'spin' : go >= 4 ? 'jump' : ''; }
  else { const a = go % 1.1, k = Math.floor(go / 1.1); if (k < 1) p = a < .7 ? Math.min(.46, a / .4 * .5) : s(.46 - (a - .7) * 1.6); else p = k === 1 ? Math.min(1, a / .45) : 1; prog = p >= 1 ? 2 : go > 0 ? 1 : 0; v = go > 1.9 ? 5 * (go - 1.9) : 0; note = go > .7 && go < 1.1 ? 'retry' : ''; }
  return {p, prog, real: p >= .97 ? 2 : p > .02 ? 1 : 0, v: Math.min(40, v), note, spin: note === 'spin' ? 1 : 0};
}
export const STN = ['空挡', '正在挂', '挂好了'];
// 三种开法（按公开介绍的两电机混动写的简化条件）
export const MODES = {EV: ['只用电', '电池给驱动电机供电，发动机歇着。'], HV: ['发动机发电', '发动机带着发电机转，发出来的电给驱动电机，多的存进电池。'], EN: ['发动机直连', '离合器接上，发动机直接带车轮，少绕一圈。']};
export const mode = (v, p, low) => v >= 70 && p < .4 ? 'EN' : p >= .45 || low ? 'HV' : 'EV';
// 四根箭头，每根写什么条件
export const ARROW = [
  {id: 'a1', f: 'EV', t: 'HV', n: '只用电 → 发动机发电', o: [['deep', '踩深了'], ['both', '踩深了，或者电量低了'], ['ten', '每隔 10 秒']], a: 'both'},
  {id: 'a2', f: 'HV', t: 'EV', n: '发动机发电 → 只用电', o: [['lift', '油门松了'], ['ok', '油门松了，而且电量够'], ['none', '没写']], a: 'ok'},
  {id: 'a3', f: 'HV', t: 'EN', n: '发动机发电 → 直连', o: [['v', '车速过 75'], ['vp', '车速过 75，而且踩得不深']], a: 'vp'},
  {id: 'a4', f: 'EN', t: 'HV', n: '直连 → 发动机发电', o: [['v75', '车速低于 75'], ['v65', '车速低于 65'], ['v65p', '车速低于 65，或者踩深了']], a: 'v65p'},
];
export const RIGHT = Object.fromEntries(ARROW.map(a => [a.id, a.a]));
export const COURSE = [
  {id: 'jam', n: '堵车一小时', T: 150, st: 'EV', v: t => 8 + 6 * Math.sin(t * .4), p: () => .15, k: 3}, {id: 'town', n: '起步猛踩一脚，然后慢慢开', T: 90, st: 'EV', v: t => Math.min(40, t * 6), p: t => t > 1 && t < 9 ? .8 : .2, k: 1},
  {id: 'merge', n: '踩到底上高速', T: 30, st: 'HV', v: t => Math.min(100, 35 + t * 4), p: t => t < 17 ? .9 : .25, k: 1}, {id: 'cruise', n: '高速上跟着车流，75 上下', T: 90, st: 'HV', v: t => 76 + 5 * Math.sin(t * .55), p: () => .25, k: 1},
  {id: 'pass', n: '高速上超车', T: 40, st: 'EN', v: t => 88, p: t => t > 12 && t < 24 ? .95 : .25, k: 1},
];
export function drive(R, id) {
  const c = COURSE.find(x => x.id === id), dt = .1, log = []; let s = c.st, soc = 50, in0 = 0, sw = 0, weak = 0, hv = 0, dead = -1, why = null;
  for (let t = 0; t < c.T; t += dt) {
    const v = c.v(t), p = c.p(t), el = t - in0; let n = s;
    if (s === 'EV') { if (R.a1 === 'ten' ? el > 10 : p > .5 || R.a1 === 'both' && soc < 30) n = 'HV'; } else if (s === 'HV') { if (v > 75 && (R.a3 === 'v' || p < .4)) n = 'EN'; else if (v < 70 && (R.a2 === 'lift' ? p < .3 : R.a2 === 'ok' ? p < .3 && soc > 45 : false)) n = 'EV'; } else if (R.a4 === 'v75' ? v < 75 : v < 65 || R.a4 === 'v65p' && p > .6) n = 'HV';
    if (n !== s) { sw++; s = n; in0 = t; } if (s === 'EV') soc -= .2 * c.k * dt + p * .1 * dt; else if (s === 'HV') { soc = Math.min(80, soc + (p > .5 ? .2 : .9) * dt); hv += dt; } if (s === 'EN' && p > .6) weak += dt; if (soc <= 0 && dead < 0) { dead = t; } log.push({t, s, v, p, soc: Math.max(0, soc)}); if (dead >= 0) break;
  }
  if (dead >= 0) why = ['a1', '电用光了，停在路上。发动机一直不知道该帮忙。']; else if (id === 'jam' && sw > 12) why = [R.a1 === 'ten' ? 'a1' : 'a2', `来回换了 ${sw} 次。刚发一点电就切回去，马上又不够。`]; else if (id === 'town' && hv > 60) why = ['a2', '早就慢下来了，发动机还在响，回不到只用电。']; else if (weak > 1.5) why = [id === 'merge' || R.a3 === 'v' && R.a4 === 'v65p' ? 'a3' : 'a4', '踩到底，车没劲。直连只有一个挡，这时候该让两个一起使劲。']; else if (id === 'cruise' && sw > 4) why = ['a4', `一分半钟换了 ${sw} 次。进和出是同一个数，车速一晃就跳。`]; else if (id === 'town' && sw > 4) why = ['a1', `平平常常一段路，换了 ${sw} 次。时间到了不是理由。`];
  return {ok: !why, why, sw, log, id, n: c.n, T: c.T};
}
// 空压机：低于 lo 启动，高于 hi 停
export const USE = [['小', .3], ['中', 1], ['大', 1.9]];
export function comp(lo, hi, u) { let P = 7, on = 0, st = 0, min = 9, max = 0, log = []; for (let t = 0; t < 10; t += .01) { if (!on && P < lo) { on = 1; st++; } else if (on && P > hi) on = 0; P += ((on ? 2.4 : 0) - u) * .01; min = Math.min(min, P); max = Math.max(max, P); log.push([t, P, on]); } const r = []; if (st > 3) r.push(`10 分钟启动 ${st} 次，电机会烧`); if (min < 5.45) r.push('气压掉到 5.5 以下，工具没劲'); if (max > 8.55) r.push('气压超过 8.5，安全阀喷气'); return {st, min, max, log, ok: !r.length, r}; }
