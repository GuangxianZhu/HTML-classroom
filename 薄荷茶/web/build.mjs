// src/ + assets/（Blender 导出）打成 ../index.html，单文件，离线可用
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const at = p => fileURLToPath(new URL(p, import.meta.url)), b64 = f => readFileSync(at('assets/' + f)).toString('base64'), txt = f => readFileSync(at(f), 'utf8');
const IMG = Object.fromEntries(['leaf_color', 'leaf_trans', 'leaf_normal', 'cloth', 'slab', 'table'].map(n => [n, 'data:image/jpeg;base64,' + b64(n + '.jpg')]));
const contents = `export const GEO=${txt('assets/geo.json')};export const BAKE=${txt('assets/bake.json')};export const BIN="${b64('geo.mesh')}";export const IMG=${JSON.stringify(IMG)};`;
const assets = {name: 'assets', setup(b) { b.onResolve({filter: /\/assets\.js$/}, () => ({path: 'assets', namespace: 'mem'})); b.onLoad({filter: /./, namespace: 'mem'}, () => ({contents})); }};
const js = (await build({entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'esm', charset: 'utf8', write: false, absWorkingDir: at('.'), plugins: [assets]})).outputFiles[0].text;
const h = txt('src/page.html').replace('<script>__APP__</script>', () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script>');
writeFileSync(at('../index.html'), h); console.log('index.html', (h.length / 1e6).toFixed(2), 'MB');
