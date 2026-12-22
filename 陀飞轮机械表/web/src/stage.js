import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {SPEC, spring} from './core.js';
const V3 = THREE.Vector3, C = (r, g, b) => new THREE.Color(r, g, b);
// 按 Blender 材质名：颜色（线性）、粗糙度、磨痕方式、网格线颜色、线条亮度
const steel = '#9fdcff', gold = '#ffc062';
const MAT = {
  Perlage: [C(.25, .26, .295), .30, 'perl', '#5f93b8', .5], PerlageFloor: [C(.13, .13, .15), .32, 'perl', '#4a7696', .35], Geneva: [C(.50, .505, .53), .24, 'geneva', steel, .95],
  PolishedBevel: [C(.84, .84, .87), .07, '', steel, .8], PolishedSteel: [C(.72, .73, .77), .10, '', steel, .8], BrushedSteel: [C(.64, .65, .69), .24, 'circ', '#8cc4e6', .7],
  GiltWheel: [C(.95, .62, .26), .24, 'circ', gold, 1], GiltPolish: [C(.98, .68, .31), .12, '', gold, .9], RoseGold: [C(.95, .54, .36), .12, '', '#ff9a72', 1], RoseGoldGrain: [C(.93, .53, .35), .23, 'circ', '#ff9a72', 1],
  Sunray: [C(.54, .55, .585), .24, 'sun', steel, .9], BluedSteel: [C(.026, .078, .40), .14, '', '#5b8dff', 1.25], BluedSpring: [C(.07, .24, 1), .3, '', '#5b8dff', 1.25],
  DarkSteel: [C(.10, .10, .115), .3, '', '#54809c', .4], Ruthenium: [C(.19, .195, .22), .27, 'circ', '#7fb4d0', .7], Ruby: [C(.75, .01, .06), .06, 'ruby', '#ff4d72', 1.5],
};
const BG = [.030, .033, .039]; // 背景（线性），和台面远处同色
const GRAIN = {circ: 1, sun: 2, perl: 3, geneva: 4, ruby: 5};
export const U = {ao: {value: 1}, res: {value: new THREE.Vector2(1, 1)}, wire: {value: 1}, focus: {value: 60}};

function solidMat(key) {
  const [color, roughness, mode] = MAT[key], g = GRAIN[mode] || 0;
  const m = new THREE.MeshStandardMaterial({color, roughness, metalness: g === 5 ? .1 : 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
  if (g === 5) { m.emissive = C(.5, 0, .025); m.emissiveIntensity = .2; m.metalness = .7; }
  m.customProgramCacheKey = () => 'g' + g;
  m.onBeforeCompile = s => {
    s.uniforms.uAO = U.ao;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAO; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao; vOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vAO; varying vec3 vOP; varying vec3 vON; uniform float uAO; uniform mat3 normalMatrix;
      float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
      float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
      vec3 gT = vec3(0.), gG = vec3(0.); float gLine = 0., gTilt = 0.;
      // 每种打磨只需要一个量：磨痕方向 g。高光总是垂直于磨痕散开
      void grain(vec3 N){
        vec3 g = vec3(0.); float line = 0., freq = 28.;
        #if ${g} == 1
          float r = length(vOP.xy); g = vec3(-vOP.y, vOP.x, 0.) / max(r, 1e-4); line = r + vOP.z * 1.7;
        #elif ${g} == 2
          float r = length(vOP.xy); g = vec3(vOP.xy / max(r, 1e-4), 0.); line = atan(vOP.y, vOP.x) * 2.2;
        #elif ${g} == 3
          vec2 q = vOP.xy / 1.05, f = fract(q), l = vec2(0.); bool hit = false;
          for (int j = 1; j >= -1; j--) for (int i = 1; i >= -1; i--) { vec2 d = f - vec2(float(i), float(j)); if (!hit && dot(d, d) < .5476) { l = d; hit = true; } }
          float r = length(l); g = vec3(-l.y, l.x, 0.) / max(r, 1e-4); line = r * .8; gTilt = r * .10;
        #elif ${g} == 4
          float ca = cos(.6), sa = sin(.6); vec2 p = vec2(ca * vOP.x + sa * vOP.y, -sa * vOP.x + ca * vOP.y);
          float f = fract(p.x / 1.05), k = 3.0 * (f - .30); vec2 l = normalize(vec2(1., k));
          g = vec3(ca * l.x - sa * l.y, sa * l.x + ca * l.y, 0.); line = p.y - f * f; gTilt = (f - .5) * .10;
        #endif
        vec3 gv = normalize(normalMatrix * g); gT = normalize(cross(gv, N)); gG = gv;
        float w = fwidth(line) * freq; gLine = (n1(line * freq) + .5 * n1(line * freq * 2.7) - .75) * (1. - smoothstep(.35, 1.2, w));
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if ${g} > 0 && ${g} < 5
          grain(normal); normal = normalize(normal + gT * (gTilt + gLine * .05));
        #endif`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if ${g} > 0 && ${g} < 5
          vec3 acc = vec3(0.); float ws = 0.;
          for (int i = -2; i <= 2; i++) { float t = float(i), wgt = exp(-t * t * .28); acc += wgt * getIBLRadiance(geometryViewDir, normalize(normal + gT * t * .21), material.roughness * .8); ws += wgt; }
          radiance = acc / ws;
          // 磨痕反光：灯随镜头走，所以在视图空间里是固定的两盏。磨痕和半角向量垂直的地方亮，平行的地方暗
          vec3 H1 = normalize(normalize(vec3(-.62, .62, .50)) + geometryViewDir), H2 = normalize(normalize(vec3(.86, .10, .42)) + geometryViewDir);
          float a1 = dot(gG, H1), a2 = dot(gG, H2), sh = pow(1. - a1 * a1, 9.) + .55 * pow(1. - a2 * a2, 14.);
          radiance *= mix(.50, 1.34, clamp(sh, 0., 1.25));
        #endif`)
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <aomap_fragment>', `float occ = mix(1., vAO, uAO), lit = mix(.46, 1., getShadowMask());
        reflectedLight.indirectDiffuse *= occ * lit; reflectedLight.indirectSpecular *= mix(occ, 1., .22) * lit; reflectedLight.directSpecular *= occ;`);
  };
  return m;
}
const fillMat = key => new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(MAT[key][3])}}, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
  vertexShader: 'varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform vec3 c; varying vec3 n, v; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(vec3(.004, .007, .012) + c * (.012 + .20 * f * f * f), 1.);\n#include <colorspace_fragment>\n}'});
const lineMat = (key, xray) => new THREE.ShaderMaterial({uniforms: {c: {value: new THREE.Color(MAT[key][3])}, k: {value: MAT[key][4] * (xray ? .12 : 1)}, w: U.wire, fo: U.focus}, transparent: true, depthWrite: false, depthTest: !xray, blending: THREE.AdditiveBlending,
  vertexShader: 'varying float d; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform vec3 c; uniform float k, w, fo; varying float d; void main(){ float fog = clamp(1.45 - .55 * d / fo, .25, 1.15); gl_FragColor = vec4(c, k * w * fog);\n#include <colorspace_fragment>\n}'});

// 三角网 -> 线段：去重，并去掉矩形面片中间那条对角线，留下干净的四边网
function wireIndex(geo) {
  const P = geo.attributes.position.array, I = geo.index.array, nT = I.length / 3, id = new Uint32Array(P.length / 3), map = new Map(), rep = [];
  for (let i = 0; i < id.length; i++) {
    const k = (Math.round(P[i * 3] * 4000) + 131072) * 68719476736 + (Math.round(P[i * 3 + 1] * 4000) + 131072) * 262144 + Math.round(P[i * 3 + 2] * 4000) + 131072;
    let v = map.get(k); if (v === undefined) { v = rep.length; map.set(k, v); rep.push(i); } id[i] = v;
  }
  const N = rep.length, keys = new Float64Array(nT * 3), nr = new Float32Array(nT * 3); let n = 0;
  for (let t = 0; t < nT; t++) {
    const q = [id[I[t * 3]], id[I[t * 3 + 1]], id[I[t * 3 + 2]]], [a, b, c] = q.map(v => rep[v] * 3);
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; nr[t * 3] = x / l; nr[t * 3 + 1] = y / l; nr[t * 3 + 2] = z / l;
    for (let e = 0; e < 3; e++) { const s = q[e], r = q[(e + 1) % 3]; if (s !== r) keys[n++] = (Math.min(s, r) * N + Math.max(s, r)) * nT + t; }
  }
  const K = keys.subarray(0, n).sort(), out = [];
  const corner = (t, a, b) => { // 边 ab 对面那个角的余弦
    let o = -1; for (let e = 0; e < 3; e++) { const v = id[I[t * 3 + e]]; if (v !== a && v !== b) o = v; } if (o < 0) return 1;
    const p = rep[o] * 3, q = rep[a] * 3, r = rep[b] * 3; let d = 0, m = 0, n = 0;
    for (let i = 0; i < 3; i++) { const x = P[q + i] - P[p + i], y = P[r + i] - P[p + i]; d += x * y; m += x * x; n += y * y; } return d / Math.sqrt(m * n || 1);
  };
  for (let i = 0; i < n;) {
    const e = Math.floor(K[i] / nT); let j = i + 1; while (j < n && Math.floor(K[j] / nT) === e) j++;
    const a = Math.floor(e / N), b = e - a * N; let keep = true;
    if (j - i === 2) {
      const t = (K[i] - e * nT) * 3, u = (K[i + 1] - e * nT) * 3;
      if (nr[t] * nr[u] + nr[t + 1] * nr[u + 1] + nr[t + 2] * nr[u + 2] > .97 && Math.abs(corner(t / 3, a, b)) < .2 && Math.abs(corner(u / 3, a, b)) < .2) keep = false;
    }
    if (keep) out.push(rep[a], rep[b]); i = j;
  }
  return new Uint32Array(out);
}

// 影棚：直接写成“每个方向有多亮”。局部坐标里镜头永远在 +X 那边，所以主灯总在视线对面，平的零件不会发乌
function studio(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(200, 64, 32), new THREE.ShaderMaterial({side: 1, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 p;
    float box(vec3 d, float az, float el, float w, float h, float soft){ // 角度制的柔光箱
      float a = degrees(atan(d.y, d.x)) - az; a = mod(a + 540., 360.) - 180.; float e = degrees(asin(clamp(d.z, -1., 1.)));
      return (1. - smoothstep(w - soft, w + soft, abs(a) * cos(radians(min(e, 80.))))) * (1. - smoothstep(h - soft, h + soft, abs(e - el))); }
    void main(){ vec3 d = normalize(p);
      vec3 c = mix(vec3(.085, .083, .082), vec3(.44, .48, .54), smoothstep(-.35, .95, d.z));
      float e = degrees(asin(clamp(d.z, -1., 1.)));
      c += vec3(1., .975, .94) * box(d, 196., 50., 40., 25., 7.) * mix(1.15, 2.7, smoothstep(25., 74., e));  // 主灯：对面高处，下暗上亮
      c += vec3(.86, .93, 1.) * box(d, 82., 26., 7., 30., 3.) * 5.5;    // 右侧条灯，冷
      c += vec3(1., .88, .74) * box(d, 278., 24., 7., 32., 3.) * 4.8;   // 左侧条灯，暖
      c += vec3(1.) * box(d, 0., 48., 26., 7., 4.) * 1.3;               // 镜头后上方补光
      c *= 1. - .72 * box(d, 140., 40., 7., 34., 4.) - .6 * box(d, 236., 40., 6., 34., 4.); // 两条黑旗，给金属留明暗
      gl_FragColor = vec4(c, 1.); }`})));
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0, .1, 400, {size: 512}).texture; g.dispose(); return t;
}

export async function createStage(canvas, glb) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 1, 900); cam.up.set(0, 0, 1);
  scene.environment = studio(renderer);
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.5), SD = new V3(-.52, .50, .92).normalize(); sun.layers.enableAll(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3.5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; scene.add(sun, sun.target);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = .09; ctl.minDistance = 7; ctl.maxDistance = 420; ctl.maxPolarAngle = 1.56; ctl.rotateSpeed = .75; ctl.enablePan = true;
  // 图层：1 实体 2 全息填充 3 线 4 实体地面 5 网格地面
  const L = {solid: 1, fill: 2, line: 3, floor: 4, grid: 5};
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), gltf = await loader.parseAsync(glb, '');
  const mats = {}; for (const k in MAT) mats[k] = {solid: solidMat(k), fill: fillMat(k), line: lineMat(k, false), xray: lineMat(k, true)};
  const nodes = {}, groups = {}, todo = []; let tris = 0, verts = 0;
  scene.add(gltf.scene);
  gltf.scene.traverse(o => { nodes[o.name] = o; }); // GLTFLoader 会清掉名字里的特殊字符，中文和下划线不受影响
  for (const p of SPEC.parts) groups[p.name] = {part: p, node: nodes['装配_' + p.name], meshes: []};
  groups['机芯'] = {part: {name: '机芯', dz: 0, order: 0, loc: [0, 0, 0]}, node: nodes['机芯'], meshes: []};
  const ownerOf = o => { while (o) { if (o.name.startsWith('装配_')) return o.name.slice(3); if (o.name === '机芯') return '机芯'; o = o.parent; } };
  const list = []; gltf.scene.traverse(o => o.isMesh && list.push(o)); gltf.scene.updateMatrixWorld(true);
  const add = (parent, owner, key, geo) => {
    const M = mats[key], e = {owner, key, geo, solid: new THREE.Mesh(geo, M.solid), fill: new THREE.Mesh(geo, M.fill), line: null, xray: null};
    e.solid.castShadow = e.solid.receiveShadow = true; e.solid.layers.set(L.solid); e.fill.layers.set(L.fill); parent.add(e.solid, e.fill); for (const m of [e.solid, e.fill]) { m.userData.owner = owner; m.matrixAutoUpdate = false; }
    groups[owner].meshes.push(e); todo.push([e, parent]); tris += geo.index.count / 3; verts += geo.attributes.position.count; return e;
  };
  for (const o of list) {
    let par = o.parent; const m = o.matrix.clone(); while (!/^(装配_|转轴_|机芯)/.test(par.name)) { m.premultiply(par.matrix); par = par.parent; }
    const fl = {'刻度圈': .72, '机芯': .1}[ownerOf(par)] || 0, src = o.geometry, geo = new THREE.BufferGeometry(), pa = src.attributes.position, na = src.attributes.normal, ca = src.attributes.color, n = pa.count;
    const P = new Float32Array(n * 3), A = new Uint8Array(n), v = new V3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m).toArray(P, i * 3); A[i] = Math.min(255, ca ? (ca.getX(i) * (1 - fl) + fl) * 255 : 255); }
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', na); geo.setAttribute('ao', new THREE.BufferAttribute(A, 1, true)); geo.setIndex(src.index);
    o.removeFromParent(); add(par, ownerOf(par), o.material.name, geo);
  }
  // 游丝：每帧按摆轮角重算
  const HN = 620, H = SPEC.hairspring, hg = new THREE.BufferGeometry(), hp = new Float32Array(HN * 8 * 3), hn = new Float32Array(HN * 8 * 3), hi = [];
  for (let i = 0; i < HN - 1; i++) for (let f = 0; f < 4; f++) { const a = i * 8 + f * 2, b = a + 8; hi.push(a, b, b + 1, a, b + 1, a + 1); }
  hg.setAttribute('position', new THREE.BufferAttribute(hp, 3).setUsage(THREE.DynamicDrawUsage)); hg.setAttribute('normal', new THREE.BufferAttribute(hn, 3).setUsage(THREE.DynamicDrawUsage));
  hg.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(HN * 8).fill(225), 1, true)); hg.setIndex(hi); hg.boundingSphere = new THREE.Sphere(new V3(0, 0, 2.7), 3.2);
  function setSpring(beta) {
    const t = H.th / 2; spring(beta, HN, (i, x, y, a) => {
      const c = Math.cos(a), s = Math.sin(a), q = [[x - c * t, y - s * t], [x + c * t, y + s * t]], z = [H.z0, H.z1];
      // 四个面：内侧、顶、外侧、底，各两点
      const V = [[0, 0], [0, 1], [0, 1], [1, 1], [1, 1], [1, 0], [1, 0], [0, 0]], Nn = [[-c, -s, 0], [0, 0, 1], [c, s, 0], [0, 0, -1]];
      for (let k = 0; k < 8; k++) { const j = (i * 8 + k) * 3, w = V[k], nn = Nn[k >> 1]; hp[j] = q[w[0]][0]; hp[j + 1] = q[w[0]][1]; hp[j + 2] = z[w[1]]; hn[j] = nn[0]; hn[j + 1] = nn[1]; hn[j + 2] = nn[2]; }
    }); hg.attributes.position.needsUpdate = hg.attributes.normal.needsUpdate = true;
  }
  setSpring(30); mats.BluedSpring.solid.side = mats.BluedSpring.fill.side = THREE.DoubleSide; add(groups['游丝'].node, '游丝', 'BluedSpring', hg);
  // 地面：实体模式是带反光的暗台面，网格模式是同心圆量角盘
  const fm = new THREE.MeshLambertMaterial({color: 0xffffff, toneMapped: false}); fm.envMap = null;
  fm.onBeforeCompile = q => { q.uniforms.k = U.ao; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 fp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfp = position;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 fp; uniform float k;').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <opaque_fragment>', `float r = length(fp.xy); vec3 far = vec3(${BG.map(v => v.toFixed(4))}), top = vec3(.158, .165, .178); vec3 c = mix(top, far, smoothstep(6., 135., r)); vec2 pq = fp.xy - vec2(-16., 14.); c += vec3(.085, .080, .072) * exp(-dot(pq, pq) / 1300.);
        float near = smoothstep(17.2, 25., r); c *= mix(.30 + .5 * (1. - k), 1., near) * mix(mix(.75, .36, clamp(k * 1.6 - .6, 0., 1.)), 1., getShadowMask()); outgoingLight = c;\n#include <opaque_fragment>`); };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(260, 96), fm); floor.receiveShadow = true;
  floor.position.z = -2.52; floor.layers.set(L.floor); scene.add(floor);
  const gp = [], ringL = (r, n) => { for (let i = 0; i < n; i++) for (const j of [i, i + 1]) gp.push(r * Math.cos(j / n * 6.28319), r * Math.sin(j / n * 6.28319), 0); };
  for (let r = 20; r <= 80; r += 5) ringL(r, 160); for (let i = 0; i < 360; i += 2) { const a = i / 57.2958, r0 = 20, r1 = i % 30 === 0 ? 80 : i % 10 === 0 ? 22.6 : 21.2; gp.push(r0 * Math.cos(a), r0 * Math.sin(a), 0, r1 * Math.cos(a), r1 * Math.sin(a), 0); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  const grid = new THREE.LineSegments(gg, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float r; void main(){ gl_FragColor = vec4(.25, .5, .7, .30 * (1. - smoothstep(20., 80., r)) + .10 * step(r, 23.)); }'}));
  grid.position.z = -2.6; grid.layers.set(L.grid); scene.add(grid);

  let segs = 0, wired = false, nf = 0; const bgc = new THREE.Color(...BG);
  async function buildWire() { // 分批算，不卡画面
    let t = performance.now();
    for (const [e, parent] of todo.splice(0)) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', e.geo.attributes.position); g.setIndex(new THREE.BufferAttribute(wireIndex(e.geo), 1)); segs += g.index.count / 2;
      g.boundingSphere = e.geo.boundingSphere || (e.geo.computeBoundingSphere(), e.geo.boundingSphere);
      e.line = new THREE.LineSegments(g, mats[e.key].line); e.xray = new THREE.LineSegments(g, mats[e.key].xray);
      for (const l of [e.line, e.xray]) { l.layers.set(L.line); l.matrixAutoUpdate = false; l.renderOrder = 5; parent.add(l); }
      if (performance.now() - t > 24) { await new Promise(r => setTimeout(r)); t = performance.now(); }
    }
    wired = true; stage.apply(); return segs;
  }
  const S = {split: 1, overlay: false, xray: true, sel: null}; // split：屏幕上实体所占的宽度比例
  function lines(solid) { // 实体那半边：选中的零件不画线（除非叠网格），其余的画淡淡的影子
    for (const k in groups) { const on = !S.sel || S.sel.includes(k); for (const e of groups[k].meshes) { if (!e.line) continue; e.line.visible = !solid || !on || S.overlay; e.xray.visible = !solid && on && S.xray; } }
  }
  const stage = {renderer, scene, cam, ctl, nodes, groups, S, U, setSpring, buildWire, stats: () => ({tris, verts, segs}), get wired() { return wired; },
    apply() { // 选中零件时，其余的只留网格
      for (const k in groups) for (const e of groups[k].meshes) { const on = !S.sel || S.sel.includes(k); e.solid.visible = on; e.fill.visible = on; if (e.line) { e.line.visible = true; e.line.material = on ? mats[e.key].line : mats[e.key].xray; e.xray.visible = on && S.xray; } }
    },
    pick(x, y) { const r = new THREE.Raycaster(); r.layers.set(L.solid); r.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), cam); const ob = []; for (const k in groups) for (const e of groups[k].meshes) ob.push(e.solid); const h = r.intersectObjects(ob, false); return h[0] ? h[0].object.userData.owner : null; },
    resize(w, h, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; U.res.value.set(w, h); },
    render() {
      const az = Math.atan2(cam.position.y - ctl.target.y, cam.position.x - ctl.target.x); scene.environmentRotation.set(0, 0, az); // 灯跟着视角走
      const x = S.explode || 0, half = 23 + 34 * x, sc = sun.shadow.camera; sun.target.position.set(0, 0, 34 * x); sun.position.copy(sun.target.position).addScaledVector(SD, 120);
      if (sc.right !== half) { sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.near = 20; sc.far = 230; sc.updateProjectionMatrix(); } if (nf++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
      const w = U.res.value.x, h = U.res.value.y, cut = Math.round(w * S.split), d = cam.position.distanceTo(ctl.target); U.focus.value = d;
      const base = THREE.MathUtils.clamp(20 / d, .13, .85) * Math.min(1.25, 700 / Math.min(w, h) * .55 + .45) * 1.2; renderer.info.reset(); renderer.setScissorTest(false); renderer.setClearColor(bgc); renderer.clear(); renderer.setScissorTest(true);
      if (cut > 0) { renderer.setScissor(0, 0, cut, h); cam.layers.disableAll(); cam.layers.enable(0); cam.layers.enable(L.solid); cam.layers.enable(L.floor); if (wired && (S.overlay || S.sel)) cam.layers.enable(L.line); U.wire.value = S.sel ? .30 : base * .75; if (wired) lines(true); renderer.render(scene, cam); if (wired) lines(false); }
      if (cut < w && wired) { renderer.setScissor(cut, 0, w - cut, h); renderer.setClearColor(0x03070c); renderer.clear(); cam.layers.disableAll(); cam.layers.enable(L.fill); cam.layers.enable(L.line); cam.layers.enable(L.grid); U.wire.value = base; renderer.render(scene, cam); }
      cam.layers.enableAll();
    }};
  return stage;
}
