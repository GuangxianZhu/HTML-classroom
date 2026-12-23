// 第 10 章的规则（浏览器和 Node 通用）
export const P0 = 1380; // 1 号机热功率，兆瓦（电功率 46 万千瓦，热功率约 138 万千瓦）
// 停堆 s 秒后的余热占满功率的比例：常用的估算式，按运行一年算
export const decay = s => .0622 * (Math.max(s, 1) ** -.2 - (Math.max(s, 1) + 3.15e7) ** -.2);
export const heat = s => P0 * decay(s); export const boil = mw => mw * 1000 / 2257 * 3.6; // 每小时烧干多少吨 100 度的水
export const DUR = 40, T0 = 14 * 60 + 46; // 从 14:46 起，返回钟点（分钟）
export const clock = t => t < 5 ? T0 + t * .5 : t < 11 ? T0 + 2.5 + (t - 5) / 6 * 30 : t < 16 ? T0 + 32.5 + (t - 11) / 5 * 18.5 : t < 18 ? T0 + 51 + (t - 16) : T0 + 53 + (t - 18) / 22 * 280;
export function story(open, t) {
  const m = clock(t), q = t > .4 && t < 4 ? 1 : 0, sec = Math.max(1, (m - T0) * 60), hit = t >= 16, lost = t >= 17, ic = t >= 6.5 && (!lost || open), dry = lost && !open ? Math.min(1, (t - 17) / 17) : 0;
  return {m, q, mw: t < .8 ? P0 : heat(sec), power: t < 1.6 ? 'net' : t < 2.6 ? 'none' : lost ? 'none' : 'diesel', ic, lost, hit, wave: t < 11 ? 0 : t < 17 ? (t - 11) / 6 : t < 24 ? 1 : Math.max(0, 1 - (t - 24) / 6), level: 1 - dry, melt: Math.max(0, (dry - .55) / .45), rods: Math.min(1, Math.max(0, (t - .8) / .7))};
}
export const hhmm = m => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
// 停机以后还剩什么
export const LEFT = [['hot', '烫'], ['spin', '还在转'], ['press', '憋着压力'], ['hang', '悬着重物'], ['elec', '存着电'], ['react', '还在反应']];
export const MC = [
  {id: 'spin', n: '洗衣厂的脱水机', a: ['spin'], w: {spin: '几百公斤湿床单，断电以后还要转好几分钟。盖子要等停稳了才许开。'}},
  {id: 'press', n: '液压机', a: ['press', 'hang'], w: {press: '泵停了，管子里的油还憋着劲，松一个接头就喷出来。', hang: '几吨重的滑块停在半空，漏油就会慢慢掉下来。检修要塞安全块。'}},
  {id: 'vfd', n: '变频器的电柜', a: ['elec', 'hot'], w: {elec: '里面的大电容，拉了闸还能电死人，要等几分钟放完。', hot: '散热片刚停的时候能烫伤手。'}},
  {id: 'glue', n: '煮胶水的反应罐', a: ['hot', 'react', 'press'], w: {hot: '一罐胶几百升，凉下来要大半天。', react: '停了搅拌，它自己还在变、还在发热。搅拌一停，热散不出去，反而更危险。', press: '一热，罐里的压力跟着涨。'}},
  {id: 'crane', n: '吊着货的天车', a: ['hang'], w: {hang: '货还在头顶上。停电的时候靠抱闸夹住，不许有人从下面走。'}},
];
// 汽轮机停机：转子还要转 14 分钟，轴承还要散热。oil 油泵再转几分钟，cool 冷却再开几分钟，bat 有没有备用电池
export const STOPT = 14;
export function coast(oil, cool, bat, out) { const o = []; let T = 62, w = 1, burn = null, hot = null; const oilOn = t => out ? bat && t < oil : t < oil, coolOn = t => out ? bat && t < cool : t < cool; for (let t = 0; t <= 60; t += .1) { w = t >= STOPT ? 0 : (1 - t / STOPT) ** 1.4; const rub = w > .01 && !oilOn(t); T += (rub ? 55 * w + 8 : w * 2.5 + 1.1) * .1 - (oilOn(t) ? 1.2 : 0) * .1 - (coolOn(t) ? 2.6 : .12) * .1 * Math.max(0, (T - 35) / 30); if (T > 120 && burn == null) burn = t; if (T > 85 && hot == null) hot = t; o.push([t, w, T]); } return {o, burn, hot, max: Math.max(...o.map(p => p[2])), ok: burn == null && hot == null, t: burn != null ? '轴承烧了：没有油，转子还在转。' : hot != null ? '转子停了，热还在往轴承里跑，烤坏了密封。' : '平安停下来。'}; }
