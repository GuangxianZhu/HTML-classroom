// 记录器：站在机台旁边抄，一个输出都不碰。只看点表里的反馈、命令、程序走到哪一步、报警，看不到虚拟设备的真实状态。
// 抄五样：报警履历 alms，停机 stops，每片小结 wafers，趋势（每秒一格，只留最小和最大 sec；开关量只记变化 chg），出事前后每拍的快照 shots。msgs 是该告诉工厂的话。
export const SIG = ['N_RPM', 'F_SC1', 'F_DHF', 'F_WTR', 'F_IPA', 'P_EXH', 'T_TK1', 'L_TK1', 'L_TK2'];
const r3 = (x) => Math.round(x * 1e3) / 1e3, HALT = { safe: 1, wait: 1, done: 1, hand: 1 }, HOLD = /^(place|clamp|ready|ring1|ring2|prep|stop|down|release|check|ipaopen)$/;
// 报警以后，程序停没停在“等人”：进了等人那一步，或者在等信号的一步里卡了 8 秒以上
export const halted = (st) => !!HALT[st.step] || (HOLD.test(st.step) && st.ts > 8);
export function makeRecorder(P, o = {}) {
  const v = (k) => P[k].v, dt = v('scan'), pre = Math.round(v('rec.pre') / dt), post = Math.round(v('rec.post') / dt), cap = o.cap || v('rec.keep'), D0 = { alms: [], stops: [], wafers: [], sec: [], chg: [], shots: [], msgs: [], lost: { alms: 0, sec: 0 }, T: 0 }, R = D0;
  let li = 0, was = null, ring = [], shot = null, stop = null, waf = null, n = 0, cell = null, state = '', rk = '', nAlm = 0, go = {}, sno = 0, XS = [], YS = [];
  const say = (t, ev, x = {}) => R.msgs.push({ t: r3(t), ev, ...x }), stand = (t, s) => { if (s !== state) { state = s; say(t, 'state', { s }); } };
  const open = (t, st, first) => { stop = { n: ++sno, w: waf?.n || 0, rk: st.rk, rcp: waf?.rcp || '', t: r3(t), first, halt: null, reset: null, who: '', go: null, way: '' }; R.stops.push(stop); shot = { n: stop.n, t0: r3(t - (ring.length - 1) * dt), at: ring.length - 1, rows: ring.slice(), left: post }; };
  const shut = (t, way) => { if (!stop) return; stop.go = r3(t); stop.way = way; say(t, 'go', { stop: stop.n, way, sec: r3(stop.go - (stop.halt ?? stop.t)) }); stop = null; };
  // who：这会儿是谁在按。D：机台（只读 t I O st log way rcp）
  return {
    R,
    see(D, who = '') {
      const { I, O, st } = D, t = D.t - dt;
      // 每秒一格：最小、最大、这一秒第一拍的数
      const k = Math.floor(t + 1e-6), row = SIG.map((q) => I[q]), rd = row.map(r3); if (!cell || cell.k !== k) { cell = { k, a: row.map((x) => [x, x, x]) }; R.sec.push(cell); if (R.sec.length > cap * 10) { R.sec.shift(); R.lost.sec++; } } row.forEach((x, i) => { const c = cell.a[i]; if (x < c[0]) c[0] = x; if (x > c[1]) c[1] = x; });
      if (was) { for (const q of XS) if (!!I[q] !== !!was.I[q]) R.chg.push([r3(t), q, +!!I[q]]); for (const q of YS) if (O[q] !== was.O[q]) R.chg.push([r3(t), q, O[q]]); } else { XS = Object.keys(I).filter((q) => q[0] === 'X'); YS = Object.keys(O).filter((q) => q[0] === 'Y'); for (const q of XS) R.chg.push([0, q, +!!I[q]]); for (const q of YS) R.chg.push([0, q, +!!O[q]]); }
      ring.push(rd); if (ring.length > pre + 1) ring.shift(); if (shot) { if (shot.left < post) shot.rows.push(rd); if (--shot.left < 0) { const { left, ...q } = shot; R.shots.push(q); say(t, 'shot', { stop: q.n }); shot = null; } }
      if (was && I.X_WAF && !was.I.X_WAF && !stop) say(t, 'placed');
      // 阀从叫它动到看见排废位，走了几秒
      if (waf) { if (was && was.O.Y_DV && !O.Y_DV) go.dv = t; if (go.dv != null && t - go.dv > v('lim.valve') * 3) { waf.stuck = 1; go.dv = null; } if (go.dv != null && I.X_DV_WST && !I.X_DV_REC) { waf.dv = Math.max(waf.dv, r3(t - go.dv)); go.dv = null; } if (I.F_SC1 > 0) waf.sc1 += dt; if (I.F_DHF > 0) waf.dhf += dt; if (I.P_EXH < waf.exh) waf.exh = r3(I.P_EXH); }
      for (; li < D.log.length; li++) {
        const e = D.log[li];
        if (e.alm) { if (!stop) open(t, st, e.alm); const q = { n: ++nAlm, t: r3(t), id: e.alm, from: e.from || '', w: stop.w, rk: st.rk, rcp: stop.rcp, stop: stop.n, first: stop.first === e.alm && !R.alms.some((x) => x.stop === stop.n) ? 1 : 0, clr: null, who: '' }; R.alms.push(q); if (waf) waf.alm++; say(t, 'alarm', { id: e.alm, first: q.first, stop: stop.n }); if (R.alms.length > cap) { R.alms.shift(); R.lost.alms++; } }
        else if (e.text && /^复位/.test(e.text) && stop) { stop.reset = r3(t); stop.who = who; for (const q of R.alms) if (q.stop === stop.n && q.clr === null) { q.clr = r3(t); q.who = who; say(t, 'clear', { id: q.id }); } say(t, 'reset', { stop: stop.n, who }); }
        else if (e.who && /^开始/.test(e.text || '')) { const fresh = D.way === 'fresh', way = D.way; if (fresh || !waf) { waf = { n: ++n, rcp: D.rcp?.id || '', t: r3(t), end: null, sc1: 0, dhf: 0, dv: 0, exh: 1e9, alm: 0, way: [], ok: '' }; R.wafers.push(waf); } else waf.way.push(way); shut(t, way); rk = ''; if (fresh) say(t, 'start', { w: waf.n, rcp: waf.rcp }); }
        else if (/^机械手取走片子/.test(e.text || '')) { if (waf) { waf.end ??= r3(t); say(t, 'out', { w: waf.n }); waf = null; } }
      }
      if (stop && stop.halt === null && halted(st)) { stop.halt = r3(t); say(t, 'halt', { stop: stop.n, id: stop.first }); }
      if (st.rk !== rk && waf && !HALT[st.step]) { rk = st.rk; say(t, 'step', { w: waf.n, rk }); }
      if (waf && st.step === 'done' && waf.end === null) { waf.end = r3(t); waf.sc1 = r3(waf.sc1); waf.dhf = r3(waf.dhf); waf.ok = waf.alm || waf.way.length ? 'mark' : 'ok'; say(t, 'done', { w: waf.n, ok: waf.ok }); }
      stand(t, stop && stop.halt !== null ? 'stop' : waf && waf.end === null ? 'run' : 'idle'); was = { I, O }; R.T = r3(t);
    },
    // 收尾：把数字压短，能存成 JSON
    pack() { const { sec, wafers, ...q } = R; return { ...q, wafers: wafers.map((w) => ({ ...w, sc1: r3(w.sc1), dhf: r3(w.dhf), exh: w.exh > 1e8 ? null : w.exh })), t0: sec[0]?.k || 0, sec: SIG.map((_, i) => sec.map((c) => { const [a, b, f] = c.a[i].map((x) => Math.round(x * 100) / 100); return a === b ? a : [a, b, f]; })) }; },
  };
}
// 一秒一格里的数：格子里只有一个数，就是这一秒没变过
export const cellOf = (c) => (Array.isArray(c) ? c : [c, c, c]);
// 这段时间花在哪：在洗、停着、换片子
export function timeOf(R) { const o = { run: 0, stop: 0, idle: 0 }, L = R.msgs.filter((m) => m.ev === 'state'); L.forEach((m, i) => { o[m.s] += (L[i + 1]?.t ?? R.T) - m.t; }); return o; }
// 按第一条报警分组：停了几次、一共停了多久、停下以后还跟着响了几条
export function rank(R) { const G = {}; for (const s of R.stops) { const g = (G[s.first] ||= { id: s.first, n: 0, sec: 0, more: 0 }); g.n++; g.sec += (s.go ?? R.T) - (s.halt ?? s.go ?? R.T); g.more += R.alms.filter((a) => a.stop === s.n && !a.first).length; } return Object.values(G).sort((a, b) => b.sec - a.sec); }
// 照每片的数画一条直线，估第几片到线。至少四片，而且真的在往上走才算
export function fore(list, lim) { const q = list.filter((w) => w.dv > 0), n = q.length; if (n < 4) return null; const mx = q.reduce((a, w) => a + w.n, 0) / n, my = q.reduce((a, w) => a + w.dv, 0) / n, k = q.reduce((a, w) => a + (w.n - mx) * (w.dv - my), 0) / q.reduce((a, w) => a + (w.n - mx) ** 2, 0); return k < .005 ? null : { k, at: (x) => my + k * (x - mx), hit: Math.ceil(mx + (lim - my) / k - 1e-9) }; }
