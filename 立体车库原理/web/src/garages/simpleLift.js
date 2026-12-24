// 简易升降（两层，2 列）。
// 每列一块上层车板，由立柱带动升降；下层就是普通地面车位。
// 上层车板降下来时会占住下层车位，所以：下层停着车，上层的车就下不来。
import * as K from './parts3d.js';
import { Garage, move, spawn, remove, tOf, carIdx, DRIVE_SPEED, DRIVE_DIST } from './base.js';

const W = 3.0, H = 2.1, D = 5.2;
const LIFT_SPEED = 6;          // 升降 m/min（示意）
const COLS = 2;
const AWAY = DRIVE_DIST + 5;   // 下层车临时让开时停的位置（比新车出现的地方更远，免得重叠）

export class SimpleLift extends Garage {
  static key = 'simple';
  static title = '简易升降（两层）';
  static intro = '每列只有一块能升降的上层车板，下层是普通车位。上层车板要降到地面，就会占住下层车位，'
    + '所以<b>下层停着车时，上层的车取不出来</b>，必须先让下层车开走。升降横移正是为了解决这个问题。';
  static camera = { center: [0, 1.6, 2], forward: [-0.4, -0.35, -1], range: 6 };
  static footprint = COLS * W * D;
  static speedNote = `升降 ${LIFT_SPEED} m/min`;

  reset() {
    this.upper = {}; this.lower = {};
    for (let c = 0; c < COLS; c++) { this.upper[c] = null; this.lower[c] = null; }
    for (let c = 0; c < COLS; c++) this.upper[c] = this.newCar()[0];
    this.lower[0] = this.newCar()[0];
  }

  slots() {
    const out = [];
    for (let c = 0; c < COLS; c++) for (const lv of ['上', '下']) out.push(`${c}${lv}`);
    return out;
  }
  slotLabel(sid) { return `第${+sid[0] + 1}列${sid[1]}层`; }
  slotShort(sid) { return `${+sid[0] + 1}${sid[1]}`; }
  where(sid) { return [+sid[0], sid[1] === '上' ? this.upper : this.lower]; }
  hasCar(sid) { const [c, d] = this.where(sid); return d[c] !== null; }
  carIn(sid) { const [c, d] = this.where(sid); return d[c]; }

  static x(c) { return (c - (COLS - 1) / 2) * W; }

  moveLowerAway(c, steps) {
    const car = this.lower[c];
    steps.add(`第${c + 1}列下层停着车。上层车板一降下来就会压到它，所以必须先把下层的车开走`
      + '（真实情况下要等下层车主来挪车，这正是简易升降最大的缺点）。',
    move([car], [0, 0, AWAY], tOf(AWAY, DRIVE_SPEED)));
    return car;
  }

  moveLowerBack(c, car, steps) {
    steps.add('上层的事办完了，下层的车再开回原位。', move([car], [0, 0, -AWAY], tOf(AWAY, DRIVE_SPEED)));
  }

  lowerUpper(c, steps, down) {
    const names = [`P${c}`].concat(this.upper[c] ? [this.upper[c]] : []);
    const t = tOf(H, LIFT_SPEED);
    if (down) steps.add(`第${c + 1}列上层车板降到地面。`, move(names, [0, -H, 0], t));
    else steps.add('车板升回上层。', move(names, [0, H, 0], t));
  }

  retrieve(sid, steps) {
    const [c, d] = this.where(sid);
    const car = d[c];
    const tdrive = tOf(DRIVE_DIST, DRIVE_SPEED);
    if (d === this.lower) {
      d[c] = null;
      steps.add('下层车位就在地面上，车直接开走。', move([car], [0, 0, DRIVE_DIST], tdrive), remove(car));
      return;
    }
    const moved = this.lower[c] ? this.moveLowerAway(c, steps) : null;
    this.lowerUpper(c, steps, true);
    this.upper[c] = null;
    steps.add('车从上层车板上开走。', move([car], [0, 0, DRIVE_DIST], tdrive), remove(car));
    this.lowerUpper(c, steps, false);
    if (moved) this.moveLowerBack(c, moved, steps);
  }

  park(sid, steps) {
    const [c, d] = this.where(sid);
    const [car] = this.newCar();
    const tdrive = tOf(DRIVE_DIST, DRIVE_SPEED);
    const X = SimpleLift.x(c);
    if (d === this.lower) {
      d[c] = car;
      steps.add('车直接开进下层车位。',
        spawn(car, [X, 0, DRIVE_DIST], carIdx(car)), move([car], [0, 0, -DRIVE_DIST], tdrive));
      return;
    }
    const moved = this.lower[c] ? this.moveLowerAway(c, steps) : null;
    this.lowerUpper(c, steps, true);
    this.upper[c] = car;
    steps.add('车开上降到地面的上层车板。',
      spawn(car, [X, 0.1, DRIVE_DIST], carIdx(car)), move([car], [0, 0, -DRIVE_DIST], tdrive));
    this.lowerUpper(c, steps, false);
    if (moved) this.moveLowerBack(c, moved, steps);
  }

  ascii() {
    const f = (v) => (v ? '[车]' : '[  ]');
    const row = (d) => Array.from({ length: COLS }, (_, c) => f(d[c])).join('  ');
    return `上层  ${row(this.upper)}\n下层  ${row(this.lower)}`;
  }

  poses() {
    const p = {};
    for (let c = 0; c < COLS; c++) {
      const X = SimpleLift.x(c);
      p[`P${c}`] = [[X, H + 0.1, 0], 0];
      if (this.upper[c]) p[this.upper[c]] = [[X, H + 0.1, 0], 0];
      if (this.lower[c]) p[this.lower[c]] = [[X, 0, 0], 0];
    }
    return p;
  }

  build(ctx) {
    ctx.ground(0, 4, 12, 16);
    ctx.entrance(0, 3.4, 2 * W);
    ctx.site(-W - 0.7, W + 0.7, -D / 2 - 0.9, 2.6);
    const zp = -D / 2 + 0.12, top = 2.85;
    for (let c = 0; c < COLS; c++) {
      const X = SimpleLift.x(c), hx = 1.36;
      ctx.driveway(X, -1.9, DRIVE_DIST + 2);
      // 两根后立柱、顶梁、斜撑；前面两根短柱只管把车板的前端托住
      for (const sx of [-1, 1]) {
        ctx.add(K.column(X + sx * hx, zp, top + 0.1, { w: 0.18 }));
        ctx.add(K.column(X + sx * hx, D / 2 - 0.3, H + 0.02, { w: 0.12 }));
        ctx.cyl([X + sx * (hx - 0.17), 0.05, zp + 0.05], [0, 1.25, 0], 0.055, K.C.motor);                 // 液压缸筒
      }
      ctx.add(K.beam([X, top + 0.02, zp], 2 * hx, 'x', { h: 0.16 }), K.crossBrace(X - hx, X + hx, 0.3, top - 0.2, zp - 0.08));
      ctx.add(K.motor([X - 0.2, 0.2, zp - 0.3], 0.9));                                                    // 液压泵站
      ctx.box([X + 0.35, 0.22, zp - 0.3], [0.45, 0.4, 0.32], K.C.cabinet);
      ctx.text([X, 3.4, -D / 2], `第${c + 1}列`);
    }
    for (const [name, [pos, h]] of Object.entries(this.poses())) {
      if (name.startsWith('P')) {
        const extra = [];
        for (const sx of [-1, 1]) extra.push(['box', [sx * 1.21, 0.1, -2.36], [0.1, 0.42, 0.14], K.C.yellow], ...K.roller(sx * 1.25, 0.22, -2.36, 0.05, 'z'));
        ctx.pallet(name, pos, { tag: `${+name[1] + 1}上`, heading: h, extra });
        // 液压缸顶起活塞杆，杆头的链轮把链条提起来：杆走一半的路，车板走全程
        for (const sx of [-1, 1]) {
          ctx.linked(name, [['cyl', [0, 0, 0], [0, 1.2, 0], 0.032, K.C.bare, 'metal']], ([x, y]) => ({ pos: [x + sx * 1.19, 0.1 + y / 2, zp + 0.05] }));
          ctx.linked(name, K.sprocket(0.1), ([x, y]) => ({ pos: [x + sx * 1.19, 1.33 + y / 2, zp + 0.05], rx: y / 0.1 }));
          ctx.linked(name, [['box', [0, -0.5, 0], [0.02, 1, 0.034], K.C.dark, 'metal']], ([x, y]) => ({ pos: [x + sx * 1.19, 1.33 + y / 2, zp + 0.15], sy: Math.max(0.02, 1.33 - y / 2) }));
          ctx.linked(name, [['box', [0, -0.5, 0], [0.02, 1, 0.034], K.C.dark, 'metal']], ([x, y]) => ({ pos: [x + sx * 1.19, 1.33 + y / 2, zp - 0.05], sy: 1.25 + y / 2 }));
        }
      } else ctx.car(name, pos, carIdx(name), h);
    }
  }
}
