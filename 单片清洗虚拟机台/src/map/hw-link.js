// 机械手柜和 19 根交接信号这一刻：线上有没有电、谁发谁收、两头各接在哪。接线图、三维、信号图都只问这里
import { C, DRAW } from './hw.js';
// 信号在一只柜子里是输出还是输入。两只腔的图纸、机械手的图纸都用这一份，所以两头的端子对得上
export const sigIO = (J, cab) => J.sigs.filter((s) => s.from === cab || s.to.includes(cab)).map((s) => ({ tag: s.tag, k: s.from === cab ? 'DO' : 'DI', name: s.name, g: '交接' }));
export const linkIO = (J) => [...J.io, ...sigIO(J, 'rob')];
// 对面那一头：信号名 → { wet: 接线, dry: 接线 }
export const farOf = (J, WW, WD) => Object.fromEntries(J.sigs.map((s) => [s.tag, Object.fromEntries([['wet', WW], ['dry', WD]].filter(([c]) => s.from === c || s.to.includes(c)).map(([c, W]) => [c, (({ k, card, ch, wire, term, load }) => ({ k, card, ch, wire, term, load }))(W[s.tag])]))]));
const STEP = { W_IPA: /^(ipa|puddle)/, W_STP: /^(stop|down|release|offer)$/, W_EMP: /^empty$/, W_SOK: /^(soak|again)/ }, DS = { D_RDY: 'ready', D_DRY: 'dry', D_OUT: 'out', D_GAS: 'gas', D_NO: 'no', D_ALM: 'alarm' };
export function nowLink(r, J) {
  const { I, O, D, ej, pwr } = r.s, sig = Object.fromEntries(J.sigs.map((s) => [s.tag, s])), live = !!pwr;
  const mean = (t) => (t in STEP ? STEP[t].test(r.step || '') : t in DS ? !!D[DS[t]] : t === 'D_EJ' ? !!ej : !!r.L[t]);      // 这件事是不是真的
  const val = (t) => (t in sig ? live && (sig[t].inv ? !mean(t) : mean(t)) : { A_X: O.x, N_X: I.X, Y_E: O.e, Y_Z: O.z, Y_USE: O.use === 'D' ? 1 : 0, X_PWR: live, X_SAF: live }[t] ?? I[t]), coil = (t) => !!val(t) && live;
  const q = { r, live, src: true, air: true, gas: true, val, coil, mean, sig, flows: () => ({}) }, h = r.h;
  q.state = (d) => {
    const s = sig[d.tags[0]], on = (a, b, c) => (a ? b : c);
    if (s) return [(live ? on(mean(s.tag), '是', '不是') : '没电，当成“不行”') + (s.inv ? '（反着发）' : ''), val(s.tag) ? 1 : 0];
    switch (d.id) {
      case 'rail': return [I.X_WET ? '在湿洗腔门口' : I.X_DRY ? '在干燥腔门口' : I.X_MID ? '在中间' : `${h.x.toFixed(2)} 米处${live && I.X_ROK ? '' : '，停住了'}`, I.X_WET || I.X_DRY || I.X_MID ? 0 : 1];
      case 'reach': return [I.X_BK ? '完全缩回来' : I.X_IN ? '伸到底' : `伸出 ${(h.e * 1000).toFixed(0)} 毫米`, I.X_BK ? 0 : 1];
      case 'lift': return [I.X_HI ? '抬着' : I.X_LO ? '降着' : '正在动', I.X_LO ? 0 : 1]; case 'sel': return [O.use === 'D' ? '干手' : '湿手', O.use === 'D' ? 1 : 0];
      case 'hw': return [h.W ? `有片子，${h.W.ml.toFixed(0)} mL IPA` : '空着', h.W ? 1 : 0]; case 'hd': return [h.D ? '有干片' : '空着', h.D ? 1 : 0];
      default: return val(d.tags[0]) ? ['正常', 1] : [d.id === 'psu' ? '没电' : '停机了', 0];
    }
  };
  return q;
}
// 一根信号的接线图：上面是发的柜子，中间一只继电器，下面是收的柜子
export function wiringLink(M, W, d, q, FAR, plain) {
  const s = q.sig[d.tags[0]]; if (!s) return plain(M, W, d, q);
  const { T, L, B, K } = DRAW, S = [], t = s.tag, on = !!q.val(t), end = (c) => (c === 'rob' ? W[t] : FAR[t][c]), c1 = on ? C.cmd : C.off, c2 = on ? C.fb : C.off, pad = (n) => String(n + 1).padStart(2, '0'); let y = 6;
  const card = (w, Y, o) => S.push(`<rect x="6" y="${Y - 12}" width="86" height="24" rx="3" fill="#2f3a45"/><circle cx="17" cy="${Y}" r="4.2" fill="${on ? (o ? '#ffab4a' : '#5fe0a5') : '#5b6875'}"/>`, T(28, Y + 4, `${w.card} · ${pad(w.ch)}`, { c: '#fff' }), L(92, Y, 146, Y, o ? c1 : c2), T(119, Y - 5, w.wire, { a: 'middle', s: 11, c: C.sub }), B(146, Y - 9, 42, 18, w.term, 0, C.off, 11));
  const a = end(s.from), Y = y + 58; S.push(T(6, y + 13, `${s.name}：${q.live ? (q.mean(t) ? '是' : '不是') : '没电'}`, { b: 1, s: 13 }), T(394, y + 13, on ? '线上有电' : '线上没电', { a: 'end', b: 1, c: on ? C.cmd : C.sub }), T(6, y + 36, `发：${M.cabs[s.from]}`, { c: C.sub })); card(a, Y, 1);
  S.push(L(188, Y, 252, Y, c1), B(252, Y - 12, 62, 24, a.load, on, C.cmd), L(314, Y, 366, Y, C.off), T(370, Y + 4, '0V', { s: 11 })); y = Y + 22;
  for (const c of s.to) { const w = end(c), Z = y + 44; S.push(L(283, y - 10, 283, Z - 12, C.off, 1.6, '3 3'), T(6, y + 22, `收：${M.cabs[c]}`, { c: C.sub }), T(291, y + 14, '吸合就接通', { s: 11, c: C.sub })); card(w, Z, 0); S.push(L(188, Z, 245, Z, c2), K(245, Z, 76, on, C.fb), L(321, Z, 358, Z, C.fb), T(361, Z + 4, '+24V', { s: 11 })); y = Z + 22; }
  S.push(T(6, y + 12, s.inv ? '反着发：平时有电。断线、断电都等于“是”，对面先停。' : '断线、断电都等于“不是”，对面只会等。', { s: 12, c: C.sub }));
  return `<svg viewBox="0 0 400 ${y + 22}" role="img" aria-label="${d.n}的接线图">${S.join('')}</svg>`;
}
