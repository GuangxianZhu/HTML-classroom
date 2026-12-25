// 12 站的机位、信号走的路、要打开什么、标注。坐标都从模型上取，挪了零件这里会跟着走。
import { V, curve, clamp, lerp, smooth } from './kit.js';
import { DX } from './room.js';
import { HOPS } from './city.js';
import { A, B } from './arena.js';

export const SETS = ['room', 'room', 'room', 'room', 'room', 'room', 'room', 'city', 'dc', 'city', 'room', 'room'];
export const DWELL = [6.4, 5.5, 5, 6, 5.5, 6.5, 6.5, 8.5, 8, 6.5, 7, 8];     // 自动走一遍时每站停几秒
export const REST = { kb: 0, glass: 1, cooler: 1, shroud: 1, rear: 1, lid: 1, mon: 0, zoom: 0, loop: 0, card: 0, env: 0, queue: 0, inner: 0 };

export function makeTour({ room, city, dc }) {
  const { kp, pp, rp, mp } = room, z0 = dc.z0;
  const gm = (v, y) => { const [a, b] = room.game.at(V(v.x, y, v.z)); return mp(a * 604, b * 338, 4); };
  const path = (pts, k = .3) => { const c = curve(pts, k); return u => c.getPointAt(clamp(u)); };
  const run = (t, go, wait) => { const k = t % (go + wait); return clamp(k / go); };
  const P1 = path([kp(DX - 5, 13, 0), kp(room.kb.colX, 11.5, -6), kp(room.kb.colX, 11.5, -44), kp(20, 11.5, -45), kp(62, 13, -29)], .05), P2 = path([kp(62, 13, -29), kp(52, 13, -48), ...room.cab.usb]);
  const usb = path(room.cab.usb), P3 = path([pp(212, 70, 30), pp(150, 90, 40), pp(95, 122, -20), pp(42, 138, -62), pp(30, 200, -66), pp(25, 262, -62), pp(-20, 300, -66), pp(-75, 360, -60)], .4);
  const P5 = path([pp(-75, 360, -60), pp(-10, 372, -40), pp(8, 380, 40), pp(70, 392, 150), V(.36, 1.03, -.62)]), P6 = path([V(.36, 1.03, -.62), pp(40, 380, 130), pp(-60, 330, 60), pp(-120, 300, 12)], .4), P6b = path([pp(-138, 300, -20), pp(-160, 299.5, -58), ...room.cab.lan.slice(0, 3)]);
  const P7 = path([...room.cab.lan.slice(-3), rp(-60, 21, -50), rp(-30, 18, -20), rp(-10, 20, 0), rp(24, 18, -22), rp(48, 21, -50), ...room.cab.wan, room.cab.fib[0]]), fib = u => dc.fibre.getPointAt(clamp(u));
  const P11 = path([...room.cab.lan.slice(0, 2).reverse(), pp(-138, 300, -66), pp(-110, 330, -60), pp(-75, 360, -58), pp(-90, 300, -58), pp(-90, 238, -50), pp(-82, 176, 26)], .3), P11b = path([pp(-82, 176, 26), pp(-150, 196, 28), ...room.cab.dp.slice(0, 3)]), P12 = path(room.cab.dp);
  const nat = t => { const u = run(t, 5, .8); return u < .47 ? '来源 192.168.1.5:51234' : '来源 203.0.113.7:40001'; };
  const L = (p, t, dx, dy, o = {}) => ({ p, t, dx, dy, ...o });
  return [
    { cam: [kp(DX - 14, 44, 82), kp(DX + 3, 15, -3), 32], par: { kb: 1 },
      tick(t) { const k = t % 4.2, press = smooth((k - .7) / .35) * (1 - smooth((k - 3.2) / .3)), scan = (t * 7 | 0) % 5, hit = press > .7 && scan === 2; return { kb: { press, scan, hit: hit || (press > .7 && k < 1.5) }, dot: k > 1.2 && k < 3.6 ? P1((k - 1.2) / 1.7) : null, small: 1 }; },
      labels: [L(kp(DX, 28, 4), 'D 键，沿中线剖开', 60, -58), L(kp(DX - 5.4, 14, -2), '两片触点，碰上才通电', -96, 66, { hot: 1 }), L(kp(DX + 27, 11, 7.6), '蓝光：正在通电的那一行', 70, 54)] },
    { cam: [V(.12, 1.16, .16), V(.36, .79, -.63), 32], par: {},
      tick(t) { const k = t % 4.6, asks = [0, 1, 2, 3].map(i => { const q = (t * .75 + i / 4) % 1; return usb(1 - q); }); return { asks, dot: k < 2.6 ? P2(k / 2.2) : null }; },
      labels: [L(room.cab.usb[3], '蓝点：电脑每 1 ms 来问一次', -70, 76), L(pp(212, 70, 30), '主机的 USB 口', 70, 46), L(kp(50, 16, -52), '问到了，才把“D 按下”交出去', -80, -62, { hot: 1 })] },
    { cam: [pp(150, 352, 590), pp(20, 262, -40), 38], par: { glass: .1, cooler: .07, shroud: .1, inner: 1 },
      tick: t => ({ dot: P3(run(t, 3, .9)) }), labels: [L(pp(25, 262, -64), 'USB 控制器：来活了，打断 CPU', 92, 30, { hot: 1 }), L(pp(-75, 360, -64), 'CPU：驱动翻译成“D 按下”', -70, -66), L(pp(-3, 390, -30), '内存：消息队列', 86, -50)] },
    { cam: [pp(60, 412, 330), pp(-48, 356, -55), 36], par: { glass: 0, cooler: 0, shroud: .25, inner: 1, loop: 1 },
      tick(t) { const a = Math.PI * .31 - (t % 3.6) / 3.6 * Math.PI * 2, wait = pp(-75 + 78, 360 + 40, -50), k = t % 3.6, go = k > 2.95, c = pp(-75, 360, -62); return { hand: a, dot: go ? wait.lerp(c, smooth((k - 2.95) / .5)) : k < .5 ? null : wait }; },
      labels: [L(pp(-75 + 56 * Math.cos(.31), 360 + 56 * Math.sin(.31), -50), '蓝色段：每帧开头才读输入', 90, 10, { hot: 1 }), L(pp(-75 - 54, 360 - 14, -50), '更新游戏', -76, 30), L(pp(-75 + 20, 360 - 52, -50), '渲染画面', 60, 62), L(pp(3, 400, -50), '按键在这里等', 60, -46)] },
    { cam: [V(.16, 1.2, .3), V(.15, 1.0, -.85), 35], par: { glass: .5, card: 1, inner: .6 },
      tick: t => ({ dot: t % 5 < 1.7 ? P5((t % 5) / 1.5) : null, cardK: smooth(((t % 5) - 1.2) / .5) }), labels: [L(gm(A, .9), '英雄还站在原地', -40, -70, { hot: 1 }), L(gm(B, 0), '鼠标指的落点', 20, 70), L(V(.36, 1.055, -.62), '只写“我想做什么”', 44, -56)] },
    { cam: [pp(70, 392, 210), pp(-140, 297, -14), 36], par: { glass: 0, cooler: 0, shroud: .3, rear: .06, env: 1, inner: 1 },
      tick(t) { const k = t % 6.2; return { envN: k < 1 ? 1 : k < 1.9 ? 2 : k < 2.8 ? 3 : 4, envP: k < 1 ? P6(k) : k < 3.9 ? pp(-120, 300, 12) : pp(lerp(-120, -150, smooth((k - 3.9) / .5)), 300, lerp(12, -60, smooth((k - 3.9) / .5))), envS: k < 3.9 ? 1 : 1 - smooth((k - 3.9) / .5), dot: k > 4.3 ? P6b((k - 4.3) / 1.4) : null }; },
      labels: [L(pp(-138, 298, -72), '网卡芯片：把数据变成电平', 62, 70), L(pp(-206, 306, -66), '网线插头，八根铜线', -30, -86), L(pp(-120, 310, 12), t => ['游戏命令', '+ UDP 头：端口', '+ IP 头：服务器地址', '+ 以太网头：下一站是路由器'][Math.min(3, (t % 6.2) < 1 ? 0 : (t % 6.2) < 1.9 ? 1 : (t % 6.2) < 2.8 ? 2 : 3)], 70, -84, { hot: 1 })] },
    { cam: [rp(200, 330, 400), rp(-6, 28, -14), 36], par: { lid: .06 },
      tick(t) { const p = P7(run(t, 5, .8)); return { dot: p, tag: nat(t) }; }, labels: [L(rp(-60, 22, -66), '网线进来', -66, -46), L(rp(-10, 20, 0), '换地址，再记一笔', -84, 62, { hot: 1 }), L(rp(48, 22, -66), '出口，去光猫', 60, -40)] },
    { cam: [V(-.3, 6.9, 12.2), V(-.3, -.1, .5), 39], par: {},
      tick(t) { const n = HOPS.length - 1, k = (t % 9) / 7.6 * n, i = Math.min(n - 1, k | 0), f = smooth(clamp((k - i) / .82)); return { dot: k >= n ? null : city.path.getPoint((i + f) / n).add(V(0, .05, 0)), fiber: 1, big: 1 }; },
      labels: [...HOPS.map((h, i) => L(V(h[1], [.5, .3, .55, .36, .42, .36, .1, .8][i], h[2]), h[0], [0, -34, 4, 0, 0, 0, 34, 6][i], [-52, 40, -78, -56, -62, -56, 44, -66][i], i === 0 || i === 7 ? { hot: 1 } : { minor: 1 })), L(V(1.75, .14, 4.5), '光在比头发还细的纤芯里来回反射（放大）', 150, 26)] },
    { cam: [V(-.4, 2.06, .5), V(.2, 1.25, z0 + .02), 39], par: {},
      tick(t) { const k = t % 7, bar = k < 5.2 ? ((k + .8) % 3) / 3 : 1, done = k > 5.2; return { dot: k < 3 ? fib(.28 + .72 * k / 2.8) : null, dc: [done ? smooth(1 - (k - 5.2) * 3) : bar, done ? 1 : 0, { hk: done ? 1 : lerp(.1, .75, k / 5.2), fxk: done ? Math.max(0, 1 - (k - 5.2) / 1.5) : 0, t }] }; },
      labels: [L(V(-.05, 1.03, z0 + .22), t => (t % 7) < 3 ? '命令正在进机柜' : (t % 7) < 5.2 ? '到了，等下一个 tick' : 'tick 到，改写真相', -30, 74, { hot: 1 }), L(V(.42, 1.5, z0 - .17), '服务器内存里的战场，只有这份算数', 40, -80), L(V(.4, 1.06, z0 + .1), 'CPU', 80, 34, { minor: 1 }), L(V(.0, 1.38, z0 + .22), '橙条：离下一个 tick 还有多久', -60, 44)] },
    { cam: [V(.2, 8, 11.9), V(.1, .1, .2), 40], par: {},
      tick: t => ({ cast: t % 4.4, big: 1 }), labels: [L(V(-7, .5, 1.7), '你家', -8, -58, { hot: 1 }), L(V(6.5, .8, -.1), '服务器', 20, -56, { hot: 1 }), L(V(6.6, .25, 2.95), '离机房近，先看到你闪', -46, 50), L(V(-4.9, .3, -2.6), '离得远，晚一点看到', 10, -66)] },
    { cam: [pp(108, 330, 560), pp(-22, 252, 40), 37], par: { glass: .06, cooler: .12, shroud: .1, queue: 1, inner: 1 },
      tick(t) { const k = t % 5.6; return { dot: k < 2.2 ? P11(k / 2.1) : k > 4.2 ? P11b((k - 4.2) / 1.2) : null, fill: clamp((k - 2.1) / 1.6), shift: smooth((k - 3.9) / .5) }; },
      labels: [L(pp(-82, 176, 26), '显卡芯片：把英雄画到新位置', 30, 88, { hot: 1 }), L(pp(92, 336, 130), '正在画', 0, -60), L(pp(-12, 336, 130), '排队', 0, -60), L(pp(-116, 336, 130), '屏幕正在显示的旧画面', -20, -60)] },
    { cam: [V(-.74, 1.5, .12), V(-.1, 1.02, -.86), 34], par: { mon: 1, zoom: 1 },
      tick(t) { const k = t % 7, y = k < 1.1 ? 0 : clamp((k - 1.1) / 4.4); return { dot: k < 1.2 ? P12(k / 1.1) : null, y, line: y > 0 && y < 1 ? 1 : 0 }; },
      labels: [L(mp(220, -100, 229), t => { const k = t % 7; return k < 1.1 ? '还是旧画面' : k < 5.5 ? '上面是新画面，下面还是旧的' : '扫完了，你看见闪现了'; }, 30, 64, { hot: 1 }), L(mp(-200, 170, 58), '背光灯', -70, -30), L(mp(-120, 170, 144), '匀光板', -40, -66), L(mp(60, 172, 228), '液晶板', 20, -70), L(mp(-400, -180, 286), '放大看：红绿蓝小格逐行变色', 60, 40)] },
  ];
}
