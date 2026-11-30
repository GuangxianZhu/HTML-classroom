// 自检：模型里每个网格都有说明、章节引用的标注 / 机位 / 高亮都存在、页面上的数字算得对。
import { NodeIO } from '@gltf-transform/core';
import * as P from './src/parts.js';

let bad = 0;
const ok = (c, msg) => { if (!c) { bad++; console.log('FAIL', msg); } };

const doc = await new NodeIO().read('../blender/out/h200.glb');
const nodes = [];
const walk = (n) => { nodes.push(n); n.listChildren().forEach(walk); };
doc.getRoot().listScenes()[0].listChildren().forEach(walk);
const names = nodes.map((n) => n.getName());
const meshNames = nodes.filter((n) => n.getMesh()).map((n) => n.getName());
for (const n of meshNames) ok(P.partInfo(n), `零件没有说明：${n}`);
for (const g of Object.values(P.GROUP_NODES)) ok(names.includes(g), `缺爆炸组节点：${g}`);
const sect = nodes.filter((n) => n.getExtras().sect).map((n) => n.getName());
const cut = nodes.filter((n) => n.getExtras().cut).map((n) => n.getName());
ok(sect.length >= 40 && cut.length >= 35, `剖切件数量不对：sect ${sect.length} cut ${cut.length}`);
for (const c of cut) ok(sect.includes(c.replace(/__cut$/, '')), `剖切件没有原件：${c}`);

for (const c of P.CHAPTERS) {
  ok(P.VIEWS[c.state.view], `${c.id}: 机位 ${c.state.view} 不存在`);
  for (const l of c.state.labels) ok(P.LABELS[l], `${c.id}: 标注 ${l} 不存在`);
  for (const g of c.state.glow) ok(meshNames.some((n) => n.startsWith(g)), `${c.id}: 高亮 ${g} 匹配不到零件`);
  for (const k of Object.keys(c.state.ex)) ok(k in P.EXPLODE, `${c.id}: 爆炸组 ${k} 不存在`);
  if (c.lab) ok(P.LABS[c.lab], `${c.id}: 小实验 ${c.lab} 不存在`);
  ok(typeof c.html() === 'string' && c.html().length > 50, `${c.id}: 文案为空`);
}
for (const [k, L] of Object.entries(P.LABELS)) ok(P.GROUP_NODES[L.g], `标注 ${k} 的组 ${L.g} 不存在`);

const S = P.SPEC;
ok(S.busBits === S.stacks * 1024, '位宽应为 6 × 1024');
ok(Math.abs(P.perPinGbps() - 6.25) < 1e-9, `每根线速率 ${P.perPinGbps()}`);
ok(S.stacks * S.stackGB >= S.memGB, '6 颗容量应不小于标称可用容量');
ok(P.siliconMM2() === 1540, `硅片面积 ${P.siliconMM2()}`);
ok(Math.round(P.vrm(700).amps) === 875, 'VRM 电流');
ok(Math.abs(P.routeWidthMM(6144, 100) - 614.4) < 1e-9, 'PCB 布线宽度');
ok(P.dieTemp(700) < P.LABS.heat.limitC, '默认工况下芯片温度应低于降频线');

console.log(bad ? `${bad} 项不通过` : `全部通过（${meshNames.length} 个网格，${P.CHAPTERS.length} 章）`);
process.exit(bad ? 1 : 0);
