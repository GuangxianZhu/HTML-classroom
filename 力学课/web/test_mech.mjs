// 自检：node test_mech.mjs
// 1) 课程表前后接得上；2) 文案和猜题里写死的数字；3) 每课的练习题跑几百遍：选项不重复、答案在里面、数值对得上。
import fs from 'fs';
import * as M from './src/mech.js';
import { LESSONS, known, KIDS, BOOKS } from './src/course.js';
import { BGEN } from './src/books/problems.js';
import { KGEN } from './src/kids/problems.js';
import { GEN } from './src/problems.js';
import * as P from './src/world/params.js';
import { runBrake, newCar, stepCar } from './src/world/sim.js';
import { TASKS, judge } from './src/kids/k12.tasks.js';
import * as W from './src/world/work.js';
import * as Q from './src/world/push.js';
import { runThrow, runTurn, runOrbit, runCrash, runHit, lay, ringPath, newTurn, stepTurn } from './src/world/moves.js';

let pass = 0, fail = 0;
const ok = (name, c, d = '') => { if (c) pass++; else fail++; console.log(`${c ? '  ok ' : 'FAIL '} ${name}${d ? '  ' + d : ''}`); };
const near = (name, x, want, tol) => ok(name, Math.abs(x - want) <= tol, `${(+x).toFixed(3)}（文案写 ${want}）`);

console.log('— 课程表');
ok('27 课，编号 1～27 连续', LESSONS.length === 27 && LESSONS.every((l, i) => l.n === i + 1));
const ready = LESSONS.filter((l) => l.ready);
ok('做好的课是从第 1 课开始连续的', ready.every((l, i) => l.n === i + 1));
ok('做好的课都有“学会的一句话”，下一课开头要用', ready.every((l) => l.got && l.got.length > 10));
ok('每课都有“这一课回答的问题”', LESSONS.every((l) => l.ask && l.ask.length > 5));
for (const l of ready) ok(`第 ${l.n} 课的页面和脚本都在`, fs.existsSync(`src/lessons/${String(l.n).padStart(2, '0')}.html`) && fs.existsSync(`src/lessons/${String(l.n).padStart(2, '0')}.js`));
ok('第 5 课学完认识 x、v、a 三个量', [...known(5)].sort().join() === 'a,v,x');

console.log('— 文案里的数字');
const T1 = M.tripTime(M.TRIP1), end = M.trip(M.TRIP1, T1);
ok('第 1 课：最远开到 40 m', Math.abs(M.trip(M.TRIP1, 4).x - 40) < 1e-9);
ok('第 1 课：停在便利店门口（30 m），位移 30 m、路程 50 m', end.x === M.STORE && end.x === 30 && end.path === 50);
near('第 1 课：半径 40 m 的一圈约 251 m', 2 * Math.PI * 40, 251, 0.5);
near('第 2 课：整趟平均速度约 4.3 m/s', end.x / T1, 4.3, 0.05);
near('第 2 课：整趟平均速率约 7.1 m/s', end.path / T1, 7.1, 0.05);
ok('第 2 课：Δt 缩到 0.003 s，连线斜率和速度表差不到 0.01 m/s', Math.abs(M.avgV((t) => M.accelX(2.5, t), 4, 0.003) - 2.5 * 4) < 0.01);
near('第 2 课：100 km/h 每秒约 5.8 个车身', 100 / 3.6 / M.CAR.len, 5.8, 0.05);
near('第 3 课：0→100 用 11 s，平均约 2.5 m/s²', 100 / 3.6 / 11, 2.5, 0.03);
near('第 3 课：2.5 m/s² 每秒涨 9 km/h', 2.5 * 3.6, 9, 1e-9);
near('第 4 课：60 km/h 开 30 s 约 500 m', 60 / 3.6 * 30, 500, 1);
near('第 4 课：0→100 用 11.1 s、2.5 m/s²，约 154 m', M.xAt(0, 2.5, 11.1), 154, 0.5);
ok('第 4 课：切成 80 条，差距 1% 左右', (() => { const VF = (t) => 40 * (1 - Math.exp(-t / 12)), ex = 40 * (16 - 12 * (1 - Math.exp(-16 / 12))); const r = Math.abs(ex - M.strips(VF, 0, 16, 80)) / ex; return r > 0.005 && r < 0.015; })());
ok('第 5 课：车速翻倍，刹车距离 4 倍', Math.abs(M.stopping(30, 0, 7).db / M.stopping(15, 0, 7).db - 4) < 1e-9);
near('第 5 课：60 km/h、0.8 s 反应约 13 m', M.stopping(60 / 3.6, 0.8, 7).dr, 13, 0.4);
ok('第 5 课：v² − v₀² = 2ax 和前两个公式一致', Math.abs(M.xByV(20, 8, -3) - M.xAt(20, -3, 4)) < 1e-9);
near('第 5 课：20 m/s、5 m/s²，6 s 内实际 40 m', M.brakeDist(20, 5, 6), 40, 1e-9);
near('第 5 课：硬代公式得 30 m', M.xAt(20, -5, 6), 30, 1e-9);
ok('第 5 课：干路 60 km/h、0.8 s 能在 45 m 内停住；120 km/h 停不住', M.stopping(60 / 3.6, 0.8, M.ROAD.dry).d < 45 && M.stopping(120 / 3.6, 0.8, M.ROAD.dry).d > 45);

console.log('— 练习题（每个出题函数跑 400 遍）');
for (const l of ready) {
  const gens = GEN[l.n];
  ok(`第 ${l.n} 课有 5 个出题函数`, gens?.length === 5);
  gens.forEach((gen, k) => {
    let bad = '';
    for (let s = 1; s <= 400 && !bad; s++) {
      const q = gen(M.rng(s * 7919 + k));
      if (!q.q || q.opts.length !== 4) bad = `选项不是 4 个（种子 ${s}）：${JSON.stringify(q.opts)}`;
      else if (new Set(q.opts).size !== 4) bad = `选项有重复（种子 ${s}）：${q.opts.join(' | ')}`;
      else if (!(q.ans >= 0 && q.ans < 4)) bad = '答案下标不对';
      else if (!q.why || /NaN|undefined|Infinity/.test(q.q + q.opts.join('') + q.why)) bad = `有 NaN / undefined（种子 ${s}）：${q.q} ${q.opts.join('|')}`;
      else if (typeof q.val === 'number') {
        const m = q.opts[q.ans].replace('−', '-').match(/^-?\d+(\.(\d+))?/);
        const tol = m ? 0.5 * 10 ** -(m[2] ? m[2].length : 0) + 1e-9 : 0;
        if (m && Math.abs(parseFloat(m[0]) - q.val) > tol) bad = `正确选项 ${q.opts[q.ans]} 和数值 ${q.val} 对不上（种子 ${s}）`;
      }
    }
    ok(`第 ${l.n} 课第 ${k + 1} 题`, !bad, bad);
  });
}

console.log('— 启蒙篇：课表');
ok('启蒙篇 36 小课，编号连续', KIDS.length === 36 && KIDS.every((k, i) => k.n === i + 1));
ok('每小课都有问题、一句话、对应的高中课', KIDS.every((k) => k.ask && k.got && LESSONS.some((l) => l.n === k.back)));
ok('每小课最多 2 个新词', KIDS.every((k) => (k.words || []).length <= 2));
const kready = KIDS.filter((k) => k.ready);
for (const k of kready) ok(`启 ${k.n} 的页面和脚本都在`, ['html', 'js'].every((e) => fs.existsSync(`src/kids/k${String(k.n).padStart(2, '0')}.${e}`)));

console.log('— 启蒙篇：页面上的字（读者只有小学数学）');
// 孩子在页面上看得到的字：正文（去掉标签）+ 脚本里带中文的字符串 + 课表里显示的那几栏。“以后课本上会这样写”那一栏不算。
const strip = (h) => h.replace(/<details class="later">[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, '\n').replace(/&[a-z]+;/g, ' ');
const jsText = (src) => [...src.matchAll(/(['`])((?:\\.|(?!\1)[^\\])*?)\1/g)].map((m) => m[2]).filter((x) => /[一-鿿]/.test(x) && !/=>| \? |\.join\(|\?\./.test(x)).map((x) => strip(x.replace(/\$\{[^}]*\}/g, '8'))).join('\n');
const common = jsText(fs.readFileSync('src/kid.js', 'utf8')), labText = jsText(fs.readFileSync('src/kids/lab.js', 'utf8'));
const pushText = jsText(fs.readFileSync('src/kids/push.js', 'utf8')), workText = jsText(fs.readFileSync('src/kids/work.js', 'utf8'));
const TERMS = { 位置时间图: /位置-时间图/, 速度时间图: /速度-时间图/, 速度: /(?<!加)速度(?!表|-时间图)/, 加速度: /加速度/, 位移: /位移/, 路程: /路程/, 刹车距离: /刹车距离/, 反应距离: /反应距离/, 质量: /质量/, 合力: /合力/, 重力: /重力/, 摩擦力: /摩擦力/, 动能: /动能/, 能量: /能量/, 功率: /功率/, 动量: /动量/ };
const named = (n) => new Set(KIDS.filter((k) => k.n <= n).flatMap((k) => k.words || []).map((w) => w.replace('-', '')));
for (const k of kready) {
  const id = String(k.n).padStart(2, '0');
  const html = fs.readFileSync(`src/kids/k${id}.html`, 'utf8'), js = fs.readFileSync(`src/kids/k${id}.js`, 'utf8') + (k.lab ? fs.readFileSync(`src/kids/k${id}.tasks.js`, 'utf8') + ['index', 'view3', 'view2', 'acts', 'sets', 'bench', 'bench2'].map((f) => fs.readFileSync(`src/stage/${f}.js`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, '').replace(/\$\{[^}]*\}/g, '')).join('\n') : '');
  const prev = KIDS.find((x) => x.n === k.n - 1), next = KIDS.find((x) => x.n === k.n + 1);
  const body = strip(html), shown = [body, jsText(js), common, k.lab ? labText : '', k.lab && k.seg === 2 ? pushText : '', k.lab && k.n >= 28 && ![32, 33].includes(k.n) ? pushText + '\n' + workText : '', k.title, k.ask, k.got, prev?.got, prev?.title, next?.ask, next?.title].filter(Boolean).join('\n');
  const bad = shown.match(/[A-Za-z]+|Δ|斜率|切线|₀|²|匀加速|坐标|横轴|纵轴/g)?.filter((w) => !/^(px|py)$/.test(w));
  ok(`启 ${k.n}：没有字母和高中记号`, !bad?.length, bad ? [...new Set(bad)].join(' ') : '');
  const used = Object.entries(TERMS).filter(([, re]) => re.test(shown.replace(new RegExp(`${prev?.got ?? '\\0'}`), ''))).map(([w]) => w);
  const miss = used.filter((w) => !named(k.n).has(w));
  ok(`启 ${k.n}：用到的词都起过名字（${used.join('、') || '无'}）`, !miss.length, miss.join('、'));
  const sents = (body + '\n' + jsText(js)).split(/[。！？；\n]/).map((x) => x.replace(/\s/g, '')).filter((x) => x.length);
  const long = sents.filter((x) => x.length > 30);
  ok(`启 ${k.n}：每句不超过 30 个字`, !long.length, long.slice(0, 3).join(' | '));
  if (k.lab) ok(`启 ${k.n}：舞台课里没有选择题和猜题`, !/guess|kidQuiz|KGEN/.test(html + js));
  const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => strip(m[1]).split(/[。！？]/).filter((x) => x.trim()).length);
  ok(`启 ${k.n}：每段不超过 3 句`, paras.every((c) => c <= 3), `最多 ${Math.max(...paras)} 句`);
}
ok('启 4：示范那趟拍 8 张（第 0～7 秒）', M.tripTime(M.TRIP1) === 7);
ok('启 6：前 3 秒紫车在前面，第 4 秒并排，第 5 秒红车在前', [1, 2, 3].every((t) => 20 + 10 * t > 15 * t) && 20 + 10 * 4 === 15 * 4 && 15 * 5 > 20 + 50);
ok('启 6：3 秒红车走 45 米、紫车走 30 米', 15 * 3 === 45 && 10 * 3 === 30);
ok('启 6：滑块默认值不是答案（第 4 秒追上，不是第 3 秒）', 20 / (15 - 10) === 4);
ok('启 7：36 千米每小时是每秒 10 米，表上的数 = 每秒几米 × 3.6', 36000 / 3600 === 10 && [18, 36, 72, 108].every((v, i) => v * 5 / 18 === [5, 10, 20, 30][i]));
ok('启 9：三种踩法 5 秒后是每秒 5、10、15 米；每秒 20 米轻刹 4 秒停、急刹 2 秒停', [1, 2, 3].every((x) => x * 5 === [5, 10, 15][x - 1]) && 20 / 5 === 4 && 20 / 10 === 2);
ok('启 11：每秒涨 2 开 4 秒，1 + 3 + 5 + 7 = 16 = 4 × 8 ÷ 2；8 秒是 64，4 倍', 1 + 3 + 5 + 7 === 16 && 4 * 8 / 2 === 16 && 8 * 16 / 2 === 64);
// 舞台课（启 12）直接跑动画用的那份物理，不另写公式
const full = (v, road, wall = 70) => runBrake({ v, react: P.REACT, brake: P.FULL_BRAKE, road, wall }), soft = (v) => runBrake({ v, brake: P.SOFT_BRAKE });
ok('启 12：没踩死每秒掉 5，10 / 20 / 30 的刹车距离是 10 / 40 / 90 米，2 / 4 / 6 秒停住', [10, 20, 30].every((v, i) => { const R = soft(v); return Math.abs(R.stop.x - [10, 40, 90][i]) < 1e-6 && Math.abs(R.stop.t - [2, 4, 6][i]) < .01; }));
ok('启 12：路障 70 米，干 / 湿 / 冰最快每秒 25 / 20 / 10 米，再快 5 就撞', [['dry', 25], ['wet', 20], ['ice', 10]].every(([r, v]) => !full(v, r).hit && full(v + 5, r).hit > 0));
ok('启 12：湿路每秒 20 米，反应 20 + 刹车 50，正好 70', (() => { const R = full(20, 'wet'); return Math.abs(R.xBrake - 20) < 1e-6 && Math.abs(R.stop.x - 70) < 1e-6; })());
ok('启 12：车带着的劲 = 轮胎拖掉的功（逐步累加，误差不到千分之一）', ['dry', 'wet', 'ice'].every((road) => { const s = newCar({ v: 20 }); let W = 0; while (s.v > 0) { const x = s.x; stepCar(s, { brake: P.FULL_BRAKE, road }); W += P.ROADS[road].grip * (s.x - x); } return Math.abs(W / (1000 * 400 / 2) - 1) < 1e-3; }));
ok('启 12：记录能倒回，任一时刻的位置和算式一致', (() => { const R = soft(20); return [0.3, 1, 2.77, 3.9].every((t) => Math.abs(R.at(t).x - (20 * t - 2.5 * t * t)) < .001); })());
ok('舞台：点头往前低（刹车时 pitch 为正，不超过 4 度），停稳后回到平的', (() => { const R = runBrake({ v: 20, brake: P.FULL_BRAKE, settle: 3 }); return R.at(1.5).pitch > .02 && Math.max(...R.f.map((q) => q.pitch)) < .07 && Math.abs(R.last.pitch) < .002; })());
{
  let bad = '';
  TASKS.forEach((f, k) => { for (let s = 1; s <= 200 && !bad; s++) { const q = f(M.rng(s * 7919 + k)), step = q.kind === 'speed' ? 5 : 3, all = q.q + q.how.join('') + (q.name || ''); if (!judge(q, q.ans).ok) bad = `第 ${k + 1} 种，答案 ${q.ans} 判成错：${q.q}`; else if ([-step, step].some((d) => q.ans + d > 0 && judge(q, q.ans + d).ok)) bad = `第 ${k + 1} 种，错的判成对：${q.q}`; else if (!Number.isInteger(q.ans) || q.ans < 0 || q.ans > 100 || /[A-Za-z]|NaN/.test(all)) bad = `第 ${k + 1} 种，数不好用（${q.ans}）：${q.q}`; } });
  ok('启 12：4 种摆牌子练习各跑 200 组，答案判对，差一点判错，都能口算', !bad, bad);
}
// 第 2 批舞台课：文案里的数都从动画用的那份物理里跑出来
const eq = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
ok('启 23：45 米高 3 秒落地；横着每秒 5 / 10 / 15 米落在 15 / 30 / 45 米；竖着和直直掉的一样高', [5, 10, 15].every((v) => { const a = runThrow({ v }), b = runThrow({ v: 0 }); return eq(a.land.t, 3) && eq(a.land.x, 3 * v) && [.4, 1, 2, 2.7].every((t) => eq(a.at(t).y, b.at(t).y) && eq(a.at(t).vx, v)); }));
ok('启 24：圆圈上每秒 10 米，力一直是 4000 牛，车速不变；力一没就直直走，擦着圆圈出去', (() => { const p = ringPath(), a = runTurn({ v: 10, path: p }), c = runTurn({ v: 10, path: p, cut: 25 * Math.PI / 2 }), e = c.last; return a.f.slice(1).every((s) => eq(s.F, 4000, .01) && eq(s.v, 10) && eq(Math.hypot(s.x, s.y - 25), 25, 1e-6)) && Math.abs(e.x - 25) < .1 && e.y > 90; })());
ok('启 25：半径 100 米，每秒 10 / 20 / 30 米要 1000 / 4000 / 9000 牛；半径 50 米每秒 20 米要 8000 牛', [[10, 100, 1000], [20, 100, 4000], [30, 100, 9000], [20, 50, 8000]].every(([v, r, F]) => eq(runTurn({ v, path: lay({ r }) }).need, F, .01)));
ok('启 25：半径 100 米，干 / 湿 / 冰最快每秒 25 / 20 / 10 米，再快 5 就冲出去；急弯每秒 25 米过不去', [['dry', 25], ['wet', 20], ['ice', 10]].every(([road, v]) => !runTurn({ v, path: lay({ r: 100 }), road }).out && runTurn({ v: v + 5, path: lay({ r: 100 }), road }).out) && runTurn({ v: 25, path: lay({ r: 50 }) }).out);
ok('启 25：自己踩油门，从每秒 20.1 到 30 米抓不住以后，车都会在 20 秒内停下或开出去，不会原地转圈', Array.from({ length: 34 }, (_, i) => 20.1 + i * .3).every((v) => { const p = lay({ r: 50, arc: 1.8, lead: 60, out: 20 }), s = newTurn(p, v); while (s.t < 20 && s.v > 0 && !(s.slid && (s.off > 26 || s.ran > 110))) stepTurn(s, p, { grip: 8000 }); return s.t < 20 && s.slid; }));
ok('启 25：干路每秒 28 米、湿路每秒 20 米过得去半径 100 米的弯', !runTurn({ v: 28, path: lay({ r: 100 }) }).out && !runTurn({ v: 20, path: lay({ r: 100 }), road: 'wet' }).out);
ok('启 26：每秒 2 / 4 / 6 千米越落越远，8 正好一圈、一样高，9 / 10 拉长，12 飞走；一圈大约 5000 秒', (() => { const R = [2, 4, 6, 7, 8, 9, 10, 12].map((v) => runOrbit({ v })); return R.slice(0, 4).every((k, i) => k.hit && (!i || k.hit.a > R[i - 1].hit.a)) && R[4].round && eq(R[4].lap.t, 5000, 60) && [5, 6].every((i) => R[i].lap && !R[i].round) && R[7].gone; })());
ok('启 26：能量不漏：转一圈回到原来的高度，误差不到 1 千米', [8, 9, 10].every((v) => eq(runOrbit({ v }).lap.r, 6400, 1)));
ok('启 32：撞前撞后动量一样；货车 1000 / 4000 / 9000 千克撞完每秒 5 / 2 / 1 米；3000 千克每秒 5 米迎面，蓝车每秒 15 米正好停住；0.025 秒', (() => { const c = (o) => runCrash({ m1: 1000, v1: 10, ...o }), same = (R) => R.f.every((s) => eq(R.m1 * s.va + R.m2 * s.vb, R.m1 * R.v1 + R.m2 * R.v2, 1e-3)); const A = [1000, 4000, 9000].map((m2) => c({ m2 })), B = c({ m2: 3000, v2: -5, v1: 15 }); return A.every((R, i) => eq(R.u, [5, 2, 1][i]) && same(R)) && B.u === 0 && same(B) && eq(A[0].dt, .025, 1e-4); })());
ok('启 32：少掉的动能 = 推的力 × 压瘪的长度', (() => { const R = runCrash({ m1: 1000, v1: 10, m2: 1000 }); return eq(P.BUMP * R.last.dent, 25000, 50); })());
ok('启 33：硬撞 0.01 秒 50000 牛，气囊 0.1 秒 5000 牛，力 × 时间都是 500', (() => { const a = runHit({ v: 10, bag: false }), b = runHit({ v: 10, T: .1 }), I = (R) => R.f.reduce((s, q, i) => s + (i ? R.f[i - 1].F * (q.t - R.f[i - 1].t) : 0), 0); return eq(a.peak, 50000, 1) && eq(b.peak, 5000, 1) && !b.wheel && eq(b.t2 - b.t1, .1, .001) && eq(I(a), 500, 30) && eq(I(b), 500, 10); })());
const LABS = {}; for (const n of [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36]) LABS[n] = await import(`./src/kids/k${n}.tasks.js`);
ok('启 33：每秒 5 / 10 / 20 米，气囊最软能用 0.20 / 0.10 / 0.05 秒，力是 1250 / 5000 / 20000 牛', [[5, 20], [10, 10], [20, 5]].every(([v, k]) => LABS[33].softest(v) === k && eq(runHit({ v, T: k / 100 }).peak, 12.5 * v * v * 4, 5)));
for (const [n, K] of Object.entries(LABS)) {
  let bad = ''; K.TASKS.forEach((f, k) => { const seen = new Set(); for (let s = 1; s <= 200 && !bad; s++) { const q = f(M.rng(s * 7919 + k)), key = q.q + q.ans; if (seen.has(key)) continue; seen.add(key); const st = q.step || 1, d = +n === 23 && st === 1 ? 4 : +n === 24 || q.kind === 'where' ? 3 : st, all = q.q + q.how.join('') + q.tag + q.fmt(q.ans) + K.judge(q, q.ans).say, no = (x) => x < q.min || x > q.max || !K.judge(q, x).ok; if (!K.judge(q, q.ans).ok) bad = `第 ${k + 1} 种，答案 ${q.ans} 判成错：${q.q}`; else if (!no(q.ans - d) || !no(q.ans + d) || !no(q.x0)) bad = `第 ${k + 1} 种，错的判成对：${q.q}`; else if (q.ans < q.min || q.ans > q.max || /[A-Za-z]|NaN|undefined/.test(all)) bad = `第 ${k + 1} 种，数不好用：${all}`; } });
  ok(`启 ${n}：4 种练习各抽 200 次，答案判对，差一点判错，滑块开头不是答案`, !bad && K.TASKS.length === 4, bad);
}
ok('启 14：每秒 10 米松油门，每秒掉 5 / 2 / 0.5，滑 10 / 25 / 100 米；一点不拖就不停；冰冰柏停在第 40 米，冰冰沙停在第 28 米', (() => { const f = (l) => Q.runCoast({ legs: l }).halt.x, seg = (...a) => [...a.map((x, i) => [10 * i + 10, x]), [1e9, 2]]; return [5, 2, .5].every((d, i) => eq(f([[1e9, d]]), [10, 25, 100][i], .01)) && Q.runPush({ v: 10, T: 60 }).last.v === 10 && eq(f(seg(.5, .5, 2)), 40, .05) && eq(f(seg(.5, .5, 5)), 28, .05); })());
ok('启 20：走 10 米升高 3 米往下拉 3000 牛；湿路最陡停在 4 米、冰面 1 米；升 2 米的坡，空车推 2000、满车 4000 正好稳住；两块长方形一样大', Q.slopePull(3) === 3000 && ['wet', 'ice'].every((road, i) => { const h = [4, 1][i], a = Q.runPark({ rise: h, road }), b = Q.runPark({ rise: h + 1, road }); return a.held && a.last.x === 0 && !b.held && b.last.x > 0; }) && Q.runClimb({ rise: 2, push: 2000 }).last.v === 2 && Q.runClimb({ rise: 2, push: 4000, m: 2000 }).last.v === 2 && 10000 * 3 === 3000 * 10);
ok('启 13：45 米 3 秒落地，每秒 30 米；第 1 / 2 / 3 秒掉 5 / 15 / 25 米；20 / 45 / 80 米是 2 / 3 / 4 秒；每秒 30 米往上扔正好到 45 米', (() => { const R = Q.runFall({ y: 45 }); return eq(R.land.t, 3) && eq(R.land.v, 30) && [1, 2, 3].every((n) => eq(R.at(n - 1).y - R.at(n - 1e-9).y, 10 * n - 5, .001)) && [[20, 2], [45, 3], [80, 4]].every(([h, t]) => eq(Q.runFall({ y: h }).land.t, t)) && eq(Q.runFall({ v: 30 }).top.y, 45) && eq(Q.runFall({ v: 30 }).land.v, 30); })());
ok('启 15：1 格力（80）拉 20 / 40 / 80 千克 2 秒，每秒涨 4 / 2 / 1；80 千克要 4 格才每秒涨 4', [[20, 80, 8], [40, 80, 4], [80, 80, 2], [80, 320, 8]].every(([m, F, v]) => eq(Q.runPush({ m, push: F, T: 2 }).last.v, v)));
ok('启 16：1 千克 1 牛每秒涨 1，2 千克 6 牛每秒涨 3；1000 千克推 4000 牛，5 秒到每秒 20 米', [[1, 1, 1, 1], [2, 6, 1, 3], [1000, 4000, 5, 20]].every(([m, F, t, v]) => eq(Q.runPush({ m, push: F, T: t }).last.v, v)) && 1000 * 5 === 5000 && 3000 / 6000 === .5);
ok('启 17：推 3000 拖 1000，5 秒从 10 到 20；拖 3000 推 1000 每秒掉 2；货车推 500 / 1000 / 2000 / 3500 稳在每秒 10 / 20 / 30 / 40 米', eq(Q.runPush({ v: 10, push: 3000, drag: 1000, T: 5 }).last.v, 20) && eq(Q.runPush({ v: 10, push: 1000, drag: 3000, T: 3 }).last.v, 4) && Q.runPush({ v: 10, push: 3000, drag: 3000, T: 4 }).last.v === 10 && [[500, 10], [1000, 20], [2000, 30], [3500, 40]].every(([F, v]) => eq(Q.vanEnd(F), v, .01) && eq(Q.runVan(F, 900).last.v, v, .3)));
ok('启 18：3 / 7 千克用 30 / 70 牛托住，月球上 6 千克用 10 牛；5 米高，地球 1 秒、月球 2.4 秒；1200 牛的人在月球上 200 牛', [[3, 30, P.G], [7, 70, P.G], [6, 10, P.MOON]].every(([m, F, g]) => eq(Q.runHold({ m, F, g }).last.y, 2)) && eq(Q.runFall({ y: 5 }).land.t, 1) && eq(Q.runFall({ y: 5, g: P.MOON }).land.t, 2.4, .06) && eq(120 * P.MOON, 200));
ok('启 19：没打滑蹬多大推多大，蹬过头只剩六成；冰面轻踩 5 秒走 12.5 米，狠踩 7.5 米；冰面刹车距离是干路 8 倍', eq(Q.runStart({ kick: 1000, road: 'ice', T: 5 }).last.x, 12.5, .01) && eq(Q.runStart({ kick: 4000, road: 'ice', T: 5 }).last.x, 7.5, .01) && Q.tyre(8000, 8000).F === 8000 && eq(...['ice', 'dry'].map((road, i) => runBrake({ v: 20, brake: P.FULL_BRAKE, road }).stop.x * [1, 8][i]), .1));
ok('启 21：240 牛推 0.25 秒，小孩每秒 2 米、大人 1 米；两车各 1000 千克地面推 4000，绳子 2000；空车最多推 6000、后车 2000 千克最多 4500，再多 500 就断', (() => { const s = Q.runSkate({}), t = (push, m2) => Q.runTow({ push, m2, rope: P.ROPE }); return eq(s.v1, 2) && eq(s.v2, 1) && eq(Q.runTow({ push: 4000 }).pull, 2000) && !t(6000, 1000).snap && t(6500, 1000).snap && !t(4500, 2000).snap && t(5000, 2000).snap; })());
ok('启 22：上楼秤 600 / 500 / 400 牛，下楼反过来；一趟 7 秒走 20 米；往下每秒涨 4 / 10，秤上 300 / 0', (() => { const u = Q.trip(true), d = Q.trip(false), N = (R) => [1, 3, 6].map((t) => R.at(t).N).join(); return N(u) === '600,500,400' && N(d) === '400,500,600' && eq(u.last.y, 20) && eq(d.last.y, 0) && u.last.t === 7 && Q.scaleN(-4) === 300 && Q.scaleN(-10) === 0; })());
ok('启 26：每秒 8 千米飞 1 秒，地面大约弯下去 5 米（地球半径 6400 千米）；绕 40000 千米要 5000 秒', Math.abs(8000 * 8000 / (2 * 6400000) - 5) < 0.1 && 40000 / 8 === 5000);
ok('启 27：100 牛推 8 米要 4 秒、400 牛推 2 米要 1 秒，推完都是每秒 4 米；木板 5 米正好 100 牛', [[100, 8, 4], [200, 4, 2], [400, 2, 1], [800, 1, .5]].every(([F, d, t]) => { const R = W.runSled({ F, d }); return eq(R.v1, 4) && eq(R.t1, t) && eq(R.last.W, 800); }) && 500 / 5 === 100 && 500 / 4 > 100);
ok('启 28：2000 牛推 25 / 100 米到每秒 10 / 20 米，第二辆用 10 秒；5000 牛刹车 10 / 40 / 90 米；4000 千克每秒 10 米和 1000 千克 20 米停在一起', [[25, 10], [100, 20]].every(([d, v]) => eq(Q.runPush({ push: (s) => (s.x < d - 1e-9 ? 2000 : 0), T: 12 }).last.v, v, .03)) && [10, 20, 30].every((v, i) => eq(Q.runPush({ v, drag: 5000, T: 20 }).halt.x, [10, 40, 90][i], .01)) && eq(Q.runPush({ m: 4000, v: 10, drag: 5000, T: 20 }).halt.x, 40, .01));
ok('启 29：20 米高的坡，随便什么样子，到底都是每秒 20 米（200 条乱画的坡，误差不到 0.1）；5 / 20 / 45 米是每秒 10 / 20 / 30 米', (() => { const r = M.rng(29); for (let i = 0; i < 200; i++) { const h = [20, ...Array.from({ length: 5 }, (_, k) => r.int(0, k ? 19 : 18)), 0], tr = W.makeTrack(h.map((y, k) => [k * 10, y])), R = W.runTrack({ track: tr, len: tr.L + 5 }); if (!R.done || !eq(R.last.v, 20, .1)) { console.log(h, R.last); return false; } } return [[5, 10], [20, 20], [45, 30]].every(([h, v]) => eq(LABS[29].slide(h).last.v, v, .05)); })());
ok('启 29：山头比 20 米高就冲不过去；每秒 10 / 20 / 30 米冲上坡到 5 / 20 / 45 米', (() => { const tr = W.makeTrack([20, 10, 14, 24, 12, 4, 0].map((y, k) => [k * 10, y])), R = W.runTrack({ track: tr, len: tr.L + 5 }); return !R.done && eq(R.halt.y, 20, .1) && [[10, 5], [20, 20], [30, 45]].every(([v, h]) => eq(LABS[29].climb(v).halt.y, h, .1)); })());
ok('启 30：三样加起来一直不变（误差不到千分之二）；滑下 20 米再刹 40 米停住；铺 30 米剩每秒 10 米，铺 40 米停在坡底', (() => { const all = [LABS[30].roll({ h: 20, flat: 5000 }), LABS[30].roll({ h: 20, rough: 30 }), LABS[30].roll({ h: 20, rough: 40 }), LABS[30].roll({ h: 45, rough: 25, F: 10000 })]; return all.every((R) => R.f.every((q) => eq(q.Ep + q.Ek + q.Q, R.h * 1e4, R.h * 20))) && eq(all[0].halt.s - all[0].tr.L, 40, .2) && eq(all[1].last.v, 10, .05) && (all[2].halt ? eq(all[2].halt.s, 60, .5) : all[2].last.v < .6); })());
ok('启 30：每秒 30 米冲进 60 米沙子路，走 10 米升高 2 米还冲出去，3 米停得住', [0, 1, 2, 3, 4, 5].every((r) => { const w = Math.sqrt(3600 - (6 * r) ** 2), tr = W.makeTrack([[0, 0], [w, 6 * r + 1e-3]]), R = W.runTrack({ track: tr, s: -24, v: 30, drag: (q) => (q.s >= 0 ? 5000 : 0), len: 60 }); return !!R.done === r < 3; }));
ok('启 31：从每秒 10 米掐表，到 20 / 30 / 40 米是第 3 / 8 / 15 秒；爬坡 5000 牛要每秒 10 米、2000 牛要 25 米；电梯 5000 / 10000 / 20000 瓦是 20 / 10 / 5 秒', [[20, 3], [30, 8], [40, 15]].every(([v, t]) => eq(W.runPower({ v: 10, T: 30, to: v }).T, t, .02)) && [[5, 10], [2, 25]].every(([rise, v]) => eq(W.runHillPower({ rise, v }).last.v, v, 1e-6)) && [[5000, 20], [10000, 10], [20000, 5]].every(([p, t]) => W.liftTime({ power: p }) === t));
ok('启 34：一步 5 秒是 40、20、10、5；切 1 / 5 / 10 / 50 步，第 5 秒是 20、23.6、23.9、24.2，真的是 24.3；10 步是第一个差不到 0.5 的', (() => { const f = (n) => W.stepChute({ h: 5 / n, T: 5 }).at(-1)[1], v = W.runChute().at(5).v, r1 = (x) => Math.round(x * 10) / 10; return W.stepChute({ h: 5 }).map((p) => p[1]).join() === '40,20,10,5' && [1, 5, 10, 50].map((n) => r1(f(n))).join() === '20,23.6,23.9,24.2' && r1(v) === 24.3 && v - f(5) > .5 && v - f(10) < .5; })());
ok('启 35：推力和风的力在每秒 50 米碰头；发动机 8 倍或风的力八分之一都是每秒 100 米，2 倍只有 63；稳在 20 / 30 米要 3200 / 10800 瓦', [[10, 5000, 40], [20, 2500, 160], [25, 2000, 250], [40, 1250, 640], [50, 1000, 1000]].every(([v, a, b]) => eq(W.pushAt(v), a) && eq(W.windAt(v), b)) && eq(W.topSpeed(4e5), 100) && eq(W.topSpeed(5e4, .05), 100) && Math.round(W.topSpeed(1e5)) === 63 && eq(W.topSpeed(3200), 20) && eq(W.topSpeed(10800), 30) && eq(W.runPower({ v: 10, wind: .4, T: 110 }).last.v, 50, .1));
ok('启 36：车身 1 秒晃一个来回；没有减震器能量不少（误差不到百分之二），一直晃；3 档 1.3 秒以后不到 1 厘米；每隔 5 米一条时，每秒 5 米最颠', (() => { const E = P.CORNER.k * .0018, R = W.runCorner({ c: 0, y: -.06, v: 0, bumps: [], T: 6 }), g = W.runCorner({ c: 1500, bumps: [1.2] }), w = [4, 5, 6, 7, 8, 9, 10, 11, 12].map((v) => W.swing(LABS[36].washboard(5, v))); return eq(W.period(), 1, .01) && R.f.every((s) => eq(s.Es + s.Ek, E, E * .02)) && W.swing(R, 5) > 5.9 && W.swing(g, 1.3) < 1 && Math.max(...w) === w[1]; })());

console.log('— 启蒙篇：练习题（每个跑 400 遍，数字要能口算）');
for (const k of kready.filter((x) => !x.lab)) {        // 舞台课没有选择题，练习在上面单独查
  const gens = KGEN[k.n];
  ok(`启 ${k.n} 有 4 个出题函数`, gens?.length === 4);
  gens.forEach((gen, j) => {
    let bad = '';
    for (let s = 1; s <= 400 && !bad; s++) {
      const q = gen(M.rng(s * 104729 + j)), all = q.q + q.opts.join('|') + q.why;
      if (q.opts.length !== 4 || new Set(q.opts).size !== 4) bad = `选项不是 4 个不重复的（种子 ${s}）：${q.opts.join(' | ')}`;
      else if (!(q.ans >= 0 && q.ans < 4)) bad = '答案下标不对';
      else if (/NaN|undefined|Infinity/.test(all)) bad = `有 NaN（种子 ${s}）`;
      else if (/[A-Za-z]/.test(all)) bad = `有字母（种子 ${s}）：${all.match(/[A-Za-z]+/)[0]}`;
      else if (!q.neg && /[−-]\s?\d/.test(q.q + q.opts.join('|')) && !/\d\s[−-]\s\d/.test(q.q)) bad = `有负数（种子 ${s}）`;
      else if ((q.q + q.opts.join('|')).match(/\d+(\.\d+)?/g)?.some((x) => /\.\d\d/.test(x))) bad = `数字超过一位小数（种子 ${s}）`;
      else if (typeof q.val === 'number') { const m = q.opts[q.ans].match(/\d+(\.\d+)?/); if (!m || Math.abs(+m[0] - q.val) > 1e-9) bad = `正确选项 ${q.opts[q.ans]} 和 ${q.val} 对不上`; }
    }
    ok(`启 ${k.n} 第 ${j + 1} 题`, !bad, bad);
  });
}

console.log('— 课本对照页');
ok('高中第 1～5 课都有“小课里说 → 课本上写”的表，第一段每一小课都对得上其中一课', LESSONS.filter((l) => l.n <= 5).every((l) => l.map?.length >= 3) && KIDS.filter((k) => (k.seg || 1) === 1).every((k) => LESSONS.find((l) => l.n === k.back)?.map));
ok('启蒙第二到四段，做好的小课都有课本对照页可去（第五段选做，指到第四段那页）', kready.filter((k) => (k.seg || 1) > 1 && k.seg < 5).every((k) => BOOKS.some((b) => b.seg === k.seg)), '');
for (const b of BOOKS.filter((x) => x.ready)) {
  ok(`对照页 ${b.seg}：页面和脚本都在`, ['html', 'js'].every((e) => fs.existsSync(`src/books/t${b.seg}.${e}`)));
  const html = fs.readFileSync(`src/books/t${b.seg}.html`, 'utf8'), cards = [...html.matchAll(/data-k="(\d+)"/g)].map((m) => +m[1]);
  const want = KIDS.filter((k) => k.seg === b.seg).map((k) => k.n);
  ok(`对照页 ${b.seg}：这一段的每一小课都有一张卡片`, want.every((n) => cards.includes(n)), want.filter((n) => !cards.includes(n)).join(' '));
  const gens = BGEN[b.seg];
  ok(`对照页 ${b.seg} 有 5 个出题函数`, gens?.length === 5);
  (gens || []).forEach((gen, j) => {
    let bad = '';
    for (let s = 1; s <= 400 && !bad; s++) {
      const q = gen(M.rng(s * 7919 + j));
      if (!q.q || q.opts.length !== 4 || new Set(q.opts).size !== 4) bad = `选项不是 4 个不同的（种子 ${s}）：${q.opts.join(' | ')}`;
      else if (!(q.ans >= 0 && q.ans < 4) || !q.why || /NaN|undefined|Infinity/.test(q.q + q.opts.join('') + q.why)) bad = `答案或讲解有问题（种子 ${s}）`;
      else if (typeof q.val === 'number') { const m = q.opts[q.ans].match(/\d+(\.\d+)?/); if (!m || Math.abs(+m[0] - q.val) > 1e-9) bad = `正确选项 ${q.opts[q.ans]} 和 ${q.val} 对不上`; }
    }
    ok(`对照页 ${b.seg} 第 ${j + 1} 题`, !bad, bad);
  });
}
console.log(`\n${pass} 项通过，${fail} 项失败`);
process.exit(fail ? 1 : 0);
