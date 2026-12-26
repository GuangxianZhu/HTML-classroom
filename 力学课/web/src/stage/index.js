// 舞台总入口：三维画面 + 同一时刻的速度图 + 全程小地图 + 时间轴 + 踏板 / 摆牌子两种操作。
// 打包成 lessons/stage.js，各课共用一份，挂在 window.MechStage 上；课里只写“摆什么、目标是什么”。
import { $, T, txt, readTokens, rateText } from '../ui.js';
import { vtGrid, vline, dot } from '../kid.js';
import { Stage3, STILL } from './view3.js';
import { Stage2 } from './view2.js';
import { hold, slider } from './acts.js';
import * as P from '../world/params.js';
import * as Sim from '../world/sim.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 距离一律蓝色：反应那段浅，刹车那段深。印子是深灰 */
export const COL = { react: '#7db0f5', brake: '#2261d8', skid: '#15171a', slow: '#dfe3e4', fast: '#1c4f9e' };
const poly = (g, pts, c, a) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = c; g.globalAlpha = a; g.fill(); g.globalAlpha = 1; };

/**
 * 一课一个 Lab。场景 scene = { t0, T, rate?, frame(t) → { view, chart, mini, read?, fx? }, live?(dt), place?, onEnd? }
 * frame 只看 t，所以时间轴往回拖，车、箭头、图上的点一起往回走。
 */
export class Lab {
  constructor() {
    readTokens();
    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { readTokens(); this.dirty = true; });
    const host = $('s3d'); this.host = host;
    try { if (new URLSearchParams(location.search).has('flat')) throw 0; this.st = new Stage3(host); } catch { this.st = new Stage2(host); this.flat = true; }
    this.chart = $('chart'); this.mini = $('mini'); this.fx = $('fx');
    this.t = 0; this.rate = 1; this.playing = false; this.camMode = null; this.scene = null; this.wait = 0;
    this.bar(); this.pointer();
    new ResizeObserver(() => { this.dirty = true; }).observe($('stagebox'));
    let last = performance.now();
    const loop = (now) => { const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; this.tick(dt); requestAnimationFrame(loop); };
    if (!STILL) requestAnimationFrame(loop);
  }
  /** 换场景。opt.play：接着放；opt.end：直接停在最后一格 */
  show(scene, { play = false, end = false } = {}) {
    const same = this.scene === scene; this.scene = scene; if (!same) this.camMode = null;
    this.setRate(scene.rate || 1); this.t = end ? scene.T : scene.t0; this.playing = play && !scene.live; this.sync(); this.dirty = true;
    if (this.playing && REDUCED) this.wait = .5;
    if (STILL) this.draw(0);
  }
  seek(t, pause = true) { const s = this.scene; if (!s) return; this.t = Math.max(s.t0, Math.min(s.T, t)); if (pause) this.playing = false; if (this.t >= s.T - 1e-6 && !s.ended) { s.ended = true; s.onEnd?.(); } this.sync(); this.dirty = true; if (STILL) this.draw(0); }
  play() { const s = this.scene; if (!s || s.live) return; if (this.t >= s.T - 1e-6) this.t = s.t0; this.playing = true; this.sync(); }
  setRate(r) { this.rate = r; this.rb.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.r === r)); $('rate').textContent = rateText(r).replace('动画', ''); $('rate').hidden = !$('rate').textContent; }
  tick(dt) {
    const s = this.scene; if (!s) return;
    if (s.live) { s.live(dt); this.dirty = true; } else if (this.playing) {
      let d = dt * this.rate;
      if (REDUCED) { this.wait -= dt; if (this.wait > 0) d = 0; else { this.wait = .5; d = .5 * this.rate; } }   // 减少动画：半秒换一张
      if (d) { this.t = Math.min(s.T, this.t + d); this.dirty = true; if (this.t >= s.T) { this.playing = false; if (!s.ended) { s.ended = true; s.onEnd?.(); } } this.sync(); }
    }
    if (this.dirty || this.st.moving || this.st.dirty) { this.dirty = this.st.dirty = false; this.draw(dt); }
  }
  draw(dt) {
    const s = this.scene, f = s.frame(this.t); if (this.camMode && f.view.cam.mode !== this.camMode && !s.live) f.view.cam = { ...f.view.cam, mode: this.camMode };
    this.st.render(f.view, dt); this.f = f;
    $('read').textContent = f.read || ''; $('read').hidden = !f.read;
    $('camb').textContent = f.view.cam.mode === 'all' ? '跟着车看' : '看全程'; $('camb').hidden = !!s.live || f.view.cam.mode === 'drive';
    this.drawChart(f.chart); this.drawMini(f.mini, f.view); this.drawFx(f.fx);
  }
  ctx(c) { const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return null; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }
  /** 速度图。q = { t1, v1, ts, vs, fills: [{ p: [[秒, 速度], …], c, a }], lines: [{ p, c, w, a }], dots, texts: [{ t, v, s, c }], note } */
  drawChart(q) {
    const k = this.ctx(this.chart); if (!k || !q) return; const [g, w, h] = k, box = { x: 34, y: 24, w: w - 58, h: h - 62 };
    const { X, Y } = vtGrid(g, box, { t1: q.t1, v1: q.v1, vs: q.vs || 5, ts: q.ts || 1, note: q.note || '↑ 越往上越快（每秒几米）' }); this.cx = { X, Y, box, t1: q.t1 };
    for (const f of q.fills || []) { poly(g, f.p.map(([t, v]) => [X(t), Y(v)]), f.c, f.a ?? .5); if (f.edge) { g.strokeStyle = T.panel; g.lineWidth = 2; g.stroke(); } }
    for (const l of q.lines || []) vline(g, l.p, X, Y, l.c || T.v, l.w || 3, l.a ?? 1);
    for (const d of q.dots || []) dot(g, X(d.t), Y(d.v), d.c || T.v, 5);
    for (const e of q.texts || []) txt(g, e.s, X(e.t) + (e.dx || 0), Y(e.v) + (e.dy || 4), { c: e.c || T.ink, size: e.size || 13, w: 700, a: e.a || 'center' });
  }
  /** 全程小地图：远近差太大时，大画面跟着车走，这里看全程 */
  drawMini(q, v) {
    const k = this.ctx(this.mini); if (!k || !q) return; const [g, w, h] = k, X = (x) => 12 + (x - q.a) / (q.b - q.a) * (w - 24);
    g.fillStyle = 'rgba(18,26,32,.74)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(8, h - 13); g.lineTo(w - 8, h - 13); g.stroke();
    const st = (w - 24) / (q.b - q.a) * 10 < 34 ? 20 : 10; for (let m = Math.ceil(q.a / st) * st; m <= q.b; m += st) if (m >= 0) { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(X(m), h - 13, 1, 3); txt(g, `${m}`, X(m), h - 2, { c: 'rgba(255,255,255,.75)', size: 9.5, a: 'center' }); }
    for (const s of v.strips || []) if (!s.thin) { g.fillStyle = s.c === COL.brake ? '#5b93ff' : s.c; g.fillRect(X(s.a), h - 17 - s.lane * 6, Math.max(0, X(s.b) - X(s.a)), 3.5); }
    if (v.wall != null) { g.fillStyle = '#ff6a50'; g.fillRect(X(v.wall), 5, 3, h - 18); }
    if (v.flag != null) { g.fillStyle = '#ffa63d'; g.fillRect(X(v.flag) - 1, 4, 2, h - 17); g.beginPath(); g.arc(X(v.flag), 5, 4, 0, 7); g.fill(); }
    if (v.ball) { g.fillStyle = '#ff6a50'; g.beginPath(); g.arc(X(v.ball.x), h - 18, 3, 0, 7); g.fill(); }
    for (const c of v.cars) { const x = X(c.s.x), y = h - 18 - c.lane * 6; g.fillStyle = c.color === COL.fast ? '#8fb8ff' : '#fff'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 9, y - 4); g.lineTo(x - 9, y + 4); g.fill(); }
  }
  /** 盖在整个舞台上的一层：图里的一块飞到路上去。fx = [{ from: [[秒, 速度] × 4], to: [[米, z] × 4], u: 0～1, c }] */
  drawFx(list) {
    list = list?.filter((f) => f.u > 0 && f.u < 1); this.fx.hidden = !list?.length; if (this.fx.hidden) return;
    const k = this.ctx(this.fx); if (!k || !list || !this.cx) return; const [g] = k, b = this.fx.getBoundingClientRect(), c = this.chart.getBoundingClientRect(), s = this.host.getBoundingClientRect();
    for (const f of list) {
      const u = f.u * f.u * (3 - 2 * f.u), vis = c.height > 10;
      const A = f.from.map(([t, v]) => (vis ? [this.cx.X(t) + c.left - b.left, this.cx.Y(v) + c.top - b.top] : [b.width / 2, b.height])), B = f.to.map(([x, z]) => { const p = this.st.project(x, z, .02); return [p[0] + s.left - b.left, p[1] + s.top - b.top]; });
      const Q = A.map((p, i) => [p[0] + (B[i][0] - p[0]) * u, p[1] + (B[i][1] - p[1]) * u - Math.sin(u * Math.PI) * 24]); poly(g, Q, f.c, .9); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      txt(g, f.s || '', Q.reduce((m, p) => m + p[0], 0) / 4, Q.reduce((m, p) => m + p[1], 0) / 4 + 5, { c: '#fff', size: 13, w: 700, a: 'center' });
    }
  }
  bar() {
    $('bar').innerHTML = `<button type="button" class="tb-b" id="tplay" aria-label="播放或暂停"></button><button type="button" class="tb-b" id="tback" aria-label="往回一格">−1格</button><button type="button" class="tb-b" id="tstep" aria-label="往前一格">+1格</button>
      <input type="range" id="tseek" min="0" max="1000" value="0" aria-label="时间轴"><output id="tnow"></output><span class="rates" role="group" aria-label="快慢"><button type="button" data-r="0.25">¼</button><button type="button" data-r="0.5">½</button><button type="button" data-r="1">1</button></span>`;
    this.rb = [...$('bar').querySelectorAll('.rates button')]; this.rb.forEach((b) => b.addEventListener('click', () => this.setRate(+b.dataset.r)));
    $('tplay').addEventListener('click', () => { if (this.playing) { this.playing = false; this.sync(); } else this.play(); });
    $('tstep').addEventListener('click', () => this.seek(this.t + .1)); $('tback').addEventListener('click', () => this.seek(this.t - .1));
    $('tseek').addEventListener('input', (e) => { const s = this.scene; this.seek(s.t0 + (s.T - s.t0) * e.target.value / 1000); });
    $('camb').addEventListener('click', () => { this.camMode = this.f?.view.cam.mode === 'all' ? 'follow' : 'all'; this.dirty = true; });
    const tg = $('ctoggle'); tg.addEventListener('click', () => { const b = $('stagebox').classList.toggle('nochart'); tg.textContent = b ? '打开速度图' : '收起速度图'; this.dirty = true; });
  }
  sync() {
    const s = this.scene, live = !!s.live; $('bar').classList.toggle('off', live); $('bar').querySelectorAll('button,input').forEach((b) => { b.disabled = live; });
    $('tplay').textContent = this.playing ? '⏸' : '▶'; $('tseek').value = s.T > s.t0 ? 1000 * (this.t - s.t0) / (s.T - s.t0) : 0; $('tnow').textContent = live ? '' : `${Math.max(0, this.t).toFixed(1)} 秒`;
  }
  /** 手指：场景有 place 时，在路上拖就是摆牌子；在速度图上拖就是拖时间 */
  pointer() {
    let on = false; const h = this.host, set = (e) => { const p = this.scene?.place; if (!p) return; const b = h.getBoundingClientRect(), x = this.st.toRoad(e.clientX - b.left, e.clientY - b.top); if (x != null) { p.set(Math.max(p.min, Math.min(p.max, Math.round(x)))); this.dirty = true; } };
    h.addEventListener('pointerdown', (e) => { if (!this.scene?.place || e.target.closest('button')) return; on = true; h.setPointerCapture(e.pointerId); set(e); e.preventDefault(); });
    h.addEventListener('pointermove', (e) => { if (on) set(e); }); for (const n of ['pointerup', 'pointercancel']) h.addEventListener(n, () => { on = false; });
    let c = false; const ch = this.chart, seek = (e) => { if (this.scene?.live || !this.cx) return; const { X, t1 } = this.cx, x = e.clientX - ch.getBoundingClientRect().left; this.seek((x - X(0)) / (X(t1) - X(0)) * t1); };
    ch.addEventListener('pointerdown', (e) => { c = true; ch.setPointerCapture(e.pointerId); seek(e); }); ch.addEventListener('pointermove', (e) => { if (c) seek(e); }); for (const n of ['pointerup', 'pointercancel']) ch.addEventListener(n, () => { c = false; });
  }
  /** 能不能摆：决定手指在画面上是拖牌子还是翻页 */
  placing(p) { this.scene.place = p; this.host.classList.toggle('placing', !!p); }
}
/** 文字讲到哪一段，画面就换到哪一段。secs = { 段落的编号: 进入时做什么 } */
export function follow(secs) {
  const list = Object.keys(secs).map((id) => $(id)); let now = '';
  const look = () => {
    const box = $('stagebox').getBoundingClientRect(), top = innerWidth <= 960 ? box.bottom : 0, line = top + (innerHeight - top) * .3; let id = list[0].id;
    for (const s of list) if (s.getBoundingClientRect().top < line) id = s.id;
    if (id !== now) { now = id; list.forEach((s) => s.classList.toggle('now', s.id === id)); secs[id](); }
  };
  addEventListener('scroll', look, { passive: true }); addEventListener('resize', look); look(); return { get now() { return now; } };
}
export { P, Sim, hold, slider, STILL, REDUCED };
