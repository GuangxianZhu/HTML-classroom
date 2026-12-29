// 把 src/ 和 ../model/steam_engine.glb 打成 ../index.html（单文件，离线可用）
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const js = (await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'esm', write: false, legalComments: 'inline', absWorkingDir: at('.') })).outputFiles[0].text;
let h = readFileSync(at('src/page.html'), 'utf8');
for (const [k, v] of Object.entries({ CSS: readFileSync(at('src/style.css'), 'utf8'), GLB: readFileSync(at('../model/steam_engine.glb')).toString('base64'), JS: js.replaceAll('</script', '<\\/script') })) h = h.replace(`@@${k}@@`, () => v);
writeFileSync(at('../index.html'), h); console.log('index.html', (h.length / 1e6).toFixed(2), 'MB');
