// 从 汽车模拟器/blender/out/car.glb 取外表能看见的件（车轮除外，scene.js 里用几个圆柱现做），减面后写成 src/assets/car.mesh（那边改了外形才要重跑）
// 先装：npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@0.22
// 格式：Uint32 头长 + JSON 头 + 各组数据（位置 Int16 × scale，法线 Int8，颜色 Uint8，下标 Uint16）；组 = paint 车漆 / glass 玻璃 / misc 其余
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true;
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const src = process.argv[2] || at('../../../汽车模拟器/blender/out/car.glb');
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(src);
const KEEP = /^(Panel_|Bumpers|Glass$|Grille|Bright_|Lamp_|Mirrors|Plates|Wheelhouse|Cowl|Seams)/, DROP = /^Panel_Under$/;
// 比例：这辆教学车长 4.9 m（含保险杠），缩到 4.55 m（老式普通三厢车的长度），好放进 4.8 m 的载车板
const K = 0.93;
const G = { paint: [], glass: [], misc: [] };
const s2 = (c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
for (const n of doc.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m || !KEEP.test(n.getName()) || DROP.test(n.getName())) continue;
  const w = n.getWorldMatrix();
  for (const p of m.listPrimitives()) {
    const mt = p.getMaterial(), nm = mt.getName(); if (nm === 'GlassLens') continue;
    const g = /^Paint/.test(nm) ? 'paint' : /^Glass/.test(nm) ? 'glass' : 'misc';
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), I = p.getIndices(), nv = P.getCount();
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), a = [], b = [];
    for (let i = 0; i < nv; i++) {
      P.getElement(i, a); N.getElement(i, b);
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = K * (w[k] * a[0] + w[4 + k] * a[1] + w[8 + k] * a[2] + w[12 + k]); nor[i * 3 + k] = w[k] * b[0] + w[4 + k] * b[1] + w[8 + k] * b[2]; }
    }
    const c = mt.getBaseColorFactor(); G[g].push({ pos, nor, idx: Uint32Array.from(I.getArray()), col: [s2(c[0]), s2(c[1]), s2(c[2])] });
  }
}
const SC = 3 / 32767, head = [], bufs = []; let off = 0, tris = 0;
const put = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - b.length % 4) % 4; bufs.push(b, Buffer.alloc(pad)); const o = off; off += b.length + pad; return o; };
for (const [g, list] of Object.entries(G)) {
  const V = [], NN = [], CC = [], II = [];
  for (const q of list) {
    // 只按位置焊接（2 mm），法线减完面再按 35° 折角重算：车板边缘的翻边、圆角在这个尺寸下看不见，不值得留
    const id = new Map(), P = [], ix = [];
    for (const i of q.idx) {
      const k = [0, 1, 2].map((d) => Math.round(q.pos[i * 3 + d] * 500)), key = k.join();
      if (!id.has(key)) { id.set(key, P.length / 3); P.push(...k.map((v) => v / 500)); }
      ix.push(id.get(key));
    }
    let I = []; for (let t = 0; t < ix.length; t += 3) if (ix[t] !== ix[t + 1] && ix[t + 1] !== ix[t + 2] && ix[t] !== ix[t + 2]) I.push(ix[t], ix[t + 1], ix[t + 2]);
    const pos = Float32Array.from(P), size = Math.max(...[0, 1, 2].map((d) => { let a = 9, b = -9; for (let i = d; i < P.length; i += 3) { a = Math.min(a, P[i]); b = Math.max(b, P[i]); } return b - a; }));
    [I] = MeshoptSimplifier.simplify(Uint32Array.from(I), pos, 3, 36, Math.min(0.2, (g === 'glass' ? 0.0015 : 0.004) / size), []);
    const fn = [], at3 = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], near = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [at3(I[t]), at3(I[t + 1]), at3(I[t + 2])], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      fn.push([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
      for (let k = 0; k < 3; k++) { if (!near.has(I[t + k])) near.set(I[t + k], []); near.get(I[t + k]).push(t / 3); }
    }
    const len = (v) => Math.hypot(...v) || 1, map = new Map();
    for (let t = 0; t < I.length; t++) {
      const f = fn[Math.floor(t / 3)], n = [0, 0, 0];
      for (const o of near.get(I[t])) { const e = fn[o]; if ((f[0] * e[0] + f[1] * e[1] + f[2] * e[2]) / len(f) / len(e) > 0.82) for (let k = 0; k < 3; k++) n[k] += e[k]; }
      const l = len(n), nq = n.map((v) => Math.round(127 * v / l)), key = I[t] + ',' + nq;
      if (!map.has(key)) { map.set(key, V.length / 3); for (let k = 0; k < 3; k++) { V.push(Math.round(pos[I[t] * 3 + k] / SC)); NN.push(nq[k]); CC.push(q.col[k]); } }
      II.push(map.get(key));
    }
  }
  if (V.length / 3 > 65535) throw new Error('顶点太多');
  tris += II.length / 3;
  head.push({ name: g, nv: V.length / 3, ni: II.length, pos: put(Int16Array.from(V)), nor: put(Int8Array.from(NN)), col: put(Uint8Array.from(CC)), idx: put(Uint16Array.from(II)) });
}
let h = Buffer.from(JSON.stringify({ scale: SC, groups: head })); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]);
const len = Buffer.alloc(4); len.writeUInt32LE(h.length);
fs.writeFileSync(at('../src/assets/car.mesh'), Buffer.concat([len, h, ...bufs]));
console.log(`car.mesh ${((off + h.length) / 1024).toFixed(0)} KB, ${tris} 三角形`, head.map((g) => `${g.name} ${g.ni / 3}`).join(' · '));
