import * as THREE from 'three';
import {createStage} from './stage.js';
import {SPEC, BEAT, pose, bullet, bulletInv, lift, ss, balance} from './core.js';
import {PARTS, PATH, DRIVER, name} from './parts.js';
const $ = s => document.querySelector(s), D2R = Math.PI / 180, V3 = THREE.Vector3;
const Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const b64 = $('#glb').textContent.trim(), glb = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer; $('#glb').remove();
const fail = e => { $('#boot p').textContent = /webgl/i.test(e) ? '这个浏览器没有开启 WebGL 2，画不出三维。换 Safari、Chrome 或 Edge 的新版本打开。' : '加载失败：' + e; $('#boot').classList.remove('off'); };
addEventListener('webglcontextlost', () => fail('显存不够，刷新一下'), true);
if (!document.createElement('canvas').getContext('webgl2')) { fail('webgl'); throw new Error('webgl2 unavailable'); }
const stage = await createStage($('#gl'), glb).catch(e => { fail(String(e)); throw e; }), {scene, cam, ctl, nodes, groups, S} = stage;
const T = SPEC.axes.T, spins = Object.fromEntries(Object.keys(SPEC.spins).map(k => [k, nodes['转轴_' + k]]));
const st = {x: 0, xTo: 0, open: 0, openTo: 0, mode: 'solid', view: 'all', rate: 1, sync: true, sel: null, freeze: false};

// ---------- 时间 ----------
let fake = null; const now = () => { if (fake !== null) return fake; const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
let slow = 0, quality = 1, nf = 0;
let W = now(), oscT = W, u = 0;
const SPEEDS = [['慢放', 'bullet', '慢放，叉子翻转时最慢'], ['实速', 1, '和真表一样'], ['60×', 60, '1 秒走 1 分钟'], ['720×', 720, '1 秒走 12 分钟'], ['对时', 'now', '']];
function setSpeed(r) {
  if (r === 'now') { st.sync = true; st.rate = 1; wind = {from: W, t: 0}; }
  else { if (r === 'bullet') u = bulletInv(W); st.rate = r; st.sync = r === 1 && Math.abs(W - now()) < 1.5; }
  paint();
}
let wind = null;
function tick(dt) {
  if (st.freeze) return;
  if (wind) { wind.t += dt / 1.4; const e = ss(wind.t), n = now(); W = wind.from + (n - wind.from) * e; oscT += dt; if (wind.t >= 1) { wind = null; W = n; } return; }
  if (st.rate === 'bullet') { u += dt / 3; W = bullet(u); oscT = W; }
  else if (st.sync) { W = now(); oscT = W; }
  else { W += dt * st.rate; oscT = st.rate === 1 ? W : oscT + dt; }
}
// ---------- 声音 ----------
let ac = null, soundOn = false, lastK = 0;
function clack(slow) {
  const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination); g.gain.setValueAtTime(slow ? .22 : .10, t); g.gain.exponentialRampToValueAtTime(.0004, t + (slow ? .5 : .07));
  for (const [f, a] of [[4300, .5], [6900, .3], [2600, .5]]) { const o = ac.createOscillator(), h = ac.createGain(); o.frequency.value = f * (slow ? .2 : 1) * (lastK % 2 ? .93 : 1); h.gain.value = a; o.connect(h).connect(g); o.start(t); o.stop(t + (slow ? .5 : .08)); }
}
// ---------- 相机 ----------
const VIEWS = {
  all: {n: '整表', az: -84, el: 56, w: 41.5, t: [.9, -.2, 1]},
  ex: {n: '爆炸图', az: -74, el: 17, w: 40, x: 1},
  tb: {n: '陀飞轮', az: -100, el: 42, w: 13.5, t: [T[0], T[1], 1.4]},
  esc: {n: '擒纵特写', az: 0, el: 52, w: 5.6, open: 1, rel: 1},
  mw: {n: '指针齿轮', az: -62, el: 34, w: 8.4, t: [.9, .3, 4.1], hands: 1},
  train: {n: '轮系', az: -48, el: 30, w: 21, t: [2.6, -1.2, 1.4]},
  low: {n: '贴地看', az: -118, el: 13, w: 30, t: [0, -2, 1.6]},
};
const RIDER = new Set(['笼架下板', '擒纵轮', '擒纵叉', '擒纵夹板', '摆轮', '游丝', '笼架上桥', '固定轮']); let cage0 = null;
function ride() { // 看笼架里的零件时，镜头跟着笼架一起转
  const c = spins.cage.rotation.z; let d = cage0 === null ? 0 : c - cage0; cage0 = c; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  if (!(st.sel ? RIDER.has(st.sel) : st.view === 'esc') || Math.abs(d) > .06 || !d) return;
  const cs = Math.cos(d), sn = Math.sin(d), rot = v => { const x = v.x - T[0], y = v.y - T[1]; v.x = T[0] + x * cs - y * sn; v.y = T[1] + x * sn + y * cs; };
  rot(cam.position); rot(ctl.target); if (fly) { rot(fly.a); rot(fly.b); fly.s0.theta += d; fly.s1.theta += d; }
}
let W0 = 1, H0 = 1, panelH = 176, coverH = 176, coverNow = 176, fly = null; // coverH：屏幕底部被面板和卡片挡住多高
const zMid = x => 34 * x, tall = x => 26 + 74 * x;
function fit(w, h) { // 让 w × h（mm）的内容放进面板上方的可视区
  const vis = Math.max(.4, 1 - (coverH + 40) / H0), t = Math.tan(cam.fov * D2R / 2); return Math.max(w / (2 * t * cam.aspect), h / (2 * t * vis));
}
function camFor(k) {
  const v = VIEWS[k]; let az = v.az, tg = v.t, d;
  if (k === 'ex') { tg = [0, 0, zMid(1)]; const wide = W0 >= 900; d = fit(wide ? 60 : 52, tall(1)); }
  else if (v.rel) { const c = spins.cage.rotation.z; tg = [T[0] + 2 * Math.cos(c), T[1] + 2 * Math.sin(c), 1.05]; az = c / D2R + 82; d = fit(v.w, v.w * .72); }
  else d = fit(v.w, v.w * .86);
  const e = v.el * D2R, a = az * D2R; return {tg: new V3(...tg), off: new V3(Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)).multiplyScalar(d)};
}
function go(k, jump) {
  st.view = k; const v = VIEWS[k]; st.openTo = v.open || 0; st.xTo = v.x || 0; if (st.sel) select(null, true);
  fl(camFor(k), jump); paint();
}
function fl(to, jump) { if (jump || calm) { cam.position.copy(to.tg).add(to.off); ctl.target.copy(to.tg); st.x = st.xTo; st.open = st.openTo; fly = null; }
  else { const s0 = new THREE.Spherical().setFromVector3(swap(cam.position.clone().sub(ctl.target))), s1 = new THREE.Spherical().setFromVector3(swap(to.off.clone())); let dt = (s1.theta - s0.theta) % (2 * Math.PI); if (dt > Math.PI) dt -= 2 * Math.PI; if (dt < -Math.PI) dt += 2 * Math.PI; fly = {t: 0, s0, s1, dth: dt, a: ctl.target.clone(), b: to.tg, x0: st.x}; }
}
const swap = v => v.set(v.y, v.z, v.x), back = v => v.set(v.z, v.x, v.y); // Spherical 以 y 为轴，这里 z 朝上
function moveCam(dt) {
  if (!fly) return; fly.t += dt / 1.5; const e = ss(fly.t), {s0, s1} = fly;
  const s = new THREE.Spherical(Math.exp(Math.log(s0.radius) * (1 - e) + Math.log(s1.radius) * e), s0.phi + (s1.phi - s0.phi) * e, s0.theta + fly.dth * e);
  ctl.target.lerpVectors(fly.a, fly.b, e); cam.position.copy(back(new V3().setFromSpherical(s))).add(ctl.target); if (fly.t >= 1) fly = null;
}
function setX(x) { // 拖滑杆：镜头跟着抬高、拉远，角度不变
  const r = f => fit(38, tall(f) * .82), k = r(x) / r(st.x), dz = zMid(x) - zMid(st.x);
  if (!fly && ['all', 'ex', 'free'].includes(st.view)) { cam.position.sub(ctl.target).multiplyScalar(k).add(ctl.target); cam.position.z += dz; ctl.target.z += dz; }
  st.x = x;
}
// ---------- 每帧摆姿势 ----------
const OPEN = {'笼架上桥': 1, '游丝': .85, '摆轮': .7, '擒纵夹板': .6, '刻度圈': 2.4, '时针': 2.6, '分针': 2.8}, lastA = {};
function place() {
  const P = pose(W, wind || (st.rate !== 'bullet' && st.rate > 30), oscT);
  for (const k in P) if (spins[k]) spins[k].rotation.z = (P[k] % 360) * D2R;
  stage.setSpring(P.balance);
  for (const p of SPEC.parts) groups[p.name].node.position.z = p.loc[2] + lift(p, st.x) + (OPEN[p.name] || 0) * 26 * ss(st.open);
  stage.U.ao.value = 1 - .8 * ss(Math.max(st.x * 2.5, st.open)); S.explode = st.x;
  const k = Math.round(oscT / BEAT); if (k !== lastK) { lastK = k; if (soundOn && ac && Math.abs(oscT - k * BEAT) < BEAT) clack(st.rate === 'bullet'); }
}
// ---------- 标签 ----------
const labels = {}, leads = $('#leads'); let showLabels = false; $('#labels').hidden = true; leads.style.display = 'none';
for (const k in PARTS) { const b = document.createElement('button'); b.textContent = name(k); b.onclick = () => select(k); $('#labels').append(b); const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = '<path/><circle r="2"/>'; leads.append(g); labels[k] = {b, g, w: 0}; }
const pv = new V3();
function drawLabels() {
  const on = st.x > .6 && !fly && !st.sel; if (on !== showLabels) { showLabels = on; $('#labels').hidden = !on; leads.style.display = on ? '' : 'none'; if (on) for (const k in labels) labels[k].w = labels[k].b.offsetWidth; }
  if (!on) return; cam.updateMatrixWorld(); const L = [], R = [], top = st.mode === 'solid' || W0 >= 900 ? 58 : 112, bot = H0 - panelH - 14;
  const par = {}; for (const p of SPEC.parts) par[p.name] = p.parent === '转轴_cage' ? '笼架下板' : null;
  for (const k in labels) {
    const [x, y, z] = PARTS[k].at, p = groups[k].part; let dz = lift(p, st.x); if (par[k]) dz += lift(groups[par[k]].part, st.x);
    pv.set(x, y, z + dz); if (PARTS[k].cage) { const c = spins.cage.rotation.z; pv.x += PARTS[k].cage * Math.cos(c); pv.y += PARTS[k].cage * Math.sin(c); } if (PARTS[k].tip) { const a = spins[PARTS[k].tip + 'hand'].rotation.z, r = PARTS[k].tip === 'min' ? 9 : 6; pv.x = r * Math.cos(a); pv.y = r * Math.sin(a); }
    pv.project(cam); const X = (pv.x + 1) / 2 * W0, Y = (1 - pv.y) / 2 * H0; labels[k].p = [X, Y]; labels[k].ok = pv.z < 1; (X < W0 / 2 ? L : R).push(k);
  }
  const place = (arr, side) => {
    while (arr.length > Math.floor((bot - top) / 19) + 1) (side ? L : R).push(arr.pop());
    arr.sort((a, b) => labels[a].p[1] - labels[b].p[1]); const n = arr.length, gap = Math.min(24, (bot - top) / Math.max(1, n - 1)), ys = arr.map(k => Math.min(Math.max(labels[k].p[1], top), bot));
    for (let i = 1; i < n; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap); for (let i = n - 1; i >= 0; i--) ys[i] = Math.min(ys[i], bot - (n - 1 - i) * gap);
    const m = W0 >= 900 ? Math.max(24, W0 / 2 - H0 * .52) : 4;
    arr.forEach((k, i) => { const l = labels[k], x = side ? W0 - m - l.w : m, ex = side ? x : x + l.w, [X, Y] = l.p; l.b.style.transform = `translate(${x}px,${ys[i] - 10}px)`; l.b.setAttribute('aria-pressed', st.sel === k);
      l.g.firstChild.setAttribute('d', `M${ex} ${ys[i]}h${side ? -8 : 8}L${X} ${Y}`); l.g.lastChild.setAttribute('cx', X); l.g.lastChild.setAttribute('cy', Y); l.g.style.opacity = st.sel && st.sel !== k ? .25 : 1; });
  };
  place(L, 0); place(R, 1);
}
// ---------- 选零件 ----------
function focus(ks) { // 镜头飞到零件，角度不变
  const x = st.x; st.x = st.xTo; place(); scene.updateMatrixWorld(true); const box = new THREE.Box3(), b = new THREE.Box3();
  for (const k of ks) for (const e of groups[k].meshes) { e.geo.boundingBox || e.geo.computeBoundingBox(); box.union(b.copy(e.geo.boundingBox).applyMatrix4(e.solid.matrixWorld)); }
  st.x = x; place(); const s = box.getBoundingSphere(new THREE.Sphere()), w = Math.max(5, s.radius * 2.5), off = cam.position.clone().sub(ctl.target); return {tg: s.center, off: off.setLength(fit(w, w * .8))};
}
function select(k, quiet) {
  const had = st.sel; st.sel = k; const ks = k ? [k, ...(st.xTo < .1 && DRIVER[k] ? [DRIVER[k]] : [])] : null; S.sel = ks; if (k && !stage.wired) needWire(); stage.apply(); const c = $('#card'); c.hidden = !k;
  if (!k) { coverH = panelH; if (had && !quiet) { if (st.view === 'free') setTimeout(() => fl(camFor(st.xTo > .5 ? 'ex' : 'all'))); else fl(camFor(st.view)); } paint(); return; }
  c.querySelector('h2').textContent = name(k); c.querySelector('.spec').textContent = PARTS[k].spec; c.querySelector('.txt').textContent = PARTS[k].text;
  const i = PATH.indexOf(k); c.querySelector('.nav').hidden = i < 0; if (i >= 0) { c.querySelector('.nav span').textContent = `跟着力走 ${i + 1} / ${PATH.length}`; $('#prev').style.visibility = i ? '' : 'hidden'; $('#next').style.visibility = i < PATH.length - 1 ? '' : 'hidden'; }
  coverH = panelH + (W0 < 900 ? c.offsetHeight + 8 : 0); fl(focus(ks)); paint();
}
$('#prev').onclick = () => select(PATH[PATH.indexOf(st.sel) - 1]); $('#next').onclick = () => select(PATH[PATH.indexOf(st.sel) + 1]); $('#cardX').onclick = () => select(null);
let down = null; const cv = $('#gl');
cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, e.timeStamp]; fly = null; });
cv.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || e.timeStamp - down[2] > 450) return; const k = stage.pick(e.clientX / W0, e.clientY / H0); select(k === st.sel ? null : k); });
// ---------- 显示方式 ----------
const MODES = [['实体', 'solid'], ['叠网格', 'over'], ['对半', 'half'], ['网格', 'wire']]; let sw = null, wireJob = null;
const needWire = () => wireJob ||= stage.buildWire().then(paintStats);
async function setMode(m, jump) {
  st.mode = m; paint(); if (m !== 'solid') await needWire(); if (st.mode !== m) return;
  S.overlay = m === 'over'; const to = {solid: 1, over: 1, half: .5, wire: 0}[m]; if (jump || calm) { S.split = to; sw = null; } else sw = {a: S.split, b: to, t: 0}; paint();
}
const dv = $('#divider'); dv.addEventListener('pointerdown', e => { dv.setPointerCapture(e.pointerId); sw = null; dv.onpointermove = q => { S.split = Math.min(Math.max(q.clientX / W0, .02), .98); }; }); for (const n of ['pointerup', 'pointercancel']) dv.addEventListener(n, () => { dv.onpointermove = null; });
const fmt = n => n.toLocaleString('en-US');
function paintStats() { const s = stage.stats(); $('#stats').innerHTML = `<b>${fmt(Math.round(s.tris))}</b>三角面<br><b>${fmt(s.verts)}</b>顶点<br><b>${fmt(s.segs)}</b>条网格线`; }
// ---------- 控件 ----------
const seg = (el, items, f) => items.forEach(([n, v, tip]) => { const b = document.createElement('button'); b.textContent = n; b.dataset.v = v; if (tip) b.title = tip; b.onclick = () => f(v); el.append(b); });
seg($('#mode'), MODES, m => setMode(m)); seg($('#speed'), SPEEDS, setSpeed);
seg($('#views'), Object.entries(VIEWS).map(([k, v]) => [v.n, k]), k => go(k));
{ const p = document.createElement('button'); p.textContent = '跟着力走'; p.onclick = () => { go('all'); select(PATH[0]); }; $('#views').insertBefore(p, $('#views').children[2]);
  const s = document.createElement('button'); s.id = 'snd'; s.textContent = '声音'; s.onclick = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); soundOn = !soundOn; paint(); }; $('#views').append(s); }
const sl = $('#explode'); sl.oninput = () => { if (fly) fly = null; st.xTo = sl.value / 1000; if (!['all', 'ex'].includes(st.view)) st.view = 'free'; st.openTo = 0; if (st.sel) select(null, true); setX(st.xTo); paint(); };
function paint() {
  for (const b of $('#mode').children) b.setAttribute('aria-pressed', b.dataset.v === st.mode);
  for (const b of $('#speed').children) b.setAttribute('aria-pressed', b.dataset.v === String(st.rate) && b.dataset.v !== 'now');
  for (const b of $('#views').children) b.setAttribute('aria-pressed', b.id === 'snd' ? soundOn : !!b.dataset.v && b.dataset.v === st.view);
  $('#stats').hidden = st.mode === 'solid';
}
function resize() { W0 = innerWidth; H0 = innerHeight; stage.resize(W0, H0, Math.min(devicePixelRatio || 1, W0 < 900 ? 2.5 : 2) * quality); panelH = $('#panel').offsetHeight; document.documentElement.style.setProperty('--ph', panelH + 'px'); coverH = coverNow = panelH; if (st.sel) select(null, true); cam.setViewOffset(W0, H0, 0, (panelH - 40) / 2, W0, H0); if (st.view !== 'free') { const t = camFor(st.view); cam.position.copy(t.tg).add(t.off); ctl.target.copy(t.tg); fly = null; } }
let last = 0, clk = '', skip = false;
function frame(ms) {
  const raw = ms - last, dt = Math.min(.05, raw / 1000); last = ms; tick(dt);
  if (++nf > 40 && raw < 400) { slow += ((raw > 38 ? 1 : 0) - slow) * .03; if (slow > .7 && quality > .5) { quality *= .8; slow = 0; nf = 0; stage.resize(W0, H0, Math.min(devicePixelRatio || 1, W0 < 900 ? 2.5 : 2) * quality); } } // 跟不上就降一点分辨率
  if (Math.abs(coverH - coverNow) > .5) { coverNow += (coverH - coverNow) * (1 - Math.exp(-dt * 6)); cam.setViewOffset(W0, H0, 0, (coverNow - 40) / 2, W0, H0); }
  if (fly) st.x = fly.x0 + (st.xTo - fly.x0) * ss(fly.t); else if (Math.abs(st.xTo - st.x) > 1e-4) setX(Math.abs(st.xTo - st.x) < .004 ? st.xTo : st.x + (st.xTo - st.x) * (1 - Math.exp(-dt * 6))); const a = 1 - Math.exp(-dt * 5); st.open += (st.openTo - st.open) * a;
  if (sw) { sw.t += dt / 1.3; S.split = sw.a + (sw.b - sw.a) * ss(sw.t); if (sw.t >= 1) { S.split = sw.b; sw = null; } }
  place(); ride(); moveCam(dt); ctl.update(); drawLabels();
  const p = Math.round(st.x * 100) + '%'; if (sl.nextElementSibling.textContent !== p) { sl.nextElementSibling.textContent = p; sl.style.setProperty('--v', st.x * 100 + '%'); if (document.activeElement !== sl || fly) sl.value = st.x * 1000; }
  dv.hidden = !(S.split > .005 && S.split < .995); if (!dv.hidden) dv.style.left = S.split * W0 + 'px';
  const w = ((W % 86400) + 86400) % 86400, c = [w / 3600, w / 60 % 60, w % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':') + (st.rate === 'bullet' ? '.' + String(Math.floor(w % 1 * 1000)).padStart(3, '0') : '');
  if (c !== clk) { clk = c; $('#clock b').textContent = c; $('#clock span').textContent = wind ? '拨针中' : st.sync ? '现在时间' : st.rate === 'bullet' ? '慢放' : st.rate + '× 走时'; }
  if (!skip) stage.render();
}
addEventListener('resize', resize); resize(); go(Q.get('view') || 'all', true); resize();
window.__watch = {st, stage, W: () => W, set(o) { st.freeze = true; if (o.t != null) W = oscT = o.t; if (o.x != null) { st.xTo = o.x; setX(o.x); } }, go, setMode, setSpeed, select, frame: () => { place(); ctl.update(); drawLabels(); stage.render(); }, run(s) { if (fake === null) fake = now(); for (let i = 0; i < s * 30; i++) { fake += 1 / 30; last = 0; if (i < s * 30 - 1) { skip = true; } frame(33.3); skip = false; } }};
place(); ctl.update(); stage.render(); $('#boot').classList.add('off');
if (!Q.has('still')) stage.renderer.setAnimationLoop(frame);
window.__ready = true; setTimeout(needWire, 1200);
