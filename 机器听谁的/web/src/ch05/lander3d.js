// 火星极地着陆器：外形照公开资料的尺寸（高 1.06 m、展开宽 3.6 m、三条腿、三组共 12 台下降发动机）。1 单位 = 1 m
import {THREE, makeStage, studioEnv, noiseCanvas, normalFrom, puff, rod, rbox, tube, shadowAll} from '../stage3.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clamp, lerp, smooth} from '../ui.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildLander(foilN) {
  const g = new THREE.Group(), M = (c, m, r, o = {}) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r, ...o});
  const rep = (x, y) => { const t = foilN.clone(); t.repeat.set(x, y); t.needsUpdate = true; return t; }, foil = M('#c08a34', 1, .36, {normalMap: rep(9, 1), normalScale: V(1.1, 1.1)}), foilS = M('#c08a34', 1, .36, {normalMap: rep(4, 2), normalScale: V(1.1, 1.1)}), white = M('#dcdcd6', .05, .55), alu = M('#a9adb0', .9, .38), dark = M('#24272b', .35, .6), black = M('#111316', .1, .8), copper = M('#7c4b35', .9, .42), blanket = M('#e4e2da', .15, .5, {normalMap: foilN, normalScale: V(.7, .7)});
  const add = (m, x = 0, y = 0, z = 0, p = g) => { m.position.add(V(x, y, z)); p.add(m); return m; };
  // 甲板（六角铝蜂窝板）+ 下面的热控箱
  const deck = add(new THREE.Mesh(new THREE.CylinderGeometry(.74, .74, .055, 6), white), 0, .62, 0); deck.rotation.y = Math.PI / 6;
  const rim = add(new THREE.Mesh(new THREE.CylinderGeometry(.755, .755, .03, 6, 1, true), alu), 0, .605, 0); rim.rotation.y = Math.PI / 6;
  const box = add(new THREE.Mesh(new THREE.CylinderGeometry(.6, .5, .22, 6), foil), 0, .475, 0); box.rotation.y = Math.PI / 6;
  // 甲板上的东西：电子箱、碟形天线、桅杆相机、折好的机械臂、气象桅杆
  add(rbox(.44, .17, .34, .03, blanket), -.12, .735, .08); add(rbox(.24, .11, .2, .02, foilS), .28, .705, -.22); add(rbox(.16, .09, .22, .02, white), -.36, .695, -.28);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(.24, 28, 10, 0, Math.PI * 2, 0, .72), M('#e8e6df', .1, .5, {side: THREE.DoubleSide})); dish.scale.y = .8; dish.rotation.x = Math.PI; dish.position.y = .24;
  const dg = new THREE.Group(); dg.add(dish, rod([0, 0, 0], [0, .16, 0], .012, alu), new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), dark)); dg.position.set(.34, .72, .2); dg.rotation.z = -.5; g.add(dg); add(rod([.3, .64, .2], [.34, .74, .2], .018, alu));
  add(rod([-.42, .64, .2], [-.42, 1.02, .2], .014, alu)); add(rbox(.13, .07, .06, .012, dark), -.42, 1.04, .2); for (const s of [-.035, .035]) { const l = add(new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .02, 14), black), -.42 + s, 1.04, .236); l.rotation.x = Math.PI / 2; }
  add(rod([-.1, .66, .44], [.42, .7, .4], .022, alu)); add(rod([.42, .7, .4], [.02, .75, .34], .018, alu)); add(rbox(.09, .06, .07, .01, copper), .0, .75, .34);
  // 两侧的球形燃料箱
  for (const s of [-1, 1]) { add(new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 22), foilS), s * .53, .47, -.02); add(new THREE.Mesh(new THREE.TorusGeometry(.203, .012, 8, 36), alu), s * .53, .47, -.02).rotation.x = Math.PI / 2; add(tube([[s * .53, .28, 0], [s * .45, .24, .1], [s * .3, .27, .2]], .01, alu)); }
  // 三组下降发动机，每组 4 台
  const flames = [], nozG = new THREE.LatheGeometry([[.012, .055], [.014, .03], [.03, 0]].map(p => new THREE.Vector2(...p)), 16), nozM = M('#6d6058', .9, .4, {side: THREE.DoubleSide});
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + Math.PI / 3, c = new THREE.Group(); c.position.set(Math.cos(a) * .42, .35, Math.sin(a) * .42); c.rotation.y = -a; g.add(c);
    c.add(rbox(.2, .05, .2, .015, dark));
    for (const [x, z] of [[-.05, -.05], [.05, -.05], [-.05, .05], [.05, .05]]) {
      const n = new THREE.Mesh(nozG, nozM); n.position.set(x, -.085, z); c.add(n);
      const f = new THREE.Mesh(flameGeo(), flameMat()); f.position.set(x, -.085, z); c.add(f); flames.push(f);
    }
  }
  // 三条腿：两根斜撑 + 一根带缓冲的主撑 + 圆盘脚
  const legs = [], pads = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3, L = new THREE.Group(), R = new THREE.Group(); R.rotation.y = -a; g.add(R); L.position.set(.56, .56, 0); R.add(L);
    const px = .42, py = -.5;
    L.add(rod([-.02, .02, 0], [px, py, 0], .026, alu, .034), rod([px * .52, py * .52, 0], [px, py, 0], .034, white, .034), rod([-.05, -.14, .24], [px * .8, py * .84, 0], .014, alu), rod([-.05, -.14, -.24], [px * .8, py * .84, 0], .014, alu));
    const pad = new THREE.Mesh(new THREE.LatheGeometry([[0, .03], [.03, .035], [.09, .03], [.135, .012], [.13, 0], [0, -.012]].map(p => new THREE.Vector2(...p)), 30), alu); pad.position.set(px, py - .04, 0); L.add(pad);
    const s = new THREE.Mesh(new THREE.SphereGeometry(.045, 16, 12), new THREE.MeshBasicMaterial({color: '#ff3a26', transparent: true, opacity: 0})); s.position.set(px, py + .06, 0); L.add(s); pads.push(s); legs.push(L);
  }
  // 太阳能板：降落时折在两侧，落稳以后才展开
  const wings = [], cellT = cells();
  for (const s of [-1, 1]) {
    const W = new THREE.Group(); W.position.set(s * .66, .645, -.02); g.add(W); const pm = new THREE.MeshStandardMaterial({map: cellT, metalness: .55, roughness: .28});
    const a = new THREE.Group(), b = new THREE.Group(); W.add(a); const p1 = rbox(.56, .02, .92, .02, pm), p2 = rbox(.5, .02, .8, .02, pm); p1.position.x = s * .28; b.position.x = s * .56; p2.position.x = s * .25; a.add(p1, b); b.add(p2); wings.push({a, b, s});
  }
  // 降落伞和后壳
  const back = new THREE.Group(), shell = new THREE.Mesh(new THREE.LatheGeometry([[.02, 1.16], [.4, 1.15], [.46, 1.12], [1.21, .2], [1.24, .08], [1.18, .08], [.42, 1.04]].map(p => new THREE.Vector2(...p)), 48), M('#b9a483', .05, .85, {side: THREE.DoubleSide}));
  shell.position.y = .5; back.add(shell); const canT = canopy(), can = new THREE.Mesh(new THREE.SphereGeometry(4.2, 48, 16, 0, Math.PI * 2, .16, 1.12), new THREE.MeshStandardMaterial({map: canT, side: THREE.DoubleSide, roughness: .9})); can.position.y = 17.4; can.scale.y = .8; back.add(can);
  const ln = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; ln.push(Math.cos(a) * .3, 1.64, Math.sin(a) * .3, Math.cos(a) * 4.02, 18.4, Math.sin(a) * 4.02); }
  back.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ln, 3)), new THREE.LineBasicMaterial({color: '#d8cfc0', transparent: true, opacity: .55})));
  shadowAll(g); flames.forEach(f => { f.castShadow = f.receiveShadow = false; });
  return {g, legs, pads, flames, wings, back};
}
function flameGeo() { const g = new THREE.CylinderGeometry(.022, .075, 1, 14, 10, true); g.translate(0, -.5, 0); return g; }
const flameMat = () => new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {k: {value: 0}, s: {value: Math.random() * 9}},
  vertexShader: 'varying float y;varying vec3 n,e;void main(){y=-position.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader: 'uniform float k,s;varying float y;varying vec3 n,e;void main(){float r=abs(dot(normalize(n),normalize(e)));float d=.55+.45*sin(y*34.-s*3.);float a=pow(r,1.6)*pow(1.-y,1.7)*k*(.55+.45*d*(1.-y));vec3 c=mix(vec3(1.,.42,.14),vec3(1.,.9,.72),pow(1.-y,3.));gl_FragColor=vec4(c*a*1.5,a);}'});
function cells() { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#0d1733'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const g = x.createLinearGradient(i * 32, j * 32, i * 32 + 32, j * 32 + 32); g.addColorStop(0, '#1b2c61'); g.addColorStop(1, '#121d45'); x.fillStyle = g; x.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); x.fillStyle = '#6f7fa8'; for (let k = 1; k < 4; k++) x.fillRect(i * 32 + 2, j * 32 + k * 8, 28, .6); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); return t; }
function canopy() { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#e9e3d6' : '#c8472e'; x.fillRect(i * 1024 / 24, 0, 43, 256); } x.fillStyle = '#e9e3d6'; x.fillRect(0, 150, 1024, 26); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// 地面：离落点越近网格越密；颜色和细碎起伏在着色器里按世界坐标算，放大也不糊
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), w); };
const CR = [[-34, -46, 15], [58, -30, 20], [24, 40, 8], [-70, 24, 26], [150, -160, 60], [-190, -120, 80], [90, 210, 70], [-60, 330, 120], [420, 60, 150], [-430, 180, 170], [14, -17, 3.2], [-13, 15, 2.6], [-22, -8, 4.2], [260, -420, 190], [-300, -520, 210]];
export function ground(x, z) {
  const d = Math.hypot(x, z); let y = (vn(x / 260, z / 260) - .5) * 34 + (vn(x / 70 + 5, z / 70) - .5) * 9 + (vn(x / 19, z / 19 + 9) - .5) * 1.5 + (vn(x / 5, z / 5) - .5) * .28;
  for (const [a, b, r] of CR) { const q = Math.hypot(x - a, z - b) / r; if (q < 2.2) y += r * .16 * (q < 1 ? q * q * 1.5 - 1.1 : .4 * Math.exp(-(q - 1) * 3.2)); }
  const base = (vn(0, 0) - .5) * 34 + (vn(5, 0) - .5) * 9; return lerp(0, y - base, smooth(3, 26, d));
}
export function makeMars(host) {
  const S = makeStage(host, {fov: 36, exposure: 1.02, orbit: {yaw: .5, pitch: .06, min: -.1, max: .8}}); if (!S) return null;
  const {scene, camera, r} = S;
  scene.environment = studioEnv(r, '#d8a987', '#6b3d28', [[4, 4, 2, 12], [-4, 2, -3, 2]]); scene.environmentIntensity = .75;
  scene.fog = new THREE.FogExp2('#c18f6c', .00062);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {sun: {value: V(.55, .5, .45).normalize()}},
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 sun;varying vec3 d;void main(){vec3 v=normalize(d);float h=clamp(v.y,0.,1.);vec3 c=mix(vec3(.757,.561,.424),vec3(.443,.306,.231),pow(h,.6));float s=max(dot(v,sun),0.);c+=vec3(.16,.19,.24)*pow(s,20.)+vec3(1.,.97,.92)*smoothstep(.99965,.9998,s);gl_FragColor=vec4(c,1.);}'})); scene.add(sky);
  const sun = new THREE.DirectionalLight('#ffe9d0', 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -5; sc.right = sc.top = 5; sc.near = 1; sc.far = 60; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
  // 地形
  const N = 220, pos = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const f = t => { const u = t / N * 2 - 1; return Math.sign(u) * (Math.abs(u) ** 3.2 * 3600 + Math.abs(u) * 34); }, x = f(i), z = f(j); pos.push(x, ground(x, z), z); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const tg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  const tm = new THREE.MeshStandardMaterial({color: '#fff', roughness: .97, metalness: 0});
  tm.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 wp;
float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p,float d){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*nn(p);p=p*2.13+7.1;a*=.5;}return s;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float vd=length(vViewPosition);float n1=fb(wp.xz*.012,vd),n2=fb(wp.xz*.35,vd),n3=mix(fb(wp.xz*6.,vd),.5,smoothstep(10.,60.,vd));
vec3 dust=vec3(.40,.205,.125),darkr=vec3(.17,.092,.066),lite=vec3(.52,.32,.22),ice=vec3(.64,.56,.52);
vec3 cc=mix(darkr,dust,smoothstep(.26,.56,n1*.6+n2*.4));cc=mix(cc,lite,smoothstep(.5,.78,n2*.5+n3*.5)*.55);cc=mix(cc,ice,smoothstep(.52,.74,n1+(n2-.5)*.5+(n3-.5)*.35)*.42);cc*=.72+.56*n3;
diffuseColor.rgb=cc;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float e=.03,f=1.-smoothstep(6.,45.,length(vViewPosition));vec2 q=wp.xz*4.;float a=fb(q,0.),bx=fb(q+vec2(e*4.,0.),0.)-a,bz=fb(q+vec2(0.,e*4.),0.)-a;vec3 b=vec3(-bx,0.,-bz)/e*.16*f;normal=normalize(normal+(viewMatrix*vec4(b,0.)).xyz);}`);
  };
  const terrain = new THREE.Mesh(tg, tm); terrain.receiveShadow = true; scene.add(terrain);
  // 石头
  const r0 = new THREE.IcosahedronGeometry(1, 4); r0.deleteAttribute('uv'); r0.deleteAttribute('normal'); const rg = mergeVertices(r0, 1e-3), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = .62 + .55 * vn(x * 1.7 + 9, y * 1.7 + z * 1.4) + .2 * vn(x * 5 + 3, y * 5 + z * 4); rp.setXYZ(i, x * k, y * k * .7, z * k); } rg.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({color: '#6b3a26', roughness: .95}), 420), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), rc = new THREE.Color();
  for (let i = 0; i < 420; i++) { const a = hash(i, 1) * 6.283, d = 3.4 + hash(i, 2) ** 2 * 130, x = Math.cos(a) * d, z = Math.sin(a) * d, s = (.05 + hash(i, 3) ** 3 * .55) * (1 + d / 60); q.setFromEuler(new THREE.Euler(hash(i, 4) * .6, hash(i, 5) * 6, hash(i, 6) * .6)); m4.compose(V(x, ground(x, z) + s * .12, z), q, V(s * (1 + hash(i, 7)), s, s)); rocks.setMatrixAt(i, m4); rocks.setColorAt(i, rc.set('#7a4630').lerp(new THREE.Color('#3a221a'), hash(i, 8))); }
  rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);

  const foilN = normalFrom(noiseCanvas(256, 5, 3), 5, 2), LM = buildLander(foilN), ship = new THREE.Group(); ship.add(LM.g); scene.add(ship); scene.add(LM.back);
  const glow = new THREE.PointLight('#ff9a55', 0, 14, 1.6); glow.position.y = -.2; ship.add(glow);
  // 扬尘 + 残片
  const DN = 90, dust = []; for (let i = 0; i < DN; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: puff(), color: '#c08a68', transparent: true, opacity: 0, depthWrite: false, rotation: hash(i, 11) * 6})); s.visible = false; scene.add(s); dust.push(s); }
  const DB = 46, deb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .3, .7), new THREE.MeshStandardMaterial({color: '#b9b2a4', metalness: .7, roughness: .4}), DB); deb.castShadow = true; deb.visible = false; scene.add(deb);

  const look = V(0, 0, 0), W = {S, LM, ship};
  // f = 仿真的一帧；time = 这一帧的秒；res = 整次飞行结果
  W.pose = (f, time, res) => {
    const after = f.contact >= 0 ? time - f.contact : -1, crash = res.out === 'crash' && after >= 0, tip = res.out === 'tip' && after > 1.1, sway = f.chute ? Math.sin(time * 1.7) * .06 : Math.sin(time * 3.1) * .012 * (f.on ? 1 : 0);
    const cr = crash ? smooth(0, .16, after) : 0, tp = tip ? smooth(1.1, 2.3, after) : 0;
    ship.position.set(0, f.h, 0); ship.rotation.set(sway + (f.jolt ? Math.sin(time * 190) * .02 : 0), 0, sway * .6 + cr * .34 + tp * 1.72);
    if (crash) ship.position.y = -.28 * cr + Math.max(0, Math.sin(Math.min(1, after / .5) * Math.PI)) * .16; if (tip) ship.position.y = tp * .62;
    // 腿：0.2~0.7 秒弹开；撞毁时压塌
    const lg = smooth(.18, .56, time); LM.legs.forEach((l, i) => { l.rotation.z = lerp(-.98, 0, lg) + (lg > .9 && time < .9 ? Math.sin(time * 70) * .05 * (1 - (time - .5) * 2.5) : 0) + cr * [.9, .45, 1.1][i]; });
    LM.pads.forEach(p => { p.material.opacity = f.jolt || f.contact >= 0 && after < .5 ? .9 : 0; p.scale.setScalar(f.jolt ? 1.9 : 1.2); });
    // 太阳能板：安全着陆 0.8 秒后展开
    const op = res.out === 'safe' && after > 0 ? smooth(.8, 2.5, after) : 0; LM.wings.forEach(({a, b, s}) => { a.rotation.z = s * lerp(1.72, 0, op); b.rotation.z = s * lerp(-3.02, 0, op); });
    const pw = f.on ? 1 : 0, thr = f.on ? clamp(.65 + (f.v < 3 ? .1 : .25), 0, 1) : 0; LM.flames.forEach((l, i) => { const k = thr * (.8 + .2 * Math.sin(time * 61 + i * 2.4)); l.visible = pw > 0; l.scale.set(1, .5 + k * .75, 1); l.material.uniforms.k.value = k; l.material.uniforms.s.value = time * 14 + i; });
    glow.intensity = pw * 7;
    // 伞和后壳：甩掉以后往上飘走
    LM.back.visible = f.h > 900 && !crash; LM.wings.forEach(w => { w.a.visible = f.st !== 'leg' || f.on; }); if (f.chute || f.st === 'leg') { LM.back.position.copy(ship.position); LM.back.rotation.copy(ship.rotation); W.tb = time; W.hb = f.h; } else { const k = time - (res.tGo ?? 1.5); LM.back.position.set(k * 2.4, f.h + 4 * k * k + k * 9, -k * 3); LM.back.rotation.set(.1 * k, 0, -.08 * k); }
    // 灰尘
    const near = f.on && f.h < 16 ? smooth(16, 3, f.h) : 0;
    dust.forEach((s, i) => {
      const a = i * 2.399, sp = hash(i, 21); let r = 0, y = 0, o = 0, sz = 1;
      if (crash) { const t = after; r = (1 - Math.exp(-t * 2.2)) * (2.6 + sp * 7.5); y = .3 + Math.sin(Math.min(1, t / 2.4) * 1.57) * (.6 + sp * 3.4); o = .5 * Math.exp(-t * .62) * smooth(0, .06, t); sz = 1.3 + t * 1.9 + sp * 1.4; }
      else if (near) { const c = (time * (.55 + sp * .5) + sp * 7) % 1; r = .9 + c * (5 + sp * 4); y = .1 + c * .8 * sp; o = near * .3 * (1 - c) * smooth(0, .15, c); sz = .7 + c * 2.6; }
      else if (after > 0 && after < 2.4) { r = 2 + after * 2.5 + sp * 4; y = .25 + sp * .8; o = .17 * (1 - after / 2.4); sz = 2.6 + after; }
      s.visible = o > .004; if (s.visible) { const x = Math.cos(a) * r, z = Math.sin(a) * r; s.position.set(x, ground(x, z) + y, z); s.scale.setScalar(sz); s.material.opacity = o; }
    });
    deb.visible = crash; if (crash) for (let i = 0; i < DB; i++) { const a = hash(i, 31) * 6.283, sp = 1.5 + hash(i, 32) * 5.5, up = 2 + hash(i, 33) * 5, g = 3.71, tl = 2 * up / g, t = Math.min(after, tl), x = Math.cos(a) * sp * t, z = Math.sin(a) * sp * t, s = .04 + hash(i, 34) * .13; q.setFromEuler(new THREE.Euler(t * 7 * hash(i, 35), t * 5, t * 6 * hash(i, 36))); m4.compose(V(x, ground(x, z) + Math.max(.02, up * t - g * t * t / 2), z), q, V(s, s, s)); deb.setMatrixAt(i, m4); } deb.instanceMatrix.needsUpdate = true;
    sun.target.position.copy(ship.position); sun.position.copy(ship.position).add(V(11, 10, 9)); sky.position.set(0, ship.position.y, 0);
    // 镜头：吊伞时拉远看见伞，接近地面时放低
    const o = S.orbit, intro = 1 - smooth(0, .42, time), far = f.chute ? 1 : f.st !== 'leg' && f.h > 900 ? 1 - smooth(1.5, 3.4, time) : 0, low = smooth(70, 4, f.h), wide = S.portrait ? 1.28 : 1;
    const dist = (lerp(6.2, 6.8, low) + far * (time < .9 ? 3 * smooth(.8, 1.6, time) : 3) + (crash || tip ? 1.8 : 0) + intro * 25) * wide * o.dist, pit = clamp(o.pitch + lerp(.1, .13, low), -.12, 1), cy = lerp(.55, .85, low) + far * .8;
    const aim = V(0, f.h + cy + (crash ? .3 : 0) + intro * 9.6, 0); look.copy(aim);
    camera.position.set(Math.sin(o.yaw) * Math.cos(pit) * dist, aim.y + Math.sin(pit) * dist, Math.cos(o.yaw) * Math.cos(pit) * dist); const gy = ground(camera.position.x, camera.position.z) + .3; if (camera.position.y < gy) camera.position.y = gy;
    camera.lookAt(look);
  };
  return W;
}
