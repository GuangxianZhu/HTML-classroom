import {build} from 'esbuild'
import fs from 'node:fs'
import zlib from 'node:zlib'
// 模型先 gzip 再内嵌，网页里用 DecompressionStream 还原（model.js）
const glbGzip={name:'glb-gzip',setup(b){b.onLoad({filter:/\.glb$/},a=>({contents:zlib.gzipSync(fs.readFileSync(a.path),{level:9}),loader:'binary'}))}}
const res = await build({entryPoints:['main.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2020',plugins:[glbGzip],legalComments:'none'})
const js = res.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const license = fs.readFileSync('node_modules/three/LICENSE','utf8')
const css=fs.readFileSync('lab.css','utf8')
const html = fs.readFileSync('page.html','utf8').replace('</style>',()=>css+'</style>').replace('<!--BUNDLE-->',()=>`<!-- three.js\n${license} -->\n<script>${js}</script>`)
fs.writeFileSync('../index.html',html)
console.log('index.html', (Buffer.byteLength(html)/1e6).toFixed(2),'MB')
