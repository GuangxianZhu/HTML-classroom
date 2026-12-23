// 各章共用：进度灯、选择题、画布、复制
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(x => x != null)); return e;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

// 进度：每章七盏灯，存在这台设备的浏览器里
const CH = $('main')?.dataset.ch, KEY = 'jqtsd';
export const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export function done(s) {
  $(`.lamps a[data-s="${s}"]`)?.classList.add('ok');
  try { const d = load(); (d[CH] ||= {})[s] = 1; localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 无痕模式存不了，不影响看 */ }
}
export function initBar() {
  const d = load()[CH] || {}; for (const s in d) $(`.lamps a[data-s="${s}"]`)?.classList.add('ok');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) $$('.lamps a').forEach(a => a.classList.toggle('now', a.dataset.s === e.target.id));
  }), {rootMargin: '-30% 0px -60% 0px'});
  $$('section[id]').forEach(s => io.observe(s));
}

// 二维画布：按容器宽度重画，深浅色切换时重画；draw(ctx, w, h)
export function plot(cv, ratio, draw, minH = 200, maxH = 1e4) {
  const paint = () => {
    const w = cv.clientWidth; if (!w) return;
    const h = Math.min(maxH, Math.max(minH, w * ratio)), d = Math.min(3, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.lineJoin = c.lineCap = 'round'; draw(c, w, h);
  };
  new ResizeObserver(paint).observe(cv); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', paint);
  return paint;
}
export const font = (px, w = 400) => `${w} ${px}px "B612","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif`;
// 看得见才跑的动画循环；tick(秒)
export function loop(node, tick) {
  let on = false, vis = false, last = 0, id = 0;
  const step = t => { id = 0; if (!on || !vis) return; const dt = Math.max(0, Math.min(.05, (t - last) / 1000 || 0)); last = t; tick(dt); kick(); };
  const kick = () => { if (on && vis && !id) id = requestAnimationFrame(step); };
  new IntersectionObserver(e => { vis = e[0].isIntersecting; last = performance.now(); kick(); }).observe(node);
  return {go() { on = true; last = performance.now(); kick(); }, stop() { on = false; }, get on() { return on; }};
}

// 选择题：每个选项都有自己的解释
export function quiz(root, items) {
  const left = new Set(items.keys());
  items.forEach((it, n) => {
    const tell = el('p', {class: 'tell', hidden: true, 'aria-live': 'polite'});
    const opts = it.o.map((t, i) => el('button', {class: 'btn', type: 'button', onclick() {
      opts.forEach((b, j) => b.classList.remove('no') || b.classList.toggle('ok', j === i && i === it.a));
      if (i !== it.a) opts[i].classList.add('no');
      tell.hidden = false; tell.className = 'tell ' + (i === it.a ? 'good' : 'bad'); tell.innerHTML = `<b>${i === it.a ? '对。' : '再想想。'}</b>${it.w[i]}`;
      if (i === it.a) { left.delete(n); if (!left.size) done('s6'); }
    }}, el('i', {}, 'ABCD'[i]), el('span', {}, t)));
    root.append(el('div', {class: 'q'}, el('p', {html: `第 ${n + 1} 题　${it.q}`}), el('div', {class: 'opts'}, opts), tell));
  });
}
export function copy(btn, text) {
  const ok = () => { const t = btn.textContent; btn.textContent = '复制好了'; setTimeout(() => { btn.textContent = t; }, 1600); };
  const old = () => { const a = el('textarea', {style: 'position:fixed;opacity:0'}); a.value = text; document.body.append(a); a.select(); try { document.execCommand('copy'); ok(); } catch { btn.textContent = '复制不了，请长按选中'; } a.remove(); };
  navigator.clipboard?.writeText ? navigator.clipboard.writeText(text).then(ok, old) : old();
}
export function card(root, title, items) {
  const b = el('button', {class: 'btn', type: 'button', onclick() { copy(b, title + '\n' + items.map(t => '□ ' + t).join('\n')); done('s7'); }}, '复制文字');
  root.append(el('div', {class: 'card'}, el('h3', {}, title), el('ul', {}, items.map(t => el('li', {}, t))),
    el('div', {class: 'row', style: 'margin-top:16px'}, b, el('button', {class: 'btn', type: 'button', onclick() { done('s7'); print(); }}, '打印这张卡'))));
}
export const seen = (node, fn) => { const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); fn(); } }, {threshold: .4}); io.observe(node); };
