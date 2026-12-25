// 自检：不用显卡。建出全部模型，检查 12 站的数据、信号路径首尾相接、标注都在画面里、文案里的数字对得上。
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
const g2d = new Proxy({}, { get: (_, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => g2d }) };
const { STEPS } = await import('./src/steps.js'), { makeRoom } = await import('./src/three/room.js'), { makeCity, HOMES, HOPS } = await import('./src/three/city.js'), { makeDC } = await import('./src/three/dc.js'), { makeTour, SETS, DWELL, REST } = await import('./src/three/tour.js'), { A, B } = await import('./src/three/arena.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? '  好' : '✗ 坏', m); };
const sum = STEPS.reduce((a, s) => a + s.typ, 0); ok(STEPS.length === 12 && SETS.length === 12 && DWELL.length === 12, '12 站，场景和停留时间一一对应'); ok(STEPS.every(s => s.lo <= s.typ && s.typ <= s.hi), '每站的典型值在范围里'); ok(sum >= 80 && sum <= 120, `典型值合计 ${sum.toFixed(1)} ms，在文案的 80 – 120 里`);
const net = STEPS.filter(s => s.grp === 1 || s.grp === 2).reduce((a, s) => a + s.typ, 0); ok(net / sum > .5, `网络 + tick 占 ${(net / sum * 100).toFixed(0)}%，超过一半`); ok(Math.abs(A.distanceTo(B) - 4) < 1e-9, '战场上闪现距离 4 格 = 400 码'); ok(HOMES.length === 10 && HOPS.length === 8, '10 个玩家、8 个节点');
const room = makeRoom(null, null), city = makeCity(null, null), dc = makeDC(null, null), W = { room, city, dc }, T = makeTour(W); for (const w of [room, city, dc]) w.S.updateMatrixWorld(true);
let tri = {}; for (const k in W) { let n = 0, d = 0, nan = 0; W[k].S.traverse(o => { if (!o.isMesh) return; d++; const p = o.geometry.attributes.position, c = (o.geometry.index?.count || p.count) / 3 * (o.isInstancedMesh ? o.count : 1); n += c; for (let i = 0; i < p.count * 3; i += 97) if (!Number.isFinite(p.array[i])) nan++; }); tri[k] = n; ok(!nan && n < 6e5 && d < 260, `${k}：${(n / 1000).toFixed(0)}k 三角面，${d} 个物体`); }
ok(T.every(s => Object.keys(s.par).every(k => k in REST)), '每站要打开的部件都有默认值');
const cam = new THREE.PerspectiveCamera(), v = new THREE.Vector3(); const dots = i => { const out = []; for (let t = 0; t < 10; t += .02) { const r = T[i].tick(t); let p = r.dot || (r.envS > .02 && r.envP) || null; if (r.cast !== undefined) p = city.cast(r.cast); out.push(p && p.clone()); } return out; };
const D = T.map((_, i) => dots(i));
T.forEach((s, i) => { const [p, l, f] = s.cam; cam.fov = f; cam.aspect = 16 / 9.4; cam.near = .002; cam.far = 80; cam.position.copy(p); cam.lookAt(l); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const out = s.labels.filter(L => { v.copy(L.p).project(cam); return Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1; }).map(L => (typeof L.t === 'string' ? L.t : L.t(0)) + ` (${v.copy(L.p).project(cam).x.toFixed(2)}, ${v.y.toFixed(2)})`); ok(!out.length, `第 ${i + 1} 站 标注都在画面里 ${out.join('；')}`);
  const pts = D[i].filter(Boolean), nan = pts.some(p => !Number.isFinite(p.x + p.y + p.z)), vis = pts.filter(p => { v.copy(p).project(cam); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }).length / Math.max(1, pts.length); ok(pts.length > 60 && !nan && vis > .45, `第 ${i + 1} 站 信号点有 ${(vis * 100).toFixed(0)}% 的时间在画面里`); });
const ends = D.map(d => { const a = d.findIndex(Boolean); let b = a; while (d[b + 1]) { if (d[b + 1].distanceTo(d[b]) > .25) break; b++; } return [d[a], d[b]]; });
for (const [a, b, m] of [[0, 1, .004], [1, 2, .03], [4, 5, .02], [10, 11, .2]]) { const q = ends[a][1].distanceTo(ends[b][0]); ok(q < m, `第 ${a + 1} 站的终点接上第 ${b + 1} 站的起点，差 ${(q * 1000).toFixed(0)} mm`); }
const page = readFileSync('src/page.html', 'utf8'); ok(!/猜一猜|quiz/.test(page), '页面里没有猜题'); ok(/80 – 120 ms/.test(page), '开场结论的数字没变');
console.log(bad ? `有 ${bad} 项不对` : '全部通过'); process.exitCode = bad ? 1 : 0;
