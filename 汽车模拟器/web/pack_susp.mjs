// 把「双叉臂前悬架」烘好的模型收拾成网页用的一份：node pack_susp.mjs   （只有那边重建了模型才要跑）
//   读 ../../双叉臂前悬架/blender/out/suspension.bin.gz → 写 ../blender/out/susp.mesh（减面 + meshopt 压缩）
// 两个文件都是：4 字节长度 + 一段 JSON（硬点、材质、零件表）+ 二进制。JSON 里的偏移从二进制开头算。
// 会变形的件（弹簧、防尘套、波纹套、软管）每 5 mm 跳动量一份顶点位置，这里隔一份取一份，网页在中间插值；不减面。
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import zlib from 'zlib';
import fs from 'fs';

await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const src = zlib.gunzipSync(fs.readFileSync('../../双叉臂前悬架/blender/out/suspension.bin.gz'));
const n0 = src.readUInt32LE(0), meta = JSON.parse(src.subarray(4, 4 + n0).toString('utf8')), raw = src.buffer.slice(src.byteOffset + 4 + n0, src.byteOffset + src.length);
const out = []; let size = 0, tri0 = 0, tri1 = 0;
const put = (a) => { const pad = (4 - (size % 4)) % 4; if (pad) { out.push(Buffer.alloc(pad)); size += pad; } const at = size; out.push(Buffer.from(a)); size += a.length; return [at, a.length]; };
const ERR = +(process.env.ERR || .00025);                       // 允许的偏差，米
meta.parts = meta.parts.map((p) => {
  let idx = new Uint32Array(p.i32 ? new Uint32Array(raw, p.io, p.ni) : new Uint16Array(raw, p.io, p.ni));
  const ao = new Uint8Array(raw, p.ao, p.nv), q = { name: p.name, body: p.body, group: p.group, mat: p.mat, lo: p.lo, sc: p.sc };
  tri0 += p.ni / 3;
  const pos = (o) => new Uint16Array(raw, o, p.nv * 3);
  if (!p.keys && p.ni > 6000) {
    const P = new Float32Array(p.nv * 3), A = new Float32Array(p.nv * 4), a = pos(p.po), nor = new Int8Array(raw, p.no, p.nv * 4);
    for (let i = 0; i < p.nv; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = (p.lo[k] + a[i * 3 + k] * p.sc[k]) / 1000; A[i * 4 + k] = nor[i * 4 + k] / 127; } A[i * 4 + 3] = ao[i] / 255; }
    [idx] = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, A, 4, [.4, .4, .4, .3], null, Math.ceil(p.ni * .3 / 3) * 3, ERR, ['ErrorAbsolute']);
  }
  // 按用到的先后重排顶点，丢掉没用到的
  const [map, nv] = MeshoptEncoder.reorderMesh(idx, true, true);
  const inv = new Uint32Array(nv); map.forEach((to, from) => { if (to !== 0xffffffff) inv[to] = from; });
  q.nv = nv; q.ni = idx.length; tri1 += idx.length / 3;
  q.i = put(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength), idx.length, 4, 'TRIANGLES'));
  // 每个顶点 12 字节：位置 u16×3、遮蔽 u16、法线 i8×4
  const V = new ArrayBuffer(nv * 12), u = new Uint16Array(V), b = new Int8Array(V), a0 = pos(p.keys ? p.keys[(p.keys.length - 1) / 2] : p.po), no = p.keys ? null : new Int8Array(raw, p.no, p.nv * 4);
  for (let i = 0; i < nv; i++) { const s = inv[i]; for (let k = 0; k < 3; k++) { u[i * 6 + k] = a0[s * 3 + k]; if (no) b[i * 12 + 8 + k] = no[s * 4 + k]; } u[i * 6 + 3] = ao[s]; }
  q.v = put(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(V), nv, 12, 'ATTRIBUTES'));
  if (p.keys) q.keys = p.keys.filter((_, i) => i % 2 === 0).map((o) => { const a = pos(o), K = new Uint16Array(nv * 4); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) K[i * 4 + k] = a[inv[i] * 3 + k]; return put(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(K.buffer), nv, 8, 'ATTRIBUTES')); });
  return q;
});
let head = Buffer.from(JSON.stringify(meta)); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const all = Buffer.concat([len, head, ...out]); fs.writeFileSync('../blender/out/susp.mesh', all);
console.log(`${meta.parts.length} 个零件，${tri0} → ${Math.round(tri1)} 个三角形，${(all.length / 1048576).toFixed(2)} MB，压缩后 ${(zlib.gzipSync(all, { level: 9 }).length / 1048576).toFixed(2)} MB`);
