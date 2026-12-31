// 恢复页多出来的硬件：看门狗（数心跳，停了就切断），和两只只用来核对的表。它们不听控制程序的
// hold 只有干燥腔用：先关住，过 wd.hold 秒还没人来，慢放阀再弹开
export function makeGear(P, plant, on = true, hold = false) {
  let last = null, tm = 0, cut = false, since = 0;
  return {
    late: false,
    step(hb, dt) { if (hb !== last) { last = hb; tm = 0; } else tm += dt; if (on && tm >= P['wd.time'].v - 1e-9 && !cut) { cut = true; since = 0; plant.trip(!!hold); } if (cut && hold && since >= 0) { since += dt; if (since >= P['wd.hold'].v) { since = -1; this.late = true; plant.trip(false); } } return cut; },
    clear() { tm = 0; cut = false; since = 0; },
    extra: () => { const x = plant.truth(true); return { T_TK1B: x.tk.sc1.T, F_MAIN: x.flow.water + (x.back.on ? P['back.flow'].v : 0) }; },
  };
}
// 核对：拿一个不相干的信号来比。返回发现了哪一样
export function crossCheck(P, I, o) {
  if (o.k === 'T_TK1') return Math.abs(I.T_TK1 - I.T_TK1B) > P['lim.t2'].v; if (o.k === 'F_WTR') return I.F_WTR > 0 && Math.abs(I.F_WTR + (o.back ? P['back.flow'].v : 0) - I.F_MAIN) > I.F_WTR * P['lim.main'].v / 100;
  if (o.k === 'P_EXH') return Math.abs(o.zero) > P['lim.zero'].v; return o.took > P['lim.trend'].v;
}
