// 把 src/ 打成 ../index.html（单文件，离线可用）
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const pd = at('src/pic'); writeFileSync(at('src/pics.js'), '// 由 build.mjs 从 src/pic/ 生成，不要手改\nexport const PIC = ' + JSON.stringify(Object.fromEntries(existsSync(pd) ? readdirSync(pd).filter((f) => f.endsWith('.jpg')).sort().map((f) => [f.slice(0, -4), 'data:image/jpeg;base64,' + readFileSync(pd + '/' + f).toString('base64')]) : []), null, 1) + ';\n');
const js = (await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'esm', write: false, absWorkingDir: at('.') })).outputFiles[0].text;
let h = readFileSync(at('src/page.html'), 'utf8'); for (const [k, v] of Object.entries({ CSS: readFileSync(at('src/style.css'), 'utf8'), JS: js.replaceAll('</script', '<\\/script') })) h = h.replace(`@@${k}@@`, () => v);
writeFileSync(at('../index.html'), h); console.log('index.html', (h.length / 1e6).toFixed(2), 'MB');
