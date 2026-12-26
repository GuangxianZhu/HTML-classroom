// 整台机床：单位 mm，x 向右、y 向上、z 朝操作者。工件零点 = (0, TOP, 0)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, TOOLS, IMP, blade, hub, spanH } from './core.js';
import { KEYS, SOFT, LEN, SETTER, TOPZ } from './hmi.js';

export const TOP = 1020;           // 毛坯顶面离地高度
const V = THREE.Vector3;
export function buildMachine() {
  const root = new THREE.Group(); root.scale.setScalar(.001);
  const mat = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  const m = {
    cast: mat(0x5f7f86, .15, .55), castD: mat(0x46606a, .15, .6), steel: mat(0xc3c9ce, .9, .28), steelD: mat(0x7d868d, .85, .4), ground: mat(0xe2e6e9, .95, .16),
    black: mat(0x23272b, .3, .5), motor: mat(0x2b2f35, .35, .45), red: mat(0xb23a2c, .2, .5), brass: mat(0xc79a45, .9, .3), rubber: mat(0x1b1d1f, 0, .85), orange: mat(0xd9762b, .1, .5),
    paint: mat(0xe6e8e6, .05, .45), paintD: mat(0x3d474e, .1, .5), glass: mat(0x9fc4cf, .1, .08, { transparent: true, opacity: .22, depthWrite: false }), jaw: mat(0x8c949a, .85, .35), carbide: mat(0x4a4d52, .8, .3), gold: mat(0xd2a742, .85, .3),
    yellow: mat(0xe0b020, 0, .5), alu: mat(0xd3d8dc, .75, .34), skin: mat(0xc99b7c, 0, .7), cloth: mat(0x2f5f8f, 0, .8), pants: mat(0x30353c, 0, .85), heat: mat(0x5f7f86, .15, .55), heatD: mat(0x46606a, .15, .6), led: mat(0x2a7d4f, 0, .4, { emissive: 0x30d070, emissiveIntensity: .7 }),
  };
  const groups = {};
  const G = (name, parent = root, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); groups[name] = g; return g; };
  const add = (p, geo, mt, x = 0, y = 0, z = 0, part) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (part) o.userData.part = part; p.add(o); return o; };
  const box = (p, w, h, d, mt, x, y, z, part, b = 6) => add(p, bevel(w, h, d, b), mt, x, y, z, part);
  const cyl = (p, r, h, mt, x, y, z, ax = 'y', part, r2 = r) => { const o = add(p, new THREE.CylinderGeometry(r2, r, h, 40), mt, x, y, z, part); if (ax === 'x') o.rotation.z = -Math.PI / 2; if (ax === 'z') o.rotation.x = Math.PI / 2; return o; };
  const bolts = (p, list, r, h, ax) => { const g = new THREE.CylinderGeometry(r, r, h, 14); if (ax === 'z') g.rotateX(Math.PI / 2); const o = new THREE.InstancedMesh(g, m.black, list.length), q = new THREE.Matrix4(); list.forEach((v, i) => o.setMatrixAt(i, q.makeTranslation(...v))); p.add(o); return o; };

  // ---------- 床身 ----------
  const bed = G('bed');
  box(bed, 760, 330, 1560, m.cast, 0, 335, -300, 'bed', 24);
  box(bed, 900, 90, 1640, m.castD, 0, 135, -300, 'bed', 16);
  for (const s of [-1, 1]) {
    box(bed, 130, 60, 1010, m.cast, s * 290, 525, 0, 'bed', 8);
    for (const z of [-950, -300, 380]) { cyl(bed, 55, 30, m.black, s * 380, 15, z); cyl(bed, 20, 70, m.steelD, s * 380, 60, z); }
    for (let i = 0; i < 5; i++) box(bed, 26, 250, 34, m.castD, s * 388, 340, -900 + i * 290, 'bed', 6);
  }
  // ---------- 导轨、滑块 ----------
  const rail = (p, len, ax, x, y, z) => {
    const s = new THREE.Shape([[-22, 0], [22, 0], [22, 12], [15, 20], [15, 28], [22, 34], [22, 44], [-22, 44], [-22, 34], [-15, 28], [-15, 20], [-22, 12]].map((q) => new THREE.Vector2(...q)));
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2);
    if (ax === 'x') g.rotateY(Math.PI / 2); if (ax === 'v') g.rotateX(Math.PI / 2);
    add(p, g, m.ground, x, y, z, 'rail'); const L = [];
    for (let i = -len / 2 + 30; i < len / 2; i += 80) L.push(ax === 'x' ? [x + i, y + 44, z] : ax === 'v' ? [x, y + i, z + 44] : [x, y + 44, z + i]);
    return bolts(p, L, 8, 3, ax === 'v' ? 'z' : 'y');
  };
  const block = (p, ax, x, y, z) => {
    box(p, ...(ax === 'x' ? [130, 40, 100] : ax === 'v' ? [100, 130, 40] : [100, 40, 130]), m.steelD, x, y, z, 'rail', 5);
    for (const s of [-69, 69]) ax === 'x' ? box(p, 8, 36, 92, m.red, x + s, y, z, 'rail', 2) : ax === 'v' ? box(p, 92, 8, 36, m.red, x, y + s, z, 'rail', 2) : box(p, 92, 36, 8, m.red, x, y, z + s, 'rail', 2);
  };
  for (const s of [-1, 1]) rail(bed, 980, 'z', s * 290, 555, 0);
  // ---------- 丝杠：真的螺旋槽。画出来的螺距放大一倍，看得清 ----------
  const screwGeo = (len, r = 18, lead = M.lead * 2) => {
    const nA = 28, nL = Math.round(len / 2.5), pos = [], idx = [];
    for (let i = 0; i <= nL; i++) for (let j = 0; j <= nA; j++) {
      const z = i / nL * len - len / 2, a = j / nA * Math.PI * 2, ph = ((z / lead - a / Math.PI / 2) % 1 + 1) % 1, q = Math.abs(ph - .5) * 2, R = r - 4.5 * Math.sqrt(Math.max(0, 1 - (q / .62) ** 2));
      pos.push(R * Math.cos(a), R * Math.sin(a), z);
    }
    for (let i = 0; i < nL; i++) for (let j = 0; j < nA; j++) { const a = i * (nA + 1) + j, b = a + nA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    return mesh(pos, idx);
  };
  const screwSet = (p, name, ax, len, x, y, z) => {
    const g = G(name, p, x, y, z); if (ax === 'x') g.rotation.y = Math.PI / 2; if (ax === 'y') g.rotation.x = -Math.PI / 2;
    const spin = G(name + 'Spin', g), e = len / 2;
    add(spin, screwGeo(len), m.ground, 0, 0, 0, 'screw'); cyl(spin, 13, 130, m.steel, 0, 0, e + 60, 'z', 'screw');
    cyl(spin, 34, 50, m.alu, 0, 0, e + 105, 'z', 'motor'); box(spin, 12, 12, 52, m.red, 0, 33, e + 105, 'motor', 2);
    box(g, 110, 90, 46, m.castD, 0, 0, e + 40, 'screw', 6); box(g, 90, 80, 40, m.castD, 0, 0, -e - 20, 'screw', 6);
    box(g, 130, 130, 190, m.motor, 0, 0, e + 235, 'motor', 14); box(g, 112, 112, 60, m.black, 0, 0, e + 355, 'motor', 10); cyl(g, 16, 60, m.black, 0, 80, e + 300, 'y', 'motor');
    return spin;
  };
  screwSet(bed, 'yScrew', 'z', 760, 0, 590, -50);
  // ---------- 滑鞍（前后走）→ 工作台（左右走）----------
  const saddle = G('saddle');
  box(saddle, 820, 86, 420, m.cast, 0, 688, 0, 'saddle', 12);
  for (const s of [-1, 1]) for (const t of [-1, 1]) block(saddle, 'z', s * 290, 622, t * 135);
  cyl(saddle, 42, 110, m.brass, 0, 590, 0, 'z', 'screw'); box(saddle, 110, 40, 90, m.castD, 0, 636, 0, 'saddle', 5);
  for (const s of [-1, 1]) { box(saddle, 1190, 26, 60, m.cast, 0, 718, s * 150, 'saddle', 4); rail(saddle, 1180, 'x', 0, 731, s * 150); }
  screwSet(saddle, 'xScrew', 'x', 1010, 0, 772, 0);
  const table = G('table', saddle), tw = 420, th = 78, pts = [[-tw / 2, 0], [tw / 2, 0], [tw / 2, th]];
  for (const c of [140, 70, 0, -70, -140]) pts.push([c + 9, th], [c + 9, th - 18], [c + 16, th - 18], [c + 16, th - 32], [c - 16, th - 32], [c - 16, th - 18], [c - 9, th - 18], [c - 9, th]);
  pts.push([-tw / 2, th]);
  const tg = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))), { depth: 900, bevelEnabled: false }); tg.translate(0, 0, -450); tg.rotateY(Math.PI / 2);
  add(table, tg, m.steelD, 0, 818, 0, 'table');
  for (const s of [-1, 1]) for (const t of [-1, 1]) block(table, 'x', s * 270, 797, t * 150);
  cyl(table, 40, 120, m.brass, 0, 772, 0, 'x', 'screw');
  // ---------- 虎钳 ----------
  const vise = G('vise', table), J = M.jaw, hd = M.stock.d / 2;
  box(vise, 190, 44, 400, m.jaw, 0, 918, 20, 'vise', 6);
  for (const s of [-1, 1]) box(vise, J.w, 56, J.t, m.jaw, 0, TOP + J.top - 28, s * (hd + J.t / 2), 'vise', 3);
  box(vise, 150, 48, 60, m.castD, 0, 962, -hd - J.t - 32, 'vise', 5); box(vise, 150, 48, 46, m.castD, 0, 962, hd + J.t + 24, 'vise', 5);
  cyl(vise, 14, 120, m.steel, 0, 955, hd + J.t + 100, 'z', 'vise'); box(vise, 130, 34, hd * 2 - 4, m.jaw, 0, TOP - M.stock.h - 18, 0, 'vise', 2);
  // ---------- 立柱：分段的箱体，能弯 ----------
  const col = G('column');
  const cb = (w, h, d, mt, x, y, z, part, sy = 14) => add(col, new THREE.BoxGeometry(w, h, d, 6, sy, 6), mt, x, y, z, part);
  cb(560, 260, 520, m.cast, 0, 610, -790, 'column', 4); cb(520, 1310, 420, m.cast, 0, 1395, -760, 'column', 24);
  for (const s of [-1, 1]) { cb(110, 1310, 60, m.cast, s * 190, 1395, -535, 'column', 24); for (let i = 0; i < 5; i++) cb(14, 170, 250, m.castD, s * 262, 850 + i * 240, -760, 'column', 4); }
  for (const s of [-1, 1]) rail(col, 1220, 'v', s * 190, 1430, -505);
  screwSet(col, 'zScrew', 'y', 960, 0, 1420, -470);
  // ---------- 主轴箱（上下走）：group 的 y = 主轴端面离地高度 ----------
  const head = G('head');
  box(head, 330, 400, 390, m.heat, 0, 320, -115, 'head', 22); box(head, 300, 300, 110, m.heat, 0, 320, -345, 'head', 10);
  box(head, 460, 500, 26, m.castD, 0, 320, -404, 'head', 6);
  for (const s of [-1, 1]) for (const t of [150, 490]) block(head, 'v', s * 190, t, -438);
  cyl(head, 42, 110, m.brass, 0, 320, -470, 'y', 'screw');
  cyl(head, 90, 90, m.heatD, 0, 92, 0, 'y', 'spindle', 100); cyl(head, 78, 56, m.steel, 0, 34, 0, 'y', 'spindle', 88);
  box(head, 210, 260, 210, m.motor, 0, 650, -40, 'motor', 14); box(head, 180, 60, 180, m.black, 0, 810, -40, 'motor', 12);
  for (const s of [-1, 1]) { const c = Math.cos(s * .7), n = Math.sin(s * .7); add(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[120, 130], [134, 60], [106, 0], [66, -34]].map(([r, y]) => new V(r * c, y, r * n))), 24, 8, 10), s < 0 ? m.rubber : m.orange, 0, 0, 0, 'coolant'); }
  const nose = G('nose', head); cyl(nose, 60, 110, m.ground, 0, 55, 0, 'y', 'spindle'); for (const s of [-1, 1]) box(nose, 16, 10, 22, m.steelD, s * 48, -9, 0, 'spindle', 2);
  // ---------- 刀：y = 0 是主轴端面，刀尖在 -len ----------
  const holder = (g) => { cyl(g, 13, 62, m.steel, 0, 31, 0, 'y', 'tool', 13).geometry = new THREE.CylinderGeometry(12, 22, 62, 32); for (const [r, h, y] of [[31, 9, -5], [26, 6, -12], [31, 9, -19]]) cyl(g, r, h, m.steelD, 0, y, 0, 'y', 'tool'); };
  const toolGeo = (id) => {
    const T = TOOLS[id], g = new THREE.Group(), r = T.d / 2, c = (R, h, mt, y, r2) => cyl(g, R, h, mt, 0, y, 0, 'y', 'tool', r2); holder(g);
    if (id === 1) { c(24, 38, m.steelD, -42); c(r - 3, 28, m.black, -T.len + 16, 24); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; box(g, 9, 14, 5, m.gold, (r - 4.5) * Math.cos(a), -T.len + 7, (r - 4.5) * Math.sin(a), 'tool', 1).rotation.y = -a; } return g; }
    const fl = id === 3 ? 56 : 34, sh = T.len - 66; c(19, 44, m.steelD, -45, 24); c(r * .98, sh - fl + 6, m.carbide, -66 - (sh - fl) / 2);
    add(g, fluted(r, fl, id === 3 ? 2 : 4, id === 3), id === 3 ? m.gold : m.carbide, 0, -T.len, 0, 'tool'); return g;
  };
  const tools = {}; for (const id of [1, 2, 3]) { tools[id] = toolGeo(id); tools[id].visible = false; nose.add(tools[id]); }
  const five = (id) => {      // 五轴用的球头刀和探头
    const g = new THREE.Group(), L = LEN[id]; g.userData.len = L; holder(g);
    if (id === 'ball') { cyl(g, 9, 50, m.steelD, 0, -48, 0, 'y', 'tool', 22); cyl(g, IMP.toolR, 76, m.gold, 0, -L + IMP.toolR + 38, 0, 'y', 'tool'); add(g, new THREE.SphereGeometry(IMP.toolR, 20, 12), m.gold, 0, -L + IMP.toolR, 0, 'tool'); return g; }
    cyl(g, 20, 72, m.black, 0, -60, 0, 'y', 'tool', 22); cyl(g, 20.6, 8, m.led, 0, -82, 0, 'y', 'tool'); cyl(g, 6, 20, m.steel, 0, -106, 0, 'y', 'tool', 20); cyl(g, 1.2, L - 118, m.steel, 0, -116 - (L - 118) / 2, 0, 'y', 'tool'); add(g, new THREE.SphereGeometry(2, 16, 12), m.red, 0, -L + 2, 0, 'tool'); return g;
  };
  const ball = five('ball'), probe = five('probe'); for (const g of [ball, probe]) { nose.add(g); g.visible = false; }
  // ---------- 斗笠式刀库 ----------
  const magY = TOP + 330, RM = 230, NP = 12, mag = G('mag', root, 0, magY, 0), carousel = G('carousel', mag, -RM, 0, 0);
  cyl(carousel, 178, 20, m.alu, 0, -12, 0, 'y', 'mag'); cyl(carousel, 66, 90, m.motor, 0, 40, 0, 'y', 'mag'); box(mag, 116, 60, 560, m.castD, -RM, 114, -230, 'mag', 10);
  const pots = [];
  for (let i = 0; i < NP; i++) {
    const a = i / NP * Math.PI * 2, p = new THREE.Group(); p.position.set(RM * Math.cos(a), 0, RM * Math.sin(a)); p.rotation.y = -a; carousel.add(p);
    for (const s of [-1, 1]) box(p, 62, 6, 9, m.black, -24, -12, s * 31, 'mag', 2);
    const id = [1, 0, 3, 0, 2, 'ball', 1, 3, 0, 2, 'probe', 0][i], t = !id ? null : id > 0 ? toolGeo(id) : five(id); if (t) { t.traverse((o) => { o.userData.part = 'mag'; }); p.add(t); } pots.push({ p, id, t });
  }
  // ---------- 五轴摇篮 ----------
  const tr = G('trunnion', table), cradle = G('cradle', tr, 0, 1075, 0), rot = G('rot', cradle, 0, -60, 0); tr.visible = false;
  for (const s of [-1, 1]) {
    box(tr, 90, 150, 200, m.cast, s * 265, 980, 0, 'aaxis', 18); cyl(tr, 100, 88, m.cast, s * 265, 1075, 0, 'x', 'aaxis'); cyl(tr, 92, 40, m.castD, s * 325, 1075, 0, 'x', 'aaxis');
    cyl(cradle, 60, 40, m.steel, s * 206, 0, 0, 'x', 'aaxis'); box(cradle, 40, 150, 130, m.castD, s * 176, -50, 0, 'aaxis', 10);
  }
  box(tr, 640, 26, 240, m.steelD, 0, 909, 0, 'aaxis', 6); box(cradle, 380, 40, 150, m.castD, 0, -106, 0, 'aaxis', 10);
  cyl(rot, 100, 26, m.steel, 0, -13, 0, 'y', 'caxis'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(rot, 26, 2, 9, m.black, 84 * Math.cos(a), .4, -84 * Math.sin(a), 'caxis', .5).rotation.y = a; }
  const imp = G('impeller', rot); imp.add(...impeller(m.alu));
  const bolt = G('bolt', imp); cyl(bolt, 8.6, 3, m.steelD, 0, TOPZ - 12, 0, 'y', 'caxis'); cyl(bolt, 6.5, 8, m.black, 0, TOPZ - 6.5, 0, 'y', 'caxis').geometry = new THREE.CylinderGeometry(6.5, 6.5, 8, 6);
  // ---------- 对刀仪：立在桌子左头 ----------
  const st = G('setter', table, SETTER.x, 0, -SETTER.y); st.visible = false;
  box(st, 90, 16, 90, m.steelD, 0, 904, 0, 'setter', 4); cyl(st, 22, 92, m.cast, 0, 958, 0, 'y', 'setter', 18); cyl(st, 26, 34, m.black, 0, 1020, 0, 'y', 'setter'); cyl(st, 27, 5, m.led, 0, 1026, 0, 'y', 'setter'); cyl(st, 12, 23, m.ground, 0, SETTER.top - 11.5, 0, 'y', 'setter');
  // ---------- 外壳 ----------
  const enc = G('shell'), P = m.paint, D = m.paintD, sh = (w, h, d, mt, x, y, z, part = 'shell', b = 8) => box(enc, w, h, d, mt, x, y, z, part, b);
  sh(1980, 460, 40, D, 0, 350, 760); for (const s of [-1, 1]) { sh(40, 460, 1720, D, s * 970, 350, -120); sh(40, 1420, 1720, P, s * 970, 1290, -120); sh(420, 1420, 40, P, s * 780, 1290, 760); }
  sh(1140, 180, 40, P, 0, 1910, 760); sh(1140, 60, 40, P, 0, 610, 760); sh(1980, 30, 420, P, 0, 2010, 570);
  const doors = [-1, 1].map((s) => {
    const d = G('door' + s, enc, s * 285, 0, 718), f = (w, h, x, y) => box(d, w, h, 30, P, x, y, 0, 'door', 6);
    f(570, 150, 0, 715); f(570, 130, 0, 1755); f(90, 920, -240, 1240); f(90, 920, 240, 1240); add(d, new THREE.BoxGeometry(392, 910, 8), m.glass, 0, 1240, 0, 'door').castShadow = false;
    box(d, 24, 240, 34, m.black, -s * 246, 1200, 26, 'door', 8); return d;
  });
  const pn = G('panel', enc, 1120, 1330, 830); pn.rotation.y = -.35; box(pn, 400, 560, 100, D, 0, 0, 0, 'panel', 14);
  const screen = screenTex(); box(pn, 352, 200, 8, m.black, 0, 156, 51, 'panel', 3); const sm = add(pn, new THREE.PlaneGeometry(330, 181.5), new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false }), 0, 156, 56, 'panel'); sm.castShadow = false;
  // 键和网页上的面板一一对应：前 5 个是屏幕下面的软键
  const keyAt = [...SOFT.map((q, i) => [q[0], q[1], '', 'soft', -132 + i * 66, 31, 60, 28]), ...KEYS.map((k, i) => [...k, -148 + (i % 6) * 59.2, -26 - (i / 6 | 0) * 60, 52, 50])];
  const km = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 12), mat(0xffffff, .05, .5), keyAt.length); km.userData.part = 'panel'; km.castShadow = false; pn.add(km);
  const lc = document.createElement('canvas'); lc.width = 1200; lc.height = 1020; const lg = lc.getContext('2d'); lg.textAlign = 'center'; lg.textBaseline = 'middle';
  for (const [k, cn, en, cls, x, y] of keyAt) { if (k === 'estop') continue; const X = 600 + x * 3, Y = (66 - y) * 3, dark = ['start', 'hold', 'power', 'soft'].includes(cls); lg.fillStyle = dark ? '#fff' : '#16222a'; lg.font = `600 ${cls === 'soft' ? 42 : cn.length > 3 ? 34 : cn.length === 1 ? 64 : 46}px system-ui,"Microsoft YaHei","Noto Sans CJK SC",sans-serif`; lg.fillText(cn, X, Y - (cls === 'soft' || !en ? 0 : 16)); lg.font = '26px system-ui,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'; if (cls !== 'soft') lg.fillText(en, X, Y + 38); }
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4; const lp = add(pn, new THREE.PlaneGeometry(400, 340), new THREE.MeshBasicMaterial({ map: lt, transparent: true, toneMapped: false }), 0, -104, 64.5); lp.castShadow = lp.receiveShadow = false;
  const es = keyAt.find((k) => k[0] === 'estop'); cyl(pn, 28, 8, m.yellow, es[4], es[5], 54, 'z', 'panel'); const mush = G('estop', pn, es[4], es[5], 0); cyl(mush, 12, 20, m.steelD, 0, 0, 64, 'z', 'panel'); cyl(mush, 24, 16, m.red, 0, 0, 78, 'z', 'panel', 20); box(enc, 200, 60, 60, D, 1040, 1650, 780, 'panel', 8);
  const lamp = G('lamp', enc, 840, 2025, 640); cyl(lamp, 12, 80, m.alu, 0, 40, 0); [0x2fa35b, 0xe0a21b, 0xc93a2c].forEach((c, i) => cyl(lamp, 32, 58, mat(c, 0, .35, { emissive: c, emissiveIntensity: i ? .08 : .9 }), 0, 108 + i * 60, 0));
  box(enc, 460, 170, 320, D, -1200, 300, -300, 'conveyor', 10); box(enc, 300, 460, 260, D, -1350, 560, -300, 'conveyor', 10); box(enc, 700, 1400, 260, D, 0, 1250, -1125, 'cabinet', 10);
  // ---------- 人：约 1.72 m，当尺子用 ----------
  const man = G('man', root, -620, 0, 1330); man.rotation.y = Math.PI * .93;
  const cap = (r, l, mt, x, y, z, rz = 0, rx = 0) => { const o = add(man, new THREE.CapsuleGeometry(r, l, 8, 20), mt, x, y, z, 'man'); o.rotation.set(rx, 0, rz); return o; };
  const egg = (mt, x, y, z, a, b, c, half) => { const o = add(man, half ? new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, 1.5) : new THREE.SphereGeometry(1, 28, 20), mt, x, y, z, 'man'); o.scale.set(a, b, c); };
  for (const s of [-1, 1]) { cap(70, 760, m.pants, s * 84, 505, 0, s * .02); egg(m.black, s * 92, 40, 40, 52, 42, 130); cap(44, 250, m.cloth, s * 232, 1260, 0, s * .12); cap(36, 230, m.skin, s * 244, 1040, 70, 0, -.6); }
  cap(150, 330, m.cloth, 0, 1170, 0).scale.set(1.12, 1, .72); cap(48, 60, m.skin, 0, 1450, 0); egg(m.skin, 0, 1600, 8, 82, 116, 98); egg(m.black, 0, 1612, -6, 90, 112, 106, true);

  compact(root);
  return { root, m, groups, tools, ball, probe, screen, keys: km, keyAt, pots, doors, magY, RM, NP, spins: { x: groups.xScrewSpin, y: groups.yScrewSpin, z: groups.zScrewSpin } };
}
// 同一组里同材质、同零件名的静止件合成一个，少画几百次
function compact(root) {
  const gs = []; root.traverse((o) => { if (o.isGroup) gs.push(o); });
  for (const g of gs) {
    const by = new Map(); for (const o of g.children) if (o.isMesh && !o.isInstancedMesh && !o.material.map && !o.material.transparent) { const k = o.material.uuid + (o.userData.part || ''); by.has(k) ? by.get(k).push(o) : by.set(k, [o]); }
    for (const L of by.values()) { if (L.length < 2) continue; const geos = L.map((o) => { o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n); return q.applyMatrix4(o.matrix); }), n = new THREE.Mesh(mergeGeometries(geos), L[0].material); n.castShadow = n.receiveShadow = true; n.userData = { ...L[0].userData }; for (const o of L) g.remove(o); g.add(n); }
  }
}
function mesh(pos, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// 倒角方块
const cache = new Map();
function bevel(w, h, d, b) {
  b = Math.min(b, w / 3, h / 3, d / 3); const key = [w, h, d, b].join(); if (cache.has(key)) return cache.get(key);
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], dir = new V();
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)].map((v, k) => (Math.abs(v) > H[k] * .9 ? Math.sign(v) * H[k] : Math.sign(v) * (H[k] - b))), c = q.map((v, k) => Math.max(b - H[k], Math.min(H[k] - b, v)));
    dir.set(q[0] - c[0], q[1] - c[1], q[2] - c[2]).normalize(); p.setXYZ(i, c[0] + dir.x * b, c[1] + dir.y * b, c[2] + dir.z * b); n.setXYZ(i, dir.x, dir.y, dir.z);
  }
  cache.set(key, g); return g;
}
function fluted(r, h, n, point) {   // 带螺旋槽的刀身，y 从 0（刀尖）到 h
  const nA = 48, nH = 40, pos = [], idx = [];
  for (let i = 0; i <= nH; i++) for (let j = 0; j <= nA; j++) {
    const y = i / nH * h, a = j / nA * Math.PI * 2, ph = ((a * n / Math.PI / 2 - y / (r * 9) * n) % 1 + 1) % 1, k = (ph < .55 ? 1 - .42 * Math.sin(ph / .55 * Math.PI) : 1) * (point ? Math.min(1, y / (r * .6) + .02) : 1);
    pos.push(r * k * Math.cos(a), y, r * k * Math.sin(a));
  }
  for (let i = 0; i < nH; i++) for (let j = 0; j < nA; j++) { const a = i * (nA + 1) + j, b = a + nA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  if (!point) { pos.push(0, .3, 0); for (let j = 0; j < nA; j++) idx.push(pos.length / 3 - 1, j, j + 1); }
  return mesh(pos, idx);
}
// 叶轮：core 里 z 向上，换成 three 的 (x, z, -y)
export const v3 = ([x, y, z]) => new V(x, z, -y);
function impeller(mt) {
  const prof = [[0, 0], [IMP.r1 + 2, 0], [IMP.r1 + 2, IMP.h1 - 1]]; for (let i = 24; i >= 0; i--) { const h = hub(i / 24); prof.push([h.r, h.z]); } prof.push([9, IMP.h0 + 1], [9, IMP.h0 - 14], [0, IMP.h0 - 14]);
  const h = new THREE.Mesh(new THREE.LatheGeometry(prof.map((q) => new THREE.Vector2(...q)), 72), mt), nS = 36, nT = 8, W = nT + 1, pos = [], idx = [];
  for (let k = 0; k < IMP.n; k++) {
    const a = k / IMP.n * Math.PI * 2, o = pos.length / 3, L = (nS + 1) * W;
    for (const side of [-1, 1]) for (let i = 0; i <= nS; i++) for (let j = 0; j <= nT; j++) {
      const s = i / nS, t = j / nT * (spanH(s) + 1) - 1, b = blade(s, t, a), T = v3(blade(Math.min(1, s + .01), t, a).p).sub(v3(blade(Math.max(0, s - .01), t, a).p)), q = v3(b.p).add(T.cross(v3(b.d)).normalize().multiplyScalar(side * IMP.thick / 2 * (1 - .35 * j / nT)));
      pos.push(q.x, q.y, q.z);
    }
    const quad = (a, b, c, d) => idx.push(a, b, c, c, b, d);
    for (let i = 0; i < nS; i++) { for (let j = 0; j < nT; j++) { const p = o + i * W + j; quad(p, p + 1, p + W, p + W + 1); quad(p + L, p + L + W, p + L + 1, p + L + W + 1); } const p = o + i * W + nT; quad(p, p + L, p + W, p + W + L); }
    for (const i of [0, nS]) for (let j = 0; j < nT; j++) { const p = o + i * W + j; quad(p, p + 1, p + L, p + L + 1); }
  }
  const b = new THREE.Mesh(mesh(pos, idx), mt.clone()); b.material.side = THREE.DoubleSide;
  for (const q of [h, b]) { q.castShadow = q.receiveShadow = true; q.userData.part = 'impeller'; } return [h, b];
}
// 操作屏：画布，内容由 panel.js 的 drawScreen 画；没进过第 7 步时是一张静止画面
function screenTex() {
  const c = document.createElement('canvas'); c.width = 600; c.height = 330; const g = c.getContext('2d'); g.fillStyle = '#0d1a24'; g.fillRect(0, 0, 600, 330); g.fillStyle = '#1d3a4c'; g.fillRect(0, 0, 600, 40); g.fillStyle = '#cfe9f2'; g.font = 'bold 24px monospace'; g.fillText('AUTO', 14, 28);
  g.font = 'bold 40px monospace'; g.fillStyle = '#8ff0c0'; ['X   -54.000', 'Y   -31.000', 'Z     4.000'].forEach((t, i) => g.fillText(t, 14, 90 + i * 48)); g.font = '22px monospace'; g.fillStyle = '#cfe9f2'; ['G1 Z-22 F350', 'G0 Z4', 'G0 X54 Y-31'].forEach((t, i) => g.fillText((i ? '  ' : '> ') + t, 14, 236 + i * 32)); g.fillText('S 3500', 440, 90); g.fillText('T 3', 440, 126);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return { g, tex };
}
