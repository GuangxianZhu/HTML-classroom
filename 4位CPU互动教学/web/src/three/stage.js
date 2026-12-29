// 三维舞台：一个画布给所有课用。只在有变化时才画一帧；显卡资源被手机收走时重建渲染器，场景和镜头都留着。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);
const Q = new URLSearchParams(location.search), still = Q.has('still'), lite = Q.has('lite');   // 截图和自检用：still = 动画直接到终点，lite = 没显卡的机器少画点
const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Stage {
  // tap(k)：点到了哪个按钮；fail()：三维彻底起不来
  constructor({ tap, fail }) {
    this.onTap = tap; this.onFail = fail; this.low = 0; this.tries = 0; this.tweens = new Set(); this.hits = []; this.faces = []; this.w = 0;
    this.el = document.createElement('div'); this.el.className = 'v3';
    this.el.innerHTML = '<div class="v3b"><span>左右拖可以转</span><button data-v="in" aria-label="放大">＋</button><button data-v="out" aria-label="缩小">−</button><button data-v="top">俯视</button><button data-v="home">回正</button></div><p class="v3c"></p>';
    this.pad = document.createElement('div'); this.pad.className = 'v3p'; this.tabs = document.createElement('div'); this.tabs.className = 'v3t'; this.el.prepend(this.tabs, this.pad);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0xe4e9ed);
    this.cam = new THREE.PerspectiveCamera(26, 1, 1, 400);
    this.sun = new THREE.DirectionalLight(0xfff4e6, 2.1); this.sun.castShadow = true; this.sun.shadow.autoUpdate = false; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.radius = 4; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ opacity: 0.2 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.scene.add(this.sun, this.sun.target, this.floor);
    this.make(); this.input();
    new ResizeObserver(() => this.size()).observe(this.pad);
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; this.kick(); }).observe(this.pad);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!this.gl || this.gl.getContext().isContextLost()) this.revive(); else this.draw(); } });
  }

  // ─── 渲染器 ───
  make() {
    this.drop();
    const gl = new THREE.WebGLRenderer({ antialias: !lite, powerPreference: 'default' });
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = !lite; gl.shadowMap.type = THREE.PCFShadowMap;
    const pm = new THREE.PMREMGenerator(gl), room = new RoomEnvironment(); this.scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose(); room.dispose?.();
    gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.gl === gl) { this.lost = true; if (!document.hidden) setTimeout(() => this.revive(), 350); } });
    this.gl = gl; this.lost = false; this.pad.append(gl.domElement); this.born = performance.now(); this.w = 0; this.size();
  }
  drop() {
    const o = this.gl; this.gl = null; if (!o) return;
    o.domElement.remove(); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.scene.environment = null;
    try { o.dispose(); if (!o.getContext().isContextLost()) o.forceContextLoss(); } catch { /* 已经断了的，释放失败无所谓 */ }
  }
  revive() {
    if (this.gl && !this.lost && !this.gl.getContext().isContextLost()) return;
    if (performance.now() - this.born > 8000) this.tries = 0;
    if (++this.tries > 4) { this.drop(); this.onFail(); return; }
    this.low = Math.min(2, this.low + (this.tries > 1 ? 1 : 0));
    try { this.make(); this.shade(); } catch { setTimeout(() => this.revive(), 900); }
  }

  // ─── 场景 ───
  // make(ctx) 返回 { root, box:[x0,y0,z0,x1,y1,z1], az, el, update, caption, live?, tick? }
  open(make) {
    this.close();
    const ctx = { calm, to: (o, k, v, ms = 300) => this.to(o, k, v, ms), tween: (ms, f, end) => this.tween(ms, f, end), face: (o) => this.faces.push(o),
      hit: (parent, k, [w, h, d], [x, y, z] = [0, h / 2, 0]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); m.visible = false; m.userData.k = k; parent.add(m); this.hits.push(m); return m; } };
    const s = this.cur = make(ctx), [x0, y0, z0, x1, y1, z1] = s.box;
    this.scene.add(s.root); this.floor.position.y = s.floor ?? y0;
    this.corners = [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => new THREE.Vector3(x, y, z))));
    this.mid = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, S = this.sun; S.target.position.copy(this.mid); S.position.copy(this.mid).add(new THREE.Vector3(-0.55, 1.5, -0.35).multiplyScalar(r * 1.6));
    Object.assign(S.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: r * 5 }); S.shadow.camera.updateProjectionMatrix();
    this.home(false); this.w = 0; this.size();
  }
  close() {
    this.tweens.clear(); this.hits = []; this.faces = [];
    const s = this.cur; this.cur = null; if (!s) return;
    this.scene.remove(s.root);
    s.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); for (const m of [].concat(o.material || [])) m.map?.dispose(); });   // 材质不 dispose：着色器留着，换课时不用重新编译
  }
  update(...a) { this.cur?.update(...a); this.el.querySelector('.v3c').innerHTML = this.cur?.caption ?? ''; this.shade(); }
  shade() { this.sun.shadow.needsUpdate = true; this.draw(); }

  // ─── 镜头 ───
  home(go = true) { const s = this.cur; const v = { az: s.az ?? 0, el: s.el ?? 0.9, zoom: 1, px: 0, pz: 0 }; if (go) this.fly(v); else this.v = v; this.pad.style.touchAction = 'pan-y'; }
  fly(to) { const a = { ...this.v }; this.tween(320, (u) => { for (const k in to) this.v[k] = a[k] + (to[k] - a[k]) * u; }, null, true); }
  zoom(k) { const z = Math.min(3.5, Math.max(0.8, this.v.zoom * k)); if (z < 1.05) return this.fly({ zoom: Math.max(z, 0.8), px: 0, pz: 0 }), this.pad.style.touchAction = 'pan-y'; this.fly({ zoom: z }); this.pad.style.touchAction = 'none'; }
  // 正好装下整个场景的距离；转镜头时不跟着变。横向视角固定，返回的是装得最紧凑的高宽比
  fit(ratio) {
    const s = this.cur, th = 0.25, tv = th * ratio, q = new THREE.Vector3(), M = 0.97; let need = 0;
    const az = s.az ?? 0, el = s.el ?? 0.9, f = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), r = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), u = f.clone().cross(r);
    let d = 0; this.shift = 0;
    for (let i = 0; i < 6; i++) {
      d = 0; let hi = -9, lo = 9;
      for (const c of this.corners) { q.copy(c).sub(this.mid).addScaledVector(u, -this.shift); d = Math.max(d, q.dot(f) + Math.abs(q.dot(r)) / (th * M), q.dot(f) + Math.abs(q.dot(u)) / (tv * M)); }
      for (const c of this.corners) { q.copy(c).sub(this.mid).addScaledVector(u, -this.shift); const y = q.dot(u) / ((d - q.dot(f)) * tv); hi = Math.max(hi, y); lo = Math.min(lo, y); }
      this.shift += ((hi + lo) / 2) * tv * d * 0.8; need = ((hi - lo) / 2) * ratio;
    }
    this.dist = d; return need / M;
  }
  aim() {
    const { az, el, zoom, px, pz } = this.v, c = this.cam, e = Math.min(1.553, Math.max(0.12, el)), f = new THREE.Vector3(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)), r = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), u = f.clone().cross(r);
    const t = this.mid.clone().addScaledVector(u, this.shift + pz).addScaledVector(r, px);
    c.position.copy(t).addScaledVector(f, this.dist / zoom); c.up.set(0, 1, 0); c.lookAt(t); c.updateMatrixWorld();
  }
  size() {
    if (!this.gl || !this.cur || !this.pad.isConnected) return;
    const w = this.pad.clientWidth; if (!w) return;
    const h = Math.round(Math.min(w * Math.min(1.5, this.fit(3)), Math.max(330, innerHeight * (w > 440 ? 0.66 : 0.72)))), pr = lite ? +(Q.get('lite')) || 0.5 : Math.min(devicePixelRatio || 1, [2, 1.5, 1][this.low]);
    if (w === this.w && h === this.h && pr === this.pr) return this.draw();
    Object.assign(this, { w, h, pr }); this.pad.style.height = `${h}px`; this.gl.setPixelRatio(pr); this.gl.setSize(w, h);
    this.cam.aspect = w / h; this.fit(h / w); this.cam.fov = (Math.atan((0.25 * h) / w) * 360) / Math.PI; this.cam.updateProjectionMatrix(); this.draw();
  }

  // ─── 动画 ───
  tween(ms, f, end, always) {
    if (calm && (!always || still)) { f(1); end?.(); this.shade(); return null; }
    const t = { t: 0, ms, f, end }; this.tweens.add(t); this.kick(); return t;
  }
  to(o, k, v, ms) { for (const t of this.tweens) if (t.o === o && t.k === k) this.tweens.delete(t); const a = o[k]; if (a === v) return; const t = this.tween(ms, (u) => { o[k] = a + (v - a) * u; }); if (t) Object.assign(t, { o, k }); }
  draw() { this.dirty = true; this.kick(); }
  kick() { if (!this.raf && this.cur && this.pad.isConnected) { this.last = 0; this.raf = requestAnimationFrame((n) => this.frame(n)); } }
  frame(now) {
    this.raf = 0; if (!this.cur || !this.gl || this.lost || document.hidden || !this.pad.isConnected) return;
    const dt = this.last ? Math.min(0.06, (now - this.last) / 1000) : 0.016, gap = this.last ? now - this.last : 0; this.last = now;
    let run = this.tweens.size > 0;
    for (const t of [...this.tweens]) { t.t += dt * 1000; const u = Math.min(1, t.t / t.ms); t.f(ease(u)); if (u >= 1) { this.tweens.delete(t); t.end?.(); } }
    if (run) this.sun.shadow.needsUpdate = true;
    if (this.cur.live?.() && this.seen !== false && !calm) { this.cur.tick(dt); run = true; }
    if (run || this.dirty) { this.dirty = false; this.render(); }
    // 连续播放时跟不上就降清晰度；30 帧（手机低电量模式）算正常
    if (gap) { this.avg = (this.avg ?? 20) * 0.92 + gap * 0.08; if (this.avg > 52 && this.low < 2) { this.low++; this.avg = 20; this.size(); } }
    if (run || this.dirty || this.tweens.size) this.raf = requestAnimationFrame((n) => this.frame(n));
  }
  render() { this.aim(); const q = this.cam.quaternion; for (const o of this.faces) { o.parent.updateWorldMatrix(true, false); o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); } this.gl.render(this.scene, this.cam); }

  // ─── 手势：横着拖 = 转；竖着划留给页面滚动；放大以后拖 = 平移；两指捏合 = 缩放 ───
  input() {
    const P = new Map(), pad = this.pad; let moved = 0, pinch = 0;
    pad.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); moved = P.size > 1 ? 99 : 0; pinch = 0; });
    addEventListener('pointermove', (e) => {
      if (!P.has(e.pointerId)) { if (e.pointerType === 'mouse' && pad.contains(e.target)) pad.style.cursor = this.pick(e) ? 'pointer' : 'grab'; return; }
      const [x, y] = P.get(e.pointerId), dx = e.clientX - x, dy = e.clientY - y; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 7 || !this.cur) return;
      const v = this.v, pan = v.zoom > 1.05 && (e.pointerType !== 'mouse' || e.shiftKey || e.buttons === 2), k = (this.dist / v.zoom) * Math.tan((this.cam.fov * Math.PI) / 360) * 2 / this.h;
      if (P.size > 1) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { v.zoom = Math.min(3.5, Math.max(0.8, (v.zoom * d) / pinch)); pad.style.touchAction = v.zoom > 1.05 ? 'none' : 'pan-y'; } pinch = d; }
      else if (pan) { v.px -= dx * k; v.pz += dy * k; } else { v.az -= dx * 0.007; if (e.pointerType === 'mouse') v.el = Math.min(1.553, Math.max(0.15, v.el + dy * 0.006)); }
      this.draw();
    });
    const up = (e) => { if (!P.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved < 7 && !P.size) { const k = this.pick(e); if (k) this.onTap(k); } };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
    pad.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); this.v.zoom = Math.min(3.5, Math.max(0.8, this.v.zoom * Math.exp(-e.deltaY * 0.01))); this.draw(); } }, { passive: false });
    this.el.querySelector('.v3b').addEventListener('click', (e) => { const k = e.target.dataset.v; if (k === 'in') this.zoom(1.4); if (k === 'out') this.zoom(1 / 1.4); if (k === 'top') this.fly({ az: 0, el: 1.553 }); if (k === 'home') this.home(); });
  }
  pick(e) {
    if (!this.cur || !this.gl) return null;
    const r = this.pad.getBoundingClientRect(), c = new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam);
    return c.intersectObjects(this.hits, false)[0]?.object.userData.k ?? null;
  }
  // 测试用：某个按钮在屏幕上的位置
  where(k) { const m = this.hits.find((q) => q.userData.k === k); if (!m) return null; this.aim(); const v = m.getWorldPosition(new THREE.Vector3()).project(this.cam), r = this.pad.getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; }
}
