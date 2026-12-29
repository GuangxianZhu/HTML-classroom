// 把 three.js、模型、内容全部打进一个 index.html。用法见 README
import { build } from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src);
const r = await build({ entryPoints:[path.join(src,'main.js')], bundle:true, minify:true, format:'iife', target:'es2020', write:false, legalComments:'inline', nodePaths:[path.join(process.cwd(),'node_modules')] });
const rd = p => fs.readFileSync(path.join(root,p));
const data = `window.ADAPTER={glb:"${rd('model/adapter.glb').toString('base64')}",routes:${rd('model/routes.json')},explode:${rd('src/explode.json')}}`;
const html = rd('src/template.html').toString()
  .replace('/*__DATA__*/', () => data).replace('/*__APP__*/', () => r.outputFiles[0].text.replace(/<\/script/g,'<\\/script'));
fs.writeFileSync(path.join(root,'index.html'), html);
console.log('index.html', (html.length/1e6).toFixed(2)+' MB');
