// 三维舞台：路、车、墙、球、印子。只管画：每一帧给它一张“现在是什么样”的清单（view），它照着摆。
// 坐标：x 沿路往右（米，车头的位置），y 往上，z 朝向观众。车道 0 靠近观众。
import * as THREE from 'three';
import carBin from '../assets/car.mesh';
import { CAR } from '../world/params.js';
import { Cliff, Curve, Globe, Cabin } from './sets.js';
import { Bench, Props } from './bench.js';

const LANE = [1.85, -1.85], C3 = (c) => new THREE.Color(c);
export const STILL = new URLSearchParams(location.search).has('still');
const canvasTex = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// ---- 天空和反射用的环境
function envOf(r) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 32, 20), p = g.attributes.position, col = [], a = C3('#7fb0dd'), b = C3('#f3f5f4'), d = C3('#4f554f');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20, c = y > 0 ? b.clone().lerp(a, Math.min(1, y * 1.5)) : b.clone().lerp(d, Math.min(1, -y * 6)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(28, 26, 22) })); sun.position.set(7, 13, 9); s.add(sun);
  const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(s, .02).texture; pm.dispose(); return t;
}

// ---- 车：外壳来自 立体车库原理/ 的 car.mesh（车头朝 -z），车轮现做，能转；车身能前后点头
const GEO = (() => {
  const buf = carBin.buffer.slice(carBin.byteOffset, carBin.byteOffset + carBin.byteLength), hl = new DataView(buf).getUint32(0, true), base = 4 + hl, out = {}, c = new THREE.Color();
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  for (const g of h.groups) {
    const geo = new THREE.BufferGeometry(), q = new Int16Array(buf, base + g.pos, g.nv * 3), k = new Uint8Array(buf, base + g.col, g.nv * 3), p = new Float32Array(g.nv * 3), cc = new Float32Array(g.nv * 3);
    for (let i = 0; i < p.length; i++) p[i] = q[i] * h.scale;
    for (let i = 0; i < g.nv; i++) c.setRGB(k[i * 3] / 255, k[i * 3 + 1] / 255, k[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(cc, i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, base + g.nor, g.nv * 3), 3, true));
    geo.setAttribute('color', new THREE.BufferAttribute(cc, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + g.idx, g.ni), 1)); out[g.name] = geo;
  }
  return out;
})();
const FRONT = -2.25, FIRE = 1.15;                       // 车头最前面、前围板（压瘪只压它前面这一段）的 z
const M = (o) => new THREE.MeshStandardMaterial(o);
const glassM = M({ color: 0x0e151b, roughness: .07, metalness: .3, side: THREE.DoubleSide, envMapIntensity: 1.3 });
const rubber = M({ color: 0x17181a, roughness: .92 }), rim = M({ color: 0xb9bec3, roughness: .32, metalness: .85 }), dark = M({ color: 0x0c0d0f, roughness: .7 });

export class Car3 {
  constructor(color) {
    this.g = new THREE.Group(); this.turn = new THREE.Group(); this.turn.rotation.y = -Math.PI / 2; this.g.add(this.turn);
    this.body = new THREE.Group(); this.body.position.y = .35; this.turn.add(this.body);
    this.u = { value: 0 };
    const bend = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uCrush = this.u; s.vertexShader = 'uniform float uCrush;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float k = clamp((-transformed.z - ${(-FRONT - FIRE).toFixed(2)}) / ${FIRE.toFixed(2)}, 0., 1.1); float w = uCrush * k;
        transformed.z += w; transformed.y += uCrush * .16 * sin(k * 3.14) * step(.55, transformed.y) + uCrush * .05 * sin(transformed.x * 17. + k * 9.) * k; transformed.x *= 1. + uCrush * .05 * sin(k * 3.14); }`); }; return m; };
    const paint = bend(new THREE.MeshPhysicalMaterial({ color, roughness: .38, metalness: .25, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide }));
    for (const [n, m] of [['paint', paint], ['glass', bend(glassM.clone())], ['misc', bend(M({ vertexColors: true, roughness: .5, metalness: .25, side: THREE.DoubleSide }))]]) {
      const o = new THREE.Mesh(GEO[n], m); o.position.y = -.35; o.castShadow = n !== 'glass'; o.receiveShadow = true; this.body.add(o);
    }
    this.lamp = M({ color: 0x5a0a0c, emissive: 0xff1a12, emissiveIntensity: 0, roughness: .3 });
    for (const x of [-.55, .55]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.27, .13, .02), this.lamp); l.position.set(x, .435, 2.262); this.body.add(l); }
    this.wheels = [];
    const R = CAR.wheelR, tyre = new THREE.LatheGeometry([[.19, -.09], [.26, -.095], [R - .012, -.082], [R, -.06], [R, .06], [R - .012, .082], [.26, .095], [.19, .09]].map(([a, b]) => new THREE.Vector2(a, b)), 40).rotateZ(Math.PI / 2);
    for (const z of [-1.302, 1.302]) for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * .72, R, z); w.add(new THREE.Mesh(tyre, rubber));
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(.195, .195, .1, 32).rotateZ(Math.PI / 2), dark); w.add(disc);
      for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.03, .175, .05), rim); sp.position.set(s * .062, Math.cos(i * TAU5) * .1, Math.sin(i * TAU5) * .1); sp.rotation.x = i * TAU5; w.add(sp); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.188, .014, 8, 32).rotateY(Math.PI / 2), rim), hub = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .03, 16).rotateZ(Math.PI / 2), rim); ring.position.x = s * .06; hub.position.x = s * .07; w.add(ring, hub);
      w.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.turn.add(w); this.wheels.push(w);
    }
  }
  /** s 是物理算出来的状态；x 是车头位置；dir = -1 就是车头朝左 */
  set(s, lane, braking, dir = 1) { this.place(s.x + FRONT * dir, LANE[lane], dir < 0 ? Math.PI : 0, s, braking); }
  /** 放在哪、车头朝哪（从天上看，逆时针为正）；roll 往弯外面歪，turn 前轮打了多少 */
  place(x, z, yaw, s, braking) {
    this.g.position.set(x, 0, z); this.g.rotation.y = yaw; this.body.rotation.x = -(s.pitch || 0); this.body.rotation.z = -(s.roll || 0); this.u.value = Math.min(s.crush || 0, 1.1);
    this.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.x = -s.wheel % (Math.PI * 2); w.rotation.y = i < 2 ? s.turn || 0 : 0; });
    this.lamp.emissiveIntensity = braking ? 2.6 : 0;
  }
}
/** 厢式货车：装多少货，车厢就多长。车头朝 +x，原点在车尾那一面 */
export class Truck3 {
  constructor(color, len) {
    this.len = len; const g = this.g = new THREE.Group(), box = M({ color: 0xe9ebea, roughness: .5, metalness: .1 }), cab = new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: 1 }), add = (w, h, d, x, y, m, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, L = len - 1.9;
    add(L, 2.1, 2.1, L / 2, 1.85, box); for (let x = .3; x < L; x += .55) for (const z of [-1.06, 1.06]) add(.05, 2, .02, x, 1.85, M({ color: 0xc9cdcf, roughness: .6 }), z); add(len - .3, .2, .9, len / 2, .66, dark); add(.12, .34, 2.1, .06, .5, M({ color: 0xd23a2a, roughness: .5 }));
    add(1.75, 1.15, 2, len - .87, 1.12, cab); const top = add(1.35, .85, 1.9, len - 1.05, 2.05, cab), ws = add(.05, .62, 1.7, len - .36, 2.05, glassM); ws.rotation.z = .12; for (const z of [-.96, .96]) add(.8, .5, .03, len - .95, 2.1, glassM, z); for (const z of [-.7, .7]) add(.04, .2, .34, len + .01, .95, M({ color: 0xf6f3e2, emissive: 0x555244 }), z); top.castShadow = true;
    this.wheels = []; for (const x of [1.1, len - 1.1]) for (const z of [-.86, .86]) { const w = new THREE.Group(); w.position.set(x, .42, z); w.add(new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .26, 36).rotateX(Math.PI / 2), rubber), new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .28, 10).rotateX(Math.PI / 2), rim)); w.traverse((o) => { o.castShadow = true; }); g.add(w); this.wheels.push(w); }
  }
  /** dir = 1：s.x 是车尾，车头朝右；dir = -1：s.x 是车头，车头朝左 */
  set(s, lane, brake, dir = 1) { this.g.position.set(dir < 0 ? s.x + this.len : s.x, 0, LANE[lane]); this.g.rotation.y = dir < 0 ? Math.PI : 0; for (const w of this.wheels) w.rotation.z = -s.wheel % (Math.PI * 2); }
}
const BALL_R = .4;                                      // 大号沙滩球，手机上远处也看得见
const TAU5 = Math.PI * 2 / 5;

export class Stage3 {
  constructor(host) {
    this.host = host;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: STILL });
    this.phone = matchMedia('(pointer:coarse)').matches; this.pr = Math.min(devicePixelRatio || 1, this.phone ? 2 : 1.75);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .92; r.localClippingEnabled = true; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    host.prepend(r.domElement);
    const sc = this.scene = new THREE.Scene(); sc.environment = envOf(r); this.sky = sc.background = canvasTex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#6fa3d4'); q.addColorStop(.55, '#c4dbea'); q.addColorStop(1, '#eef2f1'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    sc.fog = new THREE.Fog(0xdfe9ee, 90, 420);
    this.cam = new THREE.PerspectiveCamera(30, 1.6, .3, 900);
    const sun = this.sun = new THREE.DirectionalLight(0xfff2dd, 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sc.add(sun, sun.target);
    sc.add(new THREE.HemisphereLight(0xcfe4f7, 0x6e7560, .55));
    this.cars = []; this.arrows = []; this.sets = {}; this.props = new Props(this); this.world = 'road'; this.roadG = new THREE.Group(); sc.add(this.roadG); this.labels = []; this.cur = null;
    this.buildRoad(); this.buildScenery(); this.buildProps();
    this.size(); new ResizeObserver(() => { this.size(); this.dirty = true; }).observe(host);
    this.ray = new THREE.Raycaster(); this.slow = 0; this.nf = 0;
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  buildRoad() {
    const X0 = -200, X1 = 330, L = X1 - X0, cx = (X0 + X1) / 2, sc = this.roadG;
    const grain = (base, amp, n = 256) => canvasTex(n, n, (g) => { const im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = base + (rnd() - .5) * amp + (rnd() < .06 ? amp * .5 : 0); im.data[i * 4] = im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v + 2; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
    const at = grain(205, 74); at.wrapS = at.wrapT = THREE.RepeatWrapping; at.repeat.set(L / 3, 8.4 / 3);
    this.asphalt = M({ map: at, color: 0x5d6064, roughness: .93 });
    const flat = (w, d, y, m, x = cx, z = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); o.position.set(x, y, z); o.receiveShadow = true; sc.add(o); return o; };
    flat(L, 8.4, 0, this.asphalt);
    const gt = grain(200, 90); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(200, 100);
    this.grass = M({ map: gt, color: 0x6f8a4c, roughness: 1 }); flat(1400, 700, -.06, this.grass, cx, 0);
    this.walk = M({ map: at.clone(), color: 0xb7b4ac, roughness: .95 }); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(L, .14, 1.7), this.walk); o.position.set(cx, .05, s * 5.1); o.receiveShadow = true; sc.add(o); }
    const white = M({ color: 0xe9e9e2, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const z of [-3.95, 3.95]) flat(L, .13, .012, white, cx, z);
    const n = Math.floor(L / 6), dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, .13).rotateX(-Math.PI / 2), white, n), m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) dash.setMatrixAt(i, m4.makeTranslation(X0 + i * 6, .012, 0)); dash.receiveShadow = true; dash.frustumCulled = false; sc.add(dash);
    // 路边每 10 米一块地牌，写着第几米
    for (let x = 0; x <= 150; x += 10) {
      const t = canvasTex(256, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#26323b'; g.font = '700 62px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${x} 米`, w / 2, h / 2); });
      flat(2.7, 1, .135, M({ map: t, transparent: true, roughness: .9, depthWrite: false }), x, 5.12); flat(.09, 1.7, .128, M({ color: 0x26323b }), x, 5.1).visible = false;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(.1, .16, .5), M({ color: 0xf2c230, roughness: .6 })); tick.position.set(x, .06, 4.24); sc.add(tick);
    }
  }
  buildScenery() {
    const sc = this.roadG, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
    const inst = (geo, mat, list, cast = true) => { const o = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, c], i) => { o.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), s3.set(sx, sy, sz))); if (c) o.setColorAt(i, C3(c)); }); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; sc.add(o); return o; };
    const trunk = [], crown = [], pole = [], head = [], post = [];
    for (let x = -190; x < 320; x += 13) { const z = -10.5 - rnd() * 1.6, k = .85 + rnd() * .5, X = x + rnd() * 4; trunk.push([X, 1.1 * k, z, k]); for (let j = 0; j < 6; j++) { const a = rnd() * 6.3, d = j ? .95 : 0; crown.push([X + Math.cos(a) * d * k, (3 + rnd() * 1.4) * k, z + Math.sin(a) * d * k, k * (.95 + rnd() * .5), k * (.85 + rnd() * .35), k * (.95 + rnd() * .5), rnd() * 6, ['#4f7436', '#5b8140', '#486b32', '#668b48'][j % 4]]); } }
    for (let x = -180; x < 320; x += 30) { pole.push([x, 3.6, -6.5]); head.push([x, 7.15, -5.6]); }
    for (let x = -198; x < 330; x += 4) post.push([x, .38, -6.15]);
    inst(new THREE.CylinderGeometry(.11, .17, 2.2, 8), M({ color: 0x5d4a38, roughness: 1 }), trunk);
    const ico = new THREE.SphereGeometry(1, 18, 12), ip = ico.attributes.position; for (let i = 0; i < ip.count; i++) { const k = 1 + .16 * Math.sin(ip.getX(i) * 7 + ip.getY(i) * 5) * Math.cos(ip.getZ(i) * 6 + ip.getY(i) * 3); ip.setXYZ(i, ip.getX(i) * k, ip.getY(i) * k, ip.getZ(i) * k); } ico.computeVertexNormals();
    this.leaf = M({ roughness: 1, envMapIntensity: .5 }); inst(ico, this.leaf, crown);
    const steel = M({ color: 0x8c9398, roughness: .5, metalness: .6 });
    inst(new THREE.CylinderGeometry(.055, .09, 7.2, 10), steel, pole); inst(new THREE.BoxGeometry(.3, .1, 1.9), steel, head);
    inst(new THREE.BoxGeometry(.1, .76, .1), steel, post); const rail = new THREE.Mesh(new THREE.BoxGeometry(530, .28, .06), steel); rail.position.set(65, .62, -6.08); rail.castShadow = true; sc.add(rail);
    // 街对面的房子：一面一面不同颜色，窗户是贴图
    const win = canvasTex(256, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = '#d8d8d2'; g.fillRect(12 + i * 64, 10 + j * 64, 40, 42); const q2 = g.createLinearGradient(0, 14 + j * 64, 0, 50 + j * 64); q2.addColorStop(0, '#6d8798'); q2.addColorStop(1, '#33424d'); g.fillStyle = q2; g.fillRect(15 + i * 64, 13 + j * 64, 34, 36); } });
    win.wrapS = win.wrapT = THREE.RepeatWrapping;
    let x = -200; while (x < 330) { const w = 13 + rnd() * 13, h = 8 + Math.floor(rnd() * 5) * 3.2, t = win.clone(); t.repeat.set(Math.round(w / 9), Math.round(h / 11) || 1); t.needsUpdate = true; const c = ['#d9cdb8', '#c9b7a4', '#cfd3d2', '#b98f78', '#dcd6c8', '#a9b3b6'][Math.floor(rnd() * 6)], b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 11), [M({ color: c }), M({ color: c }), M({ color: '#8d8a83' }), M({ color: c }), M({ map: t, color: c, roughness: .85 }), M({ color: c })]); b.position.set(x + w / 2, h / 2 - .06, -23 - rnd() * 4); b.castShadow = b.receiveShadow = true; sc.add(b); x += w + 1.5 + rnd() * 5; }
  }
  buildProps() {
    const sc = this.roadG;
    // 路障：两脚架 + 红白斜纹板
    const w = this.wall = new THREE.Group(), st = canvasTex(512, 64, (g, W, H2) => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, W, H2); g.fillStyle = '#c8281c'; for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(i * 64, H2); g.lineTo(i * 64 + 32, H2); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 32, 0); g.fill(); } });
    for (const y of [.45, .85]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.07, .26, 3.1), M({ map: st, roughness: .5 })); const uv = b.geometry; uv.attributes.uv.needsUpdate = true; b.position.set(.035, y, 0); b.castShadow = true; w.add(b); }
    for (const z of [-1.2, 1.2]) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.12, .06), M({ color: 0x4a4f54, roughness: .6 })); l.position.set(.1 + s * .17, .53, z); l.rotation.z = s * .3; l.castShadow = true; w.add(l); }
    for (const z of [-1.3, 1.3]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), M({ color: 0xffa010, emissive: 0xff8a00, emissiveIntensity: 1.2 })); l.position.set(.04, 1.1, z); w.add(l); }
    sc.add(w);
    const bt = canvasTex(256, 128, (g) => { ['#e0402a', '#f4efe2', '#2a62b8', '#f4efe2', '#f0b92a', '#f4efe2'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 43, 0, 43, 128); }); });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 32, 20), M({ map: bt, roughness: .45 })); this.ball.castShadow = true; sc.add(this.ball);
    // 可以摆的牌子：一根杆加一块牌，底下在路上画一条线
    const f = this.flag = new THREE.Group(), o1 = M({ color: 0xf28a12, roughness: .5, emissive: 0x6a3400, emissiveIntensity: .35 }), pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 2.6, 10), o1), base = new THREE.Mesh(new THREE.CylinderGeometry(.34, .4, .1, 24), o1), sign = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .06, 32).rotateX(Math.PI / 2), o1);
    pole.position.y = 1.3; base.position.y = .05; sign.position.y = 2.5; f.add(pole, base, sign); f.traverse((m) => { if (m.isMesh) m.castShadow = true; }); f.position.z = 3.35; const ln = new THREE.Mesh(new THREE.PlaneGeometry(.2, 3.3).rotateX(-Math.PI / 2), M({ color: 0xf28a12, polygonOffset: true, polygonOffsetFactor: -4 })); ln.position.set(0, .02, -1.5); f.add(ln); sc.add(f);
    this.strips = []; this.planeG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.arrow = new THREE.Group(); const am = new THREE.MeshBasicMaterial({ color: 0xd63a20, toneMapped: false }); this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, 1, 14).rotateZ(Math.PI / 2), am); this.tip = new THREE.Mesh(new THREE.ConeGeometry(.2, .5, 20).rotateZ(Math.PI / 2), am); this.arrow.add(this.shaft, this.tip); sc.add(this.arrow);
  }

  road(kind) {
    if (this.kind === kind) return; this.kind = kind;
    const [c, r, g, l] = { dry: [0x5d6064, .93, 0x6f8a4c, 0xffffff], wet: [0x34383d, .24, 0x6b8354, 0xe6ece6], ice: [0xc3d5e0, .16, 0xdde4e6, 0xe4ecec] }[kind];
    this.asphalt.color.set(c); this.asphalt.roughness = r; this.asphalt.envMapIntensity = kind === 'dry' ? .6 : 1.1; this.grass.color.set(g); this.leaf.color.set(l);
    this.sun.intensity = kind === 'wet' ? 2 : 3.1; this.scene.fog.color.set(kind === 'wet' ? 0xc3ccd1 : 0xdfe9ee);
  }

  /**
   * view = { road, cars: [{ s, lane, color, brake }], strips: [{ a, b, lane, c, w?, op? }], wall: 米 | null, ball: { x, y, z, r } | null, flag: 米 | null,
   *          props: [道具，见 bench.js], arrow: { x, lane, F } | null, cam: { mode: 'follow' | 'all', x, a, b }, labels: [{ x, y, z?, lane?, text, cls }] }
   */
  render(view, dt = 0) {
    const W = view.world || 'road'; if (W !== this.world) this.enterWorld(W);
    this.drawArrows(view.arrows || []);
    if (W !== 'road') { const S = this.sets[W]; for (let i = 1; i < this.cars.length; i++) if (this.cars[i]) this.cars[i].g.visible = false; S.update(view); this.props.update(view.props || []); this.free(S.cam(view, this.cam.aspect), view.cam.mode, dt, S.sun); this.finish(view, dt); return; }
    this.road(view.road || 'dry');
    view.cars.forEach((c, i) => this.car(i, c.color, c.truck).set(c.s, c.lane, c.brake, c.dir));
    for (let i = view.cars.length; i < this.cars.length; i++) if (this.cars[i]) this.cars[i].g.visible = false;
    this.props.update(view.props || []);
    this.wall.visible = view.wall != null; if (view.wall != null) { const hit = view.cars[0] ? view.cars[0].s.crush : 0; this.wall.position.set(view.wall + Math.min(hit, .12), 0, LANE[0]); this.wall.rotation.z = -Math.min(hit * .22, .2); }
    this.ball.visible = !!view.ball; if (view.ball) { this.ball.position.set(view.ball.x, view.ball.y + BALL_R, view.ball.z); this.ball.rotation.x = view.ball.r; }
    this.flag.visible = view.flag != null; if (view.flag != null) this.flag.position.x = view.flag;
    const A = view.arrow; this.arrow.visible = !!A && A.F > 60; if (this.arrow.visible) { const l = .5 + A.F / 8000 * 3.2; this.arrow.position.set(A.x, .5, LANE[A.lane] + 1.15); this.shaft.scale.x = l; this.shaft.position.x = -l / 2; this.tip.position.x = -l - .2; }
    const S = view.strips || [];
    S.forEach((s, i) => { let m = this.strips[i]; if (!m) { m = this.strips[i] = new THREE.Mesh(this.planeG, new THREE.MeshStandardMaterial({ transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false })); m.receiveShadow = true; m.renderOrder = 1; this.roadG.add(m); } const L = s.b - s.a; m.visible = L > .01; m.scale.set(Math.max(L, .01), 1, s.w || 1.1); m.position.set((s.a + s.b) / 2, .02 + i * .0008, LANE[s.lane] + (s.dz || 0)); m.material.color.set(s.c); m.material.opacity = s.op ?? .85; });
    for (let i = S.length; i < this.strips.length; i++) this.strips[i].visible = false;
    this.aim(view.cam, dt); this.finish(view, dt);
  }
  /** 第 i 辆车；换了颜色或换成货车（truck = 车长）就重做一辆 */
  car(i, color, truck = 0) { const key = `${color}${truck}${this.world === 'cabin'}`; let c = this.cars[i]; if (!c || c.key !== key) { if (c) this.scene.remove(c.g); c = this.cars[i] = truck ? new Truck3(color, truck) : new Car3(color); c.key = key; this.scene.add(c.g); } c.g.visible = true; return c; }
  enterWorld(W) {
    this.world = W; if (W !== 'road' && !this.sets[W]) { this.sets[W] = new ({ cliff: Cliff, curve: Curve, globe: Globe, cabin: Cabin, bench: Bench })[W](this); this.scene.add(this.sets[W].g); }
    this.roadG.visible = W === 'road'; for (const k in this.sets) this.sets[k].g.visible = k === W; for (const c of this.cars) if (c) c.g.visible = false; this.cur = null; this.fc = null; this.sh = 0; const S = this.sets[W], bg = S?.bg || 'sky';
    this.scene.background = bg === 'sky' ? this.sky : C3(bg === 'space' ? 0x05080f : 0xbfc6c9); this.scene.fog = bg === 'space' ? null : new THREE.Fog(bg === 'hall' ? 0xbfc6c9 : 0xdfe9ee, ...(S?.fog || [90, 420])); this.scene.environmentIntensity = 1; this.sun.intensity = bg === 'hall' ? 3 : 3.1; this.benchF = null; this.cam.near = W === 'cabin' ? .1 : .3; this.cam.fov = 30; this.cam.updateProjectionMatrix();
  }
  /** 力和速度的箭头：at 起点，dir 方向，len 米，c 颜色，w 粗细 */
  drawArrows(list) {
    list.forEach((a, i) => { let o = this.arrows[i]; if (!o) { const m = new THREE.MeshBasicMaterial({ toneMapped: false }); o = this.arrows[i] = { g: new THREE.Group(), s: new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, .5, 0), m), t: new THREE.Mesh(new THREE.ConeGeometry(2.7, 6.4, 20).translate(0, 3.2, 0), m), m }; o.g.add(o.s, o.t); this.scene.add(o.g); }
      const w = a.w || .075, h = Math.min(w * 6.4, a.len * .6), k = h / 6.4, L = Math.max(.001, a.len - h); o.g.visible = a.len > .02; o.m.color.set(a.c || '#d63a20'); o.m.depthTest = !a.front; o.g.renderOrder = a.front ? 9 : 0; o.s.renderOrder = o.t.renderOrder = a.front ? 9 : 0; o.g.position.set(...a.at); o.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...a.dir).normalize()); o.s.scale.set(w, L, w); o.t.position.y = L; o.t.scale.set(Math.min(w, k), k, Math.min(w, k)); });
    for (let i = list.length; i < this.arrows.length; i++) this.arrows[i].g.visible = false;
  }
  /** 新场景的镜头：换角度时从原来的地方慢慢挪过去；rigid = 跟着车走 */
  free(goal, mode, dt, sun) {
    const cam = this.cam, still = STILL || matchMedia('(prefers-reduced-motion: reduce)').matches, f = this.fc, fov = goal.fov || 30;
    if (!f || still) this.fc = { eye: goal.eye.clone(), look: goal.look.clone(), de: new THREE.Vector3(), dl: new THREE.Vector3(), mode, last: goal }; else {
      const jump = f.mode !== mode || (!goal.rigid && f.last.eye.distanceTo(goal.eye) > .5); if (jump) { f.de.copy(f.eye).sub(goal.eye); f.dl.copy(f.look).sub(goal.look); f.mode = mode; } const k = Math.exp(-dt * 4.2); f.de.multiplyScalar(k); f.dl.multiplyScalar(k); if (f.de.length() < .02) f.de.set(0, 0, 0); if (f.dl.length() < .02) f.dl.set(0, 0, 0); f.eye.copy(goal.eye).add(f.de); f.look.copy(goal.look).add(f.dl); f.last = goal;
    }
    const c = this.fc; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.position.copy(c.eye); cam.lookAt(c.look); cam.updateMatrixWorld(); this.moving = c.de.lengthSq() + c.dl.lengthSq() > 0;
    if (this.sh !== sun.s) { this.sh = sun.s; const s = sun.s; Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: sun.far }); this.sun.shadow.camera.updateProjectionMatrix(); } this.sun.target.position.set(...sun.c); this.sun.position.set(sun.c[0] + sun.dir[0], sun.c[1] + sun.dir[1], sun.c[2] + sun.dir[2]); this.sun.target.updateMatrixWorld();
  }
  /** 手指点在画面上：落在地面（plane = 'y'）或正对观众的竖直面（'z'）的哪一点 */
  toPoint(px, py, plane = 'y') { this.ray.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam); const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(new THREE.Plane(plane === 'z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), 0), p) ? p : null; }
  finish(view, dt) {
    this.r.render(this.scene, this.cam); this.write(view.labels || []);
    // 太卡就自己降一档：先降清晰度，再关影子
    if (dt > 0 && !STILL) { this.nf++; this.slow += dt; if (this.nf >= 40) { if (this.slow / this.nf > .034) { if (this.pr > 1) { this.pr = 1; this.size(); } else if (this.r.shadowMap.enabled) { this.r.shadowMap.enabled = false; this.sun.castShadow = false; } } this.nf = 0; this.slow = 0; } }
  }
  /** 镜头：follow 跟着车，车占画面宽四分之一以上；all 往后退到能看见 a～b 全程。换镜头时慢慢挪过去 */
  aim(c, dt) {
    if (c.mode === 'drive') {                             // 坐在驾驶位往前看
      const cam = this.cam; if (cam.fov !== 36) { cam.fov = 36; cam.updateProjectionMatrix(); } this.cur = null; this.mode = 'drive'; this.moving = false; const y = 1.42, tl = c.tilt || 0;
      cam.position.set(c.x - 1.75, y - tl * .8, LANE[0] - .1); cam.lookAt(c.x + 28, y - .55 - tl * 26, LANE[0] - .9); cam.updateMatrixWorld();
      const sh = this.sun.shadow.camera; if (this.sh !== 34) { this.sh = 34; Object.assign(sh, { left: -34, right: 34, top: 26, bottom: -26, near: 1, far: 160 }); sh.updateProjectionMatrix(); }
      this.sun.position.set(c.x + 46, 46, 30); this.sun.target.position.set(c.x + 24, 0, 0); this.sun.target.updateMatrixWorld(); this.scene.fog.near = 80; this.scene.fog.far = 360; return;
    }
    if (this.cam.fov !== 30) { this.cam.fov = 30; this.cam.updateProjectionMatrix(); }
    const all = c.mode === 'all', asp = this.cam.aspect, goal = all ? { x: (c.a + c.b) / 2, w: (c.b - c.a) * 1.04, el: .3, yaw: 0, up: .12, cz: 0 } : { x: c.x - 1.6, w: c.w || 13.5, el: c.el ?? .2, yaw: c.yaw ?? -.2, up: 0, cz: c.cz || 0 };   // cz：镜头对着的那一面离路中线多远，凑近看车轮时要写，不然镜头会钻进车里
    if (!this.cur || STILL || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.cur = { ...goal, off: 0 }; } else {
      if (this.mode !== c.mode) this.cur.off = this.cur.x - goal.x;
      const k = 1 - Math.exp(-dt * 4.2); this.cur.off *= 1 - k; if (Math.abs(this.cur.off) < .01) this.cur.off = 0;
      if (Math.abs(this.cur.x - goal.x - this.cur.off) > 30) this.cur.off = 0;
      this.cur.x = goal.x + this.cur.off; for (const n of ['w', 'el', 'yaw', 'up', 'cz']) { this.cur[n] += (goal[n] - this.cur[n]) * k; if (Math.abs(goal[n] - this.cur[n]) < .001) this.cur[n] = goal[n]; }
    }
    this.mode = c.mode; const q = this.cur, d = q.w / 2 / Math.tan(this.cam.fov * Math.PI / 360) / asp, ty = (c.ty ?? .9) + q.w * (.015 + q.up / asp * 1.6);   // up：拉远时把路放到画面下半截，少露草地
    this.cam.position.set(q.x + Math.sin(q.yaw) * Math.cos(q.el) * d, ty + Math.sin(q.el) * d, q.cz + Math.cos(q.yaw) * Math.cos(q.el) * d); this.cam.lookAt(q.x, ty, q.cz); this.cam.updateMatrixWorld();
    this.moving = q.off !== 0 || q.w !== goal.w || q.el !== goal.el;
    const s = Math.max(12, q.w * .62), sh = this.sun.shadow.camera; if (Math.abs((this.sh || 0) - s) > .5) { this.sh = s; Object.assign(sh, { left: -s, right: s, top: s * .7 + 6, bottom: -s * .7 - 6, near: 1, far: 160 }); sh.updateProjectionMatrix(); }
    this.sun.position.set(q.x + 22, 46, 30); this.sun.target.position.set(q.x, 0, 0); this.sun.target.updateMatrixWorld(); this.scene.fog.near = 60 + d; this.scene.fog.far = 380 + d * 2;
  }
  project(x, z = LANE[0], y = 0) { const p = new THREE.Vector3(x, y, z).project(this.cam); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h]; }
  toRoad(px, py) { this.ray.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam); const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p.x : null; }
  write(list) { placeLabels(this, list); }
}
export { LANE };
/** 画面上的字：贴在三维位置上的小标签，不出画面、不互相盖 */
export function placeLabels(st, list) {
  const box = [];
  list.forEach((l, i) => {
    let e = st.labels[i]; if (!e) { e = st.labels[i] = document.createElement('div'); st.host.append(e); }
    const cls = `lab-tag ${l.cls || ''}`; if (e.className !== cls) e.className = cls; if (e.textContent !== l.text) e.textContent = l.text;
    e.hidden = false; const [px, py] = st.project(l.x, l.z ?? LANE[l.lane ?? 0], l.y ?? 0), w = e.offsetWidth, h = e.offsetHeight;
    if (px < -40 || px > st.w + 40) { e.hidden = true; return; }
    const x = Math.max(4, Math.min(st.w - w - 4, px - w / 2)); let y = Math.max(34, Math.min(st.h - h - 4, py - h / 2));
    for (let k = 0; k < 6 && box.some((b) => x < b[0] + b[2] + 3 && x + w + 3 > b[0] && y < b[1] + b[3] + 2 && y + h + 2 > b[1]); k++) y = Math.min(st.h - h - 4, y + h + 3);
    box.push([x, y, w, h]); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  });
  for (let i = list.length; i < st.labels.length; i++) st.labels[i].hidden = true;
}
