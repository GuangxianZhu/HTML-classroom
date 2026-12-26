// 动手的方式。现在有两种：踩（踏板，踩多深算多深）、摆（牌子，在 index.js 的 place 里，配一个同步的滑块）。
import { $ } from '../ui.js';
/** 踏板：按住越靠下踩得越深（0.4～1）；空格键等于踩到底。返回 { depth }，onDown(按下的时刻) */
export function hold(id, onDown, onDepth) {
  const b = $(id), s = { depth: 0 };
  const put = (d) => { s.depth = d; b.style.setProperty('--d', d); b.classList.toggle('held', d > 0); onDepth?.(d); };
  const at = (e) => { const r = b.getBoundingClientRect(); return Math.max(.4, Math.min(1, .4 + .6 * (e.clientY - r.top) / (r.height * .7))); };
  let on = false;
  b.addEventListener('pointerdown', (e) => { on = true; b.setPointerCapture(e.pointerId); if (!s.depth) onDown?.(e.timeStamp); put(at(e)); e.preventDefault(); });
  b.addEventListener('pointermove', (e) => { if (on) put(at(e)); });
  for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { on = false; put(0); });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  const key = (e) => e.key === ' ' && !/^(INPUT|SELECT|TEXTAREA|A)$/.test(e.target.tagName) && s.armed?.();
  addEventListener('keydown', (e) => { if (key(e)) { e.preventDefault(); if (!s.depth) { onDown?.(e.timeStamp); put(1); } } });
  addEventListener('keyup', (e) => { if (key(e)) { e.preventDefault(); put(0); } });
  return s;
}
/** 滑块：input#id 和 output#id+o */
export function slider(id, fmt, cb) {
  const el = $(id), out = $(`${id}o`), up = () => { out.textContent = fmt(+el.value); };
  el.addEventListener('input', () => { up(); cb?.(+el.value); }); up();
  return { el, get v() { return +el.value; }, set(v) { el.value = v; up(); } };
}
