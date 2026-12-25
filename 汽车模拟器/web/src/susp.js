// 「拆」里的前悬架台架：双叉臂前悬架的模型（models/susp.js，由 pack_susp.mjs 收拾好），放在车外的试验台上，车轮能上下跳 ±80 mm。
// 和 stage.js、fit.js 共用一块画布、一个渲染器。杆长不变是算出来的，公式在 双叉臂前悬架/web/kin.js。
// 模型自己的坐标：X 向车头、Y 向车外、Z 向上（mm）；这是左前轮。
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makeKin, mv, sub, MAXT } from '../../../双叉臂前悬架/web/kin.js';

export { MAXT };
const RAD = Math.PI / 180, EXPOSURE = .92, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** 零件：[id, 名字, 拆开时往哪走（前、外、上，mm）, 说明] */
export const SUSP_PARTS = [
  ['uca', '上叉臂', [0, -40, 230], '短的那根。内侧两个橡胶衬套装在副车架上，外侧一个球头连着转向节，绕内侧那条轴上下摆。它比下叉臂短，画的圆弧弯得更急，所以车轮上跳时把车轮上沿往里拉。'],
  ['lca', '下叉臂', [0, -60, -120], '长的那根，也是最受力的一根：车重经过弹簧压在它身上，刹车和过弯的力也主要由它传给车身。减震器的下端就拧在它中间。'],
  ['knuckle', '转向节', [0, 130, 0], '上下两个球头夹着的一块铸铝。车轮轴承、刹车卡钳都装在它身上。打方向时，拉杆推它绕着两个球头的连线转。'],
  ['damper', '弹簧和减震器', [-430, -20, 200], '弹簧撑住车重，减震器吃掉弹簧来回弹的能量。没有减震器，过一个坎车身会晃好几下。上面黄色的一截是缓冲块，跳到头时垫一下，不让铁碰铁。'],
  ['steer', '转向机和拉杆', [330, -60, 0], '方向盘最后推的就是这根齿条。拉杆的长度和两头的位置是配好的：车轮上下跳时，它跟着叉臂画差不多的弧，车轮才不会自己拐弯。'],
  ['brake', '刹车盘、卡钳和轮毂', [0, 330, 0], '卡钳装在转向节上不转，盘跟着车轮转。踩刹车时卡钳夹住盘。盘中间一圈是通风筋，转起来把热带走。'],
  ['wheel', '轮辋', [0, 560, 0], '五颗螺母压在轮毂上。辐条之间露空，也给刹车散热。'],
  ['tire', '轮胎', [0, 850, 0], '整辆车只有四块巴掌大的橡胶贴着地。悬架做的一切，都是为了让这块接地面尽量平、尽量贴着地。'],
  ['chassis', '副车架', [0, -360, 0], '悬架和转向机都装在它上面，它再用螺栓固定在车身上。叉臂内侧的四个轴、减震器上端的支座都在这里。'],
];
const PID = (p) => (p.group === 'arm' ? p.body : p.group), EX = Object.fromEntries(SUSP_PARTS.map(([id, , ex]) => [id, ex]));
export const RODS = [['上叉臂 前', 'UCA_F', 'UBJ'], ['上叉臂 后', 'UCA_R', 'UBJ'], ['下叉臂 前', 'LCA_F', 'LBJ'], ['下叉臂 后', 'LCA_R', 'LBJ'], ['转向节（球头距）', 'LBJ', 'UBJ'], ['转向拉杆', 'TI', 'TO']];
export const SUSP_VIEWS = { in: ['内侧', [1.56, .86, .48], [0, .29, -.52]], out: ['外侧', [1.41, .70, -2.22], [0, .28, -.60]], front: ['正前', [2.65, .36, -.54], [0, .29, -.54]] };

export class SuspStage {
  /** file = models/susp.js 解出来的 ArrayBuffer；tagBox = 放杆长数字的那一层；onChange(state) 跳动量变了；onPick(id, 名字) 点了零件 */
  constructor(canvas, renderer, tagBox) {
    Object.assign(this, { canvas, renderer, tagBox, active: false, travel: 0, ex: 0, exTo: 0, view: 'in', fitK: 0, playing: 0, dirty: true, sel: '', wheelMode: 0, lines: false, onChange: null, onPick: null, onGrab: null });
  }
  async init(file) {
    await MeshoptDecoder.ready;
    const n = new DataView(file).getUint32(0, true), D = this.D = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, n))), bin = new Uint8Array(file, 4 + n);
    this.kin = makeKin(D); this.HP = D.hp;
    const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    const scene = this.scene = new THREE.Scene(), cam = this.camera = new THREE.PerspectiveCamera(30, 1, .05, 30), BG = new THREE.Color(0x3d444c);
    scene.background = BG; scene.fog = new THREE.Fog(BG, 3.4, 8);
    const root = this.root = new THREE.Group(); root.rotation.x = -Math.PI / 2; scene.add(root);
    this._studio();
    // 材质按“零件 + 材料”各一份，点了哪一组只让那一组发亮
    const mats = this.mats = new Map(), hook = (m, o) => this._hook(m, o);
    const mat = (pid, k) => {
      const key = `${pid}|${k}`;
      if (!mats.has(key)) {
        const [c, me, ro, bump, coat] = D.mat[k], m = new (coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ metalness: me, roughness: ro });
        m.color.setRGB(...c, THREE.LinearSRGBColorSpace);
        if (k === 'tire' || k === 'rubber') m.color.multiplyScalar(1.9); if (k === 'tire_text') m.color.multiplyScalar(2.1);
        if (coat) { m.clearcoat = coat; m.clearcoatRoughness = .12; }
        mats.set(key, Object.assign(hook(m, { bump: bump && bump[1] >= .09 ? [bump[0] * .8, bump[1] * .9] : null, disc: k === 'disc' }), { userData: { pid, k } }));
      }
      return mats.get(key);
    };
    this.bodies = {}; this.deform = []; this.meshes = [];
    for (const b of ['chassis', 'lca', 'uca', 'knuckle', 'tierod', 'damper_lo', 'damper_up', 'pad']) { const g = new THREE.Group(); g.matrixAutoUpdate = false; root.add(g); this.bodies[b] = g; }
    const dec = ([at, len], count, size, mode) => { const o = new Uint8Array(count * size); MeshoptDecoder.decodeGltfBuffer(o, count, size, bin.subarray(at, at + len), mode); return o; };
    for (const p of D.parts) {
      const g = new THREE.BufferGeometry(), idx = new Uint32Array(dec(p.i, p.ni, 4, 'TRIANGLES').buffer), v = dec(p.v, p.nv, 12, 'ATTRIBUTES'), u = new Uint16Array(v.buffer), s8 = new Int8Array(v.buffer);
      g.setIndex(new THREE.BufferAttribute(p.nv > 65535 ? idx : new Uint16Array(idx), 1));
      const ao = new Uint8Array(p.nv), P = new Float32Array(p.nv * 3), N = new Int8Array(p.nv * 4), at = (a, i, st) => { for (let k = 0; k < 3; k++) P[i * 3 + k] = (p.lo[k] + a[i * st + k] * p.sc[k]) / 1000; };
      for (let i = 0; i < p.nv; i++) { at(u, i, 6); ao[i] = u[i * 6 + 3]; for (let k = 0; k < 3; k++) N[i * 4 + k] = s8[i * 12 + 8 + k]; }
      g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true)); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      const pid = PID(p), m = new THREE.Mesh(g, mat(pid, p.mat));
      if (p.keys) {
        const K = p.keys.map((k) => { const a = new Uint16Array(dec(k, p.nv, 8, 'ATTRIBUTES').buffer), f = new Float32Array(p.nv * 3); for (let i = 0; i < p.nv; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = (p.lo[c] + a[i * 4 + c] * p.sc[c]) / 1000; return f; });
        g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.computeVertexNormals(); this.deform.push({ g, K }); m.frustumCulled = false;
      } else g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
      m.castShadow = pid !== 'pad'; m.receiveShadow = true; m.userData = { pid, name: p.name, mat: p.mat };
      this.bodies[p.body].add(m); this.meshes.push(m);
    }
    const fl = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x565d64, roughness: .85 })); fl.position.z = -.32; fl.receiveShadow = true; root.add(fl);
    const WC = this.HP.WC, px = this.proxy = new THREE.Mesh(new THREE.CylinderGeometry(.317, .317, .225, 32), new THREE.MeshBasicMaterial());       // 拖车轮用的隐形圆柱
    px.position.set(WC[0] / 1000, WC[1] / 1000, WC[2] / 1000); px.visible = false; this.bodies.knuckle.add(px);
    this._rods(); this._controls();
    this.L0 = RODS.map(([, a, b]) => this.kin.dist(this.HP[a], this.HP[b]));
    this.sweep = Array.from({ length: 81 }, (_, i) => this.kin.solve(-80 + 2 * i));
    this.setTravel(0);
  }
  /** 摄影棚：暗墙 + 几块柔光箱，只用来反射 */
  _studio() {
    const { scene, renderer } = this, es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=normalize(p).y;vec3 c=mix(vec3(.13,.135,.145),vec3(.045,.05,.06),smoothstep(-.1,.4,h));c=mix(c,vec3(.24,.245,.255),smoothstep(0.,-.35,h));gl_FragColor=vec4(c,1.);}' })));
    for (const [x, y, z, w, h, p, c = 0xffffff] of [[4, 5.5, -4.5, 4, 3, 9, 0xfff4e6], [-5.5, 3.5, -2, 1.2, 5, 8, 0xe2eeff], [4, 2.6, 4.5, 4, 1.6, 4.5], [0, 7.5, .5, 5, 2, 5], [6.5, .8, 0, .7, 4, 5]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(p), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .02).texture; pm.dispose();
    const key = new THREE.DirectionalLight(0xfffaf2, 2.3); key.position.set(1.5, 2.3, -.1); key.target.position.set(0, .3, -.55); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .0012; Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .5, far: 5 });
    const rim = new THREE.DirectionalLight(0xdfeaff, 1.1); rim.position.set(-2, 1.4, -1); rim.target = key.target; scene.add(key, key.target, rim);
  }
  /** 给标准材质加三样：烘好的遮蔽、铸造面的细颗粒、刹车盘的一圈圈磨痕 */
  _hook(m, o) {
    const zc = (this.HP.WC[2] / 1000).toFixed(4);
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vAo;varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao;vOP=position;');
      let f = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vAo;varying vec3 vOP;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=vAo;reflectedLight.indirectSpecular*=mix(vAo,1.,.15);reflectedLight.directDiffuse*=mix(1.,vAo,.45);reflectedLight.directSpecular*=mix(1.,vAo,.6);');
      if (o.bump) { const s = o.bump[0].toFixed(1); f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float fade=clamp(1.-fwidth(vOP.x*${s})*.5-fwidth(vOP.z*${s})*.5,0.,1.);vec3 q=vOP*${s};vec3 g=vec3(vn(q+vec3(.4,0,0))-vn(q-vec3(.4,0,0)),vn(q+vec3(0,.4,0))-vn(q-vec3(0,.4,0)),vn(q+vec3(0,0,.4))-vn(q-vec3(0,0,.4)));normal=normalize(normal+g*${o.bump[1].toFixed(3)}*fade);}`); }
      if (o.disc) f = f.replace('#include <roughnessmap_fragment>', `float rr=length(vOP.xz-vec2(0.,${zc}));float ff=clamp(1.2-fwidth(rr*1400.)*1.2,0.,1.);float ring=mix(.5,vn(vec3(rr*1400.,0.,0.)),ff);float roughnessFactor=roughness*mix(.65,1.5,ring);diffuseColor.rgb*=mix(.86,1.06,ring);`);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `susp${JSON.stringify(o)}`; return m;
  }
  _rods() {
    const G = this.lineG = new THREE.Group(); G.visible = false; this.root.add(G);
    const mk = (c) => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false, toneMapped: false }), lm = mk(0xffc233), bm = mk(0xffffff);
    this.bars = RODS.map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0022, .0022, 1, 8), lm); m.renderOrder = 9; G.add(m); return m; });
    this.PT = ['UCA_F', 'UCA_R', 'LCA_F', 'LCA_R', 'LBJ', 'UBJ', 'TI', 'TO'];
    this.dots = this.PT.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.006, 16, 12), bm); m.renderOrder = 10; G.add(m); return m; });
    this.tags = RODS.map(() => { const d = document.createElement('div'); d.className = 'rtag'; d.hidden = true; this.tagBox.append(d); return d; }); this.mid = RODS.map(() => new THREE.Vector3());
  }
  _controls() {
    const ctl = this.controls = new OrbitControls(this.camera, this.canvas), cv = this.canvas;
    Object.assign(ctl, { enableDamping: true, dampingFactor: .12, minDistance: .5, maxDistance: 6, maxPolarAngle: Math.PI * .56, enabled: false });
    ctl.addEventListener('change', () => { this.dirty = true; });
    const ray = this.ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), aim = (e) => { const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, this.camera); };
    const front = () => ray.intersectObjects(this.meshes.filter((m) => m.visible), false)[0];
    let drag = null, down = null;
    cv.addEventListener('pointerdown', (e) => {
      if (!this.active || !e.isPrimary || e.button) return;
      down = [e.clientX, e.clientY]; aim(e);
      const h = this.ex < .02 && ray.intersectObject(this.proxy)[0], f = h && front();
      if (!f || !['wheel', 'tire', 'brake', 'knuckle'].includes(f.object.userData.pid)) return;        // 只有按在车轮上才是拖车轮，别处是转视角
      this.stop(); ctl.enabled = false; cv.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, t: this.travel, k: 2 * h.distance * Math.tan(this.camera.fov * RAD / 2) / cv.clientHeight * 1000 };
    }, true);
    cv.addEventListener('pointermove', (e) => { if (drag) { this.setTravel(drag.t - (e.clientY - drag.y) * drag.k); if (this.onGrab) this.onGrab(); } });
    const up = (e) => {
      drag = null; if (this.active) ctl.enabled = true;
      if (this.active && down && e.type === 'pointerup' && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { aim(e); const h = front(); if (this.onPick) this.onPick(h ? h.object.userData.pid : '', h ? h.object.userData.name : ''); }
      down = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  setActive(on) {
    this.active = on; this.controls.enabled = on; this.tags.forEach((t) => { t.hidden = !on || !this.lines; });
    if (on) { this.renderer.toneMappingExposure = EXPOSURE; this.resize(); this._shadow(); } else this.stop();
  }
  _shadow() { this.renderer.shadowMap.needsUpdate = true; this.dirty = true; }
  resize() {
    if (!this.active) return;
    const w = this.canvas.clientWidth || 2, h = this.canvas.clientHeight || 2, a = w / h, f = Math.max(1, 1.12 / a);
    this.renderer.setSize(w, h, false); this.camera.aspect = a; this.camera.updateProjectionMatrix(); this.dirty = true;
    if (Math.abs(f - this.fitK) > .02) { this.fitK = f; this.setView(this.view); }
  }
  setView(v) {
    this.view = v; const [, p, t] = SUSP_VIEWS[v], c = this.controls, k = this.fitK * (1 + this.exTo * (v === 'front' ? .4 : .75));
    c.target.set(t[0], t[1], t[2] - this.exTo * .22);
    this.camera.position.set(...p).sub(new THREE.Vector3(...t)).multiplyScalar(k).add(c.target); c.update(); this.dirty = true;
  }
  setExplode(x) { this.exTo = clamp(x, 0, 1); if (x) this.stop(); }
  _explode() {
    for (const m of this.meshes) { const e = EX[m.userData.pid]; if (e) m.position.set(e[0], e[1], e[2]).multiplyScalar(this.ex / 1000); else m.visible = this.ex < .02; }
    this._lines(); this._shadow();
  }
  _lines() { const on = this.lines && this.ex < .02; this.lineG.visible = on; this.tags.forEach((t) => { t.hidden = !on || !this.active; }); this.dirty = true; }
  setLines(on) { this.lines = on; this._lines(); }
  /** 0 实体 / 1 透明 / 2 隐藏 */
  setWheel(w) {
    this.wheelMode = w;
    const see = ['wheel', 'tire', 'tire_text'];
    for (const m of this.meshes) if (m.userData.pid === 'wheel' || m.userData.pid === 'tire') { m.visible = w === 0 || w === 1 && see.includes(m.userData.mat); m.castShadow = w === 0; }
    for (const m of this.mats.values()) if (['wheel', 'tire'].includes(m.userData.pid) && see.includes(m.userData.k)) { m.transparent = w === 1; m.opacity = w === 1 ? .16 : 1; m.depthWrite = w !== 1; m.needsUpdate = true; }
    this._shadow();
  }
  select(id) { this.sel = id; for (const m of this.mats.values()) { m.emissive.set('#ff9a1e'); m.emissiveIntensity = id && m.userData.pid === id ? .16 : 0; } this.dirty = true; }
  play() { this.playing = 1; this.phase = Math.asin(this.travel / MAXT); }
  stop() { if (this.playing) { this.playing = 0; if (this.onChange) this.onChange(this.state); } }
  /** 每根杆现在多长，和设计长度比 */
  rods() { const s = this.state, pt = (k) => s[k] || this.HP[k]; return RODS.map(([, a, b], i) => { const l = this.kin.dist(pt(a), pt(b)); return [l, l - this.L0[i]]; }); }
  /** 车轮走 1 mm，减震器走多少 mm */
  leverage() { const d = .05, k = this.kin; return -(k.solve(this.travel + d).damper - k.solve(this.travel - d).damper) / (2 * d); }
  setTravel(t) {
    this.travel = clamp(t, -MAXT, MAXT); const s = this.state = this.kin.solve(this.travel), P = this.kin.poses(s);
    for (const b in P) { const [R, p0, p1] = P[b], o = sub(p1, mv(R, p0)), g = this.bodies[b]; g.matrix.set(R[0][0], R[0][1], R[0][2], o[0] / 1000, R[1][0], R[1][1], R[1][2], o[1] / 1000, R[2][0], R[2][1], R[2][2], o[2] / 1000, 0, 0, 0, 1); g.matrixWorldNeedsUpdate = true; }
    for (const { g, K } of this.deform) {
      const n = K.length - 1, x = Math.min(n - 1e-6, (this.travel + MAXT) / (2 * MAXT) * n), i = Math.floor(x), f = x - i, A = K[i], B = K[i + 1], q = g.attributes.position;
      for (let k = 0; k < A.length; k++) q.array[k] = A[k] + (B[k] - A[k]) * f; q.needsUpdate = true; g.computeVertexNormals();
    }
    const pt = (k) => s[k] || this.HP[k], up = new THREE.Vector3(0, 1, 0), v = (k) => new THREE.Vector3(...pt(k)).multiplyScalar(.001);
    RODS.forEach(([, a, b], i) => { const A = v(a), B = v(b), d = B.clone().sub(A); this.mid[i].copy(A).lerp(B, i === 4 ? .5 : i < 4 ? (i % 2 ? .42 : .3) : .4); this.bars[i].position.copy(A).lerp(B, .5); this.bars[i].scale.y = d.length(); this.bars[i].quaternion.setFromUnitVectors(up, d.normalize()); });
    this.PT.forEach((k, i) => this.dots[i].position.copy(v(k)));
    this.rods().forEach(([l], i) => { this.tags[i].textContent = l.toFixed(1); });
    this._shadow();
    if (this.onChange) this.onChange(s);
  }
  update(dt) {
    if (this.playing) { this.phase += dt / 4 * 2 * Math.PI; this.setTravel(MAXT * Math.sin(this.phase)); }
    if (this.ex !== this.exTo) { this.ex += clamp(this.exTo - this.ex, -dt * 1.4, dt * 1.4); this._explode(); }
    this.controls.update();
    if (!this.dirty) return;
    this.dirty = false; this.renderer.render(this.scene, this.camera);
    if (this.lineG.visible) { const w = this.canvas.clientWidth, h = this.canvas.clientHeight, p = new THREE.Vector3(); this.mid.forEach((m, i) => { p.copy(m).applyMatrix4(this.root.matrixWorld).project(this.camera); this.tags[i].style.transform = `translate(${(p.x + 1) / 2 * w}px,${(1 - p.y) / 2 * h}px) translate(-50%,-50%)`; }); }
  }
}
