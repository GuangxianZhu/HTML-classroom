// 第 3 批的场景：试验台（冰面 / 地砖 / 月球）和一套道具：手推车、铁块、弹簧、人、秤、架子、电梯井、斜坡、拖车绳。
// 道具不挑场景：直路和高台上写 view.props 也能摆。平面画法在 bench2.js，加一种道具两边都要写。
import * as THREE from 'three';
import { LIFT, SLOPE_L } from '../world/params.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M = (o) => new THREE.MeshStandardMaterial(o), UP = V(0, 1, 0), TAN = Math.tan(15 * Math.PI / 180);
let seed = 23; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const mesh = (geo, m, x = 0, y = 0, z = 0, cast = true) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = cast; k.receiveShadow = true; return k; };
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z), cyl = (r, h, m, x, y, z, r2 = r, n = 20) => mesh(new THREE.CylinderGeometry(r2, r, h, n), m, x, y, z), cap = (r, l, m, x, y, z) => mesh(new THREE.CapsuleGeometry(r, l, 8, 16), m, x, y, z);
const plate = (s, bg = '#f4efe2', c = '#26323b', w = 256, h = 128) => tex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = c; g.font = `700 ${h * .5}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2, w * .92); });
const steel = M({ color: 0xaeb6bb, roughness: .3, metalness: .85 }), dark = M({ color: 0x2b3137, roughness: .6, metalness: .3 }), iron = M({ color: 0x5b646b, roughness: .45, metalness: .7 }), rubber = M({ color: 0x17181a, roughness: .9 }), skin = M({ color: 0xe2ae86, roughness: .7 }), hair = M({ color: 0x2a201a, roughness: .9 }), wood = M({ map: tex(256, 256, (g) => { g.fillStyle = '#c69a63'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(110,70,30,${.06 + rnd() * .14})`; g.fillRect(0, rnd() * 256, 256, 1 + rnd() * 3); } }), roughness: .75 });
const between = (o, a, b) => { o.position.set(...a); const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1e-3; o.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l)); return l; };
const coil = (() => { const p = []; for (let i = 0; i <= 14 * 16; i++) { const a = i / 16 * Math.PI * 2; p.push(V(Math.cos(a) * .055, i / 224, Math.sin(a) * .055)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14 * 16, .011, 6); })();
/** 铁块多大：质量越大越大 */
export const blockSize = (m) => .3 * Math.cbrt(m);

// 每种道具：make(参数) → { g, set(参数) }；key 里写的参数变了才重做，别的参数每帧直接改
const KIND = {
  cart: { make() {
    const g = new THREE.Group(), net = tex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.strokeStyle = '#d4dadd'; c.lineWidth = 7; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 128); c.moveTo(0, i * 32); c.lineTo(128, i * 32); c.stroke(); } }); net.wrapS = net.wrapT = THREE.RepeatWrapping;
    const wire = (rx, ry) => { const t = net.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return M({ map: t, alphaTest: .4, metalness: .7, roughness: .3, side: THREE.DoubleSide }); }, p = (w, h, x, y, z, ry, m) => { const o = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z); o.rotation.y = ry; g.add(o); return o; };
    p(1.1, .42, 0, .72, .29, 0, wire(3, 1)); p(1.1, .42, 0, .72, -.29, 0, wire(3, 1)); p(.58, .42, .55, .72, 0, Math.PI / 2, wire(1.6, 1)); p(.58, .42, -.55, .72, 0, Math.PI / 2, wire(1.6, 1)); const b = p(1.1, .58, 0, .52, 0, 0, wire(3, 1.6)); b.rotation.x = -Math.PI / 2;
    for (const z of [-.29, .29]) { g.add(box(1.14, .03, .03, steel, 0, .94, z), box(1.0, .035, .035, steel, 0, .24, z), box(.03, .5, .03, steel, -.5, .47, z), box(.03, .3, .03, steel, .42, .38, z)); const h = box(.32, .03, .03, steel, -.66, 1.0, z); h.rotation.z = -.4; g.add(h); }
    const hd = cyl(.022, .66, M({ color: 0xc8281c, roughness: .5 }), -.8, 1.06, 0); hd.rotation.x = Math.PI / 2; g.add(hd); const ws = []; for (const x of [-.46, .44]) for (const z of [-.24, .24]) { const w = new THREE.Group(); w.position.set(x, .09, z); const t = cyl(.09, .04, rubber, 0, 0, 0); t.rotation.x = Math.PI / 2; w.add(t, box(.12, .03, .045, steel, 0, 0, 0)); ws.push(w); g.add(w, box(.03, .14, .06, dark, x, .18, z)); }
    const cardM = M({ map: tex(256, 256, (c) => { c.fillStyle = '#c1935c'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(235,215,170,.75)'; c.fillRect(0, 112, 256, 30); c.fillStyle = '#4a3420'; c.font = `700 46px ${FONT}`; c.textAlign = 'center'; c.fillText('20 千克', 128, 92); c.strokeStyle = 'rgba(80,50,20,.6)'; c.lineWidth = 6; c.strokeRect(2, 2, 252, 252); }), roughness: .9 }), bx = [[-.25, .75], [.25, .75], [-.25, 1.2], [.25, 1.2], [0, 1.65]].map(([x, y]) => { const o = box(.45, .44, .5, cardM, x, y, 0); g.add(o); return o; });
    return { g, set(q) { g.position.set(q.x, 0, q.z || 0); bx.forEach((o, i) => { o.visible = i < (q.boxes || 0); }); for (const w of ws) w.rotation.z = -q.x / .09; } };
  } },
  block: { key: (p) => `${p.m}${p.name || ''}${p.wood ? 'w' : ''}`, make(p) {
    const g = new THREE.Group(), a = p.size || blockSize(p.m), side = p.wood ? wood : iron, face = M({ map: plate(p.name ?? `${p.m} 千克`, p.wood ? '#d8b07a' : '#e8ebec', '#1c242b'), roughness: .6 }), f = mesh(new THREE.PlaneGeometry(a * .84, a * .42), face, 0, a / 2, a / 2 + .004, false); g.add(box(a, a, a, side, 0, a / 2, 0), f, mesh(new THREE.TorusGeometry(.035, .01, 8, 20), steel, p.hang ? 0 : a / 2 + .03, p.hang ? a + .03 : a / 2, 0)); return { g, set(q) { g.position.set(q.x, q.y || 0, q.z || 0); } };
  } },
  ball: { key: (p) => `${p.r}`, make(p) { const m = M({ color: p.c || '#7b858c', metalness: .75, roughness: .28 }), g = mesh(new THREE.SphereGeometry(p.r, 32, 22), m); return { g, set(q) { m.color.set(q.c || '#7b858c'); g.position.set(q.x, q.y + p.r, q.z || 0); } }; } },
  /** 弹簧秤：a 是挂钩那头，b 是手拿的那头 */
  spring: { make() { const g = new THREE.Group(), c = mesh(coil, steel), t = mesh(new THREE.CylinderGeometry(.075, .075, .26, 24), M({ color: 0xf28a12, roughness: .4 })), r = mesh(new THREE.TorusGeometry(.07, .014, 10, 26), steel), k = mesh(new THREE.CylinderGeometry(.012, .012, .1, 8), steel); g.add(c, t, r, k); return { g, set(q) { const l = Math.max(.5, between(g, q.a, q.b)); k.position.y = .05; c.position.y = .08; c.scale.set(1, Math.max(.05, l - .44), 1); t.position.y = l - .25; r.position.y = l - .05; } }; } },
  rope: { make() { const m = M({ color: 0xd8a23c, roughness: .9 }), g = mesh(new THREE.CylinderGeometry(.03, .03, 1, 10).translate(0, .5, 0), m); return { g, set(q) { g.scale.set(1, between(g, q.a, q.b), 1); } }; } },
  /** 人：h 多高，dir 脸朝哪边，arm 手往前伸多少（0～1），lean 往前倾，bag 背几袋沙，skate 穿不穿冰鞋 */
  person: { key: (p) => `${p.h}${p.c}`, make(p) {
    const g = new THREE.Group(), b = new THREE.Group(), kid = p.h < 1.5, cl = M({ color: p.c || '#2f6f9e', roughness: .85 }), pants = M({ color: 0x39424c, roughness: .9 }), sk = p.h / 1.75; g.add(b); b.scale.setScalar(sk);
    for (const z of [-.1, .1]) { b.add(cap(.075, .34, pants, 0, .66, z), cap(.058, .32, pants, 0, .29, z)); const s = box(.26, .09, .1, dark, .05, .06, z); b.add(s); }
    const T = new THREE.Group(); T.position.y = .86; b.add(T); const to = cap(.145, .34, cl, 0, .28, 0); to.scale.set(.85, 1, 1.25); T.add(to, cap(.05, .06, skin, 0, .6, 0)); const hd = new THREE.Group(); hd.position.set(.01, .76, 0); hd.scale.setScalar(kid ? 1.22 : 1); const he = mesh(new THREE.SphereGeometry(.115, 26, 18), skin); he.scale.set(1, 1.15, .9); const ha = mesh(new THREE.SphereGeometry(.123, 26, 14, 0, 6.3, 0, 1.55), hair, -.012, .025, 0); ha.rotation.z = .32; hd.add(he, ha, mesh(new THREE.SphereGeometry(.018, 8, 6), skin, .115, -.01, 0)); for (const z of [-.04, .04]) hd.add(mesh(new THREE.SphereGeometry(.013, 8, 6), hair, .104, .025, z)); T.add(hd);
    const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(0, .46, s * .2); a.add(cap(.045, .2, cl, 0, -.14, 0), cap(.036, .2, skin, 0, -.4, 0), mesh(new THREE.SphereGeometry(.045, 12, 10), skin, 0, -.55, 0)); T.add(a); return a; });
    const bag = box(.2, .4, .3, M({ color: 0xb98a55, roughness: .95 }), -.24, .3, 0); T.add(bag); const bl = [-.1, .1].map((z) => { const o = box(.32, .05, .012, steel, .04, .02, z); b.add(o); return o; });
    return { g, set(q) { g.position.set(q.x, q.y || 0, q.z || 0); g.rotation.y = (q.dir || 1) < 0 ? Math.PI : q.yaw || 0; T.rotation.z = -(q.lean || 0); arms.forEach((a) => { a.rotation.z = (q.arm || 0) * 1.5; }); bag.visible = q.bag > 0; bag.scale.set(.5 + (q.bag || 0) * .22, .55 + (q.bag || 0) * .12, 1); bl.forEach((o) => { o.visible = !!q.skate; }); } };
  } },
  /** 体重秤：上面站人 */
  scale: { make() { const g = new THREE.Group(); g.add(box(.52, .05, .52, M({ color: 0xe8ebec, roughness: .35 }), 0, .025, 0), box(.46, .012, .46, rubber, 0, .055, 0)); return { g, set(q) { g.position.set(q.x, q.y || 0, q.z || 0); } }; } },
  /** 数字屏：字变了才重画 */
  screen: { make(p) { const c = document.createElement('canvas'); c.width = 320; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const w = p.w || .9, g = new THREE.Group(); g.add(box(w + .06, w * .4 + .06, .05, dark, 0, 0, -.03), mesh(new THREE.PlaneGeometry(w, w * .4), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0, .002, false)); let old = null; return { g, set(q) { g.position.set(q.x, q.y, q.z || 0); if (q.text !== old) { old = q.text; const k = c.getContext('2d'); k.fillStyle = '#0d1a14'; k.fillRect(0, 0, 320, 128); k.fillStyle = q.bad ? '#ff7a5c' : '#7dffb0'; k.font = `700 74px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(q.text, 160, 68, 300); t.needsUpdate = true; } } }; } },
  /** 架子：两根立柱一根横梁 */
  frame: { key: (p) => `${p.w}_${p.h}`, make(p) { const g = new THREE.Group(), m = M({ color: 0xe0a21c, roughness: .5, metalness: .3 }); for (const x of [-1, 1]) g.add(box(.12, p.h, .12, m, x * p.w / 2, p.h / 2, 0), box(.5, .08, .9, m, x * p.w / 2, .04, 0)); g.add(box(p.w + .12, .14, .14, m, 0, p.h, 0)); return { g, set(q) { g.position.set(q.x, 0, q.z || 0); } }; } },
  /** 地上一条线（或一块地方） */
  mark: { key: (p) => `${p.w || .12}`, make(p) { const m = M({ color: 0xf28a12, roughness: .6, polygonOffset: true, polygonOffsetFactor: -3 }), g = mesh(new THREE.PlaneGeometry(p.w || .12, 2.6).rotateX(-Math.PI / 2), m, 0, .012, 0, false); return { g, set(q) { m.color.set(q.c || '#f28a12'); g.position.set(q.x, .012, q.z || 0); } }; } },
  /** 电梯井和轿厢：y 是轿厢地板多高。一层 4 米 */
  lift: { make() {
    const g = new THREE.Group(), H = 29, conc = M({ color: 0xb9b5aa, roughness: .95 }), car = this.car = new THREE.Group(), wall = M({ color: 0xc7ced2, roughness: .35, metalness: .55 }), floor = M({ color: 0x5d5046, roughness: .8 }); g.add(box(3.4, H, .2, conc, 0, H / 2, -1.5), box(.25, H, 1.6, conc, -1.75, H / 2, -.8), box(.25, H, 1.6, conc, 1.75, H / 2, -.8));
    for (let i = 0; i < 7; i++) { const s = mesh(new THREE.PlaneGeometry(1.1, .55), new THREE.MeshBasicMaterial({ map: plate(`${i + 1} 楼`, '#26323b', '#fff') }), -1.2, i * LIFT.floor + 3.1, -1.385, false); g.add(s, box(3.4, .16, .3, M({ color: 0xf2c230, roughness: .7 }), 0, i * LIFT.floor - .08, -1.3)); } for (const x of [-1.42, 1.42]) g.add(box(.07, H, .1, steel, x, H / 2, -.9));
    car.add(box(2.5, .12, 1.7, floor, 0, -.06, -.45), box(2.5, .1, 1.7, wall, 0, 2.55, -.45), box(2.5, 2.5, .05, wall, 0, 1.25, -1.28), box(.05, 2.5, 1.7, wall, -1.24, 1.25, -.45), box(.05, 2.5, 1.7, wall, 1.24, 1.25, -.45), mesh(new THREE.BoxGeometry(1.6, .03, .5), new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), 0, 2.49, -.5, false)); const rp = mesh(new THREE.CylinderGeometry(.03, .03, 1, 8).translate(0, .5, 0), dark); g.add(car, rp);
    return { g, set(q) { car.position.y = q.y; rp.position.set(0, q.y + 2.6, -.45); rp.scale.y = Math.max(.1, H + 1 - q.y - 2.6); } };
  } },
  /** 斜坡：沿坡 10 米，右边那头升高 rise 米。坡底在 x = 0 */
  slope: { make() {
    const g = new THREE.Group(), road = M({ color: 0x6b6e72, roughness: .92 }), deck = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(1, 0); sh.lineTo(1, 1); const fill = mesh(new THREE.ExtrudeGeometry(sh, { depth: 3.3, bevelEnabled: false }).translate(0, 0, -1.65), M({ color: 0xc9c3b6, roughness: .95 })); deck.add(box(SLOPE_L, .1, 3.5, road, SLOPE_L / 2, -.05, 0)); for (const z of [-1.68, 1.68]) deck.add(box(SLOPE_L, .012, .1, M({ color: 0xe9e9e2 }), SLOPE_L / 2, .004, z)); for (let i = 1; i < 10; i++) deck.add(box(.06, .012, .7, M({ color: 0xf2c230 }), i, .005, 1.35));
    const flat = box(9, .1, 3.5, road, -4.5, -.045, 0), pole = box(.14, 1, .14, M({ color: 0xc8281c, roughness: .6 }), 0, .5, 0), tip = mesh(new THREE.SphereGeometry(.24, 24, 16), M({ color: 0xf28a12, roughness: .4, emissive: 0x6a3400, emissiveIntensity: .4 })); g.add(fill, deck, flat, pole, tip);
    const top = box(5, .1, 3.5, road, 0, 0, 0), leg = box(4.7, 1, 3.2, M({ color: 0xc9c3b6, roughness: .95 }), 0, 0, 0); g.add(top, leg);
    return { g, set(q) { const r = Math.max(.001, q.rise), a = Math.asin(r / SLOPE_L), w = Math.cos(a) * SLOPE_L; deck.rotation.z = a; fill.scale.set(w, r, 1); fill.visible = r > .02; fill.position.y = -.06; pole.position.set(w + .25, r / 2, 1.65); pole.scale.y = r; pole.visible = r > .05; tip.position.set(w, r + .1, 1.75); tip.visible = !!q.grab; top.visible = leg.visible = !!q.top; top.position.set(w + 2.5, r - .05, 0); leg.scale.y = Math.max(.01, r - .12); leg.position.set(w + 2.5, (r - .12) / 2, 0); if (q.top) pole.visible = false; road.color.set({ dry: 0x6b6e72, wet: 0x3a3f45, ice: 0xc3d9e6 }[q.road || 'dry']); road.roughness = q.road === 'ice' ? .15 : q.road === 'wet' ? .3 : .92; } };
  } },
};
/** 坡上离坡底 d 米的地方：位置和歪多少 */
export const onSlope = (d, rise) => { const a = Math.asin(rise / SLOPE_L); return { x: Math.cos(a) * d, y: Math.sin(a) * d, a }; };

export class Props {
  constructor(st) { this.st = st; this.pool = []; }
  /** props = [{ k: 种类, … }]；k: 'car' 用舞台里的那辆车，tilt 是跟着坡歪多少 */
  update(list) {
    let n = 0; list.forEach((p, i) => {
      if (p.k === 'car') { const c = this.st.car(6 + n++, p.color), s = p.s || {}; c.place(p.x, p.z || 0, 0, { wheel: s.wheel || 0, pitch: 0, crush: 0, roll: 0, turn: 0 }, p.brake); c.g.position.y = p.y || 0; c.g.rotation.z = p.tilt || 0; return; }
      const K = KIND[p.k], key = p.k + (K.key ? K.key(p) : ''); let o = this.pool[i]; if (!o || o.key !== key) { if (o) this.st.scene.remove(o.g); o = this.pool[i] = K.make(p); o.key = key; this.st.scene.add(o.g); } o.g.visible = true; o.set(p);
    });
    for (let i = 0; i < this.pool.length; i++) if (this.pool[i] && (i >= list.length || list[i].k === 'car')) this.pool[i].g.visible = false;
  }
}

/** 试验台：一大片地面和远处的墙。view = { floor: 'ice' | 'tile' | 'moon', props, cam: { c, w, h, yaw, el } } */
export class Bench {
  constructor(st) {
    this.st = st; this.bg = 'hall'; this.fog = [45, 170]; const g = this.g = new THREE.Group(), t = tex(512, 512, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { c.fillStyle = rnd() < .5 ? 'rgba(90,100,106,.07)' : 'rgba(255,255,255,.12)'; c.fillRect(rnd() * 512, rnd() * 512, 3, 3); } c.strokeStyle = 'rgba(70,80,88,.4)'; c.lineWidth = 3; c.strokeRect(0, 0, 512, 512); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(120, 60); this.tile = t;
    const it = tex(512, 512, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(120,160,185,${.1 + rnd() * .25})`; c.lineWidth = 1 + rnd() * 1.5; c.beginPath(); const x = rnd() * 512, y = rnd() * 512; c.moveTo(x, y); c.quadraticCurveTo(x + rnd() * 90, y + rnd() * 60, x + rnd() * 240 - 60, y + rnd() * 120 - 60); c.stroke(); } }); it.wrapS = it.wrapT = THREE.RepeatWrapping; it.repeat.set(24, 12); this.iceT = it;
    const mt = tex(512, 512, (c) => { c.fillStyle = '#d9d9d6'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { const x = rnd() * 512, y = rnd() * 512, r = 2 + rnd() * rnd() * 34, q = c.createRadialGradient(x, y, r * .2, x, y, r); q.addColorStop(0, 'rgba(70,70,70,.4)'); q.addColorStop(.8, 'rgba(110,110,108,.2)'); q.addColorStop(.92, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(10, 5); this.moonT = mt;
    this.fm = M({ map: t, roughness: .6 }); g.add(mesh(new THREE.PlaneGeometry(240, 120).rotateX(-Math.PI / 2), this.fm, 0, -.001, 0, false)); this.wall = mesh(new THREE.PlaneGeometry(240, 34), M({ map: tex(512, 256, (c) => { const q = c.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#dfe5e7'); q.addColorStop(1, '#bcc5c9'); c.fillStyle = q; c.fillRect(0, 0, 512, 256); }), roughness: 1 }), 0, 17, -14, false); g.add(this.wall);
    const sp = [], sc = []; for (let i = 0; i < 700; i++) { sp.push(rnd() * 240 - 120, rnd() * 70, -90); const k = .4 + rnd() * .6; sc.push(k, k, k); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, fog: false })); g.add(this.stars); this.sun = { c: [0, 0, 0], s: 8, far: 90, dir: [7, 18, 14] };
  }
  update(v) {
    const f = v.floor || 'tile', st = this.st; if (this.f !== f || st.benchF !== f) { this.f = st.benchF = f; this.fm.map = { tile: this.tile, ice: this.iceT, moon: this.moonT }[f]; this.fm.color.set({ tile: 0xb4b9bb, ice: 0xcfe4ef, moon: 0x9a9a97 }[f]); this.fm.roughness = f === 'ice' ? .12 : f === 'moon' ? 1 : .6; this.fm.needsUpdate = true; this.stars.visible = f === 'moon'; this.wall.visible = f !== 'moon'; st.scene.background = new THREE.Color(f === 'moon' ? 0x05070b : 0xc6cfd3); st.scene.fog = f === 'moon' ? null : new THREE.Fog(0xc6cfd3, 45, 170); }
    const c = v.cam.c || [0, 1, 0]; this.sun.c = c; this.sun.s = Math.max(6, (v.cam.w || 8) * .8, (v.cam.h || 4) * .8);
  }
  cam(v, asp) { const c = v.cam, p = c.c || [0, 1, 0], yaw = c.yaw ?? -.18, el = c.el ?? .12, d = Math.max((c.h || 4) / 2 / TAN, (c.w || 8) / 2 / TAN / asp); return { eye: V(p[0] + Math.sin(yaw) * Math.cos(el) * d, p[1] + Math.sin(el) * d, (p[2] || 0) + Math.cos(yaw) * Math.cos(el) * d), look: V(...p), rigid: c.rigid }; }
}
