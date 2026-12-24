// 三维舞台。模型坐标（z 是主轴）整体转成 three：主轴 → X，模型 x → 上，模型 y → 朝向观众。
// 会变形的件（柔轮、轴承圈、凸轮）模型是圆的，在顶点着色器里用 core.deform 同一条公式压成椭圆。
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { P, TAU, deform, bodies, ballAngle } from './core.js';

const FRONT = ['motor', 'motor_face', 'adapter', 'bolts_case'];
const TRIO = ['flex', 'circ', 'cam', 'mark', 'race_in', 'race_out', 'ball', 'cage', 'shaft'];
export const VIEWS = {
  ext: { cam: [255, 160, 395], at: [6, 38, 0] },
  cut: { cam: [90, 60, 330], at: [2, 8, 0], cut: true },
  teeth: { cam: [262, 46, 82], at: [0, 0, 0], hide: FRONT, glow: true },
  zoom: { cam: [92, 40, 14], at: [0, 28.5, 0], hide: FRONT, glow: true },
  trio: { cam: [215, 90, 195], at: [24, -4, 0], only: TRIO, ex: .62 },
  explode: { cam: [270, 190, 640], at: [26, 14, 0], ex: 1 },
};
// 颜色：tint = 按三大件上色，real = 真实金属
const LOOK = {
  circ: ['#6C97CF', '#B9BEC4', 1, .3], flex: ['#F0A04B', '#CDC8BF', 1, .27], cam: ['#4DBB92', '#A9AFB4', 1, .33],
  race: ['#C7D9D1', '#D4D7DA', 1, .18], ball: ['#F4F6F7', '#F4F6F7', 1, .06], cage: ['#8A5A2A', '#8A5A2A', 0, .45],
  house: ['#4A5058', '#4A5058', .75, .42], alu: ['#C2C6CA', '#C2C6CA', 1, .36], bolt: ['#3C4046', '#3C4046', .9, .34],
  motor: ['#2E3238', '#2E3238', .35, .42], shaft: ['#C9CDD1', '#C9CDD1', 1, .22], mark: ['#FF6A1F', '#FF6A1F', 0, .4], arm: ['#C9CDCE', '#C9CDCE', 0, .42],
};
const MODE = { flex: 1, cam: 2, full: 3 };
const HEAD = `
uniform float uTh, uAmp; varying float vMark; varying float vEng;
vec3 hdPos(vec3 p, out float b){
  float r = length(p.xy), a = atan(p.y, p.x), k = 1.0;
  #if HD_MODE == 1
    k = smoothstep(${P.flex.z_base.toFixed(2)}, ${P.flex.z_flat.toFixed(2)}, p.z);
  #elif HD_MODE == 2
    k = smoothstep(9.5, 18.5, r);
  #endif
  k *= uAmp * ${P.w0.toFixed(3)};
  float u = 2.0*(a - uTh), t = r - ${P.rm.toFixed(3)};
  b = 1.5*k/${P.rm.toFixed(3)}*sin(u);
  float er = ${P.rm.toFixed(3)} + k*cos(u) + t*cos(b), et = -0.5*k*sin(u) + t*sin(b);
  vec2 e = vec2(cos(a), sin(a));
  return vec3(er*e + et*vec2(-e.y, e.x), p.z);
}`;

function patch(mat, mode, U) {
  if (!mode) return mat;
  mat.defines = { ...(mat.defines || {}), HD_MODE: mode };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTh = U.th; s.uniforms.uAmp = U.amp; s.uniforms.uGlow = U.glow; s.uniforms.uMarkOn = U.mark;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float bb; hdPos(position, bb); objectNormal.xy = mat2(cos(bb), sin(bb), -sin(bb), cos(bb)) * objectNormal.xy; }')
      .replace('#include <begin_vertex>', `float hb; vec3 transformed = hdPos(position, hb); vMark = 0.0; vEng = 0.0;
        #if HD_MODE == 1
        { float r0 = length(position.xy), a0 = atan(position.y, position.x);
          float tooth = smoothstep(29.02, 29.12, r0) * step(${(-P.flex.z_tooth - .1).toFixed(2)}, position.z);
          vMark = tooth * step(abs(a0), ${(TAU / P.zf * .42).toFixed(5)});
          vEng = tooth * smoothstep(0.0, 0.55, ${(P.flex.tip - P.circ.tip).toFixed(3)} + uAmp*${P.w0.toFixed(2)}*cos(2.0*(a0 - uTh))); }
        #endif`);
    if (s.fragmentShader.includes('#include <color_fragment>')) {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMark; varying float vEng; uniform float uGlow, uMarkOn;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float hdG = vEng * uGlow * (1.0 - vMark*uMarkOn);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03,.55,.12), hdG * .85); totalEmissiveRadiance += vec3(.01,.42,.08) * hdG;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95,.08,.05), vMark * uMarkOn); totalEmissiveRadiance += vec3(.75,.03,.02) * vMark * uMarkOn;`);
    }
  };
  mat.customProgramCacheKey = () => 'hd' + mode + mat.type;
  return mat;
}

function studio(renderer) {                     // 影棚：深灰房间 + 几条柔光灯，金属才有东西可反射
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: '#39424C', side: THREE.BackSide })));
  const box = (w, h, x, y, z, k, c = '#FFFFFF') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(46, 14, 0, 34, 12, 9); box(10, 40, 36, 6, 18, 6, '#FFF3E2'); box(10, 34, -34, 8, 20, 5, '#DDEBFF');
  box(30, 6, 6, -4, 42, 3); box(40, 10, 0, 16, -38, 4, '#CFE2FF'); box(60, 60, 0, -40, 0, .35);
  box(34, 34, 40, 14, 4, 2.1); box(26, 26, -40, 4, 6, 1.4);           // 正对两个端面的大灯，端面才不会黑
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .02).texture;
  pm.dispose();
  return t;
}

export async function createStage({ canvas, glb, onPick, still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !still, alpha: true, stencil: true, preserveDrawingBuffer: still });
  renderer.setPixelRatio(still ? 1 : Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  const cam = new THREE.PerspectiveCamera(30, 1.6, 5, 5000);
  const ctl = new OrbitControls(cam, canvas);
  Object.assign(ctl, { enableDamping: true, dampingFactor: .09, minDistance: 45, maxDistance: 1900 });
  canvas.style.touchAction = 'pan-y';                            // 手机上竖着滑是翻页，横着滑是转模型
  const sun = new THREE.DirectionalLight('#FFFFFF', 1.9);
  sun.position.set(130, 420, 260);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .25;
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 220, bottom: -220, near: 50, far: 900 });
  scene.add(sun, new THREE.HemisphereLight('#DCE8F5', '#2A2E33', .35));

  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  root.matrix.set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  scene.add(root);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const amp = { value: 1 }, glow = { value: 0 }, mark = { value: 1 };
  const parts = {};

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, '');
  gltf.scene.updateMatrixWorld(true);
  let order = 1;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const ud = o.userData.part ? o.userData : o.parent.userData, key = ud.part;
    // 压缩后的坐标是整数加缩放，先还原成毫米，着色器才能直接用
    const g = new THREE.BufferGeometry(), src = o.geometry, n = src.attributes.position.count;
    for (const nm of ['position', 'normal']) {
      const A = new Float32Array(n * 3), v = new THREE.Vector3();
      const nmat = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(src.attributes[nm], i);
        if (nm === 'position') v.applyMatrix4(o.matrixWorld); else v.applyMatrix3(nmat).normalize();
        v.toArray(A, i * 3);
      }
      g.setAttribute(nm, new THREE.BufferAttribute(A, 3));
    }
    g.setIndex(src.index);
    const mname = o.material.name.replace(/\.\d+$/, ''), L = LOOK[mname] || LOOK.alu, mode = MODE[ud.deform] || 0;
    const U = { th: { value: 0 }, amp, glow, mark };
    const mat = patch(new THREE.MeshStandardMaterial({ color: L[0], metalness: L[2], roughness: L[3], envMapIntensity: 1.15 }), mode, U);
    const count = key === 'ball' ? P.bearing.n : key === 'roller' ? P.xrb.n : 0;
    const make = (m) => {
      if (!count) return new THREE.Mesh(g, m);
      const im = new THREE.InstancedMesh(g, m, count);
      im.frustumCulled = false;
      return im;
    };
    const group = new THREE.Group(), me = make(mat);
    me.castShadow = me.receiveShadow = true;
    me.renderOrder = 100;
    me.userData.key = key;
    if (mode) me.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), mode, U);
    group.add(me);
    const p = parts[key] = { key, group, me, mat, U, spin: ud.spin, L, count, inst: [me], ex: P.explode[key] || 0, caps: [] };
    if (key !== 'shaft') {                       // 剖面填实：模板缓冲数正反面，再盖一张平面。轴按制图习惯不剖
      const st = (side, op) => {
        const m = patch(new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, depthFunc: THREE.AlwaysDepth, clippingPlanes: [plane],
          stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op }), mode, U);
        const x = make(m); x.renderOrder = order; x.visible = false; group.add(x); p.inst.push(x); p.caps.push(x);
      };
      st(THREE.BackSide, THREE.IncrementWrapStencilOp);
      st(THREE.FrontSide, THREE.DecrementWrapStencilOp);
      const cm = new THREE.MeshStandardMaterial({ color: L[0], metalness: .25, roughness: .7, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc,
        stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp });
      g.computeBoundingBox();                     // 盖板只做到零件那么大，省得每件都刷满屏幕
      const bb = g.boundingBox, solo = !count, rm = solo ? Math.max(-bb.min.x, bb.max.x, -bb.min.y, bb.max.y) + 4 : 40;
      const z0 = solo ? bb.min.z - 2 : key === 'ball' ? -4 : P.xrb.z - 6, z1 = solo ? bb.max.z + 2 : key === 'ball' ? 4 : P.xrb.z + 6;
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, rm * 2), cm);
      p.cap = cap; p.capX = (z0 + z1) / 2;
      cap.renderOrder = order + .5; cap.visible = false;
      cap.onAfterRender = (r) => r.clearStencil();
      scene.add(cap); p.caps.push(cap); p.capMat = cm;
      order++;
    }
    root.add(group);
  });

  const st = { theta: 0, amp: 1, view: 'ext', ex: 0, exTo: 0, sel: null };
  const mtx = new THREE.Matrix4(), rot = new THREE.Matrix4(), tilt = [1, -1].map((s) => new THREE.Matrix4().makeRotationY(s * Math.PI / 4));
  function pose() {
    amp.value = st.amp;
    const f = bodies(st.theta).flex * 1, orb = ballAngle(st.theta, f), e = st.ex * st.ex * (3 - 2 * st.ex);
    const A = { fixed: 0, circ: 0, flex: f, wave: st.theta, ball: orb };
    for (const p of Object.values(parts)) {
      p.group.position.z = p.ex * e * (VIEWS[st.view].ex || lastEx);
      if (p.cap) p.cap.position.x = p.capX + p.group.position.z;
      if (p.key === 'ball') {
        for (let i = 0; i < p.count; i++) {
          const [x, y] = deform(P.bearing.rb, TAU * i / p.count + orb, st.theta, st.amp);
          mtx.makeTranslation(x, y, 0); for (const m of p.inst) m.setMatrixAt(i, mtx);
        }
        for (const m of p.inst) m.instanceMatrix.needsUpdate = true;
      } else if (p.key === 'roller') {
        for (let i = 0; i < p.count; i++) {
          mtx.makeRotationZ(TAU * i / p.count + f / 2).multiply(rot.makeTranslation(P.xrb.rp, 0, P.xrb.z)).multiply(tilt[i % 2 ? 0 : 1]);
          for (const m of p.inst) m.setMatrixAt(i, mtx);
        }
        for (const m of p.inst) m.instanceMatrix.needsUpdate = true;
      } else p.group.rotation.z = A[p.spin] || 0;
      p.U.th.value = st.theta - (A[p.spin] || 0);
    }
  }

  let fly = null, lastEx = 1;
  function dest(v) {
    const at = new THREE.Vector3(...v.at), c = new THREE.Vector3(...v.cam).sub(at), as = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    return { at, cam: c.multiplyScalar(Math.max(1, (v.ex === 1 ? 1.75 : 1.15) / as)).add(at) };
  }
  function setView(name, now) {
    const v = VIEWS[name];
    if (v.ex) lastEx = v.ex;
    st.view = name; st.exTo = v.ex ? 1 : 0;
    glow.value = v.glow ? 1 : 0;
    for (const p of Object.values(parts)) {
      p.group.visible = v.only ? v.only.includes(p.key) : !(v.hide || []).includes(p.key);
      const cut = !!v.cut && p.caps.length > 0;
      p.mat.clippingPlanes = cut ? [plane] : null;
      p.mat.clipShadows = cut;
      p.mat.needsUpdate = true;
      for (const c of p.caps) c.visible = cut && p.group.visible;
    }
    const d = dest(v);
    if (now) { cam.position.copy(d.cam); ctl.target.copy(d.at); st.ex = st.exTo; ctl.update(); fly = null; }
    else fly = { c0: cam.position.clone(), t0: ctl.target.clone(), ...d, k: 0 };
  }
  function setTint(on) { for (const p of Object.values(parts)) { p.mat.color.set(p.L[on ? 0 : 1]); p.capMat?.color.set(p.L[on ? 0 : 1]); } }
  function select(k) {
    st.sel = k;
    for (const p of Object.values(parts)) { p.mat.emissive.set(p.key === k || (Array.isArray(k) && k.includes(p.key)) ? '#FFC35A' : '#000000'); p.mat.emissiveIntensity = .28; }
  }

  const ray = new THREE.Raycaster(); let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; fly = null; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const ms = Object.values(parts).filter((p) => p.group.visible).map((p) => p.me);
    for (const m of ms) if (m.isInstancedMesh) m.computeBoundingSphere();
    const cut = VIEWS[st.view].cut, h = ray.intersectObjects(ms, false).find((x) => !cut || x.point.z <= .3 || x.object.userData.key === 'shaft');
    if (h) onPick(h.object.userData.key);
  });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, q = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(w * q) || canvas.height !== Math.floor(h * q)) {
      renderer.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix();
    }
  }
  function frame(dt) {
    resize();
    if (st.ex !== st.exTo) st.ex = st.exTo > st.ex ? Math.min(1, st.ex + dt / 1.3) : Math.max(0, st.ex - dt / 1.3);
    if (fly) {
      fly.k = Math.min(1, fly.k + dt / 1.2);
      const k = fly.k * fly.k * (3 - 2 * fly.k);
      cam.position.lerpVectors(fly.c0, fly.cam, k); ctl.target.lerpVectors(fly.t0, fly.at, k);
      if (fly.k >= 1) fly = null;
    }
    ctl.update();
    pose();
    renderer.render(scene, cam);
  }
  setView('ext', true);
  return { st, frame, setView, setTint, select, parts, glow, cam, ctl, renderer };
}
