// 第 1～4、6、7、9～13 章共用：一个三维画面在几个位置之间挪、播放器、单选、多选、滑块、提示条
import {still} from './stage3.js';
import {$, $$, el, css, font, clamp} from './ui.js';

export function stageView(make, huds = []) {
  const view = el('div', {class: 'view'}), hud = el('div', {class: 'hud'}), say = el('div', {class: 'say'}), H = {}, ticks = [];
  for (const [k, n] of huds) { const b = el('span', {}), box = el('div', {}, el('small', {}, n), b); H[k] = {b, box}; hud.append(box); }
  view.append(hud, say); const slots = Object.fromEntries($$('.slot').map(s => [s.dataset.slot, s])), first = Object.keys(slots)[0]; slots[first].append(view);
  const W = make(view), V = {
    W, view, cur: first, onmount: null,
    h(k, t, c = '') { H[k].b.textContent = t; H[k].box.className = c; }, show(k, on) { H[k].box.hidden = !on; },
    say(t, c = '') { say.textContent = t; say.className = 'say ' + c; },
    tick(slot, fn) { ticks.push([slot, fn]); },
    mount(k) { if (V.cur === k) return; V.cur = k; slots[k].append(view); V.say(''); V.onmount?.(k); W?.rig?.go(k); if (still) W?.S.draw(.01); },
  };
  const hold = () => { for (const s of Object.values(slots)) s.style.minHeight = view.offsetHeight + 'px'; }; addEventListener('resize', hold); setTimeout(hold, 60);
  for (const k in slots) new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) V.mount(k); }, {rootMargin: '-15% 0px -15% 0px'}).observe(slots[k]);
  if (W) { const f = W.S.onframe; W.S.onframe = dt => { for (const [s, fn] of ticks) if (s === V.cur || s === '*') fn(dt); f?.(dt); }; }
  else { let last = 0; const g = t => { const dt = Math.max(0, Math.min(.05, (t - last) / 1000 || 0)); last = t; for (const [s, fn] of ticks) if (s === V.cur || s === '*') fn(dt); requestAnimationFrame(g); }; requestAnimationFrame(g); }
  return V;
}
// 播放器：t 从 0 到 dur；draw(t) 画这一刻；speed(t) 可以按时刻变速
export function player(V, slot, {dur, draw, speed = () => 1, btn, slider, end, start = 0}) {
  const P = {t: start, on: false, speed: 1, set(t) { P.t = clamp(t, 0, dur); draw(P.t); if (slider) $(slider).value = P.t / dur * 1000; }, play() { V.mount(slot); if (P.t >= dur - .001) P.t = 0; P.on = true; lab(); }, stop() { P.on = false; lab(); }, restart() { P.t = 0; P.play(); }};
  const b = btn && $(btn), lab = () => { if (b) b.textContent = P.on ? '暂停' : P.t >= dur - .001 ? '再播一遍' : P.t > start + .01 ? '接着播' : '播放'; };
  V.tick(slot, dt => { if (!P.on) return; P.t += dt * speed(P.t) * P.speed; if (P.t >= dur) { P.t = dur; P.on = false; P.set(P.t); lab(); end?.(); return; } P.set(P.t); });
  if (b) b.onclick = () => P.on ? P.stop() : P.play(); if (slider) $(slider).oninput = e => { V.mount(slot); P.on = false; P.t = e.target.value / 1000 * dur; draw(P.t); lab(); if (still) V.W?.S.draw(.016); }; lab(); return P;
}
export const tell = (s, c, h) => { const t = typeof s === 'string' ? $(s) : s; t.className = 'tell ' + c; t.innerHTML = h; };
export function seg(root, list, get, set) { const bs = list.map(([k, n]) => el('button', {class: 'btn', type: 'button', onclick() { set(k); up(); }}, n)), up = () => bs.forEach((b, i) => b.setAttribute('aria-pressed', get() === list[i][0])); (typeof root === 'string' ? $(root) : root).append(...bs); up(); return up; }
export function tog(root, list, o, fn) { const bs = list.map(([k, n]) => el('button', {class: 'btn', type: 'button', onclick() { o[k] = !o[k]; up(); fn?.(k); }}, n)), up = () => bs.forEach((b, i) => b.setAttribute('aria-pressed', !!o[list[i][0]])); (typeof root === 'string' ? $(root) : root).append(...bs); up(); return up; }
// 滑块：<label class="ctl">名字 [滑块] 数字</label>
export function slide(root, name, min, max, step, val, fmt, fn) { const o = el('output', {}, fmt(val)), i = el('input', {type: 'range', min, max, step, value: val, 'aria-label': name, oninput() { o.textContent = fmt(+i.value); fn(+i.value); }}); (typeof root === 'string' ? $(root) : root).append(el('label', {class: 'ctl'}, el('span', {}, name), i, o)); return v => { i.value = v; o.textContent = fmt(+i.value); }; }
// 试一遍的清单：每一条一盏灯，点了能看
export function runs(root, list, onpick, sel = -1) { (typeof root === 'string' ? $(root) : root).replaceChildren(...list.map((x, i) => el('li', {}, el('button', {class: 'btn', type: 'button', 'aria-pressed': i === sel, onclick() { onpick?.(i); }}, el('i', {class: 'lamp ' + (x.ok == null ? '' : x.ok ? 'go' : 'stop')}), el('b', {}, x.n), el('small', {}, x.t))))); }
// 二维画布的小工具
export const G2 = (c) => ({
  box(x, y, w, h, a, b = a, r = 4, vert = true) { const q = vert ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, a); q.addColorStop(1, b); c.fillStyle = q; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
  metal(x, y, w, h, r = 3, vert = true) { const q = vert ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, '#8d979a'); q.addColorStop(.28, '#e8ecec'); q.addColorStop(.6, '#b1babb'); q.addColorStop(1, '#6f797c'); c.fillStyle = q; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
  dot(x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); },
  line(pts, col, w = 2, dash) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]); },
  text(s, x, y, col = css('--ink'), px = 13, w = 400, al = 'left') { c.fillStyle = col; c.font = font(px, w); c.textAlign = al; c.fillText(s, x, y); c.textAlign = 'left'; },
  arrow(x1, y1, x2, y2, col, w = 3) { const a = Math.atan2(y2 - y1, x2 - x1), k = 5 + w * 1.6; c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(a) * k * .8, y2 - Math.sin(a) * k * .8); c.stroke(); c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - Math.cos(a - .45) * k, y2 - Math.sin(a - .45) * k); c.lineTo(x2 - Math.cos(a + .45) * k, y2 - Math.sin(a + .45) * k); c.fill(); },
});
