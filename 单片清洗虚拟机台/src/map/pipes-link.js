// 交接页的信号图：上面从上往下看机械手，下面三只柜子之间一根线一行。底图不变，每一刻只改颜色和位置
import { C } from './hw.js';
import { T, hit } from './pipes.js';
const WX = 70, DX = 318, CY = 96, BY = 160, SX = (DX - WX) / 1.2, Y0 = 268, DY = 31, RING = { base: 30, acid: 34, water: 38, org: 42 };
export const rowsOf = (J) => { const n = { wet: 0, dry: 0 }, o = []; for (const s of J.sigs) for (const c of [s.from, ...s.to]) if (c !== 'rob') o.push({ s, c, y: Y0 + n[c]++ * DY }); return o; };
export function pipesLink(M) {
  const N = Object.fromEntries(M.devs.map((d) => [d.id, d.n])), S = [], R = rowsOf(M), bot = Math.max(...R.map((r) => r.y)) + 20, wafer = (k) => `<g data-k="${k}"><circle r="26" fill="#8492a4" stroke="#3b4753"/><circle r="25" data-k="${k}L" fill="#12936a"/></g>`;
  // 湿洗腔、干燥腔（托盘往右推进去）
  S.push(`<rect x="14" y="40" width="112" height="100" rx="6" fill="#eef2f5" stroke="#8b97a2" stroke-width="1.6"/>`, T(WX, 34, '湿洗腔', { b: 1 }), ...Object.entries(RING).map(([k, r]) => `<circle cx="${WX}" cy="${CY}" r="${r}" fill="none" stroke-width="3" data-k="rg_${k}"/>`), T(346, 34, '干燥腔', { b: 1 }));
  S.push(`<g data-k="g_tray"><rect x="${DX - 40}" y="${CY - 32}" width="70" height="64" rx="3" fill="#cfd7de" stroke="#6c7884"/><rect x="${DX - 47}" y="${CY - 36}" width="8" height="72" rx="2" fill="#7b8793"/></g>`, `<path d="M352 56H398V136H352Z" fill="#b7c1ca" stroke="#5f6b77"/>`);
  // 滑轨、车、手
  S.push(hit('rail', 30, 188, 330, 22, `<rect x="36" y="194" width="318" height="10" rx="4" class="sym" data-k="rail"/>`), '<g data-k="g_car"><rect x="-20" y="180" width="40" height="30" rx="4" fill="#5b6773"/><g data-k="g_arm">', `<path d="M-9 134V180M9 134V180M-9 156H9" fill="none" stroke="#3d4a57" stroke-width="6" stroke-linecap="round"/><path d="M-9 134V180M9 134V180M-9 156H9" fill="none" stroke-width="3.4" stroke-linecap="round" data-k="arm"/>`, `<g transform="translate(0 ${BY})">${wafer('wh')}</g></g></g>`, `<g transform="translate(${WX} ${CY})">${wafer('ww')}</g>`, `<g data-k="g_wd" transform="translate(${DX} ${CY})">${wafer('wd')}</g>`);
  const bx = (id, x, n) => hit(id, x, 220, 58, 26, `<rect x="${x + 3}" y="222.5" width="52" height="21" rx="3" class="sym" data-k="${id}"/>${T(x + 29, 237.5, n)}`); S.push(bx('reach', 8, '伸缩'), bx('lift', 73, '升降'), bx('sel', 138, '选手'), bx('hw', 203, '湿手'), bx('hd', 268, '干手'));
  // 三只柜子和它们之间的线
  for (const [x, w, n] of [[4, 66, '湿洗腔'], [166, 68, '机械手柜'], [330, 66, '干燥腔']]) S.push(`<rect x="${x}" y="252" width="${w}" height="${bot - 252 + 26}" rx="5" fill="#f3f6f8" stroke="#8b97a2" stroke-width="1.5"/>`, T(x + w / 2, bot + 18, n, { b: 1, s: 12 }));
  for (const { s, c, y } of R) { const x0 = c === 'wet' ? 70 : 234, x1 = x0 + 96, right = (c === 'wet') === (s.from === 'wet'), a = right ? x1 : x0, k = right ? -7 : 7; S.push(hit('s_' + s.tag, x0 + 1, y - 17, 94, 28, `<path d="M${x0} ${y}H${x1}" stroke-width="2.6" fill="none" data-k="l_${s.tag}_${c}"/><path d="M${a} ${y}l${k} -5v10z" data-k="h_${s.tag}_${c}"/>${T((x0 + x1) / 2, y - 5, s.short + (s.inv ? ' ⟲' : ''), { s: 11.5 })}`)); }
  S.push(hit('drv', 236, bot - 28, 44, 26, `<rect x="239" y="${bot - 25}" width="38" height="21" rx="3" class="sym" data-k="drv"/>${T(258, bot - 10, '驱动器', { s: 10.5 })}`), hit('psu', 282, bot - 28, 44, 26, `<rect x="285" y="${bot - 25}" width="38" height="21" rx="3" class="sym" data-k="psu"/>${T(304, bot - 10, '电源', { s: 11 })}`));
  return `<svg viewBox="0 18 400 ${bot + 16}">${S.join('').replace(/aria-label="(\w+)"/g, (_, k) => `aria-label="${N[k] || k}"`)}</svg>`;
}
export function pipeViewLink(M, W, q) {
  const o = {}, r = q.r, { h, w, d } = r, set = (k, a) => { o[k] = { ...o[k], ...a }; }, LIT = '#ffc46b', X = WX + h.x * SX, wf = (k, on, ml) => { set(k, { opacity: on ? 1 : 0 }); set(k + 'L', { opacity: ml > .3 ? Math.min(.85, .3 + ml / 30).toFixed(2) : 0 }); };
  for (const g in RING) set('rg_' + g, { stroke: w[g] > .5 ? '#e79a1c' : '#ccd5dc' });
  set('g_tray', { transform: `translate(${(d.door * 72).toFixed(1)} 0)` }); set('g_wd', { transform: `translate(${(DX + d.door * 72).toFixed(1)} ${CY})`, }); set('g_car', { transform: `translate(${X.toFixed(1)} 0)` }); set('g_arm', { transform: `translate(0 ${(-(h.e / .5) * (BY - CY)).toFixed(1)})` }); set('arm', { stroke: h.use === 'D' ? '#e9eef2' : '#7fb4e6' });
  const hold = h.W || h.D; wf('wh', !!hold, h.W ? h.W.ml : 0); wf('ww', r.where === 'wet', r.ml); set('wwL', { fill: w.ipa > .5 ? '#12936a' : '#2f8fe0' }); wf('wd', d.door < .5 && (r.where === 'dry' || d.dry), r.where === 'dry' ? r.ml : 0);
  for (const e of M.devs) { const s = q.state(e); if (q.sig[e.tags[0]]) { const t = e.tags[0], c0 = q.val(t) ? C.cmd : C.off; for (const k of [q.sig[t].from, ...q.sig[t].to]) if (k !== 'rob') { const c = q.broken(t, k) || (k === q.sig[t].from && q.broken(t, 'rob')) ? C.bad : c0; set(`l_${t}_${k}`, { stroke: c }); set(`h_${t}_${k}`, { fill: c }); } } else set(e.id, { fill: e.mech === 'nccontact' ? (s[1] ? '#d3eedb' : '#f08a80') : s[1] ? LIT : '#fff' }); }
  return o;
}
