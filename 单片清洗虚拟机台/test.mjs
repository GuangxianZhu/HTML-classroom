// 自检：node test.mjs。查依据齐全、文案数字都来自 JSON、液体账平、正常流程全过、故意改错能抓到
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { simulate, derived, checks, fill, MEDS } from './src/core.js';
const rd = (f) => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'), js = (f) => JSON.parse(rd('spec/' + f));
const P = js('参数.json'), R = js('配方.json'), Q = js('要求.json'), KIND = ['资料', '通识', '推断', '假设'];
const sim = simulate(P, R), D = derived(sim), C = checks(sim);

// 1. 每个数字都有依据，标“资料”的都有出处
for (const [k, p] of Object.entries(P)) if (k[0] !== '_') { assert(KIND.includes(p.b), k + ' 没有依据'); if (p.b === '资料') assert(Q.sources[p.src], k + ' 标了资料却没有出处'); }
for (const s of R.steps) { for (const k of ['rpm', 'flow', 'sec']) assert(KIND.includes(s.b[k]), `${s.name} 的 ${k} 没有依据`); if (Object.values(s.b).includes('资料')) assert(s.src?.length, s.name + ' 没有出处'); (s.src || []).forEach((x) => assert(Q.sources[x], x)); }
assert(Q.items.length >= 25); Q.items.forEach((r, i) => { assert.equal(r.id, 'REQ-' + String(i + 1).padStart(3, '0')); assert(KIND.includes(r.b) && Q.groups[r.g] && r.why, r.id); (r.src || []).forEach((x) => assert(Q.sources[x], x)); assert(r.live ? C[r.id] : /^阶段 \d/.test(r.later), r.id + ' 没人盯'); if (r.b === '资料') assert(r.src?.length, r.id); });

// 2. 文案里的数字都从 JSON 来：去掉 {{…}} 和白名单之后，不许再有数字
const allow = /SC[12]|水洗 [12]|REQ-\d+|第 \d 章|阶段 \d|1 公里|前后 6 秒|断 1 秒|1 秒后|大约 \d 秒|\d+ 倍|<[^>]+>|&\w+;/g, words = [];
for (const s of R.steps) words.push(s.do, s.why, s.skip); for (const r of Q.items) words.push(r.req, r.why, r.name); for (const p of Object.values(P)) if (p.why) words.push(['sc1.temp', 'dhf.ratio', 'dhf.ref', 'water.nu', 'ipa.nu', 'water.gamma', 'ipa.gamma'].some((k) => P[k] === p) ? '' : p.why);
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

// 5. 打包的页面是不是最新的
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8'); assert(html.includes(JSON.stringify({ P, R, Q }).replace(/<\/script/gi, '<\\/script')), 'index.html 旧了，先跑 node build.mjs');
console.log(`PASS ${Q.items.length} 条要求（${Object.keys(C).length} 条现在就查），12 种改错都抓到，液体账差 ${(Math.abs(D.closed) / fed * 100).toExponential(1)}%`);
