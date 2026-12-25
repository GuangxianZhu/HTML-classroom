// 打包：把 three.js、GLB 模型、spec.json 全部塞进一个 HTML，双击就能离线打开。
import { build } from 'esbuild';
import fs from 'fs';
import zlib from 'zlib';
// 模型先 gzip 再内嵌，网页里用 DecompressionStream 解开
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/flowmeters.glb.gz', zlib.gzipSync(fs.readFileSync('../blender/out/flowmeters.glb'), { level: 9 }));
const out = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020',
  loader: { '.gz': 'binary', '.json': 'json' }, legalComments: 'none',
});
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const page = fs.readFileSync('src/page.html', 'utf8');
fs.mkdirSync('dist', { recursive: true });
// 发布版（claude.ai 网页）：文档骨架由平台补
const body = `${page}\n<script>${js}</script>\n`;
fs.writeFileSync('dist/artifact.html', body);
// 本地版：补上文档骨架
const styleEnd = page.indexOf('</style>') + 8;
const local = `<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n${page.slice(0, styleEnd)}</head>\n<body>${page.slice(styleEnd)}\n<script>${js}</script>\n</body></html>\n`;
fs.writeFileSync('../index.html', local);
console.log('artifact', (body.length / 1e6).toFixed(2), 'MB; local', (local.length / 1e6).toFixed(2), 'MB');
// 截图用的精简页（不进仓库）
const snap = await build({ entryPoints: ['src/snap.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', loader: { '.gz': 'binary', '.json': 'json' }, legalComments: 'none' });
fs.writeFileSync('dist/snap.html', `<!doctype html><meta charset="utf-8"><style>body{margin:0}#gl{display:block;width:100vw;height:100vh}#pins{display:none}</style><canvas id="gl"></canvas><div id="pins"></div><script>${snap.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`);
