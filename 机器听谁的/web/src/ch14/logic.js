// 第 14 章的规则（浏览器和 Node 通用）
// ---- 阿波罗 12 时间线（秒）。36.5、52、约 110、139 照资料；高度是大概值
export const T = {hit1: 36.5, hit2: 52, aux: 110, fc: 139, from: 22, to: 152};
const ALT = [[20, .5], [36.5, 1.9], [52, 4.4], [70, 8.9], [90, 17], [110, 28], [139, 47], [152, 58]];
export const alt = t => { let i = 0; while (i < ALT.length - 2 && t > ALT[i + 1][0]) i++; const [a, b] = ALT[i], [c, d] = ALT[i + 1]; return b + (d - b) * (t - a) / (c - a); };
export const state = t => ({cells: t < T.hit1 || t >= T.fc, garbled: t >= T.hit1 + .5 && t < T.aux, aux: t >= T.aux, tumble: t >= T.hit2});
// ---- 猜谁坏了：每个猜法会让十样东西变成什么样，拿来和真看到的比
export const SEE = [['fc', '燃料电池电流'], ['bus', '母线电压'], ['bat', '电池电流'], ['o2', '氧罐压力'], ['h2', '氢罐压力'], ['cool', '冷却液温度'], ['seat', '旁边席位的屏幕'], ['dial', '舱里的指针表'], ['voice', '和宇航员通话'], ['path', '火箭的航线']];
const all = (v, o = {}) => ({fc: v, bus: v, bat: v, o2: v, h2: v, cool: v, seat: '也正常', dial: '读得通', voice: '清楚', path: '没偏', ...o});
export const REAL = all('乱码', {seat: '一样乱'});
export const GUESS = [
  ['ship', '飞船整个坏了', all('乱码', {seat: '一样乱', dial: '乱跳', voice: '断了', path: '偏了'}), '那指针表、通话、航线也该出事，可它们都好好的。'],
  ['fc', '燃料电池坏了', all('正常', {fc: '变成 0', bus: '偏低', bat: '变大'}), '燃料电池确实掉线了，但它坏了只会让电变少，解释不了氧罐压力为什么也乱。'],
  ['ant', '飞船天线坏了', all('没信号', {seat: '没信号', voice: '断了'}), '天线坏了应该什么都收不到。现在收得到，只是数不对。'],
  ['scr', '我面前的屏幕坏了', all('乱码', {seat: '正常'}), '那换个席位看就好了，可旁边也一样乱。'],
  ['sce', '把信号整理成数的那个盒子（SCE）', all('乱码', {seat: '一样乱'}), '十样全对上。六个乱掉的数，彼此没关系，唯一的共同点是都要经过这个盒子。'],
];
export const match = g => SEE.filter(([k]) => GUESS.find(x => x[0] === g)[2][k] === REAL[k]).length;
// SCE：正常档要电压够；辅助档电压低也能干。阈值是示意值
export const VMIN = {pri: 22, aux: 15};
export const sceOk = (v, mode) => v >= VMIN[mode];

// ---- 传送带不转：从没动作的输出倒着查
export const BR = [['自动模式', ['旋钮触点', '旋钮位置'], '旋钮没拧到自动'], ['安全门', ['门开关的灯', '门关着吗'], '门没关严'], ['工件到位', ['光电的灯', '工件在吗'], '工件没放到位'], ['前一台好了', ['前台输出灯', '前台好了吗'], '前一台还没干完']];
export const NODES = {motor: ['电机转吗', 0], relay: ['接触器吸了吗', 3], out: ['输出点的灯', 1], cond: ['程序里的条件', 2]};
BR.forEach(([n, [s, r]], i) => { NODES['in' + i] = ['输入点的灯', 1]; NODES['sen' + i] = [s, 3]; NODES['real' + i] = [r, 4]; });
const CH = ['motor', 'relay', 'out', 'cond'];
export const FAULTS = [{id: 'motor', t: '电机坏了', fix: '接触器吸了，电也到了，电机不转。查电机和它的保护器。'}, {id: 'relay', t: '接触器坏了', fix: '输出点亮了，接触器没吸。查线圈和到线圈的线。'}, {id: 'out', t: '输出点坏了', fix: '条件都满足，输出点的灯不亮。换一个输出点。'},
  ...BR.flatMap(([n, [s], why], i) => [{id: 'in' + i, t: `${n}：线断了或输入点坏了`, fix: `${s}是好的，输入点的灯不亮。问题就在中间这段线。`}, {id: 'sen' + i, t: `${n}：传感器这一头坏了`, fix: `现场明明是好的，${s}没反应。`}, {id: 'real' + i, t: `${n}：${why}`, fix: '传感器没骗人，现场真的没准备好。修现场，别修传感器。'}])];
// 某个故障下，量某一点得到什么：1 好 / 0 不好；cond 还会告诉你是哪一条不满足
export function read(node, f) {
  const br = /\d/.test(f) ? +f.slice(-1) : -1, lv = {in: 0, sen: 1, real: 2};
  if (node === 'motor') return 0; if (node === 'relay') return f === 'motor' ? 1 : 0; if (node === 'out') return ['motor', 'relay'].includes(f) ? 1 : 0;
  if (node === 'cond') return br < 0 ? 'ok' : 'b' + br;
  const i = +node.slice(-1), k = node.slice(0, -1); if (i !== br) return 1; return lv[k] > lv[f.slice(0, -1)] ? 1 : 0;
}
export const rest = obs => FAULTS.filter(f => Object.entries(obs).every(([n, v]) => read(n, f.id) === v)).map(f => f.id);
// 老手：平均用时最少的查法（按剩下的可能精确算出来）
const memo = new Map(), PROBES = Object.keys(NODES).filter(n => n !== 'motor');
export function plan(ids) {
  if (ids.length <= 1) return {cost: 0, node: null}; const key = ids.join(); if (memo.has(key)) return memo.get(key); let best = {cost: 1e9, node: null};
  for (const n of PROBES) { const g = {}; ids.forEach(f => (g[read(n, f)] ||= []).push(f)); const gs = Object.values(g); if (gs.length < 2) continue; const c = NODES[n][1] + gs.reduce((s, x) => s + plan(x).cost * x.length, 0) / ids.length; if (c < best.cost - 1e-9) best = {cost: c, node: n}; }
  memo.set(key, best); return best;
}
export function expert(f) { let ids = FAULTS.map(x => x.id), cost = 0; const path = []; while (ids.length > 1) { const {node} = plan(ids), v = read(node, f); path.push(node); cost += NODES[node][1]; ids = ids.filter(x => read(node, x) === v); } return {cost, path}; }
// 新手：从手边的传感器开始，一路全量一遍
export const BRUTE = PROBES.reduce((s, n) => s + NODES[n][1], 0);

// ---- 故障卡
export const CARD = {
  zh: {title: '故障卡', f: ['现象（写数，写时刻）', '哪些还正常', '它们共用什么', '好和坏的交界处', '原因', '怎么确认的', '怎么恢复的', '下次先看哪里'], ex: ['起飞 36 秒，电流、电压、压力、温度全部同时变成乱码', '舱里的指针表读得通，通话清楚，火箭航线没偏', '乱掉的数都经过信号整理盒 SCE', 'SCE 的输入正常，输出不正常', '雷击让三个燃料电池断开，母线电压掉下去，SCE 正常档停止工作', '一年前的一次测试里见过同样的乱法，当时也是 SCE 供电变低', 'SCE 拨到辅助档，再把燃料电池接回来', '一群没关系的数同时乱，先查它们共用的电源和转换盒']},
  ja: {title: '不具合カード', f: ['現象（数値・時刻で書く）', '正常だったもの', '共通で通るもの', '正常と異常の境目', '原因', '確認方法', '復旧方法', '次回まず見る所'], ex: ['離昇36秒、電流・電圧・圧力・温度の表示が同時に異常値になった', '船内の指針計は読める。通話は明瞭。ロケットの軌道にずれなし', '異常値はすべて信号変換器（SCE）を通る', 'SCEの入力は正常、出力が異常', '落雷で燃料電池3台が切り離され、母線電圧が低下し、SCEの通常側が停止した', '1年前の試験で、SCEの電源低下時に同じ異常パターンを確認していた', 'SCEを補助側（AUX）に切り替え、その後燃料電池を再接続', '関係のない値が同時に乱れたら、共通の電源と変換器を先に確認する']},
};
export const cardText = (lang, ex) => { const c = CARD[lang]; return `【${c.title}】\n` + c.f.map((n, i) => `■ ${n}\n${ex ? c.ex[i] : ''}`).join('\n'); };
