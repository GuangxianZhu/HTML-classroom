// 机械手（虚拟设备）：一只湿手、一只干手，装在同一根滑轨上。只认命令，按真实的快慢动。
// 拿着湿片时，每次加速、减速都会洒一点：液膜越厚，洒得越多（厚度的三次方）。
import { AREA } from '../dry/model.js';
export function makeHand(L, v) {
  const at = (k) => L[k].v, bad = {}, s = { x: at('rob.dist') / 2, vx: 0, e: 0, ve: 0, z: 0, use: 'W', sel: 0, W: null, D: null, spill: 0 };
  // 走到 to：能停得住就加速，停不住就减速
  const run = (p, u, to, max, dt) => { const d = to - p, a = at('rob.a'), want = Math.sign(d) * Math.min(max, Math.sqrt(2 * a * Math.max(0, Math.abs(d) - 1e-4))), n = u + Math.max(-a * dt, Math.min(a * dt, want - u)), q = p + n * dt; return Math.abs(d) < 2e-3 && Math.abs(n) < .08 ? [to, 0] : [q, n]; };
  return {
    s, inject: (k) => { bad[k] = true; },
    step(O, dt, take, put) {                                                 // take(哪边) 拿走那边的片子，put(哪边, 片子) 放下
      if (bad.rob || bad.pwr) { s.vx = s.ve = 0; return; } const k = bad.robSlow ? at('fault.slow') / 100 : 1, u0 = [s.vx, s.ve], hold = s.W || s.D; if (s.e === 0 && !bad.selStick) { const g = O.use === 'D' ? 1 : 0, c = dt * k / at('rob.sel'); s.sel = g > s.sel ? Math.min(g, s.sel + c) : Math.max(g, s.sel - c); } s.use = s.sel < .5 ? 'W' : 'D';   // 换手：两只手叠着，整根柱子升降一小段
      if (s.e === 0) [s.x, s.vx] = run(s.x, s.vx, O.x, v * k, dt); if (s.vx === 0) [s.e, s.ve] = run(s.e, s.ve, O.e * at('rob.reach'), at('rob.ve') * k, dt);
      const z = s.z; s.z = s.z < O.z ? Math.min(O.z, s.z + dt * k / at('rob.z')) : Math.max(O.z, s.z - dt * k / at('rob.z')); const side = s.x < .01 ? 'wet' : s.x > at('rob.dist') - .01 ? 'dry' : '', full = s.e > at('rob.reach') - .01;
      if (full && side && z < .3 && s.z >= .3 && !s[s.use] && !bad.noGrip) s[s.use] = take(side); if (!side && s.e === 0 && z > .3 && s.z <= .3) s[s.use] = null;                    // 在中间放下，就是放回片盒
      if (full && side && z > .3 && s.z <= .3 && s[s.use]) { put(side, s[s.use]); s[s.use] = null; }
      if (hold && hold.ml > 0) { const h = hold.ml * 1e-6 / AREA, dv = Math.abs(s.vx - u0[0]) + Math.abs(s.ve - u0[1]), out = Math.min(hold.ml, .3 * h ** 3 * dv / (3 * at('nu') * 1e-6) * 1e6); hold.ml -= out; s.spill += out; hold.ml = Math.max(0, hold.ml - at('evap') * AREA * dt); }
    },
    inputs: () => ({ X: Math.max(0, Math.min(at('rob.dist'), s.x)), X_WET: s.x < .01 && s.vx === 0, X_DRY: s.x > at('rob.dist') - .01 && s.vx === 0, X_MID: Math.abs(s.x - at('rob.dist') / 2) < .01 && s.vx === 0, X_IN: s.e > at('rob.reach') - .01, X_BK: s.e < .001, X_HI: s.z > .99, X_LO: s.z < .01, X_HW: s.W ? 1 : 0, X_HD: s.D ? 1 : 0, X_UW: s.sel < .01 ? 1 : 0, X_UD: s.sel > .99 ? 1 : 0, X_ROK: bad.rob || bad.pwr ? 0 : 1 }),
  };
}
