// 干燥恢复页的自检：node test-backdry.mjs [1|2|3]，不写就都跑；三份可以分开同时跑，各约半分钟。1 是场景、文案、慢慢变坏，2、3 各重算矩阵的一半
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { A, raw, facts } from './backdry-spec.mjs';
import { runBackDry } from './src/back/run-backdry.js';
import { makeJudgeBD } from './src/back/judge-backdry.js';
import { sweep, cellJobs, driftJobs, packD, WAITS, NS } from './matrix-backdry.mjs';
const rd = (f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8'), { B, S } = raw, P = A.P, KIND = ['资料', '通识', '推断', '估算', '假设'], MX = JSON.parse(rd('src/back/干燥矩阵.json')), part = process.argv[2], strip = ({ f, c, wait, prog, nofix }) => ({ f, c, wait, prog, nofix });
if (!part || part === '1') {
  // 1. 依据齐全，编号不重复；每一步都有归宿，恢复表没有空格；文案里的数字都从参数来
  for (const [k, p] of Object.entries(B.P)) { assert(KIND.includes(p.b) && p.name && p.why, k); assert(!raw.P[k], k + ' 和干燥的参数重名'); } assert.deepEqual(B.req.map((q) => q.id), B.req.map((_, i) => 'REQ-' + (401 + i))); assert.equal(new Set(B.tests.map((q) => q.id)).size, B.tests.length);
  assert.deepEqual(Object.values(B.places).flatMap((q) => q.rk).sort(), A.R.steps.map((s) => s.key).sort()); for (const w of [...Object.keys(B.places), 'lost', 'blank']) for (const k of ['kept', 'gone']) assert(B.ways[B.table[w]?.[k]], w + k); assert(['kept', 'gone'].every((k) => B.table.lost[k] === 'hand'), '漏过的不许再加压'); for (const f in B.faults) assert(f === 'hang' || S.faults[f], f);
  assert.deepEqual(MX.facts, facts, '干燥矩阵.json 旧了'); const text = (w) => { for (const [, e, k] of w.matchAll(/\{\{(=?)([^}]+)\}\}/g)) assert(e ? facts[k] != null : P[k], '没有这个数：' + k); }; for (const q of B.req) { assert(KIND.includes(q.b), q.id); assert(!/\d/.test((q.name + q.req + q.why).replace(/\{\{[^}]+\}\}/g, '').replace(/80 ℃/g, '')), q.id + ' 写死了数字'); text(q.name + q.req + q.why); } for (const q of [...B.tests.map((x) => x.see), ...Object.values(B.table).map((x) => x.why), ...Object.values(B.drift).map((d) => d.bad + d.chk), ...Object.values(B.P).map((p) => p.why), rd('src/back/page-dry.html')]) text(q);
  assert(P['back.tray'].v < facts.tray, '热托盘上“还来得及”的秒数，要比真的来不及短'); assert(P['back.mix'].v > facts.pcm + 1, '分层线要留 1 MPa');
  // 2. 恢复程序、裁判互不引用；程序不知道哪里真的坏了
  for (const f of ['recover-dry.js', 'gear.js', 'judge-backdry.js']) assert(!/^import/m.test(rd('src/back/' + f)), f); assert(!/truth|faults|plant|wafer/.test(rd('src/back/recover-dry.js')), '恢复程序看到了不该看的');
  // 3. 每个场景：结局、路线、没守住的要求，一条不多一条不少。带记录的跑法和省时间的跑法说法一样，两本账都平
  const seen = new Set(); B.tests.forEach((q, i) => { const r = runBackDry(A, strip(q), i > 3); assert.deepEqual([r.end, r.plan?.way ?? null, r.red], [q.end, q.way, q.red], `${q.id} ${q.n}`); r.red.forEach((k) => seen.add(k)); assert(r.hit !== null && !r.over, q.id); if (i > 3) return; const b = runBackDry(A, strip(q), true); assert.deepEqual([r.end, r.red, r.cost, r.low, r.T], [b.end, b.red, b.cost, b.low, b.T], q.id);
    const a = Math.round(r.rst * 10) + 1, z = Math.round(r.go * 10); assert(z > a); for (const x of r.rec.slice(a, z)) assert(x.x.fin < 1e-6 && x.x.pin === r.rec[a].x.pin && x.x.door === r.rec[a].x.door, `${q.id} 复位以后动了`); });
  // 4. 换个时刻坏，也守得住；回温要等：断电久了，按完复位过一会儿才能恢复
  for (const [f, c, at] of [['power', 'fast', 1], ['air', 'soak', 9], ['hang', 'slow', 28], ['power', 'open', 3.2]]) { const r = runBackDry(A, { f, c, at, wait: 40 }, true); assert(!r.red.length && r.plan, `${f} ${c} ${at}：${r.red}`); } { const r = runBackDry(A, { f: 'power', c: 'down1', wait: 600 }, true); assert(r.go - r.rst > 20, '没有等回温'); }
  // 5. 场景碰不到的几条，直接喂假状态，确认裁判会报
  const X = (o = {}) => ({ fin: 0, door: 1, pin: 1, p: 16, pc: 12, wl: 0, liq: 0, zbp: 0, ex: 0, ...o }), fake = (w, o, log = [1]) => { const j = makeJudgeBD(P); j.see(0, X(), w, .05); j.see(.05, X(o), w, .05); return j.result(true, null, log).red; }, W = { stopped: true, go: true, run: true, way: 'flow' };
  assert.deepEqual(fake({ ...W, cause: true }, { fin: .01 }), ['REQ-402']); assert.deepEqual(fake(W, { fin: .01 }, []), ['REQ-406']); assert.deepEqual(fake(W, { fin: .01 }), []); ['REQ-402', 'REQ-406'].forEach((i) => seen.add(i));
  // 6. 慢慢变坏：核对总是先于出事；没变坏的时候不误报
  const D = packD(await sweep(driftJobs(), 1)); assert.deepEqual(D, MX.drift, '干燥矩阵.json 旧了，先跑 node matrix-backdry.mjs'); for (const k in D) { const f = D[k].findIndex((q) => q[2]), b = D[k].findIndex((q) => q[4]); assert(f > 0 && b > f, `${k}：第 ${NS[f]} 片发现，第 ${NS[b]} 片出事`); assert(D[k].slice(b).every((q) => q[4]) && D[k].slice(f).every((q) => q[2]), k); } seen.add('REQ-409');
  const html = rd('干燥恢复.html'); assert(html.includes(JSON.stringify(B).replace(/<\/script/gi, '<\\/script')) && html.includes(JSON.stringify(MX.cells)), '干燥恢复.html 旧了，先跑 node build.mjs'); assert.deepEqual(B.req.map((q) => q.id).filter((i) => !seen.has(i)), []);
  console.log(`PASS 干燥恢复 1：${B.tests.length} 个场景符合预期，${B.req.length} 条要求都抓得到，四样慢慢变坏的都先发现`);
}
for (const n of ['2', '3']) if (!part || part === n) {
  const jobs = cellJobs().filter((_, i) => i % 2 === +n - 2), out = await sweep(jobs, 1);
  jobs.forEach((j, i) => { const r = out[i], s = `${j.f} ${j.c} ${j.wait}`; assert.deepEqual([r.end, r.way, r.red, +r.good], MX.cells[j.f][WAITS.indexOf(j.wait)][S.cols.findIndex((c) => c.k === j.c)], s + '：干燥矩阵.json 旧了，先跑 node matrix-backdry.mjs'); assert(!r.over && r.hit !== null && !['bad', 'again', 'no'].includes(r.end), s + ' ' + r.end + r.red); assert(r.good || !['full', 'ok'].includes(r.end), s + ' 可疑的片子当成好的放走了'); });
  console.log(`PASS 干燥恢复 ${n}：${jobs.length} 格，没有一格破要求，可疑的片子一片也没混进“做完”`);
}
