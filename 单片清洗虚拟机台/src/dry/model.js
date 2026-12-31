// 干燥一片的模型：照配方理想地走一遍，算腔里每一刻的压力、温度、两种东西各有多少克、有没有液面。
// 没有控制器、没有故障，那是干 2 的事。浏览器和 Node 通用，不碰画面。
export const DT = 0.05;
const lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function table(TB) {
  const near = (L, v) => { let i = 0; while (i < L.length - 2 && L[i + 1] <= v) i++; return [i, clamp((v - L[i]) / (L[i + 1] - L[i]))]; };
  const line = (L, v, k = 1) => { const [i, u] = near(L.map((q) => q[0]), v); return lerp(L[i][k], L[i + 1][k], u); };
  const at = (name) => (t, p) => { const [i, u] = near(TB.T, t), [j, w] = near(TB.P, p), g = TB[name]; return lerp(lerp(g[i][j], g[i][j + 1], w), lerp(g[i + 1][j], g[i + 1][j + 1], w), u); };
  const Tc = TB.sat.at(-1)[0], Pc = TB.sat.at(-1)[1];
  // 纯二氧化碳的分界线：给温度得压力，给压力得温度
  const psat = (t) => (t >= Tc ? Infinity : line(TB.sat, t)), tsat = (p) => (p >= Pc ? -Infinity : line(TB.sat.map((q) => [q[1], q[0]]), p));
  const raw = at('rho');                                            // 靠近分界线时不跨线取平均：气归气，液归液
  const rho = (t, p) => { const s = psat(t); if (s === Infinity) return raw(t, p); const lq = line(TB.sat, t, 2), gs = line(TB.sat, t, 3); return p < s ? Math.min(gs, raw(t, p)) : Math.max(lq, raw(t, p)); };
  const pcm = (t) => line(TB.crit, t), ysAt = at('ys');
  const ys = (t, p) => (p >= pcm(t) ? 1 : Math.min(.96, ysAt(t, p)));   // 二氧化碳里最多溶多少 IPA（摩尔分数）
  return { Tc, Pc, psat, tsat, rho, h: at('h'), cp: at('cp'), tb: at('tb'), pcm, ys, sat: TB.sat, crit: TB.crit };
}
export const mol = (w) => (w / 60.1) / (w / 60.1 + (1 - w) / 44.01);   // IPA 重量份额 → 摩尔份额
const vap = (t) => 10 ** (7.7372 - 1512.94 / (t + 215.0)) / 760 * .1013;  // IPA 蒸气压 MPa（按 25 ℃ 与 82 ℃ 两点定的 Antoine 式）
export const AREA = Math.PI * .15 ** 2;                             // 300 mm 晶圆，m²

export function plan(R, set) {
  const v = (x) => (typeof x === 'string' ? set[x] : x); let t = 0, p = .1;
  return R.steps.map((s) => { const sec = v(s.sec) + (s.key === 'lock' ? set.wait : 0), o = { ...s, sec, t0: t, t1: t + sec, p0: p, p1: Math.min(v(s.p), s.key === 'slow' ? set.peak : 99) }; t += sec; p = o.p1; return o; });
}
export const defaults = (R) => Object.fromEntries(Object.entries(R.set).map(([k, s]) => [k, s.v]));

// 片上的 IPA：液体（liq）→ 片子旁边一层（layer）→ 其余的地方（bulk）→ 带走（out），单位 kg。理想流程和虚拟设备用同一份
export function makeWafer(P, tb, ipa) {
  const V = P['cham.v'].v / 1e3, share = P['mix.layer'].v, evap = P['ipa.evap'].v * 1e-6, boil = P['ipa.boil'].v, rhoI = P['ipa.rho'].v, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const s = { all: ipa * 1e-6 * rhoI, liq: ipa * 1e-6 * rhoI, layer: 0, bulk: 0, out: 0, melted: false, bare: false, Tf: P['cham.in'].v };
  // shut 腔体关着；gone 开门了，剩下的散掉；tau 那一层多久换一遍；thru 流通带出去的量；less、lost 腔里变少的份额和克数
  const step = ({ t, dt, shut, gone, p, T, rho, Tw, tau, thru, less, lost }, mark) => {
    if (!shut) { s.Tf = Math.min(boil, s.Tf + (Tw - s.Tf) * dt / P['cham.warm'].v); if (Tw > boil && s.Tf > boil - .5 && s.liq > 0) mark('boil', t, s.Tf); } else s.Tf += (T - s.Tf) * dt / 5;
    const M = rho * V, mL = M * share, mB = M - mL, pc = tb.pcm(T), free = p >= pc, y = tb.ys(T, p), wy = free ? 1 : y * 60.1 / (y * 60.1 + (1 - y) * 44.01);
    if (s.liq > 0) {
      if (!shut) { const e = Math.min(evap * vap(s.Tf) / vap(25) * (s.Tf >= boil - .5 && Tw > boil ? 10 : 1) * AREA * rhoI * dt, s.liq); s.liq -= e; s.out += e; }
      else if (free) { const d = s.liq * dt / P['mix.melt'].v; s.liq -= d; s.layer += d; if (s.liq < s.all * .01) { s.layer += Math.max(0, s.liq); s.liq = 0; s.melted = true; } }
      else { const d = Math.min(s.liq, Math.max(0, wy * mL / (1 - wy) - s.layer) * dt / 3); s.liq -= d; s.layer += d; }
      if (s.liq <= 0 && !s.melted) { s.liq = 0; s.bare = true; mark('bare', t, p); }
    }
    if (shut) {
      const k = mL / tau, a = s.layer / (mL + s.layer), b = s.bulk / (mB + s.bulk), q = k * (a - b) * dt; s.layer -= q; s.bulk += q;
      const g = Math.min(s.bulk, b * (thru ? thru + lost : 0) + (less > 0 ? s.bulk * clamp(less) : 0)), fL = less > 0 ? s.layer * clamp(less) : 0; s.bulk -= g; s.layer -= fL; s.out += g + fL;
    } else if (gone) { s.out += s.layer + s.bulk; s.layer = s.bulk = 0; }
    return { M, pc, y, free };
  };
  return { s, step };
}

export function run(P, R, tb, set) {
  const V = P['cham.v'].v / 1e3, UA = P['cham.ua'].v / 1e3, Tw = set.temp, steps = plan(R, set), T = steps.at(-1).t1, n = Math.round(T / DT);
  const share = P['mix.layer'].v, F = R.kgmin.v / 60, W = makeWafer(P, tb, set.ipa), all = W.s.all;
  let Tg = Tw, fed = 0, si = 0, dome = 0, prev = null;
  const rec = [], ev = {};
  const mark = (k, t, why) => { if (!(k in ev)) ev[k] = { t, why }; };
  for (let i = 0; i <= n; i++) {
    const t = i * DT; while (si < steps.length - 1 && t >= steps[si].t1 - 1e-9) si++;
    const s = steps[si], u = clamp((t - s.t0) / (s.sec || 1)), p = s.key === 'down' ? s.p1 + (s.p0 - s.p1) * (1 - u) ** 1.5 : lerp(s.p0, s.p1, u), dp = prev == null ? 0 : p - prev; prev = p;
    const shut = si > 1 && s.key !== 'open';
    // 1. 温度：压缩变热、放气变凉、进来的气、腔壁补热
    let rho = tb.rho(Tg, p); const m = rho * V;
    if (shut) {
      const Fin = s.flow ? F : 0, grow = Math.max(0, (rho - (rec.at(-1)?.rho ?? rho)) * V / DT), add = Fin + (dp > 0 ? grow : 0), cp = tb.cp(Tg, p);
      Tg += (tb.tb(Tg, p) * dp + add * (tb.h(Tw, p) - tb.h(Tg, p)) * DT / m) / cp; Tg += (Tw - Tg) * (1 - Math.exp(-UA * DT / m / cp));
      fed += add * DT;
    } else Tg += (Tw - Tg) * Math.min(1, DT / 3);
    // 2. 纯二氧化碳撞线：液和气一起在，温度被钉在线上，直到一边没了
    const ts = tb.tsat(p); let co2 = p >= tb.Pc ? (Tg < tb.Tc ? 'liq' : 'sc') : Tg < ts ? 'liq' : 'gas';
    const was = rec.at(-1)?.co2;
    if (was && p < tb.Pc && ((was !== 'gas' && was !== 'dome' && co2 === 'gas' && Tg < tb.Tc) || (was === 'gas' && co2 === 'liq'))) { co2 = 'dome'; dome = 1.5; }
    else if (was === 'sc' && co2 === 'liq' && p < tb.Pc) { co2 = 'dome'; dome = 1.5; }
    else if (was === 'liq' && p < tb.Pc && p <= tb.psat(Tg)) { co2 = 'dome'; dome = 1.5; }
    if (was === 'dome') { if (dome > 0) { co2 = 'dome'; dome -= DT; } else if (Tg < ts && dp < 0) co2 = 'dome'; }
    if (co2 === 'dome' && dp < 0) Tg = Math.max(Tg, ts);
    if (co2 === 'dome') mark('line', t, p);
    rho = tb.rho(Tg, p);
    // 3. IPA：先蒸发，再往二氧化碳里溶，压力够了整层化开（makeWafer，和虚拟设备共用）
    const { M, pc, y, free } = W.step({ t, dt: DT, shut, gone: si > 3, p, T: Tg, rho, Tw, tau: s.flow ? P['mix.flow'].v : P['mix.still'].v, thru: s.flow ? F * DT : 0, less: dp < 0 ? 1 - rho / rec.at(-1).rho : 0, lost: dp < 0 ? Math.max(0, (rec.at(-1).rho - rho) * V) : 0 }, mark), { liq, layer, bulk, out, melted, bare, Tf } = W.s, mL = M * share;
    // 4. 化开以后又分成两层，就是结露
    const w = (layer + bulk) / (M + layer + bulk), wl = layer / (mL + layer), dew = shut && melted && !free && p > .3 && mol(wl) > y;
    if (dew) mark('dew', t, p);
    const pull = (co2 === 'dome' && liq <= 0) || dew || (bare && !melted && p < pc && t - ev.bare.t < 3);
    if (pull) mark('pull', t, co2 === 'dome' ? 'line' : dew ? 'dew' : 'bare');
    rec.push({ t, si, p, T: Tg, Tf, rho, liq, w, wl, pc, co2, dew, pull, free, melted, ipaIn: layer + bulk, out, all, fed });
  }
  return { P, R, set, steps, T, rec, ev, tb };
}
export const recAt = (r, t) => r.rec[clamp(Math.round(t / (r.dt || DT)), 0, r.rec.length - 1)];

export function derived(P, R, tb, set) {
  const A = AREA, kpa = (p) => p * 1e6 / 9.81e3;
  return { film: (set.ipa * 1e-6 / A * 1e3).toFixed(2), doorTon: Math.round(kpa(R.set.peak.v) * .33 * .015), faceTon: Math.round(kpa(R.set.peak.v) * A), pcm: tb.pcm(set.temp).toFixed(1), atm: Math.round(R.set.peak.v / .1013), pcmMax: Math.max(...tb.crit.map((q) => q[1])).toFixed(1), co2g: Math.round(tb.rho(set.temp, set.peak) * P['cham.v'].v) };
}
export const fill = (s, P, R, set, D) => s.replace(/\{\{(=?)([\w.]+)\}\}/g, (_, e, k) => { const v = e ? D[k] : k.startsWith('set.') ? set[k.slice(4)] : k.startsWith('kgmin') ? R.kgmin.v : P[k]?.v; if (v == null) throw new Error('没有这个数：' + k); return v; });

// 现在就能核对的要求。返回 { ok, got, t }：t 是出问题的时刻，没出问题也给最紧的那一刻
export function checks(r) {
  const { P, rec, steps, ev, tb } = r, st = (k) => steps.find((s) => s.key === k), L = (k) => P[k].v, sl = st('slow'), fl = st('flow'), dn = st('down'), o = {};
  const min = (a, f) => a.reduce((q, x) => (f(x) < f(q) ? x : q), a[0]), seg = (a, b) => rec.filter((q) => q.t >= a - 1e-6 && q.t <= b + 1e-6);
  const mL = (recAt(r, sl.t0).liq / L('ipa.rho')) * 1e6; o['REQ-101'] = { ok: mL >= L('ipa.need'), t: sl.t0, got: `升压开始时还有 ${mL.toFixed(1)} mL` };
  const side = steps.find((s) => s.in === 'side'); o['REQ-102'] = { ok: side.p0 >= Math.min(L('lim.gentle'), r.set.peak), t: side.t0, got: `${side.p0.toFixed(1)} MPa 才改从侧面进` };
  const a = min(seg(st('soak').t1, Math.max(st('soak').t1, dn.t0 - DT)), (q) => Math.min(q.p - L('lim.p'), q.p - q.pc - L('lim.over'))); o['REQ-103'] = { ok: a.p >= L('lim.p') - 1e-6 && a.p - a.pc >= L('lim.over'), t: a.t, got: `最低 ${a.p.toFixed(1)} MPa，这时要 ${a.pc.toFixed(1)} MPa 才不分层` };
  const b = recAt(r, dn.t0 - DT), wm = Math.max(b.wl, (b.liq > 0 ? 1 : 0)) * 100; o['REQ-104'] = { ok: wm < L('lim.ipa'), t: dn.t0, got: b.liq > 0 ? '片上还有液体' : `片子旁边还剩 ${wm < .01 ? '不到 0.01' : wm.toFixed(wm < 1 ? 2 : 1)}%` };
  const hi = seg(steps.find((s) => s.key === 'fast').t0, dn.t1).filter((q) => q.p >= L('co2.pc')), c = min(hi.length ? hi : rec, (q) => q.T); o['REQ-105'] = { ok: c.T >= L('co2.tc') + L('lim.dt'), t: c.t, got: `最凉 ${c.T.toFixed(0)} ℃，要不低于 ${(L('co2.tc') + L('lim.dt')).toFixed(1)} ℃` };
  const why = { line: '撞上了二氧化碳的分界线', dew: '剩下的 IPA 又结成了液体', bare: '液体提前没了，沟里收干' };
  o['REQ-113'] = { ok: !ev.pull, t: ev.pull?.t ?? 0, got: ev.pull ? `第 ${ev.pull.t.toFixed(1)} 秒，${why[ev.pull.why]}` : '一次都没有出现' };
  o['REQ-114'] = { ok: !ev.boil, t: ev.boil?.t ?? sl.t0, got: ev.boil ? `第 ${ev.boil.t.toFixed(1)} 秒开始沸腾` : `升压前片子最热 ${Math.max(...seg(0, sl.t0).map((q) => q.Tf)).toFixed(0)} ℃` };
  return o;
}
