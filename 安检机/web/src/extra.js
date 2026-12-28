// 另外两个场景：放大的双层探测器、转圈拍的 CT
import * as THREE from 'three';
import { sceneBase, mesh, rb, at, cy, cz, cx, tex, clamp } from './machine.js';
import { E, LIN, MK, HALF, G } from './core.js';
const std = (o) => new THREE.MeshStandardMaterial({ roughness: .5, ...o });
const h = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
export const Y1 = { test: .5, front: 1.18, cu: 1.44, back: 1.78, top: 2.1 };
export function buildDetector(lite) {
  const s = sceneBase(true); s.fog = null; s.background = new THREE.Color(0xe4e8ea); const api = { scene: s, spin: true };
  const xt = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .12, transparent: true, opacity: .62, emissive: 0xa6ff5c, emissiveIntensity: 0 }), row = (y, t, m) => { const g = []; for (let i = 0; i < 8; i++) g.push(at(rb(.21, t, .5, .012), -.805 + i * .23, y, 0)); return mesh(s, g, m); };
  api.fm = xt(0xf4ecc0); api.bm = xt(0xd6ecc4); row(Y1.front, .07, api.fm); row(Y1.back, .26, api.bm); mesh(s, at(rb(1.9, .05, .56, .008), 0, Y1.cu, 0), std({ color: 0xc8743a, metalness: .9, roughness: .3 }));
  const pcb = std({ color: 0x1f6b43 }), chip = std({ color: 0x23262a }); for (const y of [Y1.front, Y1.back]) { mesh(s, at(rb(1.96, .3, .03, .004), 0, y, -.29), pcb); const c = []; for (let i = 0; i < 4; i++) c.push(at(rb(.2, .12, .03, .004), -.69 + i * .46, y, -.265 - .05)); mesh(s, c, chip); }
  mesh(s, [-1, 1].map((q) => at(rb(.05, 1.1, .5, .008), q * 1.03, 1.5, -.04)), std({ color: 0xaab1b7, metalness: .8, roughness: .35 }));
  api.test = { water: mesh(s, at(rb(1.9, .34, .5, .03), 0, Y1.test, 0), new THREE.MeshPhysicalMaterial({ color: 0x8fd0ef, transparent: true, opacity: .5, roughness: .05 })), al: mesh(s, at(rb(1.9, .12, .5, .01), 0, Y1.test, 0), std({ color: 0xc3c9ce, metalness: .9, roughness: .35 })), fe: mesh(s, at(rb(1.9, .05, .5, .006), 0, Y1.test, 0), std({ color: 0x6f7880, metalness: .95, roughness: .3 })) };
  const N = 150, sg = new THREE.CapsuleGeometry(.014, .07, 4, 8); api.ph = [[0xff6a1f, 2], [0x6a3dff, 5]].map(([c, e], j) => { const m = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: c }), N); m.frustumCulled = false; s.add(m); m.e = e; m.j = j; return m; }); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), K = new THREE.Vector3();
  const csi = [9.045, 22.97, 12.87, 7.921, 3.677, 2.035, .729], cu = MK.indexOf('cu');
  /** 每颗光子能走多远由材料表决定：软的按 50 keV，硬的按 100 keV */
  api.frame = (mat, t) => {
    for (const [k, m] of Object.entries(api.test)) m.visible = k === mat;
    for (const im of api.ph) for (let i = 0; i < N; i++) { const pT = mat && HALF[mat] ? Math.exp(-LIN[MK.indexOf(mat)][im.e] * HALF[mat].d) : 1, pF = Math.exp(-csi[im.e] * 4.51 * .03), pC = Math.exp(-LIN[cu][im.e] * .0005), cyc = 2.6, ph = t / cyc + h(i, 1 + im.j), n = Math.floor(ph), id = i + n * 37 + im.j * 900, r1 = h(id, 3), r2 = h(id, 4), r3 = h(id, 5), end = r1 > pT ? Y1.test - .1 + .2 * h(id, 6) : r2 > pF ? Y1.front : r3 > pC ? Y1.cu : Y1.back - .1 + .2 * h(id, 6), y = -.25 + (ph - n) * 2.9, over = y - end, sc = over > 0 ? Math.max(0, 1 - over * 9) : 1; P.set(-.88 + 1.76 * h(id, 7), Math.min(y, end), -.2 + .42 * h(id, 8)); K.setScalar(sc * (over > 0 ? 1.6 : 1)); im.setMatrixAt(i, M.compose(P, Q, K)); } api.ph.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    const a = mat && HALF[mat] ? HALF[mat].front : 1, b = mat && HALF[mat] ? .5 : 1; api.fm.emissiveIntensity = .55 * a; api.bm.emissiveIntensity = .55 * b;
  }; return api;
}
export function buildCT(lite) {
  const s = sceneBase(lite), Y = G.belt, api = { scene: s }, steel = std({ color: 0xbfc5ca, metalness: .9, roughness: .32 }), dark = std({ color: 0x24282d }), lead = std({ color: 0x6b7178, metalness: .5 });
  const tile = tex(512, 512, (c, w) => { c.fillStyle = '#b9bdbe'; c.fillRect(0, 0, w, w); c.strokeStyle = '#969b9d'; c.lineWidth = 3; c.strokeRect(0, 0, w, w); }, [16, 16]); mesh(s, new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), std({ map: tile, roughness: .5 }), { cast: false }); mesh(s, at(rb(13, 3, .05), 0, 1.5, -3), std({ color: 0xe6e8e6 }), { cast: false });
  mesh(s, [at(rb(2.6, .006, .5, .002), 0, Y - .004, 0)], dark, { cast: false }); mesh(s, [-1, 1].flatMap((q) => [at(rb(2.6, .06, .02), 0, Y - .035, q * .26), ...[-1.2, 1.2].map((x) => at(rb(.04, Y - .05, .04), x, (Y - .05) / 2, q * .24))]), steel);
  const cy0 = Y + .1, ring = (r0, r1, d) => { const a = new THREE.Shape(); a.absarc(0, 0, r1, 0, Math.PI * 2, false); const b = new THREE.Path(); b.absarc(0, 0, r0, 0, Math.PI * 2, true); a.holes.push(b); return new THREE.ExtrudeGeometry(a, { depth: d, bevelEnabled: false, curveSegments: 72 }).translate(0, 0, -d / 2).rotateY(Math.PI / 2); };
  const st = mesh(s, ring(.60, .65, .16).translate(0, cy0, 0), std({ color: 0x3f5f8c })); mesh(s, [-1, 1].map((q) => at(rb(.24, .3, .12), 0, .15, q * .42)), std({ color: 0xdad8cf }));
  const g = api.rot = new THREE.Group(); g.position.set(0, cy0, 0); s.add(g); mesh(g, ring(.53, .585, .04).translate(-.05, 0, 0), steel); mesh(g, [at(rb(.12, .1, .2, .012), .03, -.47, 0)], lead); mesh(g, at(rb(.06, .04, .07, .006), .03, -.41, 0), std({ color: 0xf2b51d }));
  const dm = [], dx = []; for (let i = 0; i < 15; i++) { const a = (i / 14 - .5) * 1.75, R = .49; dm.push(at(rb(.1, .012, .058, .002), .03, R + .016, 0).rotateX(a)); dx.push(at(rb(.06, .014, .056, .002), .03, R, 0).rotateX(a)); } mesh(g, dm, std({ color: 0x1f6b43 })); mesh(g, dx, new THREE.MeshStandardMaterial({ color: 0xe9f3c4, emissive: 0x9dff6a, emissiveIntensity: .35 }));
  { const v = []; for (let i = 0; i < 24; i++) { const f = (q) => { const a = (q / 24 - .5) * 1.75; return [.03, Math.cos(a) * .485, Math.sin(a) * .485]; }; v.push(.03, -.38, 0, ...f(i), ...f(i + 1)); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: 0x35a7ff, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false })); g.add(m); }
  api.slab = new THREE.Mesh(new THREE.PlaneGeometry(.4, .24).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false })); s.add(api.slab); const e = new THREE.LineSegments(new THREE.EdgesGeometry(api.slab.geometry), new THREE.LineBasicMaterial({ color: 0xe04a00 })); api.slab.add(e);
  return api;
}
