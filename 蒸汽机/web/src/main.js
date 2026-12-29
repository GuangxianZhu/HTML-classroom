import { phoneSheet } from '../../../手机抽屉/sheet.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;

// ======================================================= 常量（与 Blender 脚本保持一致）
// Blender (x, y, z) -> three (x, z, -y)
const H = 1.30, R = 0.30, L = 1.40;
const B = (x, y, z) => new THREE.Vector3(x, z, -y);

const STILL = new URLSearchParams(location.search).has('still'); // 截图用：画面停住，用 window.__steam.snap() 一帧一帧出
const S = {
  running: true, targetRpm: 48, rpm: 0, theta: 0,
  pressure: 95, valveOpen: 0, valveTimer: 0,
  patina: 0.55, steam: true, film: true, preset: 'dusk',
};

// ======================================================= 渲染器 / 场景
const stage = $('#stage');
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(+new URLSearchParams(location.search).get('dpr') || Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x120c08);
scene.fog = new THREE.FogExp2(0x1c120b, 0.03);

const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 200);
camera.position.copy(B(4.6, 6.6, 3.1));
const controls = new OrbitControls(camera, canvas);
controls.target.copy(B(-1.2, -0.3, 1.35));
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.2;
controls.maxDistance = 18;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotateSpeed = 0.5;

// ======================================================= 程序化纹理
function canvasTex(w, h, draw, { repeat = null, srgb = true } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

function speckle(c, w, h, n, alpha, col) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = `rgba(${col},${Math.random() * alpha})`;
    const s = Math.random() * 3 + 0.5;
    c.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

// 石板地面
const floorTex = canvasTex(1024, 1024, (c, w, h) => {
  c.fillStyle = '#1a1411'; c.fillRect(0, 0, w, h);
  const n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const off = (j % 2) * s / 2;
    const v = rnd(36, 58), r = v + rnd(0, 8);
    c.fillStyle = `rgb(${r},${v * 0.86},${v * 0.72})`;
    c.fillRect(i * s + off + 4, j * s + 4, s - 8, s - 8);
    if (off) c.fillRect(-s / 2 + 4, j * s + 4, s - 8, s - 8);
    const g = c.createRadialGradient(i * s + off + rnd(0, s), j * s + rnd(0, s), 5, i * s + off + s / 2, j * s + s / 2, s);
    g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(i * s + off, j * s, s, s);
  }
  speckle(c, w, h, 26000, 0.25, '0,0,0'); speckle(c, w, h, 9000, 0.12, '255,230,200');
}, { repeat: [7, 7] });

// 砖墙
const brickTex = canvasTex(1024, 512, (c, w, h) => {
  c.fillStyle = '#231a15'; c.fillRect(0, 0, w, h);
  const rows = 16, bh = h / rows, bw = w / 8;
  for (let r = 0; r < rows; r++) for (let i = -1; i < 9; i++) {
    const x = i * bw + (r % 2) * bw / 2, y = r * bh;
    const v = rnd(70, 110);
    c.fillStyle = `rgb(${v},${v * 0.48},${v * 0.34})`;
    c.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    c.fillStyle = `rgba(0,0,0,${rnd(0, 0.35)})`; c.fillRect(x + 3, y + 3, bw - 6, bh - 6);
  }
  speckle(c, w, h, 20000, 0.3, '0,0,0');
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,5,0,.5)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}, { repeat: [5, 3] });

// 蒸汽粒子贴图
const puffTex = canvasTex(128, 128, (c, w, h) => {
  for (let i = 0; i < 9; i++) {
    const x = rnd(40, 88), y = rnd(40, 88), r = rnd(18, 40);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
}, { srgb: false });

// ======================================================= 仪表盘绘制（面板 2D 与 3D 表盘贴图共用）
function drawDial(c, size, v, o) {
  const r = size / 2, fr = o.bezel ? 0.82 : 0.99, R0 = r * fr;
  const A = x => (-135 + 270 * (x - o.min) / (o.max - o.min) - 90) * Math.PI / 180;
  c.save(); c.clearRect(0, 0, size, size); c.translate(r, r);
  let g;
  if (o.bezel) {
    g = c.createRadialGradient(-r * .35, -r * .35, r * .05, 0, 0, r);
    g.addColorStop(0, '#fff1c4'); g.addColorStop(.45, '#c9a052'); g.addColorStop(.82, '#6f4c1a'); g.addColorStop(1, '#2c1c06');
    c.beginPath(); c.arc(0, 0, r - 1, 0, TAU); c.fillStyle = g; c.fill();
    for (let i = 0; i < 8; i++) { // 表圈螺丝
      const a = i * TAU / 8 + TAU / 16, x = Math.cos(a) * r * .91, y = Math.sin(a) * r * .91;
      g = c.createRadialGradient(x - 1, y - 1, 0, x, y, r * .045);
      g.addColorStop(0, '#fff4cc'); g.addColorStop(1, '#4a3210');
      c.beginPath(); c.arc(x, y, r * .04, 0, TAU); c.fillStyle = g; c.fill();
    }
    g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#4a300c'); g.addColorStop(1, '#f6e0a6');
    c.beginPath(); c.arc(0, 0, r * .86, 0, TAU); c.fillStyle = g; c.fill();
  }
  g = c.createRadialGradient(0, -R0 * .25, R0 * .1, 0, 0, R0);
  g.addColorStop(0, '#f8efd6'); g.addColorStop(.78, '#e4d3a6'); g.addColorStop(1, '#a88c58');
  c.beginPath(); c.arc(0, 0, R0, 0, TAU); c.fillStyle = g; c.fill();
  // 陈旧斑渍
  c.save(); c.beginPath(); c.arc(0, 0, R0, 0, TAU); c.clip();
  for (let i = 0; i < (o.stains || 0); i++) {
    const x = rnd(-R0, R0), y = rnd(-R0, R0), rr = rnd(R0 * .05, R0 * .3);
    g = c.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(120,80,30,0.10)'); g.addColorStop(1, 'rgba(120,80,30,0)');
    c.fillStyle = g; c.fillRect(-R0, -R0, R0 * 2, R0 * 2);
  }
  c.restore();
  c.beginPath(); c.arc(0, 0, R0 * .8, A(o.red[0]), A(o.red[1]));
  c.strokeStyle = 'rgba(150,20,10,.85)'; c.lineWidth = R0 * .08; c.stroke();
  c.beginPath(); c.arc(0, 0, R0 * .86, A(o.min), A(o.max)); c.strokeStyle = '#2a1a0c'; c.lineWidth = Math.max(1, R0 * .012); c.stroke();
  c.fillStyle = c.strokeStyle = '#24160a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const steps = Math.round((o.max - o.min) / o.minor);
  for (let k = 0; k <= steps; k++) {
    const x = o.min + k * o.minor, a = A(x), major = k % Math.round(o.major / o.minor) === 0;
    const r0 = R0 * (major ? .7 : .77), r1 = R0 * .86;
    c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    c.lineWidth = major ? Math.max(1.5, R0 * .025) : Math.max(.8, R0 * .01); c.stroke();
    if (major) { c.font = `${R0 * .15}px Georgia, serif`; c.fillText(String(x), Math.cos(a) * R0 * .55, Math.sin(a) * R0 * .55); }
  }
  c.font = `italic ${R0 * .13}px Georgia, serif`; c.fillText(o.label, 0, R0 * .6);
  c.font = `${R0 * .1}px 'Courier New', monospace`; c.fillText(o.unit, 0, -R0 * .3);
  if (o.needle) {
    const a = A(Math.max(o.min, Math.min(o.max, v)));
    c.save(); c.rotate(a);
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 4; c.shadowOffsetX = 2; c.shadowOffsetY = 3;
    c.beginPath(); c.moveTo(-R0 * .18, -R0 * .03); c.lineTo(R0 * .82, 0); c.lineTo(-R0 * .18, R0 * .03); c.closePath();
    c.fillStyle = '#1b0f08'; c.fill(); c.restore();
    g = c.createRadialGradient(-2, -2, 1, 0, 0, R0 * .09); g.addColorStop(0, '#fff0c0'); g.addColorStop(1, '#6b4a18');
    c.beginPath(); c.arc(0, 0, R0 * .09, 0, TAU); c.fillStyle = g; c.fill();
  }
  if (o.glare) {
    c.beginPath(); c.arc(0, 0, R0, 0, TAU); c.clip();
    g = c.createLinearGradient(-R0, -R0, R0 * .25, R0 * .35);
    g.addColorStop(0, 'rgba(255,255,255,.38)'); g.addColorStop(.42, 'rgba(255,255,255,.06)'); g.addColorStop(.5, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(-R0, -R0, R0 * 2, R0 * 2);
  }
  c.restore();
}

const DIAL_PSI = { min: 0, max: 200, major: 40, minor: 10, red: [150, 200], label: 'Steam', unit: 'PSI' };
const DIAL_RPM = { min: 0, max: 140, major: 20, minor: 5, red: [110, 140], label: 'Revolutions', unit: 'R.P.M.' };

const gaugeFaceTex = canvasTex(512, 512, (c, w) =>
  drawDial(c, w, 0, { ...DIAL_PSI, bezel: false, needle: false, glare: false, stains: 14, label: 'Boiler' }));
gaugeFaceTex.flipY = false;

const plateTex = canvasTex(1536, 200, (c, w, h) => {
  let g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f6dc98'); g.addColorStop(.45, '#c99a48'); g.addColorStop(.55, '#a67a34'); g.addColorStop(1, '#e0bb6c');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  speckle(c, w, h, 9000, 0.18, '60,30,0');
  c.strokeStyle = '#5a3a10'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
  c.lineWidth = 2; c.strokeRect(26, 26, w - 52, h - 52);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const txt = (s, y, size, weight) => {
    c.font = `${weight} ${size}px Georgia, serif`;   // 粗细要写在字号前面，写反了浏览器会忽略整行
    c.fillStyle = 'rgba(255,240,200,.65)'; c.fillText(s, w / 2 + 2, y + 2, w - 110);   // 字体宽窄各系统不同，太宽就收窄
    c.fillStyle = '#2c1806'; c.fillText(s, w / 2, y, w - 110);
  };
  txt('CLASSROOM · STEAM · ENGINE · WORKS', 82, 60, 700);
  txt('No. VII  ·  12 N.H.P.  ·  MDCCCLXXXVII', 146, 36, 400);
});
plateTex.flipY = false;

// ======================================================= 补丁：程序化做旧着色（铜绿 / 锈蚀 / 掉漆 / 污渍 / 木纹）
const patinaU = { value: S.patina };
const NOISE_GLSL = /* glsl */`
varying vec3 vOPos;
uniform float uPatina, uPatinaAmt, uPatinaMetal, uScale, uGrain;
uniform vec3 uPatinaColor;
float h31(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a*vnoise(p); p = p*2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
`;
function addPatina(mat, p) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPatina = patinaU;
    sh.uniforms.uPatinaAmt = { value: p.amt };
    sh.uniforms.uPatinaMetal = { value: p.metal };
    sh.uniforms.uPatinaColor = { value: new THREE.Color(...p.col) };
    sh.uniforms.uScale = { value: p.scale };
    sh.uniforms.uGrain = { value: p.grain || 0 };
    sh.vertexShader = 'varying vec3 vOPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOPos = position;');
    sh.fragmentShader = NOISE_GLSL + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 sp = vOPos * uScale;
        float n1 = fbm(sp * 0.5);
        float n2 = fbm(sp * 2.3 + 11.7);
        float grime = smoothstep(0.40, 0.80, n1);
        float spots = smoothstep(0.56, 0.80, n2 * 0.65 + n1 * 0.45);
        float pw = spots * uPatina * uPatinaAmt;
        if (uGrain > 0.5) {
          float gr = fbm(vec3(vOPos.x * 1.2, vOPos.y * 34.0, vOPos.z * 34.0) + fbm(vOPos * 3.0) * 2.0);
          diffuseColor.rgb *= 0.55 + 0.9 * gr;
        }
        diffuseColor.rgb *= 1.0 - grime * uPatina * 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, uPatinaColor, pw);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + grime * uPatina * 0.22 + pw * 0.55 + (n2 - 0.5) * 0.08, 0.04, 1.0);`)
      .replace('#include <metalnessmap_fragment>', /* glsl */`#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, uPatinaMetal, pw);`)
      .replace('#include <lights_physical_fragment>', /* glsl */`#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= (1.0 - pw) * (1.0 - grime * uPatina * 0.6);
        #endif`);
  };
  mat.customProgramCacheKey = () => 'patina-v1';
}

const MAT_DEF = {
  Brass:      { color: 0xd0a04a, metalness: 1, roughness: 0.30, patina: { col: [0.10, 0.30, 0.20], amt: 0.85, metal: 0.0, scale: 5 } },
  Copper:     { color: 0xc8714c, metalness: 1, roughness: 0.34, patina: { col: [0.09, 0.32, 0.24], amt: 1.00, metal: 0.0, scale: 3 } },
  Steel:      { color: 0xd4d6da, metalness: 1, roughness: 0.16, patina: { col: [0.20, 0.07, 0.02], amt: 0.30, metal: 0.2, scale: 9 } },
  CastIron:   { color: 0x2a2622, metalness: 0.8, roughness: 0.62, patina: { col: [0.20, 0.06, 0.015], amt: 0.85, metal: 0.0, scale: 6 } },
  PaintGreen: { color: 0x0f3a24, metalness: 0, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.22, patina: { col: [0.03, 0.028, 0.025], amt: 0.55, metal: 0.75, scale: 7 } },
  PaintRed:   { color: 0x6a0f09, metalness: 0, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.22, patina: { col: [0.03, 0.028, 0.025], amt: 0.55, metal: 0.75, scale: 7 } },
  Wood:       { color: 0x5a2a10, metalness: 0, roughness: 0.48, clearcoat: 0.7, clearcoatRoughness: 0.18, patina: { col: [0.03, 0.012, 0.004], amt: 0.4, metal: 0, scale: 2, grain: 1 } },
  Stone:      { color: 0x4a443c, metalness: 0, roughness: 0.92, patina: { col: [0.02, 0.02, 0.018], amt: 0.6, metal: 0, scale: 3 } },
};
const MATS = {};
function upgradeMaterial(old) {
  const name = old.name;
  if (MATS[name]) return MATS[name];
  let m;
  const d = MAT_DEF[name];
  if (d) {
    m = new THREE.MeshPhysicalMaterial({
      color: d.color, metalness: d.metalness, roughness: d.roughness,
      clearcoat: d.clearcoat || 0, clearcoatRoughness: d.clearcoatRoughness || 0,
    });
    if (d.patina) addPatina(m, d.patina);
  } else if (name === 'Glass') {
    m = new THREE.MeshPhysicalMaterial({ color: 0xfff6e8, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.01, ior: 1.5, specularIntensity: 1 });
  } else if (name === 'GaugeFace') {
    m = new THREE.MeshStandardMaterial({ map: gaugeFaceTex, roughness: 0.55, metalness: 0 });
  } else if (name === 'Nameplate') {
    m = new THREE.MeshPhysicalMaterial({ map: plateTex, metalness: 1, roughness: 0.36, clearcoat: 0.3 });
  } else if (name === 'Fire') {
    m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff5a14, emissiveIntensity: 6 });
  } else if (name === 'LampGlow') {
    m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb35c, emissiveIntensity: 8 });
  } else {
    m = old; // Black 等
  }
  m.name = name;
  MATS[name] = m;
  return m;
}

// ======================================================= 环境（地面 / 砖墙）
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82, metalness: 0, color: 0xb8a898 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10),
  new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9, color: 0xaa9a90 }));
wall.position.set(0, 5, 4.2); wall.rotation.y = Math.PI; wall.receiveShadow = true; scene.add(wall);

// ======================================================= 图像基照明（自建 HDR 环境）
const pmrem = new THREE.PMREMGenerator(renderer);
function buildEnv(cfg) {
  const es = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(...cfg.room), side: THREE.BackSide }));
  room.position.y = 5; es.add(room);
  for (const p of cfg.panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...p.c), side: THREE.DoubleSide }));
    m.position.set(...p.pos); m.lookAt(0, 1.5, 0); es.add(m);
  }
  const tex = pmrem.fromScene(es, 0.03).texture;
  es.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return tex;
}
const ENVS = {
  warm: buildEnv({ room: [0.035, 0.022, 0.014], panels: [
    { pos: [8, 6, -6], w: 6, h: 4, c: [6.0, 3.4, 1.6] },
    { pos: [-9, 4, 3], w: 3, h: 5, c: [0.5, 0.6, 1.0] },
    { pos: [0, 11, 0], w: 8, h: 8, c: [0.5, 0.35, 0.22] },
    { pos: [4, 2, -9], w: 10, h: 1, c: [1.6, 0.9, 0.4] }] }),
  night: buildEnv({ room: [0.01, 0.008, 0.007], panels: [
    { pos: [3, 3, -7], w: 0.8, h: 0.8, c: [14, 8, 3.5] },
    { pos: [-6, 3, -7], w: 0.8, h: 0.8, c: [14, 8, 3.5] },
    { pos: [-8, 7, 5], w: 3, h: 4, c: [0.25, 0.35, 0.8] }] }),
  gallery: buildEnv({ room: [0.32, 0.30, 0.28], panels: [
    { pos: [0, 11.5, 0], w: 14, h: 10, c: [3.2, 3.1, 3.0] },
    { pos: [10, 5, -4], w: 6, h: 6, c: [2.0, 2.0, 2.1] },
    { pos: [-10, 5, 2], w: 6, h: 6, c: [1.2, 1.15, 1.1] }] }),
};

// ======================================================= 灯光
const hemi = new THREE.HemisphereLight(0xffd6aa, 0x26170d, 0.35); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffb27a, 3.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 3;
key.target.position.copy(B(-1.2, -0.3, 1.0));
scene.add(key, key.target);
const rim = new THREE.SpotLight(0x7f9cff, 60, 22, 0.55, 0.7, 1.5);
rim.position.copy(B(-4.5, -4.0, 5.5)); rim.target.position.copy(B(-1.2, 0, 1.2));
rim.castShadow = true; rim.shadow.mapSize.set(1024, 1024); rim.shadow.bias = -0.0005; rim.shadow.normalBias = 0.02;
scene.add(rim, rim.target);
const LAMP_POS = [B(1.95, 1.42, 2.22), B(-3.95, 1.42, 2.22)];
const lamps = LAMP_POS.map(p => { const l = new THREE.PointLight(0xffa64d, 14, 9, 2); l.position.copy(p); scene.add(l); return l; });
lamps[0].castShadow = true; lamps[0].shadow.mapSize.set(512, 512); lamps[0].shadow.bias = -0.002;
const fireLight = new THREE.PointLight(0xff6a20, 10, 6, 2);
fireLight.position.copy(B(-1.90, -1.50, 0.45)); scene.add(fireLight);

function setKeyAngle(deg) {
  const a = THREE.MathUtils.degToRad(deg), t = key.target.position;
  const h = PRESETS[S.preset].keyH;
  key.position.set(t.x + Math.sin(a) * 8, h, t.z - Math.cos(a) * 8);
}

const PRESETS = {
  dusk:    { exposure: 1.0,  env: 'warm',    envI: 1.0, key: [0xffb27a, 3.4], keyH: 5.5, hemi: [0xffd6aa, 0x26170d, 0.30], rim: [0x7f9cff, 35], lamp: 11, glow: 8,  fire: 10, fog: [0x1c120b, 0.030], bg: 0x120c08, bloom: 0.45, steam: 0.55, smoke: 0.22 },
  gas:     { exposure: 1.1,  env: 'night',   envI: 0.8, key: [0x9fb2ff, 0.45], keyH: 9,  hemi: [0x8090c0, 0x120a06, 0.08], rim: [0x5a78ff, 30], lamp: 16, glow: 7, fire: 16, fog: [0x0a0806, 0.045], bg: 0x060403, bloom: 0.6, steam: 0.32, smoke: 0.10 },
  gallery: { exposure: 0.95, env: 'gallery', envI: 1.0, key: [0xfff4e6, 4.2], keyH: 9,  hemi: [0xf2f0ff, 0x3a3028, 0.55], rim: [0xffffff, 25], lamp: 3,  glow: 2,  fire: 4,  fog: [0x2c2620, 0.014], bg: 0x2c2620, bloom: 0.22, steam: 0.95, smoke: 0.40 },
};

// ======================================================= 后期：GTAO → Bloom → 色调映射 → 复古胶片
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 16, 16);
gtao.output = GTAOPass.OUTPUT.Default;
gtao.blendIntensity = 1.0;
gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.0, thickness: 1.0, scale: 1.0, samples: 16, distanceFallOff: 1.0 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(16, 16), 0.45, 0.55, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const retro = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmt: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uAmt; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec2 off = d * r2 * 0.012 * uAmt;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(l * 1.08, l * 0.96, l * 0.80), 0.16 * uAmt);         // 轻微棕褐
      col = mix(col, col * vec3(1.03, 1.0, 0.94), uAmt);                         // 暖调
      col *= 1.0 - uAmt * 0.55 * smoothstep(0.10, 0.65, r2 * 1.6);               // 暗角
      float g = hash(vUv * vec2(1931.0, 1373.0) + fract(uTime * 7.13)) - 0.5;
      col += g * 0.045 * uAmt;                                                   // 颗粒
      float flick = 1.0 + (hash(vec2(floor(uTime * 24.0), 3.1)) - 0.5) * 0.02 * uAmt;
      gl_FragColor = vec4(col * flick, 1.0);
    }`,
});
composer.addPass(retro);

// ======================================================= 蒸汽 / 烟雾粒子
class Puffs {
  constructor(max, color, blending = THREE.NormalBlending) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.age = new Float32Array(max).fill(1); this.life = new Float32Array(max).fill(1);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.a0 = new Float32Array(max);
    this.rot = new Float32Array(max); this.rs = new Float32Array(max);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    this.uColor = { value: new THREE.Color(color) };
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: puffTex }, uColor: this.uColor, uScale: PX_SCALE, uLevel: { value: 1 } },
      vertexShader: /* glsl */`
        attribute float aSize, aAlpha, aRot; uniform float uScale; varying float vA, vR;
        void main(){
          if (!(aAlpha > 0.001) || !(aSize > 0.0)) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vR = 0.0; return;
          }
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = min(aSize * uScale / max(0.25, -mv.z), 512.0);
          vA = clamp(aAlpha, 0.0, 1.0); vR = aRot;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uTex; uniform vec3 uColor; uniform float uLevel; varying float vA, vR;
        void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR);
          p = mat2(c, -s, s, c) * p + 0.5; float a = texture2D(uTex, p).a * vA;
          if (!(a >= 0.003)) discard; gl_FragColor = vec4(uColor * uLevel, clamp(a, 0.0, 1.0)); }`,
      transparent: true, depthWrite: false, blending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 10;
    scene.add(this.points);
  }
  emit(p, v, spread, life, s0, s1, a0 = 1) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    this.pos[i * 3] = p.x + rnd(-spread, spread) * 0.3; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z + rnd(-spread, spread) * 0.3;
    this.vel[i * 3] = v.x + rnd(-spread, spread); this.vel[i * 3 + 1] = v.y + rnd(-spread, spread) * 0.5; this.vel[i * 3 + 2] = v.z + rnd(-spread, spread);
    this.age[i] = 0; this.life[i] = life * rnd(0.75, 1.25);
    this.s0[i] = s0; this.s1[i] = s1 * rnd(0.8, 1.2); this.a0[i] = a0;
    this.rot[i] = rnd(0, TAU); this.rs[i] = rnd(-0.8, 0.8);
  }
  update(dt, buoy = 0.5, drag = 0.9) {
    const k = Math.pow(drag, dt * 2);
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] >= this.life[i]) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      const t = Math.min(1, Math.max(0, this.age[i] / this.life[i]));
      this.vel[i * 3] = this.vel[i * 3] * k + 0.12 * dt; // 微风
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * k + buoy * dt;
      this.vel[i * 3 + 2] *= k;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t);
      this.alpha[i] = this.a0[i] * Math.min(1, t * 8) * Math.pow(Math.max(0, 1 - t), 1.6);
      this.rot[i] += this.rs[i] * dt;
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = a.aRot.needsUpdate = true;
  }
}
const PX_SCALE = { value: 500 };
const smoke = new Puffs(260, 0x5a5550);
const steam = new Puffs(420, 0xf4f0ea);
const EMIT = {
  chimney: B(-2.70, -2.30, 4.62),
  valve: B(-2.38, -2.20, 3.08),
  cockFront: B(-2.35, 0.20, 0.84),
  cockRear: B(-3.05, 0.20, 0.84),
  gland: B(-1.98, 0, 1.30),
};

// ======================================================= 加载 Blender 模型
const parts = {};
function onModel(gltf) {
  const root = gltf.scene;
  root.traverse(o => {
    if (!o.isMesh) return;
    o.material = upgradeMaterial(o.material);
    const glassy = o.material.name === 'Glass' || o.material.name === 'LampGlow';
    o.castShadow = !glassy; o.receiveShadow = true;
  });
  scene.add(root);
  for (const n of ['Crankshaft', 'ConRod', 'Crosshead', 'Governor', 'GaugeNeedle']) parts[n] = root.getObjectByName(n);
  applyPreset('dusk');
  $('#loadmsg').textContent = '起 动 ！';
  if (STILL) { $('#loader').remove(); S.rpm = S.targetRpm; for (let i = 0; i < 240; i++) simulate(1 / 60); }
  else setTimeout(() => $('#loader').classList.add('done'), 350);
  const off = new URLSearchParams(location.search).get('off') || '';   // 调试：?still&off=bloom,rim,steam,ao,lamps
  if (off.includes('bloom')) bloom.enabled = false;
  if (off.includes('rim')) rim.visible = false;
  if (off.includes('steam')) { steam.points.visible = smoke.points.visible = false; }
  if (off.includes('ao')) gtao.enabled = false;
  if (off.includes('lamps')) lamps.forEach(l => l.visible = false);
  if (off.includes('key')) key.visible = false;
  const qp = new URLSearchParams(location.search);
  if (qp.get('preset')) applyPreset(qp.get('preset'));
  if (qp.get('view')) { const v = VIEWS[qp.get('view')]; camera.position.copy(v.pos); controls.target.copy(v.tgt); }
  perfProbe.ready = true;
  if (STILL) tick();
}
function loadModel() {
  const loader = new GLTFLoader();
  const fail = e => { console.error(e); $('#loadmsg').textContent = '模型加载失败：' + (e.message || e); };
  if (window.STEAM_ENGINE_GLB_B64) {
    const bin = atob(window.STEAM_ENGINE_GLB_B64), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    loader.parse(buf.buffer, '', onModel, fail);
  } else {
    loader.load('model/steam_engine.glb', onModel, undefined, fail);
  }
}

// ======================================================= 预设 / UI
function applyPreset(name) {
  const p = PRESETS[name]; S.preset = name;
  scene.environment = ENVS[p.env]; scene.environmentIntensity = p.envI;
  key.color.set(p.key[0]); key.intensity = p.key[1];
  hemi.color.set(p.hemi[0]); hemi.groundColor.set(p.hemi[1]); hemi.intensity = p.hemi[2];
  rim.color.set(p.rim[0]); rim.intensity = p.rim[1];
  scene.fog.color.set(p.fog[0]); scene.fog.density = p.fog[1];
  scene.background.set(p.bg);
  steam.mat.uniforms.uLevel.value = p.steam; smoke.mat.uniforms.uLevel.value = p.smoke;
  setKeyAngle(+$('#keyang').value);
  setRange('exposure', p.exposure); setRange('bloom', p.bloom);
  document.querySelectorAll('#presets .btn').forEach(b => b.classList.toggle('on', b.dataset.p === name));
}
function setRange(id, v) { const el = $('#' + id); el.value = v; el.dispatchEvent(new Event('input')); }

$('#exposure').addEventListener('input', e => { renderer.toneMappingExposure = +e.target.value; $('#o-exposure').textContent = (+e.target.value).toFixed(2); });
$('#bloom').addEventListener('input', e => { bloom.strength = +e.target.value; $('#o-bloom').textContent = (+e.target.value).toFixed(2); });
$('#keyang').addEventListener('input', e => { setKeyAngle(+e.target.value); $('#o-keyang').textContent = e.target.value + '°'; });
$('#throttle').addEventListener('input', e => { S.targetRpm = +e.target.value; $('#o-throttle').textContent = e.target.value + ' rpm'; });
$('#patina').addEventListener('input', e => { S.patina = patinaU.value = +e.target.value; $('#o-patina').textContent = Math.round(S.patina * 100) + '%'; });
$('#sw-steam').addEventListener('change', e => S.steam = e.target.checked);
$('#sw-ao').addEventListener('change', e => gtao.enabled = e.target.checked);
$('#sw-shadow').addEventListener('change', e => { key.castShadow = rim.castShadow = lamps[0].castShadow = e.target.checked; });
$('#sw-film').addEventListener('change', e => { S.film = e.target.checked; retro.uniforms.uAmt.value = S.film ? 1 : 0; });
$('#sw-orbit').addEventListener('change', e => controls.autoRotate = e.target.checked);
$('#startstop').addEventListener('click', e => { S.running = !S.running; e.currentTarget.classList.toggle('off', !S.running); });
$('#presets').addEventListener('click', e => { const b = e.target.closest('.btn'); if (b) applyPreset(b.dataset.p); });
$('#swatches').addEventListener('click', e => {
  const b = e.target.closest('.swatch'); if (!b) return;
  document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s === b));
  $('#swatch-name').textContent = b.dataset.n;
  if (MATS.PaintGreen) MATS.PaintGreen.color.set(b.dataset.c);
});
$('#toggle-panel').addEventListener('click', () => $('#app').classList.toggle('collapsed'));

// 视角动画
const VIEWS = {
  hero:   { pos: B(4.6, 6.6, 3.1),   tgt: B(-1.2, -0.3, 1.35) },
  fly:    { pos: B(2.3, 3.4, 1.8),   tgt: B(0.0, 0.5, 1.25) },
  cyl:    { pos: B(-0.9, 2.9, 2.3),  tgt: B(-2.6, 0.0, 1.35) },
  gov:    { pos: B(-2.9, 1.9, 2.7),  tgt: B(-1.55, -0.32, 1.85) },
  boiler: { pos: B(-6.2, 1.6, 2.9),  tgt: B(-2.7, -1.9, 1.9) },
};
let tween = null;
$('#views').addEventListener('click', e => {
  const b = e.target.closest('.btn'); if (!b) return;
  document.querySelectorAll('#views .btn').forEach(x => x.classList.toggle('on', x === b));
  const v = VIEWS[b.dataset.v];
  tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: v.pos, t1: v.tgt };
});
controls.addEventListener('start', () => { tween = null; });

// ======================================================= 尺寸
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const pr = renderer.getPixelRatio();
  camera.aspect = w / h;
  // 画面窄（手机竖着）时放宽视角，免得飞轮和锅炉被切掉
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) * Math.min(1.7, Math.max(1, 1.05 / camera.aspect))));
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pr); composer.setSize(w, h);
  PX_SCALE.value = (h * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
phoneSheet({ stage: '#stage', panel: '#panel', top: '.cartouche', name: '控制台', mid: .4 });
new ResizeObserver(resize).observe(stage);
resize();

// 性能自适应：预热后若帧率过低则关闭 GTAO 并降低分辨率
const perfProbe = { ready: false, warmup: 0, start: 0, frames: 0, done: false };
function probe() {
  if (perfProbe.done || !perfProbe.ready || STILL) return;
  if (perfProbe.warmup < 15) { perfProbe.warmup++; if (perfProbe.warmup === 15) perfProbe.start = performance.now(); return; }
  perfProbe.frames++;
  const el = performance.now() - perfProbe.start;
  if (el > 3000) {
    perfProbe.done = true;
    const fps = perfProbe.frames / (el / 1000);
    if (fps < 28) {
      gtao.enabled = false; $('#sw-ao').checked = false;
      renderer.setPixelRatio(Math.min(1, devicePixelRatio)); resize();
      console.info('[steam] low fps', fps.toFixed(1), '→ AO off, pixelRatio 1');
    }
  }
}

// ======================================================= 主循环
const dialRpm = $('#dial-rpm'), dialPsi = $('#dial-psi');
function paintDial(cv, v, o) {
  const dpr = Math.min(devicePixelRatio, 2), size = cv.clientWidth;
  if (!size) return;
  if (cv.width !== Math.round(size * dpr)) { cv.width = cv.height = Math.round(size * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawDial(c, size, v, { ...o, bezel: true, needle: true, glare: true, stains: 0 });
}
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clock = new THREE.Clock();
let time = 0, frame = 0, lastHalf = 0, smokeAcc = 0, steamAcc = 0;
const vTmp = new THREE.Vector3();

function simulate(dt) {
  // 转速惯性：飞轮储能
  const target = S.running ? S.targetRpm : 0;
  S.rpm += (target - S.rpm) * (1 - Math.exp(-dt * (S.running ? 0.6 : 0.35)));
  if (Math.abs(S.rpm) < 0.05 && !S.running) S.rpm = 0;
  const omega = S.rpm * TAU / 60;
  S.theta += omega * dt;

  // 汽压：运转时消耗，停机时憋压，超过 150 psi 安全阀起跳
  const pTarget = S.running ? 128 - S.rpm * 0.42 : 172;
  S.pressure += (pTarget - S.pressure) * dt * 0.12 + Math.sin(time * 1.7) * 0.05;
  if (S.pressure > 150 && S.valveOpen <= 0) S.valveOpen = 2.8;
  if (S.valveOpen > 0) { S.valveOpen -= dt; S.pressure -= dt * 9; }
  S.pressure = Math.max(0, S.pressure);

  // 机构运动学（曲柄-连杆-十字头）
  if (parts.Crankshaft) {
    const th = S.theta, px = R * Math.cos(th), py = R * Math.sin(th);
    const xc = px - Math.sqrt(L * L - py * py);
    parts.Crankshaft.rotation.z = th;
    parts.Crosshead.position.x = xc;
    parts.ConRod.position.x = xc;
    parts.ConRod.rotation.z = Math.atan2(py, px - xc);
    parts.Governor.rotation.y -= omega * 1.6 * dt;
    const jitter = (Math.sin(time * 23) + Math.sin(time * 31)) * 0.4 * (S.rpm > 1 ? 1 : 0.15);
    parts.GaugeNeedle.rotation.z = THREE.MathUtils.degToRad(-135 + 270 * (S.pressure + jitter) / 200);
  }

  // 蒸汽与烟
  const half = Math.floor(S.theta / Math.PI);
  if (S.steam) {
    smokeAcc += dt * (10 + S.rpm * 0.18);
    while (smokeAcc > 1) { smokeAcc -= 1; smoke.emit(EMIT.chimney, vTmp.set(0.05, 1.0 + S.rpm * 0.008, 0), 0.18, 6.0, 0.35, 2.6, 0.9); }
    if (half !== lastHalf && S.rpm > 3) {
      const at = (half % 2 === 0) ? EMIT.cockFront : EMIT.cockRear;
      const n = 6 + Math.round(S.rpm / 8);
      for (let i = 0; i < n; i++) steam.emit(at, vTmp.set(rnd(-0.3, 0.3), -0.05, -1.5), 0.25, 1.3, 0.04, 0.5, 0.55);
    }
    steamAcc += dt * (S.rpm > 1 ? 2.5 : 0.8);
    while (steamAcc > 1) { steamAcc -= 1; steam.emit(EMIT.gland, vTmp.set(0.05, 0.25, -0.1), 0.06, 2.2, 0.04, 0.35, 0.25); }
    if (S.valveOpen > 0) for (let i = 0; i < 2; i++) steam.emit(EMIT.valve, vTmp.set(0, 3.2, 0), 0.35, 2.2, 0.06, 1.3, 0.85);
  }
  lastHalf = half;
  smoke.update(dt, 0.25, 0.82);
  steam.update(dt, 0.55, 0.55);

  // 光源呼吸：煤气灯与炉火闪烁
  const p = PRESETS[S.preset];
  const fl = 0.85 + 0.15 * Math.sin(time * 9.1) * Math.sin(time * 5.3 + 1.2) + rnd(-0.05, 0.05);
  fireLight.intensity = p.fire * fl;
  if (MATS.Fire) MATS.Fire.emissiveIntensity = 5 * fl;
  lamps.forEach((l, i) => l.intensity = p.lamp * (0.96 + 0.04 * Math.sin(time * (7 + i * 2.3))));
  if (MATS.LampGlow) MATS.LampGlow.emissiveIntensity = p.glow;
}

function tick() {
  if (!STILL) requestAnimationFrame(tick);
  const dt = STILL ? 0 : Math.min(clock.getDelta(), 0.05);
  time += dt; frame++;
  simulate(dt);
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 1.8); const k = ease(tween.t);
    camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) tween = null;
  }
  controls.update();
  retro.uniforms.uTime.value = time;
  composer.render();
  probe();
  if (frame % 2 === 0 || STILL) {
    paintDial(dialRpm, S.rpm, DIAL_RPM);
    paintDial(dialPsi, S.pressure, DIAL_PSI);
    $('#ro-rpm').textContent = String(Math.round(S.rpm)).padStart(3, '0');
    $('#ro-psi').textContent = String(Math.round(S.pressure)).padStart(3, '0');
    $('#ro-hp').textContent = (S.rpm * S.pressure * 0.0021).toFixed(1).padStart(4, '0');
  }
}

// 截图用：snap('fly', 0.25) 切到飞轮视角，往前走 0.25 秒，画一帧
function snap(view, sec = 0) {
  if (view) { camera.position.copy(VIEWS[view].pos); controls.target.copy(VIEWS[view].tgt); }
  for (let t = sec; t > 1e-6; t -= 1 / 60) { const d = Math.min(t, 1 / 60); time += d; simulate(d); }
  tick();
}

window.__steam = { S, scene, camera, controls, parts, renderer, VIEWS, snap, applyPreset };
loadModel();
if (!STILL) tick();
