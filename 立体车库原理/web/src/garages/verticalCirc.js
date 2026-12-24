// 垂直循环（10 个吊篮）。
// 吊篮挂在一条竖着的跑道形链条上，靠重力始终保持水平。出入口只有最底部一个。
// 存/取车 = 把目标吊篮转到最底部；系统会比较顺时针和逆时针哪边更近。
import * as K from './parts3d.js';
import { stadiumPoint } from '../motion.js';
import { Garage, move, spawn, remove, loop, tOf, carIdx, DRIVE_SPEED, DRIVE_DIST } from './base.js';

const N = 10;
const R = 1.6, HANG = 1.6;
const SP = 2.0;                                   // 相邻吊篮在链条上的间距
const P_LEN = N * SP;
const STRAIGHT = (P_LEN - 2 * Math.PI * R) / 2;
export const PATH = { r: R, h: STRAIGHT, cx: 0, cy: 0.1 + HANG + R + STRAIGHT / 2, z: 0, hang: HANG };
const CHAIN_SPEED = 10;   // 链条 m/min（示意）

export class VerticalCirc extends Garage {
  static key = 'circ';
  static title = '垂直循环（10 个吊篮）';
  static intro = '吊篮挂在一条竖着的环形链条上，像竖起来的摩天轮，靠重力保持水平。出入口只有<b>最底部</b>一个。'
    + '存/取车就是把目标吊篮转到底部，系统会算<b>顺时针和逆时针哪边更近</b>。'
    + '代价是：每次<b>所有吊篮都要跟着转</b>。';
  static camera = { center: [0, 4.5, 1], forward: [-0.3, -0.2, -1], range: 8 };
  static footprint = (2 * R + 2.6) * 6.0;
  static speedNote = `链条 ${CHAIN_SPEED} m/min`;

  reset() {
    this.offset = 0;
    this.car = {};
    for (let i = 1; i <= N; i++) this.car[i] = null;
    for (let i = 1; i <= N; i++) if (![1, 4, 7].includes(i)) this.car[i] = this.newCar()[0];
  }

  slots() { return Array.from({ length: N }, (_, i) => String(i + 1)); }
  slotLabel(sid) { return `${sid} 号吊篮`; }
  hasCar(sid) { return this.car[+sid] !== null; }
  carIn(sid) { return this.car[+sid]; }

  sOf(i) { return ((((i - 1) * SP + this.offset) % P_LEN) + P_LEN) % P_LEN; }
  names(i) { return [`C${i}`].concat(this.car[i] ? [this.car[i]] : []); }

  bringDown(i, steps) {
    const s = this.sOf(i);
    if (s < 1e-6 || P_LEN - s < 1e-6) {
      steps.add(`${i} 号吊篮正好就在底部入口，链条不用转。`);
      return;
    }
    const cw = -s, ccw = P_LEN - s;              // s 减小 = 从正面看顺时针
    const ds = Math.abs(cw) <= Math.abs(ccw) ? cw : ccw;
    const k = Math.round(Math.abs(ds) / SP);
    const other = Math.round(Math.abs(ds === cw ? ccw : cw) / SP);
    const direction = ds < 0 ? '顺时针' : '逆时针';
    const items = [];
    for (let j = 1; j <= N; j++) items.push([this.names(j), this.sOf(j)]);
    this.offset = (((this.offset + ds) % P_LEN) + P_LEN) % P_LEN;
    steps.add(`${i} 号吊篮离底部：${direction}要转 ${k} 格，反方向要转 ${other} 格。选近的，${direction}转 ${k} 格。`
      + `注意全部 ${N} 个吊篮都跟着一起转。`,
    loop(items, PATH, ds, tOf(ds, CHAIN_SPEED)));
  }

  retrieve(sid, steps) {
    const i = +sid;
    this.bringDown(i, steps);
    const car = this.car[i];
    this.car[i] = null;
    steps.add('车从底部吊篮倒车开出。吊篮不需要转回原位。',
      move([car], [0, 0, DRIVE_DIST], tOf(DRIVE_DIST, DRIVE_SPEED)), remove(car));
  }

  park(sid, steps) {
    const i = +sid;
    this.bringDown(i, steps);
    const [car, idx] = this.newCar();
    this.car[i] = car;
    steps.add('车开进底部的吊篮。', spawn(car, [0, 0.1, DRIVE_DIST], idx),
      move([car], [0, 0, -DRIVE_DIST], tOf(DRIVE_DIST, DRIVE_SPEED)));
  }

  ascii() {
    const order = this.slots().map(Number).sort((a, b) => this.sOf(a) - this.sOf(b));
    const cells = order.map((i) => `${i}${this.car[i] ? '车' : '空'}`);
    return '从底部入口开始，逆时针方向依次是：\n' + cells.join(' → ') + `\n底部入口现在是 ${order[0]} 号吊篮`;
  }

  poses() {
    const p = {};
    for (let i = 1; i <= N; i++) {
      const [x, y, z] = stadiumPoint(PATH, this.sOf(i));
      for (const n of this.names(i)) p[n] = [[x, y - HANG, z], 0];
    }
    return p;
  }

  build(ctx) {
    ctx.ground(0, 3, 12, 16);
    ctx.driveway(0, 2.9, DRIVE_DIST + 2);
    ctx.entrance(0, 4.3);
    ctx.site(-R - 2.1, R + 2.1, -3.7, 3.5);
    const xc = R + 1.55, top = 2 * PATH.cy;
    const wheel = [['ring', [0, 0, -0.03], [0, 0, 0.06], R - 0.03, R - 0.2, K.C.beam], ['ring', [0, 0, -0.06], [0, 0, 0.12], 0.3, 0.1, K.C.dark, 'metal']];
    for (let i = 0; i < 6; i++) wheel.push(['box', [Math.cos(i * Math.PI / 3) * (R + 0.1) / 2, Math.sin(i * Math.PI / 3) * (R + 0.1) / 2, 0], [R - 0.4, 0.13, 0.05], K.C.beam, 'paint', [0, 0, i * Math.PI / 3]]);
    for (let i = 0; i < 50; i++) { const a = i * Math.PI / 25; wheel.push(['box', [Math.cos(a) * R, Math.sin(a) * R, 0], [0.1, 0.09, 0.045], K.C.bare, 'metal', [0, 0, a]]); }
    ctx.bigChain(PATH, P_LEN, [-2.78, 2.78], wheel);           // 链条和上下大链轮，跟着吊篮一起走
    for (const zc of [-3.0, 3.0]) {
      const s = Math.sign(zc);
      for (const sx of [-1, 1]) ctx.add(K.column(sx * xc, zc, top + 0.1, { w: 0.26 }));
      for (const y of [top, PATH.cy + PATH.h / 2, PATH.cy - PATH.h / 2 + (s > 0 ? 0.9 : 0)]) ctx.add(K.beam([0, y, zc + s * 0.02], 2 * xc, 'x', { h: 0.22 }));
      for (const y of [PATH.cy - PATH.h / 2, PATH.cy + PATH.h / 2]) ctx.cyl([0, y, zc - s * 0.3], [0, 0, s * 0.42], 0.09, K.C.bare, 'metal');
      if (s < 0) ctx.add(K.crossBrace(-xc, xc, 0.4, PATH.cy, zc - 0.1), K.crossBrace(-xc, xc, PATH.cy, top - 0.2, zc - 0.1));
    }
    for (const sx of [-1, 1]) for (const y of [top, PATH.cy]) ctx.add(K.beam([sx * xc, y, 0], 6, 'z', { h: 0.18 }));
    // 驱动：后面顶上一台减速电机，小齿轮带着上链轮的大齿圈
    ctx.add(K.motor([0.75, top - 0.5, -3.25], 2.0), K.beam([1.1, top - 0.86, -3.3], 1.5, 'x', { h: 0.14, w: 0.3 }));
    ctx.box([1.75, 1.0, -3.35], [0.8, 1.7, 0.35], K.C.cabinet);
    const steel = K.C.beam;
    for (let i = 1; i <= N; i++) {
      const [x, y, z] = stadiumPoint(PATH, this.sOf(i));
      const pos = [x, y - HANG, z];
      const shapes = K.pallet(2.3, 4.8);
      for (const zz of [-2.52, 2.52]) {             // 两端各一个门形吊架，车从中间穿过
        for (const xx of [-1.12, 1.12]) shapes.push(['box', [xx, HANG / 2 - 0.05, zz], [0.07, HANG - 0.1, 0.07], steel]);
        for (const s of [-1, 1]) shapes.push(['box', [s * 0.6, HANG - 0.05, zz], [1.1, 0.08, 0.08], steel]);
        shapes.push(['cyl', [0, HANG, zz - 0.04 * Math.sign(zz)], [0, 0, 0.36 * Math.sign(zz)], 0.055, K.C.bare, 'metal'], ['box', [0, HANG - 0.02, zz], [0.24, 0.2, 0.1], steel]);
      }
      shapes.push(['label', [0, 0.15, 2.3], String(i)]);
      ctx.part(`C${i}`, pos, shapes);
      if (this.car[i]) ctx.car(this.car[i], pos, carIdx(this.car[i]));
    }
  }
}
