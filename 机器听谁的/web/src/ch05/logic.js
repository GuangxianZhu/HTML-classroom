// 第 5 章的仿真（浏览器和 Node 通用）：一张状态事件表，真的拿去飞一次。
// 数字：1500 m 放腿、40 m 开始用触地信号、每 10 ms 采一次、连续两次算触地、2.4 m/s 正常触地，照公开报告；
// 80 m/s 吊伞速度、燃料余量、推算高度的误差是本课取值。
export const G = 3.71, DT = .01, SAMPLE = 10;
export const STATES = [['leg', '放腿中', '吊在伞下，1500 m'], ['pwr', '动力下降', '发动机减速'], ['fin', '最后 40 米', '等脚碰地']];
export const EVENTS = [['td', '触地信号', '传感器'], ['h40', '高度到 40 米', '传感器'], ['tleg', '放腿时间到', '时间'], ['radar', '高度雷达没数据', '坏了'], ['man', '地面想插手', '人']];
// 每格的选项：k 代号，t 按钮上的字，s 表格里的短字
export const OPT = {
  'td.leg': [{k: 'keep', s: '不理', t: '不理它（但记录还留在内存里）'}, {k: 'clear', s: '不理，清掉记录', t: '不理它，并且把记录清掉'}, {k: 'land', s: '当真，停机', t: '当真：执行“已着陆”，锁死发动机'}],
  'h40.leg': [{k: 'trust', s: '信它，进最后 40 米', t: '信它，直接进“最后 40 米”'}, {k: 'ignore', s: '不信，接着放腿', t: '不信它（刚才还在 1500 米），接着放腿'}],
  'tleg.leg': [{k: 'go', s: '→ 动力下降', t: '甩掉降落伞，点火 → 动力下降'}, {k: 'wait', s: '继续等', t: '再等等看'}],
  'radar.leg': [{k: 'dead', s: '用推算高度', t: '改用推算的高度，接着走'}, {k: 'hover', s: '原地等雷达', t: '停住，等雷达恢复'}],
  'td.pwr': [{k: 'keep', s: '不理', t: '不理它（但记录还留在内存里）'}, {k: 'clear', s: '不理，清掉记录', t: '不理它，并且把记录清掉'}, {k: 'land', s: '当真，关发动机', t: '当真：关发动机'}],
  'h40.pwr': [{k: 'go', s: '开始看触地', t: '开始看触地信号 → 最后 40 米'}, {k: 'clearGo', s: '清掉旧记录，再开始看', t: '先清掉旧记录，再开始看触地 → 最后 40 米'}, {k: 'ignore', s: '不理', t: '不理它'}],
  'radar.pwr': [{k: 'dead', s: '用推算高度', t: '改用推算的高度，接着降'}, {k: 'hover', s: '悬停等雷达', t: '悬停，等雷达恢复'}, {k: 'off', s: '关发动机', t: '出故障了，关发动机'}],
  'td.fin': [{k: 'off', s: '关发动机 → 已着陆', t: '关发动机 → 已着陆'}, {k: 'ignore', s: '不理', t: '不理它，怕又是假的'}],
  'h40.fin': [{k: 'ignore', s: '不理（已经到过了）', t: '不理它（已经到过 40 米了）'}, {k: 'back', s: '退回动力下降', t: '退回“动力下降”，重新来一遍'}],
  'radar.fin': [{k: 'slow', s: '保持慢速，等触地', t: '保持慢速，只等触地信号'}, {k: 'calc', s: '按推算高度关机', t: '按推算的高度，算到 0 就关发动机'}, {k: 'off', s: '关发动机', t: '出故障了，关发动机'}],
};
// 这几格不用填：已经写好“不会发生”和理由
export const GIVEN = {
  'tleg.pwr': ['不会发生', '转到“动力下降”时，计时器已经停掉了。'], 'tleg.fin': ['不会发生', '转到“动力下降”时，计时器已经停掉了。'],
  'man.leg': ['不会发生', '信号从地球飞到火星要好几分钟，等命令到，早就落完了。'], 'man.pwr': ['不会发生', '信号从地球飞到火星要好几分钟，等命令到，早就落完了。'], 'man.fin': ['不会发生', '信号从地球飞到火星要好几分钟，等命令到，早就落完了。'],
};
export const CELLS = Object.keys(OPT);
export const ORIGINAL = {'td.leg': 'keep', 'td.pwr': 'keep', 'td.fin': 'off', 'h40.leg': 'ignore', 'h40.pwr': 'go', 'h40.fin': 'ignore', 'tleg.leg': 'go', 'radar.leg': 'dead', 'radar.pwr': 'dead', 'radar.fin': 'slow'};
export const GOOD = {...ORIGINAL, 'td.leg': 'clear', 'td.pwr': 'clear', 'h40.pwr': 'clearGo'};
// 四次试飞。jolt = 放腿时抖了多少毫秒
export const RUNS = [
  {id: 'r1', name: '1999 年那天', sub: '腿弹开时一抖，抖了 25 毫秒', jolt: 25},
  {id: 'r2', name: '雷达认错了人', sub: '把刚丢下去的隔热罩当成地面，报了一次“40 米”，然后没了数据', jolt: 8, false40: true, lostAt: 1420},
  {id: 'r3', name: '半路又抖一下', sub: '600 米雷达没数据，300 米机身一抖', jolt: 8, lostAt: 600, buzzAt: 300},
  {id: 'r4', name: '最后 20 米出毛病', sub: '高度在 40 米上下跳了一次，20 米时雷达没了数据', jolt: 8, jitter: true, lostAt: 20},
];
// 一次抖动 width 毫秒、从 phase 毫秒开始，按 10 ms 采样，采到几次“碰到了”
export const hits = (width, phase = 0) => { let n = 0; for (let t = 0; t <= 80; t += SAMPLE) if (t >= phase && t < phase + width) n++; return n; };
// 随便什么时候抖，有多大机会被连续采到两次
export const chance = width => Math.min(1, Math.max(0, (width - SAMPLE) / SAMPLE));

const A1 = (80 * 80 - 13 * 13) / (2 * 1360), A2 = (13 * 13 - 2.4 * 2.4) / (2 * 28);
const vRef = h => h > 1400 ? 80 : h > 40 ? Math.sqrt(169 + 2 * A1 * (h - 40)) : h > 12 ? Math.sqrt(2.4 ** 2 + 2 * A2 * (h - 12)) : 2.4;

export function fly(table, run) {
  let h = 1500, v = 82, t = 0, st = 'leg', on = false, dead = false, mem = null, legT = 0, burn = 0, look = false;
  let radar = 'ok', frozen = null, hover = false, calc = false, cause = null, slowFin = false, was40 = false, jittered = false, buzzed = false, lost = false, faked = false, hAct = 0;
  let contact = -1, out = null, vi = 0;
  const frames = [], log = [], used = {};
  const cell = (e, s = st) => { const id = e + '.' + s, k = table[id] ?? null; used[id] = k; return [k, id]; };
  const note = (txt, id, bad) => log.push({t, h, txt, id, bad});
  const off = (id, why) => { if (!dead) { on = false; dead = true; cause ||= {id, why}; } };
  const td = src => {
    const [k, id] = cell('td');
    if (st === 'fin') { if (k === 'off') { note('触地信号到 → 关发动机', id); on = false; dead = true; } else note(k ? '触地信号到，没理它' : '触地信号到，这一格是空的', id, true); return; }
    if (k === 'land') { note(`${src}，当真了 → 停机`, id, true); off(id, '把抖出来的假信号当真，在天上就“着陆”了。'); }
    else if (k === 'clear') { note(`${src}，记录清掉了`, id); mem = null; }
    else { note(`${src}，记录留在了内存里`, id, true); mem = id; }
  };
  const h40 = real => {
    const [k, id] = cell('h40');
    if (st === 'leg') {
      if (k === 'trust') { note('雷达报 40 米，信了 → 最后 40 米', id, true); st = 'fin'; on = true; slowFin = true; look = true; cause ||= {id, why: '人还在 1400 多米，就信了“40 米”，慢慢往下磨，燃料烧光。'}; if (mem) off(mem, ''); }
      else note(k ? '雷达报 40 米，不信它' : '雷达报 40 米，这一格是空的，程序没反应', id);
    } else if (st === 'pwr') {
      if (k === 'go' || k === 'clearGo') {
        if (k === 'clearGo') mem = null;
        note(k === 'clearGo' ? '到 40 米：清掉旧记录，开始看触地' : '到 40 米：开始看触地', id); st = 'fin'; look = true;
        if (mem) { note('一查记录：已经碰过地了 → 关发动机', mem, true); off(mem, '早先那次假触地一直留在记录里，到 40 米一查，就把发动机关了。'); }
      } else { note(k ? '到 40 米，没理它' : '到 40 米，这一格是空的', id, true); cause ||= {id, why: '到了 40 米却没开始看触地信号，脚碰了地，没人去关发动机。'}; }
    } else if (k === 'back') { note('又报 40 米 → 退回动力下降', id, true); st = 'pwr'; look = false; cause ||= {id, why: '高度跳一下就退回上一步，后面再也没有第二个“40 米”带它回来，触地时没人关发动机。'}; }
    else note(k ? '又报一次 40 米，不理' : '又报一次 40 米，这一格是空的', id);
  };
  const lose = () => {
    lost = true; const [k, id] = cell('radar'); radar = 'lost';
    if (k === 'dead') { note('雷达没数据，改用推算高度', id); radar = 'dead'; }
    else if (k === 'slow') { note('雷达没数据，保持慢速等触地', id); radar = 'slow'; }
    else if (k === 'calc') { note('雷达没数据，按推算高度关机', id, true); radar = 'dead'; calc = id; }
    else if (k === 'hover') { note('雷达没数据，停住等', id, true); hover = true; cause ||= {id, why: '雷达一直没回来，燃料先烧光了。'}; }
    else if (k === 'off') { note('雷达没数据 → 关发动机', id, true); off(id, '传感器坏了不等于要停机。发动机一关，飞船就成了石头。'); }
    else { note('雷达没数据，这一格是空的：程序一直用最后那个读数', id, true); frozen = h; cause ||= {id, why: '没写这一格，程序以为高度一直没变，没有接着减速。'}; }
  };
  for (let i = 0; i < 16000; i++) {
    // 事件
    if (i === 55) { const n = hits(run.jolt); if (n >= 2) td(`腿弹开一抖，触地信号亮了 ${run.jolt} 毫秒`); else note(`腿弹开一抖，只有 ${run.jolt} 毫秒，没凑够连续两次`, null); }
    if (run.false40 && !faked && t > .9) { faked = true; h40(false); }
    if (run.lostAt && !lost && h <= run.lostAt) lose();
    if (st === 'leg') { legT += DT; if (legT >= 1.5 && legT < 1.5 + DT * 1.5) { const [k, id] = cell('tleg'); if (k === 'go') { note('放腿时间到 → 甩伞，点火', id); st = 'pwr'; on = !dead; } else { note(k ? '放腿时间到，还在等' : '放腿时间到，这一格是空的', id, true); cause ||= {id, why: '没人让它进下一步，它就一直吊在伞下，80 米每秒砸到地上。'}; } } }
    if (run.buzzAt && !buzzed && h <= run.buzzAt) { buzzed = true; if (st !== 'leg') td('机身一抖，触地信号亮了 25 毫秒'); }
    const hm = frozen ?? (radar === 'dead' ? h * 1.02 + .4 : h);
    if (hm <= 40 && !was40 && contact < 0) { was40 = true; h40(true); }
    if (run.jitter && was40 && !jittered && h < 38) { jittered = true; h40(true); }
    if (calc && !dead && h <= 3) { note('算出来高度是 0 → 关发动机', calc, true); off(calc, '推算的高度差了 3 米，它在 3 米高就关了发动机。'); }
    // 运动
    if (contact < 0) {
      if (on) {
        burn += DT; if (burn > 56) { note('燃料烧光', null, true); on = false; dead = true; }
        const ref = hover ? 0 : st === 'fin' && slowFin ? Math.max(2.4, 13 - burn * .5) : radar === 'slow' ? 2.4 : vRef(hm);
        v += Math.max(-9 * DT, Math.min(6 * DT, ref - v));
      } else if (dead) v += G * DT * (1 - Math.min(.9, (v / 190) ** 2));
      else v += (80 - v) * DT;
      h -= v * DT;
      if (h <= 0) { h = 0; contact = t; vi = v; note(`碰到地面，${v.toFixed(1)} 米每秒`, null, v > 3.2); if (v > 3.2) { out = 'crash'; } else td('脚碰到地面'); if (out !== 'crash' && dead) out = 'safe'; }
    } else if (!out) { if (dead) out = 'safe'; else if (t - contact > 1.4) { out = 'tip'; cause ||= {id: 'td.' + st, why: '脚碰到地了，没人关发动机，飞船被自己掀翻。'}; } }
    if (i % 5 === 0) frames.push({t, h, v: contact >= 0 && out !== 'tip' ? 0 : v, on, st, mem: !!mem, hm, jolt: i >= 55 && i < 62 || run.buzzAt && buzzed && h > run.buzzAt - 6, chute: st === 'leg' && !on, out, contact});
    t += DT; if (contact >= 0 && t - contact > 3.4) break;
  }
  if (!out) out = 'crash';
  if (out === 'safe') cause = null;
  return {frames, log, out, vi, cause, used, tEnd: t, tHit: contact};
}
export const verdict = r => r.out === 'safe' ? `安全着陆，${r.vi.toFixed(1)} 米每秒` : r.out === 'tip' ? '翻了' : `撞毁，${r.vi.toFixed(0)} 米每秒`;
