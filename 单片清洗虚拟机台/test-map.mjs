// 两页图纸的自检：node test-map.mjs [1|2|3]，不写就都跑，可以同时跑。1 是湿洗腔的点表、接线、断电断气停在哪、管路颜色；2 是湿洗腔三维有没有穿模；3 是干燥腔，三样一起查
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makePlant } from './src/plant/plant.js';
import { runSafe } from './src/run.js';
import { setOf } from './src/core.js';
import { wireUp, cardsOf, nowOf, stateOf, flowsOf, wiring, mA } from './src/map/hw.js';
import { pipes, pipeView } from './src/map/pipes.js';
import { buildModel, UP, SWING } from './src/map/model3.js';
import { runDry } from './src/dry/run-dry.js';
import { table, defaults } from './src/dry/model.js';
import { nowDry } from './src/map/hw-dry.js';
import { pipesDry, pipeViewDry } from './src/map/pipes-dry.js';
import { buildDry, OUTX, PINUP } from './src/map/model3-dry.js';
const rd = (f) => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'), js = (f) => JSON.parse(rd(f)), M = js('map/图纸.json'), P = js('spec/参数.json'), R = js('spec/配方.json'), S = js('spec/应对.json'), IO = [...js('spec/点表.json').points, ...js('back/恢复.json').io], W = wireUp(M, IO), part = process.argv[2];
const mix = (f) => { const m = Object.keys(f).filter((k) => ['sc1', 'dhf', 'water', 'ipa'].includes(k)).sort((a, b) => f[b] - f[a])[0]; return f[m] > 0 ? m : ''; }, THREE = new Function(rd('map/three.min.js') + ';return THREE')();
if (!part || part === '1') {
  // 1. 点表里每一点，刚好属于一件东西；线号、端子、通道都不重复，卡不超员
  assert.deepEqual(M.devs.flatMap((d) => d.tags).sort(), IO.map((p) => p.tag).sort(), '有点没人认，或者重复了'); for (const k of ['wire', 'term']) assert.equal(new Set(Object.values(W).map((w) => w[k])).size, IO.length, k + ' 有重复'); for (const [c, L] of Object.entries(cardsOf(W))) { assert(L.length <= M.cards[c.slice(0, 2)], c); assert.equal(new Set(L.map((w) => w.ch)).size, L.length, c); } const loads = Object.values(W).map((w) => w.load).filter(Boolean); assert.equal(new Set(loads).size, loads.length, '负载编号重复');
  for (const d of M.devs) { assert(M.mech[d.mech] && M.groups[d.g], d.id); for (const t of d.see || []) assert(W[t], d.id + ' ' + t); const outs = d.tags.some((t) => W[t].k === 'DO'), ins = d.tags.concat(d.see || []).some((t) => W[t].k[1] === 'I'); if (outs && !ins) assert(d.blind, d.id + ' 没有反馈，也没说清楚'); } for (const w of Object.values(W)) if (w.k[0] === 'A') assert(M.sig.range[w.tag], w.tag + ' 没有量程');
  // 2. 三处都有：管路图、三维、接线图
  const svg = pipes(M), mdl = buildModel(THREE, M, W); for (const d of M.devs) { assert(svg.includes(`data-d="${d.id}"`), '管路图里没有 ' + d.n); assert(mdl.dev[d.id]?.length, '三维里没有 ' + d.n); } assert.deepEqual([...new Set([...svg.matchAll(/data-d="(\w+)"/g)].map((m) => m[1])), ...Object.keys(mdl.dev)].filter((k) => !M.devs.some((d) => d.id === k)), []); for (const w of Object.values(W)) { assert(mdl.mv.led['ch:' + w.tag] && mdl.mv.term[w.tag] && mdl.mv.cards[w.card], w.tag); if (/^YV/.test(w.load || '')) assert(mdl.mv.led['yv:' + w.tag], w.load); }
  // 3. 每一场从头到尾：接线图两头都写着，量程没有超，管路图要改的地方都存在，流着的管子和虚拟设备说法一样
  let n = 0, late = 0; for (const q of M.runs) {
    const r = runSafe(P, R, S, q.f ? { list: [q.f], col: S.cols.find((c) => c.k === q.col), at: q.at } : { list: [] }); if (q.f) assert(r.hit > 0, q.n); else assert(r.done && !r.J.red.length);
    r.rec.forEach((z, i) => {
      const w = nowOf(z, P), F = flowsOf(w, mix), x = z.x; for (const m of ['sc1', 'dhf', 'water', 'ipa']) assert.equal(F['s_' + m] || '', x.flow[m] > 0 ? m : ''); if (F.r_base) assert(x.dv > .001); if (F.w_base) assert(x.dv <= .001); late = F.s_ipa && !w.coil('Y_IPA') ? late + 1 : 0; assert(late < 4, 'IPA 关了还在流'); for (const p of IO) if (p.k[0] === 'A') { const a = mA(M, p.tag, w.val(p.tag)), [lo, hi] = M.sig.range[p.tag]; assert(a >= 4 && a <= 20 && w.val(p.tag) <= hi && w.val(p.tag) >= lo, `${p.tag} 超量程 ${w.val(p.tag)}`); }
      if (i % 40) return; for (const [k, a] of Object.entries(pipeView(M, W, w, () => '#123456'))) { assert(svg.includes(`data-k="${k}"`), k); for (const v of Object.values(a)) assert(!/NaN|undefined/.test(v), k); } for (const d of M.devs) { const h = wiring(M, W, d, w); assert(!/NaN|undefined/.test(h + stateOf(d, w, W)[0]), d.id); for (const t of d.tags) assert(h.includes(W[t].term) && h.includes(W[t].wire), d.id + ' ' + t); n++; }
    });
  }
  // 4. “没电没气时”那张表，和虚拟设备逐项对：先让每样都动作，再断电 / 断气 / 急停
  const on = Object.fromEntries(IO.filter((p) => p.k[1] === 'O').map((p) => [p.tag, p.k === 'DO' ? 1 : p.tag === 'A_RPM' ? 1000 : .5])), IDS = { base: 'r_base', acid: 'r_acid', water: 'r_water', org: 'r_org', eb: 'e_base', ea: 'e_acid', eo: 'e_org', a1: 'a1', a2: 'a2' };
  for (const [f, col] of [['pwr', 'pwr'], ['air', 'air'], ['emo', 'cut']]) for (const init of [1, 0]) {
    const p = makePlant(P, setOf(P, R), []), c = { ...on }; if (!init) for (const y of ['Y_RB', 'Y_RA', 'Y_RW', 'Y_RO', 'Y_EB', 'Y_EA', 'Y_EO', 'Y_A1', 'Y_A2']) c[y] = 0; for (let i = 0; i < 900; i++) p.step(c, .01); const a = structuredClone(p.truth(true)); p.inject(f); for (const y of ['Y_RB', 'Y_RA', 'Y_RW', 'Y_RO', 'Y_EB', 'Y_EA', 'Y_EO', 'Y_A1', 'Y_A2']) c[y] = init ? 0 : 1; for (let i = 0; i < 300; i++) p.step(c, .01); const b = p.truth(true), say = (m) => M.mech[m][col], w = nowOf({ t: 0, x: b, O: c, I: p.inputs() }, P);
    for (const k in IDS) assert(Math.abs(a[k] - b[k]) < 1e-9 && say('lock') === '停在原位', `${f} ${k}`); assert(b.flow.sc1 + b.flow.dhf + b.flow.water + b.flow.ipa === 0 && !b.back.on && say('nc') === '关', f); assert(b.dv === 0 && b.da === 0 && say('divert') === '弹回排废', f); assert(b.clamp === 1 && say('clamp') === '夹着', f);
    const added = b.tk.sc1.fill > a.tk.sc1.fill + 1; assert.equal(added, say('direct') === '照常', f + ' 补液'); assert.equal(b.tk.sc1.heat === 1, say('heater') === '照常', f + ' 加热'); assert.equal(Math.abs(b.rpm - 1000) < 1, say('servo') === '照程序', f + ' 主轴'); assert(f !== 'pwr' || b.rpm > 400, '断电应该慢慢停'); assert.equal(w.air, false); for (const [d, s] of [['dump', 0], ['v_sc1', 0], ['dv', 0], ['b_sc1', 1]]) assert.equal(stateOf(M.devs.find((q) => q.id === d), w, W)[1], s, `${f} ${d}`);
  }
  assert(!/选择题|猜/.test(rd('map/page.html'))); for (const f of ['hw.js', 'pipes.js']) assert(!/\bdocument\b|\bwindow\b/.test(rd('map/' + f)), f); console.log(`✓ ${IO.length} 点都有两头，${M.devs.length} 件东西三处都有，${M.runs.length} 场跑了 ${n} 张接线图，断电断气急停和虚拟设备一致`);
}
// 穿模：会动的件和其余的件，三角面互相有没有扎进去。本来就套在一起的写在 OK 里
const Vv = THREE.Vector3, bx = (t) => new THREE.Box3().setFromPoints(t), inG = (o, g) => { for (; o; o = o.parent) if (o === g) return true; return false; };
const tris = (o) => { o.updateWorldMatrix(true, false); const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, L = []; for (let i = 0; i < n; i += 3) L.push([0, 1, 2].map((k) => new Vv().fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld))); return L; };
const seg = (p, q, t) => { const d = q.clone().sub(p), e1 = t[1].clone().sub(t[0]), e2 = t[2].clone().sub(t[0]), h = d.clone().cross(e2), a = e1.dot(h); if (Math.abs(a) < 1e-10) return false; const s = p.clone().sub(t[0]), u = s.dot(h) / a; if (u < 0 || u > 1) return false; const c = s.cross(e1), v = d.dot(c) / a; if (v < 0 || u + v > 1) return false; const k = e2.dot(c) / a; return k > 0 && k < 1; };
const cross = (a, c) => [0, 1, 2].some((e) => seg(a[e], a[(e + 1) % 3], c) || seg(c[e], c[(e + 1) % 3], a));
function collide(root, who, poses, set, OK, count) {
  const all = [], hits = new Map(); let pairs = 0; root.traverse((o) => { if (o.isMesh && !/^X_|^ch:|^yv:|^Y/.test(o.userData.n || '')) all.push([o, who(o)]); });
  poses.forEach((ps, k) => { set(ps, k); const B = all.map(([o]) => new THREE.Box3().setFromObject(o)), cache = new Map(), tr = (i) => { if (!cache.has(i)) cache.set(i, tris(all[i][0]).map((t) => [t, bx(t)])); return cache.get(i); };
    for (let i = 0; i < all.length; i++) if (all[i][1] !== 'fix') for (let j = 0; j < all.length; j++) { if (i === j || all[i][1] === all[j][1] || (all[j][1] !== 'fix' && j < i) || !B[i].intersectsBox(B[j]) || OK(all[i][1], all[j][1], all[i][0], all[j][0]) || OK(all[j][1], all[i][1], all[j][0], all[i][0])) continue; pairs++; const A = tr(i).filter((t) => t[1].intersectsBox(B[j])), C = tr(j).filter((t) => t[1].intersectsBox(B[i])); if (A.some(([a, ab]) => C.some(([c, cb]) => ab.intersectsBox(cb) && cross(a, c)))) { const n = (o, w) => `${w}/${o.userData.dev || '-'}/${o.userData.n || o.geometry.type}@${o.getWorldPosition(new Vv()).toArray().map((v) => v.toFixed(2))}`; hits.set(n(all[i][0], all[i][1]) + ' ⇄ ' + n(all[j][0], all[j][1]), JSON.stringify(ps)); } } });
  if (count) return hits.size; for (const [k, v] of [...hits].slice(0, 25)) console.log('✕', k, v); assert.equal(hits.size, 0, '有穿模'); return pairs;
}
if (!part || part === '2') {
  const { root, mv } = buildModel(THREE, M, W), GR = ['r_base', 'r_acid', 'r_water', 'r_org', 'a1', 'a2', 'e_base', 'e_acid', 'e_org', 'rot'], t0 = Date.now(), poses = [];
  const OK = (a, b, m, o) => (a[0] === 'r' && a[1] === '_' && m.userData.n === 'rod') || (/^a[12]$/.test(a) && m.userData.n === 'post') || /^e_/.test(a) || (a === 'rot' && m.geometry.type === 'CylinderGeometry' && m.geometry.parameters.height > 1) || o.userData.pass || m.userData.pass, who = (o) => GR.find((g) => inG(o, mv[g])) || 'fix';
  for (const r of [[1, 1, 1, 1], [0, 1, 1, 1], [0, 0, 1, 1], [0, 0, 0, 1], [0, 0, 0, 0], [1, 0, 1, 1], [.5, .5, .5, .5]]) for (const a of [[1, 1], [1, 0], [0, 0], [.6, .3], [.3, .6]]) poses.push([r, a]);
  const set = ([r, a], k) => { ['r_base', 'r_acid', 'r_water', 'r_org'].forEach((g, i) => { mv[g].position.y = (r[i] - 1) * UP; }); mv.a1.rotation.y = SWING * a[0]; mv.a2.rotation.y = -SWING * a[1]; mv.rot.rotation.y = k * .37; for (const p of mv.pins) p.position.x = k % 2 ? .06 : 0; root.updateMatrixWorld(true); }, pairs = collide(root, who, poses, set, OK);
  assert(pairs > 100, '没查到几对，检查方法坏了'); set([[1, 1, 1, 1], [1, 0]], 0); mv.r_base.position.y = .62; root.updateMatrixWorld(true); const ring = tris(mv.r_base.children[0].children[0]), beam = mv.a1.children.flatMap((o) => (['beam', 'head', 'noz'].includes(o.userData.n) ? tris(o) : [])); assert(ring.some((a) => beam.some((c) => cross(a, c))), '故意把环多抬 62 毫米，应该撞到手臂'); console.log(`✓ 湿洗腔 ${poses.length} 种姿势 ${pairs} 对，没有穿模；故意抬高能查出来（${((Date.now() - t0) / 1000).toFixed(0)} 秒）`);
}
if (!part || part === '3') {
  // 6. 干燥腔：点表、三处都有、每一场的接线图和管路图
  const DM = js('map/干燥图纸.json'), DP = js('dry/spec/参数.json'), DR = js('dry/spec/配方.json'), DS = js('dry/spec/应对.json'), TT = js('dry/spec/时序表.json'), tb = table(js('dry/spec/物性.json')), all = js('dry/spec/点表.json').points, IO = all.filter((p) => !DM.soft.includes(p.tag)), W = wireUp(DM, IO), svg = pipesDry(DM), K = buildDry(THREE, DM, W), { root, mv } = K;
  assert(DM.soft.every((t) => all.some((p) => p.tag === t))); assert.deepEqual(DM.devs.flatMap((d) => d.tags).sort(), IO.map((p) => p.tag).sort(), '有点没人认，或者重复了'); for (const k of ['wire', 'term']) assert.equal(new Set(Object.values(W).map((w) => w[k])).size, IO.length); const loads = Object.values(W).map((w) => w.load).filter(Boolean); assert.equal(new Set(loads).size, loads.length);
  for (const d of DM.devs) { assert(DM.mech[d.mech] && DM.groups[d.g] && svg.includes(`data-d="${d.id}"`) && K.dev[d.id]?.length, d.n); for (const t of d.see || []) assert(W[t]); if (d.tags.some((t) => W[t].k === 'DO') && !d.tags.concat(d.see || []).some((t) => W[t].k[1] === 'I')) assert(d.blind, d.id); } for (const w of Object.values(W)) assert(mv.led['ch:' + w.tag] && mv.term[w.tag] && (!w.load || mv.load[w.load]), w.tag);
  let n = 0; for (const q of DM.runs) {
    const r = runDry({ P: DP, R: DR, S: DS, TT }, tb, defaults(DR), q.f ? { list: [q.f], col: DS.cols.find((c) => c.k === q.col) } : {}); assert(q.f ? r.hit > 0 : r.done, q.n);
    r.rec.forEach((z, i) => { if (i % 20) return; const w = nowDry(z), F = w.flows(); if (F.feed) assert(z.x.fin > 0); if (F.ex) assert(z.x.ex > 0 && z.x.zbp > 0); for (const p of IO) if (p.k[0] === 'A') { const [lo, hi] = DM.sig.range[p.tag], v = w.val(p.tag); assert(v >= lo && v <= hi, `${p.tag} 超量程 ${v}`); } for (const [k, a] of Object.entries(pipeViewDry(DM, W, w))) { assert(svg.includes(`data-k="${k}"`), k); for (const v of Object.values(a)) assert(!/NaN|undefined/.test(v), k); } for (const d of DM.devs) { const h = wiring(DM, W, d, w); assert(!/NaN|undefined/.test(h + w.state(d)[0]), d.id); for (const t of d.tags) assert(h.includes(W[t].term) && h.includes(W[t].wire), t); n++; } });
    // 断电那一列，和虚拟设备逐项对
    if (q.k === 'pwr') { const a = r.rec.find((z) => z.t >= r.hit - .05), b = r.rec.find((z) => z.t >= r.hit + 5), w = nowDry(b), s = (id) => w.state(DM.devs.find((d) => d.id === id)), say = (m) => DM.mech[m].pwr; assert(a.x.pin === b.x.pin && a.x.door === b.x.door && b.x.pin === 1 && say('lock') === '停在原位'); assert(!b.x.low && !b.x.side && !b.x.ex && say('nc') === '关'); assert(b.x.sv === 1 && say('no').startsWith('弹开') && b.x.p < a.x.p); assert(!b.x.zin && !b.x.zbp && say('pos') === '关'); assert(!b.x.pump && say('motor') === '停' && !b.x.heat && say('heater') === '停'); assert(s('fan')[0] === '高速' && say('fan').includes('高速')); assert(r.end.p < .2 && r.end.pin === 1, '压力放完，门还锁着'); }
  }
  const who = (o) => (inG(o, mv.tray) ? 'tray' : inG(o, mv.pinG) ? 'pin' : inG(o, mv.rotor) ? 'fan' : 'fix'), poses = [...[0, .1, .25, .4, .55, .7, .85, .95, 1].map((d) => [d, 0]), [1, .3], [1, .6], [1, 1]], set = ([d, p]) => { mv.tray.position.x = OUTX * (1 - d); mv.pinG.position.y = PINUP * (1 - p); root.updateMatrixWorld(true); }, OK = (a, b, m, o) => a === 'fan' || o.userData.pass || m.userData.pass || (a === 'pin' && b === 'fix' && (o.userData.n === 'yoke' || o.userData.dev === 'pin'));
  collide(root, who, poses, set, OK); assert(collide(root, who, [[.9, 1]], set, OK, 1) >= 2, '故意没拔锁销就拉门，两根都应该撞上'); console.log(`✓ 干燥腔 ${IO.length} 点都有两头，${DM.devs.length} 件东西三处都有，${DM.runs.length} 场 ${n} 张接线图，断电和虚拟设备一致，${poses.length} 种姿势没有穿模，故意没拔锁销就拉门能查出来`);
}
