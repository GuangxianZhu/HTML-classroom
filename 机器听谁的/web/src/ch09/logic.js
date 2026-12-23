// 第 9 章的规则（浏览器和 Node 通用）
// 后半截车厢在坡上被解开。push = 司机送信号才刹得住（管子一断就没了）；auto = 平时靠信号松着，管子一断就刹住
export const DUR = 22, CUT = 4, SLOPE = 1 / 75, HAND = .55; // HAND：手闸只顶得住一大半
export function roll(type, t) {
  const cut = t >= CUT, brake = !cut ? 1 : type === 'auto' ? 1 : 0, a = 9.8 * SLOPE * (1 - HAND) * 4.2, s = Math.max(0, t - CUT - 1.6); // ×4.2 是把几分钟压成十几秒
  return {cut, brake: cut && type === 'push' ? 0 : brake, v: cut && type === 'push' ? a * s : 0, x: cut && type === 'push' ? a * s * s / 2 : 0, front: cut ? Math.min(60, .35 * Math.max(0, t - CUT - .6) ** 2) : 0};
}
// 三通阀：比较主风管 P 和本车风缸 R。P 高 → 充气、松闸；P 低 → 把风缸里的气送进闸缸 C；一样 → 不动
export const FULL = 5; export const mk = () => ({P: FULL, R: FULL, C: 0, tgt: FULL, st: 'run'});
export function step(s, dt) {
  s.P += (s.tgt - s.P) * Math.min(1, dt * (s.tgt < .1 ? 5 : 2.2)); const e = .04;
  if (s.P > s.R + e) { s.st = 'run'; s.R += (s.P - s.R) * Math.min(1, dt * 1.1); s.C += (0 - s.C) * Math.min(1, dt * 2.4); if (s.C < .01) s.C = 0; }
  else if (s.P < s.R - e && s.C < s.R - .02) { s.st = 'on'; const q = Math.min((s.R - s.P), (s.R - s.C)) * Math.min(1, dt * 2.6) * .5; s.R -= q * .5; s.C += q * 1.25; if (s.C > s.R) s.C = s.R; }
  else s.st = s.C > .05 ? 'hold' : 'run'; return s;
}
export const settle = tgt => { const s = mk(); s.tgt = tgt; for (let i = 0; i < 2000; i++) step(s, .01); return s; };
// 八样东西，断电断气的时候该往哪边倒
export const OPT3 = {b: ['夹紧', '松开', '保持原样'], v: ['关上', '打开', '保持原样']};
export const FAIL = [
  {id: 'train', n: '火车刹车', k: 'b', a: 0, w: '夹紧。车停下来最坏也只是晚点。'},
  {id: 'lift', n: '电梯的抱闸', k: 'b', a: 0, w: '夹紧。轿厢悬在半空，松开就掉。平时通电把它撑开，一停电弹簧自己夹住。'},
  {id: 'gas', n: '燃气管上的阀', k: 'v', a: 0, w: '关上。没人看着火，就别再送燃气。'},
  {id: 'cool', n: '高温炉的冷却水阀', k: 'v', a: 1, w: '打开。炉子还是烫的，断了水会烧坏。费点水不要紧。'},
  {id: 'smoke', n: '楼道的排烟口', k: 'v', a: 1, w: '打开。着火时常常跟着停电，这时候最需要它开着。'},
  {id: 'door', n: '逃生门的电子锁', k: 'b', a: 1, w: '松开。停电的时候，人要能跑出去。'},
  {id: 'mag', n: '吊着钢板的磁铁', k: 'b', a: 0, w: '夹紧，也就是继续吸住。所以这类吊具用永磁铁，或者带备用电池。'},
  {id: 'grip', n: '夹着零件的机械手', k: 'b', a: 2, w: '保持原样。正夹着就接着夹，空着就别突然合上，旁边可能有人的手。'},
];
// 急停按钮：nc 平时通、按下断；no 平时断、按下通。ways = 几路
export const EF = [['none', '什么都没坏'], ['cut', '线断了'], ['weld', '触点粘住，按了没反应'], ['short', '两根线碰到一起'], ['dead', '控制电没了']];
export function estop(type, ways, f) {
  if (type === 'nc') {
    if (f === 'none') return {r: 'ok', t: '平时有信号，一按就断，机器停。'}; if (f === 'cut') return {r: 'ok', t: '线一断，信号没了，机器当场停下。坏了马上知道。'}; if (f === 'dead') return {r: 'ok', t: '没电就没有信号，机器停。'};
    if (ways === 2) return {r: 'ok', t: '这一路说“没按”，另一路说“按了”。按坏的算：停机，并且不许再启动，直到修好。'};
    return {r: 'bad', t: f === 'weld' ? '按下去，信号还在。机器以为没人按。' : '电从碰到的地方绕过了按钮。按不按都有信号。'};
  }
  if (f === 'none') return {r: 'ok', t: '平时没信号，一按就通，机器停。好的时候看不出差别。'}; if (f === 'short') return {r: 'ok', t: '等于有人一直按着，机器停下。'};
  if (ways === 2 && (f === 'cut' || f === 'weld')) return {r: 'late', t: '还剩一路能停。可是坏了的那一路没人知道，等另一路也坏就晚了。'};
  return {r: 'bad', t: {cut: '按到底也没有信号。更糟的是，出事之前没人知道线断了。', weld: '按下去没接通。机器接着转。', dead: '没电，按了也送不出信号。'}[f]};
}
