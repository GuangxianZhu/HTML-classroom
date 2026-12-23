// 清晨海面上的 737，和机头两侧的迎角传感器（风标放大了，好看清）
import {THREE, V3, TAU, M, P, put, cyl, box, sun, rig, smoke, sky, rough, pipe} from '../parts3.js';
import {makeStage, studioEnv} from '../stage3.js';
import {airliner} from '../plane3.js';
import {lerp, clamp} from '../ui.js';
export function makeSky(host) {
  const S = makeStage(host, {fov: 32, exposure: 1.05, orbit: {min: -.35, max: .7}}); if (!S) return null; const {scene, r} = S;
  scene.add(sky('#4f86bd', '#f0cfa8', 900, .1)); scene.fog = new THREE.Fog('#dcc4a8', 60, 420); scene.environment = studioEnv(r, '#dbe6ef', '#7d8b94', [[4, 3, 3, 7], [-4, 4, -2, 4]]); scene.environmentIntensity = .75;
  sun(scene, '#ffe2b8', 2.9, [9, 6, 4], 3, 40); scene.add(new THREE.HemisphereLight('#bcd6ef', '#46606e', .7));
  const nt = rough(8, 1.6, 120, 256), sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), M('#1f4a5e', .05, .32, {normalMap: nt, normalScale: V3(.55, .55)})); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  const A = airliner({name: '', stripe: '#b3312a'}), G = A.G; scene.add(G);
  // 迎角传感器：圆盘 + 小风标
  const vane = s => { const g = new THREE.Group(); put(G, g, s * .157, .012, -1.66); g.rotation.y = s * .22; const d = cyl(.026, .008, M('#30363a', .6, .4)); d.rotation.z = Math.PI / 2; g.add(d); const v = new THREE.Group(); put(g, v, s * .012, 0, 0); const sh = new THREE.Shape(); sh.moveTo(-.012, .007); sh.lineTo(-.012, -.007); sh.lineTo(.1, -.022); sh.lineTo(.1, .022); sh.closePath(); const f = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: .007, bevelEnabled: false}), P('#e0a21b')); f.rotation.y = -Math.PI / 2; v.add(f); return v; }; const vL = vane(-1), vR = vane(1);
  // 气流线
  const fl = new THREE.Group(); scene.add(fl); const fm = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .55}), F = []; for (let i = 0; i < 26; i++) { const b = box(.004, .004, .3, fm); fl.add(b); F.push([b, i / 26, ((i * 7) % 13) / 13 - .5, ((i * 5) % 11) / 11]); }
  const cl = smoke(34, '#fff3e4', {opacity: .5}); scene.add(cl);
  const W = {S, pitch: 0, h: 1500, trim: 0, L: 24, R: 3, bias: true, aoa: 3, t: 0, mode: 'hero', A, cur: {p: 0, l: 0, r: 0, h: 1500, tr: 0}};
  W.rig = rig(S, {hero: {t: [0, 0, 0], rx: 2.6, ry: 1.7, yaw: 1.12, pitch: .06, tall: {rx: 2.15, ry: 1.9}}, nose: {t: [-.13, .0, -1.6], rx: .42, ry: .3, yaw: -1.2, pitch: .05, tall: {rx: .34}}}, 'hero');
  S.onframe = dt => {
    W.t += dt; const k = 1 - Math.exp(-dt * 6), c = W.cur, nose = W.rig.name === 'nose'; c.p = lerp(c.p, nose ? W.aoa : W.pitch, k); c.h = lerp(c.h, W.h, k); c.tr = lerp(c.tr, W.trim, k); G.rotation.x = c.p * Math.PI / 180; G.rotation.z = nose ? 0 : Math.sin(W.t * .5) * .02; A.stab.rotation.x = c.tr * .055; A.spin(dt);
    const a = (nose ? W.aoa : W.R) * Math.PI / 180, b = (nose ? W.bias ? 21 : 0 : 21) * Math.PI / 180; c.l = lerp(c.l, a + b, k); c.r = lerp(c.r, a, k); vL.rotation.x = -c.l; vR.rotation.x = -c.r;
    sea.position.y = -c.h * .02 - 1.2; nt.offset.y = W.t * .5; fl.visible = nose; if (nose) F.forEach(([m, o, y, x]) => { const q = (W.t * .9 + o) % 1; m.position.set(-.18 - x * .16, y * .5, -2.3 + q * 1.5); m.scale.z = .5 + x; });
    cl.step(W.t, .06, (q, i) => { const s = i % 2 ? 1 : -1; return {p: [s * (12 + (i * 37 % 50)), -4 - (i * 13 % 9) + (i % 5) * 3, -160 + q * 260], s: 14 + (i * 7 % 13), a: Math.sin(q * Math.PI) * .5}; }); cl.visible = !nose; W.rig.update(dt);
  };
  return W;
}
