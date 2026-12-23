// 第 8 章的规则（浏览器和 Node 通用）
// 束流 low / high（X 光约需 100 倍），转盘 scan / target / light
export const POS = [['scan', '扫描磁铁', '把细束扫开，电子治疗用'], ['target', '靶和均整器', '电子打在靶上变成 X 光'], ['light', '对光镜', '只用来对准，不许出束']];
export const CUR = [['low', '小', '电子治疗'], ['high', '大，约 100 倍', 'X 光治疗']];
// 剂量倍数：处方 = 1。100 这个量级来自论文；0.01 是按“靶和均整器要挡掉约 99%”取的示意值
export function dose(cur, pos) {
  if (cur === 'low' && pos === 'scan') return {x: 1, ok: true, t: '电子治疗，正常。小束流被磁铁来回扫，铺成一片。'};
  if (cur === 'high' && pos === 'target') return {x: 1, ok: true, t: 'X 光治疗，正常。大束流打在靶上，绝大部分被挡掉，剩下的才是 X 光。'};
  if (cur === 'low' && pos === 'target') return {x: .01, ok: false, t: '几乎没治上。小束流再被靶挡一道，剩不下多少。'};
  if (cur === 'high' && pos === 'scan') return {x: 100, ok: false, t: '过量约 100 倍。大束流前面没有靶，直接打下来。'};
  if (cur === 'high') return {x: 100, ok: false, t: '过量约 100 倍。镜子不会挡住束流。'};
  return {x: 1, ok: false, spot: true, t: '总量差不多，全挤在一个小点上。没有磁铁把它扫开。'};
}
// 赛跑：光标到命令行后，机器花 8 秒摆磁铁；这 8 秒里改了治疗方式，定束流的那段程序看不见，转盘却跟着改了
export const MAGNET = 8;
export const race = te => te < MAGNET ? {cur: 'high', pos: 'scan', ready: MAGNET, seen: false} : {cur: 'low', pos: 'scan', ready: te + MAGNET, seen: true};
// 一个字节的计数器：每查一次加 1，加到 256 变回 0；0 的意思是“不用查”
export const next = n => (n + 1) & 255;

// 四道锁、三种坏法。束流和转盘已经配错了，看拦不拦得住
export const LOCKS = [['s1', '软件检查：转盘位置对不对', true], ['s2', '再加一道软件检查（读同一个标志）', true], ['h1', '转盘上的开关，直接串在出束电路里', false], ['h2', '硬件剂量闸：第一个脉冲太大就切断', false]];
export const FAULTS = [['f2', '标志溢出，检查被跳过'], ['f3', '电脑死机，输出卡住'], ['f4', '转盘开关粘住，一直报“到位”']];
export function pass(locks, f) {
  const soft = f.f2 || f.f3; // 两道软件检查靠同一台电脑、同一个标志
  const by = {s1: !!locks.s1 && !soft, s2: !!locks.s2 && !soft, h1: !!locks.h1 && !f.f4};
  if (by.s1 || by.s2 || by.h1) return {r: 'stop', by}; return {r: locks.h2 ? 'pulse' : 'over', by};
}
export const ALLF = Array.from({length: 8}, (_, i) => ({f2: !!(i & 1), f3: !!(i & 2), f4: !!(i & 4)}));
export const tally = l => { const c = {stop: 0, pulse: 0, over: 0}; ALLF.forEach(f => c[pass(l, f).r]++); return c; };

// 冲床：每个条件在“启动时”和“运行中”查不查
export const CONDS = [['door', '安全门关着'], ['hands', '两只手都按着按钮'], ['top', '滑块在最上面'], ['oil', '油压够'], ['stop', '急停没按下']];
export const TESTS = [
  {id: 'norm', n: '正常冲一次', bad: c => c.top.r ? ['top.r', '滑块一离开最上面，“在最上面”就不成立，机器立刻自己停下。这个条件只能启动时查。'] : null, good: '下去，回来，一次完成。'},
  {id: 'door0', n: '门开着就按启动', bad: c => c.door.s ? null : ['door.s', '门没关也冲下来了。'], good: '不启动。'},
  {id: 'one', n: '只用一只手按启动', bad: c => c.hands.s ? null : ['hands.s', '另一只手还在模具里，它就冲了。'], good: '不启动。'},
  {id: 'mid', n: '滑块停在半空时按启动', bad: c => c.top.s ? null : ['top.s', '从半空起冲，行程不完整，零件压坏。'], good: '不启动，先回到最上面。'},
  {id: 'oil0', n: '油压不够时按启动', bad: c => c.oil.s ? null : ['oil.s', '油压不够就冲下去，刹车没有力气。'], good: '不启动。'},
  {id: 'es0', n: '急停还按着，就按启动', bad: c => c.stop.s ? null : ['stop.s', '急停还按着，它照样启动。'], good: '不启动。'},
  {id: 'door', n: '冲到一半，门开了', bad: c => c.door.r ? null : ['door.r', '启动时查过门，之后就不管了。门开了它照冲。'], good: '马上刹住。'},
  {id: 'hand', n: '冲到一半，一只手松开', bad: c => c.hands.r ? null : ['hands.r', '手松开就可能伸进去，它没停。'], good: '马上刹住。'},
  {id: 'oil', n: '冲到一半，油压掉了', bad: c => c.oil.r ? null : ['oil.r', '刹车靠油压。油压没了还接着冲，后面想停也停不住。'], good: '趁还有余压，马上刹住。'},
  {id: 'es', n: '冲到一半，有人拍急停', bad: c => c.stop.r ? null : ['stop.r', '急停拍了没反应。'], good: '马上刹住。'},
  {id: 'again', n: '刹住以后，门又关上了', bad: c => c.auto ? ['auto', '门一关，它自己接着冲。关门的人可能还在里面。'] : null, good: '停着不动，等人确认，再重新启动。'},
];
export const press = c => TESTS.map(t => { const b = t.bad(c); return {id: t.id, ok: !b, cell: b?.[0], t: b ? b[1] : t.good}; });
const both = () => ({s: true, r: true});
export const START_ONLY = () => ({door: {s: true, r: false}, hands: {s: true, r: false}, top: {s: true, r: false}, oil: {s: true, r: false}, stop: {s: true, r: false}, auto: true});
export const RIGHT = () => ({door: both(), hands: both(), top: {s: true, r: false}, oil: both(), stop: both(), auto: false});
