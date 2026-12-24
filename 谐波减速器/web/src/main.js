import { P, SPEC, TAU, deform, bodies, ratio, depth, engaged, bendStress, flexCyclesPerHour, fmt } from './core.js';
import { createStage } from './stage.js';

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), still = q.has('still');
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const press = (box, b) => box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));

// ---------- 零件说明 ----------
const INFO = {
  circ: ['刚轮', '外面这圈硬齿，62 个，用螺钉固定在壳体上，不动。'],
  flex: ['柔轮', '薄钢杯，杯口外面有 60 个齿，杯底用螺钉接输出。杯壁只有 0.4 mm 厚，能被压成椭圆，又能传扭矩。'],
  cam: ['波发生器的凸轮', '椭圆形的钢块，装在电机轴上。长半轴只比短半轴长 2 mm，所有动作都从这 2 mm 来。橙色三角指着长轴。'],
  race_out: ['柔性轴承外圈', '薄得能跟着变形的轴承圈，把凸轮的椭圆传给柔轮。它跟着柔轮慢慢走，凸轮在里面高速转。'],
  race_in: ['柔性轴承内圈', '套在凸轮上，被撑成椭圆，跟凸轮一起转。'],
  ball: ['钢球', '23 颗，夹在两个椭圆圈之间滚。有了它们，凸轮高速转时不会直接磨柔轮。'],
  cage: ['保持架', '把钢球隔开，不让它们互相蹭。'],
  shaft: ['电机轴', '带一个键，插进凸轮中间的孔，带着凸轮转。剖视图里按制图习惯不剖开。'],
  motor: ['电机', '转得快、力气小。减速器把它变成转得慢、力气大。'], adapter: ['电机安装板', '把电机、刚轮、壳体夹在一起。'],
  housing: ['壳体', '固定不动，托住刚轮和输出轴承。'], xrb_out: ['交叉滚子轴承外圈', '卡在壳体里，不动。'], xrb_in: ['交叉滚子轴承内圈', '套在输出法兰上，跟手臂一起转。'],
  roller: ['交叉滚子', '相邻两颗的轴线互相垂直，所以一个轴承就能同时扛住推、拉和掰。'], output: ['输出法兰', '用螺钉接在柔轮的杯底，把慢下来的转动交给手臂。'],
  arm: ['手臂', '电机转 30 圈，它反方向转 1 圈。'], retainer: ['压环', '把输出轴承压在壳体里。'],
  bolts_case: ['壳体螺钉', '穿过安装板和刚轮，拧进壳体。'], bolts_out: ['柔轮螺钉', '在杯子里面，把杯底压在输出法兰上，扭矩从这里传出去。'], bolts_arm: ['手臂螺钉', '把手臂固定在输出法兰上。'],
};
Object.assign(INFO, { mark: INFO.cam, motor_face: INFO.motor, arm_hub: INFO.arm, arm_ring: INFO.arm });

// ---------- 三维 ----------
const VN = [['ext', '外观'], ['cut', '剖开'], ['teeth', '看啮合'], ['zoom', '放大齿'], ['trio', '只看三大件'], ['explode', '拆开']];
let S = null, playing = !still, turns = 0, speed = 10 ** -.8;
const raw = atob($('#glb').textContent.trim()), bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));   // gzip 过的 glb
try {
  const glb = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  S = await createStage({ canvas: $('#gl'), glb, still, onPick: showInfo });
  $('#load').remove();
} catch (e) { $('#load').textContent = '三维部分打不开：这个浏览器没有开启 WebGL。下面的平面演示照常能用。'; console.error(e); }

function showInfo(k) {
  if (!INFO[k]) return;
  $('#info').hidden = false; $('#info h3').textContent = INFO[k][0]; $('#info p').textContent = INFO[k][1];
  S.select(Object.keys(INFO).filter((x) => INFO[x] === INFO[k]));
}
$('#info button').onclick = () => { $('#info').hidden = true; S?.select(null); };
function setGlow(v) { S.glow.value = v ? 1 : 0; $('#glow').setAttribute('aria-pressed', !!v); }
function go(v, now) {
  S.setView(v, now); setGlow(S.glow.value);
  $('#views').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
}
for (const [v, n] of VN) { const b = document.createElement('button'); b.textContent = n; b.dataset.v = v; b.onclick = () => S && go(v); $('#views').append(b); }
function setPlay(v) { playing = v; $('#play').textContent = v ? '暂停' : '播放'; $('#play').setAttribute('aria-pressed', v); }
$('#play').onclick = () => setPlay(!playing);
let tint = true;
$('#tint').onclick = (e) => { tint = !tint; S?.setTint(tint); e.target.setAttribute('aria-pressed', tint); };
$('#glow').onclick = () => S && setGlow(!S.glow.value);
$('#sTh').oninput = (e) => { turns = +e.target.value; setPlay(false); hud(); };
$('#sSp').oninput = (e) => { speed = 10 ** e.target.value; hud(); };
$('#sAm').oninput = (e) => { if (S) S.st.amp = +e.target.value; hud(); };
function hud() {
  const th = turns * TAU, a = S ? S.st.amp : 1;
  if (S) S.st.theta = th;
  $('#sTh').value = turns;
  $('#oTh').textContent = turns.toFixed(2) + ' 圈';
  $('#oSp').textContent = `每秒 ${speed < 1 ? speed.toFixed(2) : speed.toFixed(1)} 圈`;
  $('#oAm').textContent = Math.round(a * 100) + '%';
  $('#nIn').textContent = turns.toFixed(2) + ' 圈';
  $('#nOut').textContent = (turns ? '−' : '') + (turns / 30).toFixed(3) + ' 圈';
  $('#nEng').textContent = `${engaged(th, bodies(th).flex, a)} / ${P.zf}`;
}

// ---------- 画布小工具 ----------
const canvases = {};
for (const id of ['c1', 'c2', 'c3', 'c4']) canvases[id] = +$('#' + id).getAttribute('height');
function open(id) {
  const c = $('#' + id), w = c.clientWidth, h = Math.min(canvases[id], Math.max(300, w * (id === 'c1' ? 1 : .8))), r = Math.min(devicePixelRatio || 1, 2);
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  c.style.height = h + 'px';
  const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.font = '14px ' + css('--sans'); g.textAlign = 'left';
  return [g, w, h];
}
const poly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };

// ---------- 一：转一圈欠两个齿 ----------
let t1 = 0, t1to = 0, t1v = 1;
function draw1() {
  const [g, w, h] = open('c1'), k = Math.min(w, h) / 2 / 39, cx = w / 2, cy = h / 2, th = t1 * TAU, f = bodies(th).flex;
  // 长轴起点朝上：模型的 0° 画在正上方，逆时针为正
  const X = ([x, y]) => [cx - y * k, cy - x * k], pol = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  g.fillStyle = css('--cbg'); g.strokeStyle = css('--c'); g.lineWidth = 1.3;
  g.beginPath(); g.arc(cx, cy, 37 * k, 0, TAU);
  SPEC.circ.forEach(([r, a], i) => { const p = X(pol(r, a)); i ? g.lineTo(...p) : g.moveTo(...p); }); g.closePath(); g.fill('evenodd'); g.stroke();
  const ring = (r, n = 180) => Array.from({ length: n }, (_, i) => X(deform(r, TAU * i / n, th)));
  poly(g, SPEC.flex.map(([r, a]) => X(deform(r, a + f, th)))); g.fillStyle = css('--fbg'); g.strokeStyle = css('--f'); g.fill(); g.stroke();
  poly(g, ring(P.flex.bore)); g.fillStyle = css('--card'); g.fill(); g.stroke();
  poly(g, ring(P.cam.r + 3)); g.fillStyle = css('--wbg'); g.strokeStyle = css('--w'); g.fill(); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(...X(pol(P.cam.r + 2.5, th))); g.lineTo(...X(pol(-P.cam.r - 2.5, th))); g.stroke();
  g.fillStyle = css('--w'); g.beginPath(); g.arc(...X(pol(P.cam.r + 1.4, th)), 6, 0, TAU); g.fill();
  const dot = (p) => { g.fillStyle = '#E0261C'; g.beginPath(); g.arc(...p, 5.5, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); };
  dot(X(pol(34.2, 0))); dot(X(deform(P.flex.root + .2, f, th)));
  g.fillStyle = css('--ink2'); g.textAlign = 'center'; g.fillText('长轴', ...X(pol(9, th + .28)));
  $('#r1').innerHTML = `波发生器 ${t1.toFixed(2)} 圈<br>柔轮退了 ${(t1 * 2).toFixed(1)} 个齿<small>= ${fmt(t1 * 12, 1)}°，${Math.abs(t1 - 30) < .001 ? '正好退完一整圈' : '退满 60 个齿才算一圈'}</small>`;
}
$('#b1').onclick = (e) => {
  const t = e.target.dataset.t; if (t === undefined) return;
  if (+t === 0) { t1 = t1to = 0; draw1(); return; }
  if (+t === 30) { t1 = 0; t1to = 30; } else { t1 = t1to % 30; t1to = t1 + +t; if (t1to > 30) { t1 = 0; t1to = +t; } }
  t1v = Math.max(.22, +t / 9);
};

// ---------- 二：一颗齿的路 ----------
let a2 = 0, b2 = 1, play2 = false;
const toothHalf = SPEC.flex_half, tooth = [...toothHalf.map(([r, h]) => [r, -h / r]), ...toothHalf.slice(0, -1).reverse().map(([r, h]) => [r, h / r])];
function draw2() {
  const [g, w, h] = open('c2'), k = Math.min(w / 9.6, h / 5.4), mid = -TAU / P.zc / 2;                  // 0 号槽和 -1 号槽的正中间
  const X = ([x, y]) => { const c = Math.cos(-mid), s = Math.sin(-mid), u = x * c - y * s, v = x * s + y * c; return [w / 2 - v * k, h * .55 - (u - 30.4) * k]; };
  const pol = (r, a) => [r * Math.cos(a), r * Math.sin(a)], th = a2 * Math.PI / 180, f = bodies(th).flex;
  g.fillStyle = css('--cbg'); g.strokeStyle = css('--c'); g.lineWidth = 2;
  const n = SPEC.circ.length / P.zc, seg = [];
  for (let i = -4; i <= 3; i++) for (let j = 0; j < n; j++) { const [r, a] = SPEC.circ[((i + P.zc) % P.zc) * n + j]; seg.push(X(pol(r, a))); }
  g.beginPath(); seg.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.lineTo(-50, -50); g.lineTo(w + 50, -50); g.closePath(); g.fill(); g.stroke();
  const m = SPEC.flex.length / P.zf, wall = [];
  for (let i = -4; i <= 4; i++) for (let j = 0; j < m; j++) { const [r, a] = SPEC.flex[((i + P.zf) % P.zf) * m + j]; wall.push(X(deform(r, a + f, th, b2))); }
  g.fillStyle = css('--fbg'); g.strokeStyle = css('--f');
  g.beginPath(); wall.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.lineTo(-50, h + 50); g.lineTo(w + 50, h + 50); g.closePath();
  g.fill(); g.stroke();
  g.strokeStyle = '#E0261C'; g.setLineDash([5, 5]); g.lineWidth = 1.5; g.beginPath();
  for (let d = -110; d <= 290; d += 2) { const t = d * Math.PI / 180, p = X(deform(P.flex.tip, bodies(t).flex, t, b2)); d === -110 ? g.moveTo(...p) : g.lineTo(...p); }
  g.stroke(); g.setLineDash([]);
  poly(g, tooth.map(([r, a]) => X(deform(r, a + f, th, b2)))); g.fillStyle = '#E0261C'; g.fill();
  g.fillStyle = css('--c'); g.fillText('刚轮（不动）', 14, 26); g.fillStyle = css('--f'); g.fillText('柔轮', 14, h - 16);
  const d = depth(0, th, f, b2);
  $('#o2a').textContent = Math.round(a2) + '°'; $('#o2b').textContent = Math.round(b2 * 100) + '%';
  $('#r2').innerHTML = `${d > 0 ? '插进去 ' + d.toFixed(2) + ' mm' : '离开了 ' + Math.abs(d).toFixed(2) + ' mm'}<small>整圈有 ${engaged(th, f, b2)} 颗齿伸在槽里</small>`;
}
$('#s2a').oninput = (e) => { a2 = +e.target.value; setP2(false); draw2(); };
$('#s2b').oninput = (e) => { b2 = +e.target.value; draw2(); };
const setP2 = (v) => { play2 = v; $('#p2').setAttribute('aria-pressed', v); $('#p2').textContent = v ? '停住' : '自动播放'; };
$('#p2').onclick = () => setP2(!play2);

// ---------- 三：减速比 ----------
let z3 = 60, hold = 'circ', t3 = 0;
function draw3() {
  const [g, w, h] = open('c3'), R = Math.min(w / 4.7, h / 2 - 50), i = ratio(z3, z3 + 2, hold), a = t3 * TAU;
  const dial = (cx, ang, col, name, sub) => {
    g.lineWidth = 10; g.strokeStyle = css('--line'); g.beginPath(); g.arc(cx, h / 2, R, 0, TAU); g.stroke();
    g.strokeStyle = g.fillStyle = css(col); g.lineWidth = 5; g.beginPath(); g.moveTo(cx, h / 2); g.lineTo(cx + Math.sin(ang) * R * .84, h / 2 - Math.cos(ang) * R * .84); g.stroke();
    g.beginPath(); g.arc(cx, h / 2, 9, 0, TAU); g.fill(); g.textAlign = 'center'; g.fillText(name, cx, h / 2 - R - 18); g.fillStyle = css('--ink2'); g.fillText(sub, cx, h / 2 + R + 30);
  };
  dial(w * .27, -a, '--w', '波发生器（输入）', `${fmt(t3, 1)} 圈`);
  dial(w * .73, -a / i, hold === 'circ' ? '--f' : '--c', hold === 'circ' ? '柔轮（输出）' : '刚轮（输出）', `${fmt(t3 / Math.abs(i) * 360, 0)}°`);
  $('#o3a').textContent = z3 + ' 齿';
  $('#r3').innerHTML = `${Math.abs(i)} : 1，${i < 0 ? '方向相反' : '方向相同'}<small>${hold === 'circ' ? z3 : z3 + 2} ÷ 2 = ${Math.abs(i)}；刚轮 ${z3 + 2} 齿，柔轮 ${z3} 齿</small>`;
}
$('#s3a').oninput = (e) => { z3 = +e.target.value; t3 = 0; draw3(); };
$('#b3').onclick = (e) => { if (e.target.dataset.h) { hold = e.target.dataset.h; press($('#b3'), e.target); t3 = 0; draw3(); } };

// ---------- 四：壁厚和疲劳 ----------
let h4 = .4, n4 = 3000;
function draw4() {
  const [g, w, h] = open('c4'), L = 62, B = h - 48, T = 30, R = w - 22, mx = 700, X = (t) => L + (t - .2) / 1.4 * (R - L), Y = (s) => B - s / mx * (B - T);
  g.fillStyle = css('--badbg'); g.fillRect(L, Y(600), R - L, Y(400) - Y(600));
  g.fillStyle = css('--bad'); g.fillText('疲劳极限大致在这一带', L + 10, Y(500) + 5);
  g.strokeStyle = css('--line'); g.lineWidth = 1; g.fillStyle = css('--ink3');
  for (let s = 0; s <= 600; s += 200) { g.beginPath(); g.moveTo(L, Y(s)); g.lineTo(R, Y(s)); g.stroke(); g.textAlign = 'right'; g.fillText(s, L - 8, Y(s) + 5); }
  g.textAlign = 'center'; for (const t of [.2, .6, 1, 1.4]) g.fillText(t.toFixed(1), X(t), B + 20);
  g.fillText('杯壁厚度（mm）', (L + R) / 2, h - 8); g.textAlign = 'left'; g.fillText('弯曲应力（MPa）', 8, 18);
  g.strokeStyle = css('--f'); g.lineWidth = 3; g.beginPath(); g.moveTo(X(.2), Y(bendStress(.2))); g.lineTo(X(1.6), Y(bendStress(1.6))); g.stroke();
  const s = bendStress(h4); g.fillStyle = css('--f'); g.beginPath(); g.arc(X(h4), Y(s), 8, 0, TAU); g.fill();
  const c = flexCyclesPerHour(n4), hr = 1e7 / c;
  $('#o4a').textContent = h4.toFixed(2) + ' mm'; $('#o4b').textContent = n4 + ' 转/分';
  $('#r4').innerHTML = `约 ${Math.round(s)} MPa<small>每小时弯 ${fmt(c / 1e4, 0)} 万次，${fmt(hr, 0)} 小时就满 1000 万次。${s > 400 ? '应力进了危险带，迟早会裂。' : '钢件在疲劳极限以下，一般能撑过这个次数。'}</small>`;
}
$('#s4a').oninput = (e) => { h4 = +e.target.value; draw4(); };
$('#s4b').oninput = (e) => { n4 = +e.target.value; draw4(); };

// ---------- 猜题 ----------
$('#quiz').onclick = (e) => {
  const a = e.target.dataset.a; if (a === undefined) return;
  press($('#quiz'), e.target);
  const p = $('#quiz .ans'); p.hidden = false;
  p.textContent = (a === '1' ? '对。' : '再看一眼。') + '椭圆转一圈，钢杯往反方向退 2 个齿，也就是 12°。下面第一个实验可以亲手转一圈看看。';
};

// ---------- 主循环 ----------
const draws = { c1: draw1, c2: draw2, c3: draw3, c4: draw4 }, seen = new Set();
const all = () => Object.values(draws).forEach((d) => d());
new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)))).observe($('#bench'));
const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id))));
for (const id of Object.keys(draws)) io.observe($('#' + id));
addEventListener('resize', all); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', all);
function step(dt) {
  if (playing) turns = (turns + speed * dt) % 30;
  if (seen.has('bench') || still) { hud(); S?.frame(dt); }
  if (t1 !== t1to) { t1 = Math.min(t1to, t1 + t1v * dt); draw1(); }
  if (play2 && seen.has('c2')) { a2 += 45 * dt; if (a2 > 290) a2 = -110; $('#s2a').value = a2; draw2(); }
  if (seen.has('c3')) { t3 += dt * 1.2; draw3(); }
}
all(); hud(); if (S) go('ext', true);
let last = performance.now();
if (!still) requestAnimationFrame(function loop(n) { const dt = Math.min(.05, (n - last) / 1000); last = n; step(dt); requestAnimationFrame(loop); });
window.__hd = { S, go: (v, now = true) => go(v, now), set: (t, a) => { turns = t; if (a !== undefined) S.st.amp = a; hud(); }, run: (dt) => step(dt), play: setPlay, showInfo };
window.__ready = true;
