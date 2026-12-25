// 模型按需载入。打包时每个 glb 压成一个 ../models/名字.js（gzip + base64，套成一段普通脚本），用到时才插一个 <script> 去取。
// 用脚本、不用 fetch：双击打开的网页（file://）不让 fetch 旁边的文件，插脚本可以。
// 离线合集会把这些脚本直接塞进网页，那时 window.__MODEL 里已经有了，不再去取。
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const got = {};
const script = (src) => new Promise((ok, bad) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => { s.remove(); bad(new Error(`没取到 ${src.split('?')[0]}，它要和网页放在一起`)); };
  document.head.append(s);
});
async function load(name) {
  const box = window.__MODEL || (window.__MODEL = {});
  if (!box[name]) await script(`models/${name}.js?v=${__MODEL_VER__[name]}`);
  const b64 = atob(box[name]()); delete box[name];
  const bytes = new Uint8Array(b64.length);
  for (let i = 0; i < b64.length; i++) bytes[i] = b64.charCodeAt(i);
  const buf = await unzip(bytes);
  if (name === 'susp') return buf;                          // 悬架是自己的格式，susp.js 里拆
  return new Promise((ok, bad) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, '', (g) => ok(g.scene), bad));
}
const unzip = (bytes) => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
/** 取一个模型，返回一份可以随便改的场景：节点是新的，几何体和材质几份共用。取失败了可以再点一次重试 */
export async function model(name) {
  if (!got[name]) got[name] = load(name).catch((e) => { delete got[name]; throw e; });
  const r = await got[name];
  return r.isObject3D ? r.clone(true) : r;
}
