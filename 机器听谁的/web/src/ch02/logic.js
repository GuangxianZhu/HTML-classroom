// 第 2 章的规则（浏览器和 Node 通用）
// 三里岛：线圈断电（命令 = 关）灯就灭，阀芯没跟着回去。142 分钟后才有人把上游的截止阀关上
export const STUCK = 5, CLOSED = 142, DUR = 24;
export const minute = t => t < 6 ? 0 : (t - 6) / (DUR - 7) * CLOSED;
export function story(t) {
  const m = Math.min(CLOSED, minute(t)), cmd = t >= 2 && t < STUCK, real = t < 2 ? 0 : Math.min(1, (t - 2) / .4), block = m >= CLOSED;
  return {m, cmd, lamp: cmd, real, block, flow: block ? 0 : real, press: t < 2 ? .7 + t * .14 : t < 5 ? .98 - (t - 2) * .12 : Math.max(.3, .62 - (t - 5) * .02), leak: Math.min(.36 * m / 100, .36 + Math.max(0, m - 100) * .0015)};
}
// 灯接在哪儿：命令 / 阀杆位置 / 阀后面的结果
export const WIRE = [['cmd', '接在命令上', '线圈有电就亮'], ['stem', '接在阀杆上', '阀杆抬起来才亮'], ['flow', '接在阀后的管子上', '管子里有东西流过才亮']];
export const CASES = [
  {id: 'c', n: '叫它关，关了', cmd: 0, stem: 0, disc: 0}, {id: 'o', n: '叫它开，开了', cmd: 1, stem: 1, disc: 1},
  {id: 'so', n: '叫它关，卡在开', cmd: 0, stem: 1, disc: 1}, {id: 'sc', n: '叫它开，卡在关', cmd: 1, stem: 0, disc: 0},
  {id: 'br', n: '杆断了，阀芯没跟着回', cmd: 0, stem: 0, disc: 1}, {id: 'lk', n: '关着，一直有点漏', cmd: 0, stem: 0, disc: 0, leak: .12},
];
export const lamp = (w, c) => w === 'cmd' ? c.cmd : w === 'stem' ? c.stem : c.disc || c.leak ? 1 : 0;
export const honest = (w, c) => lamp(w, c) === c.disc;
export const score = w => CASES.filter(c => honest(w, c)).length;

// 一只阀的监视：两个到位开关（全开、全关）+ 时限
export const RULES = [['open', '叫它开，到时间还没到“全开” → 报警'], ['close', '叫它关，到时间还没到“全关” → 报警'], ['drift', '没人叫它，它自己离开了 → 报警'], ['both', '“全开”和“全关”同时亮 → 报警']];
export const NORMAL = 1.2, COLD = 2.1, LATE = 4;
export const TESTS = [
  {id: 'norm', n: '正常开、正常关', t: '走 1.2 秒', want: false}, {id: 'cold', n: '冬天，动得慢', t: '走 2.1 秒，没坏', want: false},
  {id: 'stC', n: '卡在关', t: '叫它开，一动不动', want: true, rule: 'open'}, {id: 'half', n: '卡在半路', t: '开到一半停住', want: true, rule: 'open'},
  {id: 'stO', n: '关不回去', t: '三里岛那一种', want: true, rule: 'close'}, {id: 'self', n: '自己开了', t: '没人叫它', want: true, rule: 'drift'},
  {id: 'both', n: '开关粘住', t: '两个到位灯一起亮', want: true, rule: 'both'},
];
export const END = 14;
const cmdAt = (id, t) => id === 'self' ? 0 : t >= 1 && t < 8 ? 1 : 0;
export function pos(id, t) { // 阀的真实位置 0 关 1 开
  const T = id === 'cold' ? COLD : NORMAL, up = Math.min(1, Math.max(0, (t - 1) / T)), dn = Math.min(1, Math.max(0, (t - 8) / T));
  if (id === 'self') return Math.min(1, Math.max(0, (t - 4) / 3)); if (id === 'stC') return 0; if (id === 'half') return Math.min(.5, up) - Math.min(.5, dn); if (id === 'stO') return t < 8 ? up : 1 - Math.min(.12, dn); return up - dn;
}
export const sw = (id, t) => { const p = pos(id, t); return {p, cmd: cmdAt(id, t), o: p > .97, c: p < .03 || id === 'both'}; };
export function monitor(rules, T, id) {
  let since = -99, last = 0, al = null, why = '';
  for (let t = 0; t <= END && al == null; t += .02) {
    const s = sw(id, t); if (s.cmd !== last) { since = t; last = s.cmd; } const el = t - since;
    if (rules.both && s.o && s.c) { al = t; why = 'both'; } else if (rules.open && s.cmd && el > T && !s.o) { al = t; why = 'open'; } else if (rules.close && !s.cmd && since > 0 && el > T && !s.c) { al = t; why = 'close'; } else if (rules.drift && !s.cmd && since < 0 && !s.c) { al = t; why = 'drift'; }
  }
  const x = TESTS.find(q => q.id === id), t0 = {stC: 1, half: 1, stO: 8, self: 4, both: 1}[id], late = al != null && x.want && al - t0 > LATE + .1;
  if (!x.want) return {ok: al == null, al, why, say: al == null ? '没有误报。' : `误报。阀没坏，只是还在路上，${T} 秒太急了。`};
  if (al == null) return {ok: false, al, why, say: '没人发现。缺一条规则。'};
  return {ok: !late, al, why, say: late ? `${(al - t0).toFixed(1)} 秒后才报警，太晚了。时限要短一点。` : `${(al - t0).toFixed(1)} 秒后报警。`};
}
// 四台机器：哪个信号最能证明“真的做到了”
export const EVID = [
  {id: 'fan', n: '排风扇', f: '皮带断了，电机空转', o: ['接触器吸合了', '电机在转', '出风口有风'], a: 2, w: ['接触器吸合，只说明电送出去了。', '电机确实在转，扇叶没转。', '你要的是风，就去量风。皮带断、扇叶掉、风口堵，全能发现。']},
  {id: 'grip', n: '机械手', f: '零件没了，手指夹了个空', o: ['夹紧命令发了', '气缸走到底了', '手指停在零件的宽度上'], a: 2, w: ['命令发了，和夹没夹到没关系。', '夹空的时候，气缸恰恰会走到底。', '停在零件的宽度上，才说明中间有东西。']},
  {id: 'heat', n: '烤箱', f: '加热丝烧断了，谁最先告诉你？', o: ['继电器吸合了', '加热丝有电流', '温度在往上走'], a: 1, w: ['继电器照样吸合，它不知道后面断了。', '丝一断，电流马上变零，一秒就知道。', '也能发现，可是要等好几分钟，温度才看得出不对。留着当第二道。']},
  {id: 'lock', n: '电梯门锁', f: '门没关严，锁舌伸在空气里', o: ['上锁命令发了', '锁舌伸出来了', '锁舌伸出来，而且门关着'], a: 2, w: ['命令不等于动作。', '锁舌真的伸出来了，只是没插进门里。', '两个一起成立，门才真的锁住。电梯就是要两个都看。']},
];
