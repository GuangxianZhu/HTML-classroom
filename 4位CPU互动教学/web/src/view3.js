// 平面图和 3D 的切换。3D 画布顶替 #stage 里的那张平面图，按钮、清单、说明都不动。
import { Stage } from './three/stage.js';
import { scenesOf } from './three/scenes.js';

let st = null, list = null, lesson = null, idx = 0, dead = false, state = null;
const remember = (v) => { try { v === undefined ? 0 : localStorage.setItem('cpu4-3d', v); return localStorage.getItem('cpu4-3d'); } catch { return remember.v = v ?? remember.v ?? null; } };
let host = {};
export const setup = (h) => { host = h; };
// 没选过的时候：第 1 课先给 3D（实物最好认），其余先给平面图
export const wants = () => !dead && !!list && (remember() ?? (lesson.key === 'wire' ? '1' : '0')) === '1';
export const has3d = () => !!list;
export function choose(on) { dead = false; remember(on ? '1' : '0'); if (!on) close(); }
export function openFor(l) { close(); lesson = l; list = scenesOf(l); idx = 0; }
export function close() { st?.close(); st?.el.remove(); open = false; }
let open = false;

// 平面图刚画好，把它换成 3D 画布
export function mount(stageEl, s, anim) {
  const svg = stageEl.querySelector(':scope > svg'); if (!svg) return;
  state = s;
  try {
    st ??= new Stage({ tap: (k) => host.act(k), fail: () => { dead = true; st = null; open = false; host.fail(); } });
    svg.replaceWith(st.el);
    const c = list[idx], d = c.data ? c.data(s) : s;
    if (!open) {
      open = true; st.open((ctx) => c.make(ctx, d));
      const t = st.tabs; t.hidden = list.length < 2; t.innerHTML = list.length > 1 ? list.map((q, i) => `<button data-i="${i}" class="${i === idx ? 'sel' : ''}">${q.name}</button>`).join('') : '';
      t.onclick = (e) => { const i = e.target.dataset.i; if (i === undefined || +i === idx) return; idx = +i; open = false; st.close(); host.redraw(); };
      st.update(d, '');
    } else { st.size(); st.update(d, anim); }
  } catch (e) { console.warn('3D 打不开', e); dead = true; st = null; open = false; host.fail(); }
}
export const probe = () => ({ st, idx, state, open });
