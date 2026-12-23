// 全书唯一的章节表：目录页、每章的页眉、上一章 / 下一章都从这里来
export const TITLE = '机器听谁的';
export const SUB = '从蒸汽机到火星，14 个控制思维';
export const PARTS = [
  {id: 'kan', k: '看', s: '一个信号'}, {id: 'dong', k: '动', s: '一台机器'}, {id: 'fang', k: '防', s: '一次意外'},
  {id: 'lian', k: '连', s: '一群机器'}, {id: 'xie', k: '写', s: '一群人'},
];
export const CHAPTERS = [
  {n: 1, part: 'kan', q: '谁在看，谁在动？', who: '汽车安全气囊', hook: '不到 1/20 秒，看、想、动全做完', ready: true},
  {n: 2, part: 'kan', q: '命令发了，它真动了吗？', who: '三里岛核电站', hook: '灯说阀关了，阀其实开着', ready: true},
  {n: 3, part: 'kan', q: '信号说的是真话吗？', who: '波音 737 MAX', hook: '一个传感器说谎，飞机信了', ready: true},
  {n: 4, part: 'dong', q: '现在在哪一步？', who: '混动汽车', hook: '三种开法，车自己换', ready: true},
  {n: 5, part: 'dong', q: '每件事来了，怎么办？', who: '火星极地着陆器', hook: '一句丢掉的需求，一艘飞船', ready: true},
  {n: 6, part: 'dong', q: '时间靠得住吗？', who: '星际客机飞船', hook: '钟快了 11 小时', ready: true},
  {n: 7, part: 'dong', q: '怎么稳在一个值？', who: '瓦特蒸汽机', hook: '两个铁球管住一台蒸汽机', ready: true},
  {n: 8, part: 'fang', q: '什么时候不许动？', who: '放疗机 Therac-25', hook: '两道锁，挂在同一把钥匙上', ready: true},
  {n: 9, part: 'fang', q: '断电断线，往哪边倒？', who: '火车空气刹车', hook: '管子断了，火车反而停住', ready: true},
  {n: 10, part: 'fang', q: '停下来以后呢？', who: '福岛核电站', hook: '反应堆停了，热没停', ready: true},
  {n: 11, part: 'lian', q: '两个命令打架，听谁的？', who: '空中两机相撞', hook: '机器说爬升，人说下降', ready: true},
  {n: 12, part: 'lian', q: '一个倒了，怎么不拖倒一片？', who: '北美大停电', hook: '报警先哑了，五千万人没电', ready: true},
  {n: 13, part: 'xie', q: '怎么写，别人才不会做错？', who: '火星气候探测器', hook: '一队英制，一队公制', ready: true},
  {n: 14, part: 'xie', q: '出了故障，从哪头查？', who: '阿波罗 12', hook: '起飞 36 秒，飞船的数全乱了', ready: true},
];
export const file = n => String(n).padStart(2, '0') + '.html';
