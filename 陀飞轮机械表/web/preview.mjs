// 逐帧录首页动图 -> docs/previews/tourbillon.webp。依赖 playwright 和 ffmpeg；页面没有实时跑，所以没显卡也不卡
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const {chromium} = createRequire(import.meta.url)('playwright'), at = p => fileURLToPath(new URL(p, import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'tb-'));
const b = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), pg = await b.newPage({viewport: {width: 960, height: 600}});
await pg.goto(new URL('../index.html?still=1', import.meta.url).href); await pg.waitForFunction('window.__ready'); await pg.waitForTimeout(6000);
await pg.addStyleTag({content: '#boot{display:none}#panel>*{opacity:0}'});
const FPS = 8, story = {10: "setMode('wire')", 24: "go('ex')", 44: "setMode('solid')", 60: "go('all')"}; let n = 0;
for (let i = 0; i < 76; i++) { if (story[i]) await pg.evaluate(`void window.__watch.${story[i]}`); await pg.evaluate(`window.__watch.run(${1 / FPS})`); await pg.screenshot({path: join(tmp, `f${String(n++).padStart(3, '0')}.png`)}); }
await b.close();
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', join(tmp, 'f%03d.png'), '-vf', 'scale=440:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '70', '-compression_level', '6', '-loop', '0', at('../../docs/previews/tourbillon.webp')]); rmSync(tmp, {recursive: true});
