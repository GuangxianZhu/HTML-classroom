// 显微镜窗口。单位 um。晶圆正面在 y = 0，硅往下；翻面以后正面朝下，硅往上。
import * as THREE from 'three';
import { named } from './look.js';
import { VIA, WAFER_T, holeR, fill, reveal, ETCH } from './core.js';

const D = 34;                                         // 往里多厚
const X3 = [-24, 0, 24], X5 = [-40, -20, 0, 20, 40];

// 挖了孔的硅块。holes: [{x, d, r(y)}]，y 是离孔口的深度
function silicon(kit, G, W, T, holes, matFace, matWall) {
  const s = new THREE.Shape(); s.moveTo(-W / 2, 0);
  const rows = holes.map((h) => { const n = h.n || 60, a = [], ys = [], cap = Math.min(h.d * 0.5, h.r(0) * 0.7); for (let i = 0; i <= n; i++) ys.push((h.d - cap) * i / n); for (let i = 1; i <= 10; i++) ys.push(h.d - cap * Math.cos(i / 10 * Math.PI / 2)); for (const y of ys) { a.push([Math.max(0.02, h.r(y) * (h.d - y < h.r(0) * 0.7 ? Math.sqrt(Math.max(0, 1 - (1 - (h.d - y) / (h.r(0) * 0.7)) ** 2)) : 1)), -y]); } return a; });
  holes.forEach((h, k) => { const a = rows[k]; a.forEach(([r, y]) => s.lineTo(h.x - r, y)); for (let i = a.length - 1; i >= 0; i--) s.lineTo(h.x + a[i][0], a[i][1]); });
  s.lineTo(W / 2, 0); s.lineTo(W / 2, -T); s.lineTo(-W / 2, -T); s.closePath();
  const put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.userData.own = true; o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  put(new THREE.ShapeGeometry(s), matFace);
  const deep = Math.max(0, ...holes.map((h) => h.d)); if (T - deep > 1) put(new THREE.PlaneGeometry(W, T - deep), matFace).position.set(0, -(T + deep) / 2, -0.04);   // 垫在三角形接缝后面
  holes.forEach((h, k) => { if (h.d > 0.1) put(new THREE.LatheGeometry(rows[k].map(([r, y]) => new THREE.Vector2(r, y)), 28, Math.PI / 2, Math.PI), matWall).position.x = h.x; });
  const t = new THREE.Shape(); t.moveTo(-W / 2, 0);     // 顶面：前沿被孔咬掉半个圆
  holes.forEach((h, k) => { const r = h.d > 0.1 ? rows[k][0][0] : 0; if (r > 0.1) { t.lineTo(h.x - r, 0); t.absarc(h.x, 0, r, Math.PI, 0, true); } });
  t.lineTo(W / 2, 0); t.lineTo(W / 2, D); t.lineTo(-W / 2, D); t.closePath();
  put(new THREE.ShapeGeometry(t), matFace.top || matFace).rotation.x = -Math.PI / 2;
  const q = (w, h, x, y, z, ry, rx = 0) => { const o = put(new THREE.PlaneGeometry(w, h), matFace); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); };
  q(D, T, W / 2, -T / 2, -D / 2, Math.PI / 2); q(D, T, -W / 2, -T / 2, -D / 2, -Math.PI / 2); q(W, T, 0, -T / 2, -D, Math.PI); q(W, D, 0, -T, -D / 2, 0, Math.PI / 2);
}

// ---------------------------------------------------------------- 主角：一小块剖面
// 参数：vias 3 / 5，depth 挖了多深（0 = 还没挖），tau / protect 孔壁，cu 'none' | 'full' | {b, u}，fet beol bumpF bumpB，
//       flip，T 剩下的硅厚，etched 露铜刻蚀深度，depths 每孔深度，carrier
function micro(kit, p0) {
  const G = new THREE.Group(); kit.add(G);
  const face = named('silicon', 0.9, { color: '#707d92', roughness: 0.4, metalness: 0.35 }), wall = named('silicon', 0.9, { color: '#4d5a70', roughness: 0.34, metalness: 0.5, side: THREE.BackSide });
  const cu = named('copper', 0.6), hot = named('copper', 0.6, { color: '#ff8f4d', emissive: '#ff5a14', emissiveIntensity: 0.38 });
  const liner = named('oxide', 1, { color: '#dbe6f2', opacity: 1, transparent: false }), ox = named('oxide', 1, { color: '#8fa1b8', transparent: false, roughness: 0.45 }), metal = named('gold', 1, { color: '#d9a65a' });
  const solder = named('solder', 1), glue = named('glass', 1, { color: '#7fb0c0', opacity: 0.42, depthWrite: false }), carr = named('glass', 1, { color: '#9fc4cc', opacity: 0.5 }), fetM = named('wordline', 1), bad = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2010', emissiveIntensity: 1.2 });
  const mats = [face, wall, hot, liner, ox, metal, glue, carr, bad]; mats.forEach((m) => { m.userData.shared = true; });
  let p = {}, grind = null;
  const tags = {};
  const inst = (geo, m, list) => { const o = new THREE.InstancedMesh(geo, m, list.length), mx = new THREE.Matrix4(); list.forEach((q, i) => { mx.makeScale(q[3] || 1, q[4] || 1, q[5] || 1); mx.setPosition(q[0], q[1], q[2]); o.setMatrixAt(i, mx); }); o.userData.own = true; o.castShadow = o.receiveShadow = !m.transparent; o.frustumCulled = false; G.add(o); };
  const put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.own = true; o.castShadow = o.receiveShadow = !m.transparent; G.add(o); return o; };
  const BX = new THREE.BoxGeometry(1, 1, 1);

  function build() {
    G.traverse((o) => { if (o.userData.own) o.geometry.dispose(); }); G.clear();
    const W = p.vias === 5 ? 104 : p.W || 78, xs = (p.vias === 5 ? X5 : X3).filter((x) => Math.abs(x) + 4 < W / 2), mid = xs.indexOf(0);
    const ds = p.depths || xs.map(() => p.depth || 0), T = p.T || WAFER_T;
    const exposed = p.etched || 0, Ts = T - exposed;
    const holes = xs.map((x, i) => ({ x, d: Math.min(ds[i], Ts), n: p.tau || p.protect === false ? Math.min(420, Math.max(70, Math.ceil(ds[i] / (0.25 * (p.tau || 4))) * 5)) : 50, r: (y) => p.tau || p.protect === false ? holeR(y, ds[i], p) : VIA.r }));
    const through = holes.map((h, i) => ds[i] >= Ts);
    // 磨穿 / 露头以后，孔一直开到背面：把孔底当成开口，形状上只差最后一点圆角
    silicon(kit, G, W, Ts, holes.map((h, i) => through[i] ? { ...h, r: (y) => h.r(Math.min(y, h.d * 0.98)) } : h).filter((h) => h.d > 0.1), face, wall);
    // 铜
    if (p.cu && p.cu !== 'none') xs.forEach((x, i) => {
      const len = Math.min(ds[i], T), m = i === mid ? hot : cu;
      if (p.cu === 'full') {
        put(new THREE.CylinderGeometry(VIA.r - 0.3, VIA.r - 0.3, len, 36), m, x, -len / 2, 0);
        if (len < T - 0.01) put(new THREE.SphereGeometry(VIA.r - 0.3, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m, x, -len, 0).scale.y = 0.5;
        put(new THREE.CylinderGeometry(VIA.r - 0.14, VIA.r - 0.14, Math.min(len, Ts), 36, 1, true, Math.PI / 2, Math.PI), liner, x, -Math.min(len, Ts) / 2, 0);
      } else {                                         // 正在长：左半剖面 + 空心
        const st = fill(p.cu.b).state(p.cu.t), R = VIA.r - 0.2, d = VIA.d, n = 90, s = new THREE.Shape(), inner = [];
        s.moveTo(x - R, 0); s.lineTo(x - R, -d + 1.2); s.quadraticCurveTo(x, -d - 0.6, x + R, -d + 1.2); s.lineTo(x + R, 0);
        for (let k = 0; k <= n; k++) { const y = Math.min(d - 1, st.bottomY) * k / n; inner.push([Math.min(R - 0.12, st.r(y) * R / VIA.r), -y]); }
        if (inner[0][0] > 0.02) { inner.forEach(([r, y]) => s.lineTo(x + r, y)); for (let k = n; k >= 0; k--) s.lineTo(x - inner[k][0], inner[k][1]); s.closePath(); } else { s.closePath(); const h = new THREE.Path(); let on = false; inner.forEach(([r, y]) => { if (r > 0.02) { if (on) h.lineTo(x + r, y); else { h.moveTo(x, y); h.lineTo(x + r, y); on = true; } } }); for (let k = n; k >= 0; k--) if (inner[k][0] > 0.02) h.lineTo(x - inner[k][0], inner[k][1]); if (on) { h.closePath(); s.holes.push(h); } }
        const f = put(new THREE.ShapeGeometry(s), m); f.position.z = 0.02;
        if (st.bottomY > 1) { const wm = m.clone(); wm.side = THREE.BackSide; wm.userData = {}; put(new THREE.LatheGeometry(inner.map(([r, y]) => new THREE.Vector2(Math.max(0.01, r), y)), 24, Math.PI / 2, Math.PI), wm, x, 0, 0.02); }
      }
    });
    // 正面：晶体管、布线、凸点
    const free = (x, r) => xs.every((v) => Math.abs(v - x) > r);
    if (p.fet) { const a = []; for (let x = -W / 2 + 1.2; x < W / 2 - 0.6; x += 1.6) if (free(x, VIA.r + 1.2)) for (let z = 0; z < 5; z++) a.push([x, -0.65, -0.35 - z * 7, 0.7, 1.5, 0.9]), a.push([x + 0.55, 0.35, -0.35 - z * 7, 0.34, 0.7, 0.8]); inst(BX, fetM, a); }
    if (p.beol) {
      put(new THREE.BoxGeometry(W, 5, D), ox, 0, 2.5, -D / 2);
      const a = []; for (let l = 0; l < 4; l++) for (let x = -W / 2 + 1.5 + l; x < W / 2 - 1.5; x += 2.2 + l * 1.2) a.push([x, 0.9 + l * 1.1, 0.02, 1.0 + l * 0.6, 0.42, 0.3]);
      xs.forEach((x) => { a.push([x, 2.5, 0.04, 3.4, 4.6, 0.36]); }); inst(BX, metal, a);
    }
    const bump = (x, y, up, z = 0) => { const m = xs[mid] === x && z === 0 ? hot : cu; put(new THREE.CylinderGeometry(5.4, 5.4, 4, 36), m, x, y + up * 2, z); const s = put(new THREE.SphereGeometry(5.6, 32, 16), solder, x, y + up * 5, z); s.scale.y = 0.62; };
    if (p.bumpF) xs.forEach((x) => { bump(x, 5, 1); bump(x, 5, 1, -22); });
    if (p.passiv && exposed) put(new THREE.BoxGeometry(W, exposed * 0.7, D), ox, 0, -Ts - exposed * 0.35, -D / 2);
    if (p.bumpB) xs.forEach((x, i) => { bump(x, -T, -1); bump(x, -T, -1, -22); });
    if (p.carrier) { put(new THREE.BoxGeometry(W, 20, D), glue, 0, (p.beol ? 5 : 0) + 10, -D / 2); put(new THREE.BoxGeometry(W + 4, p.vias === 5 ? 30 : 42, D + 2), carr, 0, (p.beol ? 25 : 20) + 21, -D / 2); }
    if (p.hurt) xs.forEach((x, i) => { if (p.hurt[i]) for (let k = 0; k < 14; k++) put(new THREE.SphereGeometry(0.35 + (k * 37 % 10) / 22, 10, 8), bad, x + ((k * 53 % 100) / 100 - 0.5) * 17, -Ts - 0.2, -((k * 29) % 30) / 2); });
    G.rotation.z = p.flip ? Math.PI : 0;
    kit.dirty();
  }
  const key = (q) => JSON.stringify(q);
  let k0 = '';
  const frameOf = (q) => q.flip ? { w: 92, h: 84, c: [0, 22, -8], az: 0.3, pol: 1.22 } : { w: 92, h: 98, c: [0, -21, -8], az: 0.34, pol: 1.12 };
  const update = (q) => {
    const { frame, labels, anim, ...r } = q; p = { ...r };
    if (key(p) !== k0) { k0 = key(p); build(); }
    grind = anim || null;
    Object.values(tags).forEach((t) => t.show(false));
    (labels || []).forEach(([t, x, y, cls]) => { if (!tags[t]) tags[t] = kit.tag(t, [x, y, 0.5], cls || ''); tags[t].move(x, y, 0.5); tags[t].show(true); });
  };
  update(p0);
  return { frame: frameOf(p0), frameOf, update, api: { set(o) { p = { ...p, ...o }; k0 = key(p); build(); } }, tick() { return !!(grind && grind()); } };
}

// ---------------------------------------------------------------- 16 层叠起来：高度预算、粘合动画
// n 叠了几层，chip / gap / base 厚度（um），lift 最上面一片离多高，head 压头，heat 0~1，mold 灌胶高度 0~1，limit 显示 775 的线
function stack(kit, p0) {
  const W = 1300, DD = 620, NX = 26, G = new THREE.Group(); kit.add(G);
  const a = named('dram', 0.02), b = named('dram2', 0.02), bs = named('base', 0.02), cu = named('copper', 0.02), moldM = named('epoxy_cut', 0.05, { color: '#2a2b30', transparent: true, opacity: 0.55, depthWrite: false });
  const sol = new THREE.MeshStandardMaterial({ color: '#cfd2d4', roughness: 0.28, metalness: 1, emissive: '#ff5a1a', emissiveIntensity: 0 }); sol.userData.shared = true;
  const mk = (geo, m, n) => { const o = new THREE.InstancedMesh(geo, m, n); o.userData.own = true; o.castShadow = o.receiveShadow = !m.transparent; o.frustumCulled = false; kit.add(o); return o; };
  const BX = () => new THREE.BoxGeometry(1, 1, 1), MAXN = 24;
  const A = mk(BX(), a, MAXN), B = mk(BX(), b, MAXN), base = kit.box(1, 1, 1, 0, 0, 0, bs), tsv = mk(new THREE.CylinderGeometry(1, 1, 1, 14), cu, (MAXN + 1) * NX), bumps = mk(new THREE.SphereGeometry(1, 14, 10), sol, (MAXN + 1) * NX * 2);
  const mold = kit.box(1, 1, 1, 0, 0, 0, moldM); mold.castShadow = false;
  const head = new THREE.Group(); kit.add(head);
  const hm = (w, h, d, y, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(0, y, -DD / 2); o.castShadow = true; o.userData.own = true; head.add(o); return o; };
  const hotM = new THREE.MeshStandardMaterial({ color: '#7a6a60', metalness: 0.8, roughness: 0.35, emissive: '#ff4a10', emissiveIntensity: 0 }); hotM.userData.shared = true;
  hm(W * 0.9, 70, DD * 0.9, 35, hotM); hm(W * 0.98, 60, DD, 100, named('ceramic_w', 0.02)); hm(W * 0.8, 240, DD * 0.8, 250, named('steel', 0.02));
  const lim = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, DD * 1.7), new THREE.MeshBasicMaterial({ color: '#5fd3ff', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); lim.rotation.x = -Math.PI / 2; lim.position.set(0, 775, -DD / 2); lim.userData.own = lim.userData.noShadow = true; kit.add(lim);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(lim.geometry), new THREE.LineBasicMaterial({ color: '#8fe3ff' })); edge.rotation.copy(lim.rotation); edge.position.copy(lim.position); edge.userData.own = true; kit.add(edge);
  const slab = kit.box(620, 775, DD, -W / 2 - 480, 387.5, -DD / 2, named('silicon', 0.02)); slab.visible = false;
  const tLim = kit.tag('上限 775 μm', [W * 0.72, 775, 0]), tTop = kit.tag('', [W / 2, 0, 0], 'val'), tSlab = kit.tag('一片普通晶圆', [-W / 2 - 480, 700, 0]);
  const mx = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  const set = (o, i, x, y, z, sx, sy, sz) => { mx.compose(new THREE.Vector3(x, y, z), q0, new THREE.Vector3(sx, sy, sz)); o.setMatrixAt(i, mx); };
  function update(p) {
    const { n = 16, chip = 30, gap = 10, base: bt = 60, lift = 0, top = 0 } = p; let y = bt, ia = 0, ib = 0, it = 0, iu = 0;
    base.scale.set(W * 1.12, bt, DD * 1.08); base.position.set(0, bt / 2, -DD * 0.54 + 4);
    const px = (k) => (k - (NX - 1) / 2) * W * 0.9 / (NX - 1), rB = Math.min(12, Math.max(0.01, gap * 0.75));
    for (let k = 0; k < NX; k++) set(tsv, it++, px(k), bt / 2, 4, 3.4, bt, 3.4);
    for (let i = 0; i < n; i++) {
      const up = i === n - 1 ? lift : 0, t = chip + (i === n - 1 && p.lastThick ? p.lastThick : 0);
      if (gap > 0.5) for (let k = 0; k < NX; k++) set(bumps, iu++, px(k), y + up + gap / 2, 0, rB, gap * 0.56, rB);
      y += gap;
      (i % 2 ? set(A, ia++, 0, y + up + t / 2, -DD / 2, W, t, DD) : set(B, ib++, 0, y + up + t / 2, -DD / 2, W, t, DD));
      if (i < 15 || n > 16) for (let k = 0; k < NX; k++) set(tsv, it++, px(k), y + up + t / 2, 0, 3.4, t, 3.4);
      y += t;
    }
    A.count = ia; B.count = ib; tsv.count = it; bumps.count = iu; [A, B, tsv, bumps].forEach((o) => { o.instanceMatrix.needsUpdate = true; });
    const heat = p.heat || 0; sol.emissiveIntensity = heat * 2.2; hotM.emissiveIntensity = heat * 1.6;
    head.visible = p.head != null; if (head.visible) head.position.y = p.head;
    mold.visible = !!p.mold; if (p.mold) { const h = Math.max(1, (p.moldTop || y) - bt) * p.mold; mold.scale.set(W * 1.115, h, DD * 1.07); mold.position.set(0, bt + h / 2, -DD * 0.54 + 7); }
    const over = p.limit && y + top > 775.5;
    lim.visible = edge.visible = !!p.limit; tLim.show(!!p.limit); slab.visible = !!p.slab; tSlab.show(!!p.slab);
    lim.material.color.set(over ? '#ff4030' : '#5fd3ff'); edge.material.color.set(over ? '#ff7060' : '#8fe3ff');
    tTop.show(!!p.limit); if (p.limit) { tTop.move(W / 2 + 60, y, 0); tTop.set(`${Math.round(y)} μm`); tTop.el.classList.toggle('bad', over); }
    kit.dirty();
  }
  update(p0);
  return { frame: { w: 1900, h: 1250, c: [0, 380, -200], az: 0.36, pol: 1.2, floor: 0 }, update, api: { update } };
}

// ---------------------------------------------------------------- 一个接点放大：凸点 / 铜对铜（um）
function joint(kit, p0) {
  const hy = p0.kind === 'hybrid', pitch = hy ? 9 : 40, r = hy ? 2.6 : 11, W = 118, DD = 40, up = new THREE.Group(), lo = new THREE.Group(); kit.add(up, lo);
  const si = named('dram', 0.3), ox = named('oxide', 0.4, { transparent: false, color: '#93a7bf' }), cu = named('copper', 0.4), tsv = named('copper', 0.4, { color: '#ff8f4d', emissive: '#ff5a14', emissiveIntensity: 0.3 }), sol = named('solder', 0.4), glue = named('epoxy_cut', 0.6, { transparent: true, opacity: 0.6, depthWrite: false });
  const add = (g, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.own = true; o.castShadow = o.receiveShadow = !m.transparent; g.add(o); return o; };
  const xs = []; for (let x = -Math.floor((W / 2 - r - 1) / pitch) * pitch; x <= W / 2 - r; x += pitch) xs.push(x);
  const dies = [[lo, -1], [up, 1]];
  for (const [g, s] of dies) {
    add(g, new THREE.BoxGeometry(W, 34, DD), si, 0, s * (5 + 17), -DD / 2); add(g, new THREE.BoxGeometry(W, 5, DD), ox, 0, s * 2.5, -DD / 2);
    for (const x of xs) {
      add(g, new THREE.CylinderGeometry(hy ? 1.4 : 2.5, hy ? 1.4 : 2.5, 34, 24), tsv, x, s * (5 + 17), 0);
      if (hy) add(g, new THREE.CylinderGeometry(r, r, 5, 28), cu, x, s * 2.5, 0);
      else { add(g, new THREE.CylinderGeometry(3.2, 3.2, 5.05, 24), cu, x, s * 2.5, 0); add(g, new THREE.CylinderGeometry(r, r, 3.4, 36), cu, x, -s * 1.7, 0); }
    }
  }
  const balls = hy ? [] : xs.map((x) => { const o = add(lo, new THREE.SphereGeometry(r, 36, 18), sol, x, 0, 0); return o; });
  const fillM = add(kit.root, new THREE.BoxGeometry(W, 1, DD), glue, 0, 0, -DD / 2); fillM.castShadow = false;
  const G0 = hy ? 0 : 10;
  const t1 = kit.tag(hy ? '铜直接接铜' : '焊锡凸点', [0, 0, hy ? 3 : r]), t2 = kit.tag(hy ? '两片之间没有缝' : '缝 10 μm，要灌胶', [W / 2 - 14, 0, 0.5], 'val');
  const update = (p) => {
    const u = p.u == null ? 1 : p.u, gap = G0 + (1 - u) * 34; lo.position.y = -gap / 2; up.position.y = gap / 2;
    balls.forEach((o) => { o.scale.y = 0.62 - 0.32 * u; o.position.y = 3.4 + (0.62 - 0.32 * u) * r * 0.55; });
    fillM.visible = !hy && u >= 0.999; fillM.scale.y = gap; t1.move(0, hy ? 0 : -1, hy ? 3 : r); t2.show(u >= 0.999); kit.dirty();
  };
  update(p0);
  return { frame: { w: 138, h: 124, c: [0, 0, -12], az: 0.32, pol: 1.22 }, update, api: { update } };
}

export const microViews = { micro, stack, joint };
