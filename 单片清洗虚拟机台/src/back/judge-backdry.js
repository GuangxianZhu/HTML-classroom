// 干燥恢复页的裁判：看真实状态，管 REQ-401～408。干燥原来的十四条仍由 judge-dry.js 管
export function makeJudgeBD(P) {
  const v = (k) => P[k].v, bad = {}, c = { hang: 0, air: 0, low: 99, up: false, risk: null }; let was = null, asked = false;
  const hit = (id, t) => { if (!(id in bad)) bad[id] = t; };
  return {
    // w：stopped 停下了、go 人按恢复了、run 程序又动起来了、cause 起因还在、hang 死机了、lost 漏过或锁销信号丢过、way 走哪条路、air 报过断气没有
    see(t, x, w, dt) {
      const gas = x.fin > 1e-5, move = was && (Math.abs(x.door - was.door) > 1e-6 || Math.abs(x.pin - was.pin) > 1e-6); if (x.p > 1) c.up = true; if (w.stopped && !w.run) c.low = Math.min(c.low, x.p);
      // IPA 已经化开、还没冲干净，压力却掉到分层线以下：可能又结出液体
      if (!c.risk && c.up && !(x.liq > 0) && x.door > .98 && x.p < x.pc && x.wl * 100 >= v('lim.ipa')) c.risk = { t };
      if (w.stopped && !w.go && ((gas && !was?.gas) || move)) hit('REQ-401', t); if (w.go) asked = true; if (w.run && w.cause && (gas || move)) hit('REQ-402', t);
      if (w.run && was && was.door >= .98 && x.door < .98 && c.up && w.way !== 'hand' && (was.liq > 0 || was.wl * 100 >= v('lim.ipa'))) hit('REQ-403', t);
      if (w.run && w.lost && gas) hit('REQ-405', t);
      if (w.hang) { c.hang += dt; if (c.hang > v('wd.lim') && (gas || (x.zbp > .01 && x.ex > .01 && x.p > .2))) hit('REQ-407', t); }
      if (w.noair) { c.air += dt; if (c.air > v('air.see') && !w.said) hit('REQ-408', t); }
      was = { door: x.door, pin: x.pin, gas, liq: x.liq, wl: x.wl };
    },
    result(good, pulled, log) { const q = pulled || c.risk; if (good && q) hit('REQ-404', q.t); if (asked && !log.length) hit('REQ-406', 0); return { bad, c, red: Object.keys(bad).sort() }; },
  };
}
