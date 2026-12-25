// 你的桌子：键盘、鼠标、主机、显示器、路由器。细小的东西用毫米建，外面的组缩到 0.001。
import * as THREE from 'three';
import { V, Bin, box, rbox, cyl, sph, tor, tube, curve, loft, shell, rr, helix, std, glow, cuttable, fade, canvas, wood, rng, clamp, lerp, smooth, sun, FONT } from './kit.js';
import { makeGame, hud } from './arena.js';

const U = 19.05, DESK = .74;
const ROWS = [[['`'], ['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7'], ['8'], ['9'], ['0'], ['-'], ['='], ['退格', 2]], [['Tab', 1.5], ['Q'], ['W'], ['E'], ['R'], ['T'], ['Y'], ['U'], ['I'], ['O'], ['P'], ['['], [']'], ['\\', 1.5]],
  [['Caps', 1.75], ['A'], ['S'], ['D'], ['F'], ['G'], ['H'], ['J'], ['K'], ['L'], [';'], ["'"], ['回车', 2.25]], [['Shift', 2.25], ['Z'], ['X'], ['C'], ['V'], ['B'], ['N'], ['M'], [','], ['.'], ['/'], ['Shift', 2.75]],
  [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['', 6.25], ['Alt', 1.25], ['Fn', 1.25], ['菜单', 1.25], ['Ctrl', 1.25]]];
export const DX = (1.75 + 2.5 - 7.5) * U;      // D 键中心，键盘坐标，毫米

function keyboard(room) {
  const kb = new THREE.Group(); kb.position.set(0, DESK, -.6); kb.scale.setScalar(.001); room.add(kb);
  const plane = new THREE.Plane(V(0, 0, -1), 10), cut = (m, c) => cuttable(m, plane, c);
  const caseM = std('#2a2e33', .45, .55), pcb = std('#123c2c', .5, .1), capA = cut(std('#d9dce0', .55), '#8f969d'), capB = cut(std('#59636d', .55), '#363d44'), capD = cut(std('#e8703a', .5), '#8f3a16');
  const plate = cut(std('#aeb4ba', .3, .9), '#d8dde2'), hs = cut(std('#6a757e', .6), '#8a959e'), hsT = cut(std('#b8d2dc', .15, 0), '#5c7f8c'), stem = cut(std('#c0392b', .4), '#f0765f'), gold = std('#e3b14c', .25, 1), spring = cut(std('#d5dade', .2, 1), '#8d959c'), pin = std('#d5dade', .2, 1), black = std('#14171a', .5, .3);
  const b = new Bin(kb), W = 15 * U + 12, D = 5 * U + 12;
  b.add(caseM, rbox(W, 5, D, 2), [0, 4, 0]); for (const s of [-1, 1]) { b.add(caseM, rbox(W, 19, 4, 1.6), [0, 11, s * (D / 2 - 2)]); b.add(caseM, rbox(4, 19, D, 1.6), [s * (W / 2 - 2), 11, 0]); b.add(black, rbox(40, 2, 8, .8), [s * 110, 1, 40]); }
  b.add(pcb, box(15 * U + 2, 1.6, 5 * U + 2), [0, 9.8, 0]);
  b.add(black, rbox(9, 1.4, 9, .3), [62, 11.2, -28.6]); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { b.add(pin, box(.35, .3, 1.6), [58 + i, 10.8, -28.6 + s * 5]); b.add(pin, box(1.6, .3, .35), [62 + s * 5, 10.8, -32.6 + i]); }
  b.done();
  // 定位板：条状拼成，开关坐在格子里
  const p = new Bin(kb); for (let r = 0; r < 6; r++) p.add(plate, box(15 * U, 1.5, r === 0 || r === 5 ? 3.5 : 5), [0, 14.8, clamp((r - 2.5) * U, -2.5 * U + 1.7, 2.5 * U - 1.7)]);
  // 键帽
  const caps = new Bin(kb), sites = [], legend = []; let dCap = null; const capGeo = {};
  ROWS.forEach((row, r) => { let x = -7.5; for (const [t, w = 1] of row) { const cx = (x + w / 2) * U, cz = (r - 2) * U; x += w; sites.push([cx, cz, t]);
    const g = capGeo[w] ||= shell(w * U - 1, 18, w * U - 6.4, 13.4, 18.6, 28.4, 1.5, 1.7, 2.4, .7); legend.push([t, cx, cz]);
    if (t === 'D' && r === 2) { dCap = new THREE.Group(); dCap.position.set(cx, 0, cz); kb.add(dCap); const q = new Bin(dCap); q.add(capD, g); q.add(capD, cyl(2.7, 2.7, 7.6, 20), [0, 23, 0]); q.done(); }
    else { caps.add(r === 0 || w !== 1 ? (t === '' ? capA : capB) : capA, g, [cx, 0, cz]); }
    p.add(plate, box(5.2, 1.5, U), [cx + w * U / 2, 14.8, cz]); } });
  caps.done(); p.done();
  // 刻字
  const at = canvas(1024, 1024, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; legend.forEach(([t], i) => { const X = (i % 8) * 128 + 64, Y = (i / 8 | 0) * 128 + 64, w = t.length > 1; g.fillStyle = t === 'D' ? '#fff' : (ROWS[0].some((k, j) => j === i) || w ? '#eef1f3' : '#20262b'); g.font = `700 ${w ? 38 : 74}px ` + FONT; g.fillText(t, X, Y); }); });
  const lm = new THREE.MeshStandardMaterial({ map: at, transparent: true, roughness: .6, clippingPlanes: [plane], polygonOffset: true, polygonOffsetFactor: -2 }), quad = (i, x, y, z) => { const g = new THREE.PlaneGeometry(12, 12); g.rotateX(-Math.PI / 2); g.translate(x, y, z); const u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, ((i % 8) + u.getX(k)) / 8, 1 - ((i / 8 | 0) + 1 - u.getY(k)) / 8); return g; };
  const L = new Bin(kb); legend.forEach(([t, x, z], i) => { if (t !== 'D') L.add(lm, quad(i, x, 28.15, z)); else dCap.add(new THREE.Mesh(quad(i, 0, 28.15, 0), lm)); }); L.done({ cast: false });
  // 开关：下壳、上壳（薄壳）、轴心、弹簧、两片触点
  const bot = loft([[rr(.001, .001, .1), 12.2], [rr(12, 12, 1), 12.2], [rr(12, 12, 1), 15.7], [rr(14, 14, 1), 15.7], [rr(13.9, 13.9, 1), 10.7], [rr(.001, .001, .1), 10.7]]), topG = shell(14.6, 14.6, 10.6, 11, 15.7, 22.3, 1.1, 1, 1.2);
  const inst = (g, m, n, parent = kb) => { const o = new THREE.InstancedMesh(g, m, n); parent.add(o); o.castShadow = true; if (m.userData.cut) { const c = new THREE.InstancedMesh(g, m.userData.cut, n); c.instanceMatrix = o.instanceMatrix; parent.add(c); } return o; };
  const M = new THREE.Matrix4(), other = sites.filter(s => s[2] !== 'D'), stemG = new Bin(new THREE.Group()); stemG.add(stem, rbox(6.6, 5.4, 6.2, .5), [0, 18.6, 0]); stemG.add(stem, box(4, 4.4, 1.3), [0, 23.3, 0]); stemG.add(stem, box(1.3, 4.4, 4), [0, 23.3, 0]); stemG.add(stem, cyl(1.5, 1.5, 6, 16), [0, 14.6, 0]);
  const sg = stemG.done()[0].geometry, sprG = helix(2.6, .28, 12.4, 16.4, 6), sprL = helix(2.6, .28, 12.4, 16.4, 6, 56, 5);
  for (const [g, m] of [[bot, hs], [topG, hsT], [sg, stem], [sprL, spring]]) { const o = inst(g, m, other.length); other.forEach(([x, z], i) => o.setMatrixAt(i, M.makeTranslation(x, 0, z))); }
  const dsw = new THREE.Group(); dsw.position.set(DX, 0, 0); kb.add(dsw); const db = new Bin(dsw); db.add(hs, bot); db.add(hsT, topG); db.done();
  const dStem = new THREE.Group(); dsw.add(dStem); new Bin(dStem).add(stem, sg).add(stem, box(1.6, 3.4, 3), [-3.7, 17.2, -2]).done(); const dSpr = new THREE.Mesh(sprG, spring); dSpr.add(new THREE.Mesh(sprG, spring.userData.cut)); dsw.add(dSpr);
  const leafMat = std('#ffc44a', .3, .6, { emissive: '#e08a10', emissiveIntensity: .75 }), leafF = new THREE.Mesh(box(.5, 6.4, 3.4), leafMat), leafM = new THREE.Group(), leafMesh = new THREE.Mesh(box(.5, 6.6, 3.4), leafMat); leafF.position.set(-5.75, 14.2, -2); leafM.position.set(-4.45, 11.2, -2); leafMesh.position.y = 3.3; leafM.add(leafMesh); dsw.add(leafF, leafM);
  for (const x of [-5.75, -4.45]) { const t = new THREE.Mesh(cyl(.55, .55, 4.4, 10), leafMat); t.position.set(x, 9.6, -2); dsw.add(t); }
  const spark = new THREE.Mesh(sph(.85, 14, 10), glow('#ffd76a', 3)); spark.position.set(-5.2, 17.2, -.5); dsw.add(spark);
  // 行线、列线
  const line = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshBasicMaterial(), 20), Q = new THREE.Quaternion(); kb.add(line);
  for (let r = 0; r < 5; r++) line.setMatrixAt(r, M.compose(V(0, 10.72, (r - 2) * U + 7.6), Q, V(15 * U - 4, .25, 1.1)));
  for (let c = 0; c < 15; c++) line.setMatrixAt(5 + c, M.compose(V((c - 7) * U + (c === 4 ? -DX * 0 - .5 * U + 4.5 : 4), 10.66, 0), Q, V(.9, .25, 5 * U - 4)));
  const cCol = 4, cOff = new THREE.Color('#5d7f62'), cRow = new THREE.Color('#58b8ff').multiplyScalar(1.7), cHit = new THREE.Color('#ff9a4a').multiplyScalar(2.2);
  for (let i = 0; i < 20; i++) line.setColorAt(i, cOff);
  const cutZ = kb.position.z, colX = (cCol - 7) * U - .5 * U + 4.5;
  return { kb, colX, set({ open = 0, press = 0, scan = -1, hit = false }) {
    plane.constant = lerp(cutZ + .075, cutZ, open) + (open < .002 ? 9 : 0); const y = -3.7 * press; dCap.position.y = y; dStem.position.y = y; const k = (16.4 + y - 12.4) / 4; dSpr.scale.y = k; dSpr.position.y = 12.4 * (1 - k); leafM.rotation.z = lerp(-.0, .17, smooth((press - .35) / .3)); leafM.position.x = -4.45 + lerp(.35, 0, press);
    spark.visible = hit && open > .5; for (let r = 0; r < 5; r++) line.setColorAt(r, open > .3 && r === scan ? cRow : cOff); line.setColorAt(5 + cCol, hit && open > .3 ? cHit : cOff); line.instanceColor.needsUpdate = true;
  } };
}

/* ---------- 主机 ---------- */
const chipTex = (a, b2, c = '#c9d0d6') => canvas(256, 256, g => { g.fillStyle = c; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(30,36,42,.78)'; g.textAlign = 'center'; g.font = '700 44px ' + FONT; g.fillText(a, 128, 118); g.font = '500 25px ' + FONT; g.fillText(b2, 128, 164); });
function fanGeo(R, n = 9) { const T = new THREE.Group(), b = new Bin(T), m = std('#fff'); b.add(m, cyl(R * .3, R * .3, 16, 24), [0, 0, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = new THREE.Shape(); s.moveTo(R * .26, -R * .12); s.quadraticCurveTo(R * .7, -R * .3, R * .95, -R * .02); s.lineTo(R * .9, R * .36); s.quadraticCurveTo(R * .55, R * .08, R * .26, R * .14); const g = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false, curveSegments: 6 }); g.rotateX(.42); g.rotateZ(a); b.add(m, g); } return b.done()[0].geometry; }
function computer(room) {
  const pc = new THREE.Group(); pc.position.set(.66, DESK, -.9); pc.rotation.y = -Math.PI / 2; pc.scale.setScalar(.001); room.add(pc);
  const sheet = std('#23272c', .5, .5), dark = std('#15181b', .55, .3), alu = std('#aab1b8', .3, .9), alu2 = std('#5b636b', .35, .8), plast = std('#0f1113', .4, .1), cop = std('#c77b46', .28, 1), solder = std('#d2d7db', .3, .9), gold = std('#d9ab4c', .28, 1), led = glow('#6fd3ff', 1.6), white = std('#dfe4e8', .5);
  const b = new Bin(pc);
  b.add(sheet, rbox(420, 5, 210, 2), [0, 12, 0]); b.add(sheet, rbox(420, 5, 210, 2), [0, 450, 0]); b.add(sheet, box(420, 435, 3), [0, 231, -104]); b.add(sheet, box(410, 2, 170), [0, 108, -18]); b.add(sheet, box(410, 92, 2), [0, 62, 66]);
  for (const x of [-165, 165]) for (const z of [-80, 80]) b.add(dark, cyl(14, 12, 12, 20), [x, 5, z]);
  for (const y of [15, 447]) b.add(sheet, rbox(420, 7, 7, 2), [0, y, 102]); for (const x of [-207, 207]) b.add(sheet, rbox(7, 440, 7, 2), [x, 231, 102]);
  // 前面板：三个风扇 + 下方接口
  for (const y of [176, 298, 420 - 0]) if (y < 400) b.add(dark, rbox(6, 122, 124, 2), [203, y, 0]); b.add(sheet, rbox(6, 90, 196, 2), [207, 58, 0]); b.add(sheet, rbox(6, 82, 196, 2), [207, 405, 0]); for (const s of [-1, 1]) b.add(sheet, rbox(6, 260, 34, 2), [207, 236, s * 81]);
  for (let i = 0; i < 24; i++) b.add(alu2, box(2, 1.6, 126), [211, 122 + i * 10, 0]);
  b.add(plast, rbox(3, 8, 15, 1), [210.4, 70, 30]); b.add(solder, box(1, 5.4, 12.6), [211.8, 70, 30]); b.add(plast, rbox(3, 8, 15, 1), [210.4, 70, 0]); b.add(led, cyl(5, 5, 1.4, 20), [211, 70, -34], [0, 0, Math.PI / 2]);
  // 主板
  const mbT = canvas(1024, 1280, (g, w, h) => { g.fillStyle = '#15191d'; g.fillRect(0, 0, w, h); const R = rng(5); g.lineWidth = 2; for (let i = 0; i < 520; i++) { g.strokeStyle = ['#232b31', '#2a343b', '#1d3a3c'][R() * 3 | 0]; let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { const d = 20 + R() * 120, a = (R() * 8 | 0) * Math.PI / 4; x += Math.cos(a) * d; y += Math.sin(a) * d; g.lineTo(x, y); } g.stroke(); } for (let i = 0; i < 900; i++) { g.fillStyle = R() < .5 ? '#8f8468' : '#59626a'; g.fillRect(R() * w, R() * h, 3 + R() * 9, 3 + R() * 6); } });
  const mb = new THREE.Mesh(box(244, 305, 2), std('#fff', .55, .1, { map: mbT })); mb.position.set(-68, 277, -76); mb.receiveShadow = true; pc.add(mb);
  const Z = -75; b.add(plast, rbox(62, 62, 5, 1.5), [-75, 360, Z + 2.5]); b.add(alu, rbox(54, 58, 2, 1), [-75, 360, Z + 6]); b.add(plast, rbox(26, 86, 26, 3), [-134, 360, Z + 13]); b.add(plast, rbox(84, 24, 24, 3), [-82, 414, Z + 12]); for (let i = 0; i < 9; i++) { b.add(alu2, box(27, 2, 22), [-134, 322 + i * 9.4, Z + 14]); }
  for (let i = 0; i < 4; i++) { b.add(plast, box(5, 138, 7), [-14 + i * 11, 358, Z + 3.5]); if (i % 2) { b.add(dark, rbox(4.6, 133, 34, 1), [-14 + i * 11, 358, Z + 22]); b.add(led, box(4.8, 133, 3), [-14 + i * 11, 358, Z + 40]); } }
  b.add(alu2, rbox(38, 34, 9, 2), [25, 262, Z + 4.5]); b.add(alu2, rbox(84, 22, 6, 2), [-72, 262, Z + 3]); b.add(plast, box(100, 7, 11), [-90, 238, Z + 5.5]); b.add(gold, box(98, 1.2, 1), [-90, 238, Z + 11.2]);
  b.add(plast, rbox(11, 52, 14, 1), [46, 352, Z + 7]); for (let i = 0; i < 12; i++) for (const s of [0, 1]) b.add(gold, box(1.4, 1.4, 3), [44 + s * 4.4, 330 + i * 4, Z + 14.5]);
  b.add(plast, box(20, 9, 9), [40, 138, Z + 4.5]); { const R = rng(8); for (let i = 0; i < 26; i++) b.add(i % 3 ? alu : dark, cyl(3.2, 3.2, 9, 12), [-178 + R() * 220, i < 13 ? 405 + R() * 14 : 133 + R() * 80, Z + 4.5], [Math.PI / 2, 0, 0]); }
  // 后面的接口：上面 USB，中间网口；网卡芯片在网口旁边
  b.add(alu, box(26, 30, 30), [-184, 405, Z + 15]); b.add(alu, box(26, 30, 30), [-184, 368, Z + 15]); b.add(plast, rbox(13, 13, 2.4, .5), [-138, 298, Z + 1.6]); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) { b.add(solder, box(.5, 2, .5), [-142.5 + i, 298 + s * 7, Z + .8]); b.add(solder, box(2, .5, .5), [-138 + s * 7, 293.5 + i, Z + .8]); }
  b.add(alu, box(21, 1.2, 16), [-186, 308, Z + 9]); b.add(alu, box(21, 1.2, 16), [-186, 291, Z + 9]); b.add(alu, box(21, 17, 1), [-186, 299.5, Z + 1]); for (let i = 0; i < 8; i++) b.add(gold, box(15, .7, .5), [-184, 295 + i * 1.25, Z + 4]); b.add(glow('#5dff8a', 1.6), box(1, 2.4, 2.4), [-175, 306, Z + 14]);
  // 电源、硬盘位、线
  b.add(dark, rbox(150, 80, 140, 3), [-125, 58, -20]); for (let i = 0; i < 6; i++) b.add(plast, tube([[70, 110, -60 + i * 3], [75, 190, -40 + i * 3], [66, 300, -50 + i * 2], [50, 340 + i * 4, -62]], 1.9, 30, 6)); b.add(std('#1f5f8f', .5), tube([[206, 70, 30], [150, 90, 40], [95, 122, -20], [42, 138, -62]], 2, 40, 8));
  b.done();
  const mk = () => { const g = new THREE.Group(); pc.add(g); return g; };
  const glass = mk(); { const m = new THREE.MeshPhysicalMaterial({ color: '#8fa0aa', roughness: .04, transparent: true, opacity: .16, depthWrite: false }); glass.add(new THREE.Mesh(box(404, 424, 3), m)); glass.position.set(0, 231, 105); }
  const rear = mk(); new Bin(rear).add(std('#24282d', .5, .5), box(3, 435, 206), [-209, 231, 0]).add(std('#101214', .6, .4), box(1.4, 112, 112), [-211, 372, 20]).done();
  // 塔式散热器：看里面时变成轮廓
  const cooler = mk(); { const c = new Bin(cooler), fin = std('#b9c0c7', .28, .9), pl = std('#1a1d20', .5), hp = std('#c98452', .25, 1), wh = std('#e5e9ec', .4); for (let i = 0; i < 24; i++) c.add(fin, box(48, 116, .8), [-78, 362, -36 + i * 4]); for (const y of [-36, -12, 12, 36]) c.add(hp, cyl(3, 3, 112, 12), [-78, 362 + y, 4], [Math.PI / 2, 0, 0]); c.add(hp, rbox(46, 44, 14, 2), [-75, 360, -60]); for (const [x, y, w, h] of [[-42, 420, 25, 5], [-42, 303, 25, 5]]) c.add(pl, rbox(w, h, 120, 1), [x, y, 6]); for (const z of [-52, 64]) c.add(pl, rbox(25, 120, 5, 1), [-42, 362, z]); c.done(); }
  const fans = [], fanM = std('#cfd6db', .45), fg = fanGeo(56), addFan = (p, r, geo, par, m = fanM) => { const f = new THREE.Mesh(geo, m); f.position.set(...p); f.rotation.set(...r); par.add(f); f.castShadow = true; fans.push(f); return f; };
  addFan([-42, 362, 6], [0, Math.PI / 2, 0], fg, cooler, std('#dfe4e8', .4)); for (const y of [176, 298]) addFan([200, y, 0], [0, Math.PI / 2, 0], fg, pc, std('#7fbfe0', .4, 0, { emissive: '#2a7fb0', emissiveIntensity: .35 }));
  // 显卡：竖装，风扇朝玻璃；外壳可以变透明
  const gpu = mk(); gpu.position.set(-62, 176, 34); const gi = new Bin(gpu), gt = std('#fff', .4, .3, { map: chipTex('GPU', '图形处理器') });
  gi.add(std('#14342b', .55, .1), box(262, 104, 2), [0, 0, -14]); gi.add(alu2, box(264, 106, 2), [0, 0, -18]); gi.add(solder, rbox(46, 46, 2, 1), [-20, 0, -12]); for (const [x, y] of [[-62, 24], [-62, 0], [-62, -24], [22, 24], [22, 0], [22, -24], [-36, 40], [-8, 40]]) gi.add(plast, rbox(14, 12, 2.4, .6), [x, y, -11.8]);
  for (let i = 0; i < 10; i++) { gi.add(dark, rbox(9, 9, 6, 1), [58 + (i % 2) * 12, -40 + (i >> 1) * 20, -10]); gi.add(alu, cyl(3.5, 3.5, 9, 12), [88, -42 + i * 9, -8], [Math.PI / 2, 0, 0]); } for (let i = 0; i < 3; i++) gi.add(alu, box(12, 7, 17), [-132, 28 - i * 24, -6]); gi.add(alu, box(2, 118, 44), [-139, 0, 2]); gi.add(gold, box(88, 7, 1.4), [-60, -55, -14]); gi.done();
  const die = new THREE.Mesh(rbox(27, 27, 2, .4), gt); die.position.set(-20, 0, -10); gpu.add(die);
  const shroud = new THREE.Group(); gpu.add(shroud); { const s = new THREE.Shape(); s.moveTo(-134, -58); s.lineTo(126, -58); s.lineTo(134, -46); s.lineTo(134, 50); s.lineTo(124, 58); s.lineTo(-134, 58); for (const x of [-88, 0, 88]) { const h = new THREE.Path(); h.absarc(x, 0, 42, 0, Math.PI * 2, true); s.holes.push(h); } const c = new Bin(shroud); c.add(std('#33383e', .4, .5), new THREE.ExtrudeGeometry(s, { depth: 7, bevelEnabled: true, bevelSize: 1.6, bevelThickness: 1.6, bevelSegments: 2, curveSegments: 40 }), [0, 0, 18]); const fin = std('#9aa2aa', .35, .9); for (let i = 0; i < 52; i++) c.add(fin, box(.7, 98, 20), [-128 + i * 5, 0, 4]); c.add(glow('#8fe3ff', 1.3), box(110, 3, 5), [40, 58.6, 20]); c.done(); const g2 = fanGeo(40, 11); for (const x of [-88, 0, 88]) addFan([x, 0, 20], [0, 0, 0], g2, shroud, std('#20242a', .45)); }
  // 网线水晶头（插在主机背后）
  const plug = mk(); { const c = new Bin(plug), clear = new THREE.MeshPhysicalMaterial({ color: '#dff1f6', roughness: .1, transparent: true, opacity: .38, depthWrite: false }), col = ['#f0a04a', '#e8762c', '#8fd18a', '#3f7fd0', '#9fc4ee', '#3a9a4a', '#b98a63', '#7a4a2a']; c.add(clear, rbox(23, 12, 9, 1), [-206, 299.5, Z + 9]); col.forEach((k, i) => { c.add(std(k, .5), tube([[-197, 295 + i * 1.25, Z + 9], [-214, 295 + i * 1.25, Z + 9], [-224, 299 + (i - 3.5) * .5, Z + 9 + (i % 2)]], .5, 14, 6)); c.add(gold, box(6, .7, 2), [-198, 295 + i * 1.25, Z + 6]); }); c.add(std('#3c6fa8', .5), cyl(3, 3, 14, 14), [-227, 299.5, Z + 9], [0, 0, Math.PI / 2]); c.done(); }
  // 读输入的圆环：读输入 / 更新 / 渲染
  const loop = mk(); loop.position.set(-75, 360, -52); [['#4fb4ff', 0, .62], ['#8e98a1', .74, 2.5], ['#5b646c', 3.36, 2.8]].forEach(([c, a, l]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(56, 2.6, 10, 60, l), glow(c, c === '#4fb4ff' ? 1.8 : 1)); m.rotation.z = a; loop.add(m); });
  const hand = new THREE.Mesh(rbox(20, 4, 3, 1), glow('#ffffff', 1.4)), handG = new THREE.Group(); hand.position.x = 47; handG.add(hand); loop.add(handG);
  return { pc, glass, rear, cooler, shroud, gpu, fans, loop, handG };
}

/* ---------- 显示器：能一层层拉开 ---------- */
function monitor(room, game) {
  const g = new THREE.Group(); g.position.set(-.06, 1.06, -.99); g.scale.setScalar(.001); room.add(g); const W = 610, H = 344, blk = std('#1b1e21', .5, .3), alu = std('#8d959c', .32, .9), b = new Bin(g);
  b.add(blk, rbox(W + 16, H + 16, 16, 6, 3), [0, 0, -16]); b.add(blk, rbox(300, 190, 30, 12, 3), [0, -10, -34]); b.add(alu, rbox(56, 250, 16, 5), [0, -165, -56]); b.add(alu, rbox(250, 8, 190, 4, 3), [0, -313, -10]); b.add(blk, rbox(24, 14, 8, 2), [120, -80, -50]); b.done();
  const layer = () => { const l = new THREE.Group(); g.add(l); return l; }, led = layer(), dif = layer(), lcd = layer();
  const lb = new Bin(led); lb.add(std('#e9edef', .6), box(W - 8, H - 8, 2), [0, 0, -7]); lb.done(); const lamp = new THREE.InstancedMesh(rbox(9, 9, 2, .8, 1), glow('#fff4dc', 2.6), 16 * 9), M = new THREE.Matrix4(); for (let i = 0; i < 144; i++) lamp.setMatrixAt(i, M.makeTranslation((i % 16 - 7.5) * 37.5, ((i / 16 | 0) - 4) * 37, -5)); led.add(lamp);
  const dm = std('#f4f7fa', .35, 0, { transparent: true, opacity: .93, emissive: '#dfe9f5', emissiveIntensity: .35 }); dif.add(new THREE.Mesh(box(W - 6, H - 6, 2.5), dm)); dif.position.z = -3;
  const lc = new Bin(lcd); lc.add(std('#2d3b3a', .2, .2), box(W, H, 2.4), [0, 0, 0]); for (const s of [-1, 1]) { lc.add(blk, rbox(W + 14, 7, 9, 2), [0, s * (H / 2 + 3), 1]); lc.add(blk, rbox(7, H + 12, 9, 2), [s * (W / 2 + 3), 0, 1]); } lc.done(); const fpc = layer(); lcd.add(fpc); { const f = new Bin(fpc), m = std('#c78a3a', .4, .5); for (let i = 0; i < 9; i++) f.add(m, box(34, 14, .6), [(i - 4) * 62, -H / 2 - 12, -3], [.3, 0, 0]); f.done(); }
  const mat = new THREE.ShaderMaterial({ uniforms: { a: { value: game.old.texture }, b: { value: game.neu.texture }, ha: { value: hud(false) }, hb: { value: hud(true) }, y: { value: 0 }, line: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D a,b,ha,hb; uniform float y,line; varying vec2 u; void main(){ float d=1.-u.y; bool n=d<y; vec3 c=n?texture2D(b,u).rgb:texture2D(a,u).rgb; vec4 h=n?texture2D(hb,u):texture2D(ha,u); c=mix(c,h.rgb*1.1,h.a);
      float e=abs(d-y); c=mix(c,vec3(1.6,1.9,2.2),line*smoothstep(.006,.001,e)); c+=line*vec3(.12,.2,.28)*smoothstep(.09,0.,y-d)*step(d,y); gl_FragColor=vec4(c*1.12,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(W - 6, H - 6), mat); scr.position.z = 1.6; lcd.add(scr); mat.toneMapped = true;
  // 放大的子像素：扫到哪行，哪行才开始变色
  const px = new THREE.Group(); lcd.add(px); px.position.set(-400, -95, 60); px.rotation.y = .45; const NX = 9, NY = 9; new Bin(px).add(blk, rbox(176, 176, 6, 5), [0, 0, -5]).add(alu, rbox(182, 182, 4, 6), [0, 0, -8]).done(); const sub = new THREE.InstancedMesh(rbox(4.2, 15, 2, .7, 1), new THREE.MeshBasicMaterial(), NX * NY * 3); for (let i = 0; i < NX * NY * 3; i++) sub.setMatrixAt(i, M.makeTranslation(((i % 27) - 13) * 6.05, (4 - (i / 27 | 0)) * 18.2, 0)); px.add(sub);
  const hx = 104, hy = -26, link = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffd34d', transparent: true, opacity: .8 })); lcd.add(link);
  const col = new THREE.Color(), oldC = [.045, .2, .02];
  return { g, lcd, led, dif, set({ y = 0, line = 0, open = 0, zoom = 0 }) { mat.uniforms.y.value = y; mat.uniforms.line.value = line; led.position.z = open * 62; fpc.visible = open > .05; dif.position.z = -3 + open * 146; lcd.position.z = open * 226; px.visible = link.visible = zoom > .02; if (!px.visible) return; px.scale.setScalar(zoom);
    px.updateMatrix(); const p = [[-88, 88], [-88, -88], [88, 88], [88, -88]].map(c => V(c[0], c[1], 0).applyMatrix4(px.matrix)); link.geometry.setFromPoints([p[2], V(hx - 9, hy + 9, 3), p[3], V(hx - 9, hy - 9, 3), V(hx - 9, hy + 9, 3), V(hx + 9, hy + 9, 3), V(hx + 9, hy + 9, 3), V(hx + 9, hy - 9, 3), V(hx + 9, hy - 9, 3), V(hx - 9, hy - 9, 3), V(hx - 9, hy - 9, 3), V(hx - 9, hy + 9, 3)]);
    const y0 = .5 - (hy + 9) / H; for (let i = 0; i < NX * NY * 3; i++) { const r = i / 27 | 0, cx = (i % 27) / 3 | 0, c = i % 3, d = Math.hypot(cx - 4, r - 4), on = d < 3.4 ? [.95, .93, 1][c] : d < 4.4 ? [.95, .42, .18][c] : oldC[c], k = clamp((y - y0 - r * .0065) / .05), v = lerp(oldC[c], on, smooth(k)); col.setRGB(c === 0 ? v * 1.7 : .015, c === 1 ? v * 1.5 : .015, c === 2 ? v * 2 : .015); sub.setColorAt(i, col); } sub.instanceColor.needsUpdate = true; } };
}

/* ---------- 路由器 ---------- */
function router(room) {
  const g = new THREE.Group(); g.position.set(-1.32, .6, -.98); g.scale.setScalar(.001); room.add(g); const wh = std('#e6e9eb', .4), dk = std('#1c2024', .5), pcb = std('#14523a', .5), alu = std('#a9b0b7', .3, .9), gold = std('#d9ab4c', .3, 1), b = new Bin(g), ledG = glow('#66ff9a', 1.8);
  b.add(wh, rbox(250, 5, 160, 2), [0, 6, 0]); for (const s of [-1, 1]) { b.add(wh, rbox(5, 28, 160, 2), [s * 122.5, 18, 0]); } b.add(wh, rbox(250, 28, 5, 2), [0, 18, 77.5]); b.add(wh, rbox(250, 8, 5, 2), [0, 9, -77.5]); b.add(pcb, box(228, 1.6, 138), [0, 12, 0]);
  for (let i = 0; i < 5; i++) { const x = -60 + i * 27; b.add(i === 4 ? std('#d9a21f', .5) : dk, box(20, 14, 2), [x, 20, -58]); for (const s of [-1, 1]) b.add(alu, box(1.4, 15, 24), [x + s * 10.5, 20, -68]); b.add(alu, box(22, 1.2, 24), [x, 28, -68]); for (let k = 0; k < 8; k++) b.add(gold, box(.8, .6, 12), [x - 5 + k * 1.4, 26, -66]); }
  for (const [x, z, s] of [[-10, 0, 30], [52, 12, 22], [-70, 14, 18], [-38, 36, 12], [82, -18, 14]]) { b.add(dk, rbox(s, 2.6, s, .6), [x, 14, z]); if (s > 20) for (let i = 0; i < 7; i++) b.add(alu, box(s, 8, 1.2), [x, 19, z + (i - 3) * s / 7.5]); } { const R = rng(3); for (let i = 0; i < 60; i++) b.add(R() < .5 ? alu : dk, box(2 + R() * 4, 2, 2 + R() * 3), [-105 + R() * 210, 13.6, -44 + R() * 104]); }
  for (let i = 0; i < 6; i++) b.add(ledG, box(6, 2.4, 1.4), [-40 + i * 16, 20, 80.6]);
  for (const x of [-112, 112]) for (const z of [-60, 40]) { b.add(dk, cyl(6, 6, 18, 16), [x * 1.13, 22, z], [0, 0, Math.PI / 2]); b.add(dk, rbox(12, 170, 7, 3), [x * 1.17, 102, z], [0, 0, x > 0 ? -.1 : .1]); } b.done();
  const lid = new THREE.Group(); g.add(lid); const lb = new Bin(lid), lm = std('#eceff1', .4); lb.add(lm, rbox(252, 5, 162, 2), [0, 34, 0]); for (let i = 0; i < 14; i++) lb.add(std('#3a4046', .6), rbox(60, 1, 3, .4), [0, 36.6, -52 + i * 8]); lb.done(); return { g, lid };
}

export function makeRoom(renderer, env) {
  const S = new THREE.Scene(); S.environment = env; S.background = new THREE.Color('#2b2a2c'); const game = makeGame(env), b = new Bin(S);
  const wall = std('#b9b3a8', .95), skirt = std('#e6e1d8', .7), leg = std('#24272a', .45, .6), mat = std('#33383d', .95), oak = std('#c79a6a', .6);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), std('#fff', .6, 0, { map: (t => (t.wrapS = t.wrapT = THREE.RepeatWrapping, t.repeat.set(2, 1.6), t))(wood('#8a6243', '#3a2212', 8, 5)) })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, 1); fl.receiveShadow = true; S.add(fl);
  b.add(wall, box(6, 2.8, .1), [0, 1.4, -1.31]); b.add(wall, box(.1, 2.8, 5), [-2.4, 1.4, 1]); b.add(wall, box(.1, 2.8, 5), [2.4, 1.4, 1]); b.add(skirt, box(6, .09, .02), [0, .045, -1.25]);
  const top = new THREE.Mesh(rbox(1.9, .035, .84, .008, 3), std('#fff', .5, 0, { map: wood('#b98a5c', '#5a3316', 1, 11) })); top.position.set(.02, DESK - .0175, -.78); top.castShadow = top.receiveShadow = true; S.add(top);
  for (const s of [-1, 1]) { b.add(leg, rbox(.06, .7, .06, .01), [.02 + s * .85, .36, -.78]); b.add(leg, rbox(.07, .035, .76, .01), [.02 + s * .85, .0175, -.78]); b.add(leg, rbox(.05, .03, .7, .008), [.02 + s * .85, .7, -.78]); } b.add(leg, rbox(1.66, .06, .03, .008), [.02, .66, -.98]);
  b.add(mat, rbox(.84, .003, .32, .0014, 1), [.02, DESK + .0016, -.57]);
  b.add(oak, rbox(.86, .56, .4, .01), [-1.36, .32, -1.0]); for (const s of [-1, 1]) { b.add(skirt, rbox(.41, .5, .015, .004), [-1.36 + s * .213, .32, -.795]); b.add(leg, rbox(.1, .012, .02, .004), [-1.36 + s * .213, .5, -.782]); }
  // 墙上的光猫、插座、画、书架和台灯
  b.add(skirt, rbox(.2, .15, .035, .008, 3), [-1.32, 1.02, -1.24]); b.add(glow('#66ff9a', 1.5), box(.008, .005, .004), [-1.37, 1.06, -1.221]); b.add(glow('#66ff9a', 1.5), box(.008, .005, .004), [-1.35, 1.06, -1.221]);
  b.add(std('#3b3f45', .6), rbox(.66, .46, .025, .005), [.0, 1.68, -1.25]); b.add(std('#c9693c', .8), box(.6, .4, .004), [0, 1.68, -1.235]); b.add(std('#e9d7b4', .8), cyl(.11, .11, .005, 40), [.12, 1.74, -1.231], [Math.PI / 2, 0, 0]); b.add(std('#2f4d5e', .8), box(.6, .13, .005), [0, 1.545, -1.231]);
  b.add(oak, rbox(.8, .025, .2, .005), [-1.36, 1.5, -1.15]); { const R = rng(12), c = ['#7d3b30', '#2f5167', '#c8a24c', '#4f6b4c', '#d8d2c5', '#50455e']; let x = -1.7; for (let i = 0; i < 16; i++) { const w = .018 + R() * .024, h = .16 + R() * .08; b.add(std(c[i % 6], .8), rbox(w, h, .13, .003, 1), [x + w / 2, 1.513 + h / 2, -1.16]); x += w + .002; } }
  b.add(std('#e9ecee', .35), cyl(.038, .032, .09, 32, false), [-.55, DESK + .045, -.62]); b.add(std('#e9ecee', .35), tor(.026, .005, 20, 8), [-.594, DESK + .045, -.62]); b.add(std('#3a2115', .3), cyl(.034, .034, .002, 28), [-.55, DESK + .0906, -.62]);
  // 鼠标
  const mouse = loft([[rr(.001, .001, .001, 8), 0], [rr(58, 108, 24, 8), 0], [rr(62, 116, 28, 8), 8], [rr(60, 114, 28, 8), 22], [rr(52, 100, 26, 8), 32], [rr(34, 70, 17, 8), 38], [rr(.001, .001, .001, 8), 39]], 1.2); b.add(std('#22262a', .45), mouse, [.27, DESK + .003, -.57], null, .001); b.add(std('#555d64', .5), cyl(5, 5, 7, 20), [.27, DESK + .034, -.605], [0, 0, Math.PI / 2], .001); b.add(leg, tube([[.27, DESK + .012, -.628], [.28, DESK + .006, -.72], [.37, DESK + .006, -.9], [.4, DESK + .005, -1.12], [.4, DESK - .01, -1.21], [.4, DESK - .16, -1.22]], .0018, 40, 6));
  b.done();
  const kb = keyboard(S), pc = computer(S), mon = monitor(S, game), rt = router(S);
  // 台灯
  const lampG = new Bin(S), lm = std('#d8dcdf', .35, .6); lampG.add(lm, cyl(.075, .08, .015, 36), [-.76, DESK + .008, -.98]); lampG.add(lm, tube([[-.76, DESK, -.98], [-.78, 1.05, -1.0], [-.74, 1.28, -.98], [-.62, 1.33, -.92]], .007, 40, 10)); lampG.add(lm, cyl(.03, .075, .09, 32, true), [-.6, 1.3, -.91], [.25, 0, .35]); lampG.add(glow('#ffdca0', 2.4), sph(.032), [-.594, 1.285, -.905]); lampG.done();
  S.updateMatrixWorld(true);
  const kp = (x, y, z) => kb.kb.localToWorld(V(x, y, z)), pp = (x, y, z) => pc.pc.localToWorld(V(x, y, z)), rp = (x, y, z) => rt.g.localToWorld(V(x, y, z)), mp = (x, y, z) => mon.g.localToWorld(V(x, y, z));
  // 线缆：外皮看得见，信号沿同一条线走
  const cab = { usb: [kp(50, 12, -56), V(.075, DESK + .006, -.69), V(.24, DESK + .005, -.71), V(.42, DESK + .005, -.62), V(.56, DESK + .006, -.6), V(.625, DESK + .05, -.625), pp(236, 70, 30), pp(214, 70, 30)],
    lan: [pp(-218, 299.5, -66), pp(-236, 296, -66), pp(-262, 240, -60), V(.62, .62, -1.2), V(.2, .28, -1.2), V(-.5, .22, -1.2), V(-1.0, .5, -1.2), rp(-60, 60, -190), rp(-60, 22, -130), rp(-60, 21, -72)],
    wan: [rp(48, 21, -72), rp(48, 22, -130), rp(40, 90, -205), V(-1.29, .82, -1.225), V(-1.29, .95, -1.235)], fib: [V(-1.36, 1.09, -1.235), V(-1.37, 1.3, -1.24), V(-1.5, 1.4, -1.25), V(-1.55, 1.42, -1.4)],
    dp: [pp(-202, 202, 28), pp(-240, 200, 28), V(.5, .86, -1.17), V(.25, .8, -1.17), V(.1, .9, -1.1), mp(120, -80, -58)] };
  const cb = new Bin(S), jk = (c, r) => tube(c, r, 160, 10), blk = std('#1f2327', .6), blue = std('#3c6fa8', .5), yel = std('#e2b93b', .5); cb.add(blk, jk(cab.usb, .0026)); cb.add(std('#3a4046', .5), rbox(.012, .009, .026, .002), [...pp(226, 70, 30).toArray()]); cb.add(blue, jk(cab.lan, .003)); cb.add(yel, jk(cab.wan, .003)); cb.add(yel, jk(cab.fib, .0018)); cb.add(blk, jk(cab.dp, .0036)); for (const x of [-60, 48]) cb.add(std('#cfe3ea', .3), rbox(.012, .011, .026, .002), [...rp(x, 21, -78).toArray()]); cb.done();
  S.add(new THREE.HemisphereLight('#cdd9ea', '#5b4634', .55)); sun(S, '#fff0da', 2.3, [-1.7, 3.6, 2.2], [0, .8, -.8], 1.75, 2048);
  const lampL = new THREE.PointLight('#ffc98a', .55, 2.2, 2); lampL.position.set(-.58, 1.24, -.89); S.add(lampL); const inner = new THREE.PointLight('#cfeaff', .0, 1.2, 2); inner.position.copy(pp(60, 330, 85)); S.add(inner); const scrL = new THREE.PointLight('#9fd0c0', .22, 1.6, 2); scrL.position.set(-.06, 1.05, -.8); S.add(scrL);
  // 三张排队的画面
  const Q = new THREE.Group(); S.add(Q); const qm = [0, 1, 2].map(i => { const u = { m: { value: i === 2 ? game.old.texture : game.neu.texture }, f: { value: 1 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(.096, .054), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m; uniform float f; varying vec2 u; void main(){ vec2 c=floor(vec2(u.x*12.,(1.-u.y)*7.)); float n=(c.y*12.+c.x)/84.; vec3 t=n<f?texture2D(m,u).rgb*1.15:vec3(.05,.07,.09); vec2 b=min(u,1.-u)*vec2(16.,9.); if(min(b.x,b.y)<.18) t=vec3(.9,.95,1.); gl_FragColor=vec4(t,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.rotation.y = -Math.PI / 2; Q.add(m); m.userData.u = u; return m; });
  // 命令卡片、套信封
  const card = new THREE.Mesh(rbox(.15, .0946, .005, .002, 2), [0, 1, 2, 3, 4, 5].map(i => std(i === 4 ? '#fff' : '#d8662f', .4, 0, i === 4 ? { map: canvas(736, 464, (g, w, h) => { g.fillStyle = '#fdf6ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8662f'; g.fillRect(0, 0, w, 92); g.fillStyle = '#fff'; g.font = '800 50px ' + FONT; g.fillText('命令（几十字节）', 32, 64); g.font = '600 46px ' + FONT; [['技能槽', 'D'], ['目标坐标', '8231, 4120'], ['序号', '#1842']].forEach(([a, b], i) => { g.fillStyle = '#8a7768'; g.fillText(a, 34, 172 + i * 78); g.fillStyle = '#2a211b'; g.fillText(b, 290, 172 + i * 78); }); g.font = '500 32px ' + FONT; g.fillStyle = '#b0532a'; g.fillText('没有“闪现成功”四个字', 34, 436); }) } : {}))); card.castShadow = true; S.add(card);
  { const uv = card.geometry.attributes.uv; void uv; }
  const env4 = new THREE.Group(); S.add(env4); const shells = [['#EB6834', 1], ['#1BAF7A', 1.55], ['#3987E5', 2.15], ['#9a6be0', 2.8]].map(([c, s]) => { const m = new THREE.Group(), w = .03 * s, h = .013 * s + .002 * s, geo = rbox(w, h, h, .0016, 2); m.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity: s === 1 ? .95 : .2, roughness: .15, depthWrite: false, side: THREE.DoubleSide }))); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(box(w, h, h)), new THREE.LineBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5) }))); env4.add(m); m.userData.h = h; return m; });
  let gt = -9;
  return { S, kb, pc, mon, rt, cab, kp, pp, rp, mp, Q, qm, card, env4, shells, inner, game, frame(t, dt) { for (const f of pc.fans) f.rotateZ(dt * 9); if (gt < 0) { gt = 1; game.render(renderer, .6); } } };
}
export { fade };
