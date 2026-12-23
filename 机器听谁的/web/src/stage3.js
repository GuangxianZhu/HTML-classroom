// 三维舞台：按容器大小渲染，看得见才画，手指横向拖动转视角（竖向留给翻页）
import * as THREE from 'three';
export const still = new URLSearchParams(location.search).has('still');
export function makeStage(host, {fov = 38, exposure = 1, shadow = true, orbit = null} = {}) {
  let r;
  try { r = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still}); }
  catch { host.insertAdjacentHTML('afterbegin', '<div class="nogl">这台设备打不开三维画面。<br>下面的文字和按钮照样能用。</div>'); return null; }
  const phone = matchMedia('(pointer:coarse)').matches;
  r.setPixelRatio(still ? 1 : Math.min(devicePixelRatio || 1, phone ? 2 : 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = exposure;
  r.shadowMap.enabled = shadow; r.shadowMap.type = THREE.PCFSoftShadowMap;
  host.prepend(r.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, .05, 9000);
  const S = {r, scene, camera, host, orbit: {yaw: 0, pitch: 0, dist: 1, ...orbit}, onframe: null, dirty: true};
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); S.portrait = w / h < 1; S.dirty = true; if (still) S.draw(0); };
  let vis = false, last = 0;
  S.draw = dt => { S.onframe?.(dt); r.render(scene, camera); };
  const step = t => { if (!vis) return; const dt = Math.max(0, Math.min(.05, (t - last) / 1000 || 0)); last = t; S.draw(dt); requestAnimationFrame(step); };
  if (!still) new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !vis) { vis = true; last = performance.now(); requestAnimationFrame(step); } else vis = v; }, {rootMargin: '80px'}).observe(host);
  new ResizeObserver(size).observe(host);
  // 拖动
  let px = 0, py = 0, drag = false; const c = r.domElement, o = S.orbit;
  c.addEventListener('pointerdown', e => { drag = true; px = e.clientX; py = e.clientY; c.setPointerCapture?.(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!drag) return; o.yaw -= (e.clientX - px) * .006; if (e.pointerType === 'mouse') o.pitch += (e.clientY - py) * .004; o.pitch = Math.max(o.min ?? -.3, Math.min(o.max ?? 1, o.pitch)); px = e.clientX; py = e.clientY; });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { drag = false; });
  (window.__stages ||= []).push(S);
  return S;
}
// 摄影棚环境光：几块柔光板，给金属和玻璃反射用
export function studioEnv(r, sky = '#cfd6dc', ground = '#3a3632', panels = [[3, 4, 2, 9], [-4, 3, -2, 4], [0, 5, -4, 5]]) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 32, 16), a = new THREE.Color(sky), b = new THREE.Color(ground), col = [], p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const c = b.clone().lerp(a, THREE.MathUtils.smoothstep(p.getY(i), -4, 6)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
  for (const [x, y, z, i] of panels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshBasicMaterial({color: new THREE.Color(i, i, i), side: THREE.DoubleSide})); m.position.set(x, y, z).multiplyScalar(1.6); m.lookAt(0, 0, 0); s.add(m); }
  const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}
// 噪声纹理（褶皱法线、粗糙度、粉尘贴图都从它来）
export function noiseCanvas(n = 256, oct = 5, seed = 1, wrap = true) {
  let s = seed * 7919 % 2147483647; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, out = new Float32Array(n * n);
  for (let o = 0, amp = 1, f = 4; o < oct; o++, amp *= .5, f *= 2) {
    const g = new Float32Array(f * f).map(rnd);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * f, v = y / n * f, x0 = u | 0, y0 = v | 0, a = u - x0, b = v - y0, sx = a * a * (3 - 2 * a), sy = b * b * (3 - 2 * b), X = (x0 + 1) % f, Y = (y0 + 1) % f;
      out[y * n + x] += amp * ((g[y0 * f + x0] * (1 - sx) + g[y0 * f + X] * sx) * (1 - sy) + (g[Y * f + x0] * (1 - sx) + g[Y * f + X] * sx) * sy);
    }
  }
  let lo = 9, hi = -9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return {n, d: out.map(v => (v - lo) / (hi - lo))};
}
export function normalFrom({n, d}, k = 2, rep = 1) {
  const a = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (d[y * n + (x + 1) % n] - d[y * n + (x + n - 1) % n]) * k, dy = (d[((y + 1) % n) * n + x] - d[((y + n - 1) % n) * n + x]) * k, l = Math.hypot(dx, dy, .12), i = (y * n + x) * 4;
    a[i] = (.5 - dx / l * .5) * 255; a[i + 1] = (.5 - dy / l * .5) * 255; a[i + 2] = (.5 + .06 / l) * 255; a[i + 3] = 255;
  }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
let puffTex; export function puff() {
  if (puffTex) return puffTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), {n, d} = noiseCanvas(128, 5, 9), im = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const r = Math.hypot(x - 64, y - 64) / 62, a = Math.max(0, 1 - r) ** 1.3 * (.35 + .9 * d[y * n + x]), i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.min(255, a * 255); }
  g.putImageData(im, 0, 0); puffTex = new THREE.CanvasTexture(c); puffTex.colorSpace = THREE.SRGBColorSpace; return puffTex;
}
export function tube(pts, rad, mat, seg = 24, closed = false) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg, rad, 10, closed), mat); }
export function rod(a, b, r, mat, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, A.distanceTo(B), 14), mat); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return m; }
export function rbox(w, h, d, r, mat) { const s = new THREE.Shape(), x = w / 2 - r, y = d / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI); const b = Math.min(r * .4, h * .2), g = new THREE.ExtrudeGeometry(s, {depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 5}); g.translate(0, 0, b - h / 2); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, mat); }
export const shadowAll = (o, cast = true, recv = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } }); return o; };
export {THREE};
