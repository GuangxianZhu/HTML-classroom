// 三里岛 2 号机的那只泄压阀：稳压器 → 截止阀 → 泄压阀（剖开）→ 排水罐。外形示意，1 单位约 1 m
import {THREE, V3, TAU, M, P, glass, put, cyl, box, ball, lathe, torus, pipe, flange, plaque, gauge, smoke, sun, rig, rough, mottle, rbox, rod, shadowAll} from '../parts3.js';
import {makeStage, studioEnv} from '../stage3.js';
import {clamp, lerp} from '../ui.js';
export function makeValve(host) {
  const S = makeStage(host, {fov: 34, exposure: 1.02, orbit: {min: -.2, max: .8}}); if (!S) return null; const {scene, r} = S;
  scene.background = new THREE.Color('#2a2f33'); scene.fog = new THREE.Fog('#2a2f33', 14, 34); scene.environment = studioEnv(r, '#cfd8dc', '#34383b', [[3, 4, 3, 9], [-4, 3, 2, 5], [0, 5, -3, 3]]); scene.environmentIntensity = .62;
  const jacket = M('#c3c8ca', .75, .42, {normalMap: rough(4, .5, 3), normalScale: V3(.2, .2)}), steel = M('#b9c0c4', .95, .3), dark = M('#3a4147', .6, .45), paint = P('#5d7f8c'), body = P('#7c8f97', {side: THREE.DoubleSide}), inner = M('#8d959a', .85, .4, {side: THREE.BackSide}), copper = M('#b8683a', 1, .32), brass = M('#c9a04e', 1, .3), red = P('#b8291e');
  sun(scene, '#fff3e0', 2.2, [5, 11, 7], 7, 30);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), M('#8b9195', .05, .5, {map: mottle('#767c80', '#989ea1', 6, 8), normalMap: rough(5, .8, 20)})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(50, 14), M('#8e9396', 0, .9, {map: mottle('#7e8386', '#979c9f', 9, 4)})); wall.position.set(0, 7, -3.4); wall.receiveShadow = true; scene.add(wall); for (let i = -4; i < 6; i++) { const s = box(.03, 14, .02, M('#6c7174', 0, .9)); s.position.set(i * 2.6, 7, -3.38); scene.add(s); }
  const G = new THREE.Group(); scene.add(G);
  // 稳压器：正面切开看水位
  const cut = .95, PR = 1.05; const vessel = lathe([[0, .5], [.6, .56], [PR, .9], [PR, 4.4], [.62, 4.86], [.17, 5.02], [.17, 5.3]], new THREE.MeshStandardMaterial({color: '#c3c8ca', metalness: .7, roughness: .42, side: THREE.DoubleSide}), 72, cut / 2 + .15, TAU - cut); put(G, vessel, -2.6, 0, 0);
  for (const y of [1.3, 2.3, 3.3, 4.2]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(PR + .02, PR + .02, .07, 72, 1, true, cut / 2 + .15, TAU - cut), steel); put(G, t, -2.6, y, 0); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .8; put(G, box(.16, .7, .16, dark), -2.6 + Math.cos(a) * .75, .32, Math.sin(a) * .75); }
  const water = cyl(PR - .06, 1, new THREE.MeshPhysicalMaterial({color: '#2f7fae', roughness: .12, transparent: true, opacity: .82}), PR - .06, 64); put(G, water, -2.6, 0, 0); put(G, lathe([[0, .6], [.55, .62], [PR - .06, .93]], water.material, 64), -2.6, 0, 0); const top = new THREE.Mesh(new THREE.CircleGeometry(PR - .06, 64), M('#7fc0de', .1, .12)); top.rotation.x = -Math.PI / 2; put(G, top, -2.6, 0, 0);
  // 管线
  const Y = 6, x0 = -.7, x1 = 1.35; G.add(pipe([[-2.6, 5.25, 0], [-2.6, Y, 0], [x1 - .55, Y, 0]], .15, steel, .35, 60), pipe([[x1 + .55, Y, 0], [3.7, Y, 0], [3.7, 2.1, 0]], .17, steel, .4, 60));
  for (const [x, y, v] of [[-2.6, 5.42, 1], [x0 - .42, Y, 0], [x0 + .42, Y, 0], [x1 - .62, Y, 0], [x1 + .62, Y, 0], [3.7, 2.2, 1]]) { const f = flange(.17, steel, dark); if (!v) f.rotation.z = Math.PI / 2; put(G, f, x, y, 0); }
  // 上游截止阀（电动）
  const B = new THREE.Group(); put(G, B, x0, Y, 0); put(B, ball(.3, paint), 0, 0, 0).scale.set(1.15, 1, .9); put(B, cyl(.17, .3, paint, .12), 0, .36, 0); put(B, cyl(.05, .5, steel), 0, .7, 0); for (const s of [-1, 1]) put(B, box(.05, .5, .1, paint), s * .15, .72, 0); const mot = cyl(.16, .5, P('#8b9096')); mot.rotation.z = Math.PI / 2; put(B, mot, .1, 1.08, 0); const hw = torus(.22, .025, red); hw.rotation.x = Math.PI / 2; put(B, hw, 0, 1.32, 0); const wheel = hw; for (let i = 0; i < 3; i++) { const s = box(.42, .025, .03, red); s.rotation.y = i * Math.PI / 3; put(B, s, 0, 1.32, 0); }
  // 泄压阀：前面剖开
  const A = new THREE.Group(); put(G, A, x1, Y, 0); const open0 = 1.9, sh = (rr, m) => new THREE.Mesh(new THREE.SphereGeometry(rr, 56, 36, Math.PI / 2 + open0 / 2, TAU - open0), m); A.add(sh(.52, body)); A.add(sh(.46, inner)); const rimG = [-1, 1].map(s => { const t = new THREE.Mesh(new THREE.RingGeometry(.46, .52, 40, 1, -Math.PI / 2, Math.PI), M('#b7bdc0', .9, .35, {side: THREE.DoubleSide})); t.rotation.y = -s * open0 / 2 + (s > 0 ? Math.PI / 2 * 0 : 0); return t; });
  const seat = lathe([[.2, -.06], [.3, -.06], [.3, .02], [.22, .02], [.2, -.06]], brass, 40); put(A, seat, 0, -.04, 0); put(A, new THREE.Mesh(new THREE.RingGeometry(.3, .47, 48), M('#8d959a', .85, .4, {side: THREE.DoubleSide})), 0, -.04, 0).rotation.x = Math.PI / 2;
  const plug = new THREE.Group(); put(plug, lathe([[0, -.12], [.13, -.1], [.235, .02], [.235, .1], [.06, .14], [0, .14]], steel, 40), 0, 0, 0); A.add(plug); const stem = new THREE.Group(); put(stem, cyl(.036, 1.15, steel), 0, .72, 0); put(stem, box(.3, .05, .06, brass), .12, .86, .0); A.add(stem);
  put(A, cyl(.2, .22, body, .3), 0, .54, 0); put(A, cyl(.3, .06, steel), 0, .66, 0); for (let i = 0; i < 6; i++) put(A, cyl(.026, .1, dark, .026, 6), Math.cos(i * TAU / 6) * .25, .7, Math.sin(i * TAU / 6) * .25); for (const s of [-1, 1]) put(A, box(.05, .56, .12, paint), s * .22, .94, -.02);
  // 线圈（通电发亮），前面切开
  const coil = new THREE.Group(); put(A, coil, 0, 1.46, 0); const cs = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .52, 48, 1, true, 1, TAU - 2), P('#3c5561', {side: THREE.DoubleSide})); coil.add(cs); put(coil, cyl(.27, .04, P('#3c5561')), 0, .28, 0); put(coil, cyl(.27, .04, P('#3c5561')), 0, -.28, 0); const windM = copper.clone(); windM.emissive = new THREE.Color('#ff8a2a'); windM.emissiveIntensity = 0; for (let i = 0; i < 9; i++) { const t = torus(.17, .026, windM, 44); t.rotation.x = Math.PI / 2; put(coil, t, 0, -.21 + i * .053, 0); } put(A, plaque('线圈', .15, {color: '#eef1f0', bg: '#1d2326'}), .56, 1.46, .2);
  // 阀杆旁边的到位开关
  const ls = new THREE.Group(); put(A, ls, .36, .86, 0); put(ls, rbox(.12, .16, .1, .02, P('#d9b23a')), .06, 0, 0); put(ls, box(.05, .02, .03, steel), -.02, .0, 0);
  // 排水罐 + 表
  const tk = cyl(.95, 2.7, jacket, .95, 56); tk.rotation.z = Math.PI / 2; put(G, tk, 3.4, 1.25, 0); for (const s of [-1, 1]) { const e = ball(.95, jacket); e.scale.x = .32; put(G, e, 3.4 + s * 1.35, 1.25, 0); put(G, box(.22, .6, 1.1, dark), 3.4 + s * .8, .3, 0); put(G, torus(.965, .02, steel), 3.4 + s * .7, 1.25, 0).rotation.y = Math.PI / 2; } const gz = gauge(.3, '罐压', '低', '高', .7); put(G, gz, 3.05, 1.5, .98); const gt = gauge(.24, '温度', '冷', '烫', .6); put(G, gt, 3.7, 3.4, .28); put(G, plaque('排水罐', .2, {color: '#eef1f0', bg: '#1d2326'}), 3.75, 1.55, 1); put(G, plaque('稳压器', .22, {color: '#eef1f0', bg: '#1d2326'}), -4.1, 3.6, .3);
  // 灯箱：线从哪儿来，灯就说哪儿的话
  const LB = new THREE.Group(); put(G, LB, 2.55, 7.45, .1); put(LB, rbox(.95, .62, .16, .04, P('#cfd3cc')), 0, 0, 0); const lampM = new THREE.MeshStandardMaterial({color: '#5a1a14', emissive: '#ff3a20', emissiveIntensity: 0, roughness: .25}); put(LB, torus(.115, .022, steel), -.22, .06, .09); const lb = ball(.105, lampM); lb.scale.z = .55; put(LB, lb, -.22, .06, .1); put(LB, plaque('阀开', .2, {}), .2, .07, .1); const lampL = new THREE.PointLight('#ff5030', 0, 3, 1.6); put(LB, lampL, -.22, .06, .5);
  const wires = {cmd: [[.27, 1.5, 0], [.6, 1.62, .05], [.78, 1.45, .1]], stem: [[.48, .86, .04], [.62, .95, .1], [.62, 1.3, .1], [.78, 1.36, .1]], flow: [[1.5, .2, 0], [1.5, .75, .1], [1.2, .95, .1], [1.2, 1.14, .1]]}, wm = {}; for (const k in wires) { const m = M('#e0a21b', 0, .5); const t = pipe(wires[k], .022, m, .12, 40); t.visible = false; A.add(t); wm[k] = t; } const probe = put(A, cyl(.05, .16, brass), 1.5, .22, 0); probe.visible = false;
  // 流动
  const st = smoke(70, '#f3f7f8'), st2 = smoke(16, '#e8f1f5'); G.add(st, st2);
  shadowAll(G); for (const o of [water, top]) o.castShadow = false; st.traverse(o => { o.castShadow = false; });
  const W = {S, cmd: 0, disc: 0, stem: 0, lamp: 0, flow: 0, press: .6, leak: 0, block: false, wire: null, t: 0, cur: {d: 0, s: 0, c: 0, b: 0}};
  W.rig = rig(S, {hero: {t: [.4, 4.1, 0], rx: 4.5, ry: 4.1, yaw: .16, pitch: .06, tall: {t: [.9, 4.6, 0], rx: 3.2}}, lab: {t: [x1 + .45, Y + .72, 0], rx: 1.75, ry: 1.35, yaw: .1, pitch: .08, tall: {t: [x1 + .42, Y + .7, 0], rx: 1.5}}}, 'hero');
  S.onframe = dt => {
    W.t += dt; const k = 1 - Math.exp(-dt * 7), c = W.cur; c.d = lerp(c.d, W.disc, k); c.s = lerp(c.s, W.stem, k); c.c = lerp(c.c, W.cmd, 1 - Math.exp(-dt * 12)); c.b = lerp(c.b, W.block ? 1 : 0, k);
    plug.position.y = .02 + c.d * .24; stem.position.y = c.s * .24; windM.emissiveIntensity = c.c * 1.5; lampM.emissiveIntensity = W.lamp ? 3.2 : 0; lampL.intensity = W.lamp ? 2.2 : 0; wheel.rotation.z = c.b * 5; ls.visible = W.wire !== 'cmd' || !W.wire;
    for (const q in wm) wm[q].visible = W.wire === q; probe.visible = W.wire === 'flow';
    const lv = lerp(3.55, 3.95, clamp(W.leak * 2)), h = lv - .93; water.scale.y = h; water.position.y = .93 + h / 2; top.position.y = lv + .003; gz.set(.12 + clamp(W.leak * 2.6) * .85); gt.set(.42 + W.flow * .45);
    const f = W.flow; st.step(W.t, .42, (a, i) => { if (f < .02) return null; const p = a * 1.25; let x, y; if (p < .3) { x = lerp(-2.6, x0, p / .3); y = Y; if (p < .06) { x = -2.6; y = lerp(5.1, Y, p / .06); } } else if (p < .62) { const q = (p - .3) / .32; x = lerp(x0, x1 + .55, q); y = Y + (x > x1 - .3 && x < x1 + .3 ? .1 * Math.sin((x - x1 + .3) / .6 * Math.PI) : 0); } else if (p < .8) { x = lerp(x1 + .55, 3.7, (p - .62) / .18); y = Y; } else { x = 3.7; y = lerp(Y, 2.1, (p - .8) / .45); } const vis = x > x1 - .46 && x < x1 + .46; return {p: [x + (Math.sin(i * 7) * .05), y + Math.cos(i * 5) * .06, vis ? .33 : 0], s: vis ? .42 + .14 * Math.sin(i) : .2, a: vis ? .8 * f : 0}; });
    st2.step(W.t, .5, (a, i) => W.wire === 'flow' && f > 0 || f > .3 ? {p: [x1 + .2 + a * .45, Y + .02 + Math.sin(i * 3) * .1, .2], s: .24 + a * .3, a: (1 - a) * .6 * f} : null); W.rig.update(dt);
  };
  return W;
}
