// 两只腔这一头：把自己的状态变成信号发出去；收到的信号先看一眼讲不讲得通，再交给自己的控制程序。只看信号和自己的步骤
export function makeWetEnd(L, LOC, dt) {
  const v = (k) => L[k].v, alm = {}, log = []; let t = -dt, th = 0, tw = 0;
  const raise = (id) => { const e = LOC.find((q) => q.id === id); if (e.alm in alm) return; alm[e.alm] = t; log.push({ t, who: '湿洗腔', alm: e.alm, text: `${e.n} → ${e.do}` }); };
  return {
    alm, log,
    say: ({ step }) => ({ L_OFF: step === 'offer', W_IPA: /^(ipa|puddle)/.test(step), W_STP: /^(stop|down|release|offer)$/.test(step), W_EMP: step === 'empty', W_SOK: /^(soak|again)/.test(step) }),
    // 手伸进来一趟只要几秒；一直说“手在腔里”，或者一边说可以换、一边说退回，都是线坏了
    hear(G, st, pwr) {
      t += dt; th = G.L_HND ? th + dt : 0; tw = st.rk === 'rinse2' && st.step === 'rinse' ? tw + dt : 0;
      if (pwr) { if (th > v('lim.hnd') || (G.L_GO && G.L_WET)) raise('wet'); if (tw > v('lim.wait')) raise('wait'); }
      const bad = LOC[0].alm in alm; return { ...G, L_GO: G.L_GO && !bad, L_WET: (G.L_WET || (bad && /^(ipaopen|ipa|puddle|stop)$/.test(st.step))) && !G.L_GOT };      // 片子已经拿走，就没有东西可退了
    },
  };
}
export function makeDryEnd(L, LOC, dt) {
  const v = (k) => L[k].v, alm = {}, log = [], e = LOC.find((q) => q.id === 'dry'); let t = -dt, th = 0;
  return {
    alm, log,
    // 推托盘：片子放好了，手也确实不在。退托盘：还没进气，手也不在
    hear(G, gas, pwr) { t += dt; th = G.L_HND ? th + dt : 0; if (pwr && th > v('lim.hnd') && !(e.alm in alm)) { alm[e.alm] = t; log.push({ t, who: '干燥腔', alm: e.alm, text: `${e.n} → ${e.do}` }); } return { start: G.L_PUT && !G.L_HND, eject: G.D_EJ && !gas && !G.L_HND, bad: e.alm in alm }; },
  };
}
