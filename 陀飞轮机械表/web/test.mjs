// 自检：网页的公式和 Blender 摆出来的姿势一致；齿比、文案里的数字、零件名都对得上
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SPEC, Z, BEAT, osc, pose, train, bullet, bulletInv, lift} from './src/core.js';
import {PARTS, PATH, DRIVER} from './src/parts.js';
const wrap = a => { a = ((a % 360) + 360) % 360; return Math.min(a, 360 - a); };
const P = pose(SPEC.check_t); for (const k in SPEC.check) assert(wrap(P[k] - SPEC.check[k]) < .08, `${k}: 网页 ${P[k]} Blender ${SPEC.check[k]}`);
let e = 0; for (let t = 0; t < 60; t += .0007) { const o = osc(t); assert(o.e >= e - 1e-6, '擒纵轮倒转 ' + t); e = o.e; }
const T = 5.05, a = train(osc(T).e), turn = (k, s) => (train(osc(T + s).e)[k] - a[k]) / 360, eq = (x, y, m) => assert(Math.abs(x - y) < 1e-6, `${m}: ${x} 应为 ${y}`);
eq(turn('cage', 60), -1, '笼架 60 秒顺时针一圈'); eq(turn('minhand', 3600), -1, '分针 1 小时一圈'); eq(turn('hourhand', 43200), -1, '时针 12 小时一圈');
eq(turn('centre', 3600), 1, '二轮 1 小时逆时针一圈'); eq(turn('cannon', 3600), -1, '分针套筒 = 分针'); eq(turn('hourwheel', 43200), -1, '时轮 = 时针'); eq(turn('barrel', 8 * 3600), -1, '发条盒 8 小时'); eq(turn('fourth', 40), 1, '四轮 40 秒'); eq(turn('third', 450), -1, '三轮 7.5 分钟');
// 指针和秒针指的时刻
for (const t of [0, 3661, 36576, 43199, 80000]) { const q = pose(t + .1), ang = x => (((90 - x) % 360) + 360) % 360, d = (x, y) => wrap(x - y); assert(d(ang(q.minhand), t / 10) < .05); assert(d(ang(q.hourhand), t / 120) < .01); assert(d(ang(q.cage + 180), t * 6) < 1.3); }
for (const [k, n] of [['二轮', Z.N2], ['三轮', Z.N3], ['四轮', Z.N4], ['笼架下板', Z.NC], ['固定轮', Z.NF], ['发条盒', Z.NB]]) assert(PARTS[k].spec.startsWith(n + ' 齿'), k);
const flip = (() => { let a = 0, b = 0; for (let t = -.03; t < .03; t += 1e-6) { const l = Math.abs(osc(1 + t).l); if (l < 5.499) { a ||= t; b = t; } } return (b - a) * 1000; })(); assert(Math.abs(flip - 8.6) < .2, '叉子翻转 ' + flip + ' ms');
for (let t = 100; t < 101; t += .037) assert(Math.abs(bullet(bulletInv(t)) - t) < 1e-6); assert(Math.abs(bullet(7) - 7 * BEAT) < 1e-9);
const names = new Set(['机芯', ...SPEC.parts.map(p => p.name)]); assert.deepEqual([...names].sort(), Object.keys(PARTS).sort(), '零件说明和模型对不上');
for (const k of [...PATH, ...Object.keys(DRIVER), ...Object.values(DRIVER)]) assert(names.has(k), k);
for (const p of SPEC.parts) { assert(Math.abs(lift(p, 0)) < 1e-9); assert(Math.abs(lift(p, 1) - p.dz) < 1e-9); }
const b = readFileSync(new URL('../blender/out/watch.min.glb', import.meta.url)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))), nn = new Set(j.nodes.map(n => n.name));
for (const p of SPEC.parts) assert(nn.has('装配_' + p.name), p.name); for (const k in SPEC.spins) assert(nn.has('转轴_' + k), k);
console.log('自检通过：姿势、齿比、指针、文案、零件名');
