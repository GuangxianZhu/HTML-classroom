// 第 3 幕：砖房。砌墙 → 放垫块 → 搁梁 → 往上砌；最后小画面：木柱承重、砖墙围挡
import * as THREE from 'three';
import { B3, LOAD, wall3, spread3, crush3 } from './core.js';
import { V, clamp, mix, seg, rng, mats, mesh, box, cyl, inst, weight, Flow, world, bx, join, arrowGeo, over } from './kit.js';
const { xc, t: T, len, bh, j, below, pad, beam, c: C, yPad, yBeam, beamH, top, H, padL, bwid, rows } = B3, S = [-1, 1], fx = xc - T / 2;
const V0 = [0, 1.18, 0, 20, 9, 3.6, 3], VJ = [-xc + .16, yBeam - .1, 0, 48, 12, 1.05, .95], N = Math.round(spread3() * 10) / 10;

export const act3 = {
  id: '3', name: '砖房', short: '砖房', ready: true, card: '梁搁在垫块上，重量摊给整面墙',
  steps: [
    { key: 'wall', d: 7, t: '一层一层砌砖', x: '砖和砖之间抹<b>砂浆</b>，就是水泥、沙子加水拌的灰泥。上下两层的竖缝要错开，墙才咬得住。', view: V0, tags: [[-xc, .75, .37, '砖墙'], [xc, 1.05, .37, '竖缝错开']] },
    { key: 'pad', d: 6, t: '放一块混凝土垫块', x: '<b>垫块</b>比梁宽得多，放在梁要搁的地方。它比砖结实，专门替砖挨压。', view: VJ, tags: [[-fx - .01, yPad + .1, .12, '垫块']] },
    { key: 'beam', d: 6, t: '把梁搁上去', x: '梁头伸进墙里 24 厘米，正好压在垫块中间。这里用的是提前做好的混凝土梁。', view: [-xc + .42, yBeam, 0, 40, 11, 1.7, 1.4], tags: [[-.75, top, .05, '梁']] },
    { key: 'spread', d: 7, t: '垫块把重量摊开', x: `梁头窄，压在砖上就像高跟鞋踩地。垫了这块，受压的面积变成 <b>${N} 倍</b>，每块砖分到的就少了。`, view: VJ, tags: [[-fx + .01, yPad - .1, .36, '越往下越分散']] },
    { key: 'up', d: 6, t: '继续往上砌', x: '梁头两边和上面都用砖砌满。梁被夹在墙里，<b>不会歪，也不会滚</b>。', view: V0, tags: [[-xc, H - .06, .3, '梁头砌进墙里']] },
    { key: 'load', d: 5, t: '压上同一块铁', x: `还是那块 <b>${LOAD} 公斤</b>的铁。`, view: V0, tags: [] },
    { key: 'path', d: 6, t: '看重量往哪走', x: '梁 → 垫块 → 摊到一大片砖 → 墙脚 → 地面。<b>这里没有柱子，整面墙都在扛</b>。', view: [0, 1.12, 0, 24, 7, 3.7, 3], tags: [[-xc, .85, .37, `左墙 ${LOAD / 2} kg`], [xc, .85, .37, `右墙 ${LOAD / 2} kg`]] },
    { key: 'old', d: 9, t: '另一种砖房：墙不扛重', x: '很多老房子里，屋顶的重量全在<b>木柱</b>上，砖墙只管挡风。所以墙倒了，屋架还站着，老话叫“墙倒屋不塌”。', view: [0, 1.0, 0, 30, 12, 3.5, 2.9], tags: [[-.95, 1.0, .62, '木柱扛屋顶'], [.1, .12, 1.0, '砖墙倒了']] },
  ],
  faults: [{ id: 'nopad', btn: '故意省一步：不放垫块', base: { wall: 1, nopad: 1 }, back: 'path', steps: [
    { key: 'fbeam', d: 5, t: '梁直接搁在砖上', x: '少了垫块，其他一样。梁头只压着下面两三块砖，旁边的砖几乎不出力。', view: VJ, tags: [[-fx + .005, yBeam - .04, .05, '全压在这几块上', 1]] },
    { key: 'fload', d: 5, t: '再加上楼上的重量', x: `光一块铁压不坏砖。真房子的梁还要扛<b>楼板、屋顶和楼上的墙</b>，好几吨全挤在梁头下面。`, view: [0, 1.38, 0, 20, 9, 3.6, 3.4], tags: [[.35, top + .1, .32, '楼上的重量：好几吨', 1]] },
    { key: 'crush', d: 6, t: '梁头下面的砖压碎了', x: '砖先裂开，碎块往外掉，梁头跟着往下坐。<b>墙的其他地方好好的，坏的只有梁头下面这几块</b>。', view: [-xc + .2, yBeam - .1, 0, 46, 8, .95, .85], tags: [[-fx, yBeam - .22, .1, '砖被压裂', 1]] } ] }],
  more: `<h3>垫块为什么管用</h3><p>同样的重量，压的面积越大，每一小块挨的力就越小。这根梁宽 ${bwid * 100} 厘米，垫块长 ${padL * 100} 厘米，面积变成 ${N} 倍，砖受的压就降到原来的三分之一左右。</p><p>重量从垫块往下，还会沿着砖缝像楼梯一样越摊越开，大约是 45 度斜着散开。</p><h3>到底多重才会压碎砖</h3><p>按中等的砖和砂浆估算，没有垫块时，一个梁头压到约 ${crush3().toFixed(1)} 吨就到设计上限了。${LOAD} 公斤的铁远远不够，所以“省一步”里加上了楼上的重量。老房子用的是泥浆和软砖，能扛的还要少得多。</p><p class="src">估算：砖墙抗压取 ${B3.crush / 1e6} 兆帕，没算局部受压时周围砖帮忙箍住的好处。</p><h3>墙倒屋不塌</h3><p>第 2 幕那种木构架就是这样：柱、梁、横木自己能站住，墙是后来填进去的。看一栋老房子能不能拆墙，先弄清是<b>墙承重</b>还是<b>柱承重</b>。</p><h3>和真房子不一样的地方</h3><p>墙只截了一小段，地下的基础没画。现在的砖房还会在墙顶浇一圈混凝土，叫圈梁，把墙箍在一起，这里也省了。破坏动画是示意。</p><p class="src">依据：垫块把梁端压力摊开、约按 45 度散开、分别核对垫块和砖的压强，见<a href="https://www.eng-tips.com/viewthread.cfm?qid=472277">结构工程师的讨论</a>和<a href="https://camdocs.camden.gov.uk/CMWebDrawer/Record/6661533/file/document">一份公开的梁垫计算书</a>。</p>`,

  build(lite) {
    const m = mats(), s = world('site', lite), std = (o) => new THREE.MeshStandardMaterial({ roughness: .92, ...o }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), O = new THREE.Vector3(), K = new THREE.Vector3();
    const set = (o, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => o.setMatrixAt(i, M.compose(O.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), K.set(sx, sy, sz)));
    const brickM = std({ bumpMap: m.conc.bumpMap, bumpScale: .8 }), mort = std({ color: 0xa8a294 }), padM = std({ bumpMap: m.conc.bumpMap, bumpScale: 1, color: 0xd9dcd3 }), beamM = std({ map: m.conc.map, color: 0xd6dad4 }), r = rng(15), unit = new THREE.BoxGeometry(1, 1, 1), hide = 1e-4;
    const main = new THREE.Group(); s.add(main); const tone = () => { const q = r(); return new THREE.Color().setHSL(.035 + q * .018, .42 + r() * .12, .3 + r() * .1); };
    // ---------- 砖：有垫块、没垫块两套 ----------
    const mk = (pd) => { const L = S.flatMap((k) => wall3(pd).map((b) => ({ ...b, k, col: tone(), jx: (r() - .5) * .0025, jr: (r() - .5) * .008 }))).sort((a, b) => a.i - b.i || a.k - b.k || a.z - b.z), o = inst(main, unit, brickM, L.length); let n = 0; const cnt = {}; L.forEach((b, i) => { const q = b.i + '|' + b.k; b.n = cnt[q] = (cnt[q] ?? -1) + 1; o.setColorAt(i, b.col); }); return { L, o }; }, W = [mk(true), mk(false)];
    // 砂浆：比砖面缩进 4 毫米的芯
    const e = .004, mb = (y0, y1, z0, z1, k) => { const g = unit.clone(); g.translate(0, .5, 0); const o = mesh(main, g, mort, k * xc, y0, (z0 + z1) / 2); o.userData = { y0, y1 }; o.scale.set(T - 2 * e, y1 - y0, z1 - z0); return o; }, L2 = len / 2 - e, core = S.flatMap((k) => [mb(0, yPad, -L2, L2, k), mb(yBeam, top + j, -L2, -bwid / 2 - .002, k), mb(yBeam, top + j, bwid / 2 + .002, L2, k), mb(top + j - .001, H - .004, -L2, L2, k)]), coreP = S.flatMap((k) => S.map((q) => mb(yPad - .001, yBeam + .001, q > 0 ? padL / 2 : -L2, q > 0 ? L2 : -padL / 2, k))), coreN = S.flatMap((k) => [[-L2, -.13], [.13, L2], [-.131, .131]].map(([a, b], i) => { const o = mb(yPad - .001, yBeam - .004, a, b, k); o.userData.mid = i === 2; return o; }));
    const foot = S.map((k) => box(main, T + .12, .1, len + .12, m.conc, k * xc, -.035, 0, .006));
    const pads = S.map((k) => box(main, T - .001, pad * C - j, padL, padM, k * xc, 0, 0, .004)), bed = S.map((k) => box(main, T - .008, j, padL, mort, k * xc, yPad - j / 2 + .0002, 0, 0));
    const bg = new THREE.Group(); main.add(bg); box(bg, 2 * (xc + T / 2) - .002, beamH - .001, bwid, beamM, 0, yBeam + beamH / 2, 0, .006); const wt = weight(bg);
    const sb = new THREE.Group(); bg.add(sb); for (let i = 0; i < 3; i++) box(sb, 1.7 - i * .06, .11, .62, padM, 0, top + .06 + .055 + i * .118, 0, .004); for (const x of [-.7, -.25, .25, .7]) box(sb, .07, .06, .5, m.timber, x, top + .03, 0, .003); const sa = [-.6, 0, .6].map((x) => { const o = mesh(sb, arrowGeo(.34, .026), over(0xff8a1a), x, top + .46, .33); o.rotation.z = Math.PI; o.castShadow = false; o.renderOrder = 15; return o; });
    // ---------- 裂缝、碎块 ----------
    const rj = rng(23), cr = new THREE.Group(); main.add(cr); const zig = (z0, y0, z1, y1, w) => { const n = 9, P = [], I = []; for (let i = 0; i <= n; i++) { const u = i / n, z = mix(z0, z1, u) + (i && i < n ? (rj() - .5) * .035 : 0), y = mix(y0, y1, u), q = w * (1.1 - u) + .0008; P.push(0, y, z - q, 0, y, z + q); if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
    for (const k of S) for (const a of [[-.02, 0, -.05, -.42, .005], [.05, 0, .13, -.5, .006], [-.07, -.02, -.2, -.33, .004], [.09, -.05, .24, -.3, .003], [.02, -.1, .03, -.62, .004]]) { const o = mesh(cr, zig(a[0], yBeam + a[1], a[2], yBeam + a[3], a[4]), m.crack, k * (fx - .0015), 0, 0); o.castShadow = false; o.userData.n = 54; }
    const NF = 90, fr = inst(main, new THREE.DodecahedronGeometry(1, 0), brickM, NF), FR = [...Array(NF)].map((_, i) => { fr.setColorAt(i, tone()); const k = i % 5 < 3 ? -1 : 1; return { k, y: yBeam - .01 - rj() * .19, z: (rj() - .5) * .26, v: .15 + rj() * .5, vz: (rj() - .5) * .5, s: .009 + rj() * .02, t: rj() * .35, r: rj() * 6 }; });
    const inZone = (b) => b.y > yBeam - .2 && b.y < yBeam && Math.abs(b.z) - b.lz / 2 < bwid / 2 - .01;
    // ---------- 箭头 ----------
    const X = fx - .012, fan = (k) => [-.29, 0, .29].map((z) => [V(k * .1, top - beamH / 2, bwid / 2 + .01), V(k * (fx - .02), top - beamH / 2, bwid / 2 + .01), V(k * X, yPad + .1, z * .5), V(k * X, yPad - .35, z), V(k * X, 0, z)]);
    const flow = new Flow(main, S.flatMap(fan), .24, .85), fs = new Flow(main, [-.3, -.15, 0, .15, .3].map((z) => [V(-X, yBeam + .12, z * .2), V(-X, yBeam - .02, z * .3), V(-X, yPad, z * .75), V(-X, yPad - .5, z * 1.15)]), .13, .6);
    // ---------- 小画面：木构架 + 围护砖墙 ----------
    const old = new THREE.Group(); s.add(old); const wd = std({ map: m.peeled.map, color: 0xa9836a }), pale = std({ map: m.peeled.map, color: 0xe6c49c }), tile = std({ color: 0x5b6166 }), px = [-.95, .95], pz = [-.6, .6], eh = 1.5; {
      for (const x of px) { for (const z of pz) { cyl(old, .06, eh, wd, x, eh / 2 + .05, z); cyl(old, .1, .07, m.conc, x, .035, z); } }
      for (const x of px) { box(old, .1, .15, 1.6, pale, x, eh + .125, 0, .005); cyl(old, .045, .34, wd, x, eh + .37, 0); }
      for (const z of [-.72, .72]) cyl(old, .05, 2.3, wd, 0, eh + .25, z, 'x'); cyl(old, .05, 2.3, wd, 0, eh + .59, 0, 'x'); for (const z of pz) box(old, 1.78, .13, .08, pale, 0, eh - .06, z, .004);
      const L = Math.hypot(.95, .44), a = Math.atan2(.35, .74); for (const k of S) { for (let i = 0; i < 9; i++) { const o = box(old, .05, .045, L, pale, -1.08 + i * .27, eh + .46, k * .44, 0); o.rotation.x = k * a; } const o = new THREE.Group(); old.add(o); o.position.set(0, eh + .5, k * .45); o.rotation.x = k * a; box(o, 2.36, .02, L + .04, tile, 0, 0, 0, 0); const g = []; for (let i = 0; i < 20; i++) { const h = new THREE.CylinderGeometry(.035, .035, L + .06, 10, 1, false, -Math.PI / 2, Math.PI); h.rotateX(Math.PI / 2); h.rotateZ(Math.PI); h.rotateZ(Math.PI); h.translate(-1.12 + i * .118, .008, 0); g.push(h); } mesh(o, join(g), Object.assign(tile.clone(), { side: THREE.DoubleSide })); } box(old, 2.4, .09, .1, tile, 0, eh + .69, 0, .02); }
    // 围护墙：前面和右侧面两片，倒下来散成砖
    const OB = []; { const h = .075, w = .2, g = .008, rowsO = 17; for (let i = 0; i < rowsO; i++) { for (const [ax, L] of [['f', 1.74], ['r', 1.04]]) { const off = i % 2 ? w / 2 : 0; for (let a = -L / 2 - off; a < L / 2 - .02;) { const lo = Math.max(-L / 2, a), hi = Math.min(L / 2, a + w); a += w + g; if (hi - lo < .02) continue; OB.push({ ax, u: (lo + hi) / 2, l: hi - lo, y: i * (h + g) + h / 2, h, f: i / rowsO, r: r(), q: r(), col: tone() }); } } } }
    const oo = inst(old, unit, brickM, OB.length); OB.forEach((b, i) => oo.setColorAt(i, b.col)); const flO = new Flow(old, px.flatMap((x) => pz.map((z) => [V(x * .3, eh + .66, 0), V(x, eh + .6, 0), V(x, eh + .2, z), V(x, .02, z)])), .22, .7);
    const red = new THREE.Color(0xff4a2a), yel = new THREE.Color(0xffc23a), cc = new THREE.Color();
    const ex = { set(_, t) { fs.set(this.a || 0, t); flO.set(this.b || 0, t); }, k: 0 };
    return { scene: s, flow, extra: ex, pose(p) {
      const D = p.old || 0, on = D <= 0, np = !!p.nopad; main.visible = on; old.visible = !on;
      if (on) {
        const w = p.wall || 0, pd = p.pad || 0, up = np ? seg(p.fbeam || 0, .55, 1) : p.up || 0, be = np ? seg(p.fbeam || 0, 0, .5) : p.beam || 0, cu = p.crush || 0, dn = seg(cu, .22, .5), sink = [.055 * dn, .02 * dn], R1 = np ? below + pad : below, heat = np ? seg(p.fbeam || 0, .55, .9) * (1 - seg(cu, .1, .3)) : (p.spread > 0 && !(p.up > 0) ? seg(p.spread, .1, .5) : 0);
        const a1 = w * (R1 + 1.2), a2 = up * (rows - below + 1.2), hOf = (b) => b.i < R1 ? a1 - b.i : (np || b.i >= below + pad ? a2 - (b.i - below) : pd > .55 ? seg(pd, .55, 1) * 4 - (b.i - below) : -1);
        W.forEach(({ L, o }, wi) => { o.visible = wi === (np ? 1 : 0); if (!o.visible) return; L.forEach((b, i) => { const h = clamp(hOf(b) * 1.3 - b.n * .035), q = h > 0 ? 1 - (1 - h) ** 2 : 0, z = np && cu > 0 && inZone(b), g = z ? seg(cu, .12, .4) : 0, sk = b.i >= R1 && cu > 0 ? 0 : 0; const sh = z ? mix(1, .74, g) : 1, face_ = z && (b.lx > .2 || b.x * b.k < 0);
            set(o, i, b.k * xc + b.x + b.jx - (face_ ? b.k * (.006 + .016 * b.jr / .008 + .012) * g : 0), b.y + (1 - q) * .16 - (z ? g * (b.y > yBeam - .07 ? .05 : .02) * (b.k < 0 ? 1 : .4) : 0), b.z, b.lx * (z ? mix(1, .97, g) : 1), bh * (z ? mix(1, .62, g) : 1) * (h > 0 ? 1 : hide), b.lz * sh * (h > 0 ? 1 : hide), z ? g * (b.n % 2 ? .16 : -.13) : 0, b.jr * (1 + g * 14), z ? g * .07 : 0);
            cc.copy(b.col); if (heat > 0) { const d = yBeam - b.y, half = np ? bwid / 2 + Math.max(0, d) * .8 : padL / 2 + Math.max(0, yPad - b.y) * .9, ins = d > 0 && Math.abs(b.z) < half + b.lz * .3 && (np || b.y < yPad); if (ins) { const I = np ? clamp(1.05 - d * 1.5) : clamp(.5 - (yPad - b.y) * .55); cc.lerp(np ? red : yel, I * heat * .85); } } o.setColorAt(i, cc); }); o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; });
        const yT = (n, y0) => y0 + Math.max(0, n) * C; core.forEach((o) => { const { y0, y1 } = o.userData, y = y0 < .01 ? yT(Math.floor(a1 * 1.3 - .5) / 1.3, 0) : yT(Math.floor(a2 - pad), yBeam), k = clamp((Math.min(y1, y) - y0) / (y1 - y0)); o.visible = k > .01 && (y0 < .01 || up > 0); o.scale.y = Math.max(.001, k * (y1 - y0)); });
        coreP.forEach((o) => { const k = seg(pd, .6, 1); o.visible = !np && k > .02; o.scale.y = Math.max(.001, k * (yBeam - yPad)); }); coreN.forEach((o) => { o.visible = np && w > .97; const g = o.userData.mid ? seg(cu, .2, .5) : 0; o.scale.y = (yBeam - yPad - .004) * (1 - .33 * g); o.scale.x = (T - 2 * e) * (1 - .28 * g); });
        pads.forEach((o, i) => { const u = seg(pd, i * .08, .5 + i * .08); o.visible = !np && pd > 0; o.position.y = yPad + (pad * C - j) / 2 + (1 - u) * .55; }); bed.forEach((o) => o.visible = !np && pd > 0);
        bg.visible = be > 0; bg.position.y = (1 - seg(be, 0, .85)) * .8 - (sink[0] + sink[1]) / 2; bg.rotation.z = (sink[0] - sink[1]) / (2 * xc);
        wt.userData.drop(Math.max(p.load || 0, clamp(((p.fload || 0) - .45) / .55))); const sv = seg(p.fload || 0, 0, .4); sb.visible = np && (p.fload || 0) > 0; sb.position.y = (1 - sv) * 1.2; wt.position.y = top + (np ? (sb.visible ? 0 : 0) : 0) + wt.userData.lift; wt.position.z = 0; if (np) { wt.position.y += .06 + 3 * .118; }
        sa.forEach((o) => { o.visible = (p.fload || 0) > .85; });
        cr.visible = cu > .02; cr.children.forEach((o) => { o.geometry.setDrawRange(0, Math.floor(seg(cu, .02, .4) * 9) * 6); });
        fr.visible = cu > .15; if (fr.visible) { FR.forEach((q, i) => { const t = Math.max(0, cu - .15 - q.t * .5) * 6, tf = Math.sqrt(2 * q.y / 6), tt = Math.min(t, tf), y = Math.max(q.s * .6, q.y - 3 * tt * tt), k = t > 0 ? q.s : hide; set(fr, i, q.k * (fx - .01 - q.v * tt * .8), y, q.z + q.vz * tt * .6, k, k * .7, k, q.r + tt * 5, q.r, tt * 4); }); fr.instanceMatrix.needsUpdate = true; }
        ex.a = p.spread > 0 && !(p.up > 0) ? seg(p.spread, .3, .9) : 0; ex.b = 0;
      } else {
        const g = 6; OB.forEach((b, i) => { const t0 = .42 + (1 - b.f) * .05 + b.r * .05 + (b.ax === 'r' ? .07 : 0), t = Math.max(0, D - t0) * 7, lie = b.h / 2 + .002 + b.q * .11 * (1 - b.f), y1 = b.y - g / 2 * t * t, fl = y1 <= lie, tf = Math.sqrt(Math.max(0, b.y - lie) * 2 / g), tt = Math.min(t, tf), out = .06 + (.25 + b.y * .85 + b.r * .15) * clamp(tt / .7) , y = t > 0 ? Math.max(lie, y1) : b.y, spin = Math.min(tt * 4, 1.57) * (b.f > .15 ? 1 : .3), built = seg(D, 0, .02) ? 1 : 1;
          b.ax === 'f' ? set(oo, i, b.u + (b.q - .5) * .2 * tt, y, .6 + (t > 0 ? out : 0), b.l, b.h, .1, spin, (b.r - .5) * tt * 1.6, 0) : set(oo, i, .95 + (t > 0 ? out : 0), y, b.u + (b.q - .5) * .2 * tt, .1, b.h, b.l, 0, (b.r - .5) * tt * 1.6, -spin); }); oo.instanceMatrix.needsUpdate = true;
        ex.a = 0; ex.b = seg(D, .8, 1);
      }
      ex.k = ex.a || ex.b;
    }, show: (p) => (p.path && !(p.old > 0) ? p.path : 0) };
  },
};
