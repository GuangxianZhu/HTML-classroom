// 打包：src/main.js（含 three r160）→ 单个 IIFE，内联进 src/page.html → ../index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', write: false, minify: !process.argv.includes('--dev'), target: 'es2021', legalComments: 'none', charset: 'utf8', logLevel: 'warning', banner: { js: '/* 按 D 到闪现 · three.js r160 (MIT) inlined */' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
writeFileSync('../index.html', readFileSync('src/page.html', 'utf8').replace('/*__APP__*/', () => js));
console.log(`index.html  ${(statSync('../index.html').size / 1024).toFixed(0)} KB`);
