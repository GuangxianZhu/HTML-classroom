// 仓库里现成的教学车（汽车模拟器）：解压、还原成米、按转轴重新挂好。车头朝 -z，驾驶位在 -x
import {THREE, V3, P, M} from './parts3.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export const PIV = {Wheel_FL: [-.77, .32, -1.4], Wheel_FR: [.77, .32, -1.4], Wheel_RL: [-.77, .32, 1.4], Wheel_RR: [.77, .32, 1.4], SteeringWheel: [-.37, .93, -.59], H_GenShaft: [0, .5, -1.5], H_MotShaft: [0, .5, -1.5], H_Flywheel: [0, .41, -1.56], H_InputShaft: [0, .41, -1.56], H_Eng_Crank: [0, .41, -1.56], H_OdGear: [0, .41, -1.56], H_ClutchInner: [0, .41, -1.56], H_ClutchOuter: [0, .41, -1.56], H_Counter: [0, .44, -1.43], H_Diff: [0, .34, -1.39], H_ShaftL: [0, .34, -1.39], H_ShaftR: [0, .34, -1.39]};
export async function loadCar(bytes, {paint = '#8f2a22'} = {}) {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); const g = await l.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''), G = new THREE.Group(), N = {}, mats = {}; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return; let q = o, name = ''; while (q && q !== g.scene) { if (PIV[q.name] || /^[A-Z]\w*_|^[A-Z][a-z]+/.test(q.name)) name = q.name; q = q.parent; } name = name.replace(/_\d+$/, m => N[name.replace(/_\d+$/, '')] ? '' : m);
    const src = o.geometry, geo = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = src.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize), c = ['getX', 'getY', 'getZ']; for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a[c[j]](i); geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } geo.setIndex(src.index); geo.applyMatrix4(o.matrixWorld);
    let m = o.material; const mn = m.name; if (!mats[mn]) { if (mn === 'Paint') m = P(paint, {name: mn, roughness: .3, metalness: .25, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide}); else if (/^Glass/.test(mn)) m = new THREE.MeshPhysicalMaterial({name: mn, color: '#9fb8be', roughness: .04, transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide}); else { m = m.clone(); m.name = mn; } mats[mn] = m; } m = mats[mn];
    const mesh = new THREE.Mesh(geo, m); mesh.castShadow = !/^Glass/.test(mn); mesh.receiveShadow = true; if (!N[name]) { const h = new THREE.Group(); h.name = name; const pv = PIV[name]; if (pv) h.position.set(...pv); N[name] = h; G.add(h); } const pv = PIV[name]; if (pv) geo.translate(-pv[0], -pv[1], -pv[2]); N[name].add(mesh);
  }); return {G, N, mats};
}
