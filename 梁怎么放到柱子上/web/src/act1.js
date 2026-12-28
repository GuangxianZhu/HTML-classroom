// 第 1 幕：原始绑扎（复原示意）。左柱树杈托梁，右柱靠绳子勒紧的摩擦力
import * as THREE from 'three';
import { L1, LOAD, rope, fallAngle } from './core.js';
import { V, clamp, mix, seg, rng, mats, mesh, box, log, ropeGeo, resample, lashing, weight, Flow, world } from './kit.js';
const { xl, xr, yb, rp, rb, rbr, alpha, h, yc, rr, bury } = L1, zr = -(rp + rb), R = rope();

export const act1 = {
  id: '1', name: '原始绑扎', short: '绑扎', badge: '复原示意', ready: true, card: '左边靠树杈托住，右边靠绳子勒紧',
  steps: [
    { key: 'post', d: 5, t: '埋下两根柱子', x: '左柱顶上带<b>树杈</b>，就是天然分叉的地方。右柱是一根直木头，两根都埋进土里半米。', view: [0, 1.15, 0, 14, 7, 3.7, 2.9], tags: [[xl, 2.3, .15, '树杈'], [xr, 2.2, zr, '直木柱']] },
    { key: 'beam', d: 5, t: '把梁架上去', x: '<b>梁</b>就是横着扛重量的木头。左头落进树杈，右头贴着柱子，先用一根撑杆顶住。', view: [0, 1.3, 0, 16, 9, 3.9, 2.9], tags: [[-.35, yb + .1, 0, '梁'], [.8, 1, .05, '临时撑杆']] },
    { key: 'lashL', d: 5, t: '左边绕两圈，绑住', x: '梁的重量由树杈托着。这里的绳子只管一件事：<b>不让梁滚走</b>。', view: [xl + .06, yb - .06, 0, 28, 10, .95, .85], tags: [[xl + .13, yb - .075, .03, '树杈托住梁', 1]] },
    { key: 'wrap', d: 7, t: '右边绕四圈', x: '右柱没有树杈，梁下面是空的。绳子先在柱上打结，再<b>绕过梁、绕过柱</b>，一共四圈，这时还是松的。', view: [xr, yb - .04, zr / 2, 30, 14, .92, .85], tags: [[xr, yb - .27, zr + .1, '起头的结']] },
    { key: 'tight', d: 6, t: '横着缠三圈，勒紧', x: '绳子钻进梁和柱的夹缝，把前面四圈<b>拦腰收紧</b>。梁被死死压在柱子上，想滑也滑不动，这股阻力叫<b>摩擦力</b>。', view: [xr, yb - .02, zr / 2, 34, 20, .8, .74], tags: [[xr - .01, yb + .115, -.05, '勒紧圈']] },
    { key: 'knot', d: 5, t: '打结，撤掉撑杆', x: '绳头在梁上绕两圈，压住自己，这叫<b>双套结</b>。撑杆拿走以后，右边只剩绳子在扛。', view: [xr - .1, yb - .3, zr / 2, 24, 10, 1.6, 1.35], tags: [[xr + .3, yb + .1, .06, '双套结']] },
    { key: 'load', d: 5, t: '压上重物', x: `梁中间放一块 <b>${LOAD} 公斤</b>的铁，差不多三个大人。后面每一幕都压这同一块。`, view: [0, 1.35, 0, 12, 8, 3.7, 2.9], tags: [] },
    { key: 'path', d: 6, t: '看重量往哪走', x: '铁块的重量沿着梁分两路，一边一半。<b>左边压进树杈，右边靠绳子勒出的摩擦力交给柱子</b>，最后都到地里。', view: [0, 1.25, 0, 10, 6, 3.8, 2.9], tags: [[xl - .02, 1.05, .1, `左柱 ${LOAD / 2} kg`], [xr + .02, 1.05, .1, `右柱 ${LOAD / 2} kg`]] },
  ],
  faults: [{ id: 'slip', btn: '故意省一步：绳子不勒紧', base: { post: 1, beam: 1, lashL: 1, wrap: 1 }, back: 'path', steps: [
    { key: 'fknot', d: 4, t: '少了勒紧那一步', x: '四圈绳子松松地挂着，直接打结，撑杆也撤了。看上去也绑好了。', view: [xr - .1, yb - .3, zr / 2, 24, 10, 1.6, 1.35], tags: [[xr - .16, yb - .2, .0, '绳圈是松的']] },
    { key: 'fload', d: 4, t: '压上同一块铁', x: '左边有树杈托着，没事。右边的绳子没把梁压紧，摩擦力几乎是零。', view: [.2, 1.3, 0, 12, 8, 3.6, 2.8], tags: [] },
    { key: 'slip', d: 5, t: '右边滑下去了', x: '梁带着绳圈一路滑到地上。<b>绳子一根没断，只是没压紧</b>，就扛不住重量。', view: [.2, 1.15, 0, 12, 8, 3.8, 2.9], tags: [[xr, 1.15, .1, '没有摩擦力，拦不住']] } ] }],
  more: `<h3>绳子要拉多紧</h3><p>右边要扛 ${Math.round(R.kg)} 公斤：铁块的一半，加上梁自己的一半。木头对木头，压紧 10 公斤大约能挡住 4 公斤，所以要压紧到约 ${Math.round(R.press / 10) * 10} 公斤。</p><p>四圈绳子在梁和柱之间一共有 ${R.strands} 段，平摊下来<b>每段拉到约 ${Math.round(R.each)} 公斤</b>就够了。实际会多绕几圈留余量，因为绳子会松、会受潮。</p><p class="src">估算：摩擦系数 ${L1.mu}，忽略绳子自己兜住的那部分。</p><h3>依据</h3><p>右柱的绕法是现在还在用的<b>方形绑扎</b>：起头打双套结，绕三四圈，夹缝里横勒两三圈，再打双套结收尾（<a href="https://www.animatedknots.com/square-lashing-knot">绳结动画</a>、<a href="https://www.ropeworks.biz/reader/squarlas.pdf">绑扎图解</a>）。古人具体怎么绕没有实物留下来，所以这一幕标了“复原示意”，尺寸也是示意。</p>`,

  build(lite) {
    const m = mats(), s = world('field', lite), r = rng(3);
    // ---------- 柱 ----------
    const left = new THREE.Group(), right = new THREE.Group(); s.add(left, right);
    log(left, [V(xl, -bury, 0), V(xl + .01, .6, .01), V(xl, yc - .3, 0), V(xl, yc - .02, 0)], (u) => u > .84 ? mix(.092, .03, seg(u, .84, 1)) : mix(.104, .092, u), m.bark, { seed: 2 });
    for (const k of [1, -1]) {
      const at = (q) => V(xl, yc + q * Math.cos(alpha), k * q * Math.sin(alpha));
      log(left, [V(xl, yc - .42, k * .012), V(xl, yc - .2, k * .016), V(xl, yc - .05, k * .02), at(.08), at(.2), at(.34), at(k > 0 ? .62 : .54)], (u) => u < .42 ? mix(.076, rbr + .002, seg(u, .05, .42)) : mix(rbr + .001, rbr - .006, clamp((u - .5) * 2)), m.bark, { seed: 4 + k, n: 24 });
    }
    log(right, [V(xr, -bury, zr), V(xr, .7, zr), V(xr, 1.6, zr), V(xr, yb + .42, zr)], (u) => mix(rp * 1.08, rp, clamp(u * 1.6)), m.bark, { seed: 6, wob: .02 });
    const holes = [[xl, 0], [xr, zr]].map(([x, z], i) => { const o = mesh(s, new THREE.CircleGeometry(.2, 28), m.hole, x, .006, z); o.rotation.x = -Math.PI / 2; o.castShadow = false; const g = new THREE.SphereGeometry(.27, 30, 12, 0, 6.2832, 0, 1.57), p = g.attributes.position, q = rng(20 + i); for (let j = 0; j < p.count; j++) { const k = 1 + (Math.sin(p.getX(j) * 40 + i) * Math.cos(p.getZ(j) * 33)) * .09; p.setXYZ(j, p.getX(j) * k, p.getY(j) * .3 * k, p.getZ(j) * k); } g.computeVertexNormals(); return [o, mesh(s, g, m.soil, x, 0, z)]; });
    // ---------- 梁、重物 ----------
    const bg = new THREE.Group(), bm = new THREE.Group(); s.add(bg); bg.add(bm);   // bg：倾倒时整体变换；bm：吊装位移
    log(bm, [V(xl - L1.overL, yb, 0), V(-.4, yb, 0), V(.5, yb, 0), V(xr + L1.overR, yb, 0)], rb, m.peeled, { seed: 9, wob: .012 });
    const wt = weight(bg, rb); 
    const prop = new THREE.Group(); s.add(prop); const pl = new THREE.Group(); prop.add(pl); prop.position.set(.72, 0, 0);
    log(pl, [V(.1, 0, .02), V(.05, .9, .01), V(0, yb - rb - .035, 0)], .036, m.peeled, { seed: 12, n: 16 }); box(pl, .16, .04, .1, m.timber, 0, yb - rb - .02, 0, .006);
    // ---------- 绳：每次形状变了才重建 ----------
    const F = { L: (() => { const c = Math.cos(alpha), q = Math.sin(alpha), f = h * c, foot = V(xl, yc + f * c, f * q), n = V(xl, yb, 0).sub(foot).normalize(); return { o: foot.addScaledVector(n, rbr), X: V(-1, 0, 0), Y: V(0, c, q), Z: n }; })(), R: { o: V(xr, yb, -rb), X: V(1, 0, 0), Y: V(0, 1, 0), Z: V(0, 0, 1) } };
    const ropes = { L: { cfg: { rp: rbr, turns: 2, frap: 0, slack: .001 }, mesh: mesh(s, new THREE.BufferGeometry(), m.rope) }, R: { cfg: { rp, turns: L1.turns, frap: L1.frap, slack: 0 }, mesh: mesh(s, new THREE.BufferGeometry(), m.rope) } };
    const T = new THREE.Matrix4(), pile = [], q = rng(31); for (let i = 0; i < 90; i++) { const a = i * .62, d = .11 + .05 * Math.sin(i * .37) + q() * .02; pile.push(V(xr - .08 + i * .002 + Math.cos(a) * d * 1.3, .016 + i * .0006 + q() * .008, zr + rp + .2 + Math.sin(a) * d)); }
    const setRope = (k, { slack, frap }, tilt, drop, cut) => {
      const o = ropes[k], sig = [slack, frap, tilt, drop, cut].map((v) => (+v).toFixed(4)).join(); if (o.sig === sig) return o; o.sig = sig;
      const { P, mark } = lashing({ ...o.cfg, rb, rr, slack, frap }), f = F[k], pts = P.map((p, i) => { const w = V(0, 0, 0).copy(f.o).addScaledVector(f.X, p.x).addScaledVector(f.Y, p.y).addScaledVector(f.Z, p.z); if (tilt || drop) { const b = w.clone().applyMatrix4(T); w.y -= k === 'R' ? drop : 0; w.lerp(b, p.w); } return w; });
      if (cut) { const n = pts.length; pts.forEach((p, i) => { const u = i / n * 88, a = Math.floor(u), g = pile[a].clone().lerp(pile[a + 1], (1 - Math.cos((u - a) * Math.PI)) / 2), e = clamp(cut * 1.5 - Math.abs(i / n - .5) * .5), y0 = p.y, ee = e * e; p.x = mix(p.x, g.x, seg(e)) + Math.sin(i * .15) * .05 * e * (1 - e); p.z = mix(p.z, Math.max(g.z, zr + .13), Math.sqrt(e)); p.y = mix(y0, g.y, ee); }); }
      const q = resample(pts, .009, 3), g = ropeGeo(q.pts, rr); o.mesh.geometry.dispose(); o.mesh.geometry = g; o.map = q.map; o.mark = mark; o.N = q.pts.length; return o;
    };
    const draw = (o, i) => { const n = Math.round(clamp(i, 0, o.N - 1)); o.mesh.visible = n > 2; o.mesh.geometry.setDrawRange(0, n * 9 * 6); };
    const yB = yb, flow = new Flow(s, [[V(-.1, yB, rb), V(xl, yB, rb), V(xl, 0, .1)], [V(.1, yB, rb), V(xr, yB, rb), V(xr, yB - .25, zr + rp + .02), V(xr, 0, zr + rp + .02)]]);
    const TH = fallAngle();
    return { scene: s, flow, pose(p) {
      const post = p.post || 0;
      [left, right].forEach((g, i) => { const u = seg(post, i * .35, .55 + i * .35); g.position.y = (1 - u) * 1.5; g.visible = post > i * .35 || i === 0; }); holes.forEach(([o, d], i) => { const u = seg(post, .5 + i * .3, .7 + i * .3); o.visible = u < .9; d.visible = u > .01; d.scale.setScalar(Math.max(.01, u)); });
      const b = p.beam || 0; bm.visible = b > 0; bm.position.set(0, .62 * (1 - seg(b, .55, .95)) + .3 * (1 - seg(b, 0, .4)), .9 * (1 - seg(b, .15, .6)));
      const off = Math.max(seg(p.knot || 0, .6, 1), seg(p.fknot || 0, .6, 1)); prop.visible = b > .3; prop.position.set(.72 + off * .1, .02 * off, off * 1.05 + (1 - seg(b, .3, .6)) * .5); pl.rotation.z = off * 1.45; prop.rotation.y = off * .16;
      const slip = p.slip || p.cut2 || 0, u = clamp((slip - .12) / .5), th = TH * (u < 1 ? u * u : 1 - Math.sin(clamp((slip - .62) / .2) * Math.PI) * .025), drop = L1.span * Math.tan(th), sl = L1.span / Math.cos(th) - L1.span;
      T.makeTranslation(xl, yb, 0).multiply(new THREE.Matrix4().makeRotationZ(-th)).multiply(new THREE.Matrix4().makeTranslation(-xl, -yb, 0)); if (p.cut2) { bg.position.z = 0; }
      bg.matrixAutoUpdate = false; bg.matrix.copy(T); bg.matrixWorldNeedsUpdate = true; const T0 = T.clone(); T.multiply(new THREE.Matrix4().makeTranslation(sl, 0, 0));
      wt.userData.drop(Math.max(p.load || 0, p.fload || 0)); wt.position.set(0, yb + rb + wt.userData.lift, 0);
      const Tr = T.clone(); T.copy(T0); let o = setRope('L', { slack: .001, frap: 0 }, th, 0, 0); draw(o, (p.lashL || 0) * o.N); T.copy(Tr);
      const fk = p.fknot || 0, tight = seg(p.tight || 0, .55, 1), loose = p.fknot !== undefined; o = setRope('R', { slack: loose ? .018 : .02 * (1 - tight), frap: loose ? 0 : L1.frap }, th, drop, p.cut || 0); o.mesh.material = p.hot && !p.cut ? m.ropeHot : m.rope;
      const at = (k) => o.map[o.mark[k]] || 0; let n = mix(0, at('wrap'), p.wrap || 0); if (loose) n = mix(n, o.N, seg(fk, 0, .55)); else { n = mix(n, at('frap'), seg(p.tight || 0, 0, .7)); n = mix(n, o.N, seg(p.knot || 0, 0, .55)); } draw(o, n);
    }, show: (p) => p.path || p.hot || 0 };
  },
};
