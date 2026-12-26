// 没有三维显示能力时的平面画法。和 view3.js 吃同一张清单（view），所以课里的代码不用分两套。
import { T, txt, drawCar } from '../ui.js';
import { placeLabels, LANE } from './view3.js';
import { CAR } from '../world/params.js';

export class Stage2 {
  constructor(host) {
    this.host = host; this.labels = []; this.c = document.createElement('canvas'); host.prepend(this.c); this.g = this.c.getContext('2d');
    this.size(); new ResizeObserver(() => { this.size(); this.dirty = true; }).observe(host);
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return; this.w = w; this.h = h; this.c.width = w * d; this.c.height = h * d; this.c.style.width = `${w}px`; this.c.style.height = `${h}px`; this.g.setTransform(d, 0, 0, d, 0, 0); }
  y(z) { return this.h * (z > 0 ? .82 : .52); }
  project(x, z = LANE[0], y = 0) { return [(x - this.x0) * this.k, this.y(z) - y * this.k]; }
  toRoad(px) { return this.x0 + px / this.k; }
  render(v) {
    const g = this.g, { w, h } = this, c = v.cam, W = c.mode === 'all' ? (c.b - c.a) * 1.06 : c.mode === 'drive' ? 62 : c.w || 13.5, mid = c.mode === 'all' ? (c.a + c.b) / 2 : c.mode === 'drive' ? c.x + 22 : c.x - 1.6;
    this.k = w / W; this.x0 = mid - W / 2; const X = (x) => (x - this.x0) * this.k;
    g.fillStyle = T.panel2; g.fillRect(0, 0, w, h); g.fillStyle = { dry: '#7b8186', wet: '#4d555c', ice: '#bcd3e0' }[v.road || 'dry']; g.fillRect(0, h * .36, w, h * .56);
    const st = W > 60 ? 20 : 10; for (let m = Math.max(0, Math.ceil(this.x0 / st) * st); m < this.x0 + W; m += st) { g.fillStyle = '#f2c230'; g.fillRect(X(m) - 1, h * .9, 2, h * .04); txt(g, `${m} 米`, X(m), h - 3, { c: T.ink2, size: 11, a: 'center' }); }
    for (const s of v.strips || []) { g.globalAlpha = s.op ?? .85; g.fillStyle = s.c; g.fillRect(X(s.a), this.y(LANE[s.lane]) - 5 + (s.dz || 0) * 4, Math.max(0, (s.b - s.a) * this.k), s.w && s.w < .5 ? 2 : 8); g.globalAlpha = 1; }
    if (v.wall != null) { g.fillStyle = '#c8281c'; g.fillRect(X(v.wall), this.y(1) - 30, 6, 30); }
    if (v.flag != null) { g.fillStyle = '#f28a12'; g.fillRect(X(v.flag) - 1.5, this.y(1) - 46, 3, 52); g.beginPath(); g.arc(X(v.flag), this.y(1) - 46, 8, 0, 7); g.fill(); }
    if (v.ball) { g.fillStyle = '#e0402a'; g.beginPath(); g.arc(X(v.ball.x), this.y(1) - 6 - v.ball.y * this.k, Math.max(4, .4 * this.k), 0, 7); g.fill(); }
    for (const o of v.cars) drawCar(g, X(Math.min(o.s.x, v.wall ?? 1e9) - CAR.len / 2), this.y(LANE[o.lane]), CAR.len * this.k, { color: o.color, wheel: o.s.wheel });
    placeLabels(this, v.labels || []);
  }
}
