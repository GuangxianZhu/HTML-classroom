// 升降横移（3 层 × 3 列）。
// 1F 只能横移，3F 只能升降，2F 两者都能；1F、2F 各留一个空位。
// 上层车板要降到地面，它正下方每一层的同一列都必须是空位，所以要先横移让位。
// n 列的车库有 3n-2 个车板。
import * as K from './parts3d.js';
import { Garage, move, spawn, remove, tOf, carIdx, padc, DRIVE_SPEED, DRIVE_DIST } from './base.js';

const W = 3.0, H = 2.4, D = 5.2;
const LEVELS = 3;
const LIFT_SPEED = 6;    // 升降 m/min（示意）
const SLIDE_SPEED = 8;   // 横移 m/min（示意）

export class LiftSlide extends Garage {
  static key = 'liftslide';
  static title = '升降横移（3 层 × 3 列）';
  static intro = '1F 只能横移，3F 只能升降，2F 两者都能。1F、2F 各留一个<b>空位</b>。'
    + '上层车板要降到地面，它正下方每一层的同一列都必须是空位，所以要先<b>横移让位</b>。'
    + '注意：没停车的“空车板”不等于“空位”，它照样挡路。';
  static camera = { center: [0, 3.2, 1], forward: [-0.35, -0.3, -1], range: 7 };
  static footprint = 3 * W * D;
  static speedNote = `升降 ${LIFT_SPEED} m/min，横移 ${SLIDE_SPEED} m/min`;

  reset() {
    this.grid = [[1, null, 2], [3, 4, null], [5, 6, 7]];
    this.car = {};
    for (let p = 1; p <= 7; p++) this.car[p] = p !== 4 ? this.newCar()[0] : null;
  }

  slots() { return ['1', '2', '3', '4', '5', '6', '7']; }
  slotLabel(sid) { return `${sid} 号车板`; }
  hasCar(sid) { return this.car[+sid] !== null; }
  carIn(sid) { return this.car[+sid]; }

  locate(pid) {
    for (let lv = 0; lv < this.grid.length; lv++) {
      const c = this.grid[lv].indexOf(pid);
      if (c >= 0) return [lv, c];
    }
    return null;
  }

  static pos(lv, col) { return [(col - 1) * W, lv * H + 0.1, 0]; }
  names(pid) { return [`P${pid}`].concat(this.car[pid] ? [this.car[pid]] : []); }

  shiftGap(lv, target, pid, steps) {
    const row = this.grid[lv];
    const gap = row.indexOf(null);
    if (gap === target) {
      steps.add(`${lv + 1}F 的空位刚好就在第 ${target + 1} 列，这层不用动。`);
      return;
    }
    let movers, dx, direction;
    if (gap < target) {
      movers = []; for (let c = gap + 1; c <= target; c++) movers.push(c);
      dx = -W; direction = '左';
    } else {
      movers = []; for (let c = target; c < gap; c++) movers.push(c);
      dx = W; direction = '右';
    }
    const ids = movers.map((c) => row[c]);
    const newRow = [...row];
    for (const c of movers) newRow[c + (dx < 0 ? -1 : 1)] = row[c];
    newRow[target] = null;
    this.grid[lv] = newRow;
    const who = ids.length > 1 ? `车板 ${ids.join('、')} 一起` : `${ids[0]} 号车板`;
    const names = ids.flatMap((p) => this.names(p));
    steps.add(`${lv + 1}F：空位原来在第 ${gap + 1} 列。${who}向${direction}横移一格，`
      + `把空位让到第 ${target + 1} 列，给 ${pid} 号车板腾出下降通道。`,
    move(names, [dx, 0, 0], tOf(W, SLIDE_SPEED)));
  }

  go(pid, steps, retrieving) {
    const [lv, col] = this.locate(pid);
    const tdrive = tOf(DRIVE_DIST, DRIVE_SPEED);
    if (lv === 0) {
      steps.add(`${pid} 号车板就在 1F，车可以直接开出/开进，不需要任何车板让位。`);
    } else {
      const below = lv === 1 ? '1F' : `1F 到 ${lv}F`;
      steps.add(`${pid} 号车板在 ${lv + 1}F 第 ${col + 1} 列。要让它降到地面，它下面${below}的第 ${col + 1} 列`
        + '都必须是空位。每层只有一个空位，所以逐层检查，必要时横移让位。');
      for (let k = 0; k < lv; k++) this.shiftGap(k, col, pid, steps);
      this.grid[lv][col] = null;
      steps.add(`下降通道已打通，${pid} 号车板从 ${lv + 1}F 降到地面。`,
        move(this.names(pid), [0, -lv * H, 0], tOf(lv * H, LIFT_SPEED)));
    }
    const [x, y] = LiftSlide.pos(0, col);
    if (retrieving) {
      const car = this.car[pid];
      this.car[pid] = null;
      steps.add(`车从 ${pid} 号车板倒车开出。`, move([car], [0, 0, DRIVE_DIST], tdrive), remove(car));
    } else {
      const [car, idx] = this.newCar();
      this.car[pid] = car;
      steps.add(`车开上 ${pid} 号车板。`, spawn(car, [x, y, DRIVE_DIST], idx), move([car], [0, 0, -DRIVE_DIST], tdrive));
    }
    if (lv > 0) {
      this.grid[lv][col] = pid;
      steps.add(`${pid} 号车板升回 ${lv + 1}F。下层被横移的车板不用复位，空位留在哪都行。`,
        move(this.names(pid), [0, lv * H, 0], tOf(lv * H, LIFT_SPEED)));
    }
  }

  retrieve(sid, steps) { this.go(+sid, steps, true); }
  park(sid, steps) { this.go(+sid, steps, false); }

  ascii() {
    const lines = [];
    for (let lv = LEVELS - 1; lv >= 0; lv--) {
      const cells = this.grid[lv].map((p) => (p === null ? '空位' : `[${p}${this.car[p] ? '车' : '空'}]`));
      lines.push(`${lv + 1}F  ` + cells.map((c) => padc(c, 6)).join(' '));
    }
    return lines.join('\n');
  }

  poses() {
    const p = {};
    for (let lv = 0; lv < LEVELS; lv++) {
      this.grid[lv].forEach((pid, col) => {
        if (pid) for (const n of this.names(pid)) p[n] = [LiftSlide.pos(lv, col), 0];
      });
    }
    return p;
  }

  check() {
    const nulls = (r) => r.filter((v) => v === null).length;
    if (nulls(this.grid[0]) !== 1 || nulls(this.grid[1]) !== 1) throw new Error('每层空位数不对');
    if (this.grid[2].includes(null)) throw new Error('3F 不该有空位');
  }

  build(ctx) {
    ctx.ground(0, 3, 16, 18);
    ctx.driveway(0, 2.9, 11, 3 * W * 0.95);
    ctx.entrance(0, D / 2 + 0.9, 3 * W);
    const xs = [-1.5, -0.5, 0.5, 1.5].map((k) => k * W), z0 = -D / 2 - 0.05, z1 = D / 2 + 0.05, top = LEVELS * H;
    // 钢架：前后两排 H 型钢柱，每层前后各一根横梁，两侧纵梁，后面和侧面拉斜撑
    for (const x of xs) for (const z of [z0, z1]) if (z === z0 || Math.abs(x) > W) ctx.add(K.column(x, z, top + 0.1));
    for (const x of [xs[1], xs[2]]) ctx.add(K.column(x, z1, H + 0.1, { y: 2 * H, base: false, w: 0.14 }));
    for (let lv = 1; lv <= LEVELS; lv++) {
      for (const z of [z0, z1]) ctx.add(K.beam([0, lv * H - 0.12, z], 3 * W, 'x', { h: lv < 3 ? 0.18 : 0.26 }));
      for (const x of [xs[0], xs[3]]) ctx.add(K.beam([x, lv * H - 0.12, 0], D, 'z', { h: 0.16 }));
      ctx.text([-1.5 * W - 1.0, (lv - 1) * H + 0.6, D / 2], `${lv}F`, 16);
    }
    for (let lv = 0; lv < LEVELS; lv++) ctx.add(K.crossBrace(xs[0], xs[1], lv * H + 0.1, (lv + 1) * H - 0.2, z0), K.crossBrace(xs[2], xs[3], lv * H + 0.1, (lv + 1) * H - 0.2, z0));
    // 横移导轨：1F 的两条在地上，2F 的两条固定在前后横梁里侧（二层整套吊架在上面滚）
    for (const z of [-2.15, 2.15]) { ctx.box([0, 0.012, z], [3 * W, 0.024, 0.09], K.C.galv, 'metal'); ctx.box([0, 0.03, z], [3 * W, 0.02, 0.03], K.C.bare, 'metal'); }
    for (const z of [z0 + 0.13, z1 - 0.13]) ctx.box([0, 2 * H - 0.18, z], [3 * W, 0.05, 0.1], K.C.bare, 'metal');
    ctx.site(-1.5 * W - 0.7, 1.5 * W + 0.7, -D / 2 - 0.8, D / 2 + 0.3);
    for (let lv = 0; lv < LEVELS; lv++) {
      this.grid[lv].forEach((pid, col) => {
        if (!pid) return;
        const extra = [];
        if (lv === 0) {                                        // 1F 车板自己带横移电机和滚轮
          for (const z of [-2.15, 2.15]) for (const x of [-0.95, 0.95]) extra.push(...K.roller(x, -0.035, z, 0.055, 'z'));
          extra.push(...K.motor([-0.25, 0.1, -2.52], 0.55));
        }
        ctx.pallet(`P${pid}`, LiftSlide.pos(lv, col), { tag: String(pid), extra });
        if (lv > 0) {
          // 提升机构：电机 → 通轴 → 四个角的链轮 → 四根链条吊着车板。2F 的这一套装在能横移的吊架上，3F 的固定在顶梁上
          const hz = 2.3, hx = 1.17, frame = [];
          for (const z of [-hz, hz]) frame.push(['cyl', [-hx - 0.06, 0, z], [2 * hx + 0.12, 0, 0], 0.028, K.C.bare, 'metal'], ...K.beam([0, 0.21, z], 2 * hx + 0.2, 'x', { h: 0.1, w: 0.09 }));
          for (const x of [-hx, hx]) frame.push(...K.beam([x * 0.94, 0.21, 0], 2 * hz, 'z', { h: 0.1, w: 0.08 }), ['box', [x, 0.115, 0], [0.012, 0.03, 2 * hz], K.C.dark, 'metal'], ['box', [x, -0.115, 0], [0.012, 0.03, 2 * hz], K.C.dark, 'metal']);
          frame.push(...K.motor([-0.2, 0.02, -hz], 0.95));
          if (lv === 1) for (const z of [-hz - 0.17, hz + 0.17]) for (const x of [-0.9, 0.9]) frame.push(...K.roller(x, 0.27, z, 0.07, 'z'));
          ctx.hoist(`P${pid}`, { top: (lv + 1) * H - 0.38, at: [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]], frame });
        }
        if (this.car[pid]) ctx.car(this.car[pid], LiftSlide.pos(lv, col), carIdx(this.car[pid]));
      });
    }
  }
}
