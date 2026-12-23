// 第 12 章的规则（浏览器和 Node 通用）
// 2003-08-14 下午：断线的时刻；加载只有 Star–South Canton 有公开的 82% → 120%
export const DUR = 38; const hm = (h, m) => h * 60 + m;
export const TRIP = [[hm(14, 2), '第一条 345 千伏线碰到树，断开'], [hm(15, 5), '第二条主线下垂，碰到树'], [hm(15, 32), '第三条，它接过了别人的电，更烫、垂得更低'], [hm(15, 41), '第四条，电流从 82% 跳到 120%'], [hm(16, 6), '最后一条要紧的线断开']];
export const clock = t => t < 3 ? 838 + t * 1.4 : t < 6 ? 842.2 + (t - 3) * 4 : t < 12 ? 854 + (t - 6) * 9 : t < 24 ? 908 + (t - 12) * 4.9 : t < 28 ? 966.8 + (t - 24) * .9 : 970.4 + (t - 28) * .45;
export function story(alarm, t) {
  const m = clock(t), cut = alarm && m >= 912, n = alarm ? Math.min(2, TRIP.filter(x => m >= x[0]).length) : TRIP.filter(x => m >= x[0]).length, dumb = !alarm && m >= 854, casc = alarm ? 0 : Math.min(1, Math.max(0, (m - 970.5) / 2.6));
  return {m, n, dumb, cut, casc, load: [62, 70, 78, 96, 120, 0][n] - (cut ? 24 : 0), people: casc >= 1 ? 5000 : Math.round(5000 * casc ** 2 / 50) * 50};
}
export const hhmm = m => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
// 五条线一起扛：断一条，别的多分一点
export const LINE = [['甲', 30, 150], ['乙', 25, 120], ['丙', 20, 100], ['丁', 15, 70], ['戊', 10, 45]]; // 名字、分担的份、最多扛多少
export const share = (total, up) => { const s = LINE.reduce((a, l, i) => a + (up[i] ? l[1] : 0), 0); return LINE.map((l, i) => up[i] && s ? total * l[1] / s : 0); };
export function fall(total, first) { const up = LINE.map((_, i) => i !== first), log = [{up: [...up], f: share(total, up), hit: first}]; for (let k = 0; k < 6; k++) { const f = share(total, up); let w = -1, r = 1; f.forEach((x, i) => { if (up[i] && x / LINE[i][2] > r + 1e-9) { r = x / LINE[i][2]; w = i; } }); if (w < 0) break; up[w] = false; log.push({up: [...up], f: share(total, up), hit: w}); } return {log, ok: up.filter(Boolean).length === 4, dark: !up.some(Boolean), left: up.filter(Boolean).length}; }
export const SAFE = (() => { for (let t = 400; t > 0; t -= 5) if (LINE.every((_, i) => fall(t, i).ok)) return t; })();
// 三道防线 × 三种日子
export const DEF = [['beat', '心跳：报警系统每秒报一声“我还活着”，不报就响铃'], ['shed', '自动减负：线太热，马上关掉一小片用电'], ['split', '分区：撑不住时，和邻居切开']];
export const DAY = [{id: 'mute', n: '报警器自己哑了', t: '2003 年那天下午'}, {id: 'storm', n: '雷暴，三条线两秒内全断', t: '人来不及反应'}, {id: 'next', n: '隔壁州先倒了', t: '不是自己的错'}];
export function day(d, k) {
  if (k === 'mute') return d.beat ? {ok: true, n: 0, t: '报警系统一停，铃就响了。值班的人改用电话问，在第二条线断开后手动减了负荷。'} : d.split || d.shed ? d.shed ? {ok: true, n: 40, t: '没人知道出事了，靠自动减负硬扛下来，停了一小片。'} : {ok: false, n: 900, t: '一个小时里没人知道。最后切开了，自己这一片全黑。'} : {ok: false, n: 5000, t: '一个小时里没人知道。倒的时候，把邻居全拖下去。'};
  if (k === 'storm') return d.shed ? {ok: true, n: 60, t: '半秒内关掉一小片，剩下的线扛住了。'} : d.split ? {ok: false, n: 900, t: '切开了，邻居没事，自己这一片全黑。'} : {ok: false, n: 5000, t: '值班的人刚拿起电话，已经全倒了。'};
  return d.split ? {ok: true, n: 0, t: '和隔壁切开，自己照常。'} : {ok: false, n: 3000, t: '隔壁的窟窿太大，一起被拖下去。'};
}
// 工厂三级开关：电机旁、车间、总闸，各等多久才跳。电机短路，该只跳最近的
export const SW = [['dev', '电机旁的开关'], ['shop', '车间的开关'], ['main', '全厂总闸']];
export const FAULT = [['dev', '电机短路', 0], ['shop', '车间的线短路', 1], ['main', '总闸后面的铜排短路', 2]];
export function trip(d, lv) { const c = SW.map((s, i) => [i, d[s[0]]]).filter(([i]) => i >= lv), mn = Math.min(...c.map(x => x[1])), who = c.filter(x => x[1] - mn < .15).map(x => x[0]), t = mn; const over = Math.max(...who); return {who, over, t, slow: t > .8, ok: who.length === 1 && who[0] === lv && t <= .8, say: t > .8 ? '等太久，线着火了。' : over === lv && who.length === 1 ? '只跳了最近的一个。' : ['', '整个车间停电，别的电机陪着停。', '全厂停电。'][over]}; }
