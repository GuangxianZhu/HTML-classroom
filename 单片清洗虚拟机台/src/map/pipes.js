// 管路图：先画一张不变的底图，每一刻只改颜色和位置。名字和三维、接线图共用设备 id
import { C } from './hw.js';
const PW = 400, PH = 566;
export const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s || 11.5}" text-anchor="${o.a || 'middle'}" fill="${o.c || C.ink}"${o.b ? ' font-weight="600"' : ''}${o.k ? ` data-k="${o.k}"` : ''}${o.h ? ' stroke="#fff" stroke-width="3" paint-order="stroke"' : ''}>${s}</text>`;
const XS = { sc1: 58, dhf: 130, water: 208, ipa: 258, n2: 308 }, OFF = { base: 56, acid: 68, water: 80, org: 92 }, WALL = { base: 62, acid: 74, water: 86, org: 98 }, CX = 190;
// 管：key 相同的一起变色。crossing 用白边断开下面那根
const PIPE = [
  ['s_sc1', 'M58 84V180'], ['s_dhf', 'M130 84V180'], ['s_water', 'M208 58V180'], ['s_ipa', 'M258 58V180'], ['s_n2', 'M308 58V180'],
  ['bsw', 'M170 428V376H186V340'], ['bsn', 'M210 428V376H194V340'],
  ['w_acid', 'M76 412V482'], ['r_acid', 'M76 402H24V10H112V34'], ['r_base', 'M134 436H12V60H30'], ['w_base', 'M134 446V482'],
  ['d_acid', 'M122 346V378H76V392'], ['d_base', 'M134 346V426'], ['d_water', 'M270 346V482'], ['d_org', 'M282 346V378H330V482'], ['fill1', 'M58 6V34'], ['fill2', 'M142 6V34'],
  ['x_base', 'M322 232H396'], ['x_acid', 'M322 268H396'], ['x_org', 'M322 304H396'],
];
export const hit = (id, x, y, w, h, s) => `<g class="dv" data-d="${id}" tabindex="0" role="button" aria-label="${id}"><rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>${s}</g>`;
export const bow = (id, x, y, k = 'V') => { const a = 11, b = 7, d = k === 'V' ? `M${x - b} ${y - a}H${x + b}L${x - b} ${y + a}H${x + b}Z` : `M${x - a} ${y - b}V${y + b}L${x + a} ${y - b}V${y + b}Z`; return hit(id, x - 17, y - 15, 34, 30, `<path d="${d}" class="sym" data-k="${id}"/>`); };
export const dial = (id, x, y, s) => hit(id, x - 12, y - 12, 24, 24, `<circle cx="${x}" cy="${y}" r="9.5" class="sym" data-k="${id}"/>${T(x, y + 4, s, { s: 11 })}`);
export function pipes(M) {
  const N = Object.fromEntries(M.devs.map((d) => [d.id, d.n])), S = [];
  S.push('<rect x="40" y="200" width="282" height="156" rx="6" fill="#f3f6f8" stroke="#8b97a2" stroke-width="2"/>');
  for (const [k, d] of PIPE) S.push(`<path d="${d}" class="pw"/><path d="${d}" class="po"/><path d="${d}" class="pi" data-k="p_${k}"/>`);
  // 罐
  for (const [m, x, n] of [['sc1', 30, 'SC1'], ['dhf', 102, 'DHF']]) S.push(`<rect x="${x}" y="34" width="56" height="50" rx="5" fill="#fff" stroke="#5f6b77" stroke-width="1.6"/><rect x="${x + 2}" y="36" width="52" height="46" rx="3" data-k="lv_${m}" fill="${m === 'sc1' ? '#8a3fc0' : '#d9562b'}" opacity=".28"/>`, T(x + 28, 58, n, { b: 1, s: 13 }));
  S.push(hit('heat', 34, 64, 48, 18, '<path d="M40 74l4-6 6 11 6-11 6 11 6-11 6 11 4-6" fill="none" stroke-width="2.2" stroke="#7d8995" data-k="heat"/>'), dial('t_sc1', 93, 34, 'T'), dial('l_sc1', 93, 68, 'L'), dial('l_dhf', 168, 60, 'L'), bow('fill1', 58, 18), bow('fill2', 142, 18));
  for (const [x, n] of [[208, '纯水'], [258, 'IPA'], [308, '氮气']]) S.push(`<rect x="${x - 20}" y="38" width="40" height="20" rx="3" fill="#e9eef2" stroke="#7d8995"/>`, T(x, 52, n)); S.push(dial('m_wtr', 208, 76, 'F'));
  for (const [m, id] of [['sc1', 'sc1'], ['dhf', 'dhf'], ['water', 'wtr'], ['ipa', 'ipa']]) { const x = XS[m]; S.push(hit('f_' + id, x - 20, 96, 40, 22, `<rect x="${x - 17}" y="98" width="34" height="18" rx="3" class="sym" data-k="f_${id}"/>${T(x, 111, '流量', { s: 11 })}`), bow('v_' + id, x, 137), hit('b_' + id, x - 14, 155, 28, 22, `<circle cx="${x}" cy="166" r="8" class="sym" data-k="b_${id}"/><path d="M${x} 171V161M${x - 3.5} 164.5L${x} 161L${x + 3.5} 164.5" stroke="${C.ink}" stroke-width="1.4" fill="none"/>`)); }
  S.push(bow('v_n2', 308, 137), T(330, 141, '喷嘴阀', { a: 'start', c: C.sub }), T(330, 111, '流量控制', { a: 'start', c: C.sub }), T(330, 170, '回吸阀', { a: 'start', c: C.sub }));
  // 手臂的软管跟着喷嘴走
  for (const m of ['sc1', 'dhf', 'water', 'ipa', 'n2']) S.push(`<path class="po th" data-k="ho_${m}"/><path class="pi th" data-k="hi_${m}"/>`);
  for (const [id, x] of [['a1', 0], ['a2', 0]]) S.push(hit(id, x, 206, 40, 20, `<rect y="209" x="${x + 2}" width="36" height="11" rx="3" class="sym" data-k="${id}"/>`).replace('<g ', `<g data-k="g_${id}" `));
  // 主轴、托盘、片子、夹爪
  S.push(hit('spin', 164, 306, 52, 38, '<rect x="170" y="310" width="40" height="30" rx="3" class="sym" data-k="spin"/><rect x="186" y="262" width="8" height="48" fill="#aab4be" stroke="#6d7883"/>' + T(190, 330, '电机', { s: 11 })), '<rect x="152" y="258" width="76" height="6" rx="2" fill="#aab4be" stroke="#6d7883"/><rect x="142" y="250" width="96" height="4.5" rx="1.5" data-k="wafer" fill="#6f7f9b"/><rect x="142" y="246" width="96" height="4" rx="2" data-k="film"/>');
  S.push(hit('clamp', 146, 238, 20, 24, '<rect x="139" y="243" width="4.5" height="17" rx="1" class="sym" data-k="clamp"/><rect x="236.5" y="243" width="4.5" height="17" rx="1" class="sym" data-k="clamp2"/>').replace('x="146"', 'x="132"'), hit('waf', 158, 270, 24, 22, '<path d="M170 274l7 12h-14z" class="sym" data-k="waf"/>'));
  for (const g of ['base', 'acid', 'water', 'org']) { const w = WALL[g], n = { base: '碱', acid: '酸', water: '水', org: '有机' }[g]; S.push(`<path d="M${CX - w - 1} 348H${CX - w + 11}M${CX + w - 11} 348H${CX + w + 1}" stroke="#8b97a2" stroke-width="3"/>`, `<g class="dv" data-d="r_${g}" role="button"><g data-k="g_${g}"><rect class="hit" x="${CX - w - 1}" y="232" width="12" height="84" rx="3"/><rect class="hit" x="${CX + w - 11}" y="232" width="12" height="84" rx="3"/><path d="M${CX - w + 10} 234L${CX - w + 1} 243V314M${CX + w - 10} 234L${CX + w - 1} 243V314" class="rg" data-k="r_${g}"/></g></g>`); }
  // 排气、切换阀、去向
  for (const [g, y, n] of [['base', 232, '碱排气'], ['acid', 268, '酸排气'], ['org', 304, '有机排气']]) S.push(hit('e_' + g, 340, y - 13, 28, 26, `<circle cx="354" cy="${y}" r="9.5" class="sym" data-k="e_${g}"/><path d="M345 ${y}H363" stroke="${C.ink}" stroke-width="2.6" data-k="bl_${g}"/>`), T(397, y - 14, n, { a: 'end', s: 11, c: C.sub, h: 1 })); S.push(dial('p_exh', 384, 330, 'P'), '<path d="M384 320V304" stroke="#8b97a2" stroke-width="1.4"/>');
  for (const [id, x, y] of [['da', 76, 402], ['dv', 134, 436]]) S.push(hit(id, x - 17, y - 15, 34, 30, `<path d="M${x - 8} ${y - 10}H${x + 8}L${x} ${y}ZM${x - 8} ${y + 10}H${x + 8}L${x} ${y}ZM${x - 11} ${y - 8}V${y + 8}L${x} ${y}Z" class="sym" data-k="${id}"/>`));
  S.push(T(48, 396, '回收', { s: 11 }), T(44, 430, '回收', { s: 11 }), T(76, 496, '酸排废'), T(134, 496, '碱排废'), T(270, 496, '水排放'), T(330, 496, '有机排废'), bow('v_bsw', 170, 404), bow('v_bsn', 210, 404), T(166, 442, '纯水', { s: 11 }), T(214, 442, '氮气', { s: 11 }), T(190, 458, '背面用', { s: 11, c: C.sub }));
  S.push(dial('drn', 293, 442, '堵'), '<path d="M274 442H283" stroke="#8b97a2" stroke-width="1.4"/>', dial('leak', 56, 340, '漏'), dial('gas', 56, 312, '气'), hit('door', 34, 240, 14, 48, '<rect x="37" y="243" width="7" height="42" rx="2" class="sym" data-k="door"/>'), T(52, 268, '门', { a: 'start', c: C.sub }));
  // 底下一条：压缩空气和电气箱
  S.push('<path d="M4 506H396" stroke="#d5dce3"/>', T(6, 522, '压缩空气', { a: 'start', c: C.sub }), T(216, 522, '电气箱', { a: 'start', c: C.sub }), '<path d="M8 546H196" class="po"/><path d="M8 546H100" class="pi" data-k="p_src"/><path d="M100 546H196" class="pi" data-k="p_air"/>', hit('air', 30, 531, 42, 28, '<rect x="33" y="535" width="36" height="21" rx="3" class="sym" data-k="air"/>' + T(51, 550, '气压', { s: 11 })), hit('dump', 86, 531, 66, 28, '<rect x="89" y="535" width="60" height="21" rx="3" class="sym" data-k="dump"/>' + T(119, 550, '安全排气', { s: 11 })));
  [['emo', '急停'], ['rst', '复位'], ['go', '恢复'], ['relay', '安全'], ['psu', '电源'], ['plug', '交接']].forEach(([id, n], i) => S.push(hit(id, 208 + i * 32, 531, 31, 28, `<rect x="${209.5 + i * 32}" y="535" width="28" height="21" rx="3" class="sym" data-k="${id}"/>${T(223.5 + i * 32, 550, n, { s: 11 })}`)));
  return `<svg viewBox="0 0 ${PW} ${PH}">${S.join('').replace(/aria-label="(\w+)"/g, (_, k) => `aria-label="${N[k] || k}"`)}</svg>`;
}
const LIT = '#ffc46b';
// 这一刻每个 data-k 要改成什么
export function pipeView(M, W, q, mix) {
  const o = {}, F = q.flows(mix), x = q.r.x, set = (k, a) => { o[k] = { ...o[k], ...a }; };
  for (const [k] of PIPE) set('p_' + k, { stroke: F[k] || (k[0] === 'x' ? (x[{ x_base: 'eb', x_acid: 'ea', x_org: 'eo' }[k]] > .001 ? '#cfe0ea' : '#fff') : '#fff') });
  set('p_src', { stroke: q.src ? C.air : '#fff' }); set('p_air', { stroke: q.air ? C.air : '#fff' });
  for (const d of M.devs) { const s = q.state(d, W), chk = d.mech === 'nccontact' || ['relay', 'door', 'dump'].includes(d.id), see = ['waf', 'clamp'].includes(d.id); set(d.id, d.id === 'heat' ? { stroke: s[1] ? C.cmd : '#7d8995' } : d.mech === 'lock' && d.g === 'ring' ? { stroke: s[1] ? '#e79a1c' : '#7d8995' } : { fill: chk ? (s[1] ? '#d3eedb' : '#f08a80') : see ? (s[1] ? '#d3eedb' : '#fff') : s[1] && !['meter', 'button', 'plug'].includes(d.mech) ? LIT : '#fff' }); } set('clamp2', o.clamp);
  const n1 = 178 - (1 - x.a1) * 62, n2 = 202 + (1 - x.a2) * 62; set('g_a1', { transform: `translate(${n1 - 22} 0)` }); set('g_a2', { transform: `translate(${n2 - 18} 0)` });
  for (const [m, h, X] of [['sc1', 186, n1 - 6], ['dhf', 193, n1 + 5], ['water', 186, n2 - 7], ['ipa', 193, n2 + 3], ['n2', 193, n2 + 13]]) { const d = `M${XS[m]} 180V${h}H${X}V${F['s_' + m] ? 246 : 232}`; set('ho_' + m, { d: d.replace(/V\d+$/, 'V232') }); set('hi_' + m, { d, stroke: F['s_' + m] || '#fff' }); }
  for (const g of ['base', 'acid', 'water', 'org']) set('g_' + g, { transform: `translate(0 ${((1 - x[g]) * 26).toFixed(1)})` });
  for (const [g, k] of [['base', 'eb'], ['acid', 'ea'], ['org', 'eo']]) set('bl_' + g, { transform: `rotate(${(90 - x[k] * 90).toFixed(0)} 354 ${{ base: 232, acid: 268, org: 304 }[g]})` });
  const th = Math.min(7, x.h * 1e6 / 14); set('wafer', { opacity: q.val('X_WAF') ? 1 : .15 }); set('film', { height: Math.max(0, th).toFixed(1), y: (250 - th).toFixed(1), fill: mix(x.frac), opacity: x.vol > .02 ? .85 : 0 });
  for (const m of ['sc1', 'dhf']) { const h = 46 * Math.min(1, x.tk[m].V / 22); set('lv_' + m, { height: h.toFixed(1), y: (82 - h).toFixed(1) }); }
  return o;
}
