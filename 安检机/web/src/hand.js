// 手持探测器这几步的画面：只由（哪一步、进度、手动开关、时刻）决定
import * as THREE from 'three';
import { clamp, mix, seg } from './machine.js';
import { W, STUFF, ballSignal, signal, METAL, SWEEP, table } from './coil.js';
import { CARRY, LIM, route, wandAt, sense, heard } from './person.js';
const M = new THREE.Matrix4(), O = new THREE.Vector3();
export const ballOf = (u, m) => ({ k: m.ball ?? (u < .6 ? 'fe' : u < .8 ? 'pe' : 'water'), gap: m.gap ?? (u < .5 ? mix(.19, .02, seg(u, .06, .46)) : .02) });
export const spotOf = (u, m) => m.at || route(u);
export const sweepX = (u) => mix(-.29, .29, clamp(u / .94));
/** 现在的信号是报警线的几倍 */
export function level(st, u, m) { if (st.key === 'ball') { const b = ballOf(u, m); return ballSignal(b.k, b.gap); } if (st.key === 'scan') return Math.max(...sense(...spotOf(u, m))); if (st.key === 'cmp') return table(sweepX(u)).reduce((a, b) => a + b); return st.key === 'eddy' ? signal('cu', .014, [.005, keyY(u), 0]) : 0; }
const keyY = (u) => mix(.125, .034, seg(u, .06, .5));
export function poseHand(st, u, m, sc, wand, t) {
  wand.reset(); const r = wand.root, L = level(st, u, m); wand.alarm(L > 1);
  if (st.scene === 'wand') {
    sc.g.add(r); const k = st.key, b = ballOf(u, m); if (k === 'wopen') wand.open(m.open ? +(m.open === 'yes') : seg(u, .12, .62)); if (k === 'wave') wand.solid(mix(1, .13, seg(u, 0, .22))); if (k === 'eddy') wand.solid(.13); if (k === 'ball') wand.solid(.3);
    sc.key.visible = k === 'eddy'; sc.key.position.set(-.014, keyY(u), 0); sc.ball.visible = sc.rule.visible = k === 'ball'; sc.ball.position.set(0, b.gap + W.t / 2 + W.ball, 0); for (const [q, o] of Object.entries(sc.balls)) o.visible = q === b.k; beat(st, u, m, sc, t);
  } else if (st.scene === 'body') { sc.scene.add(r); const [x, y] = spotOf(u, m); wandAt(x, y, M).decompose(r.position, r.quaternion, O); r.position.y += .012; sc.ghost(m.see === 'in' ? 1 : 0); sc.light(sense(x, y)); }
}
/** 停着的时候只有电流和磁场在动 */
export function beat(st, u, m, sc, t) { const k = st.key, b = ballOf(u, m), g = (v) => clamp(Math.sqrt(v) / 2.2); sc.beat(t, { cur: k === 'wopen' ? 0 : k === 'wave' ? seg(u, .16, .32) : k === 'ball' ? .55 : .7, eddy: k === 'eddy' ? g(level(st, u, m)) : 0, ball: k === 'ball' ? g(ballSignal(b.k, b.gap)) : 0 }); }
export const drag = (p, dx, dy) => [clamp(p[0] + dx, -LIM.x, LIM.x), clamp(p[1] + dy, LIM.y0, LIM.y1)];
export function foundIn(u, m) { return m.found || heard(u); }
/** 下面那一行读数 */
export function say(st, u, m) {
  const L = level(st, u, m); if (st.key === 'ball') { const b = ballOf(u, m), n = STUFF[b.k].t + '球'; return `<b>${n}</b>离外壳 ${(b.gap * 100).toFixed(b.gap < .1 ? 1 : 0)} 厘米：${L > 1 ? `信号是报警线的 ${L < 10 ? L.toFixed(1) : Math.round(L)} 倍，<b class="hot">响</b>` : L > .005 ? `信号只有报警线的 ${Math.max(1, Math.round(L * 100))}%，不响` : '几乎没有信号，不响'}`; }
  const f = foundIn(u, m), all = CARRY.filter((c) => c.k !== 'pe'), has = all.filter((c) => f.has(c.id)); return `${L > 1 ? '<b class="hot">嘀嘀嘀</b>，这里有金属' : '安静，这里没有金属'}<br>响过的地方：${has.length ? has.map((c) => c.t).join('、') : '还没有'}${has.length < all.length ? `（还差 ${all.length - has.length} 处）` : '，都找到了'}`;
}
// ---------- 屏幕上的两张图 ----------
const FONT = 'system-ui,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif', TOP = 3.2;
export function curve(c, W0, H0, u, m, z) {
  const b = ballOf(u, m), F = 13.5 * z, l = 14 * z, r = W0 - 14 * z, t = 12 * z, d = H0 - 25 * z, X = (g) => l + g / .2 * (r - l), Y = (v) => d - Math.min(v, TOP) / TOP * (d - t); c.font = `${F}px ${FONT}`; c.textBaseline = 'alphabetic';
  c.strokeStyle = '#aeb7bf'; c.lineWidth = z; c.beginPath(); c.moveTo(l, d); c.lineTo(r, d); c.stroke(); c.fillStyle = '#5a646e'; for (const g of [0, .05, .1, .2]) { c.textAlign = g === 0 ? 'left' : g === .2 ? 'right' : 'center'; c.fillRect(X(g) - z / 2, d, z, 4 * z); c.fillText(g ? g * 100 + '' : '贴着', X(g), d + 18 * z); } c.textAlign = 'right'; c.fillText('离外壳（厘米）', X(.2) - 26 * z, d + 18 * z);
  c.fillStyle = '#fdecea'; c.fillRect(l, t, r - l, Y(1) - t); c.setLineDash([6 * z, 4 * z]); c.strokeStyle = '#d33a2c'; c.lineWidth = 1.6 * z; c.beginPath(); c.moveTo(l, Y(1)); c.lineTo(r, Y(1)); c.stroke(); c.setLineDash([]); c.fillStyle = '#b3261a'; c.textAlign = 'right'; c.fillText('报警线：过了就响', r - 4 * z, Y(1) - 7 * z);
  const v = ballSignal(b.k, b.gap); c.strokeStyle = '#1c62c4'; c.lineWidth = 3 * z; c.beginPath(); let on = 0; for (let i = 0; i <= 160; i++) { const g = i / 160 * .2, s = ballSignal(b.k, g); if (s > TOP) continue; on++ ? c.lineTo(X(g), Y(s)) : c.moveTo(X(g), Y(s)); } c.stroke(); c.fillStyle = '#1c62c4'; c.textAlign = 'right'; c.fillText(`${STUFF[b.k].t}球的信号`, r - 4 * z, Y(ballSignal(b.k, .14)) - 9 * z);
  c.strokeStyle = v > 1 ? '#d33a2c' : '#1c62c4'; c.lineWidth = 1.5 * z; c.beginPath(); c.moveTo(X(b.gap), d); c.lineTo(X(b.gap), Y(v)); c.stroke(); c.fillStyle = v > 1 ? '#d33a2c' : '#1c62c4'; c.beginPath(); c.arc(X(b.gap), Y(v), 6.5 * z, 0, 7); c.fill(); if (v > TOP) { c.textAlign = 'left'; c.lineWidth = 4 * z; c.strokeStyle = '#fdecea'; c.strokeText('冲出图顶了', l + 5 * z, Y(1) - 7 * z); c.fillText('冲出图顶了', l + 5 * z, Y(1) - 7 * z); }
}
const line = Array.from({ length: 121 }, (_, i) => { const x = -.25 + i / 240; return [x, table(x).reduce((a, b) => a + b)]; });
const PEAK = Math.max(...line.map((q) => q[1])) * 1.08;
/** 上面 X 光图，下面手持的信号，左右对齐；手持走到哪，线画到哪 */
export function both(c, W0, H0, u, z, xray) {
  const F = 13.5 * z, h1 = H0 * .63, k = Math.min((W0 - 176 * z) / .5, h1 / .375), w = .5 * k, L = Math.max(0, (W0 - w - 176 * z) / 2), x0 = L + 58 * z, X = (x) => x0 + (x + .25) * k, t = h1 + 8 * z, d = H0 - 6 * z, Y = (v) => d - v / PEAK * (d - t); xray(x0, (h1 - .375 * k) / 2, w, .375 * k, k); c.font = `600 ${F}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#1c2329'; c.fillText('安检机', L + 6 * z, h1 / 2); c.fillText('手持', L + 6 * z, (t + d) / 2); c.font = `${F}px ${FONT}`; for (const [a, b, y] of [['每样东西的', '形状和材料', h1 / 2], ['一路都在响', '分不出是什么', (t + d) / 2]]) { c.fillText(a, x0 + w + 10 * z, y - 10 * z); c.fillText(b, x0 + w + 10 * z, y + 10 * z); }
  c.fillStyle = '#f1f4f6'; c.fillRect(x0, t, w, d - t); c.setLineDash([5 * z, 4 * z]); c.strokeStyle = '#d33a2c'; c.lineWidth = 1.4 * z; c.beginPath(); c.moveTo(x0, Y(1)); c.lineTo(x0 + w, Y(1)); c.stroke(); c.setLineDash([]); const at = sweepX(u); c.save(); c.beginPath(); c.rect(x0, t - 3 * z, clamp(at + .25, 0, .5) * k, d - t + 6 * z); c.clip(); c.beginPath(); c.moveTo(x0, d); for (const [x, v] of line) c.lineTo(X(x), Y(v)); c.lineTo(x0 + w, d); c.closePath(); c.fillStyle = '#1c62c433'; c.fill(); c.strokeStyle = '#1c62c4'; c.lineWidth = 2.6 * z; c.beginPath(); line.forEach(([x, v], i) => i ? c.lineTo(X(x), Y(v)) : c.moveTo(X(x), Y(v))); c.stroke(); c.restore();
  if (Math.abs(at) < .25) { c.strokeStyle = '#1c232966'; c.lineWidth = 1.5 * z; c.beginPath(); c.moveTo(X(at), 0); c.lineTo(X(at), d); c.stroke(); }
}
// ---------- 声音 ----------
let ac, gn, on = true, next = 0;
export const sound = { get on() { return on; }, set on(v) { on = v; if (!v && gn) gn.gain.value = 0; }, arm() { if (!on) return; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = 2000; gn = ac.createGain(); gn.gain.value = 0; o.connect(gn).connect(ac.destination); o.start(); } if (ac.state === 'suspended') ac.resume(); } catch { on = false; } },
  /** 信号越强，嘀得越密 */
  beep(L) { if (!ac || !on || ac.state !== 'running' || L <= 1 || ac.currentTime < next) return; const t = ac.currentTime, p = clamp(.34 - Math.log10(L) * .13, .11, .34); gn.gain.setValueAtTime(.05, t); gn.gain.setValueAtTime(0, t + .06); next = t + p; } };
