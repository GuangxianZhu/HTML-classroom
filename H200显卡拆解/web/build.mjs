// 打包：压缩 GLB，再把 three.js、模型、文字全部塞进一个 HTML（../index.html），双击就能离线打开。
import { build } from 'esbuild';
import fs from 'fs';
import { compress } from './compress.mjs';

if (!fs.existsSync('dist/h200.glb') || fs.statSync('dist/h200.glb').mtimeMs < fs.statSync('../blender/out/h200.glb').mtimeMs) await compress();
const out = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020',
  loader: { '.glb': 'binary' }, legalComments: 'none',
});
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const page = fs.readFileSync('src/page.html', 'utf8');
const styleEnd = page.indexOf('</style>') + 8;
const html = `<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n${page.slice(0, styleEnd)}</head>\n<body>${page.slice(styleEnd)}\n<script>${js}</script>\n</body></html>\n`;
fs.writeFileSync('../index.html', html);
console.log('index.html', (html.length / 1048576).toFixed(2), 'MB');
