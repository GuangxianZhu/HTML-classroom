// 自检：导出的几何完整、尺寸互相对得上、布没扎进杯子。不用显卡
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const u = p => new URL(p, import.meta.url), G = JSON.parse(readFileSync(u('assets/geo.json'))), raw = readFileSync(u('assets/geo.mesh')), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const T = {f4: Float32Array, u2: Uint16Array, u1: Uint8Array, i1: Int8Array, u4: Uint32Array}, buf = n => { const [o, l, t] = G.buf[n]; return new T[t](ab, o, l); };
const names = [...new Set(Object.keys(G.buf).map(k => k.split('.')[0]))];
assert.deepEqual(names.sort(), ['cloth', 'ferrule', 'hwire', 'leaf', 'rim', 'stem', 'wood']);
for (const n of names) {
  const p = buf(n + '.p'), i = buf(n + '.i'), c = p.length / 3;
  assert(p.every(Number.isFinite), n + ' 坐标有坏数'); assert(i.length % 3 === 0 && i.every(k => k < c), n + ' 索引越界'); assert.equal(buf(n + '.n').length, p.length, n + ' 法线数量不对');
}
const {outer, inner, sieve: [R, Z, D], water} = G.prof, main = readFileSync(u('src/main.js'), 'utf8'), MAXL = +main.match(/MAXL=([\d.]+)/)[1];
const rim = Math.max(...outer.map(p => p[0])), bottom = Z - .12 - D, at = y => { const q = outer.filter(p => p[1] >= y); return q.length ? q[0][0] : 0; };
assert(R < rim, '滤网比杯口大'); assert(water < MAXL && MAXL < bottom - .1, `最高水位 ${MAXL} 碰到滤网底 ${bottom}`); assert(Math.min(...inner.map(p => p[1])) < water, '水位低于杯底');
const a = buf('leaf.a'), ids = new Set(); for (let i = 3; i < a.length; i += 4) ids.add(a[i]); assert.equal(ids.size, 52, '叶片数量变了，页面标签会自动跟着变，这里也改一下');
const c = buf('cloth.p'); let gap = 9; for (let i = 0; i < c.length; i += 3) { const y = c[i + 1]; if (y > 0 && y < 8.1) gap = Math.min(gap, Math.hypot(c[i], c[i + 2]) - at(y)); } assert(gap > .05, `布扎进杯子 ${gap.toFixed(2)} cm`);
for (const n of ['slab', 'table', 'cloth']) assert(JSON.parse(readFileSync(u('assets/bake.json')))[n].scale > 0);
console.log(`自检通过：${names.length} 组网格，${ids.size} 片叶子，布离杯子最近 ${gap.toFixed(1)} cm，最高水位离滤网底 ${(bottom - MAXL).toFixed(2)} cm`);
