// 有新导出的 watch.glb 就先压成 watch.min.glb；再把 watch.min.glb + spec.json + src/ 打成 ../index.html（单文件，离线可用）
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {NodeIO, PropertyType} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld, dedup, prune, meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
const at = p => fileURLToPath(new URL(p, import.meta.url)), out = p => at('../blender/out/' + p);
if (existsSync(out('watch.glb'))) {
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder}), doc = await io.read(out('watch.glb'));
  // 材质不能去重：网页按材质名上色
  await doc.transform(weld(), dedup({propertyTypes: [PropertyType.ACCESSOR]}), prune({keepLeaves: true, keepAttributes: true}),
    meshopt({encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 8, quantizeColor: 8}));
  writeFileSync(out('watch.min.glb'), await io.writeBinary(doc));
}
const js = (await build({entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'esm', write: false, absWorkingDir: at('.'), loader: {'.json': 'json'}})).outputFiles[0].text;
const put = {GLB: readFileSync(out('watch.min.glb')).toString('base64'), CSS: readFileSync(at('src/style.css'), 'utf8'), JS: js.replaceAll('</script', '<\\/script')};
let h = readFileSync(at('src/page.html'), 'utf8');
for (const [k, v] of Object.entries(put)) h = h.replace(`@@${k}@@`, () => v);
writeFileSync(at('../index.html'), h); console.log('index.html', (h.length / 1e6).toFixed(2), 'MB');
