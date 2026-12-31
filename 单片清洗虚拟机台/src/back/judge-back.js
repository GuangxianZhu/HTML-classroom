// 恢复页的裁判：看真实状态，管 REQ-301～307。湿洗自己的 39 条仍由 judge.js 管
export function makeJudgeB(P) {
  const v = (k) => P[k].v, lim = v('lim.mix') / 100, bad = {}, M = ['sc1', 'water', 'dhf', 'ipa'], c = { dhf: 0, first: 0, dried: null, sc1: 0, hang: 0, over: 0, had: false, used: false, asked: false }; let f0 = {}, r0 = 0, p0 = null;
  const hit = (id, t) => { if (!(id in bad)) bad[id] = t; };
  return {
    save: () => [bad, c, f0, r0, p0], load(q) { Object.assign(bad, q[0]); Object.assign(c, q[1]); [, , f0, r0, p0] = q; },
    // w：stopped 停下了没有、go 人按恢复了没有、run 程序又动起来了没有、cause 起因还在不在、hang 死机了没有
    see(t, x, w, dt) {
      const start = M.filter((m) => x.flow[m] > 0 && !(f0[m] > 0)), faster = x.rpm > r0 + .01, ring = [x.base, x.acid, x.water, x.org], move = p0 && ring.some((r, i) => Math.abs(r - p0[i]) > 1e-6), wetNow = M.some((m) => x.flow[m] > 0), wet = x.vol > 1e-3;
      if (wet) c.used = true; if (x.frac.dhf > .01 && wet) { c.dhf += dt; if (!w.run) c.had = true; }
      if (c.used && !wet && c.dried === null && !w.run && !w.spin) c.dried = t;
      if (w.hang) { c.hang += dt; if (wetNow) c.over = c.hang; if (c.hang > v('wd.lim') && wetNow) hit('REQ-307', t); }
      if (w.stopped && !w.go && (start.length || faster || move)) hit('REQ-301', t);
      if (w.run || w.stopped) { const l = x.last, tot = l.sc1 + l.water + l.dhf + l.ipa; if (tot > 1e-9 && ((l.dest === 'acidWaste' && l.sc1 / tot > lim) || (/baseWaste|sc1Rec/.test(l.dest) && l.dhf / tot > lim))) hit('REQ-303', t); if (start.includes('dhf') && c.had) hit('REQ-304', t); }
      if (w.go) c.asked = true;
      if (w.run) { if (w.cause && (start.length || faster)) hit('REQ-302', t); if (x.flow.sc1 > 0) c.sc1 += dt; if (start.includes('dhf') && c.dried !== null && c.sc1 < v('sc1.min')) hit('REQ-305', t); }
      f0 = { ...x.flow }; r0 = x.rpm; p0 = ring;
    },
    result(done, log) { if (done && c.asked && !log.length) hit('REQ-306', 0); return { bad, c, red: Object.keys(bad).sort() }; },
  };
}
