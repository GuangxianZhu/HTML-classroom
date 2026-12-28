// 渲染：一个画布，一到两个视口。机位 view = [目标x, y, z, 方位角°, 仰角°, 画面里要装下的宽, 高]
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const d0 = (h, w, t, W, H) => Math.max(h / 2 / t, w / 2 / (t * W / H)) * t;   // 顶上有角标时，画面往下让的距离
const V = (...a) => new THREE.Vector3(...a), FOV = 32;
export class Stage {
  constructor(cv, { still, lite }) {
    this.cv = cv; this.still = still; this.lite = lite; this.dirty = true;
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: !lite, preserveDrawingBuffer: still, powerPreference: 'high-performance' });
    r.shadowMap.enabled = !lite; r.shadowMap.autoUpdate = false; this.moved = true;   // 零件没动就不重算影子，省手机电量
    r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .98; r.setScissorTest(true);
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    this.eyes = [];
  }
  eye(div) {
    const cam = new THREE.PerspectiveCamera(FOV, 1, .05, 60), c = new OrbitControls(cam, div), e = { div, cam, c, fly: null, labels: document.createElement('div') };
    Object.assign(c, { enableDamping: true, dampingFactor: .1, minDistance: .4, maxDistance: 12, maxPolarAngle: 1.555 }); cam.position.set(1, 2, 6);
    c.addEventListener('start', () => { e.fly = null; }); c.addEventListener('change', () => { this.dirty = true; }); e.labels.className = 'labels'; div.append(e.labels); this.eyes.push(e); return e;
  }
  view(e, v, snap) {
    const [x, y, z, az, el, w, h] = v, a = az * Math.PI / 180, b = el * Math.PI / 180, W = e.div.clientWidth || 1, H0 = e.div.clientHeight || 1, pad = Math.min(H0 * .3, Math.max(0, (e.top || 8) - 12)), H = H0 - pad, t = Math.tan(FOV * Math.PI / 360), d = Math.max(h / 2 / t, w / 2 / (t * W / H)) * 1.04 * H0 / H, q = V(x, y + pad / H0 * d0(h, w, t, W, H), z), p = V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(d).add(q); p.y = Math.max(.12, p.y); e.v = v;
    if (snap || this.still) { e.fly = null; e.cam.position.copy(p); e.c.target.copy(q); e.c.update(); } else { const o0 = e.cam.position.clone().sub(e.c.target), o1 = p.clone().sub(q), s0 = new THREE.Spherical().setFromVector3(o0), s1 = new THREE.Spherical().setFromVector3(o1); s1.theta = s0.theta + Math.atan2(Math.sin(s1.theta - s0.theta), Math.cos(s1.theta - s0.theta)); e.fly = { t: 0, q0: e.c.target.clone(), q, s0, s1 }; } this.dirty = true;
  }
  tick(dt) { for (const e of this.eyes) { if (e.fly) { const f = e.fly; f.t = Math.min(1, f.t + dt / 1.1); const u = f.t * f.t * (3 - 2 * f.t), s = new THREE.Spherical(Math.exp(Math.log(f.s0.radius) * (1 - u) + Math.log(f.s1.radius) * u), f.s0.phi + (f.s1.phi - f.s0.phi) * u, f.s0.theta + (f.s1.theta - f.s0.theta) * u); e.c.target.lerpVectors(f.q0, f.q, u); e.cam.position.setFromSpherical(s).add(e.c.target); if (f.t >= 1) e.fly = null; this.dirty = true; } if (!e.div.hidden) e.c.update(); } }
  resize() { const w = this.cv.parentElement.clientWidth, h = this.cv.parentElement.clientHeight; if (!w || !h) return; this.r.setPixelRatio(this.dpr || Math.min(devicePixelRatio, this.lite ? 1 : 2)); this.r.setSize(w, h, false); this.eyes.forEach((e) => e.v && this.view(e, e.v, true)); this.dirty = true; }
  draw() {
    const R = this.cv.getBoundingClientRect(); for (const e of this.eyes) { if (e.div.hidden || !e.scene) continue; const b = e.div.getBoundingClientRect(), x = b.left - R.left, y = R.bottom - b.bottom; if (!b.width) continue; e.cam.aspect = b.width / b.height; e.cam.updateProjectionMatrix(); e.scene.environment = this.env; this.r.setViewport(x, y, b.width, b.height); this.r.setScissor(x, y, b.width, b.height); this.r.shadowMap.needsUpdate = this.moved; this.r.render(e.scene, e.cam); this.place(e, b.width, b.height); } this.dirty = this.moved = false;
  }
  tags(e, list) { const k = JSON.stringify(list); if (e.k === k) return; e.k = k; e.labels.replaceChildren(...list.map(([x, y, z, t, dn]) => { const s = document.createElement('span'), i = document.createElement('i'); s.textContent = t; const w = document.createElement('div'); w.append(i, s); w.p = V(x, y, z); w.dn = dn; return w; })); this.dirty = true; }
  place(e, W, H) { // 文字放在锚点上方，互相挤到就往上让，不出画面
    const L = [...e.labels.children].map((o) => { const q = o.p.clone().project(e.cam), s = o.lastChild; return { o, s, x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, w: s.offsetWidth, h: s.offsetHeight, on: q.z < 1 }; }).sort((a, b) => b.y - a.y), done = [], top = e.top || 8;
    for (const l of L) { l.o.style.display = l.on && l.x > -20 && l.x < W + 20 && l.y > 0 && l.y < H ? '' : 'none'; let x = Math.min(W - l.w - 6, Math.max(6, l.x - l.w / 2)), y = l.o.dn ? l.y + 24 : l.y - l.h - 26; const hit = () => done.find((d) => x < d.x + d.w + 6 && x + l.w + 6 > d.x && y < d.y + d.h + 5 && y + l.h + 5 > d.y); for (let i = 0, d; i < 6 && (d = hit()); i++) y = l.o.dn ? d.y + d.h + 6 : d.y - l.h - 6; if (y < top) { y = Math.max(top, l.y + 24); for (let i = 0, d; i < 6 && (d = hit()); i++) y = d.y + d.h + 6; } done.push({ x, y, w: l.w, h: l.h }); l.s.style.transform = `translate(${x}px,${y}px)`; const up = y < l.y, y0 = up ? y + l.h : l.y, y1 = up ? l.y : y; l.o.firstChild.style.cssText = `transform:translate(${Math.min(x + l.w - 8, Math.max(x + 8, l.x))}px,${y0}px);height:${Math.max(0, y1 - y0)}px`; }
  }
}
