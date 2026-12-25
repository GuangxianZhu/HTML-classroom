// 打包成 ../index.html + ../models/*.js：node build.mjs
// 网页（代码、样式、模型清单、参数表）是一个文件；三维模型各压成一个脚本，用到时才载（见 src/models.js）。双击打开、放到网上都能用。
import { build, transform } from 'esbuild';
import { createHash } from 'crypto';
import zlib from 'zlib';
import fs from 'fs';
import path from 'path';

fs.mkdirSync('../models', { recursive: true });
const ver = {};
const files = { car: '../blender/out/car.glb', pt_ehev: '../blender/out/pt_ehev.glb', pt_fit: '../blender/out/pt_fit.glb', susp: '../blender/out/susp.mesh', ev_drive: '../../电动车电机调速/blender/out/ev_drive.glb' };
for (const [name, file] of Object.entries(files)) {
  const gz = zlib.gzipSync(fs.readFileSync(file), { level: 9 });
  gz[9] = 255;                                              // 压缩头里的“操作系统”一栏写成固定值，换台电脑打包结果不变
  const js = `(window.__MODEL=window.__MODEL||{}).${name}=()=>"${gz.toString('base64')}";\n`;
  ver[name] = createHash('sha1').update(js).digest('hex').slice(0, 8);
  fs.writeFileSync(`../models/${name}.js`, js);
  console.log(`models/${name}.js ${(js.length / 1048576).toFixed(2)} MB`);
}
const target = ['es2022', 'chrome105', 'safari16', 'firefox110'];
const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target,
  alias: { three: path.resolve('node_modules/three') },          // 课的源码在别的文件夹里，页面里只能有一份 three
  define: { __MODEL_VER__: JSON.stringify(ver) }, legalComments: 'none' });
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const page = fs.readFileSync('src/page.html', 'utf8');
const at = page.indexOf('<style>'), end = page.indexOf('</style>');
// 「学」的样式和飞度混动原理共用：整份套进 .learn { }，esbuild 把嵌套展开成普通写法
const lesson = fs.readFileSync('../../飞度混动原理/web/src/lesson.css', 'utf8');
const css = (await transform(page.slice(at + 7, end).replace('/*LESSON*/', () => `.learn {\n${lesson}\n}`), { loader: 'css', target, minify: true })).code;
const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${page.slice(0, at)}<style>${css}</style></head>
<body data-go="drive" data-pt="cvt">${page.slice(end + 8)}
<script>${js}</script>
</body></html>
`;
fs.writeFileSync('../index.html', html);
console.log(`index.html ${(html.length / 1048576).toFixed(2)} MB`);
