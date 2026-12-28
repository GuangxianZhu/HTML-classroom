// 包、托盘和七样东西。每个零件一份网格，三维画面和 X 光引擎用的是同一份
// 包的坐标：原点在包底正中，x 沿皮带、y 向上、z 朝观众，米
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MK } from './core.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ITEMS = [
  { id: 'bottle', t: '水瓶', x: '里面是水，所以是橙色' }, { id: 'umbrella', t: '折叠伞', x: '钢骨架是蓝的，伞布几乎看不见' }, { id: 'scissors', t: '剪刀', x: '刀片是钢，蓝得发黑；把手是塑料，淡橙色' }, { id: 'bank', t: '充电宝', x: '电芯里有铜、铝和钴，比纯塑料深得多' }, { id: 'apple', t: '苹果', x: '大部分是水，中间厚所以颜色深' }, { id: 'keys', t: '钥匙', x: '黄铜很能挡光，薄薄一片也很深' }, { id: 'laptop', t: '笔记本电脑', x: '铝壳、电池、电路板叠在一起，一大片都暗' }, { id: 'bag', t: '背包', x: '布很薄，几乎透明，只看得见拉链' }, { id: 'tray', t: '托盘', x: '一层塑料，淡淡的橙色' } ];
export const IX = Object.fromEntries(ITEMS.map((q, i) => [q.id, i]));
const box = (x, y, z, r = 0) => r ? new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2.01, y / 2.01, z / 2.01)) : new THREE.BoxGeometry(x, y, z);
const cyl = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const lathe = (p, n = 40) => new THREE.LatheGeometry([[0, p[0][1]], ...p, [0, p[p.length - 1][1]]].map(([r, y]) => new THREE.Vector2(r, y)), n);
/** 胖圆角的“枕头”形：把球面推到 |x/a|^n + |y/b|^n + |z/c|^n = 1 上 */
export const pillow = (a, b, c, n = 4, nx = 44, ny = 28) => { const g = new THREE.SphereGeometry(1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = (Math.abs(x / a) ** n + Math.abs(y / b) ** n + Math.abs(z / c) ** n) ** (-1 / n); p.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); return g; };
const ext = (s, d, bevel = 0) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 }).rotateX(-Math.PI / 2);   // 平放：形状的 y 变成 -z
const shape = (p) => { const s = new THREE.Shape(); p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
export const BAG = { a: .23, b: .085, c: .165, y: .086 }, TRAY = { x: .46, z: .35, h: .085, t: .004 };

/** 返回 { id: [{ g 网格, m X 光材料, look 外观, k 密度倍数（负的 = 挖空）, hide }] }，坐标都在各自的“家”里 */
export function makeParts() {
  const O = {}, add = (id, g, m, look, o = {}) => { (O[id] ||= []).push({ g, m, look, ...o }); };
  { // 水瓶：躺着，瓶口朝 +x
    const pf = (d) => [[.029 - d, .001 + d], [.033 - d, .008 + d], [.033 - d, .05], [.0315 - d, .055], [.033 - d, .06], [.033 - d, .09], [.0315 - d, .095], [.033 - d, .10], [.033 - d, .135], [.03 - d, .15], [.016 - d, .175], [.0125 - d, .18], [.0125 - d, .197 - d]], T = (g) => g.rotateZ(-Math.PI / 2).translate(-.197, .070, -.095);
    add('bottle', T(lathe(pf(0))), 'pet', 'bottle'); add('bottle', T(lathe(pf(.0006))), 'pet', null, { k: -1 }); add('bottle', T(lathe(pf(.0007))), 'water', 'water');
    add('bottle', T(cyl(.0152, .017, 30).translate(0, .2, 0)), 'pe', 'cap', { k: .7 }); add('bottle', T(new THREE.LatheGeometry([[.0332, .062], [.0334, .062], [.0334, .088], [.0332, .088], [.0332, .062]].map((q) => new THREE.Vector2(...q)), 40)), 'pe', 'label');
  }
  { // 折叠伞：躺着，手柄朝 -x
    const T = (g) => g.rotateZ(-Math.PI / 2).translate(-.2, .062, .108);
    add('umbrella', T(lathe([[.012, 0], [.0155, .004], [.0165, .03], [.013, .05]])), 'pe', 'black'); add('umbrella', T(lathe([[.017, .052], [.0245, .07], [.0255, .13], [.0235, .2], [.014, .235], [.005, .238]])), 'pe', 'umb', { k: .38 });
    add('umbrella', T(cyl(.0042, .2, 16).translate(0, .15, 0)), 'fe', null, { k: .42 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2; add('umbrella', T(cyl(.0013, .165, 6).translate(Math.cos(a) * .013, .145, Math.sin(a) * .013)), 'fe', null); } add('umbrella', T(cyl(.0062, .012, 16).translate(0, .222, 0)), 'fe', null); add('umbrella', T(cyl(.0045, .014, 14).translate(0, .244, 0)), 'al', 'steel');
    add('umbrella', T(new THREE.TorusGeometry(.0256, .0016, 8, 40).rotateX(Math.PI / 2).translate(0, .15, 0)), 'pe', 'black');
  }
  { // 剪刀：两片，绕铆钉张开一点
    const T = (g, s, y) => g.rotateY(s * .13).translate(0, y, 0).rotateY(.16).translate(-.088, .058, .004);
    for (const s of [1, -1]) {
      const bl = shape([[-.052, s * -.007], [-.02, s * -.0065], [-.004, s * -.006], [.012, s * -.0068], [.055, s * -.0045], [.088, s * .0032], [.012, s * .0058], [-.012, s * .0055], [-.05, s * -.001]].map(([x, y]) => [x, -y]));
      add('scissors', T(ext(bl, .0017), s, s > 0 ? .0001 : -.0017), 'fe', 'blade');
      const ring = new THREE.Shape(); ring.absellipse(-.071, s * -.0175, .0265, .0165, 0, Math.PI * 2, false, s * -.12); const hole = new THREE.Path(); hole.absellipse(-.071, s * -.0175, .0185, .0092, 0, Math.PI * 2, true, s * -.12); ring.holes.push(hole);
      add('scissors', T(ext(ring, .006, .0014), s, -.003), 'pe', 'red', { k: 1.05 });
    }
    add('scissors', T(cyl(.0042, .0062, 20), 0, 0), 'fe', 'steel');
  }
  { // 充电宝
    const T = (g) => g.translate(.076, .056, .012); add('bank', T(box(.136, .023, .068, .009)), 'pe', 'bank', { k: 1.1 }); add('bank', T(box(.132, .019, .064, .007)), 'pe', null, { k: -1.1 });
    add('bank', T(box(.1, .015, .057, .003).translate(-.011, 0, 0)), 'cell', null); add('bank', T(box(.018, .0016, .056).translate(.053, -.003, 0)), 'glass', null); for (const z of [-.015, .012]) add('bank', T(box(.013, .006, .0135).translate(.0615, 0, z)), 'fe', 'steel', { k: .4 }); add('bank', T(cyl(.0045, .005, 16).translate(.052, 0, -.002)), 'cu', null);
  }
  { // 苹果
    const T = (g) => g.rotateX(.35).translate(.146, .073, -.088); add('apple', T(lathe([[.004, -.03], [.013, -.034], [.024, -.028], [.034, -.01], [.0375, .008], [.034, .024], [.023, .0325], [.011, .0315], [.004, .025]], 44)), 'water', 'apple', { k: .84 }); add('apple', T(cyl(.0014, .02, 8).rotateZ(.2).translate(.002, .034, 0)), 'pe', 'stem');
  }
  { // 钥匙：一个圈三把
    const T = (g) => g.translate(.171, .05, .088); add('keys', T(new THREE.TorusGeometry(.0135, .0011, 8, 48).rotateX(Math.PI / 2)), 'fe', 'steel');
    [[2.75, 1], [3.5, .92], [4.35, .8]].forEach(([a, s], i) => { const k = new THREE.Shape(); k.moveTo(.009, .0035); k.absarc(0, 0, .0105, .34, Math.PI * 2 - .34, false); [[.013, -.0035], [.036, -.0035], [.0395, 0], [.037, .0016], [.034, .0004], [.031, .0032], [.028, .001], [.025, .0033], [.022, .0012], [.019, .0035]].forEach(([x, y]) => k.lineTo(x, y)); const h = new THREE.Path(); h.absarc(-.0055, 0, .0027, 0, Math.PI * 2, true); k.holes.push(h); add('keys', T(ext(k, .0021).scale(s, 1, s).translate(.019, 0, 0).rotateY(a).translate(0, -.003 + i * .0026, 0)), 'cu', i === 1 ? 'steel' : 'brass'); });
  }
  { // 笔记本电脑（合着）。原点在底面正中，轴在 -z 边
    const b = (x, y, z, X, Y, Z, m, look, o) => add('laptop', box(x, y, z, o?.r).translate(X, Y, Z), m, look, o); b(.312, .012, .218, 0, .006, 0, 'al', 'alu', { r: .004 }); b(.3095, .0098, .2155, 0, .006, 0, 'al', null, { k: -1 }); b(.312, .0055, .218, 0, .0152, 0, 'al', 'alu', { r: .0026 }); b(.309, .0038, .215, 0, .0152, 0, 'al', null, { k: -1 });
    b(.292, .0024, .19, 0, .0148, .004, 'glass', null, { k: .8 }); for (const x of [-.09, 0, .09]) b(.082, .0055, .074, x, .0052, .058, 'cell'); b(.2, .0014, .078, -.02, .0052, -.046, 'glass'); b(.27, .0005, .1, 0, .0104, -.036, 'fe'); b(.016, .0016, .016, -.02, .0068, -.05, 'cu'); b(.012, .0014, .012, .02, .0068, -.03, 'cu');
    add('laptop', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.02, .0085, -.05), V(.03, .0085, -.056), V(.075, .0085, -.075), V(.115, .0085, -.09)]), 24, .0016, 8, false), 'cu', null, { caps: 1 }); add('laptop', cyl(.024, .005, 30).translate(.108, .006, -.052), 'al', null, { k: .5 }); for (const x of [-.11, .11]) b(.03, .006, .008, x, .0075, -.104, 'fe'); for (const x of [-.13, .13]) b(.012, .004, .02, x, .005, .02, 'cu', null, { k: .3 });
  }
  { // 背包：平躺，背板朝下，外袋朝上
    const { a, b, c, y } = BAG, w = .0016; add('bag', pillow(a, b, c).translate(0, y, 0), 'pe', null, { k: .8, shell: 1 }); add('bag', pillow(a - w, b - w, c - w).translate(0, y, 0), 'pe', null, { k: -.8 });
    const loop = []; for (let i = 0; i < 72; i++) { const t = i / 72 * Math.PI * 2, C = Math.cos(t), S = Math.sin(t), r = (Math.abs(C / a) ** 4 + Math.abs(S / c) ** 4) ** -.25; loop.push(V(C * r * 1.002, y + .012, S * r * 1.002)); } add('bag', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 160, .002, 6, true), 'cu', 'zip', { k: .1 });
    for (const z of [-.07, .07]) { add('bag', box(.024, .005, .03, .002).translate(.19, .012, z), 'pe', 'black', { k: 1.1 }); } add('bag', box(.006, .003, .02, .001).translate(-.05, y + .014, c + .004), 'cu', 'steel');
  }
  { // 托盘
    const { x, z, h, t } = TRAY; add('tray', box(x, t, z).translate(0, t / 2, 0), 'pe', 'tray'); for (const s of [1, -1]) { add('tray', box(x, h - t, t).translate(0, (h + t) / 2, s * (z - t) / 2), 'pe', 'tray'); add('tray', box(t, h - t, z - t * 2).translate(s * (x - t) / 2, (h + t) / 2, 0), 'pe', 'tray'); add('tray', box(x + .016, .004, .01).translate(0, h + .002, s * z / 2), 'pe', 'tray'); add('tray', box(.01, .004, z - .01).translate(s * x / 2, h + .002, 0), 'pe', 'tray'); }
  }
  for (const L of Object.values(O)) for (const p of L) if (p.caps) p.g = capTube(p.g, 8); return O;
}
function capTube(g, n) { const p = g.toNonIndexed().attributes.position.array, q = g.attributes.position, r = q.count / (n + 1), out = [...p], at = (i, j) => [q.getX(i * (n + 1) + j), q.getY(i * (n + 1) + j), q.getZ(i * (n + 1) + j)]; for (const [i, f] of [[0, 1], [r - 1, 0]]) for (let j = 1; j < n - 1; j++) { const t = [at(i, 0), at(i, j), at(i, j + 1)]; if (!f) t.reverse(); out.push(...t.flat()); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); o.computeVertexNormals(); return o; }
/** 给引擎的三角形；M = 世界矩阵 */
export const flat = (g) => { const h = g.index ? g.toNonIndexed() : g; return new Float32Array(h.attributes.position.array); };
export function place(P, id, M) { const e = M.elements; return P[id].map((p) => { p.f ||= flat(p.g); const s = p.f, o = new Float32Array(s.length); for (let i = 0; i < s.length; i += 3) { const x = s[i], y = s[i + 1], z = s[i + 2]; o[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } return { pos: o, mat: MK.indexOf(p.m), k: p.k ?? 1, item: IX[id] }; }); }
export const INBAG = ['bottle', 'umbrella', 'scissors', 'bank', 'apple', 'keys'];
export const lapInBag = () => new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, .016, -.015);   // 贴着背板放，压在所有东西下面
