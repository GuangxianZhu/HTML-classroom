// 干燥页的自检：node test-dry.mjs，几秒钟。查依据齐全、文案数字都来自 JSON、克数和物性对得上、照规划做全过、九种做法各标红哪几条
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { table, run, checks, defaults, derived, fill, mol, DT } from './src/dry/model.js';
const rd = (f) => fs.readFileSync(new URL('./src/dry/' + f, import.meta.url), 'utf8'), js = (f) => JSON.parse(rd('spec/' + f)), KIND = ['资料', '通识', '推断', '估算', '假设'];
const P = js('参数.json'), R = js('配方.json'), Q = js('要求.json'), TB = js('物性.json'), tb = table(TB), set0 = defaults(R), near = (a, b, tol, s) => assert(Math.abs(a - b) <= tol, `${s}：${a} 不在 ${b} ± ${tol}`);

// 1. 每个数字都有依据，标“资料”的都有出处；编号不重复
for (const [k, p] of Object.entries(P)) if (k[0] !== '_') { assert(KIND.includes(p.b), k); if (p.b === '资料') assert(Q.sources[p.src], k + ' 标了资料却没有出处'); }
for (const s of [...Object.values(R.set), R.kgmin, ...R.steps]) assert(KIND.includes(s.b), s.name); for (const s of R.steps) (s.src || []).forEach((k) => assert(Q.sources[k], k));
const ids = Q.items.map((q) => q.id); assert.deepEqual([...ids].sort(), Array.from({ length: ids.length }, (_, i) => 'REQ-' + (101 + i)));
for (const q of Q.items) { assert(KIND.includes(q.b) && Q.groups[q.g] && q.why, q.id); q.src.forEach((k) => assert(Q.sources[k], k)); if (q.b === '资料') assert(q.src.length, q.id); assert(q.live || /^干 \d：/.test(q.later), q.id + ' 没人盯'); }

// 2. 步骤和要求的文案里不许写死数字
const D = derived(P, R, tb, set0), base = run(P, R, tb, set0), C0 = checks(base); assert.deepEqual(Object.keys(C0).sort(), Q.items.filter((q) => q.live).map((q) => q.id).sort());
for (const w of [...R.steps.flatMap((s) => [s.do, s.why]), ...Q.items.flatMap((q) => [q.name, q.req, q.why])]) { fill(w, P, R, set0, D); assert(!/\d/.test(w.replace(/\{\{[^}]+\}\}/g, '')), '写死的数字：' + w); }

// 3. 物性：和公开值比。临界点、20 ℃ 饱和压力、80 ℃ 16 MPa 的密度；混合物和实验值差多少，直接从表里再读一遍
near(tb.Pc, P['co2.pc'].v, .01, '临界压力'); near(tb.Tc, P['co2.tc'].v, .2, '临界温度'); near(tb.psat(20), 5.73, .02, '20 ℃ 饱和压力'); near(tb.rho(80, 16), 468, 12, '80 ℃ 16 MPa 密度'); near(tb.rho(20, 7), 806, 40, '20 ℃ 7 MPa 液体密度');
let sum = 0, n = 0; for (const [T, x, p, y] of TB.check.exp) if (p / 1e3 < tb.pcm(T - 273.15) - .8) { sum += Math.abs(tb.ys(T - 273.15, p / 1e3) - (1 - y)); n++; } assert(n > 20 && sum / n < .008, `和实验值平均差 ${sum / n}`);
near(tb.pcm(40), 8.12, .2, '40 ℃ 混合物临界压力'); assert(tb.pcm(120) > 13.35 && tb.pcm(120) < 14.6, '120 ℃ 混合物临界压力'); for (let t = -50; t < 120; t++) assert(tb.pcm(t + 1) >= tb.pcm(t) - 1e-9);

// 4. IPA 的克数：液体 + 化在腔里的 + 带走的 = 带进来的
for (const c of R.cases) for (const q of run(P, R, tb, { ...set0, ...c.set }).rec) { assert(Math.abs(q.liq + q.ipaIn + q.out - q.all) / q.all < 1e-3, `${c.name} ${q.t} 秒账不平`); assert(q.liq >= 0 && q.ipaIn >= -1e-12 && Number.isFinite(q.T) && q.T > -40 && q.T < 160, `${c.name} ${q.t} 秒`); }

// 5. 九种做法，标红的一条不多一条不少；每条现在能查的要求，除了写死在步骤里的进气顺序，都有做法让它红
const hit = new Set(); for (const c of R.cases) { const k = checks(run(P, R, tb, { ...set0, ...c.set })), red = Object.keys(k).filter((i) => !k[i].ok).sort(); assert.deepEqual(red, [...c.red].sort(), c.name); red.forEach((i) => hit.add(i)); }
{ const r2 = structuredClone(R); r2.steps.find((s) => s.key === 'slow').in = 'side'; assert(!checks(run(P, r2, tb, set0))['REQ-102'].ok, '一开始就从侧面吹，没抓到'); hit.add('REQ-102'); } for (const i of Object.keys(C0)) assert(hit.has(i), i + ' 没有做法能让它红');

// 6. 往坏的方向调，只会更糟；页面上说的几件事是真的
const cold = (down) => Math.min(...run(P, R, tb, { ...set0, down }).rec.filter((q) => q.si === 6).map((q) => q.T)); let last = -99; for (const d of [4, 8, 15, 30, 60]) { const v = cold(d); assert(v >= last - .5, `降压 ${d} 秒反而更凉`); last = v; }
for (const ipa of [5, 6, 7]) assert.equal(run(P, R, tb, { ...set0, ipa }).ev.pull?.why, 'bare', `${ipa} mL 应该先干`); for (const ipa of [10, 12, 30]) assert(!run(P, R, tb, { ...set0, ipa, }).ev.pull, `${ipa} mL 应该够`);
{ const q = base.rec, end = q.filter((k) => k.si === 5).at(-1); assert(mol(end.wl) < .002, '流通完还有很多 IPA'); assert(q.some((k) => k.liq > 0 && k.free), '液面应该在升压途中化开'); assert(!base.ev.line && !base.ev.dew && !base.ev.bare); }
// 滑块拖到任何角落都算得出来，“拉墙”和要求 113 说法一致
let combos = 0; const S = R.set, ends = (k) => [S[k].min, S[k].max]; for (const temp of [...ends('temp'), 60]) for (const ipa of ends('ipa')) for (const wait of ends('wait')) for (const peak of ends('peak')) for (const flow of ends('flow')) for (const down of ends('down')) { const r = run(P, R, tb, { temp, ipa, wait, peak, flow, down }), k = checks(r); assert(Object.values(k).every((v) => typeof v.ok === 'boolean' && !/NaN|undefined/.test(v.got) && v.t >= 0 && v.t <= r.T)); assert.equal(k['REQ-113'].ok, !r.ev.pull); assert(r.rec.every((q) => Number.isFinite(q.T) && Number.isFinite(q.wl))); combos++; }

// 7. 网页是最新的
const html = fs.readFileSync(new URL('./干燥.html', import.meta.url), 'utf8'); assert(html.includes(JSON.stringify({ P, R, Q, TB }).slice(0, -1).replace(/<\/script/gi, '<\\/script')) && html.includes(rd('model.js').split('\n').find((l) => l.startsWith('export function run')).replace('export ', '')), '干燥.html 旧了，先跑 node build.mjs');
console.log(`PASS 干燥：${Q.items.length} 条要求（${Object.keys(C0).length} 条现在就查），${R.cases.length} 种做法都符合预期，滑块 ${combos} 种极端组合都算得通，和实验值平均差 ${(sum / n * 100).toFixed(2)} 个百分点，步长 ${DT} 秒`);
