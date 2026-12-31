// 高压干燥腔的三维：厚壁扁腔切掉前半边，托盘带着门推进去，锁销从上往下插。1 = 100 毫米，x 向右、y 向上、z 朝向人
import { kit3 } from './model3.js';
export const OUTX = -4.1;
export const PINUP = 1.95;
export function buildDry(T, M, W) {
  const K = kit3(T, M, W, [-4.3, 2.2]), { root, mv, mat, pipesM, std, add, box, cyl, grp, pipe, led, rack, plug } = K, cut = std('#a9b7c3', .25, .6), steel = std('#c9d0d6', .85, .36);
  // 机架
  box(20, .12, 6.4, mat.plate, [3.6, -4.72, 0]); for (const x of [-1.9, 2.1]) for (const z of [-2, 2]) box(.2, 3.72, .2, mat.steel, [x, -2.8, z]); box(4.8, .1, 4.5, mat.dark, [.1, -.93, 0]);
  // 腔体：下半整块，上半只留后面一半，切面换一种颜色
  box(4.6, .7, 4.4, steel, [.1, -.53, 0]); box(4.6, .7, 2.1, steel, [.1, .53, -1.15]); box(4.58, .68, .02, cut, [.1, .53, -.09], { sharp: 1 }); box(.7, .35, 4.4, steel, [2.05, 0, 0]); box(3.9, .35, .42, steel, [-.25, 0, -1.99]); 
  // 夹住门的框和两根锁销
  for (const z of [-2.32, 2.32]) box(1.1, 2.3, .18, z > 0 ? mat.pfa : steel, [-2.75, 0, z], { pass: z > 0 ? 1 : 0 }); for (const z of [-1.65, 1.65]) { box(.5, .4, .7, steel, [-3.1, 1.12, z], { n: 'yoke' }); box(.5, .4, .7, steel, [-3.1, -1.12, z], { n: 'yoke' }); cyl(.14, 2.1, mat.plate, [-3.1, 2.42, z], { d: 'pin', s: 24 }); cyl(.17, .1, mat.dark, [-3.1, 3.5, z], { d: 'pin', s: 24 }); cyl(.17, .1, mat.dark, [-3.1, 1.38, z], { d: 'pin', s: 24 }); }
  const P = mv.pinG = grp(); for (const z of [-1.65, 1.65]) cyl(.13, 1.8, mat.cu, [-3.1, .02, z], { to: P, d: 'pin', n: 'pin', s: 24 }); for (const [k, x, y, z] of [['X_LK1', -3.1, -1.4, 1.65], ['X_LK2', -3.1, -1.4, -1.65], ['X_UL', -2.92, 3.2, 1.65]]) { box(.16, .16, .16, mat.black, [x, y, z], { d: 'pin' }); led(k, [x, y, z + .1], null, .04); }
  // 托盘和门：一个整体，往左退
  const G = mv.tray = grp(), trayM = std('#dfe4e8', .7, .4); box(.62, 1.25, 4.2, steel, [-2.56, 0, 0], { to: G, d: 'tray', n: 'door' }); box(.05, .3, 3.6, mat.black, [-2.235, 0, 0], { to: G, d: 'tray', n: 'seal', sharp: 1 }); box(3.75, .07, 3.45, trayM, [-.36, -.1, 0], { to: G, d: 'tray', n: 'plate' }); box(.16, .86, .5, mat.dark, [-2.5, -1.06, 0], { to: G, d: 'tray', n: 'arm' }); box(.6, .16, .6, mat.blue, [-2.5, -1.5, 0], { to: G, d: 'tray', n: 'arm' });
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; cyl(.05, .07, mat.black, [-.3 + 1.3 * Math.cos(a), -.035, 1.3 * Math.sin(a)], { to: G, s: 12 }); } mv.wafer = cyl(1.5, .025, mat.si, [-.3, .015, 0], { to: G, s: 64 }); mv.wet = cyl(1.48, .03, new T.MeshStandardMaterial({ color: '#12936a', transparent: true, opacity: .6, roughness: .05, depthWrite: false }), [-.3, .045, 0], { to: G, s: 64, pass: 1 });
  box(5.2, .2, .34, mat.plate, [-4.7, -1.72, 0], { d: 'tray' }); for (const x of [-7.1, -2.3]) box(.2, 2.95, .4, mat.steel, [x, -3.2, 0]); for (const [k, x] of [['X_DR', -2.5], ['X_OUT', -6.6]]) { box(.2, .12, .12, mat.black, [x, -1.72, .24], { d: 'tray' }); led(k, [x, -1.72, .32], null, .045); }
  cyl(.05, 3.3, mat.steel, [-5.4, -2.95, 1.2], { d: 'waf', s: 12 }); box(.2, .24, .2, mat.black, [-5.4, -1.2, 1.2], { d: 'waf' }); led('X_WET', [-5.4, -1.2, 1.32], null, .045);
  mv.fluid = new T.MeshStandardMaterial({ color: '#5f7fd0', transparent: true, opacity: .2, depthWrite: false, roughness: .2 }); mv.cav = add(new T.BoxGeometry(3.86, .33, 3.94), mv.fluid, [-.24, 0, .2], { pass: 1 });
  // 加热棒：从前面插进下半块；温度计、压力表
  for (const x of [-1.5, -.6, .3, 1.2, 2]) { cyl(.11, .22, mat.red, [x, -.52, 2.3], { d: 'heat', r: [Math.PI / 2, 0, 0], s: 20 }); cyl(.03, .3, mat.black, [x, -.52, 2.54], { d: 'heat', r: [Math.PI / 2, 0, 0], s: 8 }); }
  for (const [id, x] of [['pa', 1.4], ['pb', 2.05]]) { cyl(.05, .5, mat.steel, [x, 1.1, -.6], { d: id, s: 12 }); cyl(.27, .14, mat.steel, [x, 1.55, -.6], { d: id, r: [Math.PI / 2, 0, 0], s: 36 }); cyl(.23, .02, mat.white, [x, 1.55, -.525], { d: id, r: [Math.PI / 2, 0, 0], s: 36 }); const n = mv[id + 'N'] = grp([x, 1.55, -.51]); box(.02, .18, .01, mat.red, [0, .07, 0], { to: n, sharp: 1 }); }
  for (const [id, z] of [['ta', .5], ['tb', 1.2]]) { cyl(.05, .5, mat.steel, [2.6, 0, z], { d: id, r: [0, 0, Math.PI / 2], s: 12 }); box(.2, .26, .26, mat.white, [2.92, 0, z], { d: id }); } cyl(.05, .3, mat.steel, [-1.5, .98, -.6], { d: 'tw', s: 12 }); box(.26, .2, .26, mat.white, [-1.5, 1.2, -.6], { d: 'tw' });
  // 高压管：排气往下，进气从右边来
  const Z = 1, hv = (id, p, vert = 1) => { box(.42, .42, .42, steel, p, { d: id }); const q = vert ? [p[0] + .34, p[1], p[2]] : [p[0], p[1] + .34, p[2]]; cyl(.17, .36, mat.blue, q, { d: id, r: vert ? [0, 0, Math.PI / 2] : undefined, s: 24 }); return q; };
  pipe('out', [[-1.3, -.97, Z], [-1.3, -1.5, Z]], .07); pipe('ex', [[-1.3, -1.5, Z], [-1.3, -4.66, Z]], .07); hv('ex', [-1.3, -2.1, Z]); led('X_EX', [-1.3, -2.1, Z + .23], null, .045); const pos = (id, p) => { hv(id, p); box(.3, .36, .34, mat.dark, [p[0] + .66, p[1], p[2]], { d: id }); box(.18, .12, .02, mat.black, [p[0] + .66, p[1] + .05, p[2] + .18], { d: id }); }; pos('bp', [-1.3, -3.2, Z]);
  pipe('sv', [[-1.3, -1.42, Z], [-.35, -1.42, Z], [-.35, -4.66, Z]], .045); hv('sv', [-.35, -2.6, Z]);
  pipe('low', [[4.6, -2.9, Z], [.75, -2.9, Z], [.75, -.97, Z]], .06); hv('low', [.75, -1.8, Z]); led('X_LOW', [.75, -1.8, Z + .23], null, .045); pipe('side', [[4.6, -2.9, Z], [4.6, -.0, Z], [4.6, 0, -.4], [2.4, 0, -.4]], .06); hv('side', [3.7, 0, -.4], 0); led('X_SIDE', [3.7, 0, -.17], null, .045);
  pipe('feed', [[6.9, -3.7, Z], [4.6, -3.7, Z], [4.6, -2.9, Z]], .06); cyl(.55, 2.7, std('#7d93b8', .3, .4), [7.3, -2.95, Z - .3], { s: 36 }); cyl(.3, .3, mat.steel, [7.3, -1.45, Z - .3], { r2: .12, s: 24 }); box(.5, .5, .5, mat.dark, [6.3, -3.7, Z], { d: 'pump' }); cyl(.3, .7, mat.blue, [6.3, -3.1, Z], { d: 'pump', s: 28 }); cyl(.32, .12, mat.dark, [6.3, -2.7, Z], { d: 'pump', s: 28 }); hv('vin', [5.3, -3.7, Z], 0); box(.34, .34, .34, mat.dark, [5.3, -3.05, Z], { d: 'vin' }); box(.36, .46, .4, mat.white, [4.6, -2.35, Z], { d: 'fin' }).position.y = -1.75; box(.24, .14, .02, mat.black, [4.6, -1.68, Z + .21], { d: 'fin' });
  pipe('relief', [[.6, .88, -1.2], [.6, 3.3, -1.2]], .06); box(.34, .34, .34, steel, [.6, 1.5, -1.2], { d: 'relief' }); cyl(.15, .5, mat.cu, [.95, 1.5, -1.2], { d: 'relief', r: [0, 0, Math.PI / 2], s: 24 });
  box(.24, .3, .2, mat.white, [3.4, -4.4, 2.3], { d: 'gas' }); led('X_GAS', [3.4, -4.34, 2.42], null, .045); box(1.5, 1.5, .5, mat.plate, [4.4, 2.4, -1.6], { d: 'fan' }); cyl(.6, .06, mat.dark, [4.4, 2.4, -1.34], { d: 'fan', r: [Math.PI / 2, 0, 0], s: 40 }); const R = mv.rotor = grp([4.4, 2.4, -1.28]); for (let i = 0; i < 6; i++) { const g = grp(null, R); g.rotation.z = i * Math.PI / 3; box(.16, .5, .03, mat.white, [0, .29, 0], { to: g, d: 'fan', sharp: 1 }); }
  box(.16, 7.2, .16, mat.steel, [4.4, -1.1, -1.95]);
  // 电气箱
  const EX = 9, EZ = -1.5, F = EZ + .05; box(4.3, 6.7, .1, mat.white, [EX + 1.9, -1.25, EZ]); for (const x of [EX - .3, EX + 4.1]) box(.12, 6.9, .6, mat.plate, [x, -1.3, EZ + .2]); rack(EX, F, 1.35);
  box(.6, .8, .45, mat.steel, [EX + .3, -1.4, F + .22], { d: 'psu' }); led('X_PWR', [EX + .45, -1.15, F + .46], null, .04); Object.assign(mv.load, { KM1: [EX + 1.2, -1.4, F + .45], KM2: [EX + 1.8, -1.4, F + .45], KA1: [EX + 2.35, -1.4, F + .45] }); for (const [d, x] of [['heat', 1.2], ['pump', 1.8]]) box(.45, .6, .42, mat.dark, [EX + x, -1.4, F + .2], { d }); box(.3, .5, .36, mat.blue, [EX + 2.35, -1.4, F + .2], { d: 'fan' });
  // 安全继电器两级、复位和恢复按钮、交接插头
  for (const [x, w] of [[2.95, .34], [3.33, .3], [3.7, .26]]) box(w, .7, .4, mat.yellow, [EX + x, -1.4, F + .2], { d: 'relay' }); led('X_SAF', [EX + 2.95, -1.2, F + .41], null, .04); led('Y_HB', [EX + 3.7, -1.2, F + .41], null, .04); mv.load.看门狗 = [EX + 3.7, -1.4, F + .45];
  for (const [id, x, m, k] of [['rst', 1.1, mat.blue, 'X_RST'], ['go', 1.9, mat.green, 'X_GO']]) { cyl(.15, .16, m, [EX + x, 1.65, F + .12], { d: id, r: [Math.PI / 2, 0, 0], s: 28 }); led(k, [EX + x + .34, 1.65, F + .03], null, .04); } plug(EX + 1.4, -3.9, F);
  // 压缩空气进来的管子和气压开关
  cyl(.05, 1.5, mat.plate, [EX + .3, -3.75, F + .2], { s: 12 }); cyl(.12, .2, mat.dark, [EX + .3, -2.95, F + .2], { s: 20 }); box(.26, .3, .26, mat.black, [EX + .3, -2.68, F + .2], { d: 'air' }); led('X_AIR', [EX + .3, -2.66, F + .34], null, .04);
  void pipesM; void root; return K;
}
export function poseDry(m, q, F, a) {
  const { mv } = m, x = q.r.x; mv.tray.position.x = OUTX * (1 - x.door); mv.pinG.position.y = PINUP * (1 - x.pin); mv.rotor.rotation.z = q.r.t * (q.coil('Y_FAN') || !q.live ? 9 : 3); mv.wet.visible = x.liq > .3; mv.wet.scale.y = Math.max(.2, x.liq / 20); mv.fluid.opacity = x.door > .97 ? .04 + .5 * Math.min(1, x.p / 16) : 0; mv.cav.visible = x.door > .97; for (const [k, t] of [['paN', 'P_A'], ['pbN', 'P_B']]) mv[k].rotation.z = 2.2 - 4.4 * Math.min(1, q.val(t) / 25);
  for (const k in m.pipesM) { const c = F[k], p = m.pipesM[k]; p.color.set(c || '#dfe6ea'); p.emissive.set(c || '#000'); p.emissiveIntensity = c ? .35 : 0; } void a;
}
export const DRY3 = { build: buildDry, pose: poseDry, home: { p: [2.6, 5, 25], t: [2.6, -.9, 0] }, core: [[-4.6, -4.7, -2.2], [5.4, 3.6, 2.4]], low: (c) => c.y < -1.3 && Math.abs(c.x) < 3.5, dir: {} };
