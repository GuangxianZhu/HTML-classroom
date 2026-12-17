import fs from 'node:fs'
import esbuild from 'esbuild'
let result = await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  legalComments: 'none',
  target: ['es2021'],
  charset: 'utf8',
})
let js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const thirdParty = ['three', 'three-bvh-csg', 'three-mesh-bvh', 'lucide']
  .map((n) => n + '\n' + fs.readFileSync('node_modules/' + n + '/LICENSE', 'utf8'))
  .join('\n')
const html = fs
  .readFileSync('src/shell.html', 'utf8')
  .replace('/*STYLE*/', () => fs.readFileSync('src/style.css', 'utf8'))
  .replace('/*APP*/', () => '/*\n' + thirdParty + '\n*/\n' + js)
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync('dist/index.html', html)
fs.writeFileSync('index.html', html)
console.log('Built ' + html.length)
