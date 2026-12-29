import { phoneSheet } from '../../手机抽屉/sheet.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PARTS, STOPS, CASES, SIG } from './content.js';

const $ = s => document.querySelector(s), stage = $('#stage');
const Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const win = (x, a, b) => ease((x - a) / (b - a));
const B = (x, y, z) => new THREE.Vector3(x, z, -y);            // Blender 坐标 -> three 坐标
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 渲染器 / 灯光 ---------- */
// 手机会随时收回显卡资源（切到别的 App、内存紧张），画布从此空白。所以渲染器做成能扔掉重建的：
// 画布放在 #view 里，拖动和点选都绑在 #view 上，重建时只换画布，拆到哪一步、镜头在哪都不动。
const view = $('#view'); let renderer = null, low = 0;         // low：画质档，0 全开，1～2 降分辨率，3 再关阴影和抗锯齿
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(28, 1, 1, 3000);
const ctl = new OrbitControls(cam, view);
ctl.enableDamping = true; ctl.minDistance = 16; ctl.maxDistance = 420; ctl.zoomSpeed = .8;
// iPhone 低电量模式把网页锁在每秒 30 帧。OrbitControls 的惯性按“每帧”衰减，帧率减半就慢一半，手感发黏。
// 这里改成按时间衰减：手指按着时紧跟（22/秒），松开后慢慢停（5.7/秒）；手势事件里不再更新，每帧只在 update() 里算一次。
let drag = false; const ctlStep = ctl.update.bind(ctl); ctl.update = () => false;
const orbit = dt => { ctl.dampingFactor = 1 - Math.exp(-dt * (drag ? 22 : 5.7)); ctlStep(); };

function studio() { // 摄影棚柔光箱环境，给金属提供清晰的高光条
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(.20,.21,.22),vec3(.62,.67,.72),smoothstep(-.35,.8,p.y));gl_FragColor=vec4(c,1.);}' })));
  const soft = (x, y, z, w, h, k, c = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  soft(-20, 70, -25, 90, 34, 4.6, 0xfff6ea); soft(65, 30, 45, 26, 60, 3.4, 0xe6f0ff); soft(-65, 18, 40, 16, 60, 4); soft(0, 12, 85, 120, 7, 2.2);
  soft(10, 35, -80, 90, 12, 3);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .012, 1, 300).texture; scene.environmentIntensity = .78;
  pm.dispose(); env.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
}
const bgTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256);
  l.addColorStop(0, '#c3cbcf'); l.addColorStop(.55, '#dde2e4'); l.addColorStop(1, '#ccd3d6'); g.fillStyle = l; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
scene.background = bgTex;
const sun = new THREE.DirectionalLight(0xfff3e4, 2.3); sun.position.set(-38, 95, -30); sun.castShadow = true;
sun.shadow.autoUpdate = false;                                 // 影子只在零件动了才重画，转镜头时用上一张，见 update()
sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 60, bottom: -60, near: 10, far: 240 }); scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShadowMaterial({ opacity: .26 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

function quality() { renderer.setPixelRatio(Math.min(devicePixelRatio, [2, 1.5, 1.25, 1][low])); sun.castShadow = low < 3; sun.shadow.needsUpdate = true; }
function dropRenderer() {
  const old = renderer; renderer = null; if (!old) return;
  old.domElement.remove(); sun.shadow.map?.dispose(); sun.shadow.map = null; scene.environment = null;
  try { old.dispose(); if (!old.getContext().isContextLost()) old.forceContextLoss(); } catch { /* 已经断了的，释放失败也无所谓 */ }
}
function makeRenderer() { // 失败会抛错，由 revive 接着重试
  dropRenderer();
  renderer = new THREE.WebGLRenderer({ antialias: low < 3 });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  view.append(renderer.domElement); quality(); studio(); warm();
}
function warm() { // 所有零件先在角上 1 个像素里画一遍：着色器、贴图、网格都提前备好，第一次切到「通电看」不会顿一下
  const undo = [], set = (o, k, v) => { const a = o[k]; undo.push(() => { o[k] = a; }); o[k] = v; }, mats = new Set();
  scene.traverse(o => { set(o, 'visible', true); if (o.isMesh) { set(o, 'frustumCulled', false); if (o.castShadow !== undefined) mats.add(o.material); } });
  renderer.setSize(4, 4, false); renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
  try { for (const t of [true, false]) { mats.forEach(m => { if (!m.isShaderMaterial) { set(m, 'transparent', t || m.userData.a < .995); m.needsUpdate = true; } }); sun.shadow.needsUpdate = true; renderer.render(scene, cam); } }
  finally { undo.reverse().forEach(f => f()); mats.forEach(m => { m.needsUpdate = true; }); renderer.setScissorTest(false); sun.shadow.needsUpdate = true; }
}

/* ---------- 载入模型 ---------- */
const adapter = new THREE.Group(), cableG = new THREE.Group(), phoneG = new THREE.Group(); scene.add(adapter, cableG, phoneG);
const N = {}, partOf = {}; PARTS.forEach(p => p.nodes.forEach(n => partOf[n] = p));
const D = window.ADAPTER, EX = D.explode;
const fadeX = m => { // 手机靠近插头的一端渐变透明，看得到里面
  m.transparent = true; m.userData.ghost = { value: 1 };
  m.onBeforeCompile = s => { s.uniforms.ghost = m.userData.ghost;
    s.vertexShader = 'varying float vLX;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLX=(modelMatrix*vec4(position,1.)).x;');
    s.fragmentShader = 'varying float vLX;uniform float ghost;\n' + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a*=mix(1.,mix(.13,1.,smoothstep(17.,46.,vLX)),ghost);'); };
};
function setup(gltf) {
  for (const n of [...gltf.scene.children]) {
    N[n.name] = n; const p = partOf[n.name];
    (n.name === 'cable' ? cableG : n.name === 'phone' ? phoneG : adapter).add(n);
    n.userData.mats = [];
    n.traverse(o => { if (!o.isMesh) return; o.material = o.material.clone(); const m = o.material;
      o.castShadow = !n.name.startsWith('potting'); o.receiveShadow = true;
      m.userData.a = m.opacity; m.envMapIntensity = 1; o.userData.part = p;
      if (n.name === 'phone') fadeX(m);
      if (n.name.startsWith('potting')) { m.side = THREE.DoubleSide; m.depthWrite = false; }
      n.userData.mats.push(m); });
  }
}
function fade(name, a) {
  const n = N[name]; n.visible = a > .015;
  if (n.userData.fa === a) return; n.userData.fa = a;
  for (const m of n.userData.mats) { m.opacity = m.userData.a * a; const t = m.opacity < .995; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.depthWrite = a > .6 && m.userData.a > .9; }
  n.traverse(o => { if (o.isMesh) o.castShadow = a > .6 && !name.startsWith('potting'); });
}

/* ---------- 手机屏幕 ---------- */
const scr = document.createElement('canvas'); scr.width = 680; scr.height = 1420; const sg = scr.getContext('2d');
const scrT = new THREE.CanvasTexture(scr); scrT.colorSpace = THREE.SRGBColorSpace; scrT.anisotropy = 8;
const scrM = new THREE.MeshBasicMaterial({ map: scrT, toneMapped: false }); fadeX(scrM);
const scrMesh = new THREE.Mesh(new THREE.PlaneGeometry(66.5, 139), scrM);
scrMesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
scrMesh.position.copy(B(12.35 + 73, 0, 4.24)); scrMesh.renderOrder = 2; phoneG.add(scrMesh);
let scrKey = '';
function drawScreen(state, pct) {
  const key = state + pct; if (key === scrKey) return; scrKey = key;
  const F = (w, s) => sg.font = `${w} ${s}px system-ui,-apple-system,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif`;
  sg.clearRect(0, 0, 680, 1420); sg.fillStyle = '#07090b'; sg.beginPath(); sg.roundRect(0, 0, 680, 1420, 84); sg.fill();
  if (state !== 'off') { const g = sg.createLinearGradient(0, 0, 680, 1420); g.addColorStop(0, '#1d3a4a'); g.addColorStop(1, '#0c161d'); sg.fillStyle = g; sg.beginPath(); sg.roundRect(0, 0, 680, 1420, 84); sg.fill(); }
  sg.textAlign = 'center'; sg.fillStyle = '#fff';
  if (state === 'chg') {
    F(300, 150); sg.fillText('9:41', 340, 260);
    sg.lineWidth = 8; sg.strokeStyle = '#ffffffb0'; sg.beginPath(); sg.roundRect(170, 660, 320, 160, 40); sg.stroke(); sg.fillStyle = '#ffffffb0'; sg.fillRect(500, 712, 14, 56);
    sg.fillStyle = '#35c759'; sg.beginPath(); sg.roundRect(184, 674, 292 * pct / 100, 132, 28); sg.fill();
    sg.fillStyle = '#fff'; F(600, 76); sg.fillText(pct + '%', 340, 940); F(400, 48); sg.fillText('正在充电', 340, 1015);
  } else if (state === 'popup') {
    F(300, 150); sg.fillText('9:41', 340, 260);
    sg.fillStyle = '#f2f3f4'; sg.beginPath(); sg.roundRect(60, 640, 560, 380, 44); sg.fill();
    sg.fillStyle = '#111'; F(650, 46); sg.fillText('无法使用此配件', 340, 750); F(400, 38); sg.fillText('可能不支持此配件。', 340, 825);
    sg.fillStyle = '#c9ccd0'; sg.fillRect(60, 900, 560, 2); sg.fillStyle = '#0a66d8'; F(500, 44); sg.fillText('好', 340, 978);
  }
  scrT.needsUpdate = true;
}

/* ---------- 电流 / 信号光带 ---------- */
const flows = {};
function buildFlows() {
  const cfg = { VBUS: ['VBUS', .2, 2.6], PWR: ['VBUS', .2, 2.6], GND: ['GND', .18, 2.6], CC: ['CC', .1, 1.7], DP: ['DATA', .085, 1.5], DM: ['DATA', .085, 1.5], ID: ['ID', .12, 1.4], PWR2: ['VBUS', .2, 2.6], GND2: ['GND', .18, 2.6], ID2: ['ID', .12, 1.4], EN: ['ID', .09, 1.0] };
  for (const k in cfg) {
    const [c, r, gap] = cfg[k], path = new THREE.CurvePath(), P = D.routes[k].map(p => B(...p));
    for (let i = 1; i < P.length; i++) path.add(new THREE.LineCurve3(P[i - 1], P[i]));
    const L = path.getLength(), pts = path.getSpacedPoints(Math.ceil(L / .35));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), Math.min(420, pts.length * 2), r, 8);
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      uniforms: { c: { value: new THREE.Color(SIG[c]).convertLinearToSRGB() }, a: { value: 0 }, ph: { value: 0 }, n: { value: L / gap }, L: { value: L } },
      vertexShader: 'varying vec2 u;varying vec3 nn;varying float x;void main(){u=uv;nn=normalize(normalMatrix*normal);x=(modelMatrix*vec4(position,1.)).x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 c;uniform float a,ph,n;varying vec2 u;varying vec3 nn;varying float x;
        void main(){float s=fract(u.x*n-ph);float d=smoothstep(.0,.08,s)*(1.-smoothstep(.5,.62,s));
        float e=smoothstep(-52.,-30.,x)*(1.-smoothstep(30.,43.,x));
        vec3 k=mix(c,vec3(1.),d*.28*max(nn.z,0.));gl_FragColor=vec4(k,a*e*mix(.22,1.,d));}` });
    const o = new THREE.Mesh(g, m); o.renderOrder = 20; o.frustumCulled = false; o.visible = false; adapter.add(o); flows[k] = { o, u: m.uniforms, gap };
  }
}
function flow(k, a, speed, T) { const f = flows[k]; f.o.visible = a > .01; f.u.a.value = a; f.u.ph.value = speed * T / f.gap; }

/* ---------- 状态 ---------- */
let mode = 'open', e = 0, eT = 0, sel = null, xray = 0, zoomK = 1;
let ci = 0, T = 0, playing = false, speed = 1, stepI = -1, follow = true;
const starts = c => { let t = 0; return c.st ??= c.steps.map(s => { const a = t; t += s.d; return a; }); };
const total = c => c.tot ??= c.steps.reduce((a, s) => a + s.d, 0);

const W = { // 识别脚上的问答窗口: [线, 起, 止, 谁]
  poll: [[1, .08, .30, 0], [0, .42, .64, 0], [0, .70, .90, 1]], pollflip: [[0, .08, .30, 0], [1, .42, .64, 0], [1, .70, .90, 1]],
  ask: [[0, .08, .42, 0], [0, .50, .92, 1]], bad: [[0, .04, .24, 0], [0, .38, .58, 0], [0, .72, .92, 0]],
  recheck: [[0, .04, .19, 0], [0, .23, .40, 1], [0, .74, .84, 0], [0, .87, .98, 1]] };
const idWins = (c, s) => (W[s.id] || []).map(w => c.flip && s.id !== 'pollflip' ? [1 - w[0], ...w.slice(1)] : w);
const pw = (s, u) => s.pw === 'dip' ? (u > .48 && u < .66 ? 0 : 1) : (s.pw || 0);
function stateAt(c, t) {
  const st = starts(c); let i = st.length - 1; while (i > 0 && t < st[i]) i--;
  const s = c.steps[i], u = clamp((t - st[i]) / s.d), prev = c.steps[i - 1] || {};
  const slide = k => s[k] ? (prev[k] ? 1 : ease(u / .32)) : 0, on = u > .34;
  const gate = (k, v) => (v && !(k in prev && prev[k]) && (s.plug && !prev.plug || s.ph && !prev.ph)) ? (on ? v : 0) : v;
  const talk = idWins(c, s).find(w => u >= w[1] && u <= w[2]);
  return { i, s, u, plug: slide('plug'), ph: slide('ph'), cc: gate('cc', s.cc || 0), vb: s.vb || 0, pw: gate('pw', pw(s, u)), chg: s.chg || 0, dat: s.dat || 0, talk, popup: s.popup && u > .15 };
}

/* ---------- 界面：拆开 ---------- */
function setMode(m) {
  mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  const p = m === 'power'; $('#sideA').hidden = $('#dockA').hidden = p; $('#sideB').hidden = $('#dockB').hidden = $('#readout').hidden = !p;
  $('#hint').hidden = p;
  if (p) { stepI = -1; } else { playing = false; goCam('open'); }
  playLabel(); resize();
}
const openTarget = v => B(lerp(3.2, -4.5, v), 0, lerp(-.2, .8, v)), openDist = v => lerp(78, 152, v);
function setE(v, soft) { eT = clamp(v); if (!soft) e = eT;
  $('#ex').value = Math.round(eT * 1000); $('#exBtn').textContent = eT > .5 ? '合上' : '拆开';
  [...$('#stops').children].forEach((b, i) => b.setAttribute('aria-pressed', Math.abs(STOPS[i][1] - eT) < .01)); }
function select(p) {
  sel = p; const i = $('#info');
  i.innerHTML = p ? `<h2>${p.name}</h2>${p.html}` : '<h2>点一个零件</h2><p>先按「拆开」，再点画面里的标签，或者点下面的名字。</p>';
  document.querySelectorAll('[data-part]').forEach(b => b.setAttribute('aria-pressed', !!p && b.dataset.part === p.id));
  for (const n in N) { const hit = p && partOf[n] === p; N[n].userData.mats.forEach(m => { if (m.emissive) { m.emissive.set(hit ? 0xd4470c : 0); m.emissiveIntensity = hit ? .2 : 0; } }); }
}
STOPS.forEach(([t, v]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { intro = 0; setE(v, 1); }; $('#stops').append(b); });
$('#exBtn').onclick = () => { intro = 0; setE(eT > .5 ? 0 : 1, 1); };
$('#ex').oninput = ev => { intro = 0; setE(ev.target.value / 1000, 1); };
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { intro = 0; setMode(b.dataset.mode); if (b.dataset.mode === 'power') { if (T === 0) setCase(ci, true); else goCam(); } });
const showFrom = p => { select(p); if (eT < p.from + .19 && p.from > 0) setE(STOPS.find(s => s[1] >= p.from + .18)?.[1] ?? 1, 1); };
PARTS.forEach(p => {
  const li = document.createElement('li'), b = document.createElement('button'); b.dataset.part = p.id; b.innerHTML = `${p.name}<span>${p.role}</span>`; b.onclick = () => { intro = 0; showFrom(p); }; li.append(b); $('#parts').append(li);
  const t = document.createElement('button'); t.className = 'tag'; t.dataset.part = p.id; t.textContent = p.name; t.tabIndex = -1; t.onclick = () => select(p); $('#labels').append(t); p.tag = t;
});

const lines = document.createElementNS('http://www.w3.org/2000/svg', 'path'); lines.setAttribute('stroke', '#1b2226'); lines.setAttribute('fill', 'none'); $('#labels svg').append(lines);

/* ---------- 界面：通电 ---------- */
CASES.forEach((c, i) => { const b = document.createElement('button'); b.innerHTML = `${c.name}<small>${c.sub}</small>`; b.onclick = () => setCase(i, true); $('#cases').append(b); });
$('#legend').innerHTML = [['VBUS', '5 V 供电'], ['GND', '地线回流'], ['CC', 'CC 检测'], ['ID', '识别信号'], ['DATA', '数据']].map(([k, t]) => `<span><i style="background:${SIG[k]}"></i>${t}</span>`).join('');
function setCase(i, go) { ci = i; T = 0; stepI = -1; [...$('#cases').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); playing = !!go; playLabel(); drawChart(); }
function playLabel() { $('#play').textContent = playing ? '暂停' : T >= total(CASES[ci]) - .01 ? '重播' : '播放'; }
$('#play').onclick = () => { if (!playing && T >= total(CASES[ci]) - .01) T = 0; playing = !playing; playLabel(); };
$('#speed').onclick = () => { speed = speed === 1 ? .5 : speed === .5 ? 2 : 1; $('#speed').textContent = speed + '×'; };
$('#follow').onclick = () => { follow = !follow; $('#follow').setAttribute('aria-pressed', follow); if (follow) goCam(); };
const tags = {}; for (const [k, c] of [['a', 'VBUS'], ['b', 'CC'], ['c', 'ID'], ['d', 'VBUS'], ['e', 'GND'], ['f', 'DATA']]) { const t = document.createElement('div'); t.className = 'tag sig'; t.style.background = `var(--${({ VBUS: 'vbus', CC: 'cc', ID: 'id', GND: 'gnd', DATA: 'data' })[c]})`; t.hidden = true; $('#labels').append(t); tags[k] = t; }

/* ---------- 时序图 ---------- */
const cv = $('#chart'), cx = cv.getContext('2d'); let CW = 0, CH = 0, LX = 92;
const ROWS = [['CC 检测', 'cc', '#7a3fc0'], ['C 口 5 V', 'vb', '#d4470c'], ['识别脚 ID0', 'id0', '#a86a00'], ['识别脚 ID1', 'id1', '#a86a00'], ['L 口供电', 'pw', '#d4470c'], ['充电电流', 'chg', '#1d7d46']];
const FONT = s => `${s}px system-ui,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif`;
const waves = document.createElement('canvas'); let wavesKey = '';   // 波形整段画一次存着，换步骤时才贴一次；进度竖线是单独的元素，播放时只平移它，不碰画布
let chartKey = '';
function drawChart() {
  if (!CW) return; const c = CASES[ci], st = starts(c), tot = total(c), dpr = Math.min(devicePixelRatio, 2), X = t => LX + (CW - LX - 6) * t / tot, cur = stateAt(c, T).i;
  $('#now').style.transform = `translateX(${(X(T) - 5).toFixed(2)}px)`;
  const key = [ci, CW, CH, dpr].join(); if (key === wavesKey && key + cur === chartKey) return; chartKey = key + cur;
  if (key !== wavesKey) { waves.width = cv.width; waves.height = cv.height; drawWaves(waves.getContext('2d'), c, st, tot, dpr, X); wavesKey = key; }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.fillStyle = '#fdf0e8'; cx.fillRect(X(st[cur]), 0, X(st[cur] + c.steps[cur].d) - X(st[cur]), CH);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(waves, 0, 0); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.font = FONT(12); cx.textAlign = 'center'; cx.textBaseline = 'middle';
  c.steps.forEach((s, i) => { cx.fillStyle = i === cur ? '#d4470c' : '#5a666d'; cx.fillText(i + 1, X(st[i] + s.d / 2), 10); });
}
function drawWaves(cx, c, st, tot, dpr, X) {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); const top = 20, rh = (CH - top - 2) / ROWS.length, F = s => cx.font = FONT(s);
  c.steps.forEach((s, i) => { cx.strokeStyle = '#d5dadd'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(X(st[i]) + .5, 0); cx.lineTo(X(st[i]) + .5, CH); cx.stroke(); });
  ROWS.forEach(([name, k, col], r) => {
    const y1 = top + rh * r + rh * .2, y0 = top + rh * (r + 1) - 3, Y = v => lerp(y0, y1, v);
    cx.fillStyle = '#1b2226'; F(CW < 500 ? 11.5 : 13); cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(name, 0, (y0 + y1) / 2);
    cx.strokeStyle = '#e6eaeb'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(LX, y0 + .5); cx.lineTo(CW - 6, y0 + .5); cx.stroke();
    cx.strokeStyle = col; cx.lineWidth = 1.8; cx.lineJoin = 'round'; cx.beginPath(); let pv = null;
    const to = (t, v) => { if (pv === null) cx.moveTo(X(t), Y(v)); else { cx.lineTo(X(t), Y(pv)); cx.lineTo(X(t), Y(v)); } pv = v; };
    if (k === 'id0' || k === 'id1') {
      const line = +k[2]; let boxes = [];
      c.steps.forEach((s, i) => { const f = s.ph && !(c.steps[i - 1] || {}).ph ? .34 : 0, live = s.ph && s.pw ? 1 : 0; if (f) to(st[i] + s.d * f, live); else to(st[i], live);
        idWins(c, s).filter(w => w[0] === line).forEach(w => { boxes.push([st[i] + s.d * w[1], st[i] + s.d * w[2], w[3]]); const n = Math.max(2, Math.round((X(s.d * (w[2] - w[1])) - X(0)) / 7)), a = st[i] + s.d * w[1], d = s.d * (w[2] - w[1]) / n;
          for (let q = 0; q < n; q++) { const lo = ((q * 7 + i * 3 + w[3] * 5) % 4) < 2 ? .35 : .7; to(a + q * d, 0); to(a + (q + lo) * d, 1); } }); });
      to(tot, pv); cx.stroke();
      boxes.forEach(([a, b, who]) => { cx.fillStyle = who ? '#1d7d4630' : '#d4470c26'; cx.fillRect(X(a), y1 - 2, X(b) - X(a), y0 - y1 + 4); if (rh > 24 && X(b) - X(a) > 26) { F(12); cx.textAlign = 'center'; const l = who ? '答' : '问', m = (X(a) + X(b)) / 2; cx.fillStyle = '#fdfdfd'; cx.fillRect(m - 8, y1, 16, y0 - y1); cx.fillStyle = who ? '#1d7d46' : '#b53b08'; cx.fillText(l, m, (y0 + y1) / 2 + .5); } });
    } else {
      for (let i = 0; i <= 700; i++) { const t = tot * i / 700, q = stateAt(c, Math.min(t, tot - 1e-4)); const v = k === 'pw' ? q.pw && (q.pw < 1 ? .3 : 1) : q[k]; if (pv === null || v !== pv) to(t, v); } to(tot, pv); cx.stroke();
      if (k === 'pw') c.steps.forEach((s, i) => { F(11); cx.textAlign = 'left'; cx.fillStyle = '#8b3209'; if (s.id === 'poll' && rh > 20 && CW > 520) cx.fillText('10～15 mA', X(st[i]) + 4, y1 + 3); if (s.pw === 'dip' && CW > 640) { cx.fillText('断约 20 ms', X(st[i] + s.d * .66) + 5, y0 - 6); } });
    }
  });
}
const scrub = ev => { const r = cv.getBoundingClientRect(); T = clamp((ev.clientX - r.left - LX) / (CW - LX - 6)) * total(CASES[ci]); playing = false; playLabel(); };
cv.addEventListener('pointerdown', ev => { cv.setPointerCapture(ev.pointerId); scrub(ev); }); cv.addEventListener('pointermove', ev => { if (cv.hasPointerCapture(ev.pointerId)) scrub(ev); });

/* ---------- 镜头 ---------- */
const CAMS = { // 看向点, 方向, 需要看到的横向宽度(mm)
  open: [null, [34, -86, 58]], cable: [[-7, 0, 0], [-26, -80, 62], 62], cc: [[-2.6, .8, 0], [-14, -40, 74], 19], board: [[0, 0, 0], [-4, -52, 70], 32],
  phone: [[24, 0, 0], [-78, -34, 82], 78], id: [[7.5, 0, 0], [6, -46, 72], 26], pwr: [[4.5, -.4, 0], [10, -56, 68], 30], screen: [[34, 0, 0], [-78, -24, 96], 138], all: [[34, 0, 0], [-74, -30, 100], 138] };
let tw = null;
function goCam(k) {
  if (!k) k = mode === 'open' ? 'open' : CASES[ci].steps[Math.max(0, stepI)].cam;
  const c = CAMS[k], dir = B(...c[1]).normalize(); let tgt, d;
  if (k === 'open') { tgt = openTarget(e); d = openDist(e) * aspectK(); }
  else { tgt = B(...c[0]); const hv = Math.tan(cam.fov * Math.PI / 360); d = Math.max(c[2] / (2 * hv * cam.aspect), c[2] * .42 / (2 * hv)) * 1.02; }
  tw = { t: 0, p0: cam.position.clone(), t0: ctl.target.clone(), p1: tgt.clone().addScaledVector(dir, d), t1: tgt, d: calm ? .01 : 1.1 };
}
const aspectK = () => Math.max(1, 1.36 / cam.aspect);
ctl.addEventListener('start', () => { tw = null; drag = true; }); ctl.addEventListener('end', () => { drag = false; });
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; const k0 = aspectK(); SW = w; SH = h; laid = '';
  renderer?.setSize(w, h, false); drawn = ''; cam.aspect = w / h; cam.updateProjectionMatrix();
  if (mode === 'open') cam.position.sub(ctl.target).multiplyScalar(aspectK() / k0).add(ctl.target);
  CW = cv.clientWidth; CH = cv.clientHeight; if (CW) { const r = Math.min(devicePixelRatio, 2); cv.width = CW * r; cv.height = CH * r; wavesKey = ''; LX = CW < 500 ? 72 : 92; drawChart(); }
}
let drawn = '', laid = '', look = '', shade = '', SW = 1, SH = 1; // look：现在的画面状态；drawn / laid：三维和标签上次是按哪个状态画的；shade：影子的；SW SH：舞台大小
phoneSheet({ stage: '#stage', panel: '#side', dock: '#dock', title: '#info h2, #info h3', name: '零件说明', mid: .34 });
new ResizeObserver(resize).observe(stage); new ResizeObserver(resize).observe(cv);

/* ---------- 点选 ---------- */
let down = null; const ray = new THREE.Raycaster();
view.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
view.addEventListener('pointerup', ev => {
  if (!down || mode !== 'open' || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
  const r = view.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), cam);
  const h = ray.intersectObjects(adapter.children, true).find(h => h.object.userData.part && h.object.parent.visible && h.object.visible); select(h ? h.object.userData.part : null);
});

/* ---------- 每帧 ---------- */
const WIN = { shell: [0, .26], front_cap: [.03, .26], potting_top: [.26, .47], potting_bot: [.26, .47], shield_top: [.47, .66], shield_bot: [.47, .66], usbc: [.66, .9], lightning: [.66, .9], u1: [.8, 1], q1: [.8, 1], cc_r: [.8, 1], passives: [.8, 1], pcb: [0, 1] };
const v = new THREE.Vector3(), proj = p => { v.copy(p).project(cam); return [(v.x + 1) / 2 * SW, (1 - v.y) / 2 * SH]; };
let intro = 0, last = performance.now(), ePrev = 0;
function update(dt) {
  if (intro > 0) { intro -= dt; if (intro <= 0) setE(1, 1); }
  const k = mode === 'power' ? 1 : 0; xray = calm ? k : clamp(xray + Math.sign(k - xray) * dt * 1.6); const xr = ease(xray);
  if (e !== eT) { const s = dt / 3.4; e = calm ? eT : Math.abs(eT - e) < s ? eT : e + Math.sign(eT - e) * s; }
  const E = e * (1 - xr);
  if (mode === 'open' && !tw && e !== ePrev) { const off = cam.position.clone().sub(ctl.target).multiplyScalar(openDist(e) / openDist(ePrev)); const d = openTarget(e).sub(openTarget(ePrev)); ctl.target.add(d); cam.position.copy(ctl.target).add(off); }
  if (tw && mode === 'open') { tw.t1 = openTarget(e); tw.p1 = tw.t1.clone().addScaledVector(B(...CAMS.open[1]).normalize(), openDist(e) * aspectK()); }
  ePrev = e;
  for (const n in WIN) { const w = win(E, ...WIN[n]), d = EX[n]; N[n].position.set(d[0] * w, d[2] * w, -d[1] * w); }

  // 通电状态
  const c = CASES[ci]; if (mode === 'power' && playing) { T += dt * speed; if (T >= total(c)) { T = total(c); playing = false; playLabel(); } }
  const q = stateAt(c, Math.min(T, total(c) - 1e-4));
  fade('shell', lerp(1, .05, xr)); fade('front_cap', lerp(1, .07, xr)); fade('potting_top', 1 - xr); fade('potting_bot', 1 - xr); fade('shield_top', 1 - xr); fade('shield_bot', lerp(1, .0, xr));
  fade('usbc', lerp(1, .5, xr)); fade('lightning', lerp(1, .72, xr)); fade('cc_r', c.noR && xray > .5 ? 0 : 1);
  fade('cable', xr < .02 ? 0 : xr); N.cable.position.x = -(1 - q.plug) * 24 - (1 - xr) * 30;
  phoneG.visible = xr > .02; phoneG.position.x = (1 - q.ph) * 34 + (1 - xr) * 60;
  const flipT = c.flip && mode === 'power' ? (c.steps[q.i].ph ? (c.steps[q.i - 1]?.ph ? 1 : ease(q.u / .16)) : 0) : 0; adapter.rotation.x = Math.PI * flipT;
  floor.position.y = lerp(lerp(-5.2, -25, ease(E * 1.6)), -6.5, xr);
  if (mode === 'power') drawScreen(q.chg ? 'chg' : q.popup ? 'popup' : 'off', q.chg ? 41 + Math.floor(q.u * 3.9) : 0);

  const lim = q.pw > 0 && q.pw < 1, full = q.pw === 1, A = xr;
  flow('CC', q.cc * A * .95, 3, T); flow('VBUS', q.vb * q.plug * A * (full ? 1 : lim ? .75 : .45), full ? 12 : lim ? 1.6 : 0, T);
  const f2 = flipT > .5; for (const k of ['PWR', 'GND', 'ID']) flow(f2 ? k : k + '2', 0, 0, T);
  flow(f2 ? 'PWR2' : 'PWR', (full ? 1 : lim ? .6 : 0) * A, full ? 12 : 1.6, T); flow(f2 ? 'GND2' : 'GND', (full ? .95 : lim ? .5 : 0) * A, full ? -12 : -1.6, T);
  flow('DP', q.dat * A * .85, 7, T); flow('DM', q.dat * A * .85, 7, T);
  flow(f2 ? 'ID2' : 'ID', q.talk && !(c.flip ? q.talk[0] === 0 : q.talk[0] === 1) ? A : 0, q.talk?.[3] ? 9 : -9, T); flow('EN', full && q.s.id !== 'poll' ? A * .7 : 0, 3, T);

  if (mode === 'power' && q.i !== stepI) { stepI = q.i; $('#step').innerHTML = `<h2>${q.i + 1}. ${q.s.t}</h2>${q.s.h}`; $('#stepname').textContent = `${q.i + 1}. ${q.s.t}`; if (follow) goCam(q.s.cam); }
  if (tw) { tw.t += dt / tw.d; const z = ease(tw.t); cam.position.lerpVectors(tw.p0, tw.p1, z); ctl.target.lerpVectors(tw.t0, tw.t1, z); if (tw.t >= 1) tw = null; }
  orbit(dt); cam.updateMatrixWorld();                           // 标签按这一帧的镜头摆，不落后一帧
  const sh = [E, xr, N.cable.position.x, phoneG.position.x, flipT, floor.position.y, c.noR].join(); if (sh !== shade) { shade = sh; sun.shadow.needsUpdate = true; }
  look = [...cam.position.toArray().map(x => x.toFixed(3)), ...cam.quaternion.toArray().map(x => x.toFixed(5)), cam.aspect, e, xray, mode, ci, T, sel?.id].join();
  if (look === laid) return; laid = look;                      // 什么都没动，标签和时序图不用重排
  labels(q, c, E, full, lim);
  if (mode === 'power') { drawChart(); const ma = !q.vb || !q.pw ? '0' : full ? (q.chg ? '约 1～2 A' : '开始爬升') : '10～15 mA';
    const h = `<div>C 口电压<b>${q.vb ? '5 V' : '0 V'}</b></div><div>进手机的电流<b>${ma}</b></div>`; if ($('#readout').dataset.h !== h) { $('#readout').dataset.h = h; $('#readout').innerHTML = h; } }
}
function tagAt(p, a, E, small) { // 默认标签在零件正上方；拆开后电路板周围的标签向四周散开
  const k = p.dir ? win(E, .3, .8) * (small ? .62 : 1) : 0, up = p.h + (small ? 14 : 26);
  return { x: a[0] - p.w / 2 + (p.dir ? p.dir[0] * k : 0), y: a[1] + lerp(-up, (p.dir ? p.dir[1] * (small ? .8 : 1) : 0) - p.h / 2, k ? win(E, .3, .8) : 0) };
}
function labels(q, c, E, full, lim) {
  const Wd = SW, H = SH, open = mode === 'open', small = Wd < 560; const L = []; let d = '';
  for (const p of PARTS) {
    const show = open && xray < .05 && (p.from === 0 ? true : E > p.from + (p.from > .6 ? .12 : .02)) && !(small && E > .5 && (p.id === 'passives' || p.id === 'pcb'));
    if (p.on !== show) { p.on = show; p.tag.style.display = show ? '' : 'none'; } if (!show) continue;
    const o = N[p.nodes[0]].position, a = proj(B(...p.pos).add(o)); if (!p.w || p.wW !== Wd) { p.w = p.tag.offsetWidth; p.h = p.tag.offsetHeight; p.wW = Wd; }
    L.push({ p, ax: a[0], ay: a[1], ...tagAt(p, a, E, small), w: p.w, h: p.h });
  }
  L.sort((a, b) => b.y - a.y);
  for (let i = 0; i < L.length; i++) { const a = L[i]; a.x = clamp(a.x, 6, Wd - a.w - 6);
    for (let g = 0; g < 12; g++) { const hit = L.slice(0, i).find(b => a.x < b.x + b.w + 5 && b.x < a.x + a.w + 5 && a.y < b.y + b.h + 4 && b.y < a.y + a.h + 4); if (!hit) break; a.y = hit.y - a.h - 5; }
    a.y = clamp(a.y, 6, H - a.h - 6); a.p.tag.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`;
    d += (`M${clamp(a.ax, a.x + 1, a.x + a.w - 1).toFixed(1)} ${clamp(a.ay, a.y + 1, a.y + a.h - 1).toFixed(1)}L${a.ax.toFixed(1)} ${a.ay.toFixed(1)}`); }
  if (lines.d !== d) lines.setAttribute('d', lines.d = d);
  const place = (t, txt, p) => { const a = !open && xray > .9 && txt && proj(adapter.localToWorld(B(...p))), s = a && a[0] >= 0 && a[0] <= Wd && a[1] >= 0 && a[1] <= H; if (t.hidden === !!s) t.hidden = !s; if (!s) return;
    if (t.key !== txt + Wd) { t.key = txt + Wd; t.textContent = txt; t.w = t.offsetWidth; t.h = t.offsetHeight; } const w = t.w, h = t.h; t.style.transform = `translate(${clamp(a[0] - w / 2, 4, Wd - w - 4).toFixed(1)}px,${clamp(a[1] - h - 6, 4, H - h - 4).toFixed(1)}px)`; };
  const cm = q.s.cam, near = cm === 'cc' || cm === 'board' || cm === 'id' || cm === 'pwr';
  place(tags.b, near && cm !== 'id' && cm !== 'pwr' ? (c.noR ? (q.plug > .9 ? '这里本该有 5.1 kΩ' : '') : q.cc ? '5.1 kΩ 敲门' : '') : '', [-.85, 2.9, .7]);
  place(tags.a, cm === 'board' && q.vb ? '5 V 到门口' : '', [-3.2, -1.7, .5]);
  place(tags.d, cm === 'pwr' ? (full ? 'Q1 全开' : 'Q1 断开') : cm === 'board' ? 'Q1 还没开' : cm === 'id' ? '限流 10～15 mA' : '', cm === 'id' ? [4.2, -3.0, .5] : [0, -2.6, 1.1]);
  const tk = q.talk; place(tags.c, tk ? (tk[3] ? '芯片答' : `手机问 ID${tk[0]}`) + (q.s.id === 'ask' ? (tk[3] ? ' 0x75' : ' 0x74') : q.s.id === 'recheck' && !tk[3] ? ' 0x70' : '') : cm === 'id' && q.s.id === 'bad' ? '没有合格的回答' : '', [9.4, .4, .7]);
  place(tags.e, cm === 'pwr' && full ? '地线流回' : '', [2, 3.6, .5]); place(tags.f, '', [0, 0, 0]);
}
let fN = 0, fT = 0, busy = false; // 帧率太低时依次降分辨率、关阴影。只数真正在画的帧；低电量模式锁 30 帧是 33 毫秒一帧，不算慢
function guard(ms) { if (!busy || ms > 1000 || low > 2 || ++fN < 8) return; fT += ms; if (fN < 32) return; const avg = fT / 25; fN = fT = 0;
  if (avg > 40 && renderer) { low++; quality(); resize(); } }

/* ---------- 画面断了自动重画 ---------- */
const WAIT = [200, 800, 2000, 4000]; let tries = 0, timer = 0, okAt = 0, beat = 0; const px = new Uint8Array(4);
function say(html) { const l = $('#load'); l.hidden = !html; if (html) l.innerHTML = `<div>${html}</div>`; $('#labels').style.visibility = html ? 'hidden' : ''; }
function lost(why) { // 画面没了：扔掉旧画布，隔一会儿重建。页面在后台时先不建，回到前台再说
  if (timer) return; console.warn('画面断了：', why); dropRenderer();
  if (tries >= WAIT.length) { say('3D 画面没能恢复。<br>关掉几个别的标签页，或者把浏览器彻底关掉再打开。<br><button class="ghost" data-redraw>重画</button>'); return; }
  say(tries || okAt ? '画面断了，正在重画…' : '正在载入模型…'); timer = setTimeout(revive, WAIT[tries]);
}
function revive() {
  timer = 0; if (document.hidden) return; tries++; if (tries > 1) low = Math.min(3, low + 1);   // 接连断，说明手机吃力，降一档
  try { makeRenderer(); resize(); draw(true); } catch (e) { lost(e); }
}
function redraw() { clearTimeout(timer); timer = 0; tries = 0; dropRenderer(); revive(); }
stage.addEventListener('click', ev => { if (ev.target.closest('[data-redraw]')) redraw(); });
const back = () => { if (document.hidden || !ready) return; if (!renderer) { if (!timer) { tries = 0; revive(); } } else { drawn = laid = wavesKey = ''; beat = 0; sun.shadow.needsUpdate = true; } };
document.addEventListener('visibilitychange', back); addEventListener('pageshow', back);

function draw(force) { // 画面没变化就不重画，省电；每 2 秒仍画一次，并读一个像素确认真的画上了
  if (!renderer) return; const now = performance.now(), check = force || now > beat;
  if (renderer.getContext().isContextLost()) throw new Error('context lost');
  busy = look !== drawn; if (!check && !busy) return;
  renderer.render(scene, cam); drawn = look; if (!check) return; beat = now + 2000;
  const gl = renderer.getContext(); px[3] = 0; gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // 背景不透明，正常必是 255
  if (px[3] !== 255) throw new Error('blank canvas');
  if (!$('#load').hidden) { say(''); okAt = now; } if (tries && now - okAt > 15000) tries = 0;
}
function frame(now) { if (!window.__hold) requestAnimationFrame(frame); guard(now - last); const dt = clamp((now - last) / 1000, 0, .1); last = now; update(dt);
  try { draw(); } catch (err) { lost(err); } }

/* ---------- 启动 ---------- */
let ready = false;
const bin = atob(D.glb), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); D.glb = null;
new GLTFLoader().parse(buf.buffer, '', g => {
  setup(g); buildFlows(); select(null); drawScreen('off', 0); setCase(0, false); resize();
  ctl.target.copy(openTarget(0)); cam.position.copy(ctl.target).addScaledVector(B(...CAMS.open[1]).normalize(), openDist(0) * aspectK());
  if (Q.has('e')) setE(+Q.get('e')); else setE(0);
  if (Q.has('e')) { ctl.target.copy(openTarget(e)); cam.position.copy(ctl.target).addScaledVector(B(...CAMS.open[1]).normalize(), openDist(e) * aspectK()); ePrev = e; }
  if (Q.get('mode') === 'power') { setMode('power'); setCase(+(Q.get('case') || 0), !Q.has('t')); if (Q.has('t')) T = +Q.get('t'); }
  else if (!Q.has('e')) intro = 1.1;
  window.__demo = { update, render: () => draw(true), redraw, seek: t => { T = t; }, setE, setCase, setMode, select: id => select(PARTS.find(p => p.id === id)), total: () => total(CASES[ci]), starts: () => starts(CASES[ci]), get T() { return T; }, get e() { return e; }, get playing() { return playing; } };
  ready = true; update(0); revive(); last = performance.now(); requestAnimationFrame(frame);
}, err => say('模型解析失败：' + err));
