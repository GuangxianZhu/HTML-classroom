// 土星五号穿过雨云。尺寸按公开资料（全高约 110.6 m，一二级直径 10.1 m，三级 6.6 m），1 单位 = 10 m
import {THREE, makeStage, studioEnv, puff, rod, shadowAll} from '../stage3.js';
import {clamp, lerp, smooth} from '../ui.js';
import {T as TL} from './logic.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), hash = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
function skin(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#e9e8e3'; x.fillRect(0, 0, w, h); draw(x, w, h); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(70,66,58,${.02 + .03 * hash(i)})`; x.fillRect(hash(i + 7) * w, hash(i + 50) * h, 2 + hash(i + 3) * 10, 30 + hash(i + 90) * h * .4); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const quads = (x, w, y, h, odd = 0) => { x.fillStyle = '#17181a'; for (let i = 0; i < 4; i += 2) x.fillRect((i + odd) * w / 4, y, w / 4, h); };
export function buildSaturn() {
  const g = new THREE.Group(), M = (map, o = {}) => new THREE.MeshStandardMaterial({map, roughness: .55, metalness: .05, ...o}), P = (c, m = .1, r = .5, o = {}) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r, ...o});
  const cyl = (r1, r2, y, h, mat, seg = 64) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg, 1), mat); m.position.y = y + h / 2; g.add(m); return m; };
  const rib = (x, w, y, h, n) => { x.fillStyle = 'rgba(40,40,44,.16)'; for (let i = 0; i < n; i++) x.fillRect(i * w / n, y, 1.4, h); };
  // 一级 S-IC：42 m
  const s1 = skin(1024, 1024, (x, w, h) => { quads(x, w, h * .73, h * .27, 0); quads(x, w, 0, h * .1, 1); rib(x, w, 0, h * .1, 120); rib(x, w, h * .42, h * .12, 120); x.fillStyle = '#17181a'; x.fillRect(0, h * .44, w, h * .025); x.fillStyle = '#b3241c'; x.font = '700 58px Arial'; for (const cx of [.125, .625]) { x.save(); x.translate(w * cx + 100, h * .2); x.textAlign = 'center'; 'USA'.split('').forEach((c, i) => x.fillText(c, 0, i * 66)); x.restore(); } });
  cyl(.505, .505, 0, 4.2, M(s1));
  // 二级 S-II：25 m（下面一圈级间段）
  const s2 = skin(1024, 512, (x, w, h) => { quads(x, w, h * .78, h * .22, 1); rib(x, w, h * .74, h * .26, 120); x.fillStyle = '#17181a'; x.fillRect(0, h * .02, w, h * .03); x.fillStyle = '#b3241c'; x.font = '700 40px Arial'; x.textAlign = 'center'; for (const cx of [.25, .75]) 'USA'.split('').forEach((c, i) => x.fillText(c, w * cx, h * .2 + i * 46)); });
  cyl(.505, .505, 4.2, 2.5, M(s2));
  const ad = skin(1024, 128, (x, w, h) => { rib(x, w, 0, h, 120); }); cyl(.33, .505, 6.7, .58, M(ad));
  // 三级 S-IVB：17.8 m
  const s3 = skin(1024, 512, (x, w, h) => { quads(x, w, h * .78, h * .22, 0); rib(x, w, h * .74, h * .26, 90); x.fillStyle = '#17181a'; x.fillRect(0, h * .0, w, h * .05); }); cyl(.33, .33, 7.28, 1.36, M(s3)); cyl(.332, .332, 8.64, .09, P('#17181a', .2, .6));
  // 登月舱罩、服务舱、指令舱、逃逸塔
  cyl(.196, .33, 8.73, .85, P('#e6e5df', .05, .5)); const sm = skin(512, 128, (x, w, h) => { x.fillStyle = '#b9bdc0'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8e8e4'; for (let i = 0; i < 4; i++) x.fillRect(i * w / 4 + 12, 24, w / 4 - 60, 84); x.fillStyle = '#17181a'; x.fillRect(0, h - 8, w, 8); }); cyl(.196, .196, 9.58, .5, M(sm, {metalness: .55, roughness: .35}));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .3, q = new THREE.Mesh(new THREE.BoxGeometry(.03, .06, .05), P('#8e9396', .7, .4)); q.position.set(Math.cos(a) * .205, 9.92, Math.sin(a) * .205); q.rotation.y = -a; g.add(q); }
  cyl(.035, .196, 10.08, .33, P('#f0efea', .02, .45)); const lat = P('#c9ccca', .4, .5); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78, b = a + Math.PI / 2, p = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r]; g.add(rod(p(a, .055, 10.32), p(a, .032, 10.62), .006, lat)); for (let k = 0; k < 3; k++) g.add(rod(p(a, .055 - k * .0077, 10.32 + k * .1), p(b, .055 - (k + 1) * .0077, 10.42 + k * .1), .0035, lat)); } cyl(.033, .042, 10.6, .4, P('#f0efea', .05, .5), 28); cyl(.004, .033, 11, .1, P('#f0efea', .05, .5), 28);
  // 尾翼、整流罩、五台 F-1
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, G = new THREE.Group(); G.rotation.y = -a; const f = new THREE.Mesh(new THREE.CylinderGeometry(.07, .17, .95, 24, 1), P('#dcdbd5', .05, .5)); f.position.set(.5, .36, 0); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.34, -.12); s.lineTo(.34, .08); s.lineTo(0, .5); const w = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: .03, bevelSize: .006, bevelThickness: .006, bevelSegments: 1}), P('#d5d4cd', .05, .5)); w.position.set(.6, -.02, -.015); G.add(f, w); g.add(G); }
  const nz = new THREE.LatheGeometry([[.05, .3], [.07, .2], [.12, .08], [.18, -.12]].map(p => new THREE.Vector2(...p)), 30), nm = P('#5d5a58', .85, .4, {side: THREE.DoubleSide}); for (const [x, z] of [[0, 0], [.33, .33], [-.33, .33], [.33, -.33], [-.33, -.33]]) { const n = new THREE.Mesh(nz, nm); n.position.set(x, -.22, z); g.add(n); }
  shadowAll(g); return g;
}
const NOISE = 'float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}';
function plume() {
  const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push(new THREE.Vector2(.46 + .5 * Math.pow(u, .7) * (1 - .25 * u), -u * 11)); }
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.NormalBlending, side: THREE.FrontSide, uniforms: {t: {value: 0}, k: {value: 1}, thin: {value: 0}},
    vertexShader: NOISE + 'uniform float t,thin;varying vec3 N,E,P;void main(){P=position;float u=-position.y/11.;vec3 p=position;float w=n(vec3(p.x*2.2,p.y*1.5+t*16.,p.z*2.2))-.5;p.xz*=1.+w*.6*u+thin*u*1.7;vec4 q=modelViewMatrix*vec4(p,1.);N=normalMatrix*normal;E=-q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: NOISE + 'uniform float t,k,thin;varying vec3 N,E,P;void main(){float u=-P.y/11.;float f=pow(abs(dot(normalize(N),normalize(E))),1.25);float w=n(vec3(P.x*3.,P.y*1.9+t*20.,P.z*3.))*.6+n(vec3(P.x*7.,P.y*4.+t*34.,P.z*7.))*.4;float a=f*(1.-smoothstep(.25,1.,u+(.5-w)*.55))*(.55+.7*w);a=clamp(a*1.5,0.,1.);vec3 c=mix(vec3(1.,.95,.80),vec3(1.,.62,.22),smoothstep(.02,.34,u+w*.3-.08));c=mix(c,vec3(.80,.26,.07),smoothstep(.38,.95,u+(w-.5)*.3));a*=k*(1.-.4*thin);gl_FragColor=vec4(c*a,a*.92);}'});
  const o = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), m); o.position.y = -.2; return o;
}
export function makeLaunch(host) {
  const S = makeStage(host, {fov: 34, exposure: 1, orbit: {yaw: .5, pitch: 0, min: -.35, max: .6}}); if (!S) return null;
  const {scene, camera, r} = S; scene.environment = studioEnv(r, '#aab4bd', '#5b5a58', [[4, 5, 3, 3], [-4, 3, 2, 1.6]]); scene.environmentIntensity = .62;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: {a: {value: new THREE.Color()}, b: {value: new THREE.Color()}, fl: {value: 0}}, vertexShader: 'varying float y;void main(){y=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b;uniform float fl;varying float y;void main(){vec3 c=mix(b,a,smoothstep(-.35,.6,y));gl_FragColor=vec4(c+fl*vec3(.42,.46,.6),1.);\n#include <colorspace_fragment>\n}'})); scene.add(sky);
  const R = new THREE.Group(), sat = buildSaturn(), pl = plume(); R.add(sat, pl); scene.add(R);
  const key = new THREE.DirectionalLight('#dfe8f2', 1.5); key.position.set(6, 12, 8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, {left: -7, right: 7, top: 8, bottom: -8, near: 1, far: 40}); key.shadow.bias = -.0006; scene.add(key);
  const fire = new THREE.PointLight('#ff9a4a', 90, 26, 1.8); fire.position.set(0, -2.6, 1.2); R.add(fire); const flash = new THREE.DirectionalLight('#cfdcff', 0); flash.position.set(-5, 10, 6); scene.add(flash);
  const gT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,205,140,.42)'); g.addColorStop(.3, 'rgba(255,140,60,.17)'); g.addColorStop(1, 'rgba(255,110,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), glow = new THREE.Sprite(new THREE.SpriteMaterial({map: gT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})); glow.position.y = -3; glow.scale.set(9, 11, 1); R.add(glow);
  // 云团从上往下掠过；尾迹
  const CN = 64, cl = []; for (let i = 0; i < CN; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: puff(), color: '#76808a', transparent: true, depthWrite: false, opacity: .4, rotation: hash(i) * 6.28})); s.scale.setScalar(9 + hash(i + 40) * 13); scene.add(s); const near = i < 12; cl.push({s, a: hash(i + 80) * 6.28, d: near ? 7.5 + hash(i + 120) * 3 : 13 + hash(i + 120) * 26, y: hash(i + 160) * 60, v: 13 + hash(i + 200) * 6, near}); }
  const TN = 34, tr = []; for (let i = 0; i < TN; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: puff(), color: '#c9b9a8', transparent: true, depthWrite: false, opacity: 0, rotation: hash(i + 300) * 6.28})); R.add(s); tr.push(s); }
  const RN = 900, rp = new Float32Array(RN * 6), rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({color: '#c8d4de', transparent: true, opacity: .3, depthWrite: false})); rain.frustumCulled = false; scene.add(rain);
  // 闪电：从云里打到塔尖，再从尾焰接到地面
  const haloT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(190,205,255,.75)'); g.addColorStop(.35, 'rgba(140,165,255,.22)'); g.addColorStop(1, 'rgba(120,150,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const bolts = [1, 2].map(seed => {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true}), halo = new THREE.SpriteMaterial({map: haloT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), fw = seed === 1 ? 1 : -1; let k = seed * 100;
    // 中点位移：每一层把线段对半，往旁边推一下，推的量减半
    const bolt = (p, q, amp, lv, w) => { let L = [V(...p), V(...q)]; for (let i = 0; i < lv; i++, amp *= .53) { const N = [L[0]]; for (let j = 1; j < L.length; j++) { const m = L[j - 1].clone().lerp(L[j], .5); m.x += (hash(k++) - .5) * amp * 2; m.y += (hash(k++) - .5) * amp * .5; m.z += (hash(k++) - .5) * amp * 2; N.push(m, L[j]); } L = N; } for (let i = 1; i < L.length; i++) { g.add(rod(L[i - 1].toArray(), L[i].toArray(), w, mat)); const h = new THREE.Sprite(halo); h.position.copy(L[i]); h.scale.setScalar(w * 34); g.add(h); } return L; };
    const up = bolt([4.5 * fw, 30, -4], [0, 11.1, 0], 2.6, 5, .03), dn = bolt([.1, -5, 0], [-3.5 * fw, -36, -5], 2.8, 5, .03);
    for (const [L, i, dx, dy] of [[up, 9, 7, -7], [up, 16, -6, -5], [up, 22, 4.5, -3.5], [dn, 8, -6, -8], [dn, 15, 5, -8]]) { const p = L[i].toArray(); bolt(p, [p[0] + dx * fw, p[1] + dy, p[2] - 1], 1.1, 4, .013); }
    g.visible = false; R.add(g); return {g, mat, halo};
  });
  const A = new THREE.Color(), B = new THREE.Color(), W = {S, time: TL.from, run: 0};
  W.frame = dt => {
    const t = W.time; W.run += dt; const cl0 = 1 - smooth(58, 74, t), hi = smooth(66, 120, t), w = W.run;
    A.set('#39424a').lerp(new THREE.Color('#1c4a86'), 1 - cl0).lerp(new THREE.Color('#03060d'), hi * .96); B.set('#5a636a').lerp(new THREE.Color('#9dbbd8'), 1 - cl0).lerp(new THREE.Color('#254a78'), hi); sky.material.uniforms.a.value.copy(A); sky.material.uniforms.b.value.copy(B);
    let fl = 0; [TL.hit1, TL.hit2].forEach((h, i) => { const k = t - h, on = k >= 0 && k < 1.1, f = on ? Math.max(0, Math.exp(-k * 5) * (.6 + .4 * Math.sin(k * 60)) + (k > .28 && k < .5 ? .7 : 0)) : 0; bolts[i].g.visible = on && f > .03; bolts[i].mat.opacity = Math.min(1, f * 1.6); bolts[i].halo.opacity = Math.min(1, f * 1.1); fl = Math.max(fl, f); });
    sky.material.uniforms.fl.value = fl * .3 * cl0 + fl * .06; flash.intensity = fl * 5; key.intensity = lerp(1.5, 3.6, 1 - cl0); key.color.set(cl0 > .5 ? '#dfe8f2' : '#fff4e2');
    R.rotation.z = -smooth(30, 150, t) * .32; R.position.y = Math.sin(w * 2.1) * .03; pl.material.uniforms.t.value = w; pl.material.uniforms.thin.value = hi; fire.intensity = 80 + 16 * Math.sin(w * 47) + 10 * Math.sin(w * 83); glow.material.opacity = (.8 + .1 * Math.sin(w * 39)) * (1 - hi * .4);
    cl.forEach(c => { const y = 30 - (c.y + w * c.v) % 60; c.s.position.set(Math.sin(c.a) * c.d, y, Math.cos(c.a) * c.d - (c.near ? 0 : 6)); const e = Math.min(1, (30 - Math.abs(y)) / 9); c.s.material.opacity = cl0 * e * (c.near ? .1 : .42); c.s.material.color.set('#717b85').lerp(new THREE.Color('#ffd9b0'), .3 * smooth(16, 0, Math.hypot(c.s.position.x, y + 4, c.s.position.z))); c.s.visible = c.s.material.opacity > .01; });
    tr.forEach((s, i) => { const u = ((i / TN) + w * .55) % 1; s.position.set((hash(i + 400) - .5) * (.6 + u * 2.6), -8 - u * 20, (hash(i + 440) - .5) * (.6 + u * 2.6)); s.scale.setScalar(2 + u * 6 * (1 + hi)); s.material.opacity = .34 * smooth(0, .12, u) * (1 - u) * (1 - hi * .7); s.material.color.set('#ffb98a').lerp(new THREE.Color(cl0 > .5 ? '#8f8f90' : '#d8dadd'), smooth(0, .35, u)); });
    rain.visible = cl0 > .05; if (rain.visible) { rain.material.opacity = .2 * cl0; for (let i = 0; i < RN; i++) { const x = (hash(i) - .5) * 22, z = (hash(i + 1e3) - .5) * 22, y = 14 - (hash(i + 2e3) * 28 + w * 42) % 28; rp.set([x, y, z, x + .02, y + .46, z], i * 6); } rain.geometry.attributes.position.needsUpdate = true; }
    const o = S.orbit, d = (S.portrait ? 28.5 : 24) * o.dist, p = o.pitch - .1; camera.position.set(Math.sin(o.yaw) * Math.cos(p) * d, 4 + Math.sin(p) * d, Math.cos(o.yaw) * Math.cos(p) * d); camera.lookAt(.6 * smooth(30, 150, t), S.portrait ? 5.3 : 5, 0);
  };
  S.onframe = W.frame; return W;
}
