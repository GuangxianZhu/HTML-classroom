// node build.mjs：把每章打成离线单文件 ../chapters/NN.html，再生成目录页 ../index.html
import {build} from 'esbuild';
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CHAPTERS, PARTS, TITLE, SUB, file} from './src/book.js';
const at = p => fileURLToPath(new URL(p, import.meta.url)), txt = p => readFileSync(at(p), 'utf8');
const b64 = p => readFileSync(at(p)).toString('base64');
const face = (fam, w, f) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64('src/fonts/' + f)}) format("woff2")}`;
const FONTS = face('B612', 700, 'b612-latin-700-normal.woff2') + face('B612', 400, 'b612-latin-400-normal.woff2') + face('B612 Mono', 400, 'b612-mono-latin-400-normal.woff2');
const css = FONTS + txt('src/style.css');
const js = async e => (await build({entryPoints: [at(e)], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none', absWorkingDir: at('.'), loader: {'.webp': 'dataurl', '.glb': 'binary'}})).outputFiles[0].text.replaceAll('</script', '<\\/script');
const doc = (title, body, code) => `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="light dark">
<title>${title}</title>
<style>${css}</style></head>
<body>${body}
<script>${code}</script>
</body></html>
`;
const SECS = [['s1', '出事了'], ['s2', '看懂它'], ['s3', '口诀'], ['s4', '跟着做'], ['s5', '换到工厂里'], ['s6', '三道题'], ['s7', '带走一张卡']];
const only = process.argv[2];
// 目录页的封面小图：src/pic/NN.webp 有哪张用哪张
{ const p = CHAPTERS.map(c => [c.n, String(c.n).padStart(2, '0')]).filter(([, s]) => existsSync(at(`src/pic/${s}.webp`))); writeFileSync(at('src/pics.js'), p.map(([, s]) => `import p${s} from './pic/${s}.webp';`).join('\n') + `\nexport default {${p.map(([n, s]) => `${n}: p${s}`).join(', ')}}; // build.mjs 自动生成\n`); }
mkdirSync(at('../chapters'), {recursive: true});
const ready = CHAPTERS.filter(c => c.ready);
for (const c of ready) {
  const id = String(c.n).padStart(2, '0'); if (only && only !== id) continue;
  const part = PARTS.find(p => p.id === c.part), i = ready.indexOf(c), prev = ready[i - 1], next = ready[i + 1];
  // 正文里的 <!--SEC s1--> 换成铭牌标题
  let inner = txt(`src/ch${id}/page.html`).replace(/<!--SEC (s\d)(?: (.*?))?-->/g, (_, s, t) => {
    const k = SECS.findIndex(x => x[0] === s);
    return `<header class="plate"><span class="no">${c.n}-${k + 1}</span><span class="nm">${SECS[k][1]}</span></header>${t ? `<h2>${t}</h2>` : ''}`;
  });
  const body = `<nav class="bar" aria-label="本章进度"><a class="home" href="../index.html">目录</a><span class="who">第 ${c.n} 章 · ${c.who}</span><span class="lamps">${SECS.map(([s, n]) => `<a href="#${s}" data-s="${s}" aria-label="${n}" title="${n}"><i></i></a>`).join('')}</span></nav>
<main class="book" data-ch="${id}">
${inner}
<nav class="turn">${prev ? `<a href="${file(prev.n)}"><small>第 ${prev.n} 章</small>${prev.q}</a>` : '<span></span>'}${next ? `<a class="nx" href="${file(next.n)}"><small>第 ${next.n} 章</small>${next.q}</a>` : `<a class="nx" href="../index.html"><small>回到</small>目录</a>`}</nav>
</main>`;
  const h = doc(`${c.q}　${TITLE} 第 ${c.n} 章`, body, await js(`src/ch${id}/main.js`));
  writeFileSync(at(`../chapters/${file(c.n)}`), h); console.log(file(c.n), (h.length / 1e6).toFixed(2), 'MB');
}
if (!only || only === 'index') {
  const h = doc(`${TITLE}：${SUB}`, txt('src/index.html'), await js('src/index.js'));
  writeFileSync(at('../index.html'), h); console.log('index.html', (h.length / 1e6).toFixed(2), 'MB');
}
