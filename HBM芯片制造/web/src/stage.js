// 三维舞台：一块画布分成两个窗口 a（左 / 上）和 b（右 / 下），共用一个拖动视角。
// show({ a: {view, ...参数}, b: {view, ...参数}, caps: [左标题, 右标题], note, solo })
// 每种 view 是 views 里的一个函数 (kit, 参数) => { frame, update(参数), tick(dt), api }；同一个 view 只换参数时调 update，不重建。
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { studioEnv, gradient } from './look.js';

export const BLUE = '#3f8ff0', ORANGE = '#ff7d32';
const FOV = 24, RAD = Math.PI / 180;

export function createStage(canvas, host, views, opt = {}) {
  const touch = matchMedia('(pointer: coarse)').matches, fine = opt.fine ?? !touch;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.75 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  const env = studioEnv(renderer);
  const bg = { a: gradient('#46525f', '#0c1015'), b: gradient('#554a43', '#100d0b') };

  const mk = (cls) => { const e = document.createElement('div'); e.className = cls; host.append(e); return e; };
  const sides = ['a', 'b'].map((key) => {
    const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 1; scene.background = bg[key];
    const sun = new THREE.DirectionalLight('#fff1e0', 2.6); sun.castShadow = true;
    const ms = touch ? 1024 : 2048; sun.shadow.mapSize.set(ms, ms); sun.shadow.radius = 5; sun.shadow.intensity = 0.85;
    const rim = new THREE.DirectionalLight('#9cc4ff', 1.1);
    scene.add(sun, sun.target, rim, rim.target);
    const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1000); scene.add(cam);
    const root = new THREE.Group(); scene.add(root);
    // 地面：接影子，边缘淡出
    const fg = document.createElement('canvas'); fg.width = fg.height = 128; const g = fg.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#999'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: key === 'a' ? '#1d242c' : '#26201c', roughness: 0.62, metalness: 0, envMapIntensity: 0.35, transparent: true, alphaMap: new THREE.CanvasTexture(fg), depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = -1; scene.add(floor);
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const comp = new EffectComposer(renderer, rt); comp.setPixelRatio(1);
    comp.addPass(new RenderPass(scene, cam));
    let ao = null;
    if (fine) { ao = new GTAOPass(scene, cam, 4, 4); ao.blendIntensity = 0.85; comp.addPass(ao); const draw = ao.render.bind(ao); ao.render = (...q) => { const b = scene.background; scene.background = null; draw(...q); scene.background = b; }; /* 背景板会被算进遮蔽，先拿掉 */ }
    const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 1.35); comp.addPass(bloom);
    comp.addPass(new OutputPass());
    return { key, scene, sun, rim, cam, root, floor, comp, ao, cap: mk('cap ' + key), text: mk('typed ' + key), tags: [], rect: [0, 0, 1, 1], view: null, spec: null, frame: null, cur: null };
  });
  const divider = mk('divider'), noteEl = mk('span');
  const ghost = document.createElement('canvas'); ghost.className = 'ghost'; host.prepend(ghost);

  let spec = null, dirty = true, W = 0, H = 0, last = 0, onFrame = null, painted = false;
  const user = { az: 0, pol: 0, zoom: 1, taz: 0, tpol: 0, tz: 1 };

  // ---------------------------------------------------------------- 给 view 用的工具
  function kitFor(s) {
    return {
      THREE, side: s.key, root: s.root, color: s.key === 'a' ? BLUE : ORANGE, touch,
      add(...o) { s.root.add(...o); return o[0]; },
      mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.own = true; s.root.add(m); return m; },
      box(w, h, d, x, y, z, mat) { return this.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z); },
      tag(text, pos, cls = '') {
        const e = mk('tag ' + cls); e.innerHTML = `<i></i><span>${text}</span>`;
        const t = { el: e, pos: pos instanceof THREE.Object3D ? pos : new THREE.Vector3(...pos), on: true, set(v) { if (t.txt !== v) { t.txt = v; e.lastChild.textContent = v; dirty = true; } }, move(x, y, z) { t.pos.set(x, y, z); dirty = true; }, show(v) { t.on = v; dirty = true; } };
        s.tags.push(t); return t;
      },
      dirty() { dirty = true; },
      frame(f) { s.frame = { ...s.frame, ...f }; dirty = true; },       // 平滑移动镜头
    };
  }
  function clear(s) {
    s.root.traverse((o) => { if (o.userData.own) { o.geometry.dispose(); [].concat(o.material).forEach((m) => { if (m && !m.userData.shared) m.dispose(); }); } });
    s.root.clear(); s.tags.forEach((t) => t.el.remove()); s.tags = []; s.view = null;
  }

  function snapshot(k) {
    if (!painted) return;
    ghost.width = canvas.width; ghost.height = canvas.height; ghost.getContext('2d').drawImage(canvas, 0, 0);
    ghost.style.transition = 'none'; ghost.style.opacity = 1; ghost.style.transform = 'scale(1)'; void ghost.offsetWidth;
    ghost.style.transition = 'opacity .6s ease, transform .6s cubic-bezier(.5,0,.8,.4)'; ghost.style.opacity = 0; ghost.style.transform = `scale(${k})`;
  }

  function show(sp) {
    const changed = !spec || ['a', 'b'].some((k) => !sp[k] || !spec[k] || sp[k].view !== spec[k].view || sp[k].rebuild !== spec[k].rebuild) || sp.solo !== spec.solo;
    if (changed) {
      snapshot(spec ? (sp.zoomOut ? 0.8 : 1.35) : 1);
      user.taz = user.tpol = 0; user.tz = 1; user.zoom = 1;
    }
    for (const s of sides) {
      const p = sp[s.key];
      if (!p) { clear(s); s.frame = s.cur = s.spec = null; continue; }
      if (s.view && s.spec && s.spec.view === p.view && s.spec.rebuild === p.rebuild) { s.spec = p; if (s.view.update) s.view.update(p); s.frame = { floor: null, ...(s.view.frameOf ? s.view.frameOf(p) : s.view.frame), ...(p.frame || {}) }; continue; }
      clear(s); s.spec = p; s.frame = null;
      const v = views[p.view](kitFor(s), p); s.view = v;
      s.frame = { floor: null, ...v.frame, ...(p.frame || {}), ...(s.frame || {}) };
      s.root.traverse((o) => { if (o.isMesh && o.castShadow === false && !o.userData.noShadow) { o.castShadow = o.receiveShadow = !(o.material.transparent); } });
      const f = s.frame; s.cur = { az: f.az - 0.3, pol: f.pol, w: f.w * 1.12, h: f.h * 1.12, c: [...f.c] };
    }
    spec = sp;
    sides.forEach((s, i) => { s.cap.innerHTML = (sp.caps || [])[i] || ''; s.text.hidden = true; s.text.textContent = ''; });
    noteEl.textContent = sp.note || '';
    if (changed) choose(); layout();
  }

  // ---------------------------------------------------------------- 尺寸
  const fit = (vert) => { const w = vert ? W : W / 2, h = vert ? H / 2 : H; return Math.min(...sides.filter((s) => s.frame).map((s) => Math.min(w / s.frame.w, h / s.frame.h) * s.frame.w)); };
  let vertical = false;                               // 左右摆还是上下摆：哪种画得大用哪种
  const measure = () => { const r = canvas.parentElement.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height); };
  const choose = () => { if (!W) measure(); if (spec && W) vertical = !!spec.stack || fit(true) >= fit(false); };
  function layout() {
    measure(); if (!W || !H || !spec) return;
    renderer.setSize(W, H, false);
    const solo = spec.solo, vert = !solo && vertical;
    host.classList.toggle('vert', !!vert); document.body.classList.toggle('pv', !!vert); host.classList.toggle('solo-a', solo === 'a'); host.classList.toggle('solo-b', solo === 'b');
    const hw = Math.floor(W / 2), hh = Math.floor(H / 2);
    sides[0].rect = solo ? (solo === 'a' ? [0, 0, W, H] : null) : vert ? [0, hh, W, H - hh] : [0, 0, hw, H];
    sides[1].rect = solo ? (solo === 'b' ? [0, 0, W, H] : null) : vert ? [0, 0, W, hh] : [hw, 0, W - hw, H];
    const pr = renderer.getPixelRatio();
    for (const s of sides) if (s.rect) { const w = Math.max(2, Math.round(s.rect[2] * pr)), h = Math.max(2, Math.round(s.rect[3] * pr)); if (s.cw !== w || s.ch !== h) { s.cw = w; s.ch = h; s.comp.setSize(w, h); } }
    dirty = true;
  }
  new ResizeObserver(() => { measure(); choose(); layout(); }).observe(canvas.parentElement);

  // ---------------------------------------------------------------- 画一帧
  const tmp = new THREE.Vector3();
  function render() {
    renderer.setRenderTarget(null);
    for (const s of sides) {
      if (!s.rect || !s.frame) { s.tags.forEach((t) => { t.el.style.visibility = 'hidden'; }); continue; }
      const [x, y, w, h] = s.rect, cam = s.cam, f = s.cur, k = 2 * Math.tan(FOV / 2 * RAD);
      cam.aspect = w / h;
      const d = Math.max(f.w / (k * cam.aspect), f.h / k) / user.zoom, az = f.az + user.az, pol = Math.min(1.54, Math.max(0.08, f.pol + user.pol));
      cam.near = d / 40; cam.far = d * 14;
      const c = tmp.set(...f.c).clone();
      cam.position.set(Math.sin(az) * Math.sin(pol), Math.cos(pol), Math.cos(az) * Math.sin(pol)).multiplyScalar(d).add(c);
      cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const R = Math.max(f.w, f.h) * (s.frame.sh || 0.8);
      s.sun.position.set(c.x - R * 1.1, c.y + R * 2.1, c.z + R * 1.25); s.sun.target.position.copy(c); s.sun.target.updateMatrixWorld();
      s.rim.position.set(c.x + R * 1.4, c.y + R * 0.9, c.z - R * 1.6); s.rim.target.position.copy(c); s.rim.target.updateMatrixWorld();
      const sc = s.sun.shadow.camera; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = R * 0.1; sc.far = R * 6; sc.updateProjectionMatrix(); s.sun.shadow.normalBias = R * 0.0012; s.sun.shadow.bias = -0.0003;
      s.floor.visible = s.frame.floor != null;
      if (s.floor.visible) { s.floor.position.set(c.x, s.frame.floor, c.z); s.floor.scale.setScalar(R * 5); }
      if (s.ao) { const a = R * 0.05; s.ao.updateGtaoMaterial({ radius: a, distanceExponent: 1, thickness: a, scale: 1.1, samples: 12, distanceFallOff: 1 }); }
      renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
      s.comp.render();
      placeTags(s, x, H - y - h, w, h, cam);
    }
    painted = true;
  }
  function placeTags(s, x, topY, w, h, cam) {
    const done = [];
    for (const t of s.tags) {
      if (t.pos.isObject3D) t.pos.getWorldPosition(tmp); else tmp.copy(t.pos);
      tmp.project(cam);
      const tw = t.el.lastChild.offsetWidth + 14, px = x + (tmp.x + 1) / 2 * w; let py = topY + (1 - tmp.y) / 2 * h;
      const inside = t.on && px > x + 2 && px < x + w - 2 && py > topY + 6 && py < topY + h - 6;
      t.el.style.visibility = inside ? 'visible' : 'hidden'; if (!inside) continue;
      const flip = px + tw > x + w - 6; t.el.classList.toggle('flip', flip);
      const x0 = flip ? px - tw : px;
      for (let n = 0; n < 4; n++) for (const q of done) if (Math.abs(q[1] - py) < 25 && x0 < q[0] + q[2] && x0 + tw > q[0]) py = q[1] + 25;
      done.push([x0, py, tw]);
      t.el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
    }
  }
  function advance(dt, dry) {                            // dry：只推进时间不画，截图用
    let live = dirty; if (!spec) return;
    for (const s of sides) {
      if (s.view && s.rect && s.view.tick && s.view.tick(dt)) live = true;
      if (s.cur && s.frame) {
        const k = 1 - Math.exp(-dt * 4.5), f = s.frame, c = s.cur; let m = 0;
        for (const q of ['az', 'pol', 'w', 'h']) { const e = f[q] - c[q]; c[q] += e * k; m = Math.max(m, Math.abs(e) / (q === 'w' || q === 'h' ? f.w : 1)); }
        for (let i = 0; i < 3; i++) { const e = f.c[i] - c.c[i]; c.c[i] += e * k; m = Math.max(m, Math.abs(e) / f.w); }
        if (m > 2e-4) live = true;
      }
    }
    const ku = 1 - Math.exp(-dt * 14);
    for (const [q, t] of [['az', 'taz'], ['pol', 'tpol'], ['zoom', 'tz']]) { const e = user[t] - user[q]; if (Math.abs(e) > 1e-4) { user[q] += e * ku; live = true; } }
    if (onFrame && onFrame(dt)) live = true;
    if (live && !dry) { dirty = false; frames++; render(); }
  }
  // 显卡跟不上就降画质：先关环境遮蔽，再降分辨率
  let frames = 0, slow = 0, tick0 = 0, level = 0;
  function watch(now) {
    const gap = now - tick0; tick0 = now; if (gap > 1000 || level > 1) return;
    slow = Math.max(0, slow + (gap > 42 ? 1 : -1));
    if (slow > 40) { slow = 0; level++; if (level === 1) sides.forEach((s) => { if (s.ao) s.ao.enabled = false; }); else { renderer.setPixelRatio(1); layout(); } }
  }
  function loop(now) {
    if (!opt.manual) requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!document.hidden) { const t0 = frames; advance(dt); if (frames !== t0) watch(now); else slow = 0; }
  }
  if (!opt.manual) requestAnimationFrame(loop);

  // ---------------------------------------------------------------- 手势
  const pts = new Map(); let pinch = 0;
  const zoom = (k) => { user.tz = Math.min(5, Math.max(0.55, user.tz * k)); dirty = true; };
  canvas.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); pinch = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (pts.size === 1) { user.taz -= dx * 0.008; user.tpol = Math.min(1.4, Math.max(-1.4, user.tpol - dy * 0.006)); dirty = true; }
    else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; }
  });
  const up = (e) => { pts.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('dblclick', () => { user.taz = user.tpol = 0; user.tz = 1; dirty = true; });

  return {
    show, advance, zoom,
    api: (k) => { const s = sides.find((q) => q.key === k); return s.view && s.view.api; },
    setFrame(fn) { onFrame = fn; },
    text(k, t) { const s = sides.find((q) => q.key === k); s.text.hidden = t == null; if (t != null) s.text.textContent = t; },
    settle() { for (const s of sides) if (s.cur) s.cur = { ...s.frame, c: [...s.frame.c] }; dirty = true; },
    dirty() { dirty = true; }, info: () => renderer.info.render,
  };
}
