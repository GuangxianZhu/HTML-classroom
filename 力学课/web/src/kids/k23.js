// 启 23 · 两个方向各管各：两个球同时落地 → 两盏灯两个影子 → 空投（先定松手点）→ 自己按松手 → 算 → 练习
import { open, sections, practice, chips, $, one, press, Moves, ORANGE, BLUE } from './lab.js';
import { TASKS, judge } from './k23.tasks.js';
import { L } from './k23.letters.js';
const lab = open(23, L), { runThrow } = Moves, N = [1, 2, 3];
/** 图：横着的速度是一条平线，竖着的速度是一条斜线 */
const chart = (R, t, t1 = 4, v1 = 40) => { const k = Math.min(Math.max(t, 0), R.land.t), s = R.at(k); return { t1, v1, vs: 10, lines: [{ p: [{ t: 0, v: R.v }, { t: k, v: R.v }], c: ORANGE }, { p: [{ t: 0, v: 0 }, { t: k, v: s.vy }], c: BLUE }], dots: [{ t: k, v: R.v, c: ORANGE }, { t: k, v: s.vy, c: BLUE }], texts: [{ t: t1 * .98, v: R.v, dy: -7, a: 'right', s: `横着：一直 ${R.v}`, c: ORANGE }, ...(k > 1.2 ? [{ t: k, v: s.vy, dx: 8, dy: 4, a: 'left', s: '竖着', c: BLUE }] : [])] }; };

const pair = (v, lamp) => {
  const a = runThrow({ v: 0 }), b = runThrow({ v }), Z = lamp ? -9 : -3.6, zo = 2.4;
  return { t0: 0, T: 3.8, rate: lamp ? .5 : 1, frame(t) {
    const p = a.at(t), q = b.at(t), done = N.filter((n) => t >= n - 1e-6), labels = [], land = t >= 3 - 1e-6;
    for (const n of done) { const y = 45 - 5 * n * n, x = v * n; if (lamp) { labels.push({ x, y: -2.4, z: zo, text: `${x} 米` }, { x: 0, y: y + 1.2, z: zo + 9, text: `掉了 ${5 * n * n} 米`, cls: 'blue' }); } else if (n < 3 || !land) labels.push({ x: x + 1, y: y + 4.6, z: zo, text: `${n} 秒` }); }
    if (land && !lamp) labels.push({ x: v * 1.5, y: 7, z: zo, text: '同时落地', cls: 'good' }, { x: v * 3, y: -3, z: zo, text: `${v * 3} 米`, cls: 'flag' });
    return { view: { world: 'cliff', cam: { mode: lamp ? 'lamp' : 'all', yaw: lamp ? .85 : .4, el: lamp ? .16 : .08, c: [lamp ? 14 : 18, 22, 0], w: lamp ? 56 : 66, h: 57 }, balls: [{ x: BL(p.x), y: p.y, z: Z, c: BLUE }, { x: q.x, y: q.y, z: zo, c: ORANGE, lamp }], ghosts: [0, ...done].flatMap((n) => (n === 3 ? [] : [{ x: BL(0), y: 45 - 5 * n * n, z: Z, c: BLUE }, { x: v * n, y: 45 - 5 * n * n, z: zo, c: ORANGE }])), labels }, chart: chart(b, t), read: `离开崖边 ${one(Math.min(t, 3))} 秒` };
  } };
};
const BL = (x) => x + 1.6;               // 蓝球贴着崖壁外面掉
let v1 = 10, look = pair(10), lamp = pair(10, true);
const say1 = () => { $('say1').textContent = `横着每秒 ${v1} 米：3 秒落地，落在 ${v1 * 3} 米远。`; };
$('go1').addEventListener('click', () => lab.show(look, { play: true }));
$('v1').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { v1 = +b.dataset.v; press($('v1'), b); look = pair(v1); say1(); lab.show(look, { play: true }); })); say1();
$('go2').addEventListener('click', () => lab.show(lamp, { play: true }));

// ---------------------------------------------------------------- 空投。松手之前包裹挂在无人机下面
const LEAD = 1.5;
export const fly = ({ rec, v, from, h = 45, target, flag, flagName = '松手', done, w = 118 }) => ({
  t0: rec ? -LEAD : 0, T: rec ? rec.T : 0, rate: rec ? .8 : 1,
  frame(t) {
    const go = rec ? t : -LEAD, dx = from + v * go, s = rec && t >= 0 ? rec.at(t) : { x: dx, y: h, vy: 0 }, land = rec && t >= rec.land.t - 1e-6, labels = [], hh = Math.max(h, 45) + 14;
    if (flag != null) labels.push({ x: flag, y: 53, text: `${flagName}：第 ${flag} 米`, cls: 'flag' }); if (target != null) labels.push({ x: target, y: -4.5, text: '靶子' }); if (land) labels.push({ x: s.x, y: 8, text: `落在第 ${one(s.x)} 米`, cls: done ? 'good' : 'bad' });
    const path = []; if (rec && t > 0) for (let n = 1; n <= Math.min(Math.floor(t + 1e-6), Math.ceil(rec.land.t) - 1); n++) path.push({ x: rec.at(n).x, y: rec.at(n).y, c: '#b98a55' }, { x: from + v * n, y: h + 2.4, c: '#8c979f' });
    return { view: { world: 'cliff', open: true, cam: { mode: 'air', yaw: 0, el: .1, c: [48, hh / 2 - 4, 0], w, h: hh + 6 }, drone: { x: dx, y: h }, box: { x: s.x, y: s.y }, target, flag, ghosts: path, labels }, chart: rec ? chart(rec, t, 5, 50) : { t1: 5, v1: 50, vs: 10, lines: [], dots: [{ t: 0, v, c: ORANGE }], texts: [{ t: .15, v, dy: -7, a: 'left', s: `横着：一直 ${v}`, c: ORANGE }] }, read: `飞机每秒 ${v} 米，${h} 米高` };
  },
});
let x3 = 90, sc3 = null; const s3 = $('s3'), put3 = (x, keep) => { x3 = x; s3.value = x; $('s3o').textContent = `第 ${x} 米`; if (!keep) ready3(); };
const place = (set, min = 0, max = 100) => ({ min, max, set, plane: 'z', map: (p) => p.x });
function ready3() { sc3 = fly({ v: 20, from: x3, target: 90, flag: x3 }); lab.show(sc3); lab.placing(place(put3)); }
s3.addEventListener('input', () => put3(+s3.value)); put3(90, true);
$('go3').addEventListener('click', () => {
  const rec = runThrow({ v: 20, x0: x3 }), miss = rec.land.x - 90, ok = Math.abs(miss) <= 3; $('say3').textContent = '放行！';
  sc3 = { ...fly({ rec, v: 20, from: x3, target: 90, flag: x3, done: ok }), onEnd: () => { $('say3').textContent = ok ? '正中靶子！包裹落地要 3 秒，这 3 秒里又往前走了 60 米。' : x3 >= 85 ? `飞过了 ${one(miss)} 米。松手以后，包裹还跟着飞机一样快地往前走。` : miss > 0 ? `飞过了 ${one(miss)} 米。要再早一点松手。` : `还差 ${one(-miss)} 米。要再晚一点松手。`; } }; lab.show(sc3, { play: true }); lab.placing(place(put3));
});

// ---------------------------------------------------------------- 自己按松手
let run4 = null, hits = 0, n4 = 0, lv = 0; const V4 = [[20, 90], [10, 70], [25, 95], [15, 80]];
const idle4 = () => fly({ v: V4[lv % 4][0], from: 0, target: V4[lv % 4][1] }); const chip4 = () => chips('chips4', [[`投了 ${n4} 次`, false], [`中了 ${hits} 次`, hits > 0]]); chip4();
let sc4 = idle4();
const drop = () => { if (run4 && run4.at == null && run4.x > -10) { run4.at = run4.x; run4.rec = runThrow({ v: run4.v, x0: run4.x }); run4.t = 0; $('drop4').disabled = true; } };
$('go4').addEventListener('click', () => {
  const [v, target] = V4[lv++ % 4], me = run4 = { v, target, x: -18, at: null, t: 0 }; $('go4').disabled = true; $('drop4').disabled = false; $('say4').textContent = `飞机每秒 ${v} 米。看准了……`;
  sc4 = { t0: 0, T: 0, live: (dt) => { if (run4 !== me) return; const d = dt * .5; if (me.at == null) { me.x += v * d; if (me.x > 112) end4(me, null); } else { me.t += d; if (me.t >= me.rec.land.t + .3) end4(me, me.rec.land.x - target); } }, frame: () => fly({ rec: me.rec || null, v, from: me.at ?? me.x + v * LEAD, target, flag: me.at == null ? undefined : Math.round(me.at) }).frame(me.t) }; lab.show(sc4);
});
function end4(me, miss) {
  run4 = null; $('go4').disabled = false; $('go4').textContent = '换个靶子，再飞一次'; $('drop4').disabled = true; if (miss == null) { $('say4').textContent = '没松手，飞过去了。再来一次。'; sc4 = idle4(); lab.show(sc4); return; }
  n4++; const ok = Math.abs(miss) <= 5; if (ok) hits++; chip4(); $('say4').textContent = `${ok ? '中了！' : miss > 0 ? `飞过了 ${one(miss)} 米。` : `还差 ${one(-miss)} 米。`}要提前 ${me.v} × 3 = ${me.v * 3} 米松手，也就是第 ${me.target - me.v * 3} 米。`; sc4 = fly({ rec: me.rec, v: me.v, from: me.at, target: me.target, flag: Math.round(me.at), done: ok }); lab.show(sc4, { end: true });
}
$('drop4').addEventListener('pointerdown', drop); $('drop4').addEventListener('click', drop); addEventListener('keydown', (e) => { if (e.key === ' ' && run4) { e.preventDefault(); drop(); } });

const sceneQ = (q, x, J) => fly({ rec: J?.rec, v: q.kind === 'speed' ? x : q.v, from: q.kind === 'drop' ? x : q.from, h: q.h, target: q.kind === 'spot' ? x : q.target, flag: q.kind === 'speed' ? q.from : q.kind === 'drop' ? x : 0, done: J?.ok, w: 122 });
const prac = practice(23, lab, { TASKS, judge, scene: sceneQ, place: (q, put) => (q.kind === 'speed' ? null : place(put, q.min, q.max)), note: '橙线和靶子可以直接在画面上拖。差 2 米以内都算中。' });
const sum = fly({ rec: runThrow({ v: 20, x0: 30 }), v: 20, from: 30, target: 90, flag: 30, done: true });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === lamp, () => lab.show(lamp, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => !!run4, () => { sc4 = idle4(); lab.show(sc4); }], b5: [() => false, () => lab.show(sum, { play: true })], b6: [prac.mine, prac.enter] }, () => { if (run4) { run4 = null; $('go4').disabled = false; $('drop4').disabled = true; $('say4').textContent = '刚才那趟没飞完。按“起飞”再来。'; } });
window.__lab = { lab, prac, put3, sc: { look, lamp, sum }, get run4() { return run4; } };
