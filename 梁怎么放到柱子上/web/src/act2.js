// 第 2 幕：中国古代木结构。石础 → 柱 → 横木燕尾榫 → 梁坐到短榫上；最后单独看一朵斗拱
import * as THREE from 'three';
import { W2, LOAD, G } from './core.js';
import { V, clamp, mix, seg, mats, mesh, box, cyl, weight, Flow, world, bx, cy, join, arrowGeo, over } from './kit.js';
const { xc, r, base, top, bw, bh, over: ov, tn, th: tnh, gap, ty, hh, hw, neck, wide, dep, face } = W2, S = [-1, 1];
const V0 = [0, 1.15, 0, 16, 9, 3.8, 3], VT = [-xc + .13, 1.72, 0, 30, 34, .82, .66];

export const act2 = {
  id: '2', name: '中国古代木结构', short: '木构', ready: true, card: '梁坐在柱头上，横木把柱子拉住',
  steps: [
    { key: 'post', d: 5, t: '柱子立在石头上', x: '柱子不埋进土里，直接站在石墩上，石墩叫<b>柱础</b>。木头离开湿地面，就不容易烂。', view: V0, tags: [[-xc, .1, .16, '柱础'], [xc, 1.1, r, '木柱']] },
    { key: 'tie', d: 7, t: '横木从上往下扣进去', x: '横木的两头做成外宽里窄，像燕子尾巴，叫<b>燕尾榫</b>。柱头上挖好一样形状的槽，对准了往下落。', view: VT, tags: [[-face + .12, ty - .02, .05, '横木'], [-xc - .03, top, .06, '柱头的槽']] },
    { key: 'lock', d: 6, t: '横着拔，拔不出来', x: '<b>榫头外面宽，槽口窄</b>，往两边拉就卡住。所以它的活是拉住柱子，不让柱子往外歪。', view: [-xc + .09, 1.74, 0, 10, 70, .5, .42], tags: [[-xc + .075, ty, .04, '卡在这里', 1]] },
    { key: 'seat', d: 7, t: '梁落下来，坐稳', x: '柱头中间留了一小块凸起，叫<b>凸榫</b>，梁底有个一样大的凹槽。凹凸一对上，梁就滑不走了。', view: [-xc + .2, 1.82, 0, 26, 9, 1.05, .85], tags: [[-xc, top + .03, .05, '凸榫进凹槽'], [-.95, top + bh - .05, .1, '梁（画成透明）']] },
    { key: 'load', d: 5, t: '压上同一块铁', x: `还是那块 <b>${LOAD} 公斤</b>的铁。全程没用一根钉子。`, view: V0, tags: [] },
    { key: 'path', d: 6, t: '看重量往哪走', x: '梁把重量压到柱头上，顺着柱子到石墩，再到地里。<b>箭头不走下面那根横木</b>。', view: [0, 1.12, 0, 12, 6, 3.8, 3], tags: [[-xc, .95, r, `左柱 ${LOAD / 2} kg`], [xc, .95, r, `右柱 ${LOAD / 2} kg`], [0, ty - hh, .06, '横木不扛铁块', 1]] },
    { key: 'pull', d: 6, t: '一晃，就轮到横木出力', x: '刮风或地震时，柱子想往外歪，横木马上把它们拽住。<b>梁扛重量，横木拉柱子</b>，各干各的。', view: [0, 1.35, 0, 12, 8, 3.8, 2.6], tags: [[0, ty - hh, .06, '横木被拉紧', 1]] },
    { key: 'dg', d: 9, t: '顺便看：斗拱', x: '屋檐伸得很远，柱子够不着。<b>斗拱</b>是一层层往外挑的木块，像托盘一样接住屋檐，再把重量收回到柱子上。', view: [0, 1.2, 0, 24, 7, 2.5, 2.1], tags: [[0, .93, .15, '斗：方木块', 1], [-.36, 1.12, .06, '拱：弯木条', 1], [.62, 1.72, .1, '屋檐压下来']] },
  ],
  faults: [{ id: 'straight', btn: '故意省一步：燕尾榫换成直榫', base: { post: 1 }, back: 'pull', steps: [
    { key: 'ftie', d: 5, t: '横木两头是直的', x: '<b>直榫</b>里外一样宽，落进槽里也严丝合缝。可是没有宽头卡着，横着一拉就出来。', view: [-xc + .09, 1.74, 0, 10, 70, .5, .42], tags: [[-xc + .05, ty, .03, '直的，没有卡住', 1]] },
    { key: 'fseat', d: 5, t: '照样盖上梁，压上铁', x: '不刮风、不地震，它站得好好的。<b>平时看不出毛病</b>。', view: V0, tags: [] },
    { key: 'fpull', d: 5, t: '一晃，横木被拔出来', x: '柱子往外歪，直榫一点点滑出槽，横木掉了下去。现在没有东西拉住柱子。', view: [.42, 1.2, 0, 14, 8, 2.9, 2.5], tags: [[face - .02, ty - .1, .07, '榫头滑出来了', 1]] },
    { key: 'fall', d: 5, t: '柱子倒了，梁跟着掉', x: '柱头那块凸榫只有几厘米高，管不住整根柱子。<b>梁和柱都没断，坏在没人拉住</b>。', view: [.45, 1.05, 0, 12, 9, 4.4, 2.9], tags: [] } ] }],
  more: `<h3>安装顺序</h3><p>横木要从柱头上面往下落，所以<b>必须先装横木，后放梁</b>。梁压在上面，横木也就跳不出来了。</p><h3>为什么叫燕尾榫</h3><p>榫头的头部宽 ${Math.round(wide * 1000)} 毫米，颈部只有 ${Math.round(neck * 1000)} 毫米。往外拉的时候，宽的那头过不了窄的槽口。力气全压在两个斜面上，所以木头干缩变松以后，还是会慢慢拔出来一点，老房子修缮时常要加铁件拉住。</p><h3>它们的正式名字</h3><p>柱头的凸榫叫馒头榫，梁底的凹槽叫海眼。跟梁同方向、在梁下面拉住柱子的横木叫随梁枋；沿着屋檐方向的叫檐枋、额枋，做法类似。</p><h3>斗拱</h3><p>这里只画了最简单的两层。大殿的斗拱会往外挑好几层，前后左右都有。它也像一叠垫子，地震时木块之间互相蹭，能消耗掉一部分晃动。</p><h3>和真房子不一样的地方</h3><p>“一晃就倒”画快了。真房子有好多排柱子互相牵着，屋顶又重，要歪到很大才会倒。柱子的倒法、横木掉下来的样子都是示意。</p><p class="src">依据：燕尾榫从柱顶落入、上面的构件能压住它，常见的损坏是榫头被拔出，见<a href="https://www.pure.ed.ac.uk/ws/files/24758306/CBM_paper_Chen_Qiu_Lu.pdf">燕尾榫节点研究</a>和<a href="https://bioresources.cnr.ncsu.edu/wp-content/uploads/2021/06/BioRes_16_3_5313_Gao_MWGFF_Investig_Restoring_Force_Model_Tenon_Joints_Timber_18874.pdf">木构榫卯试验</a>。尺寸是按常见比例取的示意。</p>`,

  build(lite) {
    const m = mats(), s = world('field', lite), tint = (b, c, o = {}) => Object.assign(b.clone(), { color: new THREE.Color(c), ...o });
    const wc = tint(m.peeled, 0xae8a72), wb = tint(m.peeled, 0xffffff), wt_ = tint(m.peeled, 0xdca888), inn = tint(m.end, 0xd8b088), wbG = Object.assign(wb.clone(), { transparent: true, opacity: .45, depthWrite: false }), stone = m.conc;
    // 平面形状（x, z）沿竖直方向拉伸
    const ext = (sh, h, y, seg_ = 40) => { const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: seg_ }); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
    const uvLog = (g) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); Math.abs(n.getY(i)) > .7 ? u.setXY(i, .5 + x / (2 * r), .5 + z / (2 * r)) : u.setXY(i, Math.atan2(z, -x) / 6.2832 * 1 + .5, y * .9); } return g; };
    const uvBox = (g, k = 1.6) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); Math.abs(n.getX(i)) > .7 ? u.setXY(i, z * 4, y * 4) : Math.abs(n.getY(i)) > .7 ? u.setXY(i, z * k * 1.5, x * .9) : u.setXY(i, y * k * 1.5, x * .9); } return g; };
    // ---------- 柱：原点在柱脚中心，槽朝 +x（右柱转 180°）。w1 是槽底宽，等于颈宽就是直榫 ----------
    const colShape = (w1) => { const q = new THREE.Shape(), a = Math.asin((neck / 2 + gap) / r), x0 = r * Math.cos(a), x1 = r - dep - gap; q.moveTo(x0, neck / 2 + gap); q.absarc(0, 0, r, a, Math.PI * 2 - a, false); q.lineTo(x1, -w1 / 2 - gap); q.lineTo(x1, w1 / 2 + gap); q.closePath(); return q; };
    const H = top - base, slot = hh + (top - ty), mkCol = (w1) => { const g = new THREE.Group(), c = new THREE.CylinderGeometry(r, r, H - slot, 48, 1, true); c.translate(0, (H - slot) / 2, 0); mesh(g, uvLog(c), wc); mesh(g, uvLog(ext(colShape(w1), slot, H - slot)), [inn, wc]); const f = new THREE.CircleGeometry(r, 40); f.rotateX(-Math.PI / 2); f.translate(0, H - slot, 0); mesh(g, f, inn); const f2 = new THREE.CircleGeometry(r, 40); f2.rotateX(Math.PI / 2); mesh(g, f2, inn); const t = new THREE.CylinderGeometry(tn * .62, tn * .7071, tnh, 4); t.rotateY(Math.PI / 4); t.translate(-.035 + .018, H + tnh / 2, 0); mesh(g, t, inn); return g; };
    const cols = S.map((k) => { const g = new THREE.Group(); s.add(g); g.position.set(k * xc, base, 0); const d = mkCol(wide), q = mkCol(neck); g.add(d, q); if (k > 0) d.rotation.y = q.rotation.y = Math.PI; g.userData = { d, q }; return g; });
    const cap = (() => { const pr = [[0, 0], [.2, 0], [.205, .02], [.195, .055], [.165, .09], [.155, base], [0, base]].map(([a, b]) => new THREE.Vector2(a, b)); return new THREE.LatheGeometry(pr, 40); })(); const plinth = [], caps = S.map((k) => { const o = mesh(s, cap, stone, k * xc, 0, 0); const pb = box(s, .5, .05, .5, stone, k * xc, -.008, 0, .006); plinth.push(pb); return o; });
    // ---------- 横木：肩膀按柱子的圆弧抱住 ----------
    const tieG = (w1) => { const q = new THREE.Shape(), R = r + gap, aH = Math.asin(hw / 2 / R), aN = Math.asin(neck / 2 / R), L = xc, x1 = L - r + dep; const P = []; const side = (k) => { const a = []; const n = 8; for (let i = 0; i <= n; i++) { const t = mix(aH, aN, i / n); a.push([k * (L - R * Math.cos(t)), R * Math.sin(t)]); } a.push([k * x1, w1 / 2]); return a; };
      const R1 = side(1), L1 = side(-1); P.push(...R1, ...R1.map(([x, z]) => [x, -z]).reverse(), ...L1.map(([x, z]) => [x, -z]), ...L1.slice().reverse()); P.forEach(([x, z], i) => i ? q.lineTo(x, z) : q.moveTo(x, z)); q.closePath(); return uvBox(ext(q, hh, ty - hh)); };
    const tie = new THREE.Group(); s.add(tie); const tieD = mesh(tie, tieG(wide), wt_), tieS = mesh(tie, tieG(neck), wt_);
    const outl = (w1) => { const g = new THREE.BufferGeometry(), a = xc - r, P = [[a, neck / 2], [a + dep, w1 / 2], [a + dep, -w1 / 2], [a, -neck / 2], [a, neck / 2]].map(([x, z]) => V(x, ty + .002, z)), T = []; for (let i = 0; i < 4; i++) { const u = P[i], v = P[i + 1], n = v.clone().sub(u).normalize(), w = V(-n.z, 0, n.x).multiplyScalar(.0022); T.push(u.clone().add(w), u.clone().sub(w), v.clone().add(w), v.clone().add(w), u.clone().sub(w), v.clone().sub(w)); } g.setFromPoints(T); return g; }, omat = over(0xffe14a), OL = [wide, neck].map((w1) => S.map((k) => { const o = new THREE.Mesh(outl(w1), omat); omat.side = THREE.DoubleSide; o.renderOrder = 18; if (k < 0) o.rotation.y = Math.PI; tie.add(o); return o; }));
    // ---------- 梁：两头底面有凹槽 ----------
    const bm = new THREE.Group(), bg = new THREE.Group(); s.add(bg); bg.add(bm); bg.matrixAutoUpdate = false; const xe = xc + ov, ml = tn / 2 + .003, mx = xc + .017, mh = tnh + .006;   // 凹槽中心略偏外，躲开燕尾槽
    const beamG = uvBox(join([bx(2 * xe, bh - mh, bw, 0, top + mh + (bh - mh) / 2, 0), bx(2 * (mx - ml), mh, bw, 0, top + mh / 2, 0), ...S.flatMap((k) => [bx(xe - mx - ml, mh, bw, k * (mx + ml + xe) / 2, top + mh / 2, 0), ...S.map((j) => bx(2 * ml, mh, bw / 2 - ml, k * mx, top + mh / 2, j * (bw / 2 + ml) / 2))])])); const beam = mesh(bm, beamG, wb);
    const mort = S.map((k) => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * ml, mh, 2 * ml)), new THREE.LineBasicMaterial({ color: 0x5a2a08 })); e.position.set(k * mx, top + mh / 2, 0); bm.add(e); return e; });
    const wt = weight(bg, 0, [bh, bw]);
    // ---------- 箭头：柱子往外、横木被拉 ----------
    const red = over(0xff3b2e, .95), org = over(0xff8a1a), mkA = (mt, x, y, z, k, l) => { const o = mesh(s, arrowGeo(l, l * .075), mt, x, y, z); o.rotation.z = -k * Math.PI / 2; o.castShadow = false; o.renderOrder = 15; return o; };
    const outA = S.map((k) => mkA(org, k * (xc + .42), ty - .1, 0, k, .24)), pulA = S.map((k) => mkA(red, k * .95, ty - hh / 2, hw / 2 + .02, k, .5)), bar_ = mesh(s, new THREE.BoxGeometry(1.2, .02, .02), red, 0, ty - hh / 2, hw / 2 + .02); bar_.castShadow = false; bar_.renderOrder = 15;
    // ---------- 斗拱：单独的小场景 ----------
    const dg = new THREE.Group(); s.add(dg); const lv = []; { const L = (y) => { const g = new THREE.Group(); dg.add(g); g.userData.y = y; lv.push(g); return g; };
      const c0 = new THREE.Group(); dg.add(c0); const cc = new THREE.CylinderGeometry(r, r, .84, 40, 1); mesh(c0, uvLog(cc), wc, 0, .42 + .0, 0);
      const dou = (g, w, h, x, y, z) => { const k = h * .4, a = new THREE.CylinderGeometry(w * .7071, w * .52, k, 4, 1); a.rotateY(Math.PI / 4); a.translate(0, k / 2, 0); const q = join([a, bx(w, h - k, w, 0, k + (h - k) / 2, 0)]); mesh(g, uvBox(q, 2), wb, x, y, z); };   // 斗：下面收窄（斗欹），上面方
      const gong = (g, L_, h, w, y, ax, z = 0) => { const q = new THREE.Shape(), e = L_ / 2, c = h * .55; q.moveTo(-e, h); q.lineTo(-e, h * .5); for (let i = 1; i <= 4; i++) { const t = i / 4; q.lineTo(-e + c * 1.5 * Math.sin(t * 1.5708), h * .5 * Math.cos(t * 1.5708)); } for (let i = 4; i >= 0; i--) { const t = i / 4; q.lineTo(e - c * 1.5 * Math.sin(t * 1.5708), h * .5 * Math.cos(t * 1.5708)); } q.lineTo(e, h); q.closePath(); const o = new THREE.ExtrudeGeometry(q, { depth: w, bevelEnabled: false }); o.translate(0, 0, -w / 2); if (ax === 'z') o.rotateY(Math.PI / 2); mesh(g, uvBox(o, 2), wt_, 0, y, z); };
      let g = L(.84); dou(g, .3, .17, 0, .84, 0);                                  // 坐斗
      g = L(1.01); gong(g, .76, .13, .09, .95, 'x'); gong(g, .6, .13, .09, .951, 'z');   // 第一层拱，十字交叉，嵌进斗口
      g = L(1.08); for (const [x, z] of [[-.32, 0], [.32, 0], [0, 0], [0, .24], [0, -.24]]) dou(g, .13, .1, x, 1.081, z);
      g = L(1.18); gong(g, 1.3, .13, .09, 1.145, 'x'); for (const z of [-.24, 0, .24]) if (z) gong(g, .5, .12, .07, 1.146, 'x', z);
      g = L(1.28); for (const x of [-.58, -.32, 0, .32, .58]) dou(g, .13, .1, x, 1.276, 0); for (const z of [-.24, .24]) for (const x of [-.18, .18]) dou(g, .1, .09, x, 1.267, z);
      g = L(1.36); box(g, 1.9, .14, .1, wb, 0, 1.41, 0, .006); for (const k of S) { const c = cyl(g, .075, 1.5, wc, k * .58, 1.545, 0, 'z', 28); c.name = 'purlin'; } cyl(g, .075, 1.5, wc, 0, 1.545, 0, 'z', 28);
      g = L(1.6); for (const z of [-.6, -.36, -.12, .12, .36, .6]) box(g, 2.1, .07, .06, wb, 0, 1.655, z, .006); }
    const eave = S.map((k) => { const o = mesh(dg, arrowGeo(.26, .02), org, k * .58, 1.72, .1); o.rotation.z = Math.PI; o.castShadow = false; o.renderOrder = 16; return o; });
    const flow = new Flow(s, S.map((k) => [V(k * .1, top + bh / 2, bw / 2 + .01), V(k * xc, top + bh / 2, bw / 2 + .01), V(k * xc, base, r + .02), V(k * xc, 0, .24)])), flD = new Flow(dg, S.flatMap((k) => [[V(k * .58, 1.55, .12), V(k * .58, 1.25, .1), V(k * .33, 1.1, .1), V(k * .05, .95, .14), V(k * .03, .05, r + .02)]]), .17, .8);
    const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), rotAt = (x, y, a) => M.makeTranslation(x, y, 0).multiply(M2.makeRotationZ(a)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, 0));
    return { scene: s, flow, pose(p, o = {}) {
      const po = p.post || 0, st = p.ftie !== undefined, D = p.dg || 0, main = D <= 0; dg.visible = !main; tie.visible = bg.visible = main; caps[0].visible = caps[1].visible = main; plinth.forEach((q) => q.visible = main);
      const ti = st ? p.ftie : p.tie || 0, se = st ? seg(p.fseat || 0, 0, .5) : p.seat || 0, pu = p.fpull || 0, fa = p.fall || 0;
      // 柱子：装好 → 直榫时往外歪 → 倒
      const lockA = p.lock > 0 && p.lock < 1 ? Math.sin(p.lock * Math.PI * 4) * .0016 * (p.lock < .9 ? 1 : 0) : 0, sway = p.pull > 0 && p.pull < 1 ? Math.sin(p.pull * Math.PI * 6) * .006 * (1 - p.pull) : 0;
      const t2 = clamp(fa / .5), aR = pu ? seg(pu, .08, .62) * .062 + (pu < .1 ? 0 : 0) : 0, aFall = fa ? mix(.062, Math.PI / 2 - .012, t2 * t2) : 0, A = [pu ? seg(pu, .08, .62) * .012 : 0, fa ? aFall : aR];
      cols.forEach((g, i) => { const u = seg(po, i * .25, .7 + i * .25); g.visible = main && (po > i * .25 || !i); g.userData.d.visible = !st; g.userData.q.visible = st; const a = -S[i] * (A[i] + 0) + sway, px = S[i] * r; g.rotation.z = a;
        g.position.set(S[i] * xc + px - px * Math.cos(a) , base + (1 - u) * 1.1 - px * Math.sin(a), 0); if (fa && i) { const e = seg(t2, .55, 1); g.position.y = mix(g.position.y, r + .004, e * e); g.position.x += .15 * e; } if (a * S[i] > 0) g.position.set(S[i] * xc, base, 0); });
      // 横木
      const u = seg(ti, .05, .85), td = clamp((pu - .5) / .42), f = td * td * 1.0, ld = ty - hh - .012; tieD.visible = !st; tieS.visible = st; tie.visible = main && ti > 0; tie.position.set(-.0 + (pu ? -.004 * seg(pu, .1, .5) : 0) + sway * 1.2 + .0, (1 - u) * .42 - f * ld, 0); tie.rotation.set(0, 0, 0);
      if (td > 0) { const y = seg(td, .06, .3); tie.position.z = y * .3 + td * .16; tie.rotation.y = -.05 * td; tie.rotation.z = -Math.sin(td * Math.PI) * .07; }
      OL.forEach((q, i) => q.forEach((o) => o.visible = i ? st && ti > .85 && !(p.fseat > 0) : p.lock > .03 && !(p.seat > 0)));
      // 梁：落下、坐稳；倒的时候右头掉到地上
      const lift = (1 - seg(se, .05, .8)) * .55; bm.visible = se > 0; bm.position.y = lift; const gh = o.ghost2 ?? (p.seat > 0 && p.seat <= 1 && !(p.load > 0) && !st); beam.material = gh ? wbG : wb; beam.castShadow = !gh; mort.forEach((e) => e.visible = gh);
      const t3 = clamp((fa - .12) / .42), th = Math.asin((top - .004) / (xe + xc - r)) * (t3 < 1 ? t3 * t3 : 1 - Math.sin(clamp((fa - .54) / .2) * Math.PI) * .02); bg.matrix.copy(rotAt(-xc + r, top, -th)); if (fa) bg.matrix.premultiply(new THREE.Matrix4().makeTranslation(0, seg(fa, 0, .14) * (tnh + .004) * (1 - 0), 0)); bg.matrixWorldNeedsUpdate = true;
      if (fa) { const sl = 0; }
      wt.userData.drop(Math.max(p.load || 0, st ? seg(p.fseat || 0, .5, 1) : 0)); wt.position.y = top + bh + wt.userData.lift; const wv = wt.visible; wt.visible = wv && se > 0;
      const sh = p.lock > 0 && !(p.seat > 0) ? p.lock : p.pull > 0 && main ? p.pull : pu > 0 && !fa ? pu * .999 : 0, isL = p.lock > 0 && !(p.seat > 0); outA.forEach((q, i) => { q.visible = sh > .05 && (!isL || i === 0); const g = (.5 + .5 * Math.sin(sh * 22)) * .05; q.position.set(S[i] * (xc + (isL ? .15 : .44) + g + (i ? A[1] * 1.6 : 0)), isL ? top + .02 : ty - .08, 0); q.scale.setScalar(isL ? .6 : 1); });
      const pl = main && p.pull > .15; pulA.forEach((q) => q.visible = pl); bar_.visible = pl; red.opacity = .95 * seg(p.pull || 0, .15, .4);
      if (!main) { lv.forEach((g, i) => { const t = i * .095, q = seg(D, t, t + .16); g.visible = D > t; g.position.y = (1 - q) * .4; }); eave.forEach((q) => { q.visible = D > .72; q.position.y = 1.71 + .03 * Math.sin(D * 30); }); }
      flD.k = !main && D > .78 ? seg(D, .78, 1) : 0;
    }, show: (p) => (p.path && !(p.pull > 0) ? p.path : 0), extra: flD };
  },
};
