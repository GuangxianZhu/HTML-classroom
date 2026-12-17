import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/* ================= 运动学：与 suspension_kinematics.py 同一套闭式解，杆长是方程的输入 ================= */
const HP = DATA.hp, RAD = Math.PI / 180, MAXT = 80;
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], mul = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1/len(a)), dist = (a, b) => len(sub(a, b));
const mv = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];           // M 为行数组
const cols = (a, b, c) => [[a[0], b[0], c[0]], [a[1], b[1], c[1]], [a[2], b[2], c[2]]], tr = M => cols(M[0], M[1], M[2]);
const mm = (A, B) => { const T = tr(B); return A.map(r => T.map(c => dot(r, c))); };
function rot([x, y, z], a) { const c = Math.cos(a), s = Math.sin(a), t = 1-c; return [[t*x*x+c, t*x*y-s*z, t*x*z+s*y], [t*x*y+s*z, t*y*y+c, t*y*z-s*x], [t*x*z-s*y, t*y*z+s*x, t*z*z+c]]; }
function frame(a, b, c) { const e1 = unit(sub(b, a)), e3 = unit(cross(e1, sub(c, a))); return cols(e1, cross(e3, e1), e3); }
function tri(p1, r1, p2, r2, p3, r3, side) {
  const ex = unit(sub(p2, p1)), q = sub(p3, p1), i = dot(ex, q), ey = unit(sub(q, mul(ex, i))), ez = cross(ex, ey), d = dist(p1, p2), j = dot(ey, q);
  const x = (r1*r1-r2*r2+d*d)/(2*d), y = (r1*r1-r3*r3+i*i+j*j)/(2*j)-i*x/j, z = Math.sqrt(r1*r1-x*x-y*y);
  return add(p1, add(mul(ex, x), add(mul(ey, y), mul(ez, side*z))));
}
const al = unit(sub(HP.LCA_F, HP.LCA_R)), au = unit(sub(HP.UCA_F, HP.UCA_R));
const LK = dist(HP.LBJ, HP.UBJ), LLT = dist(HP.LBJ, HP.TO), LUT = dist(HP.UBJ, HP.TO), LTIE = dist(HP.TI, HP.TO);
const uc = add(HP.UCA_R, mul(au, dot(sub(HP.UBJ, HP.UCA_R), au))), ur = dist(HP.UBJ, uc), ue1 = unit(sub(HP.UBJ, uc)), ue2 = cross(au, ue1);
const side = (() => { const ex = unit(sub(HP.UBJ, HP.LBJ)), t = sub(HP.TI, HP.LBJ), ez = cross(ex, unit(sub(t, mul(ex, dot(t, ex))))); return Math.sign(dot(ez, sub(HP.TO, HP.LBJ))); })();
const F0T = tr(frame(HP.LBJ, HP.UBJ, HP.TO));
const wrap = a => { a = (a+Math.PI) % (2*Math.PI); return (a < 0 ? a+2*Math.PI : a)-Math.PI; };
function atTheta(th) {
  const RL = rot(al, th), LBJ = add(HP.LCA_R, mv(RL, sub(HP.LBJ, HP.LCA_R))), w = sub(LBJ, uc), A = dot(w, ue1), B = dot(w, ue2), C = (ur*ur+dot(w, w)-LK*LK)/(2*ur);
  const b = Math.atan2(B, A), d = Math.acos(C/Math.hypot(A, B)), p = wrap(b+d), q = wrap(b-d), phi = Math.abs(p) < Math.abs(q) ? p : q;
  const RU = rot(au, phi), UBJ = add(HP.UCA_R, mv(RU, sub(HP.UBJ, HP.UCA_R))), TO = tri(LBJ, LLT, UBJ, LUT, HP.TI, LTIE, side), RK = mm(frame(LBJ, UBJ, TO), F0T);
  return { th, phi, RL, RU, RK, LBJ, UBJ, TO, WC: add(LBJ, mv(RK, sub(HP.WC, HP.LBJ))) };
}
function solve(travel) {
  const zt = HP.WC[2]+travel, f = t => atTheta(t).WC[2]-zt; let a = 0, b = (Math.abs(travel) > 1e-6 ? travel : 1e-3)/345, fa = f(a), fb = f(b);
  for (let i = 0; i < 30 && Math.abs(fb) > 1e-10 && fb !== fa; i++) { const c = b-fb*(b-a)/(fb-fa); a = b; fa = fb; b = c; fb = f(b); }
  const s = atTheta(b), n = mv(s.RK, DATA.spindle); s.travel = travel; s.DL = add(HP.LCA_R, mv(s.RL, sub(HP.DL, HP.LCA_R)));
  s.damper = dist(HP.DT, s.DL); s.camber = -Math.asin(n[2])/RAD; s.toe = Math.atan2(n[0], n[1])/RAD; return s;
}
const tieF = (a, b) => { const e1 = unit(sub(b, a)), e3 = unit(sub([0, 0, 1], mul(e1, e1[2]))); return cols(e1, cross(e3, e1), e3); };
const dmpF = (a, b) => { const e3 = unit(sub(b, a)), e1 = unit(sub([1, 0, 0], mul(e3, e3[0]))); return cols(e1, cross(e3, e1), e3); };
const tie0 = tr(tieF(HP.TI, HP.TO)), dmp0 = tr(dmpF(HP.DL, HP.DT));
const lerpT = (arr, t) => { const x = Math.min(arr.length-1.000001, Math.max(0, (t+MAXT)/(2*MAXT)*(arr.length-1))), i = Math.floor(x); return arr[i]+(arr[i+1]-arr[i])*(x-i); };
function poses(s) {      // [R, 设计点, 当前点]
  const Rt = mm(tieF(HP.TI, s.TO), tie0), Rd = mm(dmpF(s.DL, HP.DT), dmp0), I = rot([0, 0, 1], 0);
  return { chassis: [I, [0, 0, 0], [0, 0, 0]], lca: [s.RL, HP.LCA_R, HP.LCA_R], uca: [s.RU, HP.UCA_R, HP.UCA_R], knuckle: [s.RK, HP.LBJ, s.LBJ], tierod: [Rt, HP.TI, HP.TI], damper_lo: [Rd, HP.DL, s.DL], damper_up: [Rd, HP.DT, HP.DT], pad: [I, [0, 0, 0], [0, 0, lerpT(DATA.low, s.travel)]] };
}

/* ================= 场景 ================= */
const $ = q => document.querySelector(q), canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 30); const BG = new THREE.Color(0x565c64); scene.background = BG; scene.fog = new THREE.Fog(BG, 3.2, 7);
const root = new THREE.Group(); root.rotation.x = -Math.PI/2; scene.add(root);
{ // 摄影棚环境：暗墙 + 柔光箱，只用于反射
  const es = new THREE.Scene(), room = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=normalize(p).y;vec3 c=mix(vec3(.13,.135,.145),vec3(.045,.05,.06),smoothstep(-.1,.4,h));c=mix(c,vec3(.24,.245,.255),smoothstep(0.,-.35,h));gl_FragColor=vec4(c,1.);}' })); es.add(room);
  const sb = (x, y, z, w, h, p, c = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(p), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  sb(4, 5.5, -4.5, 4, 3, 9, 0xfff4e6); sb(-5.5, 3.5, -2, 1.2, 5, 8, 0xe2eeff); sb(4, 2.6, 4.5, 4, 1.6, 4.5); sb(0, 7.5, .5, 5, 2, 5); sb(6.5, .8, 0, .7, 4, 5);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .02).texture; scene.environmentIntensity = 1;
}
const key = new THREE.DirectionalLight(0xfffaf2, 2.3); key.position.set(1.5, 2.3, -.1); key.target.position.set(0, .3, -.55); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .0012; key.shadow.radius = 4;
Object.assign(key.shadow.camera, { left: -.75, right: .75, top: .75, bottom: -.75, near: .5, far: 5 }); scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xdfeaff, 1.1); rim.position.set(-2, 1.4, -1); rim.target = key.target; scene.add(rim);

const HOOK = (m, o) => {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;varying float vAo;varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao;vOP=position;');
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vAo;varying vec3 vOP;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=vAo;reflectedLight.indirectSpecular*=mix(vAo,1.,.15);reflectedLight.directDiffuse*=mix(1.,vAo,.45);reflectedLight.directSpecular*=mix(1.,vAo,.6);');
    if (o.bump) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float fade=clamp(1.-fwidth(vOP.x*${o.bump[0].toFixed(1)})*.5-fwidth(vOP.z*${o.bump[0].toFixed(1)})*.5,0.,1.);vec3 q=vOP*${o.bump[0].toFixed(1)};vec3 g=vec3(vn(q+vec3(.4,0,0))-vn(q-vec3(.4,0,0)),vn(q+vec3(0,.4,0))-vn(q-vec3(0,.4,0)),vn(q+vec3(0,0,.4))-vn(q-vec3(0,0,.4)));normal=normalize(normal+g*${o.bump[1].toFixed(3)}*fade);}`);
    if (o.disc) f = f.replace('#include <roughnessmap_fragment>', `float rr=length(vOP.xz-vec2(0.,${(HP.WC[2]/1000).toFixed(4)}));float ff=clamp(1.2-fwidth(rr*1400.)*1.2,0.,1.);float ring=mix(.5,vn(vec3(rr*1400.,0.,0.)),ff);float roughnessFactor=roughness*mix(.65,1.5,ring);diffuseColor.rgb*=mix(.86,1.06,ring);`);
    sh.fragmentShader = f;
  }; m.customProgramCacheKey = () => JSON.stringify(o); return m;
};
const mats = {};
for (const [k, [c, me, ro, bump, coat]] of Object.entries(DATA.mat)) {
  const m = new (coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ metalness: me, roughness: ro }); m.color.setRGB(...c, THREE.LinearSRGBColorSpace); if (k === 'tire' || k === 'rubber') m.color.multiplyScalar(1.9); if (k === 'tire_text') m.color.multiplyScalar(2.1); if (coat) { m.clearcoat = coat; m.clearcoatRoughness = .12; }
  mats[k] = HOOK(m, { bump: bump && bump[1] >= .09 ? [bump[0]*.8, bump[1]*.9] : null, disc: k === 'disc' });
}
const bodies = {}, groups = {}, deform = [], pick = [];
for (const b of ['chassis', 'lca', 'uca', 'knuckle', 'tierod', 'damper_lo', 'damper_up', 'pad']) { const g = new THREE.Group(); g.matrixAutoUpdate = false; root.add(g); bodies[b] = g; }

async function load() {
  const bin = Uint8Array.from(atob($('#bin').textContent.trim()), c => c.charCodeAt(0)); $('#bin').textContent = '';
  const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const pos = (o, n, lo, sc) => { const a = new Uint16Array(buf, o, n*3), p = new Float32Array(n*3); for (let i = 0; i < n*3; i++) p[i] = (lo[i % 3]+a[i]*sc[i % 3])/1000; return p; };
  for (const p of DATA.parts) {
    const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(p.i32 ? new Uint32Array(buf, p.io, p.ni) : new Uint16Array(buf, p.io, p.ni), 1));
    const ao = new Uint8Array(buf, p.ao, p.nv); g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
    if (p.keys) {
      p.K = p.keys.map(o => pos(o, p.nv, p.lo, p.sc)); g.setAttribute('position', new THREE.BufferAttribute(p.K[(p.K.length-1)/2].slice(), 3).setUsage(THREE.DynamicDrawUsage)); g.computeVertexNormals(); p.g = g; deform.push(p);
    } else { g.setAttribute('position', new THREE.BufferAttribute(pos(p.po, p.nv, p.lo, p.sc), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, p.no, p.nv*4), 4, true)); }
    const m = new THREE.Mesh(g, mats[p.mat]); m.castShadow = p.group !== 'pad'; m.receiveShadow = true; m.userData = p; if (p.keys) m.frustumCulled = false;
    bodies[p.body].add(m); (groups[p.group] ||= []).push(m); pick.push(m);
  }
  const fl = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x6d7379, roughness: .85 })); fl.position.z = -.32; fl.receiveShadow = true; root.add(fl);
  // 拖动用的隐形圆柱（轮胎外廓）
  const px = new THREE.Mesh(new THREE.CylinderGeometry(.317, .317, .225, 32), new THREE.MeshBasicMaterial()); px.position.set(HP.WC[0]/1000, HP.WC[1]/1000, HP.WC[2]/1000); px.visible = false; bodies.knuckle.add(px); proxy = px;
  $('#load').remove(); setTravel(0); dirty = true;
}
let proxy, dirty = true, travel = 0, state;

/* ================= 杆长标注 ================= */
const RODS = [['上叉臂 前', 'UCA_F', 'UBJ'], ['上叉臂 后', 'UCA_R', 'UBJ'], ['下叉臂 前', 'LCA_F', 'LBJ'], ['下叉臂 后', 'LCA_R', 'LBJ'], ['转向节（球头距）', 'LBJ', 'UBJ'], ['转向拉杆', 'TI', 'TO']];
const L0 = RODS.map(([, a, b]) => dist(HP[a], HP[b]));
const lineG = new THREE.Group(); lineG.visible = false; root.add(lineG);
const lm = new THREE.MeshBasicMaterial({ color: 0xffc233, depthTest: false, transparent: true, fog: false, toneMapped: false }), bm = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, fog: false, toneMapped: false });
const bars = RODS.map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0022, .0022, 1, 8), lm); m.renderOrder = 9; lineG.add(m); return m; });
const PT = ['UCA_F', 'UCA_R', 'LCA_F', 'LCA_R', 'LBJ', 'UBJ', 'TI', 'TO'], dots = PT.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.006, 16, 12), bm); m.renderOrder = 10; lineG.add(m); return m; });
const tags = RODS.map(() => { const d = document.createElement('div'); d.className = 'tag'; $('#stage').append(d); return d; }), mid = RODS.map(() => new THREE.Vector3());

/* ================= 更新 ================= */
const M4 = new THREE.Matrix4(), sg = (v, n) => (v < 0 ? '−' : v > 0 ? '+' : '')+Math.abs(v).toFixed(n), z0 = (v, n) => Math.abs(v) < .5*10**-n ? 0 : v;
function setTravel(t) {
  travel = Math.max(-MAXT, Math.min(MAXT, t)); const s = state = solve(travel), P = poses(s);
  for (const b in P) { const [R, p0, p1] = P[b], o = sub(p1, mv(R, p0)); bodies[b].matrix.set(R[0][0], R[0][1], R[0][2], o[0]/1000, R[1][0], R[1][1], R[1][2], o[1]/1000, R[2][0], R[2][1], R[2][2], o[2]/1000, 0, 0, 0, 1); bodies[b].matrixWorldNeedsUpdate = true; }
  for (const d of deform) { const n = d.K.length-1, x = Math.min(n-1e-6, (travel+MAXT)/(2*MAXT)*n), i = Math.floor(x), f = x-i, A = d.K[i], B = d.K[i+1], q = d.g.attributes.position; for (let k = 0; k < A.length; k++) q.array[k] = A[k]+(B[k]-A[k])*f; q.needsUpdate = true; d.g.computeVertexNormals(); }
  const pt = k => s[k] || HP[k], up = new THREE.Vector3(0, 1, 0);
  RODS.forEach(([, a, b], i) => { const A = new THREE.Vector3(...pt(a)).multiplyScalar(.001), B = new THREE.Vector3(...pt(b)).multiplyScalar(.001), d = B.clone().sub(A); mid[i].copy(A).lerp(B, i === 4 ? .5 : i < 4 ? (i % 2 ? .42 : .3) : .4); bars[i].position.copy(A).lerp(B, .5); bars[i].scale.y = d.length(); bars[i].quaternion.setFromUnitVectors(up, d.normalize()); });
  PT.forEach((k, i) => dots[i].position.set(...pt(k)).multiplyScalar(.001));
  const l = RODS.map(([, a, b]) => dist(pt(a), pt(b)));
  RODS.forEach((_, i) => { tags[i].textContent = l[i].toFixed(1); $('#rod'+i).textContent = l[i].toFixed(2); $('#err'+i).textContent = Math.abs(l[i]-L0[i]).toFixed(3); });
  $('#tv').textContent = sg(z0(travel, 0), 0); $('#knob').style.top = (50-travel/MAXT*50)+'%'; $('#fill').style.cssText = travel >= 0 ? `bottom:50%;height:${travel/MAXT*50}%` : `top:50%;height:${-travel/MAXT*50}%`; $('#track').setAttribute('aria-valuenow', travel.toFixed(0));
  $('#v-cam').textContent = sg(z0(s.camber, 2), 2); $('#v-toe').textContent = sg(z0(s.toe, 2), 2); $('#v-dmp').textContent = s.damper.toFixed(1); const d = .05, r = -(solve(travel+d).damper-solve(travel-d).damper)/(2*d); $('#v-mr').textContent = r.toFixed(2);
  charts.forEach(c => c.mark(s)); dirty = true;
}

/* ================= 曲线 ================= */
const sweep = Array.from({ length: 81 }, (_, i) => solve(-80+2*i));
function chart(el, key, lo, hi, ticks, dec) {
  const W = 300, H = 118, L = 34, R = 8, T = 10, B = 20, x = t => L+(t+80)/160*(W-L-R), y = v => T+(hi-v)/(hi-lo)*(H-T-B);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img">${ticks.map(v => `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'ax' : 'gr'}"/><text x="${L-6}" y="${y(v)+3.5}" text-anchor="end">${v === 0 ? '0' : sg(v, dec)}</text>`).join('')}${[-80, -40, 0, 40, 80].map(t => `<text x="${x(t)}" y="${H-5}" text-anchor="${t === 80 ? 'end' : 'middle'}">${t === 0 ? '0' : sg(t, 0)}</text>`).join('')}<path d="${sweep.map((s, i) => (i ? 'L' : 'M')+x(s.travel).toFixed(1)+' '+y(s[key]).toFixed(1)).join('')}" class="ln"/><line class="cur" y1="${T}" y2="${H-B}"/><circle r="5" class="pt"/></svg>`;
  const c = el.querySelector('.pt'), l = el.querySelector('.cur'), svg = el.querySelector('svg');
  const go = e => { const r = svg.getBoundingClientRect(); stop(); setTravel(((e.clientX-r.left)/r.width*W-L)/(W-L-R)*160-80); };
  svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); go(e); }); svg.addEventListener('pointermove', e => { if (e.buttons) go(e); });
  return { mark(s) { c.setAttribute('cx', x(s.travel)); c.setAttribute('cy', y(s[key])); l.setAttribute('x1', x(s.travel)); l.setAttribute('x2', x(s.travel)); } };
}
$('#rods').innerHTML = RODS.map(([n], i) => `<tr><td>${n}</td><td id="rod${i}"></td><td id="err${i}"></td></tr>`).join('');
const charts = [chart($('#ch-cam'), 'camber', -3.2, 1.2, [1, 0, -1, -2, -3], 0), chart($('#ch-toe'), 'toe', -.22, .22, [.2, .1, 0, -.1, -.2], 1)];

/* ================= 交互 ================= */
const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = .12; ctl.minDistance = .5; ctl.maxDistance = 4.2; ctl.maxPolarAngle = Math.PI*.56; ctl.addEventListener('change', () => dirty = true);
const VIEWS = { in: [[1.56, .86, .48], [0, .29, -.52]], out: [[1.41, .70, -2.22], [0, .28, -.60]], front: [[2.65, .36, -.54], [0, .29, -.54]] }; let view = 'in', fit = 1;
function setView(v) { view = v; const [p, t] = VIEWS[v]; ctl.target.set(...t); cam.position.set(...p).sub(ctl.target).multiplyScalar(fit).add(ctl.target); ctl.update(); document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); dirty = true; }
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
function resize() { const r = $('#stage').getBoundingClientRect(); renderer.setSize(r.width, r.height, false); const pad = innerWidth <= 820 ? 62 : 84; cam.aspect = r.width/r.height; cam.setViewOffset(r.width, r.height, pad/2, innerHeight > innerWidth ? 16 : 0, r.width, r.height); cam.updateProjectionMatrix(); const f = Math.max(1, 1.07/((r.width-pad)/r.height)); if (Math.abs(f-fit) > .02) { fit = f; setView(view); } dirty = true; }
new ResizeObserver(resize).observe($('#stage'));
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), aim = e => { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX-r.left)/r.width*2-1, 1-(e.clientY-r.top)/r.height*2); ray.setFromCamera(ndc, cam); };
let drag = null, down = null;
const onWheel = e => { if (!proxy) return null; aim(e); const h = ray.intersectObject(proxy)[0]; if (!h) return null; const f = ray.intersectObjects(pick.filter(m => m.visible), false)[0]; return f && ['wheel', 'tire', 'brake', 'knuckle'].includes(f.object.userData.group) ? h : null; };
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; if (!e.isPrimary || e.button) return; const h = onWheel(e); if (h) { stop(); ctl.enabled = false; drag = { y: e.clientY, t: travel, k: 2*h.distance*Math.tan(cam.fov*RAD/2)/canvas.clientHeight*1000 }; canvas.setPointerCapture(e.pointerId); $('#hint')?.remove(); } }, true);
canvas.addEventListener('pointermove', e => { if (drag) setTravel(drag.t-(e.clientY-drag.y)*drag.k); });
const up = e => { drag = null; ctl.enabled = true; if (down && e.type === 'pointerup' && Math.hypot(e.clientX-down[0], e.clientY-down[1]) < 5) { aim(e); const h = ray.intersectObjects(pick.filter(m => m.visible), false)[0], n = $('#name'); n.textContent = h ? h.object.userData.name : ''; n.hidden = !h; } down = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const track = $('#track'), tk = e => { const r = $('#rail').getBoundingClientRect(); stop(); setTravel((.5-(e.clientY-r.top)/r.height)*2*MAXT); };
track.addEventListener('pointerdown', e => { track.setPointerCapture(e.pointerId); tk(e); $('#hint')?.remove(); }); track.addEventListener('pointermove', e => { if (e.buttons) tk(e); });
track.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); stop(); setTravel(Math.round(travel)+d); } if (e.key === 'Home') setTravel(0); });
let play = 0; const pb = $('#play'); function stop() { play = 0; pb.textContent = '▶ 播放'; pb.setAttribute('aria-pressed', false); }
pb.onclick = () => { if (play) return stop(); play = performance.now()-Math.asin(travel/MAXT)/(2*Math.PI)*4000; pb.textContent = '❚❚ 暂停'; pb.setAttribute('aria-pressed', true); $('#hint')?.remove(); dirty = true; };
$('#zero').onclick = () => { stop(); setTravel(0); };
const WM = ['实体', '透明', '隐藏']; let wm = 0;
$('#wheel').onclick = () => { wm = (wm+1) % 3; $('#wheel b').textContent = WM[wm]; for (const g of ['wheel', 'tire']) for (const m of groups[g]) { m.visible = wm === 0 || wm === 1 && ['wheel', 'tire', 'tire_text'].includes(m.userData.mat); m.castShadow = wm === 0; } for (const k of ['wheel', 'tire', 'tire_text', 'chrome_w']) if (mats[k]) { mats[k].transparent = wm === 1; mats[k].opacity = wm === 1 ? .16 : 1; mats[k].depthWrite = wm !== 1; mats[k].needsUpdate = true; } dirty = true; };
$('#lines').onclick = e => { const v = lineG.visible = !lineG.visible; e.currentTarget.setAttribute('aria-pressed', v); tags.forEach(t => t.style.display = v ? 'block' : 'none'); dirty = true; };
const v3 = new THREE.Vector3();
function draw() { renderer.render(scene, cam); if (lineG.visible) { const w = canvas.clientWidth, h = canvas.clientHeight; mid.forEach((m, i) => { v3.copy(m).applyMatrix4(root.matrixWorld).project(cam); tags[i].style.transform = `translate(${(v3.x+1)/2*w}px,${(1-v3.y)/2*h}px) translate(-50%,-50%)`; }); } }
function loop(now) { if (!window.__hold) { if (play) setTravel(MAXT*Math.sin((now-play)/4000*2*Math.PI)); ctl.update(); if (dirty) { dirty = false; draw(); } } requestAnimationFrame(loop); }
window.__susp = { solve, setTravel, draw, setView, parts: () => pick.length, bodies, cam, ctl, HP };
resize(); setView('in'); load().then(() => requestAnimationFrame(loop)).catch(e => { $('#load').textContent = '加载失败：'+e.message+'。请用新版 Chrome / Edge / Safari 打开。'; });
