// 打包：src/ 里的 JSON、js、css 塞进 src/page.html → index.html（单文件，离线能开）。不用装包：node build.mjs
import fs from 'node:fs';
const D = new URL('./', import.meta.url), rd = (f) => fs.readFileSync(new URL(f, D), 'utf8'), js = (f) => JSON.parse(rd('src/spec/' + f));
const mod = (f) => rd('src/' + f).replace(/^import .*$/gm, '').replace(/^export (const|function|let)/gm, '$1');
const spec = JSON.stringify({ P: js('参数.json'), R: js('配方.json'), Q: js('要求.json') });
const code = ['core.js', 'draw.js', 'main.js'].map((f) => `// ${f}\n` + mod(f)).join('\n').replace('/*SPEC*/null', () => spec).replace(/<\/script/gi, '<\\/script');
if (/^\s*(import|export) /m.test(code)) throw new Error('还有没处理掉的 import / export');
const html = rd('src/page.html').replace('/*CSS*/', () => rd('src/style.css')).replace('/*JS*/', () => code);
fs.writeFileSync(new URL('index.html', D), html); console.log('index.html', (Buffer.byteLength(html) / 1024).toFixed(0), 'KB');
