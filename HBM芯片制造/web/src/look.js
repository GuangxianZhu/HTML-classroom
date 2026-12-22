// 光和材质：影棚环境、按材质名换成更细的材质、背景渐变。
import * as THREE from 'three';

// ---------------------------------------------------------------- 影棚：黑房间里挂几块柔光箱
export function studioEnv(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float u = p.y * .5 + .5; vec3 c = mix(vec3(.035,.04,.05), vec3(.30,.34,.40), smoothstep(.35,1.,u)); gl_FragColor = vec4(c,1.); }',
  })));
  const card = (w, h, pos, color, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  card(9, 5, [-7, 9, 6], '#fff4e6', 9);        // 主灯，偏暖
  card(14, 1.6, [2, 7, -11], '#dbe9ff', 11);   // 背后一条长灯，勾边
  card(2.2, 9, [12, 3, 1], '#cfe2ff', 5);      // 右侧冷色条
  card(1.4, 8, [-12, 2, -3], '#ffffff', 5);
  card(7, 7, [1, 14, 1], '#ffffff', 1.8);      // 顶上大柔光
  card(15, 6, [-3, 11, -9], '#e6eeff', 1.0);   // 斜后方，给平放的芯片一片高光
  card(12, 6, [4, 3, 13], '#ffe9d2', 1.7);     // 正面补光，照亮切面
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.012).texture;
  pm.dispose(); return t;
}

export function gradient(inner, outer, cy = 0.42) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const r = g.createRadialGradient(128, 256 * cy, 8, 128, 256 * cy, 200); r.addColorStop(0, inner); r.addColorStop(1, outer);
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const im = g.getImageData(0, 0, 256, 256);          // 抖一点噪点，避免色带
  for (let i = 0; i < im.data.length; i += 4) { const n = ((i * 7919 % 1009) / 1009 - 0.5) * 3; for (let k = 0; k < 3; k++) im.data[i + k] += n; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- 着色器小改动
const NOISE = `
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// grain：细颗粒（模封料、砂轮）；brush：拉丝；rainbow：晶圆表面的衍射彩光。freq 按模型大小给
export function dress(m, { grain = 0, brush = 0, rainbow = 0, freq = 1 }) {
  if (!grain && !brush && !rainbow) return m;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;\n#ifdef USE_INSTANCING\nvOP = (instanceMatrix * vec4(position,1.)).xyz;\n#endif\nvOP *= vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));');
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;' + NOISE);
    if (grain) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 q = vOP * ${(freq).toFixed(4)}; float near = 1. - smoothstep(.25, .9, length(fwidth(q)));   // 离远了颗粒比像素还小，淡掉
        normal = normalize(normal + near * ${grain.toFixed(3)} * (vec3(n3(q), n3(q + 31.), n3(q + 67.)) - .5)); diffuseColor.rgb *= 1. + near * .2 * (n3(q * .5) - .5); }`);
    if (brush) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { vec3 q = vOP * ${(freq).toFixed(4)}; roughnessFactor = clamp(roughnessFactor + ${brush.toFixed(3)} * (n3(q * vec3(.06, 1.6, 1.6)) - .5), .05, 1.); }`);
    if (rainbow) f = f.replace('#include <opaque_fragment>', `
      { vec3 vd = normalize(vViewPosition); vec3 tx = normalize((viewMatrix * vec4(1.,0.,.25,0.)).xyz), tz = normalize((viewMatrix * vec4(-.25,0.,1.,0.)).xyz);
        vec3 r = reflect(-vd, normal); float u = dot(r, tx) * 1.7 + dot(r, tz) * 1.1; vec3 c = .5 + .5 * cos(6.28318 * (u + vec3(0., .33, .67)));
        float e = smoothstep(.05, .9, .5 + .5 * sin(u * 5.1 + dot(r, tz) * 3.)); outgoingLight += c * c * e * ${rainbow.toFixed(3)}; }
      #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => [grain, brush, rainbow, freq].join();
  return m;
}

// Blender 里的材质名 → 网页里的质感
const LOOK = {
  mask: { color: '#0c3b2a', roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18, grain: 0.05 },
  trace: { color: '#12523a', roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.18 },
  subst: { color: '#0f4531', roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.25 },
  epoxy: { color: '#1b1c20', roughness: 0.55, grain: 0.16 }, epoxy_cut: { color: '#35363c', roughness: 0.8, grain: 0.34 },
  gold: { color: '#f2bd62', roughness: 0.24, metalness: 1 }, copper: { color: '#f08a54', roughness: 0.34, metalness: 0.78 },
  solder: { color: '#d3d5d6', roughness: 0.27, metalness: 1 }, nickel: { color: '#a9adb5', roughness: 0.3, metalness: 1, brush: 0.08 },
  silicon: { color: '#525c6d', roughness: 0.3, metalness: 0.7 }, interposer: { color: '#36405a', roughness: 0.16, metalness: 0.8, rainbow: 0.08 },
  bank: { color: '#4a566e', roughness: 0.24, metalness: 0.8, rainbow: 0.16 }, periph: { color: '#8a744d', roughness: 0.34, metalness: 0.75 },
  wafer: { color: '#4a5160', roughness: 0.1, metalness: 0.9, rainbow: 0.06 }, wafer_die: { color: '#46546f', roughness: 0.2, metalness: 0.85, rainbow: 0.2 },
  alu: { color: '#b9bcc2', roughness: 0.36, metalness: 1, brush: 0.1 }, alu_dark: { color: '#3b4048', roughness: 0.46, metalness: 0.8 },
  steel: { color: '#a3a7ad', roughness: 0.2, metalness: 1, brush: 0.07 }, white: { color: '#a9aeb4', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 },
  black: { color: '#15171a', roughness: 0.45, metalness: 0.2 }, pvdf: { color: '#c9c5b6', roughness: 0.5, clearcoat: 0.2 },
  grit: { color: '#6b6760', roughness: 0.85, metalness: 0.3, grain: 0.7 }, ceramic_w: { color: '#bdbdb6', roughness: 0.38 },
  quartz: { color: '#dfeaf2', roughness: 0.06, transparent: true, opacity: 0.28, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false },
  glass: { color: '#bfdcdf', roughness: 0.05, transparent: true, opacity: 0.45, clearcoat: 1 },
  liquid: { color: '#1f74c4', roughness: 0.05, transparent: true, opacity: 0.42, clearcoat: 1, depthWrite: false },
  heater: { color: '#e8672b', roughness: 0.5, emissive: '#ff4a10', emissiveIntensity: 0.9 },
  dram: { color: '#5b6577', roughness: 0.3, metalness: 0.55, grain: 0.04 }, dram2: { color: '#454d5c', roughness: 0.3, metalness: 0.55, grain: 0.04 },
  base: { color: '#285a94', roughness: 0.3, metalness: 0.5 }, plate: { color: '#7f8ba0', roughness: 0.35, metalness: 0.75 },
  cap: { color: '#c3c7cd', roughness: 0.26, metalness: 0.75 }, oxide: { color: '#aab8c9', roughness: 0.4, transparent: true, opacity: 0.92 },
  wordline: { color: '#2fa889', roughness: 0.3, metalness: 0.65 }, bitline: { color: '#8d63b8', roughness: 0.3, metalness: 0.65 },
  si_cell: { color: '#6b7689', roughness: 0.42, metalness: 0.25, grain: 0.05 },
};
const cache = new Map();
export function relook(src, freq) {
  const name = src.name, key = name + '|' + freq;
  if (cache.has(key)) return cache.get(key);
  const { grain, brush, rainbow, ...o } = LOOK[name] || {};
  const m = new THREE.MeshPhysicalMaterial({ color: src.color, metalness: src.metalness, roughness: src.roughness, ...o });
  m.name = name; dress(m, { grain, brush, rainbow, freq }); m.userData.shared = true;
  cache.set(key, m); return m;
}
export function named(name, freq = 1, extra) {                      // 现场搭的模型也用同一套质感
  const m = relook({ name, color: new THREE.Color('#888'), metalness: 0, roughness: 0.5 }, freq);
  if (!extra) return m;
  const { grain, brush, rainbow } = LOOK[name] || {};
  const c = m.clone(); c.userData = {}; dress(c, { grain, brush, rainbow, freq }); c.setValues(extra); return c;
}
