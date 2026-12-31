// 打包两页：src/page.html → index.html（湿洗），src/dry/page.html → 干燥.html（超临界干燥）。各是单文件，离线能开。不用装包：node build.mjs
import fs from 'node:fs';
const D = new URL('./', import.meta.url), rd = (f) => fs.readFileSync(new URL(f, D), 'utf8'), js = (f) => JSON.parse(rd('src/spec/' + f));
const mod = (f) => rd('src/' + f).replace(/^import .*$/gm, '').replace(/^export (const|function|let)/gm, '$1');
const spec = JSON.stringify({ P: js('参数.json'), R: js('配方.json'), Q: js('要求.json'), T: js('时序.json'), IO: js('点表.json'), V: js('场景.json'), TB: js('时序表.json'), S: js('应对.json'), MX: js('矩阵.json') });
// 控制器、虚拟设备、裁判各自关在自己的小房间里，只交出 export 的东西，名字不会互相串
const room = (f) => { const names = [...rd('src/' + f).matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]); return `const { ${names.join(', ')} } = (() => {\n${mod(f)}\nreturn { ${names.join(', ')} };\n})();`; };
const ROOMS = ['plant/plant.js', 'control/watch.js', 'control/controller.js', 'control/table.js', 'control/guard.js', 'judge/judge.js', 'tableio.js', 'run.js', 'draw-act.js', 'act.js', 'draw-wafer.js', 'wafer.js', 'draw-bench.js', 'bench.js', 'draw-safe.js', 'safe.js'];
const part = (files, rooms) => files.map((f) => `// ${f}\n` + (rooms.includes(f) ? room(f) : mod(f))).join('\n');
const wrap = (all, sp) => { const code = all.replace('/*SPEC*/null', () => sp).replace(/<\/script/gi, '<\\/script'); if (/^\s*(import|export) /m.test(code)) throw new Error('还有没处理掉的 import / export'); new Function(code); return code; };   // new Function：语法错、重名，在这里就报
const page = (from, to, css, code) => { const html = rd(from).replace('/*CSS*/', () => css).replace('/*JS*/', () => code); fs.writeFileSync(new URL(to, D), html); console.log(to, (Buffer.byteLength(html) / 1024).toFixed(0), 'KB'); };
page('src/page.html', 'index.html', rd('src/style.css'), wrap(part(['film.js', 'core.js', 'draw.js', ...ROOMS, 'main.js'], ROOMS), spec));
// 干燥页：画布工具用湿洗那页的 draw.js，其余在 src/dry/。沟宽和表面张力直接读湿洗的参数，两页不会对不上
const { simulate } = await import('./src/core.js'), W = js('参数.json'), DR = ['control/table.js', 'dry/model.js', 'dry/plant-dry.js', 'dry/guard-dry.js', 'dry/judge-dry.js', 'dry/run-dry.js', 'dry/draw-dry.js', 'dry/draw-guard.js', 'dry/safe-dry.js', 'dry/main-dry.js'];
const dspec = JSON.stringify({ P: js('../dry/spec/参数.json'), R: js('../dry/spec/配方.json'), Q: js('../dry/spec/要求.json'), TB: js('../dry/spec/物性.json'), S: js('../dry/spec/应对.json'), TT: js('../dry/spec/时序表.json'), IO: js('../dry/spec/点表.json'), MX: js('../dry/spec/矩阵.json'), W: { 'wafer.gap': W['wafer.gap'], 'ipa.gamma': W['ipa.gamma'], 'water.gamma': W['water.gamma'] }, wetTotal: Math.round(simulate(W, js('配方.json')).T) });
page('src/dry/page.html', '干燥.html', rd('src/style.css') + rd('src/dry/dry.css'), wrap(`${part(['film.js', 'core.js', 'draw.js'], [])}\n{\n${part(DR, DR)}\n}`, dspec));
