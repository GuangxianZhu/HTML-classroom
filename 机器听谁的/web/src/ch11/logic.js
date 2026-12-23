// 第 11 章的规则（浏览器和 Node 通用）。t 从 21:34:42（两架飞机的机器同时发出提醒）数起，50 秒后是 21:35:32
export const DUR = 50, FL = 36000;
export const EV = [[0, '两架飞机的机器同时提醒：附近有飞机。'], [7, '管制员叫图-154：<b>下降。</b>'], [14, '两台机器商量好了：图-154 <b>爬升</b>，757 <b>下降</b>。'], [21, '管制员又叫了一遍图-154：<b>快下降。</b>'], [28, '757 的机器：下降得再快一点。'], [37, '757 向管制员报告：我在按机器的指令下降。'], [42, '图-154 的机器：<b>爬升，再快一点。</b>']];
// 谁听谁：tu、dh 各取 atc（管制员）/ tcas（机器）
// 先花 8 秒把机头推下去（拉起来），再按固定快慢升降；1110 英尺 = 撞上的高度 34890 英尺
const ramp = (t, t0, total) => { const x = Math.max(0, t - t0), v = total / (DUR - t0 - 4); return x < 8 ? v * x * x / 16 : v * (x - 4); };
export const alt = (who, how, t) => who === 'tu' ? how === 'atc' ? FL - ramp(t, 11, 1110) : FL + ramp(t, 17, 1000) : how === 'atc' ? FL : FL - ramp(t, 16, 1110);
export const gap = (a, b, t) => Math.abs(alt('tu', a, t) - alt('dh', b, t));
export const out = (a, b) => { const g = gap(a, b, DUR); return {g, hit: g < 180, t: g < 180 ? '撞上了' : `差 ${Math.round(g / 3.28 / 10) * 10} 米，错开`}; };
export const atc = t => t >= 21 ? '快下降' : t >= 7 ? '下降' : '', tTu = t => t >= 42 ? '爬升，再快点' : t >= 14 ? '爬升' : '有飞机', tDh = t => t >= 28 ? '下降，再快点' : t >= 14 ? '下降' : '有飞机';
export const clock = t => { const s = 34 * 60 + 42 + t; return `21:${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
// 天车听谁的：五个能下命令的，从大到小排
export const BOSS = [['es', '急停按钮'], ['lim', '到头开关'], ['hand', '现场手柄'], ['room', '中控室'], ['auto', '自动程序']];
export const START = ['auto', 'room', 'hand', 'lim', 'es'];
export const CASE = [
  {id: 1, n: '有人按下急停', t: '自动程序正往右开', c: {es: 'stop', auto: 'right'}, want: 'stop', bad: '急停按了，天车还在走。'},
  {id: 2, n: '急停按着，手柄往左推', t: '急停要管住所有人', c: {es: 'stop', hand: 'left'}, want: 'stop', bad: '急停还按着，手柄一推就动了。'},
  {id: 3, n: '开到头了，手柄还往右推', t: '右边是墙', c: {lim: 'right', hand: 'right'}, want: 'stop', bad: '撞墙了。'},
  {id: 4, n: '开到头了，手柄往左推', t: '往回走应该放行', c: {lim: 'right', hand: 'left'}, want: 'left', bad: '到头以后哪边都走不了。'},
  {id: 5, n: '中控叫往右，现场的人按着停', t: '现场的人看得见下面', c: {hand: 'stop', room: 'right'}, want: 'stop', bad: '吊着的货从现场那个人头上过去了。'},
  {id: 6, n: '自动往右，中控叫停', t: '中控发现不对', c: {room: 'stop', auto: 'right'}, want: 'stop', bad: '中控喊停，自动程序当没听见。'},
];
export function obey(order, c) { // 从最大的问起；到头开关只拦那一个方向
  for (let i = 0; i < order.length; i++) { const k = order[i], v = c[k]; if (!v) continue; if (k === 'lim') { const low = obey(order.slice(i + 1), c); return low.a === v ? {a: 'stop', by: 'lim'} : low; } return {a: v, by: k}; } return {a: 'stop', by: null};
}
export const judge = o => CASE.map(x => { const r = obey(o, x.c); return {...x, r, ok: r.a === x.want}; });
export const RIGHT = ['es', 'lim', 'hand', 'room', 'auto'];
// 有人在机器里检修：四种办法 × 四种意外
export const WAY = [['none', '什么都不做，喊一声'], ['tag', '挂块牌子“有人检修”'], ['local', '开关拧到“现场”'], ['lock', '断开总闸，每人挂一把自己的锁']];
export const RISK = [['start', '中控按了启动'], ['turn', '同事路过，顺手把开关拧回去'], ['power', '停电又来电，程序自己接着跑'], ['two', '两个人检修，一个先走了']];
export function safe(w, k) {
  const T = {none: {start: [0, '中控不知道里面有人，机器动了。'], turn: [0, '没有东西挡着。'], power: [0, '一来电就转了。'], two: [0, '先走的人说了句“好了”，中控就启动了。']}, tag: {start: [1, '中控看见牌子，没按。可是牌子挡不住手快的人。'], turn: [0, '牌子掉在地上，没人看见。'], power: [0, '机器不认字。'], two: [0, '先走的人顺手把牌子也摘了。']}, local: {start: [2, '中控的命令不起作用了。'], turn: [0, '拧回去只要一秒。'], power: [2, '开关在“现场”，自动程序接不上。'], two: [0, '先走的人把开关拧回去了，里面还有一个。']}, lock: {start: [2, '没有电，按什么都没用。'], turn: [2, '锁着，拧不动。'], power: [2, '总闸断开，来电也到不了这里。'], two: [2, '他只能拿走自己的那把锁，另一把还在。']}}; return T[w][k];
}
