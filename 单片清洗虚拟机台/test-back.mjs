// 恢复页的自检：node test-back.mjs [1|2|3]，不写就都跑；三份可以分开同时跑。1 是场景、文案、慢慢变坏，2、3 各重算矩阵的一半
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { A, raw } from './back-spec.mjs';
import { runBack } from './src/back/run-back.js';
import { makeJudgeB } from './src/back/judge-back.js';
import { sweep, cellJobs, driftJobs, packD, WAITS, NS } from './matrix-back.mjs';
const rd = (f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8'), { B, S } = raw, P = A.P, KIND = ['资料', '通识', '推断', '估算', '假设'], MX = JSON.parse(rd('src/back/矩阵.json')), part = process.argv[2];
if (!part || part === '1') {
  // 1. 依据齐全，编号不重复；每道工序都有归宿，恢复表没有空格；文案里的数字都从参数来
  for (const [k, p] of Object.entries(B.P)) { assert(KIND.includes(p.b) && p.name, k); assert(!raw.P[k], k + ' 和湿洗的参数重名'); } assert.deepEqual(B.req.map((q) => q.id), B.req.map((_, i) => 'REQ-' + (301 + i))); assert.equal(new Set(B.tests.map((q) => q.id)).size, B.tests.length);
  assert.deepEqual(Object.values(B.places).flatMap((q) => q.rk).sort(), A.R.steps.map((s) => s.key).sort()); for (const w of [...Object.keys(B.places), 'lost', 'blank']) for (const k of ['wet', 'dry']) assert(B.ways[B.table[w]?.[k]], w + k); for (const k in B.table) assert(!/dhf|rinse2/.test(k) || (B.table[k].wet === 'out' && B.table[k].dry === 'out'), 'DHF 之后只许退出');
  const text = (w) => { for (const [, e, k] of w.matchAll(/\{\{(=?)([^}]+)\}\}/g)) assert(e ? MX.facts[k] != null : P[k], '没有这个数：' + k); }; for (const q of B.req) { assert(KIND.includes(q.b), q.id); assert(!/\d/.test((q.req + q.why).replace(/\{\{[^}]+\}\}/g, '').replace(/SC1/g, '')), q.id + ' 写死了数字'); text(q.req + q.why); } for (const d of Object.values(B.drift)) text(d.bad + d.chk); for (const p of Object.values(B.P)) text(p.why); for (const [, k] of rd('src/back/page.html').matchAll(/\{\{([^}]+)\}\}/g)) text(`{{${k}}}`);
  assert(P['back.wet'].v < MX.facts.dryMin, '“还湿着”的秒数，要比最快干掉的还短');
  // 2. 恢复程序、硬件、裁判互不引用；程序不知道哪里真的坏了
  for (const f of ['recover.js', 'gear.js', 'judge-back.js']) assert(!/^import/m.test(rd('src/back/' + f)), f); assert(!/truth|faults|plant/.test(rd('src/back/recover.js')), '恢复程序看到了不该看的');
  // 3. 每个场景：结局、路线、没守住的要求，一条不多一条不少；液体进没进别的罐
  const seen = new Set(); for (const q of B.tests) { const r = runBack(A, q, true); assert.deepEqual([r.end, r.plan?.way ?? null, r.red], [q.end, q.way, q.red], `${q.id} ${q.n}`); r.red.forEach((i) => seen.add(i)); assert(r.hit !== null && Math.max(...r.tank) < .01, q.id); }
  // 4. 网页上带记录的跑法，和省时间的跑法说法一样
  for (const q of B.tests.slice(0, 3)) { const a = runBack(A, q), b = runBack(A, q, true); assert.deepEqual([a.end, a.red, a.cost, a.dry, a.T], [b.end, b.red, b.cost, b.dry, b.T], q.id); assert(a.log.some((e) => e.text === '按复位')); const i = a.rec.findIndex((x) => x.I.X_RST), j = a.rec.findIndex((x) => x.I.X_GO); for (const x of a.rec.slice(i, j)) for (const y of ['Y_SC1', 'Y_DHF', 'Y_WTR', 'Y_IPA', 'A_RPM']) assert(!x.O[y], `${q.id} 复位以后动了 ${y}`); }
  // 5. 换个时刻坏，也守得住
  for (const [f, c, at] of [['emo', 'dhf', .1], ['pwr', 'rinse1', 14], ['hang', 'sc1tail', .4], ['air', 'ipa', 9]]) { const r = runBack(A, { f, c, at, wait: 40 }, true); assert(!r.red.length && r.plan, `${f} ${c} ${at}：${r.red}`); }
  // 6. 场景碰不到的几条，直接喂假状态，确认裁判会报
  const X = (o = {}) => ({ flow: { sc1: 0, water: 0, dhf: 0, ipa: 0, ...o.flow }, frac: { sc1: 0, water: 1, dhf: 0, ipa: 0 }, vol: 2, rpm: 0, base: 1, acid: 1, water: 1, org: 1, last: { sc1: 0, water: 0, dhf: 0, ipa: 0, dest: null } }), fake = (w, o) => { const j = makeJudgeB(P); j.see(0, X(), { ...w }, .05); j.see(.05, X(o), { ...w }, .05); return j; }, on = { flow: { water: 2 } };
  assert.deepEqual(fake({ stopped: true, go: true, run: true, cause: true }, on).result(false, [1]).red, ['REQ-302']); assert.deepEqual(fake({ stopped: true, go: true, run: true, cause: false }, on).result(true, []).red, ['REQ-306']); assert.deepEqual(fake({ stopped: true, go: true, run: true }, on).result(true, [1]).red, []); ['REQ-302', 'REQ-306'].forEach((i) => seen.add(i));
  // 7. 慢慢变坏：核对总是先于出事；没变坏的时候不误报
  const D = packD(await sweep(driftJobs(), 1)); assert.deepEqual(D, MX.drift, '矩阵.json 旧了，先跑 node matrix-back.mjs'); for (const k in D) { const f = D[k].findIndex((q) => q[2]), b = D[k].findIndex((q) => q[4]); assert(f > 0 && b > f, `${k}：第 ${NS[f]} 片发现，第 ${NS[b]} 片出事`); assert(D[k].slice(b).every((q) => q[4]) && D[k].slice(f).every((q) => q[2]), k); } seen.add('REQ-308');
  const html = rd('恢复.html'); assert(html.includes(JSON.stringify(B).replace(/<\/script/gi, '<\\/script')) && html.includes(JSON.stringify(MX.cells)), '恢复.html 旧了，先跑 node build.mjs'); assert.deepEqual(B.req.map((q) => q.id).filter((i) => !seen.has(i)), []);
  console.log(`PASS 恢复 1：${B.tests.length} 个场景符合预期，${B.req.length} 条要求都抓得到，四样慢慢变坏的都先发现`);
}
for (const n of ['2', '3']) if (!part || part === n) {
  const mine = S.cols.filter((_, i) => i % 2 === +n - 2).map((c) => c.k), jobs = cellJobs().filter((j) => mine.includes(j.c)), out = await sweep(jobs, 1); let tank = 0;
  jobs.forEach((j, i) => { const r = out[i], s = `${j.f} ${j.c} ${j.wait}`; assert.deepEqual([r.end, r.way, r.red], MX.cells[j.f][WAITS.indexOf(j.wait)][S.cols.findIndex((c) => c.k === j.c)], s + '：矩阵.json 旧了，先跑 node matrix-back.mjs'); assert(r.done && !['bad', 'again', 'no'].includes(r.end), s + ' ' + r.end + r.red); tank = Math.max(tank, ...r.tank); }); assert(tank < .01);
  console.log(`PASS 恢复 ${n}：${jobs.length} 格，没有一格破要求，两只罐最多进了 ${tank.toFixed(4)} mL 别的液体`);
}
