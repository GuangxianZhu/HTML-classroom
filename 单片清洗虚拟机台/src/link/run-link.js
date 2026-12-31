// 接线：湿洗腔、机械手、干燥腔连着跑一片。两只腔用的就是第一页、第二页的控制程序和虚拟设备，这里只加中间那一段。
import { setOf } from '../core.js';
import * as WC from '../control/controller.js';
import * as WP from '../plant/plant.js';
import * as WJ from '../judge/judge.js';
import { makeHand } from './hand.js';
import { makeCarry, CFG_L } from './carry.js';
import { makeJudgeL } from './judge-link.js';
import { AREA } from '../dry/model.js';
import * as DP from '../dry/plant-dry.js';
import * as DC from '../dry/guard-dry.js';
import * as DJ from '../dry/judge-dry.js';
const REST = { Y_DR: 0, Y_LK: 0, Y_PMP: 1, Y_LOW: 0, Y_SIDE: 0, A_IN: 0, A_P: 0, A_V: 0, A_F: 0, Y_EX: 0, A_BP: 0, Y_SV: 1, Y_HT: 0, Y_FAN: 0 };   // 干燥腔空着的时候：只保温
const WET_CFG = { order: 'gate', off: 'seen', ring: 'outer', head: null, chead: null, back: 'n2', suck: 'yes', ready: 'gate', stop: 'zero' };
// o.short：开始升压 8 秒后就停，后面的事干燥那一页讲过了，网页上用它省时间
// A = { W: 湿洗的 {P,R}, D: 干燥的 {P,R,S,TT,set}, J: 交接.json, tb }；o = { f 故障, c 坏在哪一段, way, prev, rpm, v }
export function runLink(A, o = {}, lite = false) {
  const { W, D, J, tb } = A, L = { ...J.P, nu: W.P['ipa.nu'], evap: W.P['ipa.evap'] }, val = (k) => L[k].v, dt = W.P.scan.v, set = setOf(W.P, W.R), cfgL = { ...CFG_L, ...J.ways[o.way || 'std'].set }, sec = set.sec, rho = D.P['ipa.rho'].v, prev = o.prev ?? val('prev'), col = J.cols.find((c) => c.k === o.c);
  const cfg = { ...WET_CFG, head: sec.rinse1head, chead: sec.sc1head, end: 'puddle', pud: { rpm: o.rpm ?? val('pud.rpm'), sec: val('pud.sec'), flush: val('pud.flush') }, ask: cfgL.ask, keep: cfgL.keep };
  const wc = WC.makeController(W.P, set, cfg, 'load'), wp = WP.makePlant(W.P, set, [], 'load'), wj = WJ.makeJudge(W.P, { dhf: sec.dhfhead + sec.dhf + sec.dhftail + W.P['noz.on'].v }), hand = makeHand(L, o.v ?? val('rob.v')), carry = makeCarry(L, J.events, cfgL, dt), dp = DP.makePlant(D.P, tb, { ...D.set, ipa: 1 }), dj = DJ.makeJudge(D.P, D.set), lj = makeJudgeL(L), dw = dp.wafer, dn = Math.round(D.P.scan.v / dt), rows = DC.buildRows(D.P, D.R, D.TT, D.set);
  const lay = (ml) => { dw.liq = dw.all = ml * 1e-6 * rho; dw.layer = dw.bulk = dw.out = 0; dw.melted = dw.bare = false; dw.Tf = D.P['cham.in'].v; }; lay(0);
  let where = 'wet', dryW = false, dc = null, dalm = false, pwr = true, hit = null, tin = null, t0 = null, C = { place: 'water', start: false, eject: false }, dO = REST, dst = null, done = false, key = '', same = 0, dT = null, gas = false, prevIn = false, off = null, free = false, gasT = 0; const rec = [], ds = [];
  const take = (side) => { if (side === 'wet') { where = 'hand'; return { ml: wp.take() }; } if (dryW) { dryW = false; return { ml: 0, dry: 1, own: where === 'dry' }; } if (where === 'dry') { const ml = dw.liq / rho * 1e6; lay(0); where = 'hand'; return { ml }; } return null; };
  const put = (side, c) => { if (side === 'wet') { wp.put(c.ml); where = 'wet'; } else { lay(c.ml); where = 'dry'; } };
  let k = 0; for (; k < 14000; k++) {
    const t = k * dt, dI = dp.inputs(); if (!prevIn && t >= prev) { prevIn = true; dryW = true; }
    const st = wc.status(), D1 = { ready: prevIn && !dryW && where !== 'dry' && !!dI.X_OUT && !dalm && Math.abs(dI.T_W - D.set.temp) < D.P['lim.wall'].v && Math.max(dI.P_A, dI.P_B) < D.P['ctl.zero'].v, dry: dryW && !!dI.X_OUT && !dalm, gas, no: dst?.act === 'no', out: !!dI.X_OUT, alarm: dalm && !C.eject };
    C = carry.scan(hand.inputs(), st, D1, pwr); if (carry.took && where === 'dry') { where = 'done'; done = true; }
    const I = { ...wp.inputs(), L_GO: C.L_GO, L_WET: C.L_WET, L_HND: C.L_HND, L_GOT: C.L_GOT, L_BACK: C.L_BACK, L_FREE: C.L_FREE }, O = wc.scan(I), s2 = wc.status(); if (t0 === null && s2.rk === 'rinse2') t0 = t; if (s2.step === 'done') free = true;
    // 干燥腔：平时只管保温；看到“湿片放好了”才开始它自己的程序
    if (k % dn === 0) { if (C.eject) { if (dc) { ds.push(...dc.log.map((e) => ({ ...e, t: e.t + dT }))); dc = null; dalm = true; gas = false; } dO = { ...REST, Y_DR: dI.X_UL ? 0 : 1, Y_HT: dI.T_W < D.set.temp - .5 ? 1 : 0 }; } else if (C.start && !dc && !dalm) { dc = DC.makeController(D.P, D.S, rows, D.TT.init, D.set, D.R); dT = t; } else if (!dc) dO = { ...REST, Y_HT: dI.T_W < D.set.temp - .5 ? 1 : 0 }; if (dc) { dO = dc.scan({ ...dI, X_WET: 1 }); dst = dc.status(); if (dO.Y_LOW || dO.Y_SIDE) gas = true; if (dst.done && !dryW && where === 'dry') dryW = true; } }
    // 在哪一段弄坏
    if (col && hit === null) { const on = C.place === col.k && (col.k !== 'water' || s2.rk === 'rinse2'); if (on) { tin ??= t; if (t - tin >= col.at - 1e-9) { hit = t; if (o.f === 'dryAlm') dalm = true; else if (o.f === 'uclFail') wp.inject('uclFail'); else if (o.f === 'lockStick') dp.inject('lockStick'); else { hand.inject(o.f); if (o.f === 'pwr') { wp.inject('pwr'); dp.inject('power'); pwr = false; } } } } }
    for (let j = 1; j <= 5; j++) wp.step(O, dt / 5), wj.see(t + j * dt / 5, wp.peek(), O, s2, dt / 5); hand.step(carry.O, dt, take, put); dp.step(dO, dt);
    const w = wp.peek(), ml = where === 'wet' ? w.vol : where === 'hand' ? (hand.s.W || hand.s.D)?.ml ?? 0 : where === 'dry' ? dw.liq / rho * 1e6 : 0, d = dp.s; if (gas && where === 'dry') { d.bad = { power: !pwr }; d.liq = dw.liq; dj.see(t, d, dO, dt); }
    const alarms = { ...carry.alm, ...s2.alm }, nA = Object.keys(alarms).length + (dst ? Object.keys(dst.alm).length : 0), stop = where !== 'done' && !gas && (!pwr || (!!C.dead && where === 'hand')); if (w.flow.ipa > 0) off = null; else off ??= t;
    lj.see(t, { w, O, h: hand, d, ml, where, ready: D1.ready && !C.dead, free, alarmed: { any: nA > 0, stop, lost: stop } }, dt);
    if (!lite && k % 2 === 0 && t0 !== null) rec.push({ t, ml, where, step: s2.step, rk: s2.rk, w: { base: w.base, acid: w.acid, water: w.water, org: w.org, a2: w.a2, clamp: w.clamp, rpm: w.rpm, fw: w.flow.water, fi: w.flow.ipa, vol: w.vol, ipa: w.frac.ipa, gap: w.gap }, h: { x: hand.s.x, e: hand.s.e, z: hand.s.z, use: hand.s.use, W: hand.s.W && { ...hand.s.W }, D: hand.s.D && { ...hand.s.D }, spill: hand.s.spill, n: C.n, trip: C.trip }, d: { door: prevIn ? d.door : 1, pin: prevIn ? d.pin : 1, p: prevIn ? d.p : 12, Tf: dw.Tf, dry: dryW, prev: !prevIn, rk: dc ? dst.rk : '', act: dst?.act || '', alm: dalm, fin: d.fin }, s: { I: hand.inputs(), O: { ...carry.O }, D: D1, ej: C.eject ? 1 : 0, pwr }, L: { L_GO: C.L_GO, L_OFF: s2.step === 'offer' ? 1 : 0, L_HND: C.L_HND, L_GOT: C.L_GOT, L_PUT: C.start && !gas ? 1 : 0, L_FREE: C.L_FREE, L_WET: C.L_WET, L_BACK: C.L_BACK }, off: where !== 'done' && off !== null && !gas && s2.rk !== 'rinse2' && !(w.flow.water > 0) ? t - off : null });
    const kk = [where, s2.step, C.trip, C.n, gas, dst?.rk].join(); same = kk === key ? same + dt : 0; key = kk; gasT = gas ? gasT + dt : 0; if (o.short && gasT > 8) break; if (done ? same > 2 : nA && ((s2.step === 'soak' && same > 14 && hit !== null) || same > (gas ? 150 : 60) || (stop && same > 25))) break;
  }
  const J1 = lj.result(hand.s.spill), W1 = wj.result(), D1 = gas ? dj.result(dp.ev) : { req: {}, red: [] }, skip = J.wetSkip, wr = W1.red.filter((q) => !skip.includes(q)), red = [...J1.red, ...wr, ...D1.red], alm = { ...wc.status().alm, ...carry.alm, ...(dst?.alm && Object.fromEntries(Object.entries(dst.alm).map(([a, b]) => [a, b + dT]))) }, only = red.every((q) => /REQ-(009|034|20[12])/.test(q)), end = red.length ? (!pwr && only ? 'lost' : 'bad') : done || (where === 'dry' && (dst?.done || (o.short && gas && dst?.act !== 'no'))) ? (Object.keys(alm).length ? 'mark' : 'ok') : where === 'wet' && wp.peek().flow.water > 0 ? 'wet' : 'call';
  if (dc) ds.push(...dc.log.map((e) => ({ ...e, t: e.t + dT })));
  return { o, prev, end, red, alm, req: J1.req, wet: W1.req, dry: D1.req, wetSec: J1.wetSec, min: J1.min, up: J1.start, spill: hand.s.spill, hit, t0, T: k * dt, rec, where, ml: rec.at(-1)?.ml, log: lite ? [] : [...wc.log.map((e) => ({ t: e.t, who: '湿洗腔', text: e.text || '', alm: e.alm })), ...carry.log, ...ds.map((e) => ({ t: e.t, who: '干燥腔', row: e.row, alm: e.alm, ilk: e.ilk, text: '' })), ...(hit === null ? [] : [{ t: hit, bad: 1, text: `这里坏了：${J.faults[o.f].n}` }])].sort((a, b) => a.t - b.t) };
}
export const cut = (A, ml, need) => (ml - need) / (A.W.P['ipa.evap'].v * AREA);       // 放着不动，几秒以后只剩 need 毫升（室温）
// 放在热托盘上不升压，几秒以后只剩 need 毫升
export function onTray(A, ml, need) { const D = A.D, dp = DP.makePlant(D.P, A.tb, { ...D.set, ipa: ml }), to = need * 1e-6 * D.P['ipa.rho'].v; let t = 0; while (dp.wafer.liq > to && t < 3000) { dp.step({ ...REST, Y_HT: dp.s.Tw < D.set.temp ? 1 : 0 }, .05); t += .05; } return t; }
// 升压到一半断电：压力自己放掉，片上的 IPA 还能盖住几秒。返回 [断电时的压力, 剩 need 毫升要几秒, 全干要几秒]
export function powerUp(A, ml, need, at = 15) {
  const D = A.D, dt = D.P.scan.v, dp = DP.makePlant(D.P, A.tb, { ...D.set, ipa: ml }), c = DC.makeController(D.P, D.S, DC.buildRows(D.P, D.R, D.TT, D.set), D.TT.init, D.set, D.R), k = 1e-6 * D.P['ipa.rho'].v; let hit = null, p = 0, a = null, t0 = null;
  for (let t = 0; t < 3000; t += dt) { const O = c.scan(dp.inputs()); if (c.status().rk === 'slow') t0 ??= t; if (hit === null && t0 !== null && t - t0 >= at) { hit = t; p = dp.s.p; dp.inject('power'); } dp.step(O, dt / 2); dp.step(O, dt / 2); if (hit !== null && a === null && dp.wafer.liq < need * k) a = t - hit; if (hit !== null && dp.wafer.liq <= 0) return [p, a, t - hit]; }
  return [p, a, null];
}
