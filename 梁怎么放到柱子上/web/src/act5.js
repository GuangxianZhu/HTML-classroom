// 第 5 幕：工厂钢架（门式刚架）。锚栓 → 立柱 → 吊梁 → 穿高强螺栓 → 初拧 → 终拧 → 支撑和檩条
import * as THREE from 'three';
import { S5, LOAD, sag5, clamp5 } from './core.js';
import { V, clamp, mix, seg, mats, mesh, box, cyl, bar, inst, weight, Flow, world, placer, bx, cy, join, arrowGeo, over } from './kit.js';
const { xc, ch, cb, ctw, ctf, colTop, ped, grout, bpl, bpw, bpt, ax, az, ar, deep, top, bh, bb, btw, btf, hd, hl, ept, epw, ep0, ep1, rows, bz, br, nut, out, face, y0, theta } = S5, S = [-1, 1];
const V0 = [0, 1.18, 0, 16, 9, 3.7, 3], VJ = [-xc + .17, 1.92, 0, 40, 12, .74, .66], VB = [-xc, .12, 0, 28, 16, .95, .62], VN = [-xc + .16, 1.965, .03, 62, 10, .4, .36], ORD = [2, 1, 3, 0], LZ = -2.4;

export const act5 = {
  id: '5', name: '工厂钢架', short: '钢架', ready: true, card: '高强螺栓把两块钢板夹死',
  steps: [
    { key: 'anchor', d: 7, t: '基础里先埋好螺栓', x: '柱子站的混凝土墩子叫<b>基础</b>。浇混凝土时就把带弯钩的长螺栓埋进去，它叫<b>地脚螺栓</b>。', view: VB, tags: [[-xc - ax, .22, az, '地脚螺栓'], [-xc + .2, -.28, .1, '埋在地下半米']] },
    { key: 'col', d: 6, t: '立起钢柱', x: '柱子的截面像字母 H，叫 <b>H 形钢</b>，省料又结实。脚下焊着一块<b>底板</b>，板上的孔套进地脚螺栓。', view: V0, tags: [[xc, 1.2, .1, 'H 形钢柱'], [-xc, .15, .15, '底板']] },
    { key: 'foot', d: 6, t: '拧紧柱脚', x: '螺母一颗颗拧紧，柱子就站住了。底板下面的缝用<b>砂浆</b>灌满，重量才能均匀压到基础上。', view: VB, tags: [[-xc + ax, .21, az, '拧紧螺母'], [-xc - .1, ped + .015, .15, '灌满砂浆', 1]] },
    { key: 'lift', d: 7, t: '吊起钢梁，对准孔', x: '梁两头各焊一块竖着的钢板，叫<b>端板</b>。梁落到位时，端板上的孔正对着柱子上的孔。', view: [-xc + .45, 1.98, 0, 34, 10, 1.7, 1.35], tags: [[-face + .01, 1.70, .08, '端板', 1], [-.7, top - .1, .06, '钢梁']] },
    { key: 'bolt', d: 6, t: '穿上高强螺栓', x: '<b>高强螺栓</b>用特别硬的钢做成，能拧得非常紧。每边八颗，先全部穿好，用手带上螺母。', view: VJ, tags: [[-face + .05, rows[3], bz, '螺栓和螺母', 1]] },
    { key: 'snug', d: 6, t: '第一遍：初拧', x: '从中间往两头，每颗先拧到贴紧，叫<b>初拧</b>。拧好画一道白线，等下看它转了没有。', view: VN, tags: [[-face + .045, rows[2] - .012, bz + .01, '白线对齐', 1]] },
    { key: 'final', d: 6, t: '第二遍：终拧', x: '再按规定的力拧到底，叫<b>终拧</b>。白线错开了，说明这颗真的拧过，没有漏。', view: VN, tags: [[-face + .045, rows[2] - .012, bz + .01, '白线错开了', 1]] },
    { key: 'clamp', d: 6, t: '螺栓像很紧的夹子', x: `每颗把两块钢板夹住，力气约 <b>${Math.round(clamp5())} 吨</b>，板和板一点也滑不动。第 1 幕勒紧绳子也是这个道理：<b>压得紧，才有摩擦力</b>。`, view: [-xc + .1, 1.92, 0, 14, 8, .8, .7], tags: [[-face, ep0 + .03, .09, '两块板被压死', 1]] },
    { key: 'brace', d: 7, t: '装支撑和檩条', x: '后面再立一榀同样的架子。柱子之间拉交叉的<b>支撑</b>防止前后倒，梁上铺<b>檩条</b>，用来托屋面。', view: [0, 1.25, -1.1, 33, 14, 4.5, 3.3], tags: [[xc, 1.15, -1.2, '柱间支撑'], [-.5, top + .12, -1.2, '檩条']] },
    { key: 'load', d: 5, t: '压上同一块铁', x: `还是那块 <b>${LOAD} 公斤</b>的铁。对钢架来说轻得很。`, view: V0, tags: [] },
    { key: 'path', d: 6, t: '看重量往哪走', x: '梁 → 端板和螺栓 → 柱子 → 底板 → 基础 → 地面。<b>转弯的地方全靠那几颗螺栓夹住</b>。', view: [0, 1.15, 0, 12, 6, 3.7, 3], tags: [[-xc, 1, .1, `左柱 ${LOAD / 2} kg`], [xc, 1, .1, `右柱 ${LOAD / 2} kg`]] },
  ],
  faults: [{ id: 'loose', btn: '故意省一步：少穿螺栓，也不拧紧', base: { anchor: 1, col: 1, foot: 1, lift: 1 }, back: 'path', steps: [
    { key: 'fbolt', d: 5, t: '八颗只穿两颗，还没拧', x: '螺母只用手带了几圈，和钢板之间还有缝。其他孔都空着。', view: VJ, tags: [[-face + .05, rows[2] - .01, bz, '螺母没贴紧', 1], [-face + .02, rows[0] + .01, bz, '空孔']] },
    { key: 'fload', d: 4, t: '压上同一块铁', x: '梁中间往下压，梁的两头就想跟着转。接头上边被往外拉，偏偏上边一颗螺栓都没有。', view: V0, tags: [] },
    { key: 'open', d: 5, t: '接头张开，梁垂下去', x: '端板上边离开了柱子，只剩下边顶着。<b>梁中间塌下一截，螺栓随时会被拉断</b>。', view: [-.86, 1.92, 0, 4, 2, 1.05, .72], tags: [[-face + .012, ep1 - .01, .08, '这里张开了'], [-.5, top - bh, .09, '红线是原来的高度', 1]] } ] }],
  more: `<h3>为什么要拧那么紧</h3><p>这里画的是直径 20 毫米、10.9 级的高强螺栓。规范给它定的夹紧力是 ${S5.preload} 千牛，相当于 ${clamp5().toFixed(1)} 吨压在钢板上。一个接头八颗，合起来一百多吨。</p><p>钢板被压得这么紧，梁想往下滑，先要克服板和板之间的摩擦力。铁块分到每边只有 ${LOAD / 2} 公斤，差得远。</p><h3>为什么上边的螺栓最要紧</h3><p>梁中间往下弯，两头就会翘着转，接头上边被拉开，下边被压紧。所以上边排得密，端板还高出梁一截，多放一排。</p><h3>梁头下面的三角板</h3><p>叫<b>加腋</b>。接头处受力最大，把梁加高一截，螺栓之间离得远，更有劲。</p><h3>和真厂房不一样的地方</h3><p>真的门式刚架跨度常常有十几到三十几米，梁是斜的，方便排雨水，也不会只有两榀。这里缩小、放平，好和前四幕对着看。</p><p>只穿两颗松螺栓也不一定马上塌，“张开”画得比实际夸张，是示意。这块铁单独压不垮它，真正危险的是屋面、积雪和大风。</p><p class="src">依据：接头上部螺栓受拉、梁端加腋、端板比梁高，见<a href="https://support.tekla.com/doc/tekla-structures/2026/conn_102_help_eaves_haunch">檐口加腋节点说明</a>和<a href="https://fr.slideshare.net/m_nripendra/17372162-economicsforstructuralsteelportalframes-1">门式刚架教材</a>。夹紧力是中国钢结构规范的取值。尺寸是缩小的示意。</p>`,

  build(lite) {
    const m = mats(), s = world('site', lite), put = placer(), std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: .35, roughness: .5, ...o });
    const cM = std(0x55758f), bM = std(0xa94a31), zinc = std(0xb9c0c4, { metalness: .8, roughness: .35 }), hs = std(0x5b6066, { metalness: .8, roughness: .35 }), white = new THREE.MeshBasicMaterial({ color: 0xffffff }), dark = new THREE.MeshBasicMaterial({ color: 0x0c0d0f }), gm = std(0xa9a69e, { metalness: 0, roughness: .95 });
    // ---------- 基础、地脚螺栓 ----------
    const pedG = join([bx(.6, .1 + deep + .1, .46, 0, 0, 0)]); pedG.translate(0, (.1 + deep + .1) / 2, 0);
    const mkPed = (p) => S.map((k) => { const o = mesh(p, pedG, m.conc, k * xc, ped - .7, 0); return o; }), peds = mkPed(s);
    const aPts = (x, z, a, b) => bar([V(x, a, z), V(x, b, z)], ar, .02, 10), AN = [], AU = [], xr = over(0xffb14a, .75), xl = new THREE.LineBasicMaterial({ color: 0x3c5a68, transparent: true, opacity: .8, depthTest: false });
    for (const k of S) for (const i of S) for (const j of S) { AN.push(aPts(k * xc + i * ax, j * az, -.1, y0 + .06)); AU.push(bar([V(k * xc + i * ax, 0, j * az), V(k * xc + i * ax, -deep, j * az), V(k * xc + i * (ax - .09), -deep, j * az)], ar, .03, 8)); }
    const anc = mesh(s, join(AN), zinc), ancU = mesh(s, join(AU), xr); ancU.renderOrder = 8; ancU.castShadow = false;
    const pit = S.map((k) => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.6, .6, .46)), xl); e.position.set(k * xc, ped - .4, 0); e.renderOrder = 7; s.add(e); return e; });
    // ---------- 柱：底板、H 形、加劲板、封顶板 ----------
    const H = colTop - y0, colG = (k) => { const a = [bx(bpl, bpt, bpw, 0, -bpt / 2, 0), bx(ctf, H, cb, ch / 2 - ctf / 2, H / 2, 0), bx(ctf, H, cb, -ch / 2 + ctf / 2, H / 2, 0), bx(ch - 2 * ctf, H, ctw, 0, H / 2, 0), bx(ch, .012, cb, 0, H + .006, 0)];
      for (const y of [top - btf / 2, top - bh - hd + .006]) for (const j of S) a.push(bx(ch - 2 * ctf, .01, cb / 2 - ctw / 2 - .006, 0, y - y0, j * (cb / 4 + ctw / 4))); return join(a); };
    const cG = colG(), cols = S.map((k) => mesh(s, cG, cM, k * xc, y0, 0));
    const an = inst(s, join([cy(.026, .005, 0, .0025, 0), (() => { const g = new THREE.CylinderGeometry(.021, .021, .02, 6); g.translate(0, .015, 0); return g; })()]), hs, 8), gr = S.map((k) => box(s, bpl + .03, grout, bpw + .03, gm, k * xc, ped + grout / 2, 0, .004));
    // ---------- 梁：H 形 + 加腋 + 端板，能弯 ----------
    const a0 = face - ept, tri = (k) => { const q = new THREE.Shape(), X = (v) => v; q.moveTo(X(a0), top - bh); q.lineTo(X(a0 - hl), top - bh); q.lineTo(X(a0), top - bh - hd + .009); const w = new THREE.ExtrudeGeometry(q, { depth: btw, bevelEnabled: false }); w.translate(0, 0, -btw / 2); const L = Math.hypot(hl, hd), f = bx(L, .009, bb, 0, 0, 0); f.rotateZ(-Math.atan2(hd, hl)); f.translate(a0 - hl / 2, top - bh - hd / 2 + .004, 0); const g = join([w, f]); if (k < 0) g.rotateY(Math.PI); return g; };
    const bG = join([bx(2 * a0, btf, bb, 0, top - btf / 2, 0, 40), bx(2 * a0, btf, bb, 0, top - bh + btf / 2, 0, 40), bx(2 * a0, bh - 2 * btf, btw, 0, top - bh / 2, 0, 40), tri(1), tri(-1), ...S.map((k) => bx(ept, ep1 - ep0, epw, k * (face - ept / 2), (ep0 + ep1) / 2, 0))]);
    const P0 = bG.attributes.position.array.slice(), bm = new THREE.Group(); s.add(bm); const bmesh = mesh(bm, bG, bM); let bent = 0;
    const bend = (th) => { if (th === bent) return; bent = th; const p = bG.attributes.position, q = Math.PI / 2 / face, A = sag5(th); for (let i = 0; i < p.count; i++) { const x = P0[i * 3], y = P0[i * 3 + 1]; p.setXYZ(i, x - (y - ep0) * th * Math.sin(q * x), y - A * Math.cos(q * x), P0[i * 3 + 2]); } p.needsUpdate = true; bG.computeVertexNormals(); };
    const rope = new THREE.Group(); bm.add(rope); for (const k of S) { const a = V(k * .55, top + .005, 0), b = V(0, top + .75, 0), o = cyl(rope, .008, a.distanceTo(b), m.steel, k * .275, top + .3775, 0); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); mesh(rope, new THREE.TorusGeometry(.03, .007, 8, 18), m.steel, k * .55, top + .02, 0); } cyl(rope, .01, 3, m.steel, 0, top + 2.28, 0); mesh(rope, new THREE.TorusGeometry(.035, .01, 8, 20), m.steel, 0, top + .765, 0);
    // ---------- 孔、螺栓、螺母、白线 ----------
    const B = []; for (const k of S) for (const o of ORD) for (const j of S) B.push({ k, y: rows[o], z: j * bz, o: ORD.indexOf(o), j }); const NB = B.length;
    const disc = new THREE.CircleGeometry(br + .001, 18); disc.rotateY(Math.PI / 2);
    const hC = inst(s, disc, dark, NB), hB = inst(bm, disc, dark, NB); hC.castShadow = hB.castShadow = false;
    B.forEach((b, i) => { put(hC, i, b.k * (face - .0006), b.y, b.z, 0, b.k > 0 ? Math.PI : 0); put(hB, i, b.k * (a0 - .0006), b.y, b.z, 0, b.k > 0 ? Math.PI : 0); });
    const hex = (r, h, x) => { const g = new THREE.CylinderGeometry(r, r, h, 6); g.rotateZ(Math.PI / 2); g.translate(x, 0, 0); return g; }, rh = nut / Math.sqrt(3);
    const boltG = join([cy(br, ctf + ept + out, (ept + out - ctf) / 2, 0, 0, 'x', 16), cy(.0185, .004, -ctf - .002, 0, 0, 'x'), hex(rh, .013, -ctf - .0105)]), nutG = join([cy(.0185, .004, .002, 0, 0, 'x'), hex(rh, .018, .013)]);
    const bo = inst(s, boltG, hs, NB), nu = inst(s, nutG, hs, NB), mn = inst(s, bx(.001, .005, .012, .0224, 0, .0105), white, NB), mp = inst(s, bx(.001, .005, .018, .0006, 0, .0285), white, NB); mn.castShadow = mp.castShadow = false;
    const wr = new THREE.Group(); s.add(wr); cyl(wr, .024, .05, m.steel, .037, 0, 0, 'x'); cyl(wr, .019, .03, m.steel, .07, 0, 0, 'x'); cyl(wr, .009, .34, m.steel, .07, 0, .17, 'z'); cyl(wr, .015, .13, m.blue, .07, 0, .37, 'z');
    // ---------- 夹紧示意 ----------
    const cl = new THREE.Group(); s.add(cl); const cmA = over(0xff8a1a), cmB = over(0x2f86ff, .5), ca = inst(cl, arrowGeo(.13, .009), cmA, 8); ca.castShadow = false; ca.renderOrder = 14; const pl = mesh(cl, new THREE.BoxGeometry(.012, ep1 - ep0, epw), cmB, -face, (ep0 + ep1) / 2, 0); pl.castShadow = false; pl.renderOrder = 13;
    // ---------- 第二榀、柱间支撑、檩条 ----------
    const f2 = new THREE.Group(); s.add(f2); f2.position.z = LZ; mkPed(f2); const bG2 = bG.clone(); mesh(f2, bG2, bM); for (const k of S) mesh(f2, cG, cM, k * xc, y0, 0);
    const br2 = new THREE.Group(); s.add(br2); const rods = []; for (const k of S) for (const t of S) { const a = V(k * xc + t * .012 , t > 0 ? .32 : 1.98, -.03), b = V(k * xc + t * .012, t > 0 ? 1.98 : .32, LZ + .03), o = cyl(br2, .009, a.distanceTo(b), zinc, 0, 0, 0); o.position.copy(a).lerp(b, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); rods.push(o); for (const e of [a, b]) box(br2, .008, .1, .09, cM, k * xc + t * .012, e.y, e.z + (e.z > -1 ? -.02 : .02), .002); const c = cyl(br2, .016, .12, hs, 0, 0, 0); c.position.copy(a).lerp(b, .3); c.quaternion.copy(o.quaternion); }
    const Lp = -LZ + .34, pg = join([bx(.003, .12, Lp, 0, .06, 0), bx(.05, .003, Lp, .025, .0015, 0), bx(.05, .003, Lp, .025, .1185, 0), bx(.003, .018, Lp, .05, .009, 0), bx(.003, .018, Lp, .05, .111, 0)]), pur = [-.98, -.5, .5, .98].map((x) => { const g = new THREE.Group(); s.add(g); mesh(g, pg, zinc, x, 0, LZ / 2); for (const z of [0, LZ]) box(g, .006, .1, .07, cM, x - .005, .05, z, 0); return g; });
    const wt = weight(s), line = mesh(s, new THREE.BoxGeometry(2 * a0, .006, .006), over(0xff2d1f, .95), 0, top - bh, bb / 2 + .01); line.castShadow = false; line.renderOrder = 9;
    const flow = new Flow(s, S.map((k) => [V(k * .1, top - bh / 2, .07), V(k * xc, top - bh / 2, .11), V(k * xc, ped, .11), V(k * xc, .0, .235)]));
    return { scene: s, flow, pose(p) {
      const a = p.anchor || 0, c = p.col || 0, ft = p.foot || 0, lf = p.lift || 0, loose = p.fbolt !== undefined;
      const pr = seg(a, .42, .9); peds.forEach((o) => { o.visible = pr > .01; o.scale.y = Math.max(.01, (.6 + .1 * pr) / .7); }); anc.visible = a > 0; anc.position.y = ancU.position.y = (1 - seg(a, 0, .3)) * .5; ancU.visible = a > 0 && !(c > .02); pit.forEach((o) => o.visible = ancU.visible);
      const lean = .003 * (1 - seg(p.snug || 0, 0, .8)); cols.forEach((o, i) => { const u = seg(c, i * .2, .7 + i * .2); o.visible = c > i * .2 || (c > 0 && !i); o.position.y = y0 + (1 - u) * 1.3; o.rotation.z = -S[i] * lean; });
      let n = 0; for (const k of S) for (const i of S) for (const j of S) { const q = n % 4, u = seg(ft, q * .14, q * .14 + .3); put(an, n++, k * xc + i * ax, y0 + (1 - u) * .045 + (ft > 0 ? 0 : .3), j * az, 0, -(1 - u) * 14, 0, ft > q * .14 ? 1 : 1e-4); } an.instanceMatrix.needsUpdate = true; gr.forEach((o) => { const u = seg(ft, .72, 1); o.visible = u > .01; o.scale.set(1, 1, Math.max(.02, u)); });
      const th = (p.open ? seg(p.open, .08, .6) * (1 + Math.sin(clamp((p.open - .5) / .4) * Math.PI * 3) * .05 * (1 - clamp((p.open - .5) / .4))) : 0) * theta;
      bm.visible = lf > 0; bm.position.y = (1 - seg(lf, 0, .88)) * 1.1 + (loose ? -.002 : 0); bm.rotation.y = 0; bend(th); rope.visible = lf > 0 && !(p.bolt > .5) && !(p.fbolt > .5);
      const tl = p.bolt || 0, sn = p.snug || 0, fi = p.final || 0; hB.visible = !th || true; if (th) B.forEach((b, i) => put(hB, i, b.k * (a0 - .0012 - (b.y - ep0) * th), b.y, b.z, 0, b.k > 0 ? Math.PI : 0, 0)); else if (hB.userData.th) B.forEach((b, i) => put(hB, i, b.k * (a0 - .0006), b.y, b.z, 0, b.k > 0 ? Math.PI : 0)); if (th || hB.userData.th) hB.instanceMatrix.needsUpdate = true; hB.userData.th = th;
      hC.visible = c > .95 && lf < .9;
      B.forEach((b, i) => {
        const use = !loose || b.o === 0, w = loose ? p.fbolt * .9 : tl, t0 = b.o * .13 + (b.j < 0 ? .06 : 0), u1 = use ? seg(w, t0, t0 + .28) : 0, u2 = use ? seg(w, t0 + .2, t0 + .46) : 0, ry = b.k > 0 ? Math.PI : 0, dx = b.k * (b.y - y0) * lean, q = b.o * .22, s1 = loose ? 0 : seg(sn, q + .03, q + .2), s2 = seg(fi, q + .03, q + .2);
        put(bo, i, b.k * (face + (1 - u1) * .085) + dx, b.y, b.z, 0, ry, 0, u1 > .001 ? 1 : 1e-4);
        const gap = loose ? .004 + (th ? -.003 * seg(p.open, .08, .3) : 0) : (1 - s1) * .009, nx = a0 - (b.y - ep0) * th - gap - (1 - u2) * .09, r = -(1 - u2) * 9 + s1 * 6.28 + s2 * 1.05; put(nu, i, b.k * nx, b.y, b.z, r * -b.k, ry, 0, u2 > .001 ? 1 : 1e-4);
        const on = !loose && s1 > .98; put(mn, i, b.k * nx, b.y, b.z, -b.k * s2 * 1.05 + (b.j > 0 ? 0 : Math.PI), b.k > 0 ? Math.PI : 0, 0, on ? 1 : 1e-4); put(mp, i, b.k * a0, b.y, b.z, b.j > 0 ? 0 : Math.PI, b.k > 0 ? Math.PI : 0, 0, on ? 1 : 1e-4);
      }); for (const o of [bo, nu, mn, mp]) o.instanceMatrix.needsUpdate = true;
      const w = sn > 0 && sn < .93 && !fi ? sn : fi > 0 && fi < .93 ? fi : -1; wr.visible = w >= 0; if (w >= 0) { const o = Math.min(3, Math.floor(w / .22)), v = clamp((w - o * .22) / .22), y = rows[ORD[o]], e = seg(v, .13, .91); wr.position.set(-a0 + (1 - seg(v, 0, .13)) * .06, y, bz); wr.rotation.x = fi ? mix(.5, -.5, e) : mix(.5, -.5, (e * 3) % 1.0001); }
      const cv = p.clamp || 0; cl.visible = cv > .02 && !(p.brace > 0); if (cl.visible) { const g = (1 - seg(cv, .05, .5)) * .06; let i = 0; for (const y of rows) for (const t of S) put(ca, i++, -face + (t > 0 ? ept + .03 + g : -ctf - .02 - g), y, bz, 0, 0, t * Math.PI / 2); ca.instanceMatrix.needsUpdate = true; cmB.opacity = .55 * seg(cv, .3, .6); }
      const z = p.brace || 0; f2.visible = z > 0; f2.position.y = (1 - seg(z, 0, .32)) * 2.4; br2.visible = z > .35; br2.scale.setScalar(1); br2.position.y = (1 - seg(z, .35, .6)) * .5; pur.forEach((g, i) => { const t = .55 + i * .08; g.visible = z > t; g.position.y = top + (1 - seg(z, t, t + .2)) * .6; });
      wt.userData.drop(Math.max(p.load || 0, p.fload || 0)); wt.position.y = top + wt.userData.lift - sag5(th); line.visible = th > .01;
    }, show: (p) => p.path || 0 };
  },
};
