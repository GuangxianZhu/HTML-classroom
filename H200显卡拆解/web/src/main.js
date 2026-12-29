// H200 拆解页：three.js 场景 + 章节 + 标注 + 点选 + 三个小实验。数字和文字都在 parts.js。
import { phoneSheet } from '../../../手机抽屉/sheet.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import glb from '../dist/h200.glb';
import * as P from './parts.js';

const M = 0.001;
// Blender mm (x, y, z) -> three m (x, z, -y)
const B = (a) => new THREE.Vector3(a[0] * M, a[2] * M, -a[1] * M);
const $ = (s) => document.querySelector(s);

// ------------------------------------------------------------------ renderer / scene
const view = $('#view');
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(view.clientWidth, view.clientHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.15;
view.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15171b);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(0.3, 0.45, 0.35);
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.7);
fill.position.set(-0.4, 0.2, 0.25);
const rim = new THREE.DirectionalLight(0xffe2c0, 1.0);
rim.position.set(0, 0.3, -0.4);
scene.add(key, fill, rim);

const camera = new THREE.PerspectiveCamera(32, view.clientWidth / view.clientHeight, 0.00002, 10);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.minDistance = 0.0015;
controls.maxDistance = 1.5;
controls.zoomSpeed = 1.3;

// ------------------------------------------------------------------ model
const groups = {};
const meshes = [];
const exNow = { hs: 0, tim: 0, pkg: 0, ipo: 0, die: 0, con: 0 };
const exGoal = { ...exNow };
let cut = false;
let glow = [];
let selected = null;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
loader.parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '', (gltf) => {
  const root = gltf.scene;
  scene.add(root);
  for (const [k, n] of Object.entries(P.GROUP_NODES)) {
    groups[k] = root.getObjectByName(n);
    groups[k].userData.base = groups[k].position.y;
  }
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.userData.emis = o.material.emissive ? o.material.emissive.clone() : null;
    const node = o.userData.sect || o.userData.cut ? o : (o.parent && (o.parent.userData.sect || o.parent.userData.cut) ? o.parent : o);
    o.userData.isSect = !!node.userData.sect;
    o.userData.isCut = !!node.userData.cut;
    o.userData.part = node.name;
    o.userData.info = P.partInfo(node.name);
    meshes.push(o);
  });
  setCut(false);
  $('#loading').remove();
  buildUI();
  goChapter(0, true);
  renderer.setAnimationLoop(frame);
}, (e) => { $('#loading').textContent = '模型载入失败：' + e.message; });

function setCut(on) {
  cut = on;
  $('#cut').checked = on;
  for (const m of meshes) {
    if (m.userData.isSect) m.visible = !on;
    else if (m.userData.isCut) m.visible = on;
  }
}

function visibleDeep(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

// ------------------------------------------------------------------ camera moves (log-distance + slerp)
let camAnim = null;
const fitOf = (a) => Math.max(1, (a < 1 ? 1.15 : 1.45) / a); // 竖屏少留点边，模型大一些
function goView(name, instant = false) {
  const v = P.VIEWS[name];
  const t1 = B(v.target);
  // 窄屏（手机竖屏）横向视野小，机位按比例拉远
  const fit = fitOf(camera.aspect);
  const p1 = t1.clone().add(B(v.pos).sub(t1).multiplyScalar(fit));
  if (instant) {
    controls.target.copy(t1);
    camera.position.copy(p1);
    controls.update();
    return;
  }
  const t0 = controls.target.clone();
  const off0 = camera.position.clone().sub(t0), off1 = p1.clone().sub(t1);
  camAnim = {
    t: 0, dur: 1.5, t0, t1,
    d0: Math.log(off0.length()), d1: Math.log(off1.length()),
    q0: new THREE.Quaternion(), q1: new THREE.Quaternion().setFromUnitVectors(off0.clone().normalize(), off1.clone().normalize()),
    dir0: off0.clone().normalize(),
  };
}
function stepCam(dt) {
  if (!camAnim) return;
  const a = camAnim;
  a.t = Math.min(1, a.t + dt / a.dur);
  const s = a.t < 0.5 ? 4 * a.t ** 3 : 1 - (-2 * a.t + 2) ** 3 / 2;
  const q = a.q0.clone().slerp(a.q1, s);
  const dir = a.dir0.clone().applyQuaternion(q);
  const d = Math.exp(a.d0 + (a.d1 - a.d0) * s);
  controls.target.lerpVectors(a.t0, a.t1, s);
  camera.position.copy(controls.target).addScaledVector(dir, d);
  if (a.t >= 1) camAnim = null;
}

// ------------------------------------------------------------------ labels (projected HTML + SVG leader lines)
let labelKeys = [];
const labelLayer = $('#labels'), svg = labelLayer.querySelector('svg');
const labelEls = {};
function setLabels(keys) {
  labelKeys = keys;
  for (const k of Object.keys(labelEls)) labelEls[k].style.display = 'none';
}
function drawLabels() {
  const show = $('#lab').checked;
  let lines = '';
  const w = view.clientWidth, h = view.clientHeight;
  for (const k of Object.keys(labelEls)) if (!labelKeys.includes(k) || !show) labelEls[k].style.display = 'none';
  if (show) for (const k of labelKeys) {
    const L = P.LABELS[k];
    const g = groups[L.g];
    if (!g) continue;
    const wp = g.localToWorld(B(L.p));
    const v = wp.clone().project(camera);
    let el = labelEls[k];
    if (!el) {
      el = labelEls[k] = document.createElement('div');
      el.className = 'lbl';
      el.textContent = L.t;
      labelLayer.appendChild(el);
    }
    if (v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3) { el.style.display = 'none'; continue; }
    const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
    const sc = Math.min(1, w / 900);
    const lx = x + L.dx * sc, ly = y + L.dy * sc;
    el.style.display = 'block';
    el.style.left = lx + 'px';
    el.style.top = ly + 'px';
    lines += `<line x1="${x}" y1="${y}" x2="${lx}" y2="${ly}" stroke="#f0b44c" stroke-width="1.2" opacity=".9"/><circle cx="${x}" cy="${y}" r="3" fill="#f0b44c"/>`;
  }
  svg.innerHTML = lines;
}

// ------------------------------------------------------------------ picking
const ray = new THREE.Raycaster();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
  const r = renderer.domElement.getBoundingClientRect();
  const p = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(p, camera);
  const hit = ray.intersectObjects(meshes.filter(visibleDeep), false).find((h) => h.object.userData.info);
  select(hit ? hit.object : null);
});
function fmt(mm) { return mm >= 10 ? mm.toFixed(0) : mm >= 1 ? mm.toFixed(1) : mm >= 0.1 ? mm.toFixed(2) : mm.toFixed(3); }
function select(m) {
  selected = m;
  const box = $('#info');
  if (!m) { box.style.display = 'none'; return; }
  const I = m.userData.info;
  box.querySelector('h3').textContent = I.title + (I.cut ? '（剖面）' : '');
  box.querySelector('.body').innerHTML = I.body + ' ' + P.tag(I.tag);
  const bb = new THREE.Box3().setFromObject(m);
  const s = bb.getSize(new THREE.Vector3()).multiplyScalar(1000);
  box.querySelector('.size').textContent = `模型里这一组件整体范围：${fmt(s.x)} × ${fmt(s.z)} × ${fmt(s.y)} mm（长 × 宽 × 高）`;
  box.style.display = 'block';
}
$('#infox').onclick = () => select(null);

// ------------------------------------------------------------------ chapters + UI
let chap = 0;
function buildUI() {
  const nav = $('#chaps');
  P.CHAPTERS.forEach((c, i) => {
    const b = document.createElement('button');
    b.textContent = `${i + 1} ${c.title}`;
    b.onclick = () => goChapter(i);
    nav.appendChild(b);
  });
  const vb = $('#views');
  for (const k of ['overview', 'exploded', 'section', 'closeup']) {
    const b = document.createElement('button');
    b.textContent = P.VIEWS[k].name;
    b.onclick = () => {
      if (k === 'section' || k === 'closeup') {
        setCut(true);
        Object.assign(exGoal, { pkg: 0, ipo: 0, die: 0, con: 0 });
        groups.hs.visible = groups.tim.visible = false;
      } else groups.hs.visible = groups.tim.visible = true;
      goView(k);
    };
    vb.appendChild(b);
  }
  $('#ex').oninput = (e) => {
    for (const k in exGoal) exGoal[k] = +e.target.value;
    groups.hs.visible = groups.tim.visible = true;
  };
  $('#cut').onchange = (e) => setCut(e.target.checked);
}

const sheet = phoneSheet({ stage: ['#view', '#labels'], panel: '#side', scroll: ['#side header', '#chaps', '#text'], title: '#text h2' });
function goChapter(i, instant = false) {
  sheet.step();
  chap = i;
  const c = P.CHAPTERS[i];
  document.querySelectorAll('#chaps button').forEach((b, j) => b.classList.toggle('on', j === i));
  Object.assign(exGoal, c.state.ex);
  for (const g of ['hs', 'tim']) groups[g].visible = !(c.state.hide || []).includes(g);
  if (instant) Object.assign(exNow, c.state.ex);
  $('#ex').value = Math.max(...Object.values(c.state.ex));
  setCut(c.state.cut);
  setLabels(c.state.labels);
  glow = c.state.glow;
  goView(c.state.view, instant);
  select(null);
  const t = $('#text');
  t.innerHTML = `<h2>${i + 1}. ${c.title}</h2>${c.html()}${c.lab ? labHTML(c.lab) : ''}
<div class="nav"><button ${i === 0 ? 'disabled' : ''} id="prev">← 上一章</button><button ${i === P.CHAPTERS.length - 1 ? 'disabled' : ''} id="next">下一章 →</button></div>
<div id="src">依据（公开资料）：${P.SOURCES.map((s) => `<div>· <a href="${s.url}" target="_blank" rel="noopener">${s.text}</a></div>`).join('')}
<div>标签说明：${Object.keys(P.TAGS).map(P.tag).join(' ')}</div></div>`;
  $('#prev').onclick = () => goChapter(Math.max(0, chap - 1));
  $('#next').onclick = () => goChapter(Math.min(P.CHAPTERS.length - 1, chap + 1));
  t.scrollTop = 0;
  if (c.lab) bindLab(c.lab);
}

// ------------------------------------------------------------------ labs
function slider(id, label, [min, max, val], step, unit) {
  return `<label><span>${label}</span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"><span id="${id}v" style="width:64px;text-align:right">${val}${unit}</span></label>`;
}
function labHTML(k) {
  const L = P.LABS[k];
  if (k === 'heat') return `<div class="lab"><h3>小实验：功率和芯片温度</h3>
${slider('hp', '功率', L.power, 10, ' W')}${slider('ha', '进风温度', L.air, 1, ' ℃')}
<div class="out" id="hout"></div><div class="hint">芯片温度 = 进风温度 + 功率 × 热阻。整条散热路线的热阻取 ${L.r} K/W ${P.tag('asm')}，真实值看风量和散热器设计。</div></div>`;
  if (k === 'vrm') return `<div class="lab"><h3>小实验：电压越低，电流越大</h3>
${slider('vp', '功率', L.power, 10, ' W')}${slider('vv', '核心电压', L.volt, 0.01, ' V')}${slider('vn', '相数', L.phases, 1, ' 相')}
<div class="out" id="vout"></div><div class="hint">每相按 ${L.perPhaseLimitA} A 以内算比较从容 ${P.tag('inf')}。</div></div>`;
  if (k === 'route') return `<div class="lab"><h3>小实验：${L.lines} 根线并排要多宽</h3>
${slider('rp', 'PCB 线距', [50, 200, L.pcbUM], 5, ' μm')}${slider('rl', 'PCB 层数', [1, 8, 1], 1, ' 层')}${slider('ri', '中介层线距', [1, 10, L.ipoUM], 0.5, ' μm')}
<div class="out" id="rout"></div><div class="hint">线距 = 线宽 + 间隙。PCB 量级取 100 μm，硅中介层取 2 μm ${P.tag('com')}；白线是封装基板的宽度 ${L.pkgMM} mm ${P.tag('mdl')}。</div></div>`;
  return '';
}
function bindLab(k) {
  const L = P.LABS[k];
  const val = (id) => +$('#' + id).value;
  const unitOf = { hp: ' W', ha: ' ℃', vp: ' W', vv: ' V', vn: ' 相', rp: ' μm', rl: ' 层', ri: ' μm' };
  const upd = () => {
    document.querySelectorAll('.lab input').forEach((i) => { $('#' + i.id + 'v').textContent = i.value + unitOf[i.id]; });
    if (k === 'heat') {
      const T = P.dieTemp(val('hp'), val('ha'), L.r);
      $('#hout').innerHTML = `芯片约 <span class="big">${T.toFixed(0)} ℃</span>${T > L.limitC ? '　<b style="color:#e0574f">太热了，要降频</b>' : ''}
<div class="barrow"><div class="bwrap"><div class="bar ${T > L.limitC ? 'w' : ''}" style="width:${Math.min(100, T)}%"></div><i style="left:${L.limitC}%"></i></div><span>${L.limitC} ℃ 线</span></div>`;
    } else if (k === 'vrm') {
      const r = P.vrm(val('vp'), val('vv'), val('vn'));
      $('#vout').innerHTML = `总电流 <span class="big">${r.amps.toFixed(0)} A</span>，每相约 <b>${r.perPhase.toFixed(1)} A</b>${r.perPhase > L.perPhaseLimitA ? '　<b style="color:#e0574f">每相太重，要加相数</b>' : ''}
<div class="hint">家里一根 2.5 mm² 的电线长期只能过 20 A 左右 ${P.tag('com')}。</div>`;
    } else if (k === 'route') {
      const wp = P.routeWidthMM(L.lines, val('rp'), val('rl')), wi = P.routeWidthMM(L.lines, val('ri'));
      const max = Math.max(wp, wi, L.pkgMM) * 1.05;
      $('#rout').innerHTML = `
<div class="barrow"><span style="width:52px">PCB</span><div class="bwrap"><div class="bar w" style="width:${wp / max * 100}%"></div><i style="left:${L.pkgMM / max * 100}%"></i></div><span style="width:70px">${wp.toFixed(0)} mm</span></div>
<div class="barrow"><span style="width:52px">中介层</span><div class="bwrap"><div class="bar" style="width:${Math.max(0.5, wi / max * 100)}%"></div><i style="left:${L.pkgMM / max * 100}%"></i></div><span style="width:70px">${wi.toFixed(1)} mm</span></div>
<div class="hint">PCB 上要摆出这么多线，宽度是整个封装的 ${(wp / L.pkgMM).toFixed(1)} 倍；中介层上只要 ${wi.toFixed(1)} mm。</div>`;
    }
  };
  document.querySelectorAll('.lab input').forEach((i) => { i.oninput = upd; });
  upd();
}

// ------------------------------------------------------------------ loop
const clock = new THREE.Clock();
const tmpC = new THREE.Color();
function frame() {
  // 按真实时间走：帧率低的机器上动画也是 1.5 秒左右走完
  const dt = Math.min(0.3, clock.getDelta());
  const k = 1 - Math.exp(-dt * 5);
  for (const g in exNow) {
    exNow[g] += (exGoal[g] - exNow[g]) * k;
    groups[g].position.y = groups[g].userData.base + exNow[g] * P.EXPLODE[g] * M;
  }
  stepCam(dt);
  controls.enabled = !camAnim;
  if (!camAnim) controls.update();
  const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 3);
  for (const m of meshes) {
    const mat = m.material;
    if (!mat.emissive) continue;
    if (m === selected) mat.emissive.setRGB(0.55, 0.32, 0.05);
    else if (glow.some((p) => m.userData.part.startsWith(p))) mat.emissive.copy(tmpC.setRGB(0.22, 0.12, 0.02).multiplyScalar(0.2 + 0.6 * pulse));
    else if (mat.userData.emis) mat.emissive.copy(mat.userData.emis);
  }
  renderer.render(scene, camera);
  drawLabels();
  const d = camera.position.distanceTo(controls.target);
  const wmm = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * 1000;
  $('#scale').textContent = `画面宽约 ${wmm >= 10 ? wmm.toFixed(0) : wmm.toFixed(1)} mm`;
}

// 截图检查用：__h200.go(章号, true) 直接跳到终态
window.__h200 = { go: goChapter, view: goView };

addEventListener('resize', () => {
  const k0 = fitOf(camera.aspect), k1 = fitOf(view.clientWidth / view.clientHeight);
  if (camAnim) { camAnim.d0 += Math.log(k1 / k0); camAnim.d1 += Math.log(k1 / k0); } else if (k0 !== k1) camera.position.sub(controls.target).multiplyScalar(k1 / k0).add(controls.target); // 手机抽屉改了画面高矮，镜头跟着退
  camera.aspect = view.clientWidth / view.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(view.clientWidth, view.clientHeight);
});
