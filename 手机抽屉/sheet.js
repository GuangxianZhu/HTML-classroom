// 手机竖屏的“模型铺满 + 说明抽屉”。各演示的 main.js 直接 import，打包时会并进单文件页面；用法见同目录 README.md
const MQ = '(max-width:600px),(max-width:820px) and (orientation:portrait)', GRAB = 36;
const list = (s) => (Array.isArray(s) ? s : [s]), sel = (s, pre, post = '') => list(s).map((q) => `html.ps-on${pre} ${q}${post}`).join(',');
const seen = (s) => list(s || []).flatMap((q) => [...document.querySelectorAll(q)]).find((e) => e.getClientRects().length);

/* o.stage  三维画面的外框（必须自己会跟着外框改大小：ResizeObserver 或 window resize 都行）
   o.panel  说明栏；o.scroll 说明栏里会滚动的那块（说明栏自己滚就不写）；o.foot 收起后还要留着的按钮条
   o.dock   跟在抽屉上沿的控件条；o.top / o.bottom 画面上方 / 屏幕最下方固定的条；o.title 收起后显示的标题
   o.mid    展开一半时占多高（0~1）；o.start 一开始的档位；o.name 没有标题时的叫法；mid 大于 1 时按像素算（内容多高就多高） */
export function phoneSheet(o) {
  const root = document.documentElement, mq = matchMedia(MQ), st = document.createElement('style'), grab = document.createElement('div');
  const S = { on: false, at: o.start || 'mid', h: 0, auto: false, el: grab };
  st.textContent = `.ps-grab{display:none}
${sel(o.stage, '')}{position:fixed!important;left:0!important;right:0!important;top:var(--ps-top)!important;bottom:var(--ps-stage)!important;width:auto!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important}
${sel(o.panel, '')}{position:fixed!important;left:0!important;right:0!important;top:auto!important;bottom:var(--ps-bot)!important;width:auto!important;height:calc(var(--ps-h) - ${GRAB}px)!important;min-height:0!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;z-index:40!important;transition:height .24s ease-out;overscroll-behavior:contain}
${o.scroll ? `${sel(o.scroll, '')}{overscroll-behavior:contain}${sel(o.scroll, '.ps-low')}{flex:none!important;height:0!important;min-height:0!important;padding-top:0!important;padding-bottom:0!important;overflow:hidden!important}` : `${sel(o.panel, '.ps-low')}{padding-top:0!important;padding-bottom:0!important;overflow:hidden!important}`}
${o.dock ? `${sel(o.dock, '')}{position:fixed!important;left:0!important;right:0!important;top:auto!important;bottom:calc(var(--ps-bot) + var(--ps-h))!important;width:auto!important;margin:0!important;z-index:39!important;transition:bottom .24s ease-out}` : ''}
html.ps-on .ps-grab{display:flex;align-items:center;justify-content:space-between;gap:8px;position:fixed;left:0;right:0;bottom:calc(var(--ps-bot) + var(--ps-h) - ${GRAB}px);height:${GRAB + 1}px;z-index:41;padding:5px 6px 0;box-sizing:border-box;border-top:1px solid #8886;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;transition:bottom .24s ease-out}
.ps-grab i{position:absolute;left:50%;top:5px;width:44px;height:5px;margin-left:-22px;border-radius:3px;background:currentColor;opacity:.35}
.ps-grab button{all:unset;box-sizing:border-box;cursor:pointer;font-size:14px;line-height:30px;padding:0 10px;white-space:nowrap;-webkit-tap-highlight-color:transparent}.ps-grab button:focus-visible{outline:2px solid currentColor;outline-offset:-3px}
.ps-grab .ps-l{overflow:hidden;text-overflow:ellipsis;min-width:0}.ps-low .ps-l{font-weight:700;font-size:15px}.ps-high .ps-l{visibility:hidden}.ps-grab .ps-r{flex:none;opacity:.8}
.ps-drag ${list(o.panel).join(',.ps-drag ')},.ps-drag .ps-grab${o.dock ? `,.ps-drag ${o.dock}` : ''}{transition:none!important}
@media (prefers-reduced-motion:reduce){.ps-grab,${sel(o.panel, '')}{transition:none!important}}`;
  document.head.append(st);
  grab.className = 'ps-grab'; grab.innerHTML = '<i></i><button type="button" class="ps-l"></button><button type="button" class="ps-r"></button>'; document.body.append(grab);
  const L = grab.querySelector('.ps-l'), R = grab.querySelector('.ps-r'), px = (k, v) => root.style.setProperty('--ps-' + k, Math.round(v) + 'px');
  const hOf = (s) => { const e = seen(s); return e ? e.offsetHeight : 0; };
  let H = 0, bot = 0, self = false, timer = 0;
  const hFor = (k) => { if (k === 'high') return H; if (k === 'low') return GRAB + (o.foot ? hOf(o.foot) : 0); const m = typeof o.mid === 'function' ? o.mid() : o.mid || .38; return Math.round(Math.min(H * .72, m > 1 ? m + GRAB : Math.max(H * m, 230))); };
  const tell = () => { self = true; dispatchEvent(new Event('resize')); self = false; o.change?.(S); };
  const fitStage = (h) => { px('stage', bot + h + (o.dock ? hOf(o.dock) : 0)); tell(); };
  const paint = () => { const p = seen(o.panel); if (p) { let e = p, bg = ''; while (e && !bg) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$|transparent/.test(c)) bg = c; e = e.parentElement; } grab.style.background = bg || '#fff'; grab.style.color = getComputedStyle(p).color; } const t = o.title && seen(o.title); L.textContent = S.at === 'low' ? (S.name = t ? t.textContent.trim() : S.name || o.name || '说明') : '展开全文'; R.textContent = { low: '看说明', mid: '只看模型', high: '回到模型' }[S.at]; };
  // 画面只在停下来时改一次大小：变大先改，变小等抽屉滑到位再改，中途不闪
  S.set = (k, now) => { S.at = k; if (!S.on) return; for (const c of ['low', 'mid', 'high']) root.classList.toggle('ps-' + c, c === k); const h = hFor(k), up = h > S.h; S.h = h; px('h', h); paint(); clearTimeout(timer); if (k === 'high') return o.change?.(S); if (now || !up) fitStage(h); else timer = setTimeout(() => fitStage(h), 250); };
  S.layout = () => { const on = mq.matches, flip = on !== S.on; S.on = on; root.classList.toggle('ps-on', on); if (!on) { if (flip) { root.classList.remove('ps-low', 'ps-mid', 'ps-high'); tell(); } return; } const top = o.top ? Math.max(0, ...list(o.top).map((q) => document.querySelector(q)).filter((e) => e && e.getClientRects().length).map((e) => e.getBoundingClientRect().bottom)) : 0; bot = hOf(o.bottom); H = innerHeight - top - bot; px('top', top); px('bot', bot); S.set(S.at, true); };
  S.play = () => { if (S.on && S.at !== 'low') { S.auto = true; S.set('low'); } };                       // 播放时让出画面
  S.step = (k) => { if (!S.on) return; const a = S.auto; S.auto = false; if (k) S.set(k); else if (S.at === 'high' || a) S.set('mid'); else S.set(S.at); }; // 翻页：自动收起的恢复，自己收起的不动
  let d = null, moved = false;
  grab.addEventListener('pointerdown', (e) => { moved = false; d = { y: e.clientY, h: S.h, v: 0, py: e.clientY, pt: e.timeStamp, id: e.pointerId }; });
  addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; const dy = d.y - e.clientY; if (!moved && Math.abs(dy) < 7) return; if (!moved) { moved = true; grab.setPointerCapture(d.id); root.classList.add('ps-drag'); root.classList.remove('ps-low'); } d.v = (d.py - e.clientY) / Math.max(1, e.timeStamp - d.pt); d.py = e.clientY; d.pt = e.timeStamp; d.now = Math.min(H, Math.max(hFor('low'), d.h + dy)); px('h', d.now); });
  const up = () => { if (d && moved) { root.classList.remove('ps-drag'); const aim = d.now + d.v * 180; S.h = d.now; S.auto = false; S.set(['low', 'mid', 'high'].reduce((a, b) => Math.abs(hFor(b) - aim) < Math.abs(hFor(a) - aim) ? b : a)); } d = null; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); // 听整个窗口：手指一下划出抽屉也接得住
  const tap = (k) => { if (moved) return; S.auto = false; S.set(k); };
  L.onclick = () => tap(S.at === 'low' ? 'mid' : 'high'); R.onclick = () => tap(S.at === 'mid' ? 'low' : 'mid');
  mq.addEventListener('change', S.layout); addEventListener('resize', () => { if (!self) S.layout(); });
  const ro = new ResizeObserver(() => { if (S.on) S.layout(); }); for (const q of [...list(o.top || []), ...list(o.bottom || []), ...list(o.dock || []), ...list(o.foot || [])]) { const e = document.querySelector(q); if (e) ro.observe(e); }
  if (o.title) for (const q of list(o.panel)) for (const e of document.querySelectorAll(q)) new MutationObserver(() => { if (S.on && S.at === 'low') paint(); }).observe(e, { childList: true, subtree: true });
  S.layout(); (window.__sheet = S); return S;
}

/* 镜头跟着画面形状走。fitK：长宽比 a 比 K 窄时要退远几倍，定机位时乘上；refit：外框变了、相机还没换成新长宽比之前调一次，按比例推拉，用户转过的角度不动。
   fly 是正在飞的镜头动画，里面的 p0 t0 p1 t1 是起点和终点 */
export const fitK = (a, K) => Math.max(1, K / (a || 1.5));
export function refit(cam, ctl, a, K, fly) {
  const r = fitK(a, K) / fitK(cam.aspect, K); if (Math.abs(r - 1) < 1e-4) return;
  cam.position.sub(ctl.target).multiplyScalar(r).add(ctl.target); if (fly) { fly.p0.sub(fly.t0).multiplyScalar(r).add(fly.t0); fly.p1.sub(fly.t1).multiplyScalar(r).add(fly.t1); }
}
