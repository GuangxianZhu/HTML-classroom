// 裁判：看湿洗腔、机械手、干燥腔的真实状态，只核对交接这一段的要求。不看程序怎么想
export function makeJudgeL(L) {
  const v = (k) => L[k].v, bad = {}, z = { off: null, dt: null, min: 99, minT: 0, asked: null, hand: { W: '', D: '' }, stuck: 0, alarm: null, was: {} }, hit = (id, t, got) => { bad[id] ??= { t, got }; }; let done = null, seen = false, used = false, call = null;
  return {
    see(t, { w, O, h, d, ml, where, ready, free, alarmed }, dt) {             // ml 片上的液体；where 片子真正在哪
      const m = z.was, inW = h.s.x < .01 && h.s.e > .02, inD = h.s.x > v('rob.dist') - .01 && h.s.e > .02;
      if (w.flow.ipa > 0 && !(m.ipa > 0)) { z.asked = t; if (!ready) hit('REQ-111', t, '还没准备好，就开始换 IPA'); }
      if (m.ipa > 0 && !(w.flow.ipa > 0)) z.off = t; if (w.flow.water > 0 || w.flow.ipa > 0) z.off = null;
      if (where === 'dry' && d.fin > 0 && done === null) { done = t; if (z.off !== null) z.dt = t - z.off; }
      if (done === null && z.off !== null && t - z.off > v('lim.wet') && !alarmed.lost) hit('REQ-201', t, `停 IPA 以后过了 ${v('lim.wet')} 秒，还没开始升压`);
      if (z.off !== null && done === null && where !== 'done') { if (ml < z.min) { z.min = ml; z.minT = t; } if (ml < v('lim.cover')) hit('REQ-202', t, `只剩 ${ml.toFixed(1)} mL`); }
      if (m.w && inW && (m.rings !== w.base + w.acid + w.water + w.org || m.clamp !== w.clamp || w.rpm > 1)) hit('REQ-203', t, '手在湿洗腔里，环或者夹爪还在动'); if (m.w && inD && m.door !== d.door) hit('REQ-203', t, '手在干燥腔里，托盘动了'); if (inW || inD) used = true;
      if (free && done === null && z.asked !== null) hit('REQ-204', t, '还没升压，湿洗腔就叫了下一片');
      if (inW && h.s.z > .05 && h.s.z > m.z && h.s.z < .9 && w.clamp > .001) hit('REQ-205', t, '夹爪没松开就抬了');
      if (h.s.spill > v('lim.spill')) hit('REQ-206', t, `已经洒了 ${v('lim.spill')} mL`);
      for (const k of ['W', 'D']) { const c = h.s[k]; if (!c) continue; const kind = c.dry ? 'dry' : 'wet'; if (z.hand[k] && z.hand[k] !== kind) hit('REQ-112', t, '同一只手，先后拿了湿片和干片'); z.hand[k] = kind; seen = true; }
      const still = alarmed.stop && done === null && where !== 'done' && !(w.flow.water > 0); z.stuck = still ? z.stuck + dt : 0; if (still) call ??= t; if (z.stuck > v('lim.call') && !alarmed.any) hit('REQ-207', t, '湿片停住了，没有人知道');
      z.was = { w: 1, ipa: w.flow.ipa, rings: w.base + w.acid + w.water + w.org, clamp: w.clamp, door: d.door, z: h.s.z };
    },
    result(spill) {
      const r = {}, put = (id, met, got) => { r[id] = bad[id] ? { ok: false, ...bad[id] } : met ? { ok: true, got } : { ok: null, got: '这次没走到' }; };
      put('REQ-111', z.asked !== null, '看到“可以换 IPA”才开的'); put('REQ-112', seen, '湿片用湿手，干片用干手'); put('REQ-201', z.dt !== null, `用了 ${(z.dt || 0).toFixed(1)} 秒`); put('REQ-202', z.min < 99, `最少 ${z.min.toFixed(1)} mL`); put('REQ-203', used, '手在腔里时，都没动'); put('REQ-204', z.asked !== null, '升压以后才叫下一片'); put('REQ-205', seen, '都确认过'); put('REQ-206', seen, `一共洒了 ${spill.toFixed(1)} mL`); put('REQ-207', call !== null, '马上报警了');
      return { req: r, red: Object.keys(r).filter((k) => r[k].ok === false), wetSec: z.dt, min: z.min, start: done };
    },
  };
}
