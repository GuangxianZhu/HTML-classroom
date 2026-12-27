// 小模型自检，不用浏览器：node test_train.mjs。从 viewer_src.html 里取 TRAIN 那段来跑，核对页面文案用到的数字。
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../viewer_src.html', import.meta.url), 'utf8').split('/*TRAIN-BEGIN*/')[1].split('/*TRAIN-END*/')[0];
const T = new Function(src + 'return TRAIN')(), H = T.run(20), bad = [];
const eq = (a, x, w) => { if (JSON.stringify(a) !== JSON.stringify(x)) bad.push(`${w}: ${JSON.stringify(a)} 应为 ${JSON.stringify(x)}`); };
const r = v => Math.round(v), r1 = v => +v.toFixed(1), good = n => r(H[n].p[0][0]);
eq(H[0].p[0].map(r), [19, 42, 23, 17], '第 0 遍 1 号 GPU');
eq(H[0].g.map(g => r(g[0])), [81, -21, 77, -26, 81, -23, 79, 81], '8 个建议');
eq(r1(H[0].mean[0]), 41.2, '平均');
eq([1, 5, 20].map(n => r1(H[n].shared[0])), [54.1, 60.7, 63.3], '练 1 / 5 / 20 遍后的旋钮');
eq([1, 5, 20].map(good), [32, 62, 82], '1 号猜“好”');
eq([0, 1, 5, 20].map(n => H[n].right), [1, 4, 5, 8], '猜对几题');
for (const h of H) for (const p of h.p) if (Math.abs(p.reduce((a, b) => a + b) - 100) > 1e-9) bad.push('百分比加起来不是 100');
if (new Set(T.qs.map(q => q.k)).size !== 8 || T.qs.some(q => !q.s.endsWith('＿'))) bad.push('题目重复或没有空格');
console.log(bad.length ? bad.join('\n') : '小模型的数字都对'); process.exit(bad.length ? 1 : 0);
