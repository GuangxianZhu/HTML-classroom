// 把 ../blender/out/h200.glb 量化 + meshopt 压缩到 dist/h200.glb，网页打包时塞进 index.html。
// 不合并、不删物体：节点名和 extras（sect / cut）网页要用。
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, reorder, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';
import { pathToFileURL } from 'url';

export async function compress() {
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  fs.mkdirSync('dist', { recursive: true });
  const src = '../blender/out/h200.glb', out = 'dist/h200.glb';
  const doc = await io.read(src);
  await doc.transform(
    reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 16, quantizeNormal: 10 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await io.write(out, doc);
  console.log(`h200.glb ${(fs.statSync(src).size / 1048576).toFixed(2)} MB -> ${(fs.statSync(out).size / 1048576).toFixed(2)} MB`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await compress();
