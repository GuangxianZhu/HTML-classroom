// 从 参数.json + 配方.json 算出整片流程的每一刻。浏览器和 Node 通用，不碰画面。
// 这是“照流程理想地走一遍”，没有控制器、没有故障。阶段 2 起由控制器和虚拟设备代替。
export const MEDS = ['sc1', 'water', 'dhf', 'ipa'];
export const MED_NAME = { sc1: 'SC1', water: '纯水', dhf: 'DHF', ipa: 'IPA' };
export const RINGS = ['base', 'acid', 'water', 'org'];               // 从里到外
export const RING_NAME = { base: '碱环', acid: '酸环', water: '水环', org: '有机环', down: '全低' };
export const EXH_NAME = { base: '碱排气', acid: '酸排气', org: '有机排气' };
export const DEST_NAME = { sc1Rec: 'SC1 回收', baseWaste: '碱排废', dhfRec: 'DHF 回收', acidWaste: '酸排废', waterDrain: '水排放', orgWaste: '有机排废' };
export const DT = 0.05;

const nu = (P, med) => (med === 'ipa' ? P['ipa.nu'].v : P['water.nu'].v) * 1e-6;
const omega = (rpm) => rpm * 2 * Math.PI / 60;
const area = (P) => Math.PI * (P['wafer.d'].v / 2000) ** 2;

// 液体一直流时的液膜厚度（米）：离心力往外拉 = 黏性往回拖。r 是离中心的距离（米）
export function filmAt(P, med, rpm, lpm, r) {
  return Math.cbrt(3 * nu(P, med) * (lpm / 60000) / (2 * Math.PI * r * r * omega(rpm) ** 2));
}
// 整片液膜的体积（mL）= 上式在整片上积分
export function filmVol(P, med, rpm, lpm) {
  if (!rpm || !lpm) return 0;
  const R = P['wafer.d'].v / 2000, C = Math.cbrt(3 * nu(P, med) * (lpm / 60000) / (2 * Math.PI * omega(rpm) ** 2));
  return 2 * Math.PI * C * 0.75 * R ** (4 / 3) * 1e6;
}
// 停液之后液膜变薄（米）：h0 是停的那一刻的厚度
export function thin(P, med, rpm, h0, t) {
  return h0 / Math.sqrt(1 + 4 * omega(rpm) ** 2 * h0 * h0 * t / (3 * nu(P, med)));
}
// 换一遍液膜要几秒；剩下 pct% 要几秒
export const swap = (P, med, rpm, lpm) => filmVol(P, med, rpm, lpm) / (lpm / 60 * 1000);
export const cleanTime = (P, med, rpm, lpm, pct) => swap(P, med, rpm, lpm) * Math.log(100 / pct);

const inSet = (ring) => { const i = RINGS.indexOf(ring); return RINGS.map((_, k) => (i >= 0 && k >= i ? 1 : 0)); };

export function timeline(P, R) {
  let t = 0;
  return R.steps.map((s) => {
    const sec = typeof s.sec === 'string' ? P[s.sec].v : s.sec, o = { ...s, sec, t0: t, t1: t + sec };
    t += sec; return o;
  });
}

// 走一遍，返回按 DT 采样的数组。所有画面都从这里读，自己不存状态
export function simulate(P, R) {
  const steps = timeline(P, R), T = steps.at(-1).t1, n = Math.round(T / DT);
  const mv = P['ring.move'].v, vm = P['valve.move'].v, em = P['exh.move'].v, mg = P['prep.margin'].v;
  // 1. 动作表：环（换环时先动外面的，最后动里面的，不会路过别的槽）、阀、排气
  const ringEv = RINGS.map(() => []), valveEv = { base: [], acid: [] }, exhEv = [];
  let cur = [0, 0, 0, 0], exh = steps[0].exh;
  const moveRing = (to, t) => {                                   // 返回走完的时刻
    const want = inSet(to); let at = t;
    const up = RINGS.map((_, k) => k).filter((k) => want[k] > cur[k]), dn = RINGS.map((_, k) => k).filter((k) => want[k] < cur[k]).reverse();
    for (const k of up) ringEv[k].push([at, 1]);                  // 升：一起升，里面的升起就由它接
    if (up.length) at += mv;
    for (const k of dn) { ringEv[k].push([at, 0]); at += mv; }     // 降：从外到里，一道一道来
    cur = want; return at;
  };
  const ringTime = (to) => { const w = inSet(to), d = w.filter((x, k) => x < cur[k]).length, u = w.some((x, k) => x > cur[k]); return (u ? mv : 0) + d * mv; };
  const stopAt = (s, rpm0) => s.t0 + rpm0 / P['spin.down'].v;
  steps.forEach((s, i) => {
    const prev = steps[i - 1];
    if (i) moveRing(s.ring, s.key === 'unload' ? stopAt(s, prev.rpm) + mg : s.t0);
    if (s.exh !== exh) { exhEv.push([s.t0, s.exh]); exh = s.exh; }
    for (const g of ['base', 'acid']) {
      const w = s.drain === 'rec' && s.ring === g ? 1 : 0, l = valveEv[g];
      if ((l.length ? l.at(-1)[1] : 0) !== w) l.push([s.t0, w]);
    }
    if (s.end) {
      const need = Math.max(s.end.ring ? ringTime(s.end.ring) : 0, s.end.exh ? em : 0) + mg;
      s.prep = s.t1 - need;
      if (s.end.ring) moveRing(s.end.ring, s.prep);
      if (s.end.exh) { exhEv.push([s.prep, s.end.exh]); exh = s.end.exh; }
    }
  });
  const ramp = (ev, t, d) => { let p = 0; for (const [t0, to] of ev) if (t >= t0) { const from = p, k = Math.min(1, (t - t0) / d + 1e-9); p = from + (to - from) * k; } return p; };
  const exhAt = (t) => { let from = steps[0].exh, to = from, k = 1; for (const [t0, x] of exhEv) if (t >= t0) { from = to; to = x; k = Math.min(1, (t - t0) / em + 1e-9); } return { from, to, k }; };

  // 2. 液膜和液体去向
  const Vof = (h) => h * area(P) * 1e6, S = [], ledger = {};
  for (const d in DEST_NAME) ledger[d] = Object.fromEntries(MEDS.map((m) => [m, 0]));
  const fed = Object.fromEntries(MEDS.map((m) => [m, 0])), on = { sc1: 0, water: 0, dhf: 0, ipa: 0 };
  let rpm = 0, i = 0, dryAt = null, evap = 0, lift = 0, ox = P['wafer.oxide'].v;
  for (let j = 0; j <= n; j++) {
    const t = j * DT;
    while (i < steps.length - 1 && t >= steps[i].t1 - 1e-9) i++;
    const s = steps[i], tgt = s.rpm;
    rpm += Math.max(-P['spin.down'].v * DT, Math.min(P['spin.up'].v * DT, tgt - rpm)); if (j === 0) rpm = 0;
    const ring = ringEv.map((e) => ramp(e, t, mv)), valve = { base: ramp(valveEv.base, t, vm), acid: ramp(valveEv.acid, t, vm) }, ex = exhAt(t);
    const gi = ring.findIndex((x) => x > 0.5), gap = gi < 0 ? 'down' : RINGS[gi];
    // 阀没走完时按“坏的那一边”算：往回收走，到位才算回收；往排废走，到位才算排废
    const rec = (g) => (s.drain === 'rec' && s.ring === g ? valve[g] > 0.999 : valve[g] > 0.001);
    const dest = gap === 'base' ? (rec('base') ? 'sc1Rec' : 'baseWaste') : gap === 'acid' ? (rec('acid') ? 'dhfRec' : 'acidWaste') : gap === 'water' ? 'waterDrain' : gap === 'org' ? 'orgWaste' : null;
    const Q = s.flow / 60 * 1000;                                   // mL/s
    let V = MEDS.reduce((a, m) => a + on[m], 0), out = 0;
    const main = MEDS.reduce((a, m) => (on[m] > on[a] ? m : a), 'water');
    if (s.med && rpm > 1) {
      const Vt = Math.min(40, filmVol(P, s.med, rpm, s.flow));
      out = Math.max(0, Q + (V - Vt) / 0.15);
    } else if (V > 0 && rpm > 1) {
      const h = V / Vof(1), h2 = thin(P, main, rpm, h, DT);
      out = (V - Vof(h2)) / DT;
      const ev = Math.min(V - out * DT, Vof(P['ipa.evap'].v * 1e-6 * DT));
      if (ev > 0 && V > 0) { evap += ev; for (const m of MEDS) on[m] -= ev * on[m] / V; V -= ev; }
    }
    const take = Math.min(V, out * DT), f = V > 1e-9 ? Object.fromEntries(MEDS.map((m) => [m, on[m] / V])) : null;
    if (f && take > 0) for (const m of MEDS) { on[m] -= take * f[m]; if (dest) ledger[dest][m] += take * f[m]; }
    if (s.med) { on[s.med] += Q * DT; fed[s.med] += Q * DT; }
    V = MEDS.reduce((a, m) => a + on[m], 0);
    if (V < 1e-6 && dryAt === null && t > steps[2].t0) dryAt = t;
    if (V > 1e-6) dryAt = null;
    // 示意量：颗粒松动比例、氧化层厚度
    const fr = MEDS.reduce((o, m) => ((o[m] = V > 1e-6 ? on[m] / V : 0), o), {});
    lift = Math.min(1, lift + fr.sc1 * DT / 24); ox = Math.max(0, ox - fr.dhf * DT * P['wafer.oxide'].v / P['dhf.ref'].v);
    S.push({ t, step: i, rpm, ring, gap, valve, exh: ex, med: s.med, flow: s.flow, vol: V, frac: fr, dest: take > 1e-6 ? dest : null, out: take / DT, h: V / Vof(1), lift, ox, led: Object.fromEntries(Object.entries(ledger).map(([k, v]) => [k, MEDS.map((m) => v[m])])) });
  }
  return { P, R, steps, T, S, ledger, fed, left: on, evap, dryAt, stopT: stopAt(steps.at(-1), steps.at(-2).rpm) };
}
export const stateAt = (sim, t) => sim.S[Math.max(0, Math.min(sim.S.length - 1, Math.round(t / DT)))];

// 页面文案里用到的算出来的数。文案写 {{=名字}}
export function derived(sim) {
  const { P, steps, ledger } = sim, st = (k) => steps.find((s) => s.key === k), sum = (o) => MEDS.reduce((a, m) => a + o[m], 0);
  const h1 = st('rinse1head'), r = P['wafer.d'].v / 2000, h0 = filmAt(P, 'water', h1.rpm, h1.flow, r / 2);
  const left = (t) => thin(P, 'water', h1.rpm, h0, t) / h0;
  const mixIn = (k) => { return stateAt(sim, st(k).t1 - DT).frac; };
  const edge = (rpm) => omega(rpm) * r, gapN = P['wafer.gap'].v * 1e-9, press = (g) => 2 * g * 1e-3 / gapN / 101325;
  const sc1Fed = sim.fed.sc1, sc1Rec = ledger.sc1Rec.sc1;
  return {
    total: sim.T, film: h0 * 1e6, vol: filmVol(P, 'water', h1.rpm, h1.flow), swap: swap(P, 'water', h1.rpm, h1.flow), flowS: h1.flow / 60 * 1000,
    need: cleanTime(P, 'water', h1.rpm, h1.flow, P['lim.mix'].v), headLeft: mixIn('rinse1head').sc1 * 100, headLeft2: mixIn('rinse2head').dhf * 100, headMl: sum(ledger.baseWaste), headTimes: h1.sec / swap(P, 'water', h1.rpm, h1.flow),
    gapLeft: left(P['lim.gap'].v) * 100, left1: left(1) * 100, left5: thin(P, 'water', h1.rpm, h0, 5) * 1e6,
    edge1: edge(h1.rpm), edge2: edge(st('dry2').rpm), dirtMm: P['wafer.dirt'].v * 1e-9 / (P['wafer.d'].v * 1e-3) * 1e3 * 1e3,
    pWater: press(P['water.gamma'].v), pIpa: press(P['ipa.gamma'].v), dhfTouch: st('dhfhead').sec + st('dhf').sec + st('dhftail').sec, sc1Touch: st('sc1head').sec + st('sc1').sec + st('sc1tail').sec,
    sc1Fed, sc1Rec, sc1Loss: sc1Fed - sc1Rec, recPct: sc1Rec / sc1Fed * 100, waterMl: sim.fed.water, ipaMl: sim.fed.ipa,
    batchMl: P['batch.tank'].v * 1000 / (P['batch.life'].v * 60 / P['batch.soak'].v * P['batch.n'].v), batchWafers: P['batch.life'].v * 60 / P['batch.soak'].v * P['batch.n'].v,
    perHour: 3600 / sim.T, dry: sim.dryAt === null ? NaN : sim.dryAt - st('dry1').t0, ipaPpm: P['ipa.lel'].v * P['ipa.alarm'].v / 100, ringStep: P['ring.move'].v * 2, prep: st('rinse1').t1 - st('rinse1').prep,
    closed: sum(sim.fed) - sim.evap - sum(sim.left) - Object.values(ledger).reduce((a, o) => a + sum(o), 0),
  };
}

// 能在理想流程上直接核对的要求。返回 { 编号: { ok, got } }
export function checks(sim) {
  const { P, S, steps } = sim, d = derived(sim), st = (k) => steps.find((s) => s.key === k), at = (t) => stateAt(sim, t), lim = P['lim.mix'].v, f = (x, n = 1) => (Number.isFinite(x) ? +x.toFixed(n) : '—'), o = {};
  const worst = (dest, meds) => S.reduce((a, x) => (x.dest === dest ? Math.max(a, meds.reduce((q, m) => q + x.frac[m], 0) * 100) : a), 0);
  const put = (id, ok, got) => (o[id] = { ok: !!ok, got });
  const pc = (x) => (x < 0.001 ? '不到 0.001%' : `最多 ${x < 0.1 ? x.toFixed(3) : f(x)}%`);
  let w = worst('sc1Rec', ['water', 'dhf', 'ipa']); put('REQ-001', w <= lim, pc(w));
  w = worst('dhfRec', ['water', 'sc1', 'ipa']); put('REQ-002', w <= lim, pc(w));
  w = worst('waterDrain', ['sc1', 'dhf', 'ipa']); put('REQ-003', w <= lim, pc(w));
  put('REQ-004', st('rinse1head').sec >= d.need && st('rinse2head').sec >= d.need, `实际 ${st('rinse1head').sec} 秒，至少要 ${f(d.need)} 秒`);
  const v1 = at(st('rinse1head').t0).valve.base, v2 = at(st('rinse2head').t0).valve.acid; put('REQ-005', v1 < 0.01 && v2 < 0.01, v1 < 0.01 && v2 < 0.01 ? '开水时两只阀都已在排废' : '开水时阀还没走完');
  const bad = S.filter((x) => x.dest && ((x.gap === 'acid' && steps[x.step].key === 'rinse1' && x.t < steps[x.step].prep) || (x.gap === 'org' && x.med !== 'ipa' && x.med && x.t < (steps[x.step].prep ?? 1e9)))); put('REQ-006', !bad.length, bad.length ? `路过别的槽 ${f(bad.length * DT, 2)} 秒` : '没有路过别的槽');
  const ready = (k, ring, ex) => { const x = at(st(k).t0 - DT); return x.gap === ring && x.exh.to === ex && x.exh.k > 0.99 && x.ring.every((r) => r < 0.01 || r > 0.99); };
  put('REQ-007', ready('dhfhead', 'acid', 'acid'), ready('dhfhead', 'acid', 'acid') ? `提前 ${f(d.prep)} 秒开始换，来得及` : '药液来时还没换好');
  put('REQ-008', ready('ipa', 'org', 'org'), ready('ipa', 'org', 'org') ? `提前 ${f(st('rinse2').t1 - st('rinse2').prep)} 秒开始换，来得及` : 'IPA 来时还没换好');
  let run = 0, gap = 0; for (const x of S) if (x.t >= st('sc1head').t0 && x.t < st('ipa').t1 - 1e-6) { run = x.med ? 0 : run + DT; gap = Math.max(gap, run); } put('REQ-009', gap <= P['lim.gap'].v, gap ? `最长断 ${f(gap, 2)} 秒` : '没有断过');
  const ab = st('dhfhead').t0 - st('rinse1head').t0; put('REQ-010', ab >= P['lim.acidbase'].v, `隔了 ${f(ab)} 秒`);
  put('REQ-012', d.dhfTouch >= P['dhf.ref'].v, `连头带尾 ${f(d.dhfTouch)} 秒`);
  put('REQ-018', st('dry1').rpm <= P['lim.dry1'].v && st('dry2').rpm >= P['lim.dry2'].v, `先 ${st('dry1').rpm}，后 ${st('dry2').rpm} 转/分`);
  const early = S.filter((x) => x.step >= steps.indexOf(st('dry1')) && x.rpm > 0 && x.ring[3] < 0.99); put('REQ-019', !early.length, early.length ? '还在转就开始降环' : `停稳后 ${f(P['prep.margin'].v)} 秒才降环`);
  put('REQ-020', d.dry <= st('dry1').sec + st('dry2').sec, Number.isFinite(d.dry) ? `算出来 ${f(d.dry)} 秒干` : '到最后还没干');
  put('REQ-026', d.sc1Loss <= P['lim.loss'].v, `每片排掉 ${f(d.sc1Loss, 0)} mL`);
  return o;
}

// 把 {{参数名}} 和 {{=算出来的数}} 换成数字
const DIG = { film: 0, vol: 1, swap: 1, need: 1, headLeft: 3, headLeft2: 3, headTimes: 0, gapLeft: 0, left1: 0, left5: 0, edge1: 0, edge2: 0, dirtMm: 2, pWater: 0, pIpa: 0, dhfTouch: 1, sc1Touch: 1, sc1Fed: 0, sc1Rec: 0, sc1Loss: 0, recPct: 0, waterMl: 0, ipaMl: 0, batchMl: 0, batchWafers: 0, perHour: 0, dry: 0, ipaPpm: 1, total: 0, flowS: 0, ringStep: 1, prep: 1, headMl: 0 };
export const num = (k, v) => (typeof v !== 'number' ? v : Number.isFinite(v) ? String(+v.toFixed(DIG[k] ?? 2)) : '—');
export function fill(s, sim, d = derived(sim)) {
  return String(s).replace(/\{\{(=?)([^}]+)\}\}/g, (_, q, k) => {
    if (q) { if (!(k in d)) throw new Error('没有这个算出来的数：' + k); return num(k, d[k]); }
    const m = k.match(/^step\.(\w+)\.(rpm|flow|sec)$/); if (m) { const s2 = sim.steps.find((x) => x.key === m[1]); if (!s2) throw new Error('没有这一步：' + k); return String(s2[m[2]]); }
    if (!sim.P[k]) throw new Error('没有这个参数：' + k); return String(sim.P[k].v);
  });
}
