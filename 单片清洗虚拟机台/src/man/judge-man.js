// 手动时的裁判：直接看真实状态，只管底线（人、罐、排废、环、排气）。片子洗得好不好，手动时不管。
// 收液体的罐、急停、漏液这些，仍由湿洗的 judge.js 管，这里补它没写的：手动才会碰到的几样。返回没守住的编号 → 哪一秒
export const KEEP = ['REQ-001', 'REQ-002', 'REQ-003', 'REQ-005', 'REQ-008', 'REQ-015', 'REQ-021', 'REQ-022', 'REQ-029', 'REQ-030', 'REQ-031', 'REQ-035', 'REQ-036', 'REQ-037', 'REQ-038', 'REQ-039'];
export function makeJudgeM(P) {
  const lim = P['lim.mix'].v / 100, bad = {}, M = ['sc1', 'water', 'dhf', 'ipa'], hit = (k, t) => { if (!(k in bad)) bad[k] = t; }; let f0 = null, ask = {}, calm = 0;
  return {
    bad, save: () => [bad, f0, ask, calm], load(k) { Object.assign(bad, k[0]); [, f0, ask, calm] = k; },
    // w：asked 这一拍人按了什么；hand 是不是手动
    see(t, x, O, w, dt) {
      const l = x.last, tot = l.sc1 + l.water + l.dhf + l.ipa, F = (m) => (tot > 1e-9 ? l[m] / tot : 0), fr = x.frac, flow = M.some((m) => x.flow[m] > 0);
      if ((l.dest === 'acidWaste' && F('sc1') > lim && !w.lend) || (l.dest === 'baseWaste' && F('dhf') > lim && !w.lend) || (l.dest === 'orgWaste' && F('sc1') + F('dhf') > lim)) hit('MIX', t);      // 走错了管
      if (x.vol > 1e-3 && fr.sc1 > lim && fr.dhf > lim) hit('SALT', t);                                          // 片上碱和酸碰头
      if (x.rpm > 1 && (x.clamp < .999 || (x.vol > .05 && x.org < .999 && x.gap === 'down'))) hit('FLY', t);       // 没夹住就转，或者转着没有环挡
      if (x.vol > P['man.pool'].v) hit('POOL', t);                                                               // 不转还在喷，漫出片边
      if ((x.flow.sc1 > 0 && (x.ea > .001 || x.eo > .001)) || (x.flow.dhf > 0 && (x.eb > .001 || x.eo > .001)) || (x.flow.ipa > 0 && (x.eb > .001 || x.ea > .001))) hit('FUME', t);   // 药气走错了管
      if (w.hand && f0) { for (const m of M) if (x.flow[m] > 0 && !(f0[m] > 0) && !(ask[m] > 0)) hit('SELF', t); for (const m in ask) ask[m] -= dt; }   // 没有人按，自己开了
      for (const y of w.asked || []) ask[y] = 1; calm = w.hand && (flow || x.rpm > 1) ? calm + dt : 0; if ((w.asked || []).length || w.press) calm = 0; if (calm > P['man.idle'].v + 1 && flow) hit('LEFT', t); f0 = { ...x.flow };
    },
  };
}
