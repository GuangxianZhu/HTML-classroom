// 自检：node test.mjs，约 15 秒；分成 node test.mjs 1 和 node test.mjs 2 可以同时跑。查依据齐全、文案数字都来自 JSON、液体账平、正常流程全过、故意改错能抓到
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { simulate, derived, checks, fill, MEDS } from './src/core.js';
import { runAction, runWafer, scoreWafer, CFG } from './src/run.js';
const rd = (f) => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'), js = (f) => JSON.parse(rd('spec/' + f));
const P = js('参数.json'), R = js('配方.json'), Q = js('要求.json'), TT = js('时序.json'), IO = js('点表.json'), V = js('场景.json'), KIND = ['资料', '通识', '推断', '假设'], PART = process.argv[2], A = PART !== '2', B = PART !== '1';
const sim = simulate(P, R), D = derived(sim), C = checks(sim);

// 1. 每个数字都有依据，标“资料”的都有出处
for (const [k, p] of Object.entries(P)) if (k[0] !== '_') { assert(KIND.includes(p.b), k + ' 没有依据'); if (p.b === '资料') assert(Q.sources[p.src], k + ' 标了资料却没有出处'); }
for (const s of R.steps) { for (const k of ['rpm', 'flow', 'sec']) assert(KIND.includes(s.b[k]), `${s.name} 的 ${k} 没有依据`); if (Object.values(s.b).includes('资料')) assert(s.src?.length, s.name + ' 没有出处'); (s.src || []).forEach((x) => assert(Q.sources[x], x)); }
assert(Q.items.length >= 25); Q.items.forEach((r, i) => { assert.equal(r.id, 'REQ-' + String(i + 1).padStart(3, '0')); assert(KIND.includes(r.b) && Q.groups[r.g] && r.why, r.id); (r.src || []).forEach((x) => assert(Q.sources[x], x)); assert(r.live ? C[r.id] : r.act || /^阶段 \d/.test(r.later), r.id + ' 没人盯'); if (r.b === '资料') assert(r.src?.length, r.id); });

// 2. 文案里的数字都从 JSON 来：去掉 {{…}} 和白名单之后，不许再有数字
const allow = /SC[12]|水洗 [12]|REQ-\d+|第 \d 章|阶段 \d|1 公里|前后 6 秒|断 1 秒|1 秒后|大约 \d 秒|\d+ 倍|<[^>]+>|&\w+;|\b0 (秒|mL)|\d 点输[出入]/g, words = [];
for (const s of R.steps) words.push(s.do, s.why, s.skip); for (const r of Q.items) words.push(r.req, r.why, r.name); for (const p of Object.values(P)) if (p.why) words.push(['sc1.temp', 'dhf.ratio', 'dhf.ref', 'water.nu', 'ipa.nu', 'water.gamma', 'ipa.gamma'].some((k) => P[k] === p) ? '' : p.why);
words.push(...TT.opts.flatMap((o) => o.pick.map((p) => p[1])), ...Object.values(TT.alarms).flatMap((k) => [k.name, k.when, k.do]), ...TT.layers.map((l) => l[1]), ...Object.values(V.faults).flatMap((k) => [k.name, k.say]), ...V.tests.flatMap((k) => [k.name, k.see]));
words.push(...rd('page.html').split('<main>')[1].split('</main>')[0].split('\n').map((l) => l.replace(/<h2>1|>[123] /g, '>')));
for (const w of words) { fill(w, sim, D); const left = w.replace(/\{\{[^}]+\}\}/g, '').replace(allow, ''); assert(!/\d/.test(left), '写死的数字：' + left.trim()); }

// 3. 液体账：喷出去的 = 各管收到的 + 蒸发 + 还在片上的，差不超过千分之一
const fed = MEDS.reduce((a, m) => a + sim.fed[m], 0); assert(Math.abs(D.closed) / fed < 1e-3); assert.equal(sim.S.filter((x) => x.out > 1e-3 && !x.dest).length, 0, '有液体没有去处');
// 改一处，跟着变
{ const p2 = structuredClone(P); p2['water.nu'].v = 2; assert(derived(simulate(p2, R)).need > D.need); }

// 4. 正常流程全过；故意改错，对应的那条要变红
for (const [k, c] of Object.entries(C)) assert(c.ok, k + ' ' + c.got);
const bad = (name, ids, f) => { const r = structuredClone(R), at = (k) => r.steps.find((s) => s.key === k); f(at, r); const c = checks(simulate(P, r)); for (const i of ids) assert(!c[i].ok, `${name}：${i} 没抓到（${c[i].got}）`); };
bad('水洗头段 0 秒', ['REQ-003', 'REQ-004'], (at) => { at('rinse1head').sec = at('rinse2head').sec = 0; });
bad('水洗头段还接着回收', ['REQ-001', 'REQ-005'], (at) => { at('sc1tail').drain = at('rinse1head').drain = 'rec'; });
bad('切阀和开水同时', ['REQ-005'], (at) => { at('sc1tail').drain = 'rec'; });
bad('DHF 没有头段', ['REQ-002'], (at) => { at('dhfhead').sec = 0; });
bad('DHF 来了才换环和排气', ['REQ-007'], (at) => { delete at('rinse1').end; });
bad('IPA 来了才换环和排气', ['REQ-008'], (at) => { delete at('rinse2').end; });
bad('水洗中间停 1 秒', ['REQ-009'], (at, r) => { const i = r.steps.indexOf(at('rinse1')); r.steps.splice(i, 0, { ...at('rinse1head'), key: 'pause', med: null, flow: 0, sec: 1 }); });
bad('酸碱之间只冲 5 秒', ['REQ-010'], (at) => { at('rinse1').sec = 5; });
bad('DHF 太短', ['REQ-012'], (at) => { at('dhf').sec = 5; });
bad('一上来就高速甩', ['REQ-018'], (at) => { at('dry1').rpm = 2000; });
bad('甩干太短', ['REQ-020'], (at) => { at('dry1').sec = 1; at('dry2').sec = 3; });
bad('SC1 头段太长', ['REQ-026'], (at) => { at('sc1head').sec = 10; });
{ const i = sim.steps.findIndex((s) => s.key === 'rinse1'), s = sim.steps[i]; assert(!sim.S.some((x) => x.step === i && x.t < s.prep && x.gap === 'acid'), '碱环换水环时路过了酸槽'); }

// 5. 第 4、5 章。三块互不引用：控制器和裁判什么都不引，虚拟设备只引液膜公式；控制器里不许出现故障和真实状态
const imp = (f) => [...rd(f).matchAll(/from '([^']+)'/g)].map((m) => m[1]).join();
assert.equal(imp('control/controller.js'), ''); assert.equal(imp('judge/judge.js'), ''); assert.equal(imp('plant/plant.js'), '../film.js'); assert(!/truth|fault|makePlant/.test(rd('control/controller.js')), '控制器偷看了真实状态');
{ const r = runAction(P, R), tags = (k) => IO.points.filter((p) => k.includes(p.k)).map((p) => p.tag).sort().join(); assert.equal(Object.keys(r.rec[0].O).sort().join(), tags(['DO', 'AO']), '输出和点表对不上'); assert.equal(Object.keys(r.rec[0].I).sort().join(), tags(['DI', 'AI']), '输入和点表对不上'); }
assert(V.tests.filter((s) => !s.whole).every((s, i) => +s.id.slice(4) === i + 1 && i < 16), '第 4 章的场景要排在 TST-016 之前');
// 每个场景：标红的要求、响的报警，和预期一条不多一条不少；液体账平
const done = new Set(), rung = new Set(), flat = (r) => assert(Math.abs(r.closed) <= 1e-3 * Math.max(1, r.fed), '液体账不平');
for (const [i, s] of V.tests.entries()) { assert.equal(s.id, 'TST-' + String(i + 1).padStart(3, '0')); const r = (s.whole ? runWafer : runAction)(P, R, s.cfg, s.fault), alm = Object.keys(r.alm).sort(); assert.deepEqual([r.J.red, alm], [s.red, s.alm], `${s.id} ${s.name}：标红 ${r.J.red}，报警 ${alm}`); flat(r); for (const k in r.J.req) if (r.J.req[k].ok) done.add(k); alm.forEach((k) => rung.add(k)); }
for (const q of Q.items) if (q.act) assert(done.has(q.id), q.id + ' 没有场景盯着'); for (const k in TT.alarms) assert(rung.has(k), k + ' 没有场景让它响');
// 阀卡住：水没开之前 SC1 一直在流，回收罐一滴水都没有，改道走的是酸排废
{ const r = runAction(P, R, {}, 'valveStuck'); assert(r.J.ml.rec < 1e-6 && r.J.ml.acid > 1); assert(r.rec.every((k) => k.x.flow.sc1 + k.x.flow.water > 0), '断流了'); assert(r.rec.every((k) => !(k.O.Y_WTR && k.x.gap === 'base')), '碱环还在接液就开了水'); }
// 改过道：借用的酸管冲干净了才换到水环。头段不加时，裁判要能抓到
{ const r = runAction(P, R, {}, 'valveStuck'); assert(r.J.req['REQ-028'].ok); const p2 = structuredClone(P); p2['rescue.flush'].v = 0; p2['pipe.vol'].v = 60; assert(runAction(p2, R, {}, 'valveStuck').J.red.includes('REQ-028')); }
if (B) {
// 整片：照要求做，能打分的全过、片子做完、罐里不进别的液体、每毫升都有去处；比理想流程只多出等回信的时间
{ const r = runWafer(P, R); assert(r.done); for (const s of r.sim.steps) assert(s.t0 !== null, '跳过了 ' + s.name); assert(r.end.tk.sc1.w < 1e-3 && r.end.tk.dhf.w < 1e-2); assert.equal(r.end.drips, 0); const wet = (s) => s.find((k) => k.key === 'unload').t0 - s.find((k) => k.key === 'sc1head').t0, over = wet(r.sim.steps) - wet(sim.steps); assert(over > 0 && over < 3, `比理想流程多 ${over} 秒`); for (const k in C) assert(r.J.req[k].ok, '程序跑整片没做到 ' + k);
  const seen = {}; for (const k of r.rec) { assert(!(k.O.Y_BSW && k.O.Y_BSN), '背面水和氮气同时开'); assert(k.x.eb + k.x.ea + k.x.eo > .999, '抽气断了'); assert(!((k.O.Y_SC1 || k.O.Y_DHF) && k.x.a1 < .999), '手臂没到位就开药液'); assert(!(k.O.Y_UCL && k.x.rpm > 1), '还在转就松爪'); for (const m of MEDS) if (k.x.flow[m]) seen[m] = 1; } assert.equal(Object.keys(seen).length, 4); }
// 控制程序不背着人写死场景：整片的每种故障，照要求写的程序都不许把别的液体收进罐，也不许断流
let wn = 0; for (const fault in V.faults) { const r = scoreWafer(P, R, {}, fault); wn++; assert(r.end.tk.sc1.w < 1e-3 && r.end.tk.dhf.w < 1e-2, fault + ' 罐里进了别的液体'); assert(!r.J.red.includes('REQ-009'), fault + ' 断流'); if (fault !== 'none' && fault !== 'valveSlow') assert(!r.done && Object.keys(r.alm).length, fault + ' 没有停下来'); }
console.log(`整片 ${wn} 种故障都停得住`);
}
// 全部组合扫一遍：照要求做的写法，哪种故障都不标红；水真进了回收，裁判一定标红
let combos = 0; const FA = Object.keys(V.faults).filter((k) => !V.faults[k].whole), pick = (k) => TT.opts.find((o) => o.key === k).pick.map((p) => p[0]);
if (A) for (const order of pick('order')) for (const off of pick('off')) for (const ring of pick('ring')) for (const head of [0, 1, 2, 5]) for (const fault of FA) {
  const r = runAction(P, R, { order, off, ring, head }, fault), ok = order === CFG.order && off === CFG.off && ring === CFG.ring && head >= 2; combos++; flat(r);
  if (ok) assert.equal(r.J.red.join(), '', `${fault} head ${head}`); assert.equal(r.J.ml.rec > .05, r.J.red.includes('REQ-001'), `${order} ${off} ${ring} ${head} ${fault}：进水 ${r.J.ml.rec}`);
  if (order === 'gate') assert(r.J.ml.rec < 1e-6, '看到位才开水，却还是进了水');
}

// 6. 打包的页面是不是最新的
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8'); assert(html.includes(JSON.stringify({ P, R, Q, T: TT, IO, V }).replace(/<\/script/gi, '<\\/script')), 'index.html 旧了，先跑 node build.mjs');
console.log(`PASS ${Q.items.length} 条要求（${Object.keys(C).length} 条现在就查），12 种改错都抓到，${V.tests.length} 个场景全部符合预期，${combos} 种组合没有漏报，液体账差 ${(Math.abs(D.closed) / fed * 100).toExponential(1)}%`);
