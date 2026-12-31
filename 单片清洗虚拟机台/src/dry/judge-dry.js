// 裁判：只看虚拟设备的真实状态，不看控制器怎么想。每条给 { ok, got, t }
export function makeJudge(P, set) {
  const v = (k) => P[k].v, z = { ml: null, side: 0, low: null, wAt: null, cold: null, open: null, pull: null, top: [0, 0], gas: [0, 0], gasIn: 0, pin: null, off: null, pw: null, hold: true, up: false, was: 0, flow15: false }, W = set.ipa;
  return {
    see(t, x, O, dt) {
      const g = x.p - .1; if (z.ml === null && x.fin > 0) z.ml = [x.liq / v('ipa.rho') * 1e6, t]; if (x.side0 > z.side) { z.side = x.side0; z.sideT = t; }
      if (x.p > v('co2.pc')) z.up = true; if (x.p >= v('lim.p')) z.flow15 = true;
      if (z.flow15 && x.door > .98) { const m = Math.min(x.p - v('lim.p'), x.p - x.pc - v('lim.over')); if (x.wl * 100 >= v('lim.ipa') || x.liq > 0) { if (!z.low || m < z.low[0]) z.low = [m, t, x.p, x.pc]; } else z.low ||= [m, t, x.p, x.pc]; }
      if (z.flow15 && !z.wAt && x.p < v('lim.p') - .1) z.wAt = [x.liq > 0 ? 100 : x.wl * 100, t]; if (z.up && x.p >= v('co2.pc') && (!z.cold || x.T < z.cold[0])) z.cold = [x.T, t]; if (x.dome && !z.line) z.line = [t, x.p];
      if (x.fin > 1e-5 && x.pin < .97 && !z.open) z.open = [t, x.pin]; if (x.pin < z.was - 1e-6 && g > v('ctl.zero') * 1.5 && !z.pin) z.pin = [t, g]; if (x.burst && !z.pin) z.pin = [t, g]; z.was = x.pin;
      if (x.p > z.top[0]) z.top = [x.p, t]; if (x.ppm > z.gas[0]) z.gas = [x.ppm, t]; if (x.ppm > v('lim.gas') && x.fin > 1e-4) { z.gasIn += dt; z.gasT = t; }
      if (x.bad.power) { z.pw ??= [t, x.pin, 0]; if (t - z.pw[0] > 1 && x.fin > 1e-5) z.pw[2] = t; if (Math.abs(x.pin - z.pw[1]) > .02) z.hold = false; }
      if (x.pull && !z.pull) z.pull = [t, x.dome ? 'line' : x.dew ? 'dew' : 'bare'];
    },
    result(ev, seg) {
      const r = {}, set1 = (k, ok, t, got) => { r[k] = { ok, t: t ?? 0, got }; };
      if (z.ml) set1('REQ-101', z.ml[0] >= v('ipa.need'), z.ml[1], `升压开始时还有 ${z.ml[0].toFixed(1)} mL`); set1('REQ-102', z.side < .5, z.sideT, z.side < .5 ? '压力够以前，没有冲过正面' : `侧面冲了 ${z.side.toFixed(1)} 秒`);
      if (z.low) set1('REQ-103', z.low[0] >= -.01, z.low[1], z.low[0] >= -.01 ? 'IPA 没带干净以前，压力一直够' : `IPA 还在，压力掉到 ${z.low[2].toFixed(1)} MPa`); if (z.wAt) set1('REQ-104', z.wAt[0] < v('lim.ipa'), z.wAt[1], z.wAt[0] >= 100 ? '片上还有液体就降压了' : `降压时片边还剩 ${z.wAt[0] < .01 ? '不到 0.01' : z.wAt[0].toFixed(2)}%`);
      if (z.cold) set1('REQ-105', z.cold[0] >= v('co2.tc') + v('lim.dt'), z.cold[1], `最凉 ${z.cold[0].toFixed(0)} ℃，要不低于 ${(v('co2.tc') + v('lim.dt')).toFixed(1)} ℃`);
      set1('REQ-106', !z.open, z.open?.[0], z.open ? `锁销只插了 ${(z.open[1] * 100).toFixed(0)}%，气就进来了` : '进气时锁销都插到位'); set1('REQ-107', !z.pin, z.pin?.[0], z.pin ? `还有 ${z.pin[1].toFixed(1)} MPa，锁就开了` : '有压力时锁销没退过');
      set1('REQ-108', z.top[0] <= v('eq.design'), z.top[1], `最高 ${z.top[0].toFixed(1)} MPa`); set1('REQ-109', !z.pw || (!z.pw[2] && z.hold && !z.line), z.pw?.[2] || z.pw?.[0], !z.pw ? '这次没断电' : z.pw[2] ? '断电后还在进气' : !z.hold ? '断电后锁销动了' : z.line ? '放空时撞线了' : '进气关了，锁没动，慢慢放');
      set1('REQ-110', z.gas[0] < v('lim.gasMax') && z.gasIn < 1, z.gas[1], z.gas[0] < .01 ? '外罩里没有漏' : `外罩里最高 ${z.gas[0].toFixed(2)}%`);
      const why = { line: '撞上了二氧化碳的分界线', dew: '剩下的 IPA 又结成了液体', bare: '液体提前没了，沟里收干' }; set1('REQ-113', !z.pull, z.pull?.[0], z.pull ? `第 ${z.pull[0].toFixed(0)} 秒，${why[z.pull[1]]}` : '一次都没有出现'); set1('REQ-114', !ev.boil, ev.boil?.t, ev.boil ? `第 ${ev.boil.t.toFixed(0)} 秒开始沸腾` : '没有沸腾');
      return { req: r, line: z.line ? { t: z.line[0] } : null, pull: z.pull ? { t: z.pull[0], why: z.pull[1] } : null, red: Object.keys(r).filter((k) => !r[k].ok) };
    },
  };
}
