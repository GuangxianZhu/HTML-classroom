// 3D 查看器：加载 Blender 导出的 GLB，悬停显示零件名称与说明，点击零件标签可“聚焦”
import * as THREE from 'three';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from './lib/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from './lib/jsm/environments/RoomEnvironment.js';

// 每台仪器的默认机位（three 坐标：x 右、y 上、z 朝观众），剖开的一面都朝 +z
const VIEW = { absorb: [.16, .30, 1], refract: [-.10, .24, 1], toroid: [.20, .26, 1], ultra: [.16, .22, 1], density: [.22, .72, 1],
  titration: [.28, .26, 1], ozone: [.12, .22, 1], membrane: [.18, .24, 1], resist: [.18, .24, 1] };
// “放大关键处”：[中心 x, 高 y, 朝人 z, 看多宽]，单位 = 模型单位（1 = 100 mm）
const KEY = { absorb: [0, 0, 0, 1.25], refract: [.2, 0, 0, .8], toroid: [0, -.3, 0, 1.5], ultra: [0, 0, 0, 1.5], density: [.95, 0, .05, .9],
  titration: [0, 1.0, 0, 1.5], ozone: [-.25, .1, 0, 1.9], membrane: [0, -.2, 0, .8], resist: [0, .12, 0, .9] };
const STILL = /[?&]still=1/.test(location.search); // 截图用：不摆动
let active = null; // 同一时间只保留一个 WebGL 场景，省显存

function disposeActive() {
  if (!active) return;
  cancelAnimationFrame(active.raf);
  active.ro.disconnect();
  active.renderer.dispose(); active.host.querySelectorAll('.vbtn').forEach(b => b.remove());
  active.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  active.host.querySelector('canvas')?.remove();
  active.host.classList.remove('live');
  active = null;
}

export function open3D(host, url) {
  disposeActive();
  const stage = host.querySelector('.stage');
  const tip = host.querySelector('.tip');
  const chips = host.querySelector('.chips');
  const status = host.querySelector('.status');
  status.textContent = '加载 3D 模型中…';
  host.classList.add('live');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // 影子只在换零件时重画，省一半绘制
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.75); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const fill = new THREE.DirectionalLight(0xdfeaff, 0.4);
  scene.add(sun, sun.target, fill, fill.target);
  const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.enableDamping = true;
  let swing = !STILL, t0 = 0; // 没人碰的时候左右慢慢摆，剖面始终朝着人
  const stop = () => { swing = false; };
  renderer.domElement.addEventListener('pointerdown', stop); renderer.domElement.addEventListener('wheel', stop, { passive: true });

  let fit = null;
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (fit && swing) fit();
  };
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();

  const clock = new THREE.Clock();
  let mixer = null;
  const meshes = [];
  const st = { renderer, scene, host, ro, raf: 0 };
  active = st; window.__viewer = st;

  const onLoad = gltf => {
    if (active !== st) return;
    const root = gltf.scene;
    scene.add(root);
    root.traverse(o => {
      if (o.isMesh) {
        // glTF extras 在节点上；Blender 曲线转网格后标签也在节点上
        let p = o, ud = {}, cov = false;
        while (p) { const u = p.userData || {}; if (!ud.label && u.label) ud = u; if (u.cover) cov = true; p = p.parent; }
        o.userData.label = ud.label || ''; o.userData.desc = ud.desc || ''; o.userData.isCover = cov;
        o.visible = !cov;
        o.material = o.material.clone();
        o.userData.baseOpacity = o.material.opacity;
        o.userData.baseTransparent = o.material.transparent;
        if (o.material.transparent) { o.material.depthWrite = false; o.material.side = THREE.FrontSide; }
        o.castShadow = !o.material.transparent && o.material.emissiveIntensity * o.material.emissive.getHex() === 0;
        o.receiveShadow = true;
        meshes.push(o);
      }
    });
    // 按默认机位把整台仪器框满画面
    const name = url.split('/').pop().replace('.glb', '');
    const box = new THREE.Box3(); meshes.forEach(m => { if (!/背板|底板/.test(m.userData.label)) box.expandByObject(m); });
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const s = size.length(), dir = new THREE.Vector3(...(VIEW[name] || [.2, .3, 1])).normalize();
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    cam.near = s / 100; cam.far = s * 20;
    fit = () => {
      let d = s * 1.6; const v = new THREE.Vector3();
      for (let i = 0; i < 5; i++) {
        cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        d *= Math.max(...corners.map(k => { v.copy(k).project(cam); return Math.max(Math.abs(v.x), Math.abs(v.y)); })) / 0.97;
      }
      cam.position.copy(c).addScaledVector(dir, d); ctl.target.copy(c); ctl.minDistance = s * .12; ctl.maxDistance = s * 4; ctl.update();
    };
    fit(); renderer.shadowMap.needsUpdate = true; st.n = 0;
    sun.position.copy(c).add(new THREE.Vector3(-.55, .95, 1.0).multiplyScalar(s)); sun.target.position.copy(c);
    fill.position.copy(c).add(new THREE.Vector3(1, .1, .8).multiplyScalar(s)); fill.target.position.copy(c);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -s * .56; sc.right = sc.top = s * .56; sc.near = s * .3; sc.far = s * 3; sc.updateProjectionMatrix();
    sun.shadow.normalBias = s * .0012; sun.shadow.bias = -.0004; sun.shadow.radius = 3;
    st.snap = () => { renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); return renderer.domElement.toDataURL('image/png'); }; // snapshot.mjs 用
    st.view = { cam, ctl, meshes, c, s, dir };
    if (gltf.animations.length) {
      // 动画走到头跳回起点的那一格改成瞬移，不然小球会横穿零件飞回去
      gltf.animations.forEach(an => an.tracks.forEach(k => {
        if (!k.name.endsWith('.position')) return;
        const v = k.values, n = k.times.length, step = i => Math.hypot(v[3 * i + 3] - v[3 * i], v[3 * i + 4] - v[3 * i + 1], v[3 * i + 5] - v[3 * i + 2]);
        const d = Array.from({ length: n - 1 }, (_, i) => step(i)), max = Math.max(...d), mid = [...d].sort((x, y) => x - y)[n >> 1];
        if (max < .1 || max < mid * 6) return;
        k.times = k.times.slice(); d.forEach((x, i) => { if (x > max * .8) k.times[i + 1] = k.times[i] + 1e-4; });
      }));
      mixer = new THREE.AnimationMixer(root);
      gltf.animations.forEach(a => mixer.clipAction(a).play());
      mixer.update(STILL ? .9 : 0);
    }
    host.querySelectorAll('.vbtn').forEach(b => b.remove());
    const btns = document.createElement('div'); btns.className = 'vbtn'; stage.appendChild(btns);
    if (KEY[name]) {
      const k = KEY[name], b = document.createElement('button'); let near = false; btns.appendChild(b); b.textContent = '放大关键处';
      b.onclick = () => {
        near = !near; b.textContent = near ? '看全景' : '放大关键处'; swing = false; st.n = 0;
        if (!near) { fit(); return; }
        const t = new THREE.Vector3(k[0], k[1], k[2]), d = k[3] / 2 / Math.tan(cam.fov * Math.PI / 360) / Math.min(cam.aspect, 1.25);
        ctl.target.copy(t); cam.position.copy(t).addScaledVector(dir, d * 1.1); ctl.update();
      };
    }
    if (meshes.some(m => m.userData.isCover)) {
      const b = document.createElement('button'); b.textContent = '合上外壳'; let closed = false;
      b.onclick = () => { closed = !closed; b.textContent = closed ? '剖开看里面' : '合上外壳'; meshes.forEach(m => { if (m.userData.isCover) m.visible = closed; }); renderer.shadowMap.needsUpdate = true; st.n = 0; };
      btns.appendChild(b);
    }
    // 零件标签（去重）
    const labels = [...new Set(meshes.map(m => m.userData.label).filter(Boolean))];
    const plain = l => /背板|底板|支座|管夹|机座|后面板|脚垫|内部引线|电缆|O 形圈|立柱|接头螺母|配管|安装/.test(l) ? 1 : 0; // 讲原理的零件排前面
    labels.sort((a, b) => plain(a) - plain(b));
    chips.innerHTML = '';
    let focus = null;
    labels.forEach(l => {
      const b = document.createElement('button'); b.className = 'chip'; b.textContent = l;
      b.onclick = () => {
        focus = focus === l ? null : l;
        chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x.textContent === focus));
        meshes.forEach(m => {
          const dim = focus && m.userData.label !== focus;
          m.material.transparent = dim || m.userData.baseTransparent;
          m.material.opacity = dim ? 0.06 : m.userData.baseOpacity;
          m.material.depthWrite = !m.material.transparent;
        });
        const hit = meshes.find(m => m.userData.label === l);
        if (focus && hit) { tip.innerHTML = `<b>${l}</b>${hit.userData.desc ? '<br>' + hit.userData.desc : ''}`; tip.style.display = 'block'; tip.style.left = '12px'; tip.style.top = '12px'; }
        else tip.style.display = 'none';
      };
      chips.appendChild(b);
    });
    status.textContent = '拖动旋转 · 滚轮缩放 · 指着零件看名字 · 点下方标签单独显示 · 橙色和暗红色是切开的面';
  };
  const onErr = err => {
    status.textContent = '模型加载失败：请用「启动源码版.bat」打开，或打开单文件离线版 index.html';
    console.error(err);
  };
  const loader = new GLTFLoader();
  const name = url.split('/').pop().replace('.glb', '');
  if (window.__GLB && window.__GLB[name]) {
    // 离线单文件版：模型 gzip 后以 base64 内嵌在网页里
    const bin = Uint8Array.from(atob(window.__GLB[name]), c => c.charCodeAt(0));
    new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      .then(buf => loader.parse(buf, '', onLoad, onErr)).catch(onErr);
  } else {
    loader.load(url, onLoad, undefined, onErr);
  }

  // 悬停提示：优先选不太透明的零件（外壳是半透明示意，不挡住里面）
  const ray = new THREE.Raycaster(), mp = new THREE.Vector2();
  renderer.domElement.addEventListener('pointermove', e => {
    const r = renderer.domElement.getBoundingClientRect();
    mp.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mp, cam);
    const hits = ray.intersectObjects(meshes.filter(m => m.visible), false).filter(h => h.object.material.opacity > 0.05 && h.object.userData.label);
    const h = hits.find(h => h.object.material.opacity >= 0.5) || hits[0];
    if (h) {
      tip.innerHTML = `<b>${h.object.userData.label}</b>${h.object.userData.desc ? '<br>' + h.object.userData.desc : ''}`;
      tip.style.display = 'block';
      tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 260) + 'px';
      tip.style.top = (e.clientY - r.top + 14) + 'px';
    } else tip.style.display = 'none';
  });
  renderer.domElement.addEventListener('pointerleave', () => tip.style.display = 'none');

  const loop = () => {
    st.raf = requestAnimationFrame(loop);
    if (/[?&]snap=1/.test(location.search)) return; // snapshot.mjs 自己画
    if (STILL && (st.n = (st.n || 0) + 1) > 2) return; // 截图模式画两帧就停
    const dt = Math.min(clock.getDelta(), .1);
    if (mixer && !STILL) mixer.update(dt);
    if (swing && st.view) {
      t0 += dt; const { c, dir } = st.view, r = cam.position.distanceTo(c), a = Math.atan2(dir.x, dir.z) + .42 * Math.sin(t0 * .38), h = Math.hypot(dir.x, dir.z);
      cam.position.set(c.x + r * h * Math.sin(a), c.y + r * dir.y, c.z + r * h * Math.cos(a));
    }
    ctl.update();
    renderer.render(scene, cam);
  };
  loop();
}

export function close3D() { disposeActive(); }
