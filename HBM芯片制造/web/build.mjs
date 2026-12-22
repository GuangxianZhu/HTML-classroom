// 压缩模型，再把 three.js、模型和页面塞进一个 HTML，双击就能离线打开。
import { build } from 'esbuild';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, reorder, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync('dist', { recursive: true });
let kb = 0;
for (const name of ['models', 'machines']) {
  const doc = await io.read(`../blender/out/${name}.glb`);
  await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 16, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`dist/${name}.glb`, doc); kb += fs.statSync(`dist/${name}.glb`).size / 1024;
}

const out = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020',
  loader: { '.glb': 'binary' }, legalComments: 'none',
});
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const page = fs.readFileSync('src/page.html', 'utf8');
if (!page.includes('<!--SCRIPT-->')) throw new Error('page.html 里找不到 <!--SCRIPT--> 占位');
const html = page.replace('<!--SCRIPT-->', () => `<script>${js}</script>`);
fs.writeFileSync('../index.html', html);
console.log('index.html', (html.length / 1e6).toFixed(2), 'MB，模型', kb.toFixed(0), 'KB');
