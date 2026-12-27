// 把 viewer_template.html + 两个压缩过的模型打包成 ../index.html（在线版和离线合集都用它，双击也能开）。
// 先跑过 build_ai_server.py（要有 output/ai_server_web.glb 和 output/memory.glb）和 make_template.mjs。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, reorder, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
async function pack(name) {
  const src = readFileSync(join(root, 'output', name)), doc = await io.readBinary(new Uint8Array(src));
  // 不合并、不删节点：节点名和 extras 网页要用
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 16, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = Buffer.from(await io.writeBinary(doc));
  console.log(name, (src.length / 1048576).toFixed(1), 'MB ->', (out.length / 1048576).toFixed(1), 'MB');
  return out.toString('base64');
}
const [server, memory] = await Promise.all([pack('ai_server_web.glb'), pack('memory.glb')]);
let html = readFileSync(join(root, 'viewer_template.html'), 'utf8');
for (const [k, v] of [['"__GLB_BASE64__"', server], ['"__MEM_BASE64__"', memory]]) {
  if (!html.includes(k)) throw new Error('template placeholder missing: ' + k);
  html = html.replace(k, () => '"' + v + '"');
}
writeFileSync(join(root, 'index.html'), html);
console.log('index.html', (html.length / 1048576).toFixed(1), 'MB');
