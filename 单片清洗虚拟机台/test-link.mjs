// 交接页的自检：node test-link.mjs [1|2|3|4]，不写就都跑；可以同时跑。1 是场景、数字、文案，2 重算故障矩阵，3 重算断线矩阵，4 是断线的时刻错开扫一遍
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { A, raw } from './link-spec.mjs';
import { runLink } from './src/link/run-link.js';
import { makeJudgeL } from './src/link/judge-link.js';
import { makeWires, wiresOf } from './src/link/wires.js';
import { sweep, pack, packLines, packTwice, cellJobs, lineJobs, twiceJobs, facts, backSec } from './matrix-link.mjs';
const rd = (f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8'), { J } = raw, KIND = ['资料', '通识', '推断', '估算', '假设'], MX = JSON.parse(rd('src/link/矩阵.json')), part = process.argv[2], near = (a, b, d, s) => assert(Math.abs(a - b) <= d, `${s}：${a} 不在 ${b} ± ${d}`);
if (!part || part === '1') {
  // 1. 依据齐全，编号不重复，表里没有空格；文案里的数字都从参数来
  for (const [k, p] of Object.entries(J.P)) assert(KIND.includes(p.b) && p.name, k); assert.deepEqual(J.req.map((q) => q.id), J.req.map((_, i) => 'REQ-' + (201 + i)));
  const F = { ...MX.facts, need: 1 }, text = (w) => { for (const [, e, k] of w.matchAll(/\{\{(=?)([^}]+)\}\}/g)) assert(e ? k in F : J.P[k], '没有这个数：' + k); assert(!/\d/.test(w.replace(/\{\{[^}]+\}\}/g, '')), '写死的数字：' + w); };
  for (const q of J.req) { assert(KIND.includes(q.b), q.id); [q.name, q.req, q.why].forEach(text); } for (const e of J.events) { assert.deepEqual(Object.keys(e.act), Object.keys(J.places), e.id); Object.values(e.act).forEach((a) => assert(a === 'na' || J.acts[a], e.id + a)); text(e.w); text(e.why); if (e.id !== 'noGrip') assert.equal(e.act.ipa, e.act.puddle, e.id + '：线上分不清换 IPA 和摊液膜，两格要一样'); } for (const e of J.local) [e.n, e.w, e.do].forEach(text); assert.equal(new Set([...J.events, ...J.local].map((e) => e.alm)).size, J.events.length + J.local.length); for (const s of Object.values(J.stages)) text(s.say); for (const f of Object.values(J.faults)) text(f.say);
  // 2. 程序、设备、裁判互不引用
  for (const [f, no] of [['carry.js', /import/], ['ends.js', /import/], ['wires.js', /import/], ['judge-link.js', /import/], ['hand.js', /carry|judge|control/]]) assert(!no.test(rd('src/link/' + f).split('\n').filter((l) => /^import/.test(l)).join()), f + ' 引用了不该引用的');
  // 3. 每个场景：结局和标红一条不多一条不少；网页上的短跑和跑完一整片，说法一样
  const seen = new Set(), rang = new Set(); for (const q of J.tests) { const o = { f: q.f, c: q.c, way: q.way, prev: q.prev, rpm: q.rpm, v: q.v, cut: q.cut, cc: q.cc }; for (const short of [false, true]) { const r = runLink(A, { ...o, short }); assert.equal(r.end, q.end, `${q.id} ${short}`); assert.deepEqual([...r.red].sort(), [...q.red].sort(), `${q.id} ${short}`); r.red.forEach((i) => seen.add(i)); Object.keys(r.alm).forEach((i) => rang.add(i)); assert(!q.f || r.hit !== null, q.id + ' 没坏成'); assert(!q.cut || r.cutAt !== null, q.id + ' 没断成'); assert(r.rec.every((x) => x.ml >= 0 && Number.isFinite(x.ml))); } }
  const more = runLink(A, { v: 1.5, rpm: 20, short: true }); assert(more.spill > runLink(A, { short: true }).spill * 2, '又厚又快应该洒得多');
  // 4. 没有准备好，永远不开 IPA；等多久都不标红
  for (const prev of [30, 130, 170, 240]) { const r = runLink(A, { prev, short: true }); assert(!r.red.length && r.end === 'ok', `上一片 ${prev} 秒：${r.red}`); near(r.wetSec, MX.facts.normal, 1, '湿着的时间不该跟着等的时间变'); }
  // 线这一层：断了，收的一头当成没电；反着发的，没电就是“是”；没断的，意思原样到
  { const w = makeWires(J.sigs), all = Object.fromEntries(J.sigs.map((s) => [s.tag, 1])), none = Object.fromEntries(J.sigs.map((s) => [s.tag, 0])), W = wiresOf(J.sigs); assert.equal(W.length, 20); for (const { tag, to } of W) { assert.equal(w.pass(all, true)[to][tag], true); assert.equal(w.pass(none, true)[to][tag], false); } for (const x of W) w.cut(x.w); for (const say of [all, none]) for (const { tag, to, inv } of W) assert.equal(w.pass(say, true)[to][tag], inv, tag); assert.equal(makeWires(J.sigs).pass(none, false).wet.L_HND, true, '断电也要当手还在'); }
  // 5. 液膜按平时的转速约 20 mL；页面上说的就是这个
  { const r = runLink(A, { short: true }), m = Math.max(...r.rec.filter((q) => q.where === 'wet').map((q) => q.ml)); near(m, 20, 1, '摊好的液膜'); }
  // 6. 有两条要求，写对写错的程序都没碰到过。直接喂假状态，确认裁判会报：液体见底、停在半路没人知道
  const fake = (ml, any) => { const j = makeJudgeL(J.P), w = (ipa) => ({ base: 0, acid: 0, water: 0, org: 0, clamp: 0, rpm: 0, flow: { ipa, water: 0 } }), h = { s: { x: .6, e: 0, z: 1, W: { ml }, D: null, spill: 0 } }; for (let t = 0; t < 8; t += .05) j.see(t, { w: w(t < 1 ? .3 : 0), h, d: { door: 0, fin: 0 }, ml, where: 'hand', ready: true, free: false, alarmed: { any, stop: t > 1, lost: t > 1 } }, .05); return j.result(0).red; };
  assert.deepEqual(fake(15, true), []); assert.deepEqual(fake(1, true), ['REQ-202']); assert.deepEqual(fake(15, false), ['REQ-207']);
  const html = rd('交接.html'); assert(html.includes(JSON.stringify(J).replace(/<\/script/gi, '<\\/script')) && html.includes(JSON.stringify(MX.cells)), '交接.html 旧了，先跑 node build.mjs');
  const never = [...J.req.map((q) => q.id), 'REQ-111', 'REQ-112'].filter((i) => !seen.has(i)); console.log(`PASS 交接 1：${J.tests.length} 个场景符合预期，靠假状态才查到的要求：${never.join('、') || '没有'}；没响过的报警：${[...J.events, ...J.local].map((e) => e.alm).filter((k) => !rang.has(k)).join('、') || '没有'}`);
}
if (!part || part === '2') { const cells = await sweep([...cellJobs(), {}]), ok = cells.pop(); assert.deepEqual(pack(cells), MX.cells, '矩阵.json 旧了，先跑 node matrix-link.mjs'); assert.deepEqual(facts(ok, backSec()), MX.facts); assert(cells.every((c) => c.end !== 'bad')); console.log(`PASS 交接 2：${cells.length} 格，没有一格没守住`); }
if (!part || part === '3') {
  const n = lineJobs().length, all = await sweep([...lineJobs(), ...twiceJobs()]), cells = all.slice(0, n), W = wiresOf(J.sigs); assert.deepEqual(packLines(cells), MX.lines, '矩阵.json 旧了，先跑 node matrix-link.mjs'); assert.deepEqual(packTwice(all.slice(n)), MX.twice);
  // 断一根线，片子不能出事；反着发的，断在水洗时就要响
  assert(cells.every((c) => /^(ok|mark|wet)$/.test(c.end) && !c.red.length)); assert(cells.every((c) => c.end !== 'wet' || c.alm.length), '停在水里却没人知道'); for (const w of W) if (w.inv) assert(MX.lines[w.w][0][1].length, w.w + ' 反着发，断了却没响'); for (const r of MX.twice) assert(/^(ok|mark|wet)$/.test(r[1][0]) && !r[1][2].length);
  assert.deepEqual(W.filter((w) => MX.lines[w.w].every((c) => !c[1].length)).map((w) => w.w), ['L_BACK:wet', 'W_SOK:rob', 'D_EJ:dry'], '断了没人知道的线变了，页面的说法要跟着改'); assert.deepEqual(J.twice.filter((_, i) => MX.twice[i][0][0] === 'bad').map((q) => q.cut), ['L_HND:wet', 'L_WET:wet'], '非反着发不可的线变了，页面的说法要跟着改');
  console.log(`PASS 交接 3：断线 ${cells.length} 格，片子都没事；先断线再出事 ${MX.twice.length} 组，反着发的全部守住`);
}
if (!part || part === '4') {
  // 矩阵每段只断一个时刻，这里从第二次水洗开始，隔几秒断一次，各根错开；干燥腔报警也这样扫
  const jobs = [...wiresOf(J.sigs).flatMap((w, i) => Array.from({ length: 6 }, (_, k) => ({ cut: w.w, cc: 'any', at: 20 + k * 7 + i % 7 }))), ...Array.from({ length: 14 }, (_, k) => ({ f: 'dryAlm', c: 'any', at: 22 + k * 3 }))].map((o) => ({ ...o, short: true })), r = await sweep(jobs), bad = jobs.filter((_, i) => !/^(ok|mark|wet)$/.test(r[i].end) || r[i].red.length); assert.deepEqual(bad, []); console.log(`PASS 交接 4：${jobs.length} 个时刻，片子都没事`);
}
