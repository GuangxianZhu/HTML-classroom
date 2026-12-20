// 自检：practice.html 里的答案表、约定、场景互相对得上。 node tests/test_practice.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'practice.html'), 'utf8');
const src = html.split('/*DATA-BEGIN*/')[1].split('/*DATA-END*/')[0];
const DATA = new Function(src + '; return DATA;')();
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const ST = DATA.states, EV = DATA.events, SID = ST.map(s => s.id);

ok(ST.length === 8 && EV.length === 13, '8 个状态 × 13 个事件');
ok(DATA.rules.length === 8, '8 条约定');
let go = 0, goE = 0, rej = 0, ig = 0;
for (const e of EV) {
  ok(e.key.length === 8, e.n + ' 的答案长度');
  [...e.key].forEach((c, si) => {
    ok(c === '-' || c === 'x' || SID.includes(c), `${e.n} × ${ST[si].n} 的答案 ${c}`);
    if (e.g === 'btn') ok(c !== '-', `按钮列不该有「不用管」：${e.n} × ${ST[si].n}`);
    else ok(c !== 'x', `非按钮列不该有「拒绝」：${e.n} × ${ST[si].n}`);
    if (c === '-') ig++; else if (c === 'x') rej++; else if (c === 'E' && SID[si] !== 'E') goE++; else go++;
  });
  const w = DATA.why[e.id];
  ok(w && SID.every(id => w[id] || w._), e.n + ' 每一格都有理由');
}
ok(go === 10 && goE === 36 && rej === 27 && ig === 31, `格子分类 ${go}/${goE}/${rej}/${ig} 应为 10/36/27/31`);

// 每个状态都到得了，也都出得去
const next = id => new Set(EV.map(e => e.key[SID.indexOf(id)]).filter(c => SID.includes(c) && c !== id));
const seen = new Set(['S']); const q = ['S'];
while (q.length) for (const n of next(q.pop())) if (!seen.has(n)) { seen.add(n); q.push(n); }
ok(seen.size === 8, '从停止出发 8 个状态都到得了');
for (const id of SID) ok(next(id).size > 0, ST[SID.indexOf(id)].n + ' 有出口');
// 每个状态在等的那件事，表里确实让它走
const exits = { S: ['start'], U: ['tup'], R: ['load', 'stop'], D: ['lo'], P: ['tproc'], L: ['hi'], C: ['tdn'], E: ['reset'] };
for (const [id, evs] of Object.entries(exits)) for (const ev of evs) {
  const c = EV.find(e => e.id === ev).key[SID.indexOf(id)];
  ok(SID.includes(c) && c !== id && c !== 'E', `${id} 靠 ${ev} 正常离开`);
}
// 超时只出现在等传感器的状态
ok(EV.find(e => e.id === 'tout').key === '-E-E-EE-', '超时列');
// 异常停止里除了复位都不动
for (const e of EV) if (e.id !== 'reset') ok(['-', 'x'].includes(e.key[7]), '异常停止 × ' + e.n);

// 场景按答案表跑到哪
const run = seq => { let s = 'S'; for (const id of seq) { const c = EV.find(e => e.id === id).key[SID.indexOf(s)]; if (SID.includes(c)) s = c; } return s; };
const ends = ['S', 'S', 'R', 'E', 'S', 'S', 'E'];
ok(DATA.scenarios.length === ends.length, '7 段经过');
DATA.scenarios.forEach((sc, i) => { sc.seq.forEach(id => ok(EV.some(e => e.id === id), '场景里的事件 ' + id)); ok(run(sc.seq) === ends[i], `场景 ${i + 1} 应停在 ${ends[i]}，实际 ${run(sc.seq)}`); });

// 候选和选择题
ok(DATA.cands.length === 15, '15 个候选');
const okc = DATA.cands.filter(c => c.ok).map(c => c.n);
ok(okc.length === 8 && okc.every(n => ST.some(s => s.n === n)), '候选里的 8 个状态和状态表同名');
ok(DATA.cands.filter(c => !c.ok).every(c => c.fb), '不是状态的候选都有理由');
ok(DATA.quiz.length === 12 && DATA.quiz.every(q => q.o.length === 4 && q.a >= 0 && q.a < 4 && q.fb), '12 道选择题');

console.log(fail ? `${fail} 项不通过` : '全部通过：答案表 104 格、8 条约定、7 段经过、15 个候选、12 道题');
process.exit(fail ? 1 : 0);
