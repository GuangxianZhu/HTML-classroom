// 有新导出的 harmonic.glb 就先压成 harmonic.min.glb；再把模型和 src/ 打成 ../index.html（单文件，离线可用）
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), out = (p) => at('../blender/out/' + p);
if (existsSync(out('harmonic.glb'))) {
  const { NodeIO, PropertyType } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { weld, dedup, prune, meshopt } = await import('@gltf-transform/functions');
  const { MeshoptEncoder, MeshoptDecoder } = await import('meshoptimizer');
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(out('harmonic.glb'));
  await doc.transform(weld(), dedup({ propertyTypes: [PropertyType.ACCESSOR] }), prune({ keepLeaves: true }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 10 }));
  writeFileSync(out('harmonic.min.glb'), await io.writeBinary(doc));
}
const js = (await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'esm', write: false, absWorkingDir: at('.'), loader: { '.json': 'json' } })).outputFiles[0].text;
const put = { GLB: gzipSync(readFileSync(out('harmonic.min.glb')), { level: 9 }).toString('base64'), CSS: readFileSync(at('src/style.css'), 'utf8'), JS: js.replaceAll('</script', '<\\/script') };
let h = readFileSync(at('src/page.html'), 'utf8');
for (const [k, v] of Object.entries(put)) h = h.replace(`@@${k}@@`, () => v);
writeFileSync(at('../index.html'), h);
console.log('index.html', (h.length / 1e6).toFixed(2), 'MB');
