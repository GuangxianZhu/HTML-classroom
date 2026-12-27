// 没有三维显示能力时的平面画法。和 view3.js 吃同一张清单（view），所以课里的代码不用分两套。
import { T, txt, drawCar, arrow } from '../ui.js';
import { placeLabels, LANE } from './view3.js';
import { CAR, CABIN, EARTH } from '../world/params.js';
import { drawProps, FLOOR2 } from './bench2.js';

export class Stage2 {
  constructor(host) {
    this.host = host; this.labels = []; this.c = document.createElement('canvas'); host.prepend(this.c); this.g = this.c.getContext('2d');
    this.size(); new ResizeObserver(() => { this.size(); this.dirty = true; }).observe(host);
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return; this.w = w; this.h = h; this.c.width = w * d; this.c.height = h * d; this.c.style.width = `${w}px`; this.c.style.height = `${h}px`; this.g.setTransform(d, 0, 0, d, 0, 0); }
  y(z) { return this.h * (z > 0 ? .82 : .52); }
  project(x, z = LANE[0], y = 0) { if (this.map) return this.map(x, y, z); return [(x - this.x0) * this.k, this.y(z) - y * this.k]; }
  toRoad(px) { return this.x0 + px / this.k; }
  toPoint(px, py) { const f = this.fm; if (!f) return null; const a = f.cx + (px - this.w / 2) / f.k, b = f.cy - (py - this.h / 2) / f.k; return f.top ? { x: a, y: 0, z: -b } : { x: a, y: b, z: 0 }; }
  /** 新场景的平面画法：(cx, cy) 放在正中间，至少看得见 w × h；top = 从天上往下看 */
  frame(cx, cy, w, h, top) { const k = Math.min(this.w / w, this.h / h); this.fm = { cx, cy, k, top }; this.map = (x, y, z) => [this.w / 2 + (x - cx) * k, this.h / 2 - ((top ? -z : y) - cy) * k]; return k; }
  world(v) {
    const g = this.g, { w, h } = this, c = v.cam, ln = (p, col, lw, a = 1) => { if (p.length < 2) return; g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.globalAlpha = 1; }, ci = (x, y, r, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1; };
    g.fillStyle = v.world === 'globe' ? '#0a101a' : T.panel2; g.fillRect(0, 0, w, h);
    if (v.world === 'cliff') {
      const k = this.frame(...(c.c || [22, 23]).slice(0, 2), c.w || 72, c.h || 58), P = (x, y) => this.map(x, y, 0), [ox, oy] = P(0, 0); g.fillStyle = '#8ba063'; g.fillRect(0, oy, w, h); if (!v.open) { g.fillStyle = '#a3978a'; g.fillRect(0, oy - 45 * k, ox, 45 * k); }
      for (let x = 0; x <= 120; x += 10) { const q = P(x, 0); g.fillStyle = '#fff'; g.fillRect(q[0] - 1, oy, 2, 6); txt(g, `${x}`, q[0], oy + 18, { c: '#22301a', size: 11, a: 'center' }); }
      if (v.flag != null) { const q = P(v.flag, 0); ln([q, P(v.flag, 48)], '#f28a12', 3, .8); ci(q[0], P(0, 48)[1], 7, '#f28a12'); } if (v.target != null) { const q = P(v.target, 0); g.fillStyle = '#c8281c'; g.fillRect(q[0] - 3.4 * k, oy - 2, 6.8 * k, 5); }
      for (const b of v.ghosts || []) ci(...P(b.x, b.y + 1), 1 * k, b.c, .4); for (const b of v.balls || []) { ci(...P(b.x, b.y + 1.2), Math.max(4, 1.25 * k), b.c); if (b.lamp) { ln([P(b.x, b.y), P(b.x, 0)], '#d8a800', 1.5); ln([P(b.x, b.y + 1.2), P(0, b.y + 1.2)], '#d8a800', 1.5); g.fillStyle = '#15100a'; g.fillRect(P(b.x, 0)[0] - 7, oy - 2, 14, 4); g.fillRect(ox - 2, P(0, b.y + 1.2)[1] - 7, 4, 14); } }
      if (v.drone) { const q = P(v.drone.x, v.drone.y + 2.6); g.fillStyle = '#2b3137'; g.fillRect(q[0] - 2.8 * k, q[1] - 2, 5.6 * k, 4); g.fillRect(q[0] - k, q[1] - .6 * k, 2 * k, 1.2 * k); } if (v.box) { const q = P(v.box.x, v.box.y + 1.6); g.fillStyle = '#b98a55'; g.fillRect(q[0] - k, q[1], 2 * k, 1.6 * k); }
    } else if (v.world === 'bench') {
      const p = c.c || [0, 1], k = this.frame(p[0], p[1], c.w || 8, c.h || 4), flat = this.map; this.map = (x, y, z = 0) => flat(x, y - z * .22, 0); const [, gy] = this.map(0, 0, -3), [a, b] = FLOOR2[v.floor || 'tile']; g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, gy, w, h); drawProps(g, v.props, (x, y, z) => this.map(x, y, z), k);
    } else if (v.world === 'curve') {
      const s = v.car.s, top = c.mode === 'top', p = v.path, k = top ? this.frame(...(c.c || [0, p.r]), c.w || 84, c.h || 60, true) : this.frame(s.x, s.y, 46, 30, true), P = (x, y) => this.map(x, 0, -y), ring = p.arc === Infinity, L = [], N = 160; g.fillStyle = ring ? '#8a8f93' : v.road === 'ice' ? '#dde4e6' : '#8ba063'; g.fillRect(0, 0, w, h);
      for (let i = 0; i <= N; i++) { const q = p.at(ring ? 2 * Math.PI * p.r * i / N : -90 + (p.len + 180) * i / N); L.push(P(q.x, q.y)); } ln(L, '#fff', (ring ? 5.1 : 8.7) * k); ln(L, ring ? '#7b8186' : { dry: '#7b8186', wet: '#4d555c', ice: '#bcd3e0' }[v.road || 'dry'], (ring ? 4.7 : 8.1) * k);
      if (v.goal) { const q = P(v.goal.x, v.goal.y); ci(...q, 4 * k, '#17a05f', .55); } if (v.gate != null) { const q = p.at(v.gate), n = 2.7; ln([P(q.x - Math.sin(q.psi) * n, q.y + Math.cos(q.psi) * n), P(q.x + Math.sin(q.psi) * n, q.y - Math.cos(q.psi) * n)], '#f28a12', 4); }
      ln((v.skid || []).map(([x, y]) => P(x, y)), '#15171a', 1.6 * k, .5); ln((v.trail || []).map(([x, y]) => P(x, y)), '#2261d8', Math.max(2, .5 * k)); const q = P(s.x, s.y); g.save(); g.translate(...q); g.rotate(-s.psi); g.fillStyle = v.car.color; const l = Math.max(10, 4.5 * k), b = l * .42; g.fillRect(-l / 2, -b / 2, l, b); g.fillStyle = '#22303a'; g.fillRect(l * .08, -b * .4, l * .16, b * .8); g.restore();
    } else if (v.world === 'globe') {
      const r = c.r || 8, k = this.frame(...(c.c || [0, 0]).slice(0, 2), r * 2.1, r * 2.1), z = 6.4 / (v.r0 || EARTH.r), P = ([x, y]) => this.map(x * z, y * z, 0), o = this.map(0, 0, 0); ci(...o, 5.9 * k, v.rock ? '#7d7466' : '#2a5f9a'); g.fillStyle = '#8b8072'; const t = this.map(-.1, 6.4, 0); g.beginPath(); g.moveTo(t[0], t[1]); g.lineTo(t[0] - .7 * k, t[1] + .7 * k); g.lineTo(t[0] + .6 * k, t[1] + .7 * k); g.fill();
      for (const q of v.old || []) ln(q.map(P), '#9fb4c8', 1.2, .6); ln((v.path || []).map(P), '#ffb347', 2.5); if (v.ball) ci(...P([v.ball.x, v.ball.y]), 5, '#ffa63d');
    } else {
      const s = v.hit, k = this.frame(...(c.c || [-1.9, .84]).slice(0, 2), c.w || 4.3, c.h || 1.9), X = s.xc - 2.25, P = (x, y) => this.map(X + x, y, 0), d = s.xp - s.xc, [, gy] = P(0, 0), wx = this.map(0, 0, 0)[0], W = -.31 + CABIN.gap + CABIN.room; g.fillStyle = '#b9bec0'; g.fillRect(0, gy, w, h); g.fillStyle = '#8f8b82'; g.fillRect(wx, gy - 1.7 * k, 1.6 * k, 1.7 * k);
      const f = (a, col) => { g.fillStyle = col; g.beginPath(); a.forEach(([x, y], i) => { const q = P(x, y); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.fill(); }, n = 2.25 - Math.max(0, s.xc); f([[-2.2, .3], [-2.2, .9], [-1.7, 1], [-1.1, 1.42], [.2, 1.44], [.95, .95], [n - .1, .8], [n, .3]], '#8b1f1a'); f([[-1.2, .4], [-1, 1.32], [.15, 1.34], [.85, .92], [.8, .4]], '#dfe6ea'); for (const x of [-1.3, 1.3]) { ci(...P(x, .3), .3 * k, '#17181a'); ci(...P(x, .3), .18 * k, '#b9bec3'); }
      ln([P(-.6, .4), P(-.75, 1.2)], '#3b4148', .14 * k); ln([P(-.62, .38), P(-.1, .38)], '#3b4148', .12 * k); ln([P(W, .75), P(W + .06, 1.12)], '#23272b', 4); ln([P(W, .93), P(.95, .82)], '#23272b', 5); const hp = [-.42 + d * .5, .5], ch = [-.44 + d, .95]; ln([P(...hp), P(...ch)], '#4d7ea8', .24 * k); ln([P(...hp), P(.12 + d * .4, .62), P(.5, .3)], '#3f6c93', .11 * k); ln([P(ch[0], 1.02), P((ch[0] + W) / 2, .8), P(W, .93)], '#d99a3c', .07 * k); ci(...P(-.48 + d * 1.02, 1.22 - d * .16), .12 * k, '#d99a3c');
      if (v.bag !== false && s.fill > .02) { const th = Math.max(.04, CABIN.room * s.fill - s.dip), q = P(W - th / 2, .95); g.fillStyle = '#f4f1ea'; g.strokeStyle = '#a9a49a'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(q[0], q[1], th / 2 * k, .3 * s.fill * k, 0, 0, 7); g.fill(); g.stroke(); }
    }
    if (v.world !== 'bench') drawProps(g, v.props, (x, y) => this.map(x, y, 0), this.fm.k); this.arrows(v); placeLabels(this, v.labels || []);
  }
  arrows(v) { const g = this.g; for (const a of v.arrows || []) { const p = this.project(a.at[0], a.at[2], a.at[1]), n = Math.hypot(...a.dir), q = this.project(a.at[0] + a.dir[0] / n * a.len, a.at[2] + a.dir[2] / n * a.len, a.at[1] + a.dir[1] / n * a.len); arrow(g, ...p, ...q, a.c || '#d63a20', 4, 10); } }
  render(v) {
    if (v.world && v.world !== 'road') { this.world(v); return; } this.map = null; this.fm = null;
    const g = this.g, { w, h } = this, c = v.cam, W = c.mode === 'all' ? (c.b - c.a) * 1.06 : c.mode === 'drive' ? 62 : c.w || 13.5, mid = c.mode === 'all' ? (c.a + c.b) / 2 : c.mode === 'drive' ? c.x + 22 : c.x - 1.6;
    this.k = w / W; this.x0 = mid - W / 2; const X = (x) => (x - this.x0) * this.k;
    g.fillStyle = T.panel2; g.fillRect(0, 0, w, h); g.fillStyle = { dry: '#7b8186', wet: '#4d555c', ice: '#bcd3e0' }[v.road || 'dry']; g.fillRect(0, h * .36, w, h * .56);
    const st = W > 60 ? 20 : 10; for (let m = Math.max(0, Math.ceil(this.x0 / st) * st); m < this.x0 + W; m += st) { g.fillStyle = '#f2c230'; g.fillRect(X(m) - 1, h * .9, 2, h * .04); txt(g, `${m} 米`, X(m), h - 3, { c: T.ink2, size: 11, a: 'center' }); }
    for (const s of v.strips || []) { g.globalAlpha = s.op ?? .85; g.fillStyle = s.c; g.fillRect(X(s.a), this.y(LANE[s.lane]) - 5 + (s.dz || 0) * 4, Math.max(0, (s.b - s.a) * this.k), s.w && s.w < .5 ? 2 : s.w > 2 ? 16 : 8); g.globalAlpha = 1; }
    if (v.wall != null) { g.fillStyle = '#c8281c'; g.fillRect(X(v.wall), this.y(1) - 30, 6, 30); }
    if (v.flag != null) { g.fillStyle = '#f28a12'; g.fillRect(X(v.flag) - 1.5, this.y(1) - 46, 3, 52); g.beginPath(); g.arc(X(v.flag), this.y(1) - 46, 8, 0, 7); g.fill(); }
    if (v.ball) { g.fillStyle = '#e0402a'; g.beginPath(); g.arc(X(v.ball.x), this.y(1) - 6 - v.ball.y * this.k, Math.max(4, .4 * this.k), 0, 7); g.fill(); }
    for (const o of v.cars) if (o.truck) { const k = this.k, x = X(o.s.x), y = this.y(LANE[o.lane]); const b = o.dir < 0; g.fillStyle = '#e9ebea'; g.fillRect(x + (b ? 1.9 * k : 0), y - 2.9 * k, (o.truck - 1.9) * k, 2.3 * k); g.fillStyle = o.color; g.fillRect(x + (b ? 0 : (o.truck - 1.8) * k), y - 2.4 * k, 1.8 * k, 1.8 * k); for (const a of [1.1, o.truck - 1.1]) { g.fillStyle = '#17181a'; g.beginPath(); g.arc(x + a * k, y - .42 * k, .42 * k, 0, 7); g.fill(); } } else drawCar(g, X(Math.min(o.s.x, v.wall ?? 1e9) - CAR.len / 2 * (o.dir || 1)), this.y(LANE[o.lane]), CAR.len * this.k, { color: o.color, wheel: o.s.wheel, dir: o.dir || 1 });
    drawProps(g, v.props, (x, y, z) => this.project(x, z < -1 ? z : LANE[0], y), this.k);
    this.arrows(v); placeLabels(this, v.labels || []);
  }
}
