// 自检：零件齐全、光路满足反射定律、每段光不被挡、台子不相撞、文案里的数字算得对
import * as THREE from 'three';
import * as C from './src/core.js';
import { PARTS, BLOCKS } from './src/parts.js';
import { buildModel } from './src/model.js';
let bad = 0, n = 0; const ok = (c, s) => { n++; if (!c) { bad++; console.log('✗ ' + s); } };
const { root, G, meshes } = buildModel(); root.updateMatrixWorld(true);
const have = new Set(meshes.map((m) => m.userData.part)); for (const k of Object.keys(PARTS)) ok(have.has(k), '模型里没有零件 ' + k); for (const k of have) ok(PARTS[k] || ['wafer', 'floor', 'skin', 'aux'].includes(k), '零件没有说明 ' + k);
ok(Object.keys(PARTS).length === 29, '零件数 ' + Object.keys(PARTS).length); for (const [b] of BLOCKS) ok(Object.values(PARTS).some((p) => p.b === b), '空的块 ' + b);
for (const m of meshes) { const a = (m.geometry.attributes.position).array; ok(a.every(Number.isFinite), 'NaN ' + m.userData.part); }
// 反射定律
for (let i = 1; i < C.PATH.length - 1; i++) { const d = C.unit(C.sub(C.PATH[i].at, C.PATH[i - 1].at)), r = C.reflect(d, C.normalAt(i)), o = C.unit(C.sub(C.PATH[i + 1].at, C.PATH[i].at)); ok(C.len(C.sub(r, o)) < 1e-9, '反射 ' + C.PATH[i].id); }
// 每段光逐条打射线：端点附近 12 mm 不算
const targets = meshes.filter((m) => !m.userData.cap && !['skin', 'pellicle', 'wafer', 'floor'].includes(m.userData.part)), rc = new THREE.Raycaster();
targets.forEach((m) => { m.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); }); const hits = {};
const shoot = (a, b, tag, trim = .02) => { const d = C.unit(C.sub(b, a)), L = C.len(C.sub(b, a)); rc.set(new THREE.Vector3(...C.add(a, d, trim)), new THREE.Vector3(...d)); rc.far = L - 2 * trim; for (const h of rc.intersectObjects(targets, false).slice(0, 1)) { const k = tag + ' 被 ' + h.object.userData.part + ' 挡住 @' + h.point.toArray().map((v) => v.toFixed(2)); hits[tag + h.object.userData.part] ||= k; } };
for (let i = 0; i < C.PATH.length - 1; i++) for (const k of [0, .5, .92]) for (let j = 0; j < (k ? 12 : 1); j++) { const a = j / 12 * Math.PI * 2, A = C.PATH[i].id, B = C.PATH[i + 1].id; shoot(C.foot(i, a, k), C.foot(i + 1, C.flip(i, a), k), A + '→' + B, A === 'm6' || B === 'm6' ? .06 : .02); }
for (const t of C.trace(C.P)) { shoot(C.P, t.q, '等离子体→收集镜', .012); shoot(t.q, C.IF, '收集镜→中间焦点', .012); }
shoot(C.add(C.P, C.AX, -.95), C.P, '激光→锡滴', .01); shoot(C.add(C.P, C.NX, .29), C.add(C.P, C.NX, -.42), '锡滴', .005);
for (const k of Object.values(hits)) ok(false, k); n += 1;
// 两个台子：曝光、换位都不碰
for (let k = 0; k <= 1; k += .02) { const [dx, dz] = C.swapAt(k).map((v) => v * 2); ok(Math.abs(dx) > .421 || Math.abs(dz) > .421, '换台子相撞 ' + k.toFixed(2)); }
let mx = 0, mz = 0; for (let t = 0; t < C.FIELDS.length; t += .05) { const s = C.scanAt(t); mx = Math.max(mx, Math.abs(s.dx)); mz = Math.max(mz, Math.abs(s.dz)); if (s.scan) { const f = C.FIELDS[s.i]; ok(Math.abs(Math.abs(s.mx) / Math.max(1e-9, Math.abs(s.dx + f.x)) - 4) < 1e-6 || Math.abs(s.mx) < 1e-9, '4 : 1 不对'); } } ok(mx < .21 && mz < .21, '台子行程 ' + mx + ' ' + mz);
for (let t = 1; t < C.FIELDS.length; t++) { const a = C.scanAt(t - 1e-7), b = C.scanAt(t + 1e-7); ok(Math.hypot(a.dx - b.dx, a.dz - b.dz) < 1e-4 && Math.abs(a.mx - b.mx) < 1e-4, '第 ' + t + ' 格不连续'); }
// 数字
const near = (a, b, e, s) => ok(Math.abs(a - b) <= e, s + ' = ' + a); near(C.dropGapMM, 1.4, .001, '锡滴间距'); near(C.dropGapUs, 20, 1e-9, '锡滴间隔'); near(C.FIELDS.length, 96, 0, '格子数'); near(C.left(.7, 11) * 100, 2, .05, '11 次反射'); near(C.left(.7, 10) * 250, 7, .15, '到晶圆的功率'); near(C.missMM(0), 0, .001, '对准时的光斑'); near(C.missMM(1), 4.6, .1, '歪 1 毫米'); near(C.depthOfFocus, 124, .5, '清楚的厚度'); near(C.resolution(), 13.5, .01, '最细线宽'); near(C.through('air', 5) * 100, .45, .1, '空气 5 Pa'); near(C.through('h2', 5) * 100, 95, .5, '氢气 5 Pa');
console.log(bad ? `${bad} / ${n} 项没过` : `${n} 项全过`); process.exit(bad ? 1 : 0);
