// 逐帧录首页动图 -> docs/previews/mint-tea.webp，顺便截 preview/web.jpg。依赖 playwright 和 ffmpeg
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const {chromium} = createRequire(import.meta.url)('playwright'), at = p => fileURLToPath(new URL(p, import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'mt-'));
const b = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), pg = await b.newPage({viewport: {width: 960, height: 600}});
await pg.goto(new URL('../index.html?still=1&warm=380', import.meta.url).href); await pg.waitForFunction('window.__ready', null, {timeout: 120000});
await pg.addStyleTag({content: '#bar,#hud,#toast{display:none!important}'});
const run = s => pg.evaluate(s => { const t = window.__tea; for (let i = 0; i < 5; i++) { t.ctl.update(); t.sim(s / 5); } t.draw(); t.labels(); }, s);
await run(.1); await pg.screenshot({path: at('../preview/web.jpg'), type: 'jpeg', quality: 86});
const FPS = 8, story = {18: 'S.ex=true', 36: 'setWire(true)', 46: 'S.ex=false', 58: 'setWire(false)'}; let n = 0;
for (let i = 0; i < 68; i++) { if (story[i]) await pg.evaluate(`void (window.__tea.${story[i]})`); await run(1 / FPS); await pg.screenshot({path: join(tmp, `f${String(n++).padStart(3, '0')}.png`)}); }
await b.close();
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', join(tmp, 'f%03d.png'), '-vf', 'scale=440:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '66', '-compression_level', '6', '-loop', '0', at('../../docs/previews/mint-tea.webp')]); rmSync(tmp, {recursive: true});
