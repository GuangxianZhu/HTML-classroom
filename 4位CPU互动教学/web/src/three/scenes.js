// 第 1～11 课各自的三维场景。都只读这一课的状态 s，点开关发出去的按钮名和平面图一样，所以规则只有 basics.js 一份。
import { THREE, U, HUE, std, mesh, box, cyl, group, txt, rr, panel, putPanel, pcb, trace, ring, dip, led, glow, toggle, seg7, bits3, tube, ball, chute, glass, sign } from './kit.js';
import { controlSignals, fullAdder } from '../core.js';
import { SRC } from '../board.js';
import { machine } from './machine.js';

const bit = (v, i) => (v >> i) & 1;
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ─── 1a 电池、闸刀开关、小灯泡 ───
function lampScene(ctx) {
  const root = group(), wood = std(0xb98a56, 0.62), brass = std(0xd0a545, 0.28, 0.95), blk = std(0x1f2226, 0.45), red = std(0xc93a2f, 0.42), cu = std(0xc77b45, 0.3, 0.9);
  root.add(mesh(box(40, 1, 25, 0.35), wood, 20, -0.5, 12.5));
  // 电池：横躺在电池盒里，正极朝后
  const cell = group(mesh(cyl(1.75, 9.6, 40), std(0x20242a, 0.35, 0.25)), mesh(cyl(1.77, 2.9, 40), std(0xc98a3a, 0.28, 0.75), 0, 3.4, 0), mesh(cyl(0.62, 0.6, 24), brass, 0, 5.05, 0));
  cell.rotation.x = -Math.PI / 2; at(cell, 6, 2.2, 13); root.add(cell, mesh(box(4.6, 0.7, 12, 0.2), blk, 6, 0.35, 13), mesh(box(4.6, 3.2, 0.5, 0.15), blk, 6, 1.6, 7.2), mesh(box(4.6, 3.2, 0.5, 0.15), blk, 6, 1.6, 18.8));
  root.add(at(sign('电池', { h: 1.7 }), 6, 5.6, 15));
  // 闸刀开关
  const sw = group(mesh(box(13, 0.9, 5.4, 0.3), std(0xe9e6df, 0.35), 0, 0.45, 0)), arm = group();
  for (const x of [-4, 4]) for (const z of [-0.42, 0.42]) sw.add(mesh(box(0.9, 1.9, 0.22, 0.05), brass, x, 1.7, z));
  for (const x of [-5.4, 5.4]) sw.add(mesh(cyl(0.6, 0.5, 6), brass, x, 1.1, 0));
  arm.add(mesh(box(9.2, 0.75, 0.34, 0.06), cu, 4.2, 0, 0), mesh(cyl(0.6, 3.4, 24, 0.75), blk, 10.2, 0, 0)); arm.children[1].rotation.z = -Math.PI / 2; at(arm, -4, 2.1, 0); sw.add(arm); at(sw, 20, 0, 5); root.add(sw);
  ctx.hit(sw, 'a', [18, 9, 6.5], [1.5, 4, 0]);
  // 灯泡
  const L = group(mesh(cyl(2.6, 1.3, 40), blk, 0, 0.65, 0), mesh(cyl(1.35, 1.9, 32), brass, 0, 2.1, 0)), g = glass(0.24), bulb = [[1.15, 0], [1.25, 0.6], [2.1, 2.0], [2.5, 3.4], [2.25, 4.8], [1.3, 5.8], [0.001, 6.15]].map(([a, b]) => new THREE.Vector2(a, b));
  for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(1.38, 0.13, 8, 32), brass, 0, 1.5 + i * 0.5, 0); t.rotation.x = Math.PI / 2; L.add(t); }
  const gl = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(bulb).getPoints(30), 40), g, 0, 3, 0, false); gl.renderOrder = 3;
  const fil = std(0x5b5145, 0.5, 0.4, { emissive: 0xffb347, emissiveIntensity: 0 }), coil = []; for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 14; coil.push([-1.1 + (i / 60) * 2.2, 6.3 + Math.sin(a) * 0.16 + 0.35 * Math.sin((i / 60) * Math.PI), Math.cos(a) * 0.16]); }
  L.add(tube(coil, 0.07, fil, 240), tube([[-0.45, 3, 0], [-0.6, 4.6, 0], [-1.1, 6.3, 0]], 0.06, std(0x999999, 0.3, 0.9), 12), tube([[0.45, 3, 0], [0.6, 4.6, 0], [1.1, 6.3, 0]], 0.06, std(0x999999, 0.3, 0.9), 12), gl);
  const h = glow(0xffb84a, 13); h.position.y = 6.3; const pl = new THREE.PointLight(0xffc470, 0, 60, 1.4); pl.position.set(0, 6.6, 0); L.add(h, pl); at(L, 34, 0, 13); root.add(L);
  // 导线
  const W1 = tube([[6, 2.2, 6.9], [6, 1.6, 4.6], [9, 0.5, 3.6], [13, 0.6, 4.6], [14.6, 1.3, 5]], 0.26, red), W2 = tube([[25.4, 1.3, 5], [29, 0.5, 4.8], [33.4, 0.4, 6.5], [34, 0.7, 10.2]], 0.26, red), W3 = tube([[34, 0.7, 15.8], [33, 0.35, 20.5], [27, 0.3, 22.4], [14, 0.3, 22.4], [7.4, 0.4, 21.6], [6, 1.8, 19.2]], 0.26, blk);
  root.add(W1, W2, W3);
  const num = seg7(200, 145, 70, 76, 1, { high: 1.2 }); root.add(num);
  const beads = Array.from({ length: 16 }, () => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd43b, toneMapped: false })); root.add(b); return b; });
  let on = 0, ph = 0, t0;
  const place = () => beads.forEach((b, i) => { const W = i < 3 ? W1 : i < 7 ? W2 : W3, n = i < 3 ? 3 : i < 7 ? 4 : 9, j = i < 3 ? i : i < 7 ? i - 3 : i - 7; W.curve.getPointAt(((j + ph) / n) % 1, b.position); b.position.y += 0.35; b.visible = !!on; });
  return {
    root, box: [0, -1, 0, 40, 8.5, 25], floor: -1.02, el: 0.72, az: 0.16, caption: '点闸刀，合上或拉开。黄点顺着导线跑，表示有电在流。',
    update(s) {
      on = s.a; const a = on ? 0 : 0.72; if (t0 === undefined) arm.rotation.z = a; else ctx.to(arm.rotation, 'z', a, 240); t0 = 1; num.set(s.a);
      fil.emissiveIntensity = on ? 3 : 0; h.material.opacity = on ? 0.6 : 0; h.visible = !!on; g.opacity = on ? 0.36 : 0.22; g.emissive.set(on ? 0x8a5a14 : 0); if (ctx.calm) pl.intensity = on ? 110 : 0; else ctx.to(pl, 'intensity', on ? 110 : 0, 200); place();
    },
    live: () => on, tick(dt) { ph = (ph + dt * 0.55) % 9; place(); },
  };
}

// ─── 1b 晶体管（剖开的一个 NMOS，尺寸比例为了看清楚做了夸张） ───
function transistor(ctx) {
  const root = group(), si = std(0x6f7f95, 0.5, 0.15), well = std(0x3b9a78, 0.5, 0.05), ox = std(0xe8f3f8, 0.15, 0, { transparent: true, opacity: 0.75 }), gate = std(0x9a4b3a, 0.45, 0.2, { emissive: 0xff5a00, emissiveIntensity: 0 }), al = std(0xd3d8dd, 0.42, 0.35);
  root.add(mesh(box(36, 9, 15, 0.12), si, 20, 0, 7.5), mesh(box(9.5, 3.4, 15.06, 0.1), well, 8, 2.85, 7.51), mesh(box(9.5, 3.4, 15.06, 0.1), well, 32, 2.85, 7.51));
  root.add(mesh(box(15.4, 0.55, 15, 0.04), ox, 20, 4.8, 7.5), mesh(box(14.6, 2.6, 15, 0.12), gate, 20, 6.4, 7.5));
  for (const x of [7, 33]) root.add(mesh(box(4.6, 5.2, 11, 0.15), al, x, 7.1, 7.5)); root.add(mesh(box(4.6, 2.2, 11, 0.15), al, 20, 8.8, 7.5));
  const ch = mesh(box(15.2, 0.5, 15.12, 0.03), std(0x4dd0ff, 0.4, 0, { emissive: 0x18a8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.95 }), 20, 4.26, 7.53, false); root.add(ch);
  const lab = (s, x, y, z, o) => root.add(at(sign(s, { h: 1.75, ...o }), x, y, z));
  lab('电从这边进', 6.5, 12, 7.5); lab('从这边出', 33.5, 12, 7.5); lab('控制线（栅极）', 20, 13, 7.5, { bg: '#fff1e6', f: '#c2410c' }); lab('硅片', 20, -1.6, 15.3, { h: 1.5 });
  const shut = sign('没有通路，断开', { h: 1.7, bg: '#495057', f: '#fff' }), go = sign('多出一条通路，接通', { h: 1.7, bg: '#1971c2', f: '#fff' }); at(shut, 20, 1.6, 15.3); at(go, 20, 1.6, 15.3); root.add(shut, go);
  const N = 54, em = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, toneMapped: false }), N), M = new THREE.Matrix4(); em.frustumCulled = false; root.add(em);
  let on = 0, p = 0;
  const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const place = () => { for (let i = 0; i < N; i++) {
    let x, y, z = 15.2 - (i % 3 === 0 ? 0 : rnd(i, 3) * 0.3);
    if (on) { const u = (i / N + p + rnd(i, 1) * 0.02) % 1; x = 4.4 + u * 31.2; const edge = Math.min(1, Math.max(0, Math.max(12.6 - x, x - 27.4) / 5)); y = 4.27 - edge * rnd(i, 2) * 2.4; }
    else { const L = i % 2; x = (L ? 28.2 : 4.2) + rnd(i, 1) * 7.6; y = 1.7 + rnd(i, 2) * 2.4; }
    em.setMatrixAt(i, M.makeTranslation(x, y, z)); } em.instanceMatrix.needsUpdate = true; };
  ctx.hit(root, 'a', [16, 8, 15], [20, 8, 7.5]);
  return {
    root, box: [2, -4.5, 0, 38, 14, 15], floor: -4.52, el: 0.42, az: 0.3, caption: '芯片里的开关（晶体管）剖开的样子，真的只有几十纳米大，头发丝的千分之一。浅蓝小点是电子。点中间的控制线试试。',
    update(s) { on = s.a; ch.visible = !!on; go.visible = !!on; shut.visible = !on; gate.emissiveIntensity = on ? 0.9 : 0; gate.color.set(on ? 0xe8590c : 0x9a4b3a); place(); },
    live: () => on, tick(dt) { p = (p + dt * 0.16) % 1; place(); },
  };
}

// ─── 2 四根线凑成数：灯亮几格就加几 ───
function fourScene(ctx) {
  const root = group(pcb(400, 346, (g) => { ['8', '4', '2', '1'].forEach((t, j) => txt(g, `代表 ${t}`, 62 + j * 92, 273, 15, { b: 1 })); txt(g, '加起来', 116, 312, 18, { b: 1 }); })), sws = [], lds = [], trs = [], cubes = [];
  const off = std(0x9fb2ad, 0.3, 0, { transparent: true, opacity: 0.16, depthWrite: false }), on = [0xff8a2b, 0xffa94d].map((c) => std(c, 0.45, 0, { emissive: 0xff6a00, emissiveIntensity: 0.25 })), geo = box(3.1, 1.35, 3.1, 0.16);
  [3, 2, 1, 0].forEach((i, j) => {
    const x = 62 + j * 92; sws[i] = toggle(ctx, x, 214, `b${i}`, { w: 42 }); lds[i] = led(x, 160, 0xff3b30, 0.8); trs[i] = trace([[x, 200], [x, 86]]); root.add(sws[i], lds[i], trs[i]);
    cubes[i] = Array.from({ length: 1 << i }, (_, n) => { const m = mesh(geo, off, x * U, 0.8 + n * 1.45, 6.4); root.add(m); return m; });
  });
  const sum = seg7(236, 312, 110, 50, 2); root.add(sum, bits3([['e', 372, 296], ['c', 24, 290], ['r', 24, 306]]));
  return { root, box: [0, -1.5, 0, 40, 12, 34.6], floor: -1.5, el: 0.72, caption: '一个开关管一摞方块：8 块、4 块、2 块、1 块。拨上去，那一摞就算进来。',
    update(s) { [0, 1, 2, 3].forEach((i) => { const v = bit(s.v, i); sws[i].set(v); lds[i].set(v); trs[i].set(v ? 'on' : 'off'); cubes[i].forEach((m, n) => { m.material = v ? on[n % 2] : off; m.castShadow = !!v; }); }); sum.set(s.v); } };
}

// ─── 3 三种门 ───
function gateScene(ctx) {
  const rows = [['与', 'AND', 54, (a, b) => a & b, '都是 1 才亮'], ['或', 'OR', 134, (a, b) => a | b, '有 1 就亮'], ['异或', 'XOR', 214, (a, b) => a ^ b, '不一样才亮']];
  const root = group(pcb(400, 340, (g) => { rows.forEach(([, , y, , t]) => txt(g, t, 332, y + 32, 14)); txt(g, 'A', 16, 319, 18, { b: 1 }); txt(g, 'B', 142, 319, 18, { b: 1 }); }));
  const A = toggle(ctx, 48, 284, 'a', { w: 42 }), B = toggle(ctx, 108, 284, 'b', { w: 42 }); root.add(A, B, bits3([['c', 200, 300], ['r', 220, 300], ['r', 240, 300], ['e', 366, 300]]));
  const tr = rows.map(([n, e, y, f]) => { const o = { f, a: trace([[48, y - 12], [140, y - 12]], { y: 0.09 }), b: trace([[108, y + 12], [140, y + 12]]), q: trace([[244, y], [322, y]]), l: led(332, y, 0xff3b30, 0.85) }; root.add(o.a, o.b, o.q, o.l, dip(194, y, 104, 46, n, { sub: `${e} 门`, size: 19 })); return o; });
  const ba = trace([[48, 262], [48, 42]], { y: 0.07 }), bb = trace([[108, 262], [108, 66]]); root.add(ba, bb);
  return { root, box: [0, -1.5, 0, 40, 3, 34], floor: -1.5, el: 0.95, caption: '真的门就长这样：黑色小芯片，里面是接好的开关。三颗芯片同时看着 A 和 B，各说各的结论。',
    update({ a, b }) { A.set(a); B.set(b); const t = (m, v) => m.set(v ? 'on' : 'off'); t(ba, a); t(bb, b); tr.forEach((o) => { const v = o.f(a, b); t(o.a, a); t(o.b, b); t(o.q, v); o.l.set(v); }); } };
}

// ─── 4 一位加法 ───
function halfScene(ctx) {
  const root = group(pcb(400, 270, (g) => { txt(g, 'A', 76, 106, 18, { b: 1 }); txt(g, 'B', 76, 212, 18, { b: 1 }); txt(g, '本位', 340, 36, 15, { b: 1 }); txt(g, '进位', 340, 142, 15, { b: 1 }); txt(g, '结果', 130, 240, 16, { b: 1 }); }));
  const A = toggle(ctx, 42, 70, 'a', { w: 42 }), B = toggle(ctx, 42, 176, 'b', { w: 42 }), T = { a1: trace([[60, 64], [160, 64]]), a2: trace([[118, 64], [118, 164], [160, 164]], { y: 0.09 }), b1: trace([[60, 188], [160, 188]]), b2: trace([[94, 188], [94, 88], [160, 88]], { y: 0.07 }), x: trace([[258, 76], [318, 76]]), c: trace([[258, 176], [318, 176]]) };
  const X = led(340, 76, 0xff3b30, 0.9), C = led(340, 176, 0xff3b30, 0.9), N = seg7(216, 236, 96, 46, 2); root.add(A, B, X, C, N, ...Object.values(T), dip(208, 76, 100, 50, '异或', { sub: 'XOR 门', size: 18 }), dip(208, 176, 100, 50, '与', { sub: 'AND 门', size: 18 }), bits3([['e', 366, 240], ['r', 320, 240], ['c', 300, 240]]));
  return { root, box: [0, -1.5, 0, 40, 3, 27], floor: -1.5, el: 0.95, caption: '拨 A 和 B。上面的芯片管本位，下面的管进位，两盏灯合起来就是答案。（数码管显示的是平时写法）',
    update({ a, b }) { A.set(a); B.set(b); const t = (m, v) => m.set(v ? 'on' : 'off'); t(T.a1, a); t(T.a2, a); t(T.b1, b); t(T.b2, b); t(T.x, a ^ b); t(T.c, a & b); X.set(a ^ b); C.set(a & b); N.set(a + b); } };
}

// ─── 5 四位加法 ───
function addScene(ctx) {
  const X = (i) => 340 - i * 80, root = group(pcb(400, 356, (g) => { ['1', '2', '4', '8'].forEach((t, i) => txt(g, t, X(i) + 25, 270, 14, { f: '#c9d8d0', b: 1 })); txt(g, 'A', 32, 60, 18, { b: 1 }); txt(g, 'B', 32, 146, 18, { b: 1 }); txt(g, '进位', 34, 226, 13); txt(g, 'A + B =', 126, 322, 18, { b: 1 }); }));
  const c = [0, 1, 2, 3].map((i) => {
    const x = X(i), o = { a: toggle(ctx, x, 36, `a${i}`, { w: 36 }), b: toggle(ctx, x, 122, `b${i}`, { w: 36 }), down: trace([[x, 164], [x, 178]], { arrow: true }), chip: dip(x, 202, 54, 40, '加法', { pins: 4, size: 14 }), q: trace([[x, 226], [x, 252]], { arrow: true }), l: led(x, 268, 0xff3b30, 0.9), car: trace([[x - 30, 206], [x - 50, 206]], { arrow: true, w: 0.55 }), r: ring(x - 38, 4, 76, 284) };
    root.add(...Object.values(o)); return o;
  });
  const N = seg7(222, 320, 100, 44, 2), bead = ball(ctx, 1, 0xff7a1a, 1.0); bead.visible = false; root.add(N, bead, bits3([['e', 366, 322], ['r', 316, 322]])); let k0 = 0;
  return { root, box: [0, -1.5, 0, 40, 3.5, 35.6], floor: -1.5, el: 0.95, caption: '四颗加法芯片排一排。点“算下一列”，看进位小球从右边滚到左边。',
    update(s) {
      let cy = 0, r = 0; const cs = [0];
      c.forEach((o, i) => { const a = bit(s.a, i), b = bit(s.b, i), [q, n] = fullAdder(a, b, cy), done = i < s.k; o.a.set(a); o.b.set(b); o.down.set(a || b ? (done ? 'on' : 'past') : 'off'); o.chip.label.set(done ? `${a + b + cy} 个 1` : '加法'); o.q.set(done && q ? 'on' : 'off'); o.l.set(done && q); o.car.set(done && n ? 'on' : 'off'); o.r.visible = i === s.k - 1; cy = n; cs.push(n); r += q << i; });
      N.set(s.k === 4 ? r : null); bead.visible = false;
      if (s.k > k0 && s.k > 0 && cs[s.k]) { const x = X(s.k - 1) * U; bead.visible = !ctx.calm; ctx.tween(600, (u) => bead.position.set(x - 3 - 2.6 * u, 1.6 + Math.sin(u * Math.PI) * 1.2, 20.6), () => { bead.visible = false; }); } k0 = s.k;
    } };
}

// ─── 7 岔路口：两条滑道，一根横梁同时管两块挡板 ───
function forkScene(ctx) {
  const root = group(), wood = std(0xd9b88a, 0.6), dark = std(0x2b3036, 0.4, 0.3), steel = std(0xc4c9ce, 0.28, 0.9);
  root.add(mesh(box(42, 1, 27, 0.4), std(0x8a9aa6, 0.7), 21, -0.5, 13.5));
  const P = [5.5, 16.5], paths = P.map((z) => [[2, 7.4, z], [16, 5.6, z], [25, 4.2, 11], [35, 2.6, 11]]);
  paths.forEach((p) => { root.add(chute(p[0], p[1]), chute(p[1], [24.4, 4.3, 11 + (p[1][2] - 11) * 0.07])); }); root.add(chute([24.6, 4.26, 11], [34, 2.8, 11], 3.6));
  for (const [x, z, h] of [[4, 5.5, 6.8], [14, 5.5, 5.5], [4, 16.5, 6.8], [14, 16.5, 5.5], [25, 11, 3.8], [32, 11, 2.7]]) root.add(mesh(cyl(0.45, h, 16), steel, x, h / 2, z));
  // 横梁 + 两块挡板
  const Xg = 13.4, beam = group(mesh(box(0.8, 0.7, 12.6, 0.15), std(0xff7a1a, 0.4), 0, 0, 0), mesh(cyl(0.7, 1.4, 24), steel, 0, 0, 0)); beam.children[1].rotation.z = Math.PI / 2; at(beam, Xg, 12, 11);
  root.add(beam, mesh(cyl(0.5, 12, 18), dark, Xg, 6, 11)); const gates = P.map((z, i) => { const g = group(mesh(box(0.4, 3.6, 2.7, 0.08), std(i ? 0x1971c2 : 0x2f9e44, 0.4), 0, 0, 0), mesh(cyl(0.12, 3, 10), steel, 0, 3, 0)); at(g, Xg, 7.8, z); root.add(g); return g; });
  const wait = [ball(ctx, 3, 0x2f9e44, 1.35), ball(ctx, 4, 0x1971c2, 1.35)], run = [ball(ctx, 3, 0x2f9e44, 1.35), ball(ctx, 4, 0x1971c2, 1.35)]; root.add(...wait, ...run);
  const st = 0.68; const pos = (i, u) => { const p = paths[i], w = [Math.hypot(14, 0), Math.hypot(9, 5.5), 10], tot = w[0] + w[1] + w[2]; let d = u * tot, k = 0; while (k < 2 && d > w[k]) d -= w[k++]; const t = Math.min(1, d / w[k]); return p[k].map((v, j) => v + (p[k + 1][j] - v) * t + (j === 1 ? 1.35 : 0)); };
  const start = st * 14 / 34.5; wait.forEach((b, i) => b.position.set(...pos(i, start)));
  const cup = group(mesh(new THREE.CylinderGeometry(2.6, 2.1, 3.2, 36, 1, true), glass(0.35), 0, 1.6, 0, false), mesh(cyl(2.1, 0.3, 36), dark, 0, 0.15, 0)); at(cup, 37, 0, 11); root.add(cup); const end = [37, 1.7, 11];
  const tg = toggle(ctx, 210, 232, 's', { w: 46 }), N = seg7(370, 222, 62, 62, 1, { high: 1.1 }); root.add(tg, N, mesh(box(0.35, 0.35, 11, 0.1), std(0xff7a1a, 0.45), 17.5, 0.2, 17.8), mesh(box(4.3, 0.35, 0.35, 0.1), std(0xff7a1a, 0.45), 15.4, 0.2, 12.2));
  root.add(at(sign('指令里的数字', { h: 1.6, f: '#2b7a3b' }), 5, 11.4, 5.5), at(sign('计算结果', { h: 1.6, f: '#1864ab' }), 4.5, 11.2, 16.5), at(sign('控制线', { h: 1.6, f: '#c2410c', bg: '#fff1e6' }), 27.4, 1.6, 23.5)); let old;
  return { root, box: [0, -1, 0, 42, 13, 27], floor: -1.02, el: 0.68, az: 0.12, caption: '横梁一歪，一块挡板抬起，另一块落下，所以永远只有一个球能过去。没过去的那个还在原地等着。',
    update(s) {
      const q = s.s, tilt = q ? 1 : -1, first = old === undefined, go = first ? (o, k, v) => { o[k] = v; } : (o, k, v) => ctx.to(o, k, v, 260); tg.set(q);
      go(beam.rotation, 'x', tilt * -0.42); gates.forEach((g, i) => go(g.position, 'y', (i === q ? 9.9 : 7.55))); if (old === q) return; old = q; wait[q].visible = false; wait[1 - q].visible = true;
      run[1 - q].visible = false; run[q].visible = true; N.set(first ? (q ? 4 : 3) : null); if (first) { run[q].position.set(...end); return; }
      ctx.tween(1200, (u) => { if (old !== q) return; const v = Math.max(0, (u - 0.18) / 0.82); if (v < 0.86) run[q].position.set(...pos(q, start + (1 - start) * (v / 0.86))); else { const k = (v - 0.86) / 0.14, a = pos(q, 1); run[q].position.set(a[0] + (end[0] - a[0]) * k, a[1] + (end[1] - a[1]) * k * k, 11); } }, () => { if (old === q) N.set(q ? 4 : 3); });
    } };
}

// ─── 8 带盖子的盒子 ───
function boxScene(ctx) {
  const root = group(), base = std(0x8a9aa6, 0.7), dark = std(0x2b3036, 0.4, 0.3), steel = std(0xc4c9ce, 0.28, 0.9);
  root.add(mesh(box(40, 1, 22, 0.4), base, 20, -0.5, 11));
  // 左：外面来的数停在托盘上
  root.add(mesh(cyl(2.4, 0.6, 40, 2.1), dark, 6.5, 5.3, 8), mesh(cyl(0.7, 5, 20), steel, 6.5, 2.5, 8), at(sign('外面来的数', { h: 1.55 }), 6.5, 10.4, 8)); const out = ball(ctx, 3, 0x1971c2, 1.7); at(out, 6.5, 7.3, 8); root.add(out);
  // 中：玻璃盒，后沿带合页的盖子
  const G = glass(0.22), bx = 20, bz = 8, w = 7, h = 6; root.add(mesh(box(w + 0.8, 0.6, w + 0.8, 0.15), dark, bx, 0.3, bz)); for (const [x, z, a, b] of [[0, w / 2, w, 0.25], [0, -w / 2, w, 0.25], [w / 2, 0, 0.25, w], [-w / 2, 0, 0.25, w]]) root.add(mesh(box(a, h, b, 0), G, bx + x, 0.6 + h / 2, bz + z, false));
  for (const x of [-1, 1]) for (const z of [-1, 1]) root.add(mesh(box(0.4, h, 0.4, 0.08), steel, bx + (x * w) / 2, 0.6 + h / 2, bz + (z * w) / 2));
  const lid = group(mesh(box(w + 0.5, 0.45, w + 0.5, 0.12), std(0x2f9e44, 0.4), 0, 0, w / 2 + 0.2), mesh(cyl(0.3, w, 16), steel, 0, 0, 0), mesh(box(1.6, 0.5, 0.6, 0.1), steel, 0, 0.35, w - 0.2)); lid.children[1].rotation.z = Math.PI / 2; at(lid, bx, h + 0.95, bz - w / 2 - 0.2); root.add(lid);
  ctx.hit(root, 'we', [w + 1.6, h + 3.5, w + 1], [bx, h / 2 + 1.4, bz]);
  const inn = ball(ctx, 0, 0xff7a1a, 1.7), fly = ball(ctx, 3, 0x1971c2, 1.7); at(inn, bx, 2.35, bz); fly.visible = false; root.add(inn, fly, at(sign('盒子里', { h: 1.55 }), bx, -0.1, 14.3));
  // 右：时钟按钮
  const btn = group(mesh(cyl(2.3, 1.3, 40, 2.0), std(0xd9362b, 0.32), 0, 0, 0)); at(btn, 33, 2.1, 9); root.add(btn, mesh(box(7, 1.7, 7, 0.3), std(0xf2c230, 0.45), 33, 0.85, 9), mesh(cyl(2.6, 0.4, 40), dark, 33, 1.75, 9), at(sign('时钟：咔哒', { h: 1.55, f: '#b3261e' }), 33, 5.8, 9)); ctx.hit(root, 'clk', [7.5, 5, 7.5], [33, 2, 9]); const lp = led(330, 165, 0x40ff6a, 0.7); root.add(lp);
  let q0, n0 = 0, turn = 0;
  return { root, box: [0, -1, 1, 40, 13.6, 18.5], floor: -1.02, el: 0.5, az: 0, caption: '点盖子能开关，点红按钮就是“咔哒”。盖着盖子，球会被弹回来。想看先后顺序，切回平面图看时序图。',
    update(s) {
      const first = q0 === undefined, id = ++turn, a = s.we ? -1.75 : 0; out.set(s.x); if (first) { lid.rotation.x = a; inn.set(s.q); } else ctx.to(lid.rotation, 'x', a, 280); fly.visible = false;
      if (!first && s.n > n0 && !ctx.calm) {
        const x = s.x, ok = s.we; ctx.tween(200, (u) => { btn.position.y = 2.1 - Math.sin(u * Math.PI) * 0.7; }); lp.set(1); fly.set(x); fly.visible = true; const top = ok ? 2.35 : h + 2.9;
        ctx.tween(700, (u) => { if (id !== turn) return; const k = ok ? u : u < 0.6 ? u / 0.6 : 1 - (u - 0.6) / 0.4; fly.position.set(6.5 + (bx - 6.5) * k, 7.3 + (top - 7.3) * k * k + Math.sin(k * Math.PI) * 4.6, 8); if (ok && u > 0.72) inn.scale.setScalar(Math.max(0.01, 1 - (u - 0.72) / 0.2)); }, () => { lp.set(0); if (id !== turn) return; fly.visible = false; inn.scale.setScalar(1); inn.set(s.q); });
      } else { inn.scale.setScalar(1); inn.set(s.q); lp.set(0); }
      q0 = s.q; n0 = s.n;
    } };
}

// ─── 9 八个盒子，两根指针各点一个 ───
function addrScene(ctx, REG) {
  const X = (i) => 27 + i * 49.4, root = group(pcb(400, 330, (g) => { REG.forEach((_, i) => txt(g, `R${i}`, X(i), 140, 16, { b: 1 })); [['数1', HUE.A, 174], ['数2', HUE.B, 372]].forEach(([t, c, x]) => { txt(g, t, x, 212, 18, { b: 1, f: c }); txt(g, '几号', x, 234, 15, { f: c }); }); ['4', '2', '1'].forEach((t, j) => { txt(g, t, 26 + j * 48, 274, 13, { f: '#c9d8d0' }); txt(g, t, 226 + j * 48, 274, 13, { f: '#c9d8d0' }); }); }));
  const G = glass(0.2), rim = std(0x2b3036, 0.4, 0.3), balls = REG.map((v, i) => { const x = X(i) * U; root.add(mesh(box(4.5, 0.4, 4.7, 0.1), rim, x, 0.2, 10), mesh(box(4.4, 3.3, 0.16, 0), G, x, 2, 12.2, false), mesh(box(4.4, 3.3, 0.16, 0), G, x, 2, 7.8, false)); const b = ball(ctx, v, 0x8d99a3, 1.45); at(b, x, 1.95, 10); root.add(b); return b; });
  for (let i = 0; i <= 8; i++) root.add(mesh(box(0.2, 3.5, 4.6, 0.04), rim, (X(i) - 24.7) * U, 1.9, 10));
  const col = { A: 0x37b24d, B: 0x845ef7 }, rail = std(0xb9bfc5, 0.28, 0.9), arr = {};
  for (const [k, y, z] of [['A', 8.6, 8.6], ['B', 8.6, 11.4]]) { root.add(mesh(box(39, 0.4, 0.4, 0.1), rail, 20, y, z)); const m = std(col[k], 0.35, 0, { emissive: col[k], emissiveIntensity: 0.35 }); arr[k] = at(group(mesh(box(1.5, 1.1, 1.1, 0.15), m, 0, 0, 0), mesh(cyl(0.22, 2.2, 14), m, 0, -1.4, 0), mesh(new THREE.CylinderGeometry(0.8, 0.02, 1.5, 24), m, 0, -3.0, 0), at(sign(k === 'A' ? '数1' : '数2', { h: 1.5, f: '#fff', bg: k === 'A' ? '#2f9e44' : '#7048e8' }), 0, k === 'A' ? 1.9 : 1.9, k === 'A' ? -0.4 : 0.4)), 2.7, y, z); root.add(arr[k]); }
  for (const x of [0.6, 39.4]) root.add(mesh(box(0.6, 8.8, 0.6, 0.1), rail, x, 4.4, 10), mesh(box(0.6, 0.5, 3.6, 0.1), rail, x, 8.6, 10));
  const tg = { A: [], B: [] }; for (const [k, x0] of [['A', 26], ['B', 226]]) [2, 1, 0].forEach((i, j) => { tg[k][i] = toggle(ctx, x0 + j * 48, 220, `${k}${i}`, { w: 40, color: k === 'A' ? HUE.A : HUE.B }); root.add(tg[k][i]); });
  const NA = seg7(100, 306, 74, 44, 2, { color: '#51e06a' }), NB = seg7(300, 306, 74, 44, 2, { color: '#b79bff' }); root.add(NA, NB, at(sign('拿出', { h: 1.4 }), 4.2, 0.8, 29.8), at(sign('拿出', { h: 1.4 }), 24.2, 0.8, 29.8)); let was;
  return { root, box: [0, -1.5, 5, 40, 11.4, 33], floor: -1.5, el: 0.78, caption: '八个盒子装着八个数。拨三个开关写出编号，指针就滑到那一个盒子上。',
    update(s) { for (const k of ['A', 'B']) { [0, 1, 2].forEach((i) => tg[k][i].set(bit(s[k], i))); const x = X(s[k]) * U; if (!was) arr[k].position.x = x; else ctx.to(arr[k].position, 'x', x, 420); } was = 1; balls.forEach((b, i) => b.children[0].material.color.set(i === s.A ? 0x37b24d : i === s.B ? 0x845ef7 : 0x8d99a3)); NA.set(REG[s.A]); NB.set(REG[s.B]); } };
}

// ─── 11 指令面板：16 个开关 ───
function panelScene(ctx) {
  const seg = [['做什么', 'op', 12, 0xc92a2a], ['存到几号', 'D', 8, 0x1971c2], ['数1 几号', 'A', 4, 0x2f9e44], ['数2/数字', 'B', 0, 0x7048e8]], root = group(pcb(416, 300, (g) => { seg.forEach(([t, k], j) => { rr(g, 8 + j * 101, 10, 97, 164, 6, null, HUE[k], 2); txt(g, t, 56 + j * 101, 107, 14.5, { b: 1, f: HUE[k] }); }); txt(g, '领班查表以后，开关这样拨：', 20, 200, 14, { a: 'left', b: 1 }); }));
  const sw = [], hx = [];
  seg.forEach(([, k, sh, c], j) => { for (let i = 0; i < 4; i++) { const b = sh + 3 - i; sw[b] = toggle(ctx, 20 + j * 101 + i * 24.4, 64, `i${b}`, { w: 24, color: b === 11 || b === 7 ? '#8a969c' : HUE[k] }); root.add(sw[b]); } hx[j] = seg7(56 + j * 101, 147, 44, 42, 1, { hex: true, color: HUE[k] }); root.add(hx[j]); });
  const names = ['盖子', '岔路口', '计算器', '屏幕'], out = names.map((n, i) => { const x = 58 + i * 100, p = putPanel(panel(92, 58, (g, [v, on]) => { rr(g, 1, 1, 90, 56, 5, '#0d1013', on ? HUE.on : '#3a4247', 2); txt(g, n, 46, 17, 13, { f: '#aab5bb' }); txt(g, v, 46, 39, 16, { b: 1, f: on ? HUE.on : '#8b979d' }); }), x * U, 0.82, 24.6); root.add(mesh(box(9.4, 0.7, 6, 0.12), std(0x1c1f23, 0.48), x * U, 0.4, 24.6), p); return p; });
  return { root, box: [0, -1.5, 0, 41.6, 3, 30], floor: -1.5, el: 1.0, caption: '16 个开关就是一条指令。早年的电脑真的这样一格一格拨程序。拨红色那组，看下面四项怎么变。',
    update(s) { for (let b = 0; b < 16; b++) sw[b].set(bit(s.code, b)); [12, 8, 4, 0].forEach((sh, j) => hx[j].set((s.code >> sh) & 15)); const q = controlSignals(s.code >> 12), al = q.WE && q.RSS === 1; [[q.WE ? '开' : '关', q.WE], [q.WE ? SRC[q.RSS] : '不用', q.WE], [al ? { 0: '异或', 1: '与', 2: '或', 3: q.SUB ? '减' : '加' }[q.AFS] : '不用', al], [q.DWE ? '写' : '不写', q.DWE]].forEach(([v, on], i) => out[i].set([v, !!on])); } };
}

// 每课一到两个场景。frame 有的课（指令段）和第 10 课用同一块电路板
const board = (get) => ({ data: get, make: (ctx, d) => machine(ctx, d) });
export function scenesOf(lesson) {
  const own = {
    wire: [{ name: '手拨的开关', make: lampScene }, { name: '芯片里的开关', make: transistor }], bits: [{ make: fourScene }], gate: [{ make: gateScene }], half: [{ make: halfScene }], add: [{ make: addScene }],
    mux: [{ make: forkScene }], clock: [{ make: boxScene }], addr: [{ make: (c) => addrScene(c, lesson.regs) }], instr: [{ make: panelScene }],
    hand: [board((s) => lesson.board(s))],
  }[lesson.key];
  return own ?? (lesson.frame ? [board((s) => lesson.frame(s).b)] : null);
}
