// 第 1 章的规则（浏览器和 Node 通用）
// 50 公里/时撞墙，车头在 75 毫秒里压扁 0.6 米；人没被挡住之前接着往前跑
export const V0 = 50 / 3.6, TC = 75, DUR = 130;
export const acc = v => v / (TC / 1000); // 车厢的减速度
export const crush = t => t <= 0 ? 0 : t >= TC ? .6 : .6 * (1 - (1 - t / TC) ** 2);
export const fly = (t, v = V0) => t <= 0 ? 0 : t <= TC ? .5 * acc(v) * (t / 1000) ** 2 : .5 * acc(v) * (TC / 1000) ** 2 + v * (t - TC) / 1000; // 人相对车厢往前跑了多远
export const GAPB = .3, GAPW = .5; // 头到鼓好的气囊、头到方向盘
export const deadline = v => Math.sqrt(2 * GAPB / acc(v)) * 1000; // 气囊必须在这之前鼓好（毫秒）
export const SEE = 12, THINK = 3, ACT = 30;
export function crash(key, t) {
  const on = key === 'run', t1 = SEE, t2 = SEE + THINK, t3 = t2 + ACT, bag = !on || t < t2 ? 0 : Math.min(1, ((t - t2) / ACT) ** .7), d = fly(t), hit = on ? 57 : 73;
  const x = on ? d < GAPB ? d : GAPB + .11 * (1 - Math.exp(-(t - hit) / 22)) : Math.min(GAPW, d); // 头往前移的距离
  return {t, crush: crush(t), bag, x, sag: on ? Math.max(0, Math.min(1, (t - hit) / 60)) : 0, hit: t >= hit, ph: !on ? 'dead' : t < 0 ? 'idle' : t < t1 ? 'see' : t < t2 ? 'think' : t < t3 ? 'act' : 'done', g: t > 0 && t < TC ? Math.round(acc(V0) / 9.8) : 0};
}
// 三段时间赛跑
export function race(see, think, act) {
  const sum = see + think + act, bad = [30, 50, 70].filter(k => sum > deadline(k / 3.6)), r = [];
  if (see < 8) r.push('看得太急：过个减速带，也会当成撞车炸开。'); if (act < 22) r.push('鼓得太猛：气囊自己就会把人打伤。'); if (bad.length) r.push(`来不及：${bad.join('、')} 公里/时撞上去，头先到。`);
  return {sum, ok: !r.length, r, bad};
}
// 自动门：谁在看、谁在想、谁在动、谁在送电送信
export const ROLE = [['see', '看'], ['think', '想'], ['act', '动'], ['feed', '送电送信']];
export const PARTS = [['门头上的雷达探头', 'see', '看有没有人走近。'], ['门缝里的光电', 'see', '看有没有东西夹在中间。'], ['门到位开关', 'see', '看门开到头没有。它看的是机器自己。'], ['控制盒', 'think', '收到各路消息，决定开还是关。'], ['电机和皮带', 'act', '真正推着门走。'], ['电子门锁', 'act', '也是动手的：伸出去，缩回来。'], ['“请勿依靠”的灯', 'act', '灯是动给人看的。'], ['电源', 'feed', '它一停，前面三样全停。'], ['信号线', 'feed', '看见了，送不到，等于没看见。']];
export const SYM = [
  {q: '人走近，门不动。用手挡住光电，控制盒上的灯会闪。雷达那盏灯从来不闪。', a: 'see', w: {see: '光电的消息能到，说明控制盒活着。雷达这一路没有消息，坏在“看”。', think: '控制盒对光电有反应，它还在想。', act: '电机还没轮到，控制盒根本没收到“有人”。', feed: '光电那一路是通的，电源没问题。雷达自己的线也值得顺手查。'}},
  {q: '人走近，控制盒上“开门”的灯亮了，门不动。用手推门，很顺。', a: 'act', w: {see: '它看见了，所以才亮“开门”。', think: '它也想清楚了，命令都发了。', act: '看见了，想好了，就是没动。查电机、皮带和给电机的那根线。', feed: '控制盒有电。电机那一路的线可以和电机一起查。'}},
  {q: '雷达灯闪，光电灯也闪，控制盒上“开门”的灯不亮。', a: 'think', w: {see: '两只眼睛都看见了。', think: '消息都到了，它没做决定。查设置：是不是切到了“常闭”？', act: '还没有命令，不怪它。', feed: '灯都亮，电是有的。'}},
  {q: '所有的灯都不亮，门用手能推开。', a: 'feed', w: {see: '一只眼睛坏了，别的灯还会亮。', think: '控制盒坏了，探头自己的灯多半还亮着。', act: '电机坏了不影响灯。', feed: '全都没反应，先看它们共用的东西：电源。'}},
];
// 流水线踢废品：相机到推杆 1.2 m；看 40 + 想 60 + 推杆伸出 80 毫秒
export const D = 1.2, LAT = .18;
export function kick(mode, val, v, k = 0) { const j = (k % 3 - 1) * .004, wait = mode === 'time' ? val : val / v; const pos = v * (LAT + wait) + j; return {pos, off: pos - D, ok: Math.abs(pos - D) <= .06}; }
export const best = v => D / v - LAT; // 按时间等，要等这么久
