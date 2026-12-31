// 交接的三维：中间一台双手机械手，左边湿洗腔，右边干燥腔的托盘，后面三只柜子。1 = 100 毫米，x 向右、y 向上、z 朝向人；片子平面 y = 0
import { kit3 } from './model3.js';
export const WETX = -6, DRYX = 6, CZ = -3.5, HZ = 1.5, GAPH = .55, LIFT = .35, TRAYX = 4.1, DROP = 1.05;
export function buildLink(T, M, W, FAR) {
  const K = kit3(T, M, W), { root, mv, mat, std, add, box, cyl, grp, cup, led, rack, dev } = K, steel = std('#c9d0d6', .85, .36), film = () => new T.MeshStandardMaterial({ color: '#12936a', transparent: true, opacity: .6, roughness: .05, depthWrite: false });
  const wafer = (g, k, y = 0, z = 0) => { const a = grp([0, y, z], g); mv[k] = a; cyl(1.5, .025, mat.si, [0, 0, 0], { to: a, s: 64, n: 'wafer' }); mv[k + 'L'] = cyl(1.48, .03, film(), [0, .03, 0], { to: a, s: 56, pass: 1 }); };
  box(23, .12, 14.4, mat.plate, [2, -4.72, .3]);
  // 湿洗腔：前面开口，四道环降下以后手才进得去
  const G = grp([WETX, 0, CZ]); for (const x of [-3.1, 3.1]) for (const z of [-3, 3]) box(.16, 4.9, .16, mat.steel, [x, -2.25, z], { to: G }); box(6.4, .12, 6.2, mat.steel, [0, -2.1, 0], { to: G }); box(6.2, 1.9, .06, mat.steel, [0, -.95, -3.06], { to: G }); for (const x of [-3.12, 3.12]) box(.05, 1.9, 6, mat.glass, [x, -.95, 0], { to: G, pass: 1 });
  cyl(.56, 1.3, mat.dark, [0, -2.8, 0], { to: G, s: 36 }); cyl(.2, 1.6, mat.steel, [0, -1.3, 0], { to: G, s: 24 }); cyl(1.05, .1, mat.white, [0, -.5, 0], { to: G, s: 48 }); mv.pins = [];
  for (let i = 0; i < 6; i++) { const g = grp(null, G), p = grp(null, g); g.rotation.y = i * Math.PI / 3 + Math.PI / 6; box(.55, .07, .14, mat.white, [1.28, -.5, 0], { to: g, n: 'spoke' }); cyl(.05, .56, mat.black, [1.56, -.2, 0], { to: p, s: 14, n: 'pin' }); mv.pins.push(p); }
  const RC = { base: '#a98fc6', acid: '#d8a08a', water: '#8fb9de', org: '#8cc4ad' }, RR = { base: 1.85, acid: 2.13, water: 2.41, org: 2.69 }; for (const g in RR) { const R = RR[g], q = mv['r_' + g] = grp(null, G); cup([[R - .02, -.55], [R + .02, -.55], [R + .02, .24], [R - .16, .4], [R - .18, .37], [R - .02, .22]], 0, 359.9, std(RC[g], .05, .4, { side: T.DoubleSide, transparent: true, opacity: .75 }), { to: q, n: 'ring' }); }
  { const a = mv.a2 = grp([-2.85, 0, -2.6], G), l = Math.hypot(2.85, 2.6); cyl(.09, 2.9, mat.steel, [0, -.55, 0], { to: a, n: 'post' }); box(.14, .12, l, mat.steel, [0, .92, l / 2], { to: a }); box(.5, .16, .2, mat.dark, [0, .86, l], { to: a }); for (const x of [-.12, .12]) cyl(.05, .28, mat.white, [x, .66, l], { to: a, s: 14 }); mv.jet = cyl(.03, .56, std('#2f8fe0', 0, .15), [.12, .24, l], { to: a, s: 10, pass: 1 }); }
  wafer(G, 'ww');
  // 干燥腔：托盘带着门，从左边推进去
  const D = grp([DRYX, 0, CZ]); box(4.4, 1.1, 4.4, steel, [4.55, -1, 0], { to: D }); box(4.4, .8, 2, steel, [4.55, .72, -1.2], { to: D }); box(4.4, .8, 2.4, mat.pfa, [4.55, .72, 1], { to: D, pass: 1 }); box(.5, .75, 4.4, steel, [6.5, -.03, 0], { to: D }); for (const x of [2.8, 6.3]) for (const z of [-1.9, 1.9]) box(.2, 3.1, .2, mat.steel, [x, -3.08, z], { to: D });
  const Y = mv.tray = grp(null, D); box(3.6, .08, 3.3, std('#dfe4e8', .7, .4), [-.05, -.36, 0], { to: Y, n: 'tray' }); box(.5, 1.5, 4.1, steel, [-2.15, -.3, 0], { to: Y, n: 'door' }); box(.2, .9, .6, mat.dark, [-2.15, -1.45, 0], { to: Y }); for (const a of [0, Math.PI, Math.PI * 1.5]) cyl(.06, .31, mat.black, [1.3 * Math.cos(a), -.17, 1.3 * Math.sin(a)], { to: Y, s: 14, n: 'pin' }); wafer(Y, 'wd'); box(7, .2, .5, mat.plate, [.4, -2, 0], { to: D }); for (const x of [-2.9, 1.9]) box(.2, 2.6, .4, mat.steel, [x, -3.4, 0], { to: D });
  mv.pinG = grp(null, D); for (const z of [-1.7, 1.7]) { cyl(.13, 1.5, mat.cu, [1.54, .1, z], { to: mv.pinG, s: 20, n: 'lock' }); cyl(.16, 1.5, mat.plate, [1.54, 2.75, z], { to: D, s: 20, n: 'sleeve' }); box(.24, .2, 1, mat.dark, [2.1, 2.1, z * .9], { to: D }); }
  // 机械手：滑轨、车、升降柱、两只叠着的手
  box(15, .3, 1.5, mat.plate, [0, -4.45, 4.4], { d: 'rail' }); for (const z of [3.9, 4.9]) box(15, .12, .16, mat.steel, [0, -4.24, z], { d: 'rail' }); for (const [k, x] of [['X_WET', WETX], ['X_MID', 0], ['X_DRY', DRYX]]) { box(.24, .2, .2, mat.black, [x, -4.42, 5.3], { d: 'rail' }); led(k, [x, -4.4, 5.42], null, .07); }
  const car = mv.car = grp(); box(1.9, .5, 1.9, mat.dark, [0, -3.9, 4.4], { to: car, d: 'rail' }); box(1.1, 1.5, 1.1, mat.white, [0, -2.9, 4.4], { to: car, d: 'lift' }); for (const [k, y] of [['X_HI', -2.5], ['X_LO', -3.1]]) { box(.14, .18, .12, mat.black, [.3, y, 5], { to: car, d: 'lift' }); led(k, [.3, y, 5.08], car, .05); }
  const col = mv.col = grp(null, car); cyl(.36, 1.4, mat.steel, [0, -1.95, 4.4], { to: col, d: 'lift', s: 32, n: 'col' }); box(1.5, .3, 3.6, mat.plate, [0, -1.15, 4.4], { to: col, d: 'reach' }); for (const [k, z] of [['X_IN', 3], ['X_BK', 5.8]]) { box(.12, .16, .2, mat.black, [.81, -1.15, z], { to: col, d: 'reach' }); led(k, [.9, -1.15, z], col, .05); } box(.3, .22, .5, mat.blue, [-.9, -1.15, 5.4], { to: col, d: 'sel' }); led('Y_USE', [-.9, -1, 5.4], col, .05);
  for (const [k, y] of [['X_UW', -3.1], ['X_UD', -2.5]]) { box(.14, .18, .12, mat.black, [-.3, y, 5], { to: car, d: 'sel' }); led(k, [-.3, y, 5.08], car, .05); }
  for (const [k, id, y, m, led1] of [['hW', 'hw', 0, mat.blue, 'X_HW'], ['hD', 'hd', -GAPH, mat.white, 'X_HD']]) {
    const h = mv[k] = grp([0, y, HZ], col), F = -.15; for (const x of [-.55, .55]) box(.26, .07, 3.3, m, [x, F, .45], { to: h, d: id, n: 'fork' }); box(1.36, .07, .5, m, [0, F, 2.05], { to: h, d: id, n: 'fork' }); box(.5, .1, 3.9, mat.steel, [0, F, 3.9], { to: h, d: id, n: 'beam' });
    box(.18, .1, .18, mat.black, [0, F + .08, 2], { to: h, d: id }); led(led1, [0, F + .16, 2], h, .05); wafer(h, k + 'w', F + .05);
  }
  for (const x of [-.55, .55]) box(.12, .34, 1.4, mat.dark, [x, -.83, 5.2], { to: col, d: 'reach' });
  // 中间的机械手柜，左右两只腔的小柜子
  const EX = -1.9, F = -6.45; box(4.3, 6.9, .1, mat.white, [EX + 1.9, -1.2, F - .05]); for (const x of [EX - .3, EX + 4.1]) box(.12, 6.9, .6, mat.plate, [x, -1.2, F + .15]); rack(EX, F, 1.35);
  box(.6, .8, .45, mat.steel, [EX + .3, -1.5, F + .22], { d: 'psu' }); led('X_PWR', [EX + .45, -1.25, F + .46], null, .05); box(1.1, 1.2, .5, mat.black, [EX + 1.5, -1.6, F + .25], { d: 'drv' }); box(.8, .16, .03, mat.green, [EX + 1.5, -1.25, F + .51], { d: 'drv' }); led('X_ROK', [EX + 1.5, -1.9, F + .52], null, .06); Object.assign(mv.load, { 伸缩驱动: [EX + 1.2, -1.6, F + .5], 升降驱动: [EX + 1.5, -1.6, F + .5], 选手: [EX + 1.8, -1.6, F + .5] });
  const sig = M.sigs, pt = mv.pt = { rob: {}, wet: {}, dry: {} }, block = (cab, t, p, w) => { pt[cab][t] = [p[0], p[1], p[2] + .2]; box(w, .3, .3, FAR[t] && sig.find((s) => s.tag === t).from === cab ? mat.cu : mat.white, p, { d: 's_' + t, sharp: 1 }); };
  sig.forEach((s, i) => { const x = EX + .02 + i * .205; block('rob', s.tag, [x, -3, F + .2], .16); if (s.from === 'rob') mv.load[W[s.tag].load] = [x, -3, F + .4]; });
  for (const [cab, x0, n] of [['wet', -8.3, '湿洗腔'], ['dry', 8.2, '干燥腔']]) { void n; box(3.6, 2.2, .1, mat.white, [x0 + 1.6, 2, F - .05]); for (const x of [x0 - .2, x0 + 3.4]) box(.12, 6.9, .5, mat.plate, [x, -.35 - .9, F + .1]); box(1.2, .8, .36, mat.plate, [x0 + .7, 2.4, F + .2]); box(1.2, .8, .36, mat.blue, [x0 + 2.3, 2.4, F + .2]); sig.filter((s) => s.from === cab || s.to.includes(cab)).forEach((s, i) => block(cab, s.tag, [x0 + .15 + i * .3, 1.4, F + .2], .22)); }
  // 选中一根信号：从发的柜子，沿着柜子前面的线槽，到收的柜子；机械手自己的线从柜子走到车上
  const base = K.lines; K.lines = (d, b3) => {
    const s = sig.find((q) => q.tag === d.tags[0]); if (!s) return base(d, b3).map(([k, t, P]) => [k, t, P]);
    return [s.from, ...s.to].filter((c) => c !== 'rob').map((c) => { const a = pt.rob[s.tag], b = pt[c][s.tag], z = F + 1, i = sig.indexOf(s) * .03; return [s.from === 'rob' ? 'cmd' : 'fb', s.tag, [a, [a[0], a[1], z], [a[0], -3.7 - i, z], [c === 'wet' ? -2.6 : 2.6, -3.7 - i, z], [c === 'wet' ? -2.6 : 2.6, .6 + i, z], [b[0], .6 + i, z], [b[0], b[1], z], b]]; });
  };
  // “机械手”这个机位跟着车走，只取它周围一圈
  K.follow = () => { const x = mv.car.position.x; return [[x - 4.3, -4.7, -6.3], [x + 4.3, 1.2, 5.6]]; }; void add; void dev; return K;
}
export function poseLink(m, q) {
  const { mv } = m, r = q.r, { h, w, d } = r, at = (g, on, ml) => { mv[g].visible = !!on; const L = mv[g + 'L']; L.visible = ml > .3; L.scale.y = Math.max(.2, ml / 14); L.position.y = .013 + .015 * L.scale.y; };
  mv.car.position.x = WETX + h.x / 1.2 * (DRYX - WETX); mv.col.position.y = h.z * LIFT + h.sel * GAPH; mv.hW.position.z = HZ - (h.use === 'W' ? h.e : 0) * 10; mv.hD.position.z = HZ - (h.use === 'D' ? h.e : 0) * 10;
  mv.tray.position.x = d.door * TRAYX; mv.pinG.position.y = (1 - d.pin) * 2; for (const g of ['base', 'acid', 'water', 'org']) mv['r_' + g].position.y = (w[g] - 1) * DROP; mv.a2.rotation.y = Math.atan2(2.85, 2.6) - (1 - w.a2) * 1.05; for (const p of mv.pins) p.position.x = (1 - w.clamp) * .1;
  at('ww', r.where === 'wet', r.where === 'wet' ? r.ml : 0); mv.wwL.material.color.set(w.ipa > .5 ? '#12936a' : '#2f8fe0'); mv.jet.visible = w.fw > 0 || w.fi > 0; mv.jet.material.color.set(w.fw > 0 ? '#2f8fe0' : '#12936a');
  at('hWw', h.W, h.W ? h.W.ml : 0); at('hDw', h.D, h.D ? h.D.ml : 0); at('wd', r.where === 'dry' || d.dry || d.prev, r.where === 'dry' ? r.ml : 0);
}
export const LINK3 = (FAR) => ({ build: (T, M, W) => buildLink(T, M, W, FAR), pose: poseLink, home: { p: [-1, 10, 26], t: [1, -1.5, 0] }, core: [[-9.2, -4.6, -6.3], [12.6, 1, 6.3]], low: () => false, dir: {} });
