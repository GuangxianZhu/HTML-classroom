// blender/out/{o35.glb,tracks.f32,tracks.json} + src/ -> ../index.html（单文件，离线可用）
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {NodeIO, PropertyType} from '@gltf-transform/core';
import {KHRONOS_EXTENSIONS} from '@gltf-transform/extensions';
import {weld, quantize, prune, dedup} from '@gltf-transform/functions';
const at = p => fileURLToPath(new URL(p, import.meta.url)), out = p => at('../blender/out/' + p);
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS), doc = await io.read(out('o35.glb'));
// 材质不能去重：网页按材质名上色
await doc.transform(weld(), dedup({propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH]}), quantize({quantizePosition: 14, quantizeNormal: 8}), prune({keepLeaves: true}));
const js = (await build({entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'esm', write: false, absWorkingDir: at('.')})).outputFiles[0].text;
const put = {GLB: Buffer.from(await io.writeBinary(doc)).toString('base64'), TR: readFileSync(out('tracks.f32')).toString('base64'), META: readFileSync(out('tracks.json'), 'utf8'), JS: js.replaceAll('</script', '<\\/script')};
let h = readFileSync(at('src/page.html'), 'utf8');
for (const [k, v] of Object.entries(put)) h = h.replace(`@@${k}@@`, () => v);
writeFileSync(at('../index.html'), h); console.log('index.html', (h.length / 1e6).toFixed(2), 'MB');
