// 第 4 幕：钢筋混凝土。立柱筋 → 梁筋伸进柱子 → 节点箍筋 → 扎丝 → 模板 → 浇筑 → 变硬 → 拆模
import * as THREE from 'three';
import { C4, LOAD, colTies, jointTies, beamTies, embed, strength } from './core.js';
import { V, clamp, mix, seg, rng, mats, mesh, box, cyl, bar, tube, inst, weight, Flow, world } from './kit.js';
const { xc, cw, top, bw, bh, tie, db, dc, ply, bend, face, sof, zr, yTop, yBot, cr, reachT, reachB } = C4, S = [-1, 1];
const V0 = [0, 1.2, 0, 16, 9, 3.7, 3], JN = [-xc + .1, 1.93, 0, 24, 14, 1.1, .85];

export const act4 = {
  id: '4', name: '钢筋混凝土', short: '混凝土', ready: true, xray: true, card: '钢筋伸进柱子，和混凝土连成一整块',
  steps: [
    { key: 'cbar', d: 6, t: '立起柱子的钢筋', x: '竖着的叫<b>纵筋</b>，下面和地基连着。一圈圈套在外面的叫<b>箍筋</b>，像桶箍，不让竖筋往外鼓。', view: V0, tags: [[-xc, 2.45, 0, '纵筋'], [xc, .95, .13, '箍筋']] },
    { key: 'cage', d: 6, t: '梁的钢筋伸进柱子', x: '梁的钢筋笼从上面放下来，两头<b>穿进柱子的钢筋里</b>，末端还带弯钩。这一步最关键。', view: [-xc + .35, 1.95, 0, 24, 13, 1.7, 1.15], tags: [[-xc - .02, 2.03, .12, '伸进柱子'], [-.55, yBot, .1, '梁的钢筋', 1]] },
    { key: 'joint', d: 5, t: '接头里也套箍筋', x: '梁和柱交叉的地方叫<b>节点</b>。这里也要套箍筋，把挤在一起的钢筋箍牢。', view: JN, tags: [[-xc - .13, 1.93, .13, '节点箍筋']] },
    { key: 'wire', d: 6, t: '用扎丝绑住', x: '<b>扎丝</b>是细铁丝，在每个交叉点拧一下。它只管<b>让钢筋别跑位</b>，不负责扛重量。', view: [-xc + .12, 1.92, 0, 28, 12, .8, .66], tags: [[-xc + .3, yTop, .1, '扎丝']] },
    { key: 'form', d: 7, t: '支模板和支撑', x: '<b>模板</b>是给混凝土定形的木盒子。梁下面用钢管顶住，因为湿混凝土自己站不住。', view: V0, tags: [[-.55, 2.08, .16, '模板'], [.78, .7, .22, '支撑']] },
    { key: 'pour', d: 8, t: '浇混凝土', x: '<b>混凝土</b>是水泥、沙、石子加水拌成的糊。先灌柱子，再灌梁，把钢筋全部包住。', view: [0, 1.35, 0, 16, 10, 3.7, 3.2], tags: [[.2, 1.75, .16, '前面的模板画成了透明']] },
    { key: 'cure', d: 6, t: '等它变硬', x: '水泥和水反应，混凝土才会变硬，要一直<b>浇水养护</b>，急不得。一般拿第 28 天的强度当标准。', view: V0, tags: [] },
    { key: 'strip', d: 6, t: '拆模', x: '先拆侧面，最后才拆梁底的支撑。现在<b>梁和柱是一整块</b>，中间没有缝。', view: V0, tags: [] },
    { key: 'load', d: 5, t: '压上同一块铁', x: `还是那块 <b>${LOAD} 公斤</b>的铁。梁一动不动。`, view: V0, tags: [] },
    { key: 'inside', d: 6, t: '透视：谁在扛', x: '<b class="r">红色</b>是被拉的钢筋，<b class="b">蓝色</b>是被压的混凝土。混凝土抗压很强，一拉就裂，所以<b>拉的活全交给钢筋</b>。', view: [0, 1.72, 0, 14, 8, 3.1, 1.6], xray: true, tags: [[0, yBot - .03, .1, '下面被拉', 1], [.42, top - .03, .1, '上面被压'], [-xc + .22, yTop + .02, .1, '接头上面被拉']] },
    { key: 'path', d: 6, t: '看重量往哪走', x: '重量顺着梁走到两头，经过节点进柱子，再到地基。<b>扎丝没有出现在这条路上</b>。', view: [0, 1.25, 0, 10, 6, 3.7, 2.9], xray: true, tags: [[-xc, 1, .15, `左柱 ${LOAD / 2} kg`], [xc, 1, .15, `右柱 ${LOAD / 2} kg`]] },
  ],
  faults: [
    { id: 'short', btn: '故意省一步：梁筋不伸进柱子', base: { cbar: 1, cage: 1, joint: 1, wire: 1, form: 1, pour: 1, cure: 1, strip: 1, short: 1 }, back: 'path', steps: [
      { key: 'fsee', d: 4, t: '梁筋停在柱子边上', x: '外表看不出来，透视才看得见：梁的钢筋<b>没有伸进柱子</b>。接头这里只剩混凝土粘着。', view: [-xc + .3, 1.92, 0, 22, 10, 1.3, .9], xray: true, tags: [[-face + .03, yTop + .02, .1, '到这里就断了']] },
      { key: 'fload', d: 4, t: '压上同一块铁', x: '梁一受力，接头上边就被往外拉。混凝土怕拉，这里又没有钢筋。', view: V0, xray: false, tags: [] },
      { key: 'fall', d: 5, t: '接头裂开，梁掉了', x: '裂缝从上面撕到底，梁整根脱开。<b>柱子还好好的，坏的是接头</b>。', view: V0, xray: false, tags: [[-xc + .16, 1.93, .16, '断口平平的，没有钢筋']] } ] },
    { id: 'drift', btn: '小演示：不绑扎丝就浇', base: { cbar: 1, cage: 1, joint: 1, form: 1 }, back: 'pour', steps: [
      { key: 'dsee', d: 3, t: '一根扎丝都没绑', x: '钢筋只是摆在那里，看着也挺整齐。', view: [-.6, 1.8, 0, 18, 12, 2, 1.2], ghost: true, tags: [] },
      { key: 'dpour', d: 7, t: '混凝土一冲，钢筋歪了', x: '混凝土又重又黏，灌下来把箍筋推倒、把梁筋压偏。<b>扎丝的活就是防这个</b>。', view: [-.45, 1.7, 0, 18, 12, 2.3, 1.7], ghost: true, xray: true, tags: [] },
      { key: 'dend', d: 5, t: '硬了以后，歪的就永远歪了', x: '钢筋贴到了梁底，外面没有混凝土保护，以后会生锈。该受拉的位置也不对了。', view: [-.45, 1.8, 0, 14, 6, 2.1, 1.1], xray: true, tags: [[-.3, sof + .01, .1, '钢筋贴到底了', 1]] } ] },
  ],
  more: `<h3>弯钩为什么要伸进去</h3><p>这根梁的钢筋水平伸进柱子约 ${Math.round(embed() * 100)} 厘米，再弯折约 ${Math.round(bend * 100)} 厘米。混凝土从四面抓住它，想拔也拔不出来，这叫<b>锚固</b>。</p><h3>扎丝到底算不算受力</h3><p>不算。美国钢筋协会（CRSI）的资料说得很直接：绑扎不增加成品结构的强度，只负责在施工时让钢筋待在原位（<a href="https://studylib.net/doc/18437847/reinforcement-supports-and-ties">钢筋支垫与绑扎</a>）。</p><h3>什么时候能拆支撑</h3><p>8 米以内的梁，强度到 75% 才能拆底下的支撑，更大的梁要到 100%。侧面的模板可以早拆。进度条旁边的强度按 ACI 209 的公式估算，第 7 天约 ${Math.round(strength(7) * 100)}%。</p><h3>和真工地不一样的地方</h3><p>真工地多半先支梁底模板再放钢筋笼，还要浇楼板、用振捣棒震出气泡，这里都省了。扎丝画粗了一点，不然看不见。破坏动画是示意：真实的接头可能撑一阵再突然断，这更危险。</p>`,

  build(lite) {
    const m = mats(), s = world('site', lite), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), put = (o, i, x, y, z, rx = 0, ry = 0, rz = 0, k = 1) => o.setMatrixAt(i, M4.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(k, k, k)));
    for (const k of S) box(s, .72, .3, .72, m.conc, k * xc, -.13, 0, .01);
    // ---------- 柱筋和箍筋 ----------
    const cb = S.map((k) => { const g = new THREE.Group(); s.add(g); for (const x of [-cr, 0, cr]) for (const z of S) mesh(g, bar([V(k * xc + x, -.05, z * cr), V(k * xc + x, 1, z * cr), V(k * xc + x, top + .5, z * cr)], dc), m.rebar); return g; });
    const ringGeo = (a, b, ax) => { const q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => ax === 'x' ? V(0, v, u) : V(u, 0, v)), g = bar(q, tie, .016, 6, true); return g; };
    const hc = cw / 2 - C4.cover - tie, ct = inst(s, ringGeo(hc, hc, 'y'), m.tie, colTies.length * 2), jt = inst(s, ringGeo(hc, hc, 'y'), m.tie, jointTies.length * 2);
    // ---------- 梁筋 ----------
    const bg = new THREE.Group(), cage = new THREE.Group(); s.add(bg); bg.add(cage); const zs = [-zr, 0, zr];
    const mkBars = (short) => { const g = new THREE.Group(); cage.add(g); const L = []; for (const z of zs) for (const t of [1, 0]) { const X = short ? face - .025 : xc + (t ? reachT : reachB), y = t ? yTop : yBot, y2 = y + (t ? -bend : bend), h = short ? [V(-X, y, z), V(0, y, z), V(X, y, z)] : [V(-X, y2, z), V(-X, y, z), V(0, y, z), V(X, y, z), V(X, y2, z)]; const o = mesh(g, bar(h, db, .035), m.rebar); o.userData = { t, z }; L.push(o); } return { g, L }; };
    const full = mkBars(false), cut = mkBars(true), bt = inst(cage, ringGeo(bw / 2 - C4.cover - tie, bh / 2 - C4.cover - tie, 'x'), m.tie, beamTies.length), by = (top + sof) / 2;
    // ---------- 扎丝：小圈 + 拧出来的尾巴 ----------
    const wg = (() => { const p = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 6.28; p.push(V(Math.cos(a) * .013, Math.sin(a) * .013, 0)); } for (let i = 0; i <= 7; i++) p.push(V(.013 + i * .0046, Math.sin(i * 1.9) * .003, Math.cos(i * 1.9) * .003)); return tube(p, 4, () => .0021); })();
    const wires = []; for (const k of S) for (const y of [...colTies, ...jointTies]) for (const x of [-cr, 0, cr]) for (const z of S) wires.push({ x: k * xc + x, y, z: z * (cr + .003), ry: -Math.atan2(z, x / cr * .9) + 0, rz: .7, col: 1 });
    for (const x of beamTies) for (const z of zs) for (const t of [1, 0]) wires.push({ x, y: (t ? yTop : yBot) + (t ? .004 : -.004), z: z * 1.06, ry: z ? -Math.sign(z) * 1.2 : .6, rz: t ? .8 : -.8 });
    wires.sort((a, b) => a.x - b.x || b.y - a.y); const wc = wires.filter((w) => w.col), wb = wires.filter((w) => !w.col), wA = inst(s, wg, m.wire, wc.length), wB = inst(cage, wg, m.wire, wb.length);
    // ---------- 模板 ----------
    const fs = [], F = (mv, tag) => { const g = new THREE.Group(); g.userData = { mv, tag }; s.add(g); fs.push(g); return g; }, front = [];
    for (const k of S) {
      const X = k * xc, o = cw / 2 + ply / 2;
      for (const z of S) { const g = F([0, 0, z], 'side'), P = [box(g, cw + 2 * ply, top, ply, m.ply, X, top / 2, z * o, .002)]; for (const x of [-.13, 0, .13]) P.push(box(g, .045, top - .02, .06, m.timber, X + x, top / 2, z * (o + ply / 2 + .03), .003)); for (const y of [.25, .75, 1.25, 1.65]) P.push(cyl(g, .024, .62, m.steel, X, y, z * (o + ply / 2 + .084), 'x', 16)); if (z > 0) front.push(...P); }
      { const g = F([k, 0, 0], 'side'); box(g, ply, top, cw, m.ply, X + k * o, top / 2, 0, .002); for (const z of [-.1, .1]) box(g, .06, top - .02, .045, m.timber, X + k * (o + ply / 2 + .03), top / 2, z, .003); for (const y of [.31, .81, 1.31, 1.71]) cyl(g, .024, .62, m.steel, X + k * (o + ply / 2 + .084), y, 0, 'z', 16); }
      { const g = F([-k, 0, 0], 'side'), H = sof - ply; box(g, ply, H, cw, m.ply, X - k * o, H / 2, 0, .002); for (const z of S) box(g, ply, bh + ply, (cw - bw) / 2, m.ply, X - k * o, sof + (bh - ply) / 2, z * (cw + bw) / 4, .002); for (const z of [-.1, .1]) box(g, .06, H - .12, .045, m.timber, X - k * (o + ply / 2 + .03), H / 2 - .05, z, .003); for (const y of [.31, .81, 1.31]) cyl(g, .024, .62, m.steel, X - k * (o + ply / 2 + .084), y, 0, 'z', 16); }
    }
    const LB = 2 * (face - ply); { const g = F([0, 0, 0], 'bot'); box(g, LB, ply, bw, m.ply, 0, sof - ply / 2, 0, .002); }
    for (const z of S) { const g = F([0, 0, z], 'side'), P = [box(g, LB, bh + ply, ply, m.ply, 0, sof + (bh - ply) / 2, z * (bw / 2 + ply / 2), .002)]; for (const y of [sof + .05, top - .06]) P.push(box(g, LB - .3, .05, .05, m.timber, 0, y, z * (bw / 2 + ply + .025), .003)); if (z > 0) front.push(...P); }
    const props = F([0, 0, 0], 'prop'); for (const x of [-.78, 0, .78]) { const y1 = sof - ply - .07; box(props, .07, .07, .62, m.timber, x, y1 + .035, 0, .004); for (const z of [-.2, .2]) { box(props, .13, .008, .13, m.steel, x, .006, z, 0); box(props, .12, .008, .12, m.steel, x, y1 - .005, z, 0); cyl(props, .028, 1.05, m.blue, x, .53, z); cyl(props, .021, y1 - 1.0, m.steel, x, (y1 + 1.0) / 2 - .005, z); cyl(props, .036, .05, m.steel, x, 1.05, z); cyl(props, .006, .13, m.steel, x, 1.0, z, 'x', 8); } }
    const ghostOf = new Map(), ghost = (x) => { if (!ghostOf.has(x)) { const c = x.clone(); Object.assign(c, { transparent: true, opacity: .13, depthWrite: false }); ghostOf.set(x, c); } return ghostOf.get(x); }; front.forEach((o) => o.userData.m = o.material);
    // ---------- 混凝土 ----------
    const conc = m.conc.clone(), wet = m.concWet.clone(), concX = Object.assign(m.conc.clone(), { transparent: true, opacity: .26, depthWrite: false, bumpMap: null }), uvw = (g, w, h, d) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), ax = Math.abs(n.getX(i)) > .5 ? [Z, Y] : Math.abs(n.getY(i)) > .5 ? [X, Z] : [X, Y]; u.setXY(i, ax[0] * .8 + .13, ax[1] * .8); } return g; };
    const slab = (p, w, h, d, x) => { const g = uvw(new THREE.BoxGeometry(w, h, d)); g.translate(0, h / 2, 0); const o = mesh(p, g, conc, x, 0, 0); o.renderOrder = 3; return o; };
    const cc = S.map((k) => slab(s, cw - .001, top, cw - .001, k * xc)), cbm = slab(bg, 2 * face, bh, bw, 0); cbm.position.y = sof;
    const edges = [...cc, cbm].map((o) => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry), new THREE.LineBasicMaterial({ color: 0x3d5866, transparent: true, opacity: .55 })); o.add(e); return e; });
    // 泵管和混凝土流
    const hose = new THREE.Group(); s.add(hose); const hz = bar([V(0, .15, 0), V(0, .8, 0), V(.04, 1.6, -.1), V(.3, 2.6, -.5)], .055, .3, 16); mesh(hose, hz, m.rubber); cyl(hose, .06, .1, m.steel, 0, .17, 0); const jet = mesh(s, new THREE.CylinderGeometry(.03, .042, 1, 14), wet);
    // ---------- 裂缝和碎块 ----------
    const crack = new THREE.Group(); s.add(crack); const rj = rng(8); for (const k of S) { const pts = []; for (let i = 0; i <= 16; i++) pts.push([k * (face - .012) + (rj() - .5) * .028, top - i / 16 * bh]); const mk = (z, wd) => { const P = [], I = []; pts.forEach(([x, y], i) => { const w = wd * (1.15 - i / 17); P.push(x - w, y, z, x + w, y, z); if (i < 16) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return mesh(crack, g, m.crack); }; mk(bw / 2 + .0015, .009); mk(-bw / 2 - .0015, .009); const t = mesh(crack, new THREE.PlaneGeometry(.02, bw), m.crack, pts[0][0], top + .0015, 0); t.rotation.x = -Math.PI / 2; }
    const NB = 46, deb = inst(s, new THREE.DodecahedronGeometry(.03, 0), m.stone, NB), D = [...Array(NB)].map((_, i) => ({ x: S[i % 2] * (face - rj() * .05), y: sof + rj() * bh, z: (rj() - .5) * bw, vx: -S[i % 2] * (rj() * .5 - .1), vz: (rj() - .4) * .9, k: .3 + rj() * .9, r: rj() * 6 }));
    const scar = S.map((k) => { const g = new THREE.PlaneGeometry(bw, bh, 14, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, rj() * .012); g.computeVertexNormals(); const o = mesh(s, g, new THREE.MeshStandardMaterial({ color: 0x8a867e, roughness: 1, flatShading: true }), k * (face - .001), by, 0); o.rotation.y = -k * Math.PI / 2; return o; });
    // ---------- 谁在受拉、谁在受压 ----------
    const st = new THREE.Group(); bg.add(st); const red = new THREE.MeshBasicMaterial({ color: 0xff3b2e, transparent: true, opacity: .95, depthTest: false }), blu = new THREE.MeshBasicMaterial({ color: 0x2f86ff, transparent: true, opacity: .42, depthTest: false }), col = (a, b, y) => { for (const z of zs) { const o = cyl(st, db * 1.45, b - a, red, (a + b) / 2, y, z, 'x', 10); o.renderOrder = 12; o.castShadow = false; } }; col(-.62, .62, yBot); for (const k of S) { const a = k * (face - .42), b = k * (xc + reachT); col(Math.min(a, b), Math.max(a, b), yTop); }
    for (const [x, w, y] of [[0, 1.1, top - .045], [-face + .2, .4, sof + .045], [face - .2, .4, sof + .045]]) { const o = box(st, w, .075, bw - .01, blu, x, y, 0, .02); o.renderOrder = 11; o.castShadow = false; }
    const wt = weight(bg), flow = new Flow(s, S.map((k) => [V(k * .1, by, bw / 2), V(k * xc, by, bw / 2 + .02), V(k * xc, 0, cw / 2 + .01)]));
    const drift = rng(77), dv = beamTies.map((x) => ({ x: (drift() - .35) * .13, r: (drift() - .3) * .6, y: -drift() * .012 }));
    return { scene: s, flow, pose(p, { xray = false, ghost: gh = false } = {}) {
      const a = p.cbar || 0, cg = p.cage || 0, dr = seg(p.dpour || 0, .45, 1), day = (p.cure || 0) * 28, hard = p.dend !== undefined && p.dend > 0 ? 1 : seg(p.cure || 0, 0, .8), pr = p.pour || p.dpour || 0;
      cb.forEach((g, i) => { g.position.y = (1 - seg(a, i * .12, .35 + i * .12)) * 1.6; g.visible = a > i * .12 || !i; });
      let n = 0; for (const k of S) colTies.forEach((y, i) => { const u = seg(a, .42 + i * .026, .62 + i * .026), w = dr * (i > 8 ? 1 : .4); put(ct, n++, k * xc, y + (1 - u) * (top + .48 - y) - w * .03 * (i % 3), 0, w * .06 * ((i * 7) % 3 - 1), 0, w * .07 * ((i * 5) % 3 - 1), a > .42 + i * .026 ? 1 : 1e-4); }); ct.instanceMatrix.needsUpdate = true;
      const cy = (1 - seg(cg, .05, .9)) * .95; cage.position.y = cy; cage.visible = cg > 0; full.g.visible = !p.short; cut.g.visible = !!p.short;
      const ju = p.joint || 0; n = 0; for (const k of S) jointTies.forEach((y, i) => { const y0 = yBot + .018 + i * .011; put(jt, n++, k * xc, mix(y0, y, seg(ju, .1 + (2 - i) * .22, .45 + (2 - i) * .22)) + cy, 0, 0, 0, dr * .06 * (i - 1), cg > 0 ? 1 : 1e-4); }); jt.instanceMatrix.needsUpdate = true;
      beamTies.forEach((x, i) => put(bt, i, x + dr * dv[i].x, by + dr * dv[i].y, 0, 0, dr * dv[i].r * .15, dr * dv[i].r)); bt.instanceMatrix.needsUpdate = true;
      full.L.forEach((o) => { const { t, z } = o.userData; o.position.set(0, -dr * (t ? .05 + (z ? 0 : .03) : yBot - sof - db - .001), dr * (t ? (z + .03) * .35 : -.012)); o.rotation.y = dr * (t ? .012 : -.01) * (z < 0 ? 1 : -1); });
      const w = p.wire || 0, gone = seg(p.unwire || 0, 0, .8); for (const [o, L] of [[wA, wc], [wB, wb]]) { L.forEach((q, i) => { const u = seg(w * 1.12, i / L.length, i / L.length + .06) * (1 - gone); put(o, i, q.x, q.y + gone * .15, q.z * (1 + gone * .9), 0, q.ry, q.rz, Math.max(1e-4, u)); }); o.instanceMatrix.needsUpdate = true; o.visible = w > 0 && gone < 1; }
      const f = p.form || 0, sp = p.strip || (p.dend ? seg(p.dend, 0, .35) : 0); fs.forEach((g, i) => { const { mv, tag } = g.userData, [x0, x1] = tag === 'prop' ? [0, .35] : tag === 'bot' ? [.2, .45] : [.35, 1], [y0, y1] = tag === 'side' ? [0, .5] : tag === 'bot' ? [.6, .9] : [.55, 1], in_ = seg(f, x0, x1), out = seg(sp, y0, y1), d = (1 - in_) * .55 + out * .8; g.visible = in_ > .01 && out < .985; g.position.set(mv[0] * d * (mv[0] * (i % 5 ? 1 : 1)), tag === 'prop' ? (1 - in_) * -1.75 - out * .6 : tag === 'bot' ? (1 - in_) * -.2 - out * .5 : 0, mv[2] * d + (tag !== 'side' ? out * 1.1 : 0)); if (mv[0]) g.position.x = mv[0] * d; g.scale.setScalar(tag === 'side' ? 1 : 1); });
      const see = (pr > 0 && !(p.cure > .02) && !(p.dend > 0)) || gh; front.forEach((o) => { o.material = see ? ghost(o.userData.m) : o.userData.m; o.castShadow = !see; });
      const l1 = Math.min(top, sof * seg(pr, .02, .36) + (top - sof) * seg(pr, .68, .97)), l2 = sof * seg(pr, .36, .68) + (top - sof) * seg(pr, .68, .97), lb = bh * seg(pr, .68, .97);
      [[cc[0], l1 / top], [cc[1], l2 / top], [cbm, lb / bh]].forEach(([o, k]) => { o.visible = k > .003; o.scale.y = Math.max(.003, k); });
      const X = xray || (p.dpour > 0 && !p.dend) ; [...cc, cbm].forEach((o) => { o.material = X ? concX : conc; }); jet.castShadow = false; conc.color.setRGB(...(pr < 1 || hard < 1 ? [mix(.5, 1, hard), mix(.52, 1, hard), mix(.53, 1, hard)] : [1, 1, 1])); concX.color.copy(conc.color); conc.roughness = mix(.42, .9, hard); [...cc, cbm].forEach((o) => o.castShadow = !X); edges.forEach((e) => e.visible = X);
      const on = pr > .005 && pr < .99, hx = pr < .34 ? -xc : pr < .38 ? mix(-xc, xc, seg(pr, .34, .38)) : pr < .68 ? xc : mix(xc, -xc, seg(pr, .68, .97)), lv = pr < .36 ? l1 : pr < .68 ? l2 : sof + lb; hose.visible = on; hose.position.set(hx, Math.max(top + .1, 0), 0); jet.visible = on && !(pr > .34 && pr < .38); jet.scale.y = Math.max(.05, top + .24 - lv); jet.position.set(hx, (top + .24 + lv) / 2, 0); 
      wt.userData.drop(Math.max(p.load || 0, p.fload || 0)); wt.position.y = top + wt.userData.lift;
      const fa = p.fall || 0, t = Math.max(0, fa - .3) * 5, y = Math.min(sof - .004, .5 * 6 * t * t), hit = Math.sqrt(2 * sof / 6), b = t > hit ? Math.exp(-(t - hit) * 5) * Math.abs(Math.sin((t - hit) * 9)) * .05 : 0; bg.position.y = -y + b - (fa > 0 ? seg(fa, .05, .3) * .006 : 0); bg.rotation.z = t > 0 && t < hit ? Math.sin(t / hit * Math.PI) * .05 : 0;
      crack.visible = fa > 0 && t < .06; crack.children.forEach((o) => { if (o.geometry.type !== 'PlaneGeometry') o.geometry.setDrawRange(0, Math.floor(seg(fa, 0, .26) * 16) * 6); }); scar.forEach((o) => o.visible = t > .06);
      deb.visible = t > .02; if (deb.visible) { D.forEach((q, i) => { const yy = q.y - 3 * t * t, g0 = q.y > 0 ? Math.sqrt(q.y / 3) : 0, u = Math.min(t, g0 * 1.15); put(deb, i, q.x + q.vx * u, Math.max(.012, yy), q.z + q.vz * u + Math.sign(q.vz) * .06 * Math.min(1, u * 3), q.r + u * 4, q.r * 2, u * 3, q.k); }); deb.instanceMatrix.needsUpdate = true; }
      st.visible = (p.inside || 0) > .02 && !(p.path > 0); const o = seg(p.inside || 0, 0, .4); red.opacity = .95 * o; blu.opacity = .42 * o;
    }, show: (p) => p.path || p.hot || 0, hud: (p) => p.cure > 0 && !p.strip ? `第 ${Math.round(p.cure * 28)} 天　强度 ${Math.round(strength(p.cure * 28) * 100)}%` : '' };
  },
};
