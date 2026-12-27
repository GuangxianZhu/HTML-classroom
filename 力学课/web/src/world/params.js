// 全课只有这一张参数表：车多重、轮胎抓得住多少、风多大、人反应多快。改了这里，画面、判定、自检一起变。
// 单位：米、秒、千克、牛。数字取整好算，每条后面写了和真车差多少。
export const G = 10;                                   // 每千克 10 牛（真的是 9.8）
export const CAR = { m: 1000, len: 4.55, wheelbase: 2.6, wheelR: 0.298 };
/** 路面最多能给轮胎多大的力（1000 千克的车）。除以车重就是速度每秒最多掉多少：8 / 4 / 1 */
export const ROADS = {
  dry: { name: '干路', grip: 8000 },                   // 真的干沥青大约 7000～9000
  wet: { name: '湿路', grip: 4000 },                   // 真的湿路大约 4000～6000
  ice: { name: '冰面', grip: 1000 },                   // 真的冰面大约 1000～1500
};
export const SOFT_BRAKE = 5000;                        // 没踩死的刹车：每秒掉 5
export const FULL_BRAKE = 12000;                       // 踩到底，刹车片给得出的力；比哪种路都大，所以轮子会抱死
export const REACT = 1;                                // 从看见到踩下，取整 1 秒（真人大约 0.7～1.5）
export const DIVE = 0.0045;                            // 每秒掉 1，车头低下去多少（弧度）；每秒掉 8 时大约 2 度
export const CRUSH = 250000;                           // 车头压瘪时顶回来的力；示意值
// 下面几条给还没换上舞台的小课留着，数字和它们现在用的一致（自检会对）
export const WIND = 0.4;                               // 轿车：风的力 = 0.4 × 车速 × 车速
export const VAN = { m: 3000, drag: [[0, 0], [10, 500], [20, 1000], [30, 2000], [40, 3500], [50, 5500]] };   // 厢式货车，风和地面加起来
export const CHUTE = 100;                              // 减速伞：力 = 100 × 车速（取正比，好算）
export const POWER = 50000;                            // 发动机每秒做的功
// 第 2 批：平抛、拐弯、卫星、相撞、气囊
export const DROP_H = 45;                              // 高台 45 米，正好 3 秒落地
export const RING = { r: 25, v: 10 };                  // 停车场上的圆圈：每秒 10 米要 4000 牛
export const BEND = { wide: 100, tight: 50 };          // 两个弯的半径
export const GAS = 3;                                  // 自己踩油门时，每秒涨 3
export const EARTH = { r: 6400, g: 0.01, ground: 5900 };   // 千米、秒。真的半径 6371；炮口就算在 6400 千米，地面画低 500 千米，山才看得见
export const BUMP = 200000;                            // 两车相撞时互相推的力；真车大约 20 万～60 万牛
export const CABIN = { m: 50, gap: .25, room: .52, carStop: .06, hard: .01 };   // 人 50 千克；离气囊 0.25 米；气囊能压 0.52 米；车头 0.06 秒停住；撞硬东西 0.01 秒停住
// 第 3 批：力（启 13～22）
export const MOON = 10 / 6;                            // 月球上每千克大约 1.7 牛，取地球的六分之一
export const ROLL = { sand: { name: '沙地', a: 5 }, tar: { name: '柏油路', a: 2 }, ice: { name: '冰面', a: .5 } };   // 松开油门滚着走，速度每秒掉多少；示意值
export const MAN = 80;                                 // 一个人推车的力
export const CART = { m: 20, box: 20 };                // 手推车 20 千克，一箱货 20 千克
export const SPIN = .6;                                // 打滑以后，地面只剩最多那么大的 0.6 倍
export const SLOPE_L = 10;                             // 坡长 10 米
export const ROPE = 3000;                              // 拖车绳最多拉 3000 牛
export const SKATE = { kid: 30, man: 60, F: 240, T: .25 };   // 冰上互推：推 240 牛，推 0.25 秒
export const LIFT = { m: 50, a: 2, run: 2, cruise: 3, floor: 4 };   // 人 50 千克；起步 2 秒、稳稳走 3 秒、快停 2 秒，一共 20 米；一层 4 米
// 第 4 批：能量和选做（启 27～31、34～36）
export const SLED = 100;                               // 雪橇连货 100 千克，冰面不算摩擦
export const TILE = 50000;                             // 图上一块 = 50000 焦
export const ROUGH = 5000;                             // 粗糙的坡面、沙地往后拖的力；示意值
export const CORNER = { m: 250, k: 10000, wide: .9, high: .08, v: 3 };   // 车的一个角：250 千克，压 1 厘米要 100 牛（取软，好看清）；减速带宽 0.9 米、高 8 厘米
