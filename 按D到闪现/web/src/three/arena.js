// 原创的小战场：一个戴围巾的小机器人、一台会甩钩子的重机。显示器里的游戏画面和服务器里的“真相”用的是同一套模型。
import * as THREE from 'three';
import { V, Bin, box, rbox, cyl, sph, tor, std, glow, canvas, rng, clamp, lerp, tube, FONT, LITE } from './kit.js';

export const A = V(-2.4, 0, 1.2), B = V(1.6, 0, 1.2);            // 闪现前、后；相距 4 格 = 400 码
const groundTex = () => canvas(1024, 720, (g, w, h) => {
  const R = rng(9); g.fillStyle = '#4f7a3a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { g.fillStyle = ['#5d8a43', '#456d33', '#6b9549', '#3d6230'][R() * 4 | 0]; g.globalAlpha = .35; const s = 2 + R() * 9; g.fillRect(R() * w, R() * h, s, s * .5); }
  g.globalAlpha = 1; const band = (c, lw, dy) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(-60, h * .62 + dy); g.bezierCurveTo(w * .3, h * .52 + dy, w * .6, h * .74 + dy, w + 60, h * .58 + dy); g.stroke(); };
  band('#6f6a3e', 210, 0); band('#a88f5f', 180, 0); band('#b89f6c', 130, 0);
  for (let i = 0; i < 1500; i++) { const x = R() * w, y = h * (.5 + R() * .24); g.fillStyle = R() < .5 ? '#8d774c' : '#cbb27e'; g.globalAlpha = .4; g.beginPath(); g.ellipse(x, y, 1 + R() * 5, 1 + R() * 3, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = '#2f6f86'; g.lineWidth = 86; g.beginPath(); g.moveTo(w * .7, -40); g.quadraticCurveTo(w * .8, h * .2, w + 40, h * .27); g.stroke(); g.strokeStyle = '#4f9db0'; g.lineWidth = 54; g.stroke();
});
export function makeArena() {
  const root = new THREE.Group(), b = new Bin(root), R = rng(4);
  const rock = std('#7d7f7a', .85), rock2 = std('#5f635f', .9), leaf = std('#3f7a3c', .8, 0, { flatShading: true }), leaf2 = std('#5b9440', .8, 0, { flatShading: true }), bark = std('#5d4432', .9), rim = std('#4a3c2f', .9);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), std('#fff', .95, 0, { map: groundTex() })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; root.add(g);
  b.add(rim, box(20.3, .8, 14.3), [0, -.42, 0]);
  for (let i = 0; i < 9; i++) b.add(i % 2 ? rock : rock2, rbox(.95, .9 + R() * .7, .8, .16), [-.35 + (R() - .5) * .3, .5, -2.6 + i * .82 - 0], [0, R() * .7, (R() - .5) * .2]);   // 两点之间的石墙，闪现就是翻这道墙
  for (let i = 0; i < 24; i++) { const back = i < 16, x = back ? -9.4 + i * 1.25 : (i % 2 ? 9.2 : -9.3), z = back ? -5.9 + R() * 1.1 : -4 + (i - 16) * 1.2, s = .8 + R() * .5; b.add(bark, cyl(.14, .2, 1), [x, .5, z]); for (let k = 0; k < 3; k++) b.add(k % 2 ? leaf : leaf2, new THREE.IcosahedronGeometry(.95 * s * (1 - k * .22), 1), [x + (R() - .5) * .4, 1.25 + k * .55 * s, z + (R() - .5) * .4], [R(), R(), 0]); }
  for (let i = 0; i < 16; i++) b.add(leaf2, new THREE.ConeGeometry(.09, .5, 5), [5 + R() * 2.4, .22, 3.6 + R() * 1.6], [(R() - .5) * .4, 0, (R() - .5) * .4]);
  b.add(rock2, cyl(.9, 1.15, .5, 8), [7.2, .25, -1.9]); b.add(rock, cyl(.5, .8, 2.2, 8), [7.2, 1.5, -1.9]); b.add(glow('#ff8a5c', 1.8), new THREE.OctahedronGeometry(.55), [7.2, 3.3, -1.9]);
  b.done();

  const hero = new THREE.Group(), h = new Bin(hero), white = std('#e8edf2', .35, .1), dark = std('#27303a', .45, .4), scarf = std('#e0682d', .75), visor = std('#0b1116', .1, .2), eye = glow('#7fe8ff', 2);
  h.add(white, rbox(.78, .62, .62, .2, 3), [0, .82, 0]); h.add(dark, rbox(.5, .2, .46, .08), [0, .46, 0]);
  for (const s of [-1, 1]) { h.add(dark, cyl(.09, .09, .3, 10), [s * .17, .3, 0]); h.add(white, rbox(.26, .16, .42, .07), [s * .18, .1, .06]); h.add(dark, sph(.13, 12, 8), [s * .47, .95, 0]); h.add(white, rbox(.18, .42, .2, .08), [s * .53, .7, .05], [0, 0, s * .16]); h.add(eye, sph(.05, 10, 8), [s * .13, 1.42, .38]); }
  h.add(white, sph(.45, 24, 18), [0, 1.42, 0], null, [1.08, .88, .98]); h.add(visor, sph(.41, 24, 14), [0, 1.41, .085], null, [.92, .56, .92]); h.add(dark, cyl(.02, .02, .3, 6), [.2, 1.92, 0]); h.add(eye, sph(.06, 10, 8), [.2, 2.08, 0]);
  h.add(scarf, tor(.33, .1, 24, 8), [0, 1.08, 0], [Math.PI / 2, 0, 0]); h.add(scarf, rbox(.2, .07, .85, .03), [-.18, .98, -.6], [.35, .25, 0]); h.done();
  const foe = new THREE.Group(), f = new Bin(foe), red = std('#8f2f2a', .45, .3), steel = std('#6e757c', .35, .8), blk = std('#23262a', .6, .3), fe = glow('#ffcf4d', 2.2);
  f.add(red, rbox(1.7, 1.3, 1.25, .3, 3), [0, 1.35, 0]); f.add(blk, rbox(1.2, .4, 1, .12), [0, .62, 0]); f.add(steel, rbox(.95, .55, .7, .2), [0, 2.15, .12]); f.add(fe, rbox(.6, .09, .06, .02), [0, 2.2, .48]);
  for (const s of [-1, 1]) { f.add(blk, rbox(.46, .75, .6, .12), [s * .5, .36, 0]); f.add(steel, sph(.36, 16, 12), [s * 1.05, 1.75, 0]); f.add(red, rbox(.46, .95, .52, .14), [s * 1.12, 1.1, .1]); } f.done();
  foe.position.set(-8.1, 0, -1.4); foe.lookAt(A.x + root.position.x, 0, A.z); foe.scale.setScalar(1.12);
  const hook = new THREE.Group(), k = new Bin(hook); k.add(steel, sph(.24, 14, 10)); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.add(steel, tube([[0, 0, 0], [Math.cos(a) * .42, Math.sin(a) * .42, .1], [Math.cos(a) * .46, Math.sin(a) * .46, .55], [Math.cos(a) * .2, Math.sin(a) * .2, .72]], .07, 14, 6)); } k.done();
  const links = new THREE.InstancedMesh(tor(.13, .045, 12, 6), steel, 46), src = V(-7.1, 1.2, -.9), dst = V(-.95, .75, 1.42);
  const ring = (c, r) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * .86, r, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = .03; root.add(m); return m; };
  const sel = ring('#7fe8ff', .72), tgt = ring('#ffd34d', .6), rngRing = ring('#ffd34d', 4); rngRing.geometry = new THREE.RingGeometry(3.96, 4, 80); rngRing.position.set(A.x, .025, A.z); tgt.position.set(B.x, .035, B.z);
  const fxM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd75e').multiplyScalar(2), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const fx = new THREE.InstancedMesh(new THREE.PlaneGeometry(.07, 1), fxM, 36), pillar = new THREE.Mesh(cyl(.62, .75, 3.2, 28, true), new THREE.MeshBasicMaterial({ color: '#ffdf80', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  root.add(hero, foe, hook, links, fx, pillar); for (const o of [links]) o.castShadow = true;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  /** p：0 = 还在原地，1 = 已经闪到 B；fxk：光效强度；hk：钩子飞到哪（0~1） */
  function set(p, { fxk = 0, hk = .5, t = 0 } = {}) {
    const pos = p ? B : A; hero.position.copy(pos); hero.position.y = Math.sin(t * 2.4) * .03; hero.rotation.y = p ? .5 : .9; sel.position.set(pos.x, .03, pos.z); tgt.visible = rngRing.visible = !p;
    hook.position.lerpVectors(src, dst, hk); hook.lookAt(root.localToWorld(dst.clone().add(dst.clone().sub(src))));
    for (let i = 0; i < 46; i++) { const u = i / 45 * hk, x = V(0, 0, 0).lerpVectors(src, dst, u); x.y += Math.sin(i * 1.3) * .03; q.setFromEuler(e.set(0, Math.atan2(dst.x - src.x, dst.z - src.z) + Math.PI / 2, i % 2 ? 1.2 : 0)); links.setMatrixAt(i, M.compose(x, q, V(1, 1, 1).multiplyScalar(hk < .02 ? .001 : 1))); } links.instanceMatrix.needsUpdate = true;
    fx.visible = pillar.visible = fxk > .02; pillar.material.opacity = fxk * .5; pillar.position.set(pos.x, 1.6, pos.z); fxM.opacity = clamp(fxk);
    for (let i = 0; i < 36; i++) { const c = i < 18 ? A : B, a = i / 18 * Math.PI * 2, r = .5 + (1 - fxk) * 1.1 + (i % 3) * .12; q.setFromEuler(e.set(0, -a, 0)); fx.setMatrixAt(i, M.compose(V(c.x + Math.cos(a) * r, .5 + (i % 4) * .25 + (1 - fxk), c.z + Math.sin(a) * r), q, V(1, .5 + (i % 5) * .25, 1))); } fx.instanceMatrix.needsUpdate = true;
  }
  set(0); return { root, set, hero };
}

/** 游戏界面（技能栏、小地图、血条），闪现前后各一张 */
export function hud(used) {
  return canvas(1280, 720, (g, w, h) => {
    const rr = (x, y, a, b, r, f, s) => { g.beginPath(); g.roundRect(x, y, a, b, r); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = 3; g.stroke(); } };
    g.textAlign = 'center'; g.textBaseline = 'middle'; rr(390, 606, 500, 108, 14, 'rgba(10,18,24,.86)', '#6d5b34');
    'QWER'.split('').forEach((k, i) => { rr(412 + i * 72, 620, 62, 62, 8, ['#2b5c78', '#3f6b4a', '#6b4a78', '#8a5a2a'][i], '#b99b5a'); g.fillStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(443 + i * 72, 645, 12, i, i + 4); g.stroke(); g.fillStyle = '#fff'; g.font = '700 18px ' + FONT; g.fillText(k, 464 + i * 72, 670); });
    'DF'.split('').forEach((k, i) => { const x = 722 + i * 76; rr(x, 616, 68, 68, 8, i ? '#7a3030' : '#d9a21f', '#ffe39a'); g.fillStyle = '#fff'; if (!i) { g.beginPath(); g.moveTo(x + 40, 622); g.lineTo(x + 16, 654); g.lineTo(x + 31, 654); g.lineTo(x + 25, 678); g.lineTo(x + 52, 643); g.lineTo(x + 36, 643); g.fill(); } else { g.beginPath(); g.arc(x + 32, 650, 15, 0, 7); g.fill(); }
      if (!i && used) { g.fillStyle = 'rgba(5,10,14,.78)'; g.fillRect(x + 2, 618, 64, 64); g.fillStyle = '#fff'; g.font = '700 27px ' + FONT; g.fillText('300', x + 34, 650); } g.fillStyle = '#fff'; g.font = '700 17px ' + FONT; g.fillText(k, x + 56, 674); });
    rr(412, 690, 464, 13, 5, '#122'); rr(412, 690, 330, 13, 5, '#38b45c'); rr(1080, 520, 188, 188, 6, '#24452c', '#6d5b34'); g.strokeStyle = '#b89f6c'; g.lineWidth = 9; g.beginPath(); g.moveTo(1090, 698); g.lineTo(1258, 530); g.moveTo(1094, 540); g.lineTo(1094, 696); g.lineTo(1254, 696); g.stroke(); g.strokeStyle = '#4f9db0'; g.beginPath(); g.moveTo(1095, 535); g.lineTo(1255, 692); g.stroke();
    g.fillStyle = '#7fe8ff'; g.beginPath(); g.arc(used ? 1172 : 1150, 618, 6, 0, 7); g.fill(); g.fillStyle = '#ff6a55'; g.beginPath(); g.arc(1122, 604, 6, 0, 7); g.fill();
    rr(1080, 12, 188, 34, 6, 'rgba(10,18,24,.8)'); g.fillStyle = '#dfe7ec'; g.font = '600 19px ' + FONT; g.fillText('12:07   144 fps   40 ms', 1174, 30);
  });
}
/** 显示器用：单独的场景 + 两张画面（旧帧 / 新帧） */
export function makeGame(env) {
  const scene = new THREE.Scene(), ar = makeArena(); scene.add(ar.root); scene.background = new THREE.Color('#20342a'); scene.environment = env; scene.add(new THREE.HemisphereLight('#dbe8ff', '#4c5a32', 1.3));
  const l = new THREE.DirectionalLight('#fff1d6', 3); l.position.set(-7, 13, 6); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, far: 40 }); l.shadow.bias = -.001; scene.add(l);
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, 1, 60); cam.position.set(-1.2, 12.6, 11.6); cam.lookAt(-1.2, 0, .75);
  const rt = () => { const r = new THREE.WebGLRenderTarget(LITE ? 480 : 1280, LITE ? 270 : 720, { samples: LITE ? 0 : 4, type: THREE.HalfFloatType }); r.texture.generateMipmaps = true; r.texture.minFilter = THREE.LinearMipmapLinearFilter; r.texture.anisotropy = 8; return r; }, old = rt(), neu = rt();
  cam.updateMatrixWorld(); const at = v => { const q = v.clone().project(cam); return [q.x / 2, q.y / 2]; };
  return { old, neu, at, render(renderer, t) { ar.set(0, { hk: .55, t }); renderer.setRenderTarget(old); renderer.render(scene, cam); ar.set(1, { hk: 1, fxk: .75, t }); renderer.setRenderTarget(neu); renderer.render(scene, cam); renderer.setRenderTarget(null); } };
}
