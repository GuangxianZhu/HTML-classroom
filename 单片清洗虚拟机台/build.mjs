// 打包：src/ 里的 JSON、js、css 塞进 src/page.html → index.html（单文件，离线能开）。不用装包：node build.mjs
import fs from 'node:fs';
const D = new URL('./', import.meta.url), rd = (f) => fs.readFileSync(new URL(f, D), 'utf8'), js = (f) => JSON.parse(rd('src/spec/' + f));
const mod = (f) => rd('src/' + f).replace(/^import .*$/gm, '').replace(/^export (const|function|let)/gm, '$1');
const spec = JSON.stringify({ P: js('参数.json'), R: js('配方.json'), Q: js('要求.json'), T: js('时序.json'), IO: js('点表.json'), V: js('场景.json'), TB: js('时序表.json'), S: js('应对.json'), MX: js('矩阵.json') });
// 控制器、虚拟设备、裁判各自关在自己的小房间里，只交出 export 的东西，名字不会互相串
const room = (f) => { const names = [...rd('src/' + f).matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]); return `const { ${names.join(', ')} } = (() => {\n${mod(f)}\nreturn { ${names.join(', ')} };\n})();`; };
const ROOMS = ['plant/plant.js', 'control/watch.js', 'control/controller.js', 'control/table.js', 'control/guard.js', 'judge/judge.js', 'tableio.js', 'run.js', 'draw-act.js', 'act.js', 'draw-wafer.js', 'wafer.js', 'draw-bench.js', 'bench.js', 'draw-safe.js', 'safe.js'];
const code = ['film.js', 'core.js', 'draw.js', ...ROOMS, 'main.js'].map((f) => `// ${f}\n` + (ROOMS.includes(f) ? room(f) : mod(f))).join('\n').replace('/*SPEC*/null', () => spec).replace(/<\/script/gi, '<\\/script');
if (/^\s*(import|export) /m.test(code)) throw new Error('还有没处理掉的 import / export');
new Function(code);                                                  // 语法错、重名，在这里就报
const html = rd('src/page.html').replace('/*CSS*/', () => rd('src/style.css')).replace('/*JS*/', () => code);
fs.writeFileSync(new URL('index.html', D), html); console.log('index.html', (Buffer.byteLength(html) / 1024).toFixed(0), 'KB');
