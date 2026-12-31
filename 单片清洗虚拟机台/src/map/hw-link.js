// 机械手柜和 19 根交接信号这一刻：线上有没有电、谁发谁收、两头各接在哪。接线图、三维、信号图都只问这里
import { C, DRAW } from './hw.js';
// 信号在一只柜子里是输出还是输入。两只腔的图纸、机械手的图纸都用这一份，所以两头的端子对得上
export const sigIO = (J, cab) => J.sigs.filter((s) => s.from === cab || s.to.includes(cab)).map((s) => ({ tag: s.tag, k: s.from === cab ? 'DO' : 'DI', name: s.name, g: '交接' }));
export const linkIO = (J) => [...J.io, ...sigIO(J, 'rob'), ...J.more];
// 对面那一头：信号名 → { wet: 接线, dry: 接线 }
export const farOf = (J, WW, WD) => Object.fromEntries(J.sigs.map((s) => [s.tag, Object.fromEntries([['wet', WW], ['dry', WD]].filter(([c]) => s.from === c || s.to.includes(c)).map(([c, W]) => [c, (({ k, card, ch, wire, term, load }) => ({ k, card, ch, wire, term, load }))(W[s.tag])]))]));
export function nowLink(r, J) {
  const { I, O, say, cut, pwr } = r.s, sig = Object.fromEntries(J.sigs.map((s) => [s.tag, s])), live = !!pwr;
  const mean = (t) => !!say[t], broken = (t, c) => cut === `${t}:${c}`;      // mean 这件事是不是真的；broken 到 c 那只柜子的线断没断
  const val = (t) => (t in sig ? live && (sig[t].inv ? !mean(t) : mean(t)) : { A_X: O.x, N_X: I.X, Y_E: O.e, Y_Z: O.z, Y_USE: O.use === 'D' ? 1 : 0, X_PWR: live, X_SAF: live }[t] ?? I[t]), coil = (t) => !!val(t) && live;
  const q = { r, live, src: true, air: true, gas: true, val, coil, mean, broken, sig, flows: () => ({}) }, h = r.h;
  q.state = (d) => {
    const s = sig[d.tags[0]], on = (a, b, c) => (a ? b : c);
    if (s) return [(live ? on(mean(s.tag), '是', '不是') : '没电，当成“不行”') + (s.inv ? '（反着发）' : '') + (cut.startsWith(s.tag + ':') ? '，线断了' : ''), val(s.tag) ? 1 : 0];
    switch (d.id) {
      case 'rail': return [I.X_WET ? '在湿洗腔门口' : I.X_DRY ? '在干燥腔门口' : I.X_MID ? '在中间' : `${h.x.toFixed(2)} 米处${live && I.X_ROK ? '' : '，停住了'}`, I.X_WET || I.X_DRY || I.X_MID ? 0 : 1];
      case 'reach': return [I.X_BK ? '完全缩回来' : I.X_IN ? '伸到底' : `伸出 ${(h.e * 1000).toFixed(0)} 毫米`, I.X_BK ? 0 : 1];
      case 'lift': return [I.X_HI ? '抬着' : I.X_LO ? '降着' : '正在动', I.X_LO ? 0 : 1]; case 'sel': return [(I.X_UD ? '干手' : I.X_UW ? '湿手' : '正在换') + (I.X_UD || I.X_UW ? ((O.use === 'D') === !!I.X_UD ? '' : '，叫它换，还没动') : ''), O.use === 'D' ? 1 : 0];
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
  const card = (w, Y, o, x) => { const lit = on && !x; S.push(`<rect x="6" y="${Y - 12}" width="86" height="24" rx="3" fill="#2f3a45"/><circle cx="17" cy="${Y}" r="4.2" fill="${lit ? (o ? '#ffab4a' : '#5fe0a5') : '#5b6875'}"/>`, T(28, Y + 4, `${w.card} · ${pad(w.ch)}`, { c: '#fff' }), L(92, Y, 146, Y, o ? c1 : lit ? c2 : C.off), T(119, Y - 5, w.wire, { a: 'middle', s: 11, c: C.sub }), B(146, Y - 9, 42, 18, w.term, 0, C.off, 11)); };
  const a = end(s.from), Y = y + 58; S.push(T(6, y + 13, `${s.name}：${q.live ? (q.mean(t) ? '是' : '不是') : '没电'}`, { b: 1, s: 13 }), T(394, y + 13, on ? '线上有电' : '线上没电', { a: 'end', b: 1, c: on ? C.cmd : C.sub }), T(6, y + 36, `发：${M.cabs[s.from]}`, { c: C.sub })); card(a, Y, 1);
  S.push(L(188, Y, 252, Y, c1), B(252, Y - 12, 62, 24, a.load, on, C.cmd), L(314, Y, 366, Y, C.off), T(370, Y + 4, '0V', { s: 11 })); y = Y + 22;
  for (const c of s.to) { const w = end(c), Z = y + 44, x = q.broken(t, c), c3 = x ? C.off : c2; S.push(L(283, y - 10, 283, Z - 12, C.off, 1.6, '3 3'), T(6, y + 22, `收：${M.cabs[c]}`, { c: C.sub }), T(291, y + 14, '吸合就接通', { s: 11, c: C.sub })); card(w, Z, 0, x); S.push(x ? L(188, Z, 208, Z, C.off) + L(224, Z, 245, Z, c2) + L(209, Z - 8, 223, Z + 8, C.bad, 2.6) + L(223, Z - 8, 209, Z + 8, C.bad, 2.6) + T(216, Z + 21, `断线，当成“${s.inv ? '是' : '不是'}”`, { a: 'middle', s: 11, c: C.bad, b: 1 }) : L(188, Z, 245, Z, c3), K(245, Z, 76, on, C.fb), L(321, Z, 358, Z, C.fb), T(361, Z + 4, '+24V', { s: 11 })); y = Z + 22; }
  S.push(T(6, y + 12, s.inv ? '反着发：平时有电。断线、断电都等于“是”，对面先停。' : '断线、断电都等于“不是”，对面只会等。', { s: 12, c: C.sub }));
  return `<svg viewBox="0 0 400 ${y + 22}" role="img" aria-label="${d.n}的接线图">${S.join('')}</svg>`;
}
