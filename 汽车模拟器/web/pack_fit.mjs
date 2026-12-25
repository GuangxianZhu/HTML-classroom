// 把「飞度动力总成拆解」的精细模型收拾成网页用的一份：node pack_fit.mjs   （只有那边重建了模型才要跑）
//   读 ../../飞度动力总成拆解/out/FIT-eHEV.glb.zip → 写 ../blender/out/pt_fit.glb
// 原来 328 个物体。一起动、拆开时一起走、归在同一组的合成一个，再量化 + meshopt 压缩，手机上少画几百次。
// 节点 extras：part 归哪组（和 spec_ehev.json 的组名一致）、unit 总成、k 怎么动、cover 1 = 外壳 / 3 = 燃烧室示意、
//   sep 拆开时的位移、base 原位（mm，那边的坐标：x 向车左、y 向车尾、z 向上）、cn 名字
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, reorder, meshopt, weld, simplify } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import zlib from 'zlib';
import fs from 'fs';

/** 压缩包里只有一个 glb */
function unzipOne(b) {
  const end = b.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1')), cd = b.readUInt32LE(end + 16);
  const size = b.readUInt32LE(cd + 20), at = b.readUInt32LE(cd + 42);
  const data = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
  return zlib.inflateRawSync(b.subarray(data, data + size));
}
/** 每个物体归到哪一组 */
const RULES = {
  ice: [[/^(活塞|连杆)/, 'piston'], [/^(曲轴|曲柄)/, 'crank'], [/^(进气门|排气门|气门弹簧|进气凸轮|排气凸轮)/, 'valvetrain'], [/^(火花塞|缸盖|气缸盖|凸轮轴承盖)/, 'eng_head'], [/^燃烧室/, 'burn'], [/./, 'eng_block']],
  tim: [[/皮带轮/, 'crank'], [/./, 'valvetrain']],
  air: [[/^(排气|三元)/, 'exhaust'], [/./, 'intake']],
  mg1: [[/转子/, 'gen_rotor'], [/旋变/, 'bearing'], [/水冷壳/, 'case'], [/./, 'gen_stator']],
  mg2: [[/转子/, 'mot_rotor'], [/旋变/, 'bearing'], [/水冷壳/, 'case'], [/./, 'mot_stator']],
  gear: [[/^(输入|发电主动)/, 'input'], [/^发电机/, 'gen_rotor'], [/^直驱/, 'edrive'], [/^(牵引|驱动电机)/, 'mot_rotor'], [/轴承/, 'bearing'], [/./, 'counter']],
  lock: [[/./, 'clutch']], diff: [[/轴承/, 'bearing'], [/./, 'diff']], case: [[/./, 'case']],
  pcu: [[/./, 'pcu']], ipu: [[/./, 'ipu']], hv: [[/./, 'hv']], axle: [[/./, 'halfshaft']], wheel: [[/./, 'wheel']],
};
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const src = await io.readBinary(new Uint8Array(unzipOne(fs.readFileSync('../../飞度动力总成拆解/out/FIT-eHEV.glb.zip'))));
const out = new Document(), buf = out.createBuffer(), scene = out.createScene('FIT'), mats = new Map();
// 材质只留两种：金属和非金属；颜色乘上遮蔽写进顶点色，一个件就只画一两次
const mat = (m) => {
  const key = m.getMetallicFactor() > .5 ? 'metal' : 'dull';
  if (!mats.has(key)) mats.set(key, out.createMaterial(key).setMetallicFactor(key === 'metal' ? .72 : .08).setRoughnessFactor(key === 'metal' ? .32 : .52).setDoubleSided(true));
  return mats.get(key);
};
// 正时链走的一圈路线（y, z，mm），网页让链条销沿着它走
const { chain } = JSON.parse(/<script>const DATA=(.+?);<\/script>/.exec(fs.readFileSync('../../飞度动力总成拆解/index.html', 'utf8'))[1]);
scene.setExtras({ chain: chain.map((p) => p.map((v) => +v.toFixed(2))) });
const bins = new Map();
let nObj = 0;
for (const n of src.getRoot().listNodes()) {
  const e = n.getExtras(), mesh = n.getMesh();
  if (!e.unit || !mesh) continue;
  nObj++;
  const cn = e.label.split(' · ')[0].replace(/[\s/]*[\d/ ]+[AB]?$/, '').trim(), part = RULES[e.unit].find(([re]) => re.test(cn))[1];
  const t = n.getTranslation(), piv = e.pivot || [t[0] * 1000, -t[2] * 1000, t[1] * 1000];
  if (!e.motion) { const q = n.getRotation(); if (Math.abs(q[3]) < .99999) throw new Error(`${e.label} 不动却带着转角`); }
  const key = [part, e.unit, e.motion, e.cover, e.sep.map(Math.round), e.motion ? piv.slice(1).map((v) => v.toFixed(2)) : ''].join('|');
  if (!bins.has(key)) bins.set(key, { part, unit: e.unit, k: e.motion, cover: e.cover, sep: e.sep.map((v) => +v.toFixed(1)), base: piv.map((v) => +v.toFixed(3)), cn, prims: new Map() });
  const b = bins.get(key), d = [(piv[0] - b.base[0]) / 1000, (piv[2] - b.base[2]) / 1000, -(piv[1] - b.base[1]) / 1000];
  for (const p of mesh.listPrimitives()) {
    const m = mat(p.getMaterial()), rgb = p.getMaterial().getBaseColorFactor();
    if (!b.prims.has(m)) b.prims.set(m, { pos: [], nor: [], col: [], idx: [], n: 0 });
    const q = b.prims.get(m), P = p.getAttribute('POSITION').getArray(), N = p.getAttribute('NORMAL').getArray(), C = p.getAttribute('COLOR_0')?.getArray();
    for (let i = 0; i < P.length; i++) { q.pos.push(P[i] + d[i % 3]); q.nor.push(N[i]); }
    for (let i = 0; i < P.length / 3; i++) { const a = C ? C[i * 4] : 255; q.col.push(Math.round(a * rgb[0]), Math.round(a * rgb[1]), Math.round(a * rgb[2]), 255); }
    for (const i of p.getIndices().getArray()) q.idx.push(i + q.n);
    q.n += P.length / 3;
  }
}
let k = 0, tri = 0;
for (const b of bins.values()) {
  const { prims, ...ex } = b, mesh = out.createMesh();
  for (const [m, q] of prims) {
    const acc = (type, arr, norm) => out.createAccessor().setType(type).setArray(arr).setNormalized(!!norm).setBuffer(buf);
    mesh.addPrimitive(out.createPrimitive().setMaterial(m).setIndices(acc('SCALAR', new Uint32Array(q.idx)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(q.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(q.nor))).setAttribute('COLOR_0', acc('VEC4', new Uint8Array(q.col), true)));
    tri += q.idx.length / 3;
  }
  // 量化会往带网格的节点上加缩放和平移，所以网格放在里面一层，外面那层留给动画
  scene.addChild(out.createNode(`F_${String(k++).padStart(3, '0')}`).setExtras(ex).addChild(out.createNode().setMesh(mesh)));
}
await MeshoptSimplifier.ready;
await out.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: .4, error: +(process.env.ERR || .0008) }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write('../blender/out/pt_fit.glb', out);
console.log(`${nObj} 个物体 → ${k} 个，${out.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().length, 0)} 次绘制，${tri} → ${out.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((x, q) => x + q.getIndices().getCount() / 3, 0), 0)} 个三角形，${(fs.statSync('../blender/out/pt_fit.glb').size / 1048576).toFixed(2)} MB`);
