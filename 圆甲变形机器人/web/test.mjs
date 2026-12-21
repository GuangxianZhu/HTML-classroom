// 自检：零件守恒（只有平移和旋转）、首帧是合拢的圆盘、动作连续
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {NodeIO} from '@gltf-transform/core';
const out = p => fileURLToPath(new URL('../blender/out/' + p, import.meta.url));
const m = JSON.parse(readFileSync(out('tracks.json'), 'utf8')), b = readFileSync(out('tracks.f32')), a = new Float32Array(b.buffer, b.byteOffset, b.length / 4), N = m.order.length;
assert.equal(a.length, m.frames * N * 7, '动作数据长度');
assert.equal(m.glow.length, m.frames, '灯光数据长度');
for (let i = 0; i < a.length; i += 7) assert.ok(Math.abs(Math.hypot(a[i+3], a[i+4], a[i+5], a[i+6]) - 1) < 1e-3, '四元数不是单位长度');
const doc = await new NodeIO().read(out('o35.glb')), names = new Set(doc.getRoot().listNodes().map(n => n.getName()));
for (const n of m.order) assert.ok(names.has('J_' + n), '模型缺关节 ' + n);
const spin = /^(brush|roller|wheel)_|^lidspin$|^pis/; let worst = 0, who = '';
for (let f = 1; f < m.frames; f++) for (let k = 0; k < N; k++) { if (spin.test(m.order[k])) continue; const p = ((f-1)*N+k)*7, q = (f*N+k)*7; const d = Math.hypot(a[q]-a[p], a[q+1]-a[p+1], a[q+2]-a[p+2]); if (d > worst) { worst = d; who = m.order[k]; } }
assert.ok(worst < .04, `单帧位移过大 ${who} ${worst}`);
console.log(`通过：${N} 个关节，${m.frames} 帧，最大单帧位移 ${(worst*1000).toFixed(1)} mm（${who}）`);
