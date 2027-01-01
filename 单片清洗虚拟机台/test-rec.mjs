// 记录页的自检：node test-rec.mjs [1|2|3]，不写就都跑；三份可以分开同时跑。1 是示范的两班、导出、接口表、规矩，2、3 各跑一半的“故障 × 步骤”，看每次都记得全（各约两分钟）
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { A, M, raw, rcpOf } from './rec-spec.mjs';
import { makeShift } from './src/rec/run-rec.js';
import { makeRecorder, cellOf, timeOf, rank, fore, SIG } from './src/rec/recorder.js';
import { TABLES } from './src/rec/tables.js';
import { toCSV, readCSV, stamp } from './src/rec/csv.js';
import { names } from './src/rec/names.js';
import { JOBS, FAULTS, cell, shiftOf } from './matrix-rec.mjs';
const rd = (f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8'), P = A.P, part = process.argv[2], X = JSON.parse(rd('src/rec/班次.json')), N = names(raw), old = '，先跑 node matrix-rec.mjs', KIND = ['资料', '通识', '推断', '估算', '假设'];
// 一份记录自己要说得通
function sound(R, who) {
  const at = (c, s) => assert(c, `${who}：${s}`);
  for (const a of R.alms) { at(N.alm[a.id] && N.rk[a.rk] && a.w > 0 && a.rcp && a.from && (N.pt[a.from] || a.from), a.id + ' 缺东西'); const s = R.stops.find((x) => x.n === a.stop); at(s, '报警没有归到停机'); at(a.clr !== null ? a.who && a.clr > a.t : s.go === null && s === R.stops.at(-1) && a.t >= s.reset, a.id + ' 没有复位时刻'); /* 只有一种可以空着：最后一次停机，复位以后又响 */  }
  for (const s of R.stops) { const L = R.alms.filter((a) => a.stop === s.n); at(L.length && L.filter((a) => a.first).length === 1 && L[0].first && L[0].id === s.first, '第一条标错'); at(s.halt !== null && s.halt >= s.t && s.reset > s.halt && (s.go === null || s.go > s.reset), '停机的时刻不对 ' + JSON.stringify(s)); const q = R.shots.find((x) => x.n === s.n); at(q && Math.abs(q.t0 + q.at * .05 - s.t) < 1e-6 && q.rows.length === q.at + 1 + P['rec.post'].v / .05 && (q.at === P['rec.pre'].v / .05 || s.t < P['rec.pre'].v + 2.6), '快照长短不对'); }
  R.stops.forEach((s, i) => i && at(s.t >= R.stops[i - 1].go, '两次停机叠在一起')); const o = timeOf(R); at(Math.abs(o.run + o.stop + o.idle - R.T + R.msgs.find((m) => m.ev === 'state').t) < .01, '时间加起来对不上'); R.msgs.forEach((m, i) => i && at(m.t >= R.msgs[i - 1].t, '说话的顺序乱了'));
}
if (!part || part === '1') {
  for (const q of [...Object.values(M.P), ...M.req, ...M.host.std, ...M.host.cut]) assert(KIND.includes(q.b), q.name || q.n); M.req.forEach((q, i) => assert.equal(q.id, 'REQ-' + (601 + i))); for (const k in M.P) assert(!raw.P[k] && !raw.B.P[k] && !raw.M.P[k], k + ' 重名');
  // 1. 示范的两班：重跑一遍，和存着的一样；底线都守住
  for (const k in M.shifts) { const S = shiftOf(k); assert.deepEqual(JSON.parse(JSON.stringify(S.Q.pack())), X[k], '班次.json 旧了' + old); sound(X[k], k); }
  const D = X.day, one = D.stops[0]; assert.equal(D.stops.length, 6); assert.equal(D.wafers.length, 8); const G = rank(D), by = [...G].sort((a, b) => b.n - a.n)[0]; assert.notEqual(G[0].id, by.id, '响得最多的和最耽误的要是两条'); assert.equal(by.id, 'ALM-015'); assert.equal(G[0].id, 'ALM-001'); assert(D.alms.filter((a) => a.stop === 5).length === 4);
  // 2. 喷 IPA 时抽气不足：每秒记一个数看不到断流，每拍记看得到，最小最大也看得到
  { const s = D.shots.find((q) => q.n === 1), fl = (r) => r[1] + r[2] + r[3] + r[4], z = s.rows.filter((r, i) => i > s.at && fl(r) === 0).length; assert(z > 0 && z * .05 < 1, '断流 ' + z); const from = Math.ceil(s.t0), secs = Array.from({ length: 14 }, (_, i) => from + i - D.t0); assert(secs.every((i) => [1, 2, 3, 4].reduce((a, j) => a + cellOf(D.sec[j][i])[2], 0) > 0), '每秒一个数居然看到了'); assert(secs.some((i) => [1, 2, 3, 4].every((j) => cellOf(D.sec[j][i])[0] === 0)), '最小值里要看得到'); assert.equal(M.gap, +(z * .05).toFixed(2), '文案里的断流秒数'); }
  // 3. 阀慢慢变慢：响之前早就看得出来
  { const W = X.slow.wafers, hit = X.slow.stops[0].w; assert(W.slice(0, hit - 1).every((w) => !w.alm)); const near = W.find((w) => w.dv > P['rec.near'].v).n; assert(near <= hit - 4, '提醒得不够早'); for (let n = 4; n < hit; n++) { const f = fore(W.slice(0, n), P['lim.valve'].v); assert(f && Math.abs(f.hit - hit) <= 2, `看 ${n} 片估成 ${f?.hit}`); } assert.equal(fore(D.wafers, 1), null, '没变慢就不许瞎估'); assert(W.at(-1).dv < .7, '修好以后快回来'); }
  // 4. 导出：七张表写出去再读回来，一格不差
  for (const k in X) if (k[0] !== '_') for (const t in TABLES) for (const n of t === 'shot' ? X[k].stops.map((s) => s.n) : [0]) { const rows = TABLES[t](X[k], N, n), s = toCSV(rows), back = readCSV(s); assert.equal(s.charCodeAt(0), 0xfeff); assert(!/undefined|NaN|null|\[object/.test(s), t); assert.deepEqual(back, rows.map((r) => r.map((x) => String(x))), t); assert(rows.every((r) => r.length === rows[0].length), t + ' 列数不齐'); }
  assert.deepEqual(readCSV(toCSV([['a,b', '"引号"', '换\n行', '=1+1', -3]])), [['a,b', '"引号"', '换\n行', "'=1+1", '-3']]); assert.equal(stamp('2027-01-04 23:59:59', 1.05), '2027-01-05 00:00:00.050');
  // 5. 上限改小：丢最旧的，丢了几条写着
  { const S = shiftOf('day', { cap: 4 }), R = S.Q.pack(); assert.equal(R.alms.length, 4); assert.equal(R.lost.alms, D.alms.length - 4); assert.deepEqual(R.alms, D.alms.slice(-4)); }
  // 6. 记录器只看不动：每一拍，它看之前和看之后，命令、反馈、程序状态一个字不差；也看不到真实状态
  { const S = makeShift(A, { n: 1, take: 20, bad: [{ w: 1, rk: 'ipa', at: 3, f: 'exhLow' }] }, rcpOf()), see = S.Q.see; let n = 0; S.Q.see = (d, w) => { const a = JSON.stringify([d.I, d.O, d.st, d.log.length]); see(Object.freeze({ I: d.I, O: d.O, st: d.st, t: d.t, log: d.log, way: d.way, rcp: d.rcp }), w); assert.equal(JSON.stringify([d.I, d.O, d.st, d.log.length]), a); n++; }; S.run(); assert(n > 3000); assert(!/truth|peek|\.plant|inject|press/.test(rd('src/rec/recorder.js')), '记录器碰了不该碰的'); }
  // 7. 接口表：每个数有出处，示范的一班里该说的都说过，报警分类不缺
  const said = new Set(Object.values(X).flatMap((R) => (R.msgs || []).map((m) => m.ev))), tags = new Set(raw.IO.map((q) => q.tag)); for (const k in M.host.evs) assert(M.host.evs[k].off || said.has(k), k + ' 没说过'); for (const k of said) assert(k === 'alarm' || k === 'clear' || M.host.evs[k], k + ' 表里没有'); for (const q of M.host.vars) assert(q.f || (tags.has(q.k) && SIG.includes(q.k)), q.n); for (const k in N.alm) assert(N.cls[k], k + ' 没有分类'); assert(Object.values(N.cls).every((c) => M.host.cls.some((q) => q.k === c)));
  for (const k of ['day', 'slow']) for (const ev of ['alarm', 'clear']) assert.equal(X[k].msgs.filter((m) => m.ev === ev).length, X[k].alms.length, '响和清各说一次');
  for (const k of ['day', 'slow']) for (const w of X[k].wafers) for (const ev of ['start', 'done']) assert.equal(X[k].msgs.filter((m) => m.ev === ev && m.w === w.n).length, 1, `第 ${w.n} 片的 ${ev}`);
  const html = rd('记录.html'); assert(html.includes(JSON.stringify(X.day.alms)) && html.includes(JSON.stringify(M.req)), '记录.html 旧了，先跑 node build.mjs'); assert.equal(M.swept.ilk, M.swept.half[0] + M.swept.half[1]); assert.equal(M.swept.two, JOBS.filter((j) => /^(leak|drain)$/.test(j.f)).length); assert(M.swept.n === JOBS.length && M.swept.f === FAULTS.length, `文案里的格数：${FAULTS.length} × ${JOBS.length / FAULTS.length} = ${JOBS.length}`);
  console.log(`PASS 记录 1：两班重跑一致，${Object.keys(TABLES).length} 张表读回来一格不差，接口表都有出处`);
}
for (const h of [0, 1]) if (!part || part === String(h + 2)) {
  let stops = 0, most = 0, ilk = 0; const J = JOBS.filter((_, i) => i % 2 === h);
  const bad = []; for (const j of J) { let R; const who = `${j.f} × ${j.c}`; try { ({ R } = cell(j)); sound(R, who); } catch (e) { bad.push(e.message.split('\n')[0] + (R ? '' : ' ' + who)); continue; } for (const s of R.stops) { const L = R.alms.filter((a) => a.stop === s.n); stops++; most = Math.max(most, L.length); if (/^(leak|drain)$/.test(j.f) && s.first === 'ALM-027' && L.length > 1) ilk++; } }
  assert.deepEqual(bad, []); assert.equal(ilk, M.swept.half[h], '文案里“联锁抢在前面”的次数旧了'); console.log(`PASS 记录 ${h + 2}：${J.length} 格都记得全，停机 ${stops} 次，一次最多响 ${most} 条，漏液和排液不通时联锁抢先响 ${ilk} 次`);
}
