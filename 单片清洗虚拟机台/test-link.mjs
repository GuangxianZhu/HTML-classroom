// 交接页的自检：node test-link.mjs [1|2]，不写就都跑；两份可以同时跑。1 是场景、数字、文案，2 重算矩阵
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { A, raw } from './link-spec.mjs';
import { runLink } from './src/link/run-link.js';
import { makeJudgeL } from './src/link/judge-link.js';
import { sweep, pack, cellJobs, facts, backSec } from './matrix-link.mjs';
const rd = (f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8'), { J } = raw, KIND = ['资料', '通识', '推断', '估算', '假设'], MX = JSON.parse(rd('src/link/矩阵.json')), part = process.argv[2], near = (a, b, d, s) => assert(Math.abs(a - b) <= d, `${s}：${a} 不在 ${b} ± ${d}`);
if (part !== '2') {
  // 1. 依据齐全，编号不重复，表里没有空格；文案里的数字都从参数来
  for (const [k, p] of Object.entries(J.P)) assert(KIND.includes(p.b) && p.name, k); assert.deepEqual(J.req.map((q) => q.id), J.req.map((_, i) => 'REQ-' + (201 + i)));
  const F = { ...MX.facts, need: 1 }, text = (w) => { for (const [, e, k] of w.matchAll(/\{\{(=?)([^}]+)\}\}/g)) assert(e ? k in F : J.P[k], '没有这个数：' + k); assert(!/\d/.test(w.replace(/\{\{[^}]+\}\}/g, '')), '写死的数字：' + w); };
  for (const q of J.req) { assert(KIND.includes(q.b), q.id); [q.name, q.req, q.why].forEach(text); } for (const e of J.events) { assert.deepEqual(Object.keys(e.act), Object.keys(J.places), e.id); Object.values(e.act).forEach((a) => assert(a === 'na' || J.acts[a], e.id + a)); text(e.w); text(e.why); } for (const s of Object.values(J.stages)) text(s.say); for (const f of Object.values(J.faults)) text(f.say);
  // 2. 程序、设备、裁判互不引用
  for (const [f, no] of [['carry.js', /import/], ['judge-link.js', /import/], ['hand.js', /carry|judge|control/]]) assert(!no.test(rd('src/link/' + f).split('\n').filter((l) => /^import/.test(l)).join()), f + ' 引用了不该引用的');
  // 3. 每个场景：结局和标红一条不多一条不少；网页上的短跑和跑完一整片，说法一样
  const seen = new Set(), rang = new Set(); for (const q of J.tests) { const o = { f: q.f, c: q.c, way: q.way, prev: q.prev, rpm: q.rpm, v: q.v }; for (const short of [false, true]) { const r = runLink(A, { ...o, short }); assert.equal(r.end, q.end, `${q.id} ${short}`); assert.deepEqual([...r.red].sort(), [...q.red].sort(), `${q.id} ${short}`); r.red.forEach((i) => seen.add(i)); Object.keys(r.alm).forEach((i) => rang.add(i)); assert(!q.f || r.hit !== null, q.id + ' 没坏成'); assert(r.rec.every((x) => x.ml >= 0 && Number.isFinite(x.ml))); } }
  const more = runLink(A, { v: 1.5, rpm: 20, short: true }); assert(more.spill > runLink(A, { short: true }).spill * 2, '又厚又快应该洒得多');
  // 4. 没有准备好，永远不开 IPA；等多久都不标红
  for (const prev of [30, 130, 170, 240]) { const r = runLink(A, { prev, short: true }); assert(!r.red.length && r.end === 'ok', `上一片 ${prev} 秒：${r.red}`); near(r.wetSec, MX.facts.normal, 1, '湿着的时间不该跟着等的时间变'); }
  // 5. 液膜按平时的转速约 20 mL；页面上说的就是这个
  { const r = runLink(A, { short: true }), m = Math.max(...r.rec.filter((q) => q.where === 'wet').map((q) => q.ml)); near(m, 20, 1, '摊好的液膜'); }
  // 6. 有两条要求，写对写错的程序都没碰到过。直接喂假状态，确认裁判会报：液体见底、停在半路没人知道
  const fake = (ml, any) => { const j = makeJudgeL(J.P), w = (ipa) => ({ base: 0, acid: 0, water: 0, org: 0, clamp: 0, rpm: 0, flow: { ipa, water: 0 } }), h = { s: { x: .6, e: 0, z: 1, W: { ml }, D: null, spill: 0 } }; for (let t = 0; t < 8; t += .05) j.see(t, { w: w(t < 1 ? .3 : 0), h, d: { door: 0, fin: 0 }, ml, where: 'hand', ready: true, free: false, alarmed: { any, stop: t > 1, lost: t > 1 } }, .05); return j.result(0).red; };
  assert.deepEqual(fake(15, true), []); assert.deepEqual(fake(1, true), ['REQ-202']); assert.deepEqual(fake(15, false), ['REQ-207']);
  const html = rd('交接.html'); assert(html.includes(JSON.stringify(J).replace(/<\/script/gi, '<\\/script')) && html.includes(JSON.stringify(MX.cells)), '交接.html 旧了，先跑 node build.mjs');
  const never = [...J.req.map((q) => q.id), 'REQ-111', 'REQ-112'].filter((i) => !seen.has(i)); console.log(`PASS 交接 1：${J.tests.length} 个场景符合预期，靠假状态才查到的要求：${never.join('、') || '没有'}；没响过的报警：${J.events.map((e) => e.alm).filter((k) => !rang.has(k)).join('、') || '没有'}`);
}
if (part !== '1') { const cells = await sweep([...cellJobs(), {}]), ok = cells.pop(); assert.deepEqual(pack(cells), MX.cells, '矩阵.json 旧了，先跑 node matrix-link.mjs'); assert.deepEqual(facts(ok, backSec()), MX.facts); assert(cells.every((c) => c.end !== 'bad')); console.log(`PASS 交接 2：${cells.length} 格，没有一格没守住`); }
