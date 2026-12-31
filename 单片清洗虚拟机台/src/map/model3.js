// 三维模型：现场用代码建，单位是 100 毫米（1 = 100 mm）。x 向右、y 向上、z 朝向人，片子中心是原点。每个零件写着自己属于哪台设备，点得到
// THREE 由调用方传进来，自检在 Node 里也能建
export const RR = { base: 1.85, acid: 2.13, water: 2.41, org: 2.69 };
export const UP = .6;
export const ARM = Math.hypot(3, 2.3) - .4;
export const SWING = Math.atan2(3, 2.3);
const D2 = Math.PI / 180, GAP = { base: 1.71, acid: 1.99, water: 2.27, org: 2.55 }, OUTA = { base: 165, acid: 195, water: 15, org: 345 }, CYL = { base: [135, 315], acid: [150, 330], water: [45, 225], org: [30, 210] };
const LX = { dhf: -7.9, ipa: -7.1, water: -6.4, sc1: -5.6, n2: -4.9 }, LY = { dhf: 1.96, ipa: 1.84, water: 1.72, sc1: 1.6, n2: 1.48 }, PZ = -1.32;
// 两只腔共用的造型工具：材质、方块、圆柱、弯管、缺口旋转体、指示灯、电气箱、选中时的走线
export function kit3(T, M, W, trunk = [-4.35, .35]) {
  const root = new T.Group(), dev = {}, mv = {}, pipesM = {}, V = (x, y, z) => new T.Vector3(x, y, z);
  const std = (color, metalness, roughness, o) => new T.MeshStandardMaterial({ color, metalness, roughness, ...o });
  const mat = { steel: std('#c3cad0', .9, .32), dark: std('#4a5560', .7, .42), pfa: new T.MeshStandardMaterial({ color: '#eef3f5', roughness: .35, transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide }), white: std('#e6eaed', 0, .5), plate: std('#aeb8c1', .55, .5), black: std('#262c33', .1, .55), blue: std('#3f6f9f', .2, .45), red: std('#c62f26', .05, .4), yellow: std('#e3b32c', .05, .5), green: std('#2f8f57', .05, .45), si: std('#8d9bb8', .95, .12), cu: std('#b98a4a', .8, .4), glass: new T.MeshStandardMaterial({ color: '#cfe2ee', roughness: .05, transparent: true, opacity: .1, depthWrite: false, side: T.DoubleSide }) };
  const add = (g, m, p, o = {}) => { const q = new T.Mesh(g, m); if (p) q.position.set(...p); if (o.r) q.rotation.set(...o.r); q.userData = { dev: o.d, n: o.n, pass: o.pass }; (o.to || root).add(q); if (o.d) (dev[o.d] ||= []).push(q); return q; };
  const box = (w, h, d, m, p, o = {}) => add(o.sharp || Math.min(w, h, d) < .05 ? new T.BoxGeometry(w, h, d) : new T.RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * .12), m, p, o), cyl = (r, h, m, p, o = {}) => add(new T.CylinderGeometry(o.r2 ?? r, r, h, o.s || 28), m, p, o);
  const grp = (p, to) => { const g = new T.Group(); if (p) g.position.set(...p); (to || root).add(g); return g; };
  // 弯管：折线，拐角倒圆
  const path = (P, r = .16) => { const c = new T.CurvePath(), v = P.map((p) => V(...p)); let a = v[0]; for (let i = 1; i < v.length - 1; i++) { const l0 = v[i].distanceTo(v[i - 1]), l1 = v[i].distanceTo(v[i + 1]), k = Math.min(r, l0 / 2, l1 / 2), b = v[i].clone().lerp(v[i - 1], k / l0), e = v[i].clone().lerp(v[i + 1], k / l1); if (a.distanceTo(b) > 1e-4) c.add(new T.LineCurve3(a, b)); c.add(new T.QuadraticBezierCurve3(b, v[i], e)); a = e; } c.add(new T.LineCurve3(a, v.at(-1))); return c; };
  const pipe = (key, P, r = .06, o = {}) => { const m = o.m || (pipesM[key] ||= std('#dfe6ea', .05, .4)), c = path(P, o.bend || .16); return add(new T.TubeGeometry(c, Math.max(8, P.length * 12), r, 10), m, null, o); };
  // 旋转体缺一段：两头补上切面
  const cup = (pts, a0, a1, m, o = {}) => { const s = a0 * D2, l = (a1 - a0) * D2, loop = [...pts, pts[0]].map(([x, y]) => new T.Vector2(x, y)), g = grp(null, o.to), side = { ...m === mat.pfa ? {} : {} }; void side; add(new T.LatheGeometry(loop, 64, Math.PI / 2 - s - l, l), o.two || m, null, { ...o, to: g }); const sh = new T.Shape(loop); for (const a of [a0, a1]) add(new T.ShapeGeometry(sh), o.two || m, null, { ...o, to: g, r: [0, -a * D2, 0] }); return g; };
  const at = (r, a, y) => [r * Math.cos(a * D2), y, r * Math.sin(a * D2)], led = (key, p, to, s = .05) => { const m = std('#39434e', 0, .5); (mv.led ||= {})[key] = m; return add(new T.SphereGeometry(s, 10, 8), m, p, { to, n: key }); };

  // 电气箱的背板、输入输出卡、端子排、阀岛
  const rack = (EX, F, ISL) => { mv.ex = EX;
  const cards = {}; for (const w of Object.values(W)) (cards[w.card] ||= []).push(w); const CN = ['DO', 'DI', 'AI', 'AO'].flatMap((k) => Object.keys(cards).filter((c) => c.startsWith(k))), cw = .4; mv.cards = {}; mv.load = {}; box(.5, 1, .4, mat.black, [EX + .15, .55, F + .2], {}); box(.42, .95, .42, mat.blue, [EX + .65, .55, F + .2], {});
  CN.forEach((c, i) => { const x = EX + 1.13 + i * cw; mv.cards[c] = [x, 0, F + .45]; box(cw - .04, 1, .4, mat.plate, [x, .55, F + .2]); box(cw - .1, .12, .03, { DO: mat.yellow, DI: mat.green, AI: mat.blue, AO: mat.red }[c.slice(0, 2)], [x, .98, F + .41]); for (const w of cards[c]) led('ch:' + w.tag, [x - .07 + (w.ch % 2) * .14, .84 - Math.floor(w.ch / 2) * .1, F + .41], null, .026); });
  // 端子排：一点一只
  mv.term = {}; { const all = ['DO', 'DI', 'AI', 'AO'].flatMap((k) => Object.values(W).filter((q) => q.k === k)), n = all.length, w = 3.9 / n; all.forEach((k, i) => { const x = EX + i * w + w / 2 - .02; box(w * .8, .32, .16, { DO: mat.cu, DI: mat.white, AI: mat.blue, AO: mat.yellow }[k.k], [x, -.5, F + .1], { sharp: 1 }); mv.term[k.tag] = [x, -.5, F + .2]; }); }
  const pn = Object.values(W).filter((w) => /^YV/.test(w.load || '')), aw = .125, ax = EX + ISL;
  pn.forEach((w, i) => { const x = ax + i * aw; mv.load[w.load] = [x, -3.05, F + .45]; box(aw - .02, .5, .36, mat.white, [x, -2.95, F + .24], { sharp: 1, d: undefined }); box(aw - .03, .16, .3, mat.black, [x, -2.62, F + .22], { sharp: 1 }); led('yv:' + w.tag, [x, -2.8, F + .43], null, .024); });
  };
  // 交接信号的插头：一排小继电器，下面一只多芯插座
  const plug = (x, y, F) => { const L = Object.values(W).filter((w) => /^(L|W|D)_/.test(w.tag)); box(2.5, .62, .12, mat.plate, [x + 1.15, y, F + .06], { d: 'plug' }); L.forEach((w, i) => { const p = x + .12 + i * .2; box(.15, .34, .26, w.k === 'DO' ? mat.cu : mat.white, [p, y + .08, F + .24], { sharp: 1, d: 'plug' }); if (w.load) mv.load[w.load] = [p, y + .1, F + .4]; }); cyl(.13, .3, mat.black, [x + 1.15, y - .42, F + .2], { d: 'plug', s: 20 }); };
  // 选中的那条线怎么走：卡 → 端子 → 负载，再到设备；反馈从设备回来。都贴着柜子底下的线槽走
  const center = (id) => { root.updateMatrixWorld(true); const b = new T.Box3(); for (const m of dev[id]) if (!/^X/.test(m.userData.n || '')) b.expandByObject(m); return b; };
  const route = (a, b, lane = 0) => { const y = trunk[0] + lane * .07, z = trunk[1] + lane * .12; return [a, [a[0], y, a[2]], [a[0], y, z], [b[0] + .02, y, z], [b[0] + .02, y, b[2]], b]; };
  const lines = (d, box3) => { const c = box3.getCenter(V()), e = [c.x, c.y, c.z], L = []; d.tags.forEach((t, i) => { const w = W[t], k = mv.cards[w.card], tm = mv.term[t], S = [[k[0], .1, k[2]], [k[0], -.12, k[2]], [tm[0], -.12, tm[2] + .05], tm]; L.push([w.k[1] === 'O' ? 'cmd' : 'fb', t, S]); const lo = mv.load[w.load]; if (lo) L.push(['cmd', t, [tm, [tm[0], -.85, tm[2]], [lo[0], -.85, lo[2] + .1], [lo[0], lo[1] + .4, lo[2] + .1]]]); if (lo && /^YV/.test(w.load)) L.push(['air', t, route([lo[0], -3.2, lo[2]], e, 0)]); else if (e[0] < mv.ex - .4) L.push([w.k[1] === 'O' ? 'cmd' : 'fb', t, route([tm[0], -.66, tm[2]], e, i + 1)]); }); return L; };
  return { root, dev, mv, mat, pipesM, V, std, add, box, cyl, grp, path, pipe, cup, at, led, rack, plug, center, lines };
}
export function buildModel(T, M, W) {
  const K = kit3(T, M, W), { root, dev, mv, mat, pipesM, V, std, add, box, cyl, grp, path, pipe, cup, at, led, rack, plug, center, lines } = K; void V; void dev; void center; void lines;
  // ---- 机架和腔体 ----
  for (const x of [-3.62, 3.62]) for (const z of [-3.42, 3.42]) box(.16, 7, .16, mat.steel, [x, -1.2, z]);
  box(7.4, .1, 7, mat.steel, [0, -1.4, 0]); box(7.4, .12, 7, mat.plate, [0, -4.72, 0]); box(7.1, 3.6, .06, mat.steel, [0, .45, -3.36]);
  for (const x of [-3.56, 3.56]) box(.05, 3.6, 6.7, mat.glass, [x, .45, 0], { pass: 1 });
  box(6.9, 3.1, .05, mat.glass, [0, .55, 3.44], { pass: 1, d: 'door' }); for (const y of [-.98, 2.08]) box(6.9, .08, .1, mat.dark, [0, y, 3.44], { d: 'door' }); for (const x of [-3.41, 3.41]) box(.08, 3.1, .1, mat.dark, [x, .55, 3.44], { d: 'door' }); box(.5, .1, .12, mat.dark, [0, -.8, 3.55], { d: 'door' }); box(.34, .2, .16, mat.yellow, [2.9, 2.28, 3.44], { d: 'door' }); box(.26, .16, .14, mat.red, [-2.9, 2.27, 3.44], { d: 'door' });
  // 槽：四道同心的沟，挡液环的墙罩在隔板外面
  const OPEN = [125, 415], ringCut = std('#b9c6cf', .1, .5, { side: T.DoubleSide }), trayM = std('#d8dee2', .1, .5, { side: T.DoubleSide });
  cup([[1.52, -1.26], [2.76, -1.26], [2.76, -1.2], [1.52, -1.2]], ...OPEN, trayM); cup([[1.52, -1.2], [1.56, -1.2], [1.56, -.5], [1.52, -.5]], ...OPEN, trayM); for (const g in RR) cup([[RR[g] - .09, -1.2], [RR[g] - .05, -1.2], [RR[g] - .05, -.47], [RR[g] - .09, -.47]], ...OPEN, trayM);
  const RCOL = { base: '#a98fc6', acid: '#d8a08a', water: '#8fb9de', org: '#8cc4ad' };
  for (const g in RR) {
    const id = 'r_' + g, R = RR[g], G = mv[id] = grp(), m = std(RCOL[g], .05, .4, { side: T.DoubleSide });
    cup([[R - .02, -.5], [R + .02, -.5], [R + .02, .24], [R - .16, .4], [R - .18, .37], [R - .02, .22]], ...OPEN, m, { to: G, d: id, n: 'ring' });
    for (const [i, a] of CYL[g].entries()) { const s = at(R, a, 0); cyl(.05, 1.02, mat.steel, [s[0], -1.0, s[2]], { to: G, d: id, s: 14, n: 'rod' }); cyl(.13, .95, mat.plate, [s[0], -1.94, s[2]], { d: id, s: 20 }); cyl(.15, .1, mat.dark, [s[0], -1.5, s[2]], { d: id, s: 20 }); cyl(.15, .1, mat.dark, [s[0], -2.44, s[2]], { d: id, s: 20 }); if (!i) for (const [k, y] of [['UP', -1.66], ['DN', -2.24]]) { const e = at(R + .19, a, y); box(.1, .16, .12, mat.black, e, { d: id, r: [0, -a * D2, 0] }); led(`X_R${{ base: 'B', acid: 'A', water: 'W', org: 'O' }[g]}_${k}`, [...at(R + .27, a, y)], null, .04); } }
  }
  // 主轴、托盘、夹爪、片子
  cyl(.56, 1.35, mat.dark, [0, -2.15, 0], { d: 'spin', s: 40 }); cyl(.6, .1, mat.steel, [0, -1.52, 0], { d: 'spin', s: 40 }); cyl(.42, .3, mat.black, [0, -2.96, 0], { d: 'spin', s: 32 }); box(.3, .2, .2, mat.black, [0, -2.6, .6], { d: 'spin' }); led('X_ZERO', [-.08, -2.6, .71], null, .035); led('X_SRV_OK', [.08, -2.6, .71], null, .035);
  const rot = mv.rot = grp(); cyl(.2, 1.3, mat.steel, [0, -.87, 0], { to: rot, d: 'spin' }); cyl(1.05, .1, mat.white, [0, -.2, 0], { to: rot, d: 'spin', s: 56 }); mv.pins = [];
  for (let i = 0; i < 6; i++) { const g = grp(null, rot), p = grp(null, g); g.rotation.y = i * 60 * D2; box(.5, .06, .12, mat.white, [1.26, -.2, 0], { to: g, d: 'spin' }); cyl(.05, .24, mat.black, [1.555, -.05, 0], { to: p, d: 'clamp', s: 14, n: 'pin' }); cyl(.07, .06, mat.black, [1.53, -.1, 0], { to: p, d: 'clamp', s: 14 }); mv.pins.push(p); }
  cyl(.3, .2, mat.blue, [0, -3.22, 0], { d: 'clamp', s: 24 }); led('X_CLP', [.31, -3.2, .06], null, .035); led('X_UCL', [.31, -3.26, .06], null, .035);
  mv.wafer = cyl(1.5, .03, mat.si, [0, 0, 0], { to: rot, s: 72 }); box(.05, .031, .1, mat.dark, [0, 0, 1.46], { to: mv.wafer }); mv.filmM = new T.MeshStandardMaterial({ color: '#2f8fe0', roughness: .05, transparent: true, opacity: .55, depthWrite: false }); mv.film = cyl(1.49, .02, mv.filmM, [0, .03, 0], { to: rot, s: 64, pass: 1 });
  cyl(.035, .5, mat.steel, [.82, -1.05, 1.05], { d: 'waf', s: 12 }); box(.14, .2, .14, mat.black, [.82, -.7, 1.05], { d: 'waf' }); led('X_WAF', [.82, -.7, 1.13], null, .035);
  // 两支手臂
  for (const [id, s, noz] of [['a1', -1, ['sc1', 'dhf']], ['a2', 1, ['water', 'ipa', 'n2']]]) {
    const px = 3 * s, pz = -2.3; cyl(.2, .5, mat.dark, [px, -1.1, pz], { d: id }); cyl(.17, .5, mat.blue, [px, -1.75, pz], { d: id }); cyl(.17, .1, mat.dark, [px, 1.25, pz], { s: 24 }); for (const [k, y] of [['IN', -1.62], ['OUT', -1.9]]) { box(.1, .1, .1, mat.black, [px + .02, y, pz + .2], { d: id }); led(`X_${id.toUpperCase()}_${k}`, [px + .02, y, pz + .27], null, .035); }
    const g = mv[id] = grp([px, 0, pz]); cyl(.09, 1.95, mat.steel, [0, .1, 0], { to: g, d: id, n: 'post' }); cyl(.16, .2, mat.dark, [0, 1.02, 0], { to: g, d: id }); box(.12, .12, ARM, mat.steel, [0, 1.02, ARM / 2], { to: g, d: id, n: 'beam' }); box(.2 + noz.length * .13, .16, .18, mat.dark, [0, .96, ARM], { to: g, d: id, n: 'head' }); mv.jet ||= {};
    noz.forEach((m, i) => { const x = (i - (noz.length - 1) / 2) * .17; cyl(.055, .3, mat.pfa, [x, .75, ARM], { to: g, d: id, r2: .055, s: 14, n: 'noz' }); cyl(.025, .14, mat.white, [x, .56, ARM], { to: g, d: id, r2: .05, s: 12, n: 'noz' }); pipe('s_' + m, [[x * .5, 1.14, 0], [x, 1.14, .3], [x, 1.14, ARM - .02], [x, .98, ARM]], .032, { to: g, bend: .1 }); const j = std('#888', 0, .15, { transparent: true, opacity: m === 'n2' ? .25 : .85 }); mv.jet[m] = cyl(m === 'n2' ? .11 : .028, .45, j, [x, .265, ARM], { to: g, s: 12, r2: m === 'n2' ? .04 : .028, pass: 1 }); });
  }
  // ---- 排液：沟底 → 切换阀 → 去向 ----
  const o = Object.fromEntries(Object.keys(GAP).map((g) => [g, at(GAP[g], OUTA[g], -1.24)]));
  for (const [g, id, y] of [['base', 'dv', -3.35], ['acid', 'da', -3.05]]) {
    const [x, , z] = o[g]; pipe('d_' + g, [[x, -1.22, z], [x, y + .16, z]], .085); box(.36, .34, .34, mat.white, [x, y, z], { d: id }); cyl(.15, .3, mat.blue, [x + .32, y, z], { d: id, r: [0, 0, Math.PI / 2] }); cyl(.17, .06, mat.dark, [x + .49, y, z], { d: id, r: [0, 0, Math.PI / 2] }); led(`X_${id.toUpperCase()}_REC`, [x - .1, y + .1, z + .19], null, .04); led(`X_${id.toUpperCase()}_WST`, [x + .1, y - .1, z + .19], null, .04);
    pipe('w_' + g, [[x, y - .16, z], [x, -4.66, z]], .085);
  }
  pipe('r_base', [[o.base[0] - .17, -3.35, o.base[2]], [-4.95, -3.35, o.base[2]]], .07); pipe('r_acid', [[o.acid[0] - .17, -3.05, o.acid[2]], [-7.15, -3.05, o.acid[2]]], .07); for (const g of ['water', 'org']) pipe('d_' + g, [[o[g][0], -1.22, o[g][2]], [o[g][0], -4.66, o[g][2]]], .085);
  box(.2, .3, .16, mat.black, [o.water[0], -3.4, o.water[2] + .16], { d: 'drn' }); led('X_DRN', [o.water[0], -3.4, o.water[2] + .25], null, .04);
  // 背面水和氮气：两只小阀，从主轴中心往上
  for (const [id, k, x] of [['v_bsw', 'bsw', -.28], ['v_bsn', 'bsn', .28]]) { pipe(k, [[x, -4.66, .95], [x, -3.5, .95], [x * .35, -3.5, .3], [x * .35, -3.3, .1]], .045, { bend: .1 }); box(.22, .22, .22, mat.white, [x, -4.1, .95], { d: id }); cyl(.09, .24, mat.blue, [x, -4.1, 1.18], { d: id, r: [Math.PI / 2, 0, 0] }); }
  // ---- 排气：右边三根风管，各一只风门 ----
  for (const [g, z] of [['base', 1.9], ['acid', 0], ['org', -1.9]]) { const id = 'e_' + g; add(new T.CylinderGeometry(.3, .3, 1.5, 32, 1, true), mat.pfa, [4.3, -.6, z], { r: [0, 0, Math.PI / 2] }); for (const x of [3.62, 5.02]) add(new T.TorusGeometry(.31, .035, 10, 36), mat.steel, [x, -.6, z], { r: [0, Math.PI / 2, 0] }); add(new T.TubeGeometry(path([[5.05, -.6, z], [5.4, -.6, z], [5.4, 2.4, z]], .3), 30, .28, 24), mat.pfa); const b = mv[id] = grp([4.3, -.6, z]); cyl(.27, .03, mat.steel, [0, 0, 0], { to: b, d: id, s: 36, n: 'blade' }); cyl(.03, .85, mat.steel, [4.3, -.28, z], { d: id, s: 12 }).scale.y = .4; box(.36, .3, .3, mat.blue, [4.3, .06, z], { d: id }); for (const [k, x] of [['OP', 4.2], ['CL', 4.4]]) { box(.12, .1, .12, mat.black, [x, .26, z], { d: id }); led(`X_E${{ base: 'B', acid: 'A', org: 'O' }[g]}_${k}`, [x, .32, z + .03], null, .04); } }
  box(.24, .34, .24, mat.white, [5.4, 1.2, 2.3], { d: 'p_exh' }); cyl(.02, .3, mat.dark, [5.4, 1.2, 2.13], { d: 'p_exh', r: [Math.PI / 2, 0, 0], s: 10 }); box(.16, .08, .02, mat.black, [5.4, 1.25, 2.43], { d: 'p_exh' });
  // ---- 供液：两只罐，上面一块阀板 ----
  for (const [m, x, z, n] of [['sc1', -5.6, o.base[2], 1], ['dhf', -7.9, o.acid[2], 2]]) {
    add(new T.CylinderGeometry(.8, .8, 2.2, 40), mat.pfa, [x, -3.5, z], { pass: 1 }); cyl(.84, .08, mat.white, [x, -2.38, z], { s: 40 }); cyl(.84, .08, mat.white, [x, -4.62, z], { s: 40 }); const lm = new T.MeshStandardMaterial({ color: m === 'sc1' ? '#8a3fc0' : '#d9562b', transparent: true, opacity: .42, depthWrite: false, roughness: .1 }); mv['lv_' + m] = add(new T.CylinderGeometry(.77, .77, 1, 40), lm, [x, -4, z], { pass: 1 });
    pipe('fill' + n, [[x - .5, -1.75, z], [x - .5, -2.4, z]], .045); box(.22, .24, .22, mat.cu, [x - .5, -1.98, z], { d: 'fill' + n }); box(.16, .2, .16, mat.black, [x - .5, -1.78, z + .15], { d: 'fill' + n }); cyl(.02, 1.9, mat.steel, [x + .35, -3.35, z + .35], { d: 'l_' + m, s: 10 }); cyl(.1, .26, mat.white, [x + .35, -2.2, z + .35], { d: 'l_' + m, s: 20 });
    pipe('p_' + m, [[x, -2.36, z], [x, -2.05, z], [x, -2.05, PZ], [LX[m], -1.45, PZ]], .055, { m: null }); pipesM['p_' + m].color.set(m === 'sc1' ? '#b79bd0' : '#e3b0a0');
  }
  { const z = o.base[2]; for (const dz of [-.12, .12]) cyl(.035, 1.5, mat.cu, [-5.95, -3.7, z + dz], { d: 'heat', s: 12 }); box(.3, .2, .42, mat.red, [-5.95, -2.24, z], { d: 'heat' }); for (const [i, dx] of [.05, .2].entries()) { cyl(.02, 1.2, mat.steel, [-5.6 + dx, -3, z + .5], { d: 't_sc1', s: 10 }); cyl(.06, .2, mat.white, [-5.6 + dx, -2.24, z + .5], { d: 't_sc1', s: 14, n: 't' + i }); } }
  box(4.3, 3.5, .06, mat.plate, [-6.4, .1, -1.55]); box(.12, 6.6, .12, mat.steel, [-8.5, -1.4, -1.6]); box(.12, 6.6, .12, mat.steel, [-4.3, -1.4, -1.6]);
  for (const [m, id] of [['dhf', 'dhf'], ['ipa', 'ipa'], ['water', 'wtr'], ['sc1', 'sc1'], ['n2', 'n2']]) {
    const x = LX[m]; if (m !== 'sc1' && m !== 'dhf') { pipe('p_' + m, [[x, -2.1, PZ], [x, -1.45, PZ]], .055); pipesM['p_' + m].color.set({ ipa: '#9fd0bd', water: '#a5cbec', n2: '#cfdbe2' }[m]); cyl(.09, .1, mat.dark, [x, -2.12, PZ], { s: 16 }); }
    const y0 = m === 'n2' ? .32 : -1.45, xe = m === 'n2' || m === 'water' || m === 'ipa' ? 3 : -3, i = { sc1: -.06, dhf: .06, water: -.1, ipa: 0, n2: .1 }[m]; if (m === 'n2') pipe('p_n2', [[x, -1.45, PZ], [x, .32, PZ]], .055);
    pipe('s_' + m, xe < 0 ? [[x, y0, PZ], [x, LY[m], PZ], [-3 + i, LY[m], PZ], [-3 + i, LY[m], -2.3], [-3 + i, 1.26, -2.3]] : [[x, y0, PZ], [x, LY[m], PZ], [-3.3 + i, LY[m], PZ], [-3.3 + i, LY[m], -3.15], [3 + i, LY[m], -3.15], [3 + i, LY[m], -2.3], [3 + i, 1.26, -2.3]], .045);
    if (m !== 'n2') { box(.42, .62, .4, mat.white, [x, -.85, PZ], { d: 'f_' + id }); box(.3, .16, .02, mat.black, [x, -.72, PZ + .21], { d: 'f_' + id }); box(.3, .26, .3, mat.white, [x, .98, PZ], { d: 'b_' + id }); cyl(.1, .16, mat.green, [x, .98, PZ + .22], { d: 'b_' + id, r: [Math.PI / 2, 0, 0], s: 20 }); }
    box(.34, .34, .32, mat.white, [x, .12, PZ], { d: 'v_' + id }); cyl(.14, .3, mat.blue, [x, .12, PZ + .3], { d: 'v_' + id, r: [Math.PI / 2, 0, 0], s: 24 }); cyl(.035, .1, mat.red, [x, .12, PZ + .5], { d: 'v_' + id, r: [Math.PI / 2, 0, 0], s: 12 });
  }
  box(.3, .26, .3, mat.dark, [LX.water, -1.72, PZ], { d: 'm_wtr' }); box(.2, .1, .02, mat.black, [LX.water, -1.7, PZ + .16], { d: 'm_wtr' });
  // ---- 右边的电气箱 ----
  const EX = 6.2, EZ = -1.5, F = EZ + .05; box(4.3, 6.7, .1, mat.white, [EX + 1.9, -1.25, EZ]); for (const x of [EX - .3, EX + 4.1]) box(.12, 6.9, .6, mat.plate, [x, -1.3, EZ + .2]);
  for (const [id, x, m, k] of [['emo', EX + .3, mat.red, 'X_EMO'], ['rst', EX + 1.1, mat.blue, 'X_RST'], ['go', EX + 1.8, mat.green, 'X_GO']]) { if (id === 'emo') cyl(.3, .05, mat.yellow, [x, 1.65, F + .03], { d: id, r: [Math.PI / 2, 0, 0], s: 32 }); cyl(id === 'emo' ? .19 : .14, .16, m, [x, 1.65, F + .12], { d: id, r: [Math.PI / 2, 0, 0], s: 28 }); led(k, [x + .34, 1.65, F + .03], null, .04); }
  rack(EX, F, 1.35);
  box(.42, .7, .4, mat.yellow, [EX + .15, -1.4, F + .2], { d: 'relay' }); box(.26, .7, .4, mat.yellow, [EX + .52, -1.4, F + .2], { d: 'relay' }); led('X_SAF', [EX + .1, -1.2, F + .41], null, .035); led('Y_HB', [EX + .52, -1.2, F + .41], null, .035); box(.6, .8, .45, mat.steel, [EX + 1.15, -1.4, F + .22], { d: 'psu' }); led('X_PWR', [EX + 1.3, -1.15, F + .46], null, .035);
  Object.assign(mv.load, { KM1: [EX + 1.85, -1.4, F + .45], 使能: [EX + 2.95, -1.1, F + .55] }); box(.45, .6, .42, mat.dark, [EX + 1.85, -1.4, F + .2], { d: 'heat' }); box(.9, 1.15, .5, mat.black, [EX + 2.95, -1.45, F + .24], { d: 'spin' }); box(.7, .16, .03, mat.green, [EX + 2.95, -1.1, F + .49], { d: 'spin' });
  // 气：减压阀 → 气压开关 → 安全排气阀 → 阀岛
  const pn = Object.values(W).filter((w) => /^YV/.test(w.load || '')), aw = .125, ax = EX + 1.35; mv.airM = std('#dfe6ea', .05, .4); add(new T.TubeGeometry(path([[EX + .1, -4.6, F + .2], [EX + .1, -3.05, F + .2], [EX + .3, -3.05, F + .2]]), 20, .05, 10), mv.srcM = std('#dfe6ea', .05, .4)); add(new T.TubeGeometry(path([[EX + .5, -3.05, F + .2], [ax + pn.length * aw + .05, -3.05, F + .2]]), 12, .07, 10), mv.airM);
  cyl(.13, .5, mat.pfa, [EX + .1, -3.5, F + .2], { s: 20 }); cyl(.15, .22, mat.dark, [EX + .1, -3.14, F + .2], { s: 20 }); box(.2, .26, .22, mat.black, [EX + .1, -2.82, F + .2], { d: 'air' }); led('X_AIR', [EX + .1, -2.8, F + .32], null, .035); box(.36, .5, .36, mat.red, [EX + .62, -3, F + .2], { d: 'dump' }); cyl(.09, .26, mat.cu, [EX + .62, -3.38, F + .2], { d: 'dump', s: 16 }); led('YV00', [EX + .62, -2.86, F + .39], null, .035); box(.2, .2, .26, mat.black, [EX + .62, -2.68, F + .2], { d: 'dump' });
  plug(EX + 1.4, -3.9, F);
  // 散件
  box(.24, .3, .2, mat.white, [3.3, -.95, 2.6], { d: 'gas' }); cyl(.07, .08, mat.dark, [3.3, -1.12, 2.6], { d: 'gas', s: 16 }); led('X_GAS', [3.3, -.9, 2.71], null, .035); box(.4, .06, .24, mat.yellow, [-3, -1.32, 2.9], { d: 'leak' }); led('X_LEAK', [-3, -1.27, 2.96], null, .035); led('X_DOOR', [-2.9, 2.27, 3.53], null, .035);
  return K;
}
// 湿洗腔这一刻的样子
export function poseWet(m, q, F, a, mix) {
  const { mv } = m, x = q.r.x; for (const [id, g] of [['r_base', 'base'], ['r_acid', 'acid'], ['r_water', 'water'], ['r_org', 'org']]) mv[id].position.y = (x[g] - 1) * UP;
    mv.a1.rotation.y = SWING * x.a1; mv.a2.rotation.y = -SWING * x.a2; mv.rot.rotation.y = -a; for (const p of mv.pins) p.position.x = (1 - x.clamp) * .06; for (const [id, k] of [['e_base', 'eb'], ['e_acid', 'ea'], ['e_org', 'eo']]) mv[id].rotation.z = Math.PI / 2 * (1 - x[k]);
    mv.wafer.visible = !!q.val('X_WAF'); mv.film.visible = x.vol > .02 && mv.wafer.visible; if (mv.film.visible) { const h = Math.min(.09, .012 + x.h * 1e6 / 95 * .05); mv.film.scale.y = h / .02; mv.film.position.y = .016 + h / 2; mv.filmM.color.set(mix(x.frac)); } for (const k in mv.jet) { const c = F['s_' + k]; mv.jet[k].visible = !!c; if (c) mv.jet[k].material.color.set(c); }
    for (const k in m.pipesM) if (k[0] !== 'p') { const c = F[k], p = m.pipesM[k]; p.color.set(c || '#dfe6ea'); p.emissive.set(c || '#000'); p.emissiveIntensity = c ? .35 : 0; } mv.airM.color.set(q.air ? '#3a7bd5' : '#dfe6ea'); mv.srcM.color.set(q.src ? '#3a7bd5' : '#dfe6ea');
    for (const k of ['sc1', 'dhf']) { const h = 2.1 * Math.min(1, x.tk[k].V / 22), o = mv['lv_' + k]; o.scale.y = h; o.position.y = -4.57 + h / 2; }
}
export const WET = { build: buildModel, pose: poseWet, home: { p: [2, 5.4, 23.5], t: [.75, -1.35, 0] }, core: [[-3.7, -4.75, -3.4], [3.7, 2.3, 3.4]], low: (c) => c.y < -1.3 && Math.abs(c.x) < 3.5, dir: { dv: [-.35, .1, 1], da: [-.35, .1, 1] } };
