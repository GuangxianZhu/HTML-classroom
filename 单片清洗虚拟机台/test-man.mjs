// 管理页的自检：node test-man.mjs [1|2|3]，不写就都跑；三份可以分开同时跑。1 是规矩、例子、配方、权限，2 重算按钮矩阵（现在的联锁），3 重算补之前的那张和乱按的人
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { A, raw } from './man-spec.mjs';
import { makeDesk, play, oldTable, atState } from './src/man/run-man.js';
import { makeJudgeM } from './src/man/judge-man.js';
import { makeBook, baseVal } from './src/man/recipe.js';
import { scoreWafer } from './src/run.js';
import { BTNS, STATES, cellJobs, monkeyJobs, sweep, pack } from './matrix-man.mjs';
const rd = (f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8'), { M, S, B } = raw, P = A.P, part = process.argv[2], MX = JSON.parse(rd('src/man/矩阵.json')), KIND = ['资料', '通识', '推断', '估算', '假设'], old = '，先跑 node matrix-man.mjs';
if (!part || part === '1') {
  // 1. 数据齐全：依据、编号、按钮都对得上点表，联锁要的每个条件都有说法
  const tags = new Set(raw.IO.map((q) => q.tag)); for (const q of [...Object.values(M.P), ...M.req, ...Object.values(M.fields)]) assert(KIND.includes(q.b), q.name || q.n); M.req.forEach((q, i) => assert.equal(q.id, 'REQ-' + (501 + i))); for (const b of BTNS) assert(tags.has(b.split('=')[0]), b);
  for (const k of S.ilk) for (const c of k.need.flatMap((x) => x.split('|'))) assert(tags.has(c) || S.conds[c], c); assert.equal(oldTable(S).ilk.length, 18); S.ilk.forEach((k, i) => assert.equal(k.id, 'ILK-' + String(i + 1).padStart(2, '0')));
  for (const k in M.P) assert(!raw.P[k] && !B.P[k], k + ' 重名'); assert(P['ilk.rinse'].v < raw.R.steps.find((s) => s.key === 'rinse1head').sec && P['ilk.head'].v < raw.R.steps.find((s) => s.key === 'sc1head').sec, '联锁要比正常的程序松一点');
  for (const f of ['judge-man.js', 'recipe.js']) assert(!/^import/m.test(rd('src/man/' + f)), f); assert(!/truth|peek|plant/.test(rd('src/man/hand.js')), '手动台看到了不该看的');
  // 2. 每个例子：没守住的，一条不多一条不少
  for (const q of M.scenes) {
    const D = makeDesk(A, { cfg: q.cfg, ...(q.old ? { S: oldTable(S) } : {}) }); play(D, q.go); assert.deepEqual(Object.keys(D.red()).sort(), [...q.red].sort(), q.id + ' ' + q.n); const L = D.log;
    if (q.id === 'TST-501') assert(L.some((e) => e.y === 'Y_WTR' && e.no?.includes('NOT_REC')) && !D.O.Y_WTR && D.O.Y_DV && D.I.X_DV_REC, '水没开，阀也没动'); if (q.id === 'TST-502') assert(!D.O.Y_WTR && D.I.X_DV_WST); if (q.id === 'TST-503') assert(D.O.Y_WTR);
    if (q.id === 'TST-506') assert(L.some((e) => e.deny) && L.some((e) => e.no?.includes('RST')) && D.O.Y_WTR, '复位以后水能开'); if (q.id === 'TST-507') assert(!D.O.Y_SC1 && !D.O.A_RPM); if (q.id === 'TST-509') assert(D.way === 'out' && D.st.step === 'done' && !L.some((e) => /开 DHF/.test(e.text || '')), D.st.step);
  }
  // 3. 换方式的那一刻，一个输出都不动；自动正在跑的时候不许换
  { const Y = (D) => Object.fromEntries(Object.entries(D.O).filter(([k]) => !/^Y_(H1|F1|F2|SB_|UNL)/.test(k))), D = makeDesk(A); let q = Y(D); assert(D.toHand().ok); D.run(1); assert.deepEqual(Y(D), q); assert(D.toAuto().ok); D.run(1); assert.deepEqual(Y(D), q); assert(D.start().ok); D.run(10); assert.equal(D.toHand().why, 'BUSY'); assert.equal(D.press('Y_WTR', 1).why, 'MODE');
    D.inject('exhLow'); D.run(12); assert.equal(D.st.step, 'wait'); assert(D.O.Y_WTR); assert.equal(D.toHand().why, 'RST'); D.fix(); D.run(1); assert(D.reset().ok); D.run(.2); q = Y(D); assert(D.toHand().ok); D.run(1); assert.deepEqual(Y(D), q, '水一直流着，接过来也不断'); assert.equal(D.toAuto().why, 'STILL'); D.press('Y_WTR', 0); D.press('A_RPM', 0); D.run(4); assert(D.toAuto().ok); const p = D.plan(); assert.equal(p.way, 'again', '手动没开过液体，照恢复表'); assert(D.start().ok); D.run(200); assert.equal(D.st.step, 'done'); assert.deepEqual(D.red(), {}); }
  { const D = atState(A, 'rinse'); D.stop(); D.run(4); D.home(); D.run(12); assert(D.hand.atHome(D.I), '回原位'); assert(D.swap().ok); D.run(3); assert(D.toAuto().ok); assert.equal(D.plan().way, 'fresh', '换了新片，从头开始'); assert.deepEqual(D.red(), {}); }
  // 4. 停机不看级别，拆联锁哪一级都不行
  const lv = (k) => M.perms.find((q) => q.k === k).lv; assert.equal(lv('stop'), 0); assert(lv('bypass') > Math.max(...M.roles.map((q) => q.lv))); assert(lv('approve') === 3 && lv('hand') === 2);
  // 5. 裁判：例子和矩阵碰不到的几条，喂假状态确认会报
  const X = (o) => ({ flow: { sc1: 0, water: 0, dhf: 0, ipa: 0, ...o.flow }, frac: { sc1: 0, water: 1, dhf: 0, ipa: 0, ...o.frac }, vol: 2, rpm: 500, clamp: 1, org: 1, gap: 'base', eb: 1, ea: 0, eo: 0, last: { sc1: 0, water: 0, dhf: 0, ipa: 0, dest: null }, ...o.x }), see = (o) => { const j = makeJudgeM(P); j.see(0, X(o), {}, { hand: false }, .05); return Object.keys(j.bad); };
  assert.deepEqual(see({ frac: { sc1: .5, dhf: .5, water: 0 } }), ['SALT']); assert.deepEqual(see({ x: { clamp: .5 } }), ['FLY']); assert.deepEqual(see({ x: { vol: 99 } }), ['POOL']); assert.deepEqual(see({ flow: { sc1: 1 }, x: { ea: 1 } }), ['FUME']); assert.deepEqual(see({}), []);
  // 6. 配方：范围、理由、试跑、送审、别人批；一片只认一版；记录改一个字就能看出来
  const [op, en, bo] = M.roles, K = makeBook(A.R, M.fields), val = baseVal(A.R, M.fields), no = (r, w) => assert.equal(r.why, w); for (const f in M.fields) { const [lo, hi] = M.fields[f].r; assert(val[f] >= lo && val[f] <= hi, f); }
  const run = (q) => scoreWafer(P, K.recipe(q)); assert.deepEqual(run(K.live).J.red, []); no(K.draft(op, 't'), 'LV'); const d = K.draft(en, 't').q; no(K.draft(en, 't'), 'ONE'); no(K.set(en, 't', d.id, 'sc1.sec', 40, ''), 'WHY'); no(K.set(en, 't', d.id, 'sc1.sec', 999, '试'), 'RANGE'); no(K.set(en, 't', d.id, 'sc1.sec', NaN, '试'), 'RANGE'); assert(K.set(en, 't', d.id, 'sc1.sec', 40, '试').ok); no(K.submit(en, 't', d.id), 'CHK');
  K.checked(en, 't', d.id, run(d).J.red, 1); assert(K.set(en, 't', d.id, 'sc1.sec', 45, '试').ok); no(K.submit(en, 't', d.id), 'CHK'); K.checked(en, 't', d.id, run(d).J.red, 1); assert(K.submit(en, 't', d.id).ok); no(K.set(en, 't', d.id, 'sc1.sec', 30, '试'), 'LOCK'); no(K.approve(en, 't', d.id), 'LV'); no(K.approve({ ...en, lv: 3 }, 't', d.id), 'SELF');
  const D = makeDesk(A), V1 = K.live; D.start({ id: V1.id, sum: K.sign(V1.val), R: K.recipe(V1) }); D.run(20); assert(K.approve(bo, 't', d.id).ok); assert.equal(K.live.id, d.id); assert.equal(V1.st, 'off'); D.run(140); assert.equal(D.st.step, 'done'); assert.equal(D.rcp.id, 'V1'); assert(Math.abs(D.log.find((e) => /冲净|主段到时间/.test(e.text || '')).t - D.log.find((e) => /转到回收/.test(e.text || '')).t - 30) < .2, '正在洗的那片还是 30 秒');
  assert.equal(K.live.val['sc1.sec'], 45); const ed = K.B.log.find((e) => e.f); assert(ed.who && ed.at && ed.old === 30 && ed.x === 40 && ed.why); assert.equal(K.audit(), 0); const n = K.B.log.indexOf(ed); ed.x = 41; assert.equal(K.audit(), n + 1); ed.x = 40; K.B.log.splice(n, 1); assert(K.audit() > 0);
  for (const q of M.demo) { const k = makeBook(A.R, M.fields), v = k.draft(en, 't').q; for (const f in q.set) assert(k.set(en, 't', v.id, f, q.set[f], q.why).ok, q.n); const r = run.call(null, v).J.red; assert.deepEqual(r, q.red, q.n); k.checked(en, 't', v.id, r, 1); assert.equal(k.submit(en, 't', v.id).ok, !q.red.length, q.n); }
  const html = rd('管理.html'); assert(html.includes(JSON.stringify(MX.cells)) && html.includes(JSON.stringify(M.scenes).replace(/<\/script/gi, '<\\/script')), '管理.html 旧了，先跑 node build.mjs'); assert(!/bypass|ilk: false|跳过/.test(rd('src/man/main-man.js')), '画面上不许有拆联锁的按钮');
  console.log(`PASS 管理 1：${M.scenes.length} 个例子符合预期，换方式输出不动，${M.demo.length} 个配方例子，权限和改动记录`);
}
if (!part || part === '2') { const o = await sweep(cellJobs(), 1), c = pack(o); assert.deepEqual(c, MX.cells, '矩阵.json 旧了' + old); assert.equal(o.filter((r) => r.end === 'bad').length, 0); for (const r of o) if (r.end === 'no') { assert(r.no.length, '挡住了要说差什么'); assert.deepEqual(r.side, [], '挡住了，别的也不许动'); } assert.equal(o.length, STATES.length * BTNS.length); console.log(`PASS 管理 2：${o.length} 格，没有一格闯祸，挡住的都说得出差什么`); }
if (!part || part === '3') { const a = cellJobs(1).filter((_, i) => i % 3 === 0), o = await sweep([...a, ...monkeyJobs(30).map((q) => ({ m: q.m + 1000 }))], 1); a.forEach((j, i) => { const r = o[i]; assert.deepEqual([r.end, r.ids, r.no, r.red], MX.old[j.s][BTNS.indexOf(j.b)], `${j.s} ${j.b} 旧了` + old); }); const z = o.slice(a.length); z.forEach((r, i) => assert(!r.red.length, `乱按 ${i + 1000}：${r.st} ${r.bad} ${r.red} ${r.L.slice(-8).join(' ')}`)); assert.equal(MX.monkey.bad, 0); console.log(`PASS 管理 3：补之前的抽查 ${a.length} 格一致，另找 ${z.length} 个没跑过的人乱按，没有闯祸`); }
