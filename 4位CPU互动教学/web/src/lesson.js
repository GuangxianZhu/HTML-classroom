// 前两段（基础、指令）的页面外壳：画面、动手清单、讲解、“装在哪里”小地图、沿线跑的小数字。
import { refs } from './course.js';
import { placeMap } from './board.js';
import * as v3 from './view3.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = null, state = null, done = [], raf = 0, timer = 0;

export function openLesson(lesson) {
  stopLesson();
  cur = lesson; state = lesson.init(); done = lesson.tries.map(() => false);
  $('one').innerHTML = refs(lesson.one);
  $('talk').innerHTML = refs(lesson.body) + (lesson.place ? `<h3>它装在机器的哪里</h3><p>亮着的就是。</p><div class="place">${placeMap(lesson.place)}</div>` : '');
  v3.openFor(lesson); $('note3').hidden = true;
  render('');
}
export function stopLesson() { v3.close(); cancelAnimationFrame(raf); clearInterval(timer); timer = 0; cur = null; }

function render(anim) {
  const active = document.activeElement, key = active && $('stage').contains(active) ? active.dataset.k : null;
  $('stage').innerHTML = cur.view(state);
  const solid = v3.wants();
  $('tabs').hidden = !v3.has3d(); $('no3d').hidden = v3.has3d();
  for (const [id, on] of [['tab2', !solid], ['tab3', solid]]) { $(id).classList.toggle('sel', on); $(id).setAttribute('aria-pressed', on); }
  $('stage').classList.toggle('anim', anim === 'flow' && !calm);
  if (key) $('stage').querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true });
  cur.tries.forEach(([, ok], i) => { if (ok(state)) done[i] = true; });
  const next = done.indexOf(false);
  $('tries').innerHTML = cur.tries.map(([t], i) => `<li class="${done[i] ? 'ok' : i === next ? 'now' : ''}">${t}</li>`).join('');
  $('allok').hidden = next >= 0;
  cancelAnimationFrame(raf);
  if (solid) v3.mount($('stage'), state, anim);
  else if (anim === 'flow' && !calm) flow(cur.frame(state).b.tokens);
  // 自动走
  if (state.run && !timer) timer = setInterval(() => act('tick'), 2200);
  if (!state.run && timer) { clearInterval(timer); timer = 0; }
}

function act(k) {
  if (!cur) return;
  render(cur.on(k, state) || '');
  if (cur.frame) follow();
}
// 走指令时说明和按钮吸在屏幕底边，小屏幕放不下整张图：平时对齐上边（看程序和指令），第⑤步对齐下边（看存进去、打到屏幕上）
function follow() {
  const r = $('stage').getBoundingClientRect(), over = r.bottom - innerHeight, ph = state.p ? (state.p - 1) % 5 : 0;
  let d = 0;
  if (ph === 4) d = Math.max(0, over);
  else if (r.top > 8 && over > 4) d = Math.min(r.top - 6, over);
  else if (ph === 0 && r.top < -20) d = r.top - 6;
  if (d) scrollBy({ top: d, behavior: calm ? 'auto' : 'smooth' });
}

// 折线上走了 d 远的那个点。自己算：没挂到页面上的线，Safari 的 getPointAtLength 会报错
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0);
    if (d <= l || i === pts.length - 1) { const u = l ? Math.min(1, d / l) : 1; return `${(x0 + (x1 - x0) * u).toFixed(1)} ${(y0 + (y1 - y0) * u).toFixed(1)}`; }
    d -= l;
  }
}

// 数字沿着线跑一趟，看清楚谁送到谁那里
function flow(tokens) {
  const g = $('stage').querySelector('.tokens');
  if (!g || !tokens.length) return;
  const ns = 'http://www.w3.org/2000/svg';
  const run = tokens.map(({ pts, val }) => {
    const n = document.createElementNS(ns, 'g');
    n.innerHTML = `<circle r="12" fill="#e8590c" stroke="#fff" stroke-width="2"/><text text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" fill="#fff">${val}</text>`;
    g.append(n);
    return { pts, n, len: pts.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0) };
  });
  const t0 = performance.now(), T = 850;
  const tick = (now) => {
    const u = Math.min(1, Math.max(0, (now - t0) / T)), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
    for (const r of run) { r.n.setAttribute('transform', `translate(${along(r.pts, r.len * e)})`); }
    if (u < 1) raf = requestAnimationFrame(tick); else g.innerHTML = '';
  };
  tick(t0);
}

v3.setup({ act, redraw: () => cur && render(''), fail: () => { if (!cur) return; $('note3').hidden = false; render(''); } });
$('tab2').onclick = () => { v3.choose(false); render(''); };
$('tab3').onclick = () => { v3.choose(true); $('note3').hidden = true; render(''); };
$('stage').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) act(b.dataset.k); });
$('stage').addEventListener('keydown', (e) => {
  const b = e.target.closest('g[data-k]');
  if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); act(b.dataset.k); }
});
export const lessonKey = (k) => { if (cur?.frame) act(k); };
export const peek = () => ({ cur, state, done, act, v3: v3.probe() });
