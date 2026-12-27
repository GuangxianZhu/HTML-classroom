// 舞台课共用的外壳：显示字母的开关、讲到哪换到哪、练习（先定好再放行，物理判对错）。各课只写场景和文案。
import { loadProgress, saveProgress } from '../course.js';
import { rng } from '../mech.js';
import { kidChrome } from '../kid.js';
export const { Lab, follow, hold, slider, COL, P, Sim, Moves, Push, Work, T, txt, STILL } = window.MechStage;
export const $ = (id) => document.getElementById(id), one = (x) => (Math.round(x * 10) / 10 + 0).toString(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), press = (box, b) => box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
export const ORANGE = '#f28a12', BLUE = '#2261d8', RED = '#d63a20';
export const chips = (id, list) => { $(id).innerHTML = list.map(([s, on]) => `<span class="chip${on ? ' on' : ''}">${s}</span>`).join(''); };

export function open(n, letters) {
  kidChrome(n); const lab = new Lab(); lab.abc = false;
  $('abc')?.addEventListener('click', () => { lab.abc = !lab.abc; $('abc').setAttribute('aria-pressed', lab.abc); $('abct').hidden = !lab.abc; $('abct').innerHTML = letters.text; lab.dirty = true; if (STILL) lab.draw(0); });
  return lab;
}
/** secs = { b1: [这一段的画面是不是已经在放, 换上去], … }。提前点了那一段的按钮、画面已经是它的了，就不打断 */
export const sections = (lab, secs, leave) => follow(Object.fromEntries(Object.entries(secs).map(([id, [mine, f]]) => [id, () => { if (mine()) return; leave?.(); lab.host.classList.remove('placing'); f(); }])));

/**
 * 练习：一题一组随机数。TASKS 里每个函数给出 { q 题目, how 算式, ans, tag 滑块叫什么, min, max, step, x0, fmt(数) }；
 * judge(q, x) 放行，返回 { ok, say, … }；scene(q, x, J) 给出画面，J 是空的就是还没放行；place(q, put) 给出能不能直接在画面上拖。
 */
export function practice(n, lab, { TASKS, judge, scene, place, note }) {
  $('b6').innerHTML = `<span class="num">练习</span><h2>先定好，再放行</h2><div class="panel" id="prac"><div class="qhead"><span id="pno"></span><b id="pgood"></b></div><p class="qtext" id="pq"></p>
    <div class="ctl"><label for="s6" id="s6l"></label><input id="s6" type="range"><output id="s6o"></output></div><div class="row"><button class="btn primary" type="button" id="go6">放行</button><button class="btn" type="button" id="next6" hidden>下一题</button></div>
    <p class="say" id="say6" aria-live="polite"></p><details id="how6"><summary>看算式</summary><div class="calc" id="howt"></div></details></div>${note ? `<p class="cap">${note}</p>` : ''}`;
  let qs = [], qi = 0, good = 0, tried = false, cur = null, x = 0, sc = null, J = null; const el = $('s6');
  const show = () => { $('s6o').textContent = cur.fmt(x); el.value = x; };
  const ready = () => { J = null; sc = { ...scene(cur, x, null) }; lab.show(sc); hand(); }, hand = () => { const p = place?.(cur, put); lab.placing(p || null); };
  const put = (v) => { x = v; show(); const had = J; J = null; if (had || lab.scene !== sc) ready(); else { Object.assign(sc, scene(cur, x, null)); hand(); } lab.dirty = true; if (STILL) lab.draw(0); };
  const ask = () => { cur = qs[qi]; tried = false; J = null; Object.assign(el, { min: cur.min, max: cur.max, step: cur.step || 1 }); x = cur.x0; show(); $('s6l').textContent = cur.tag; $('pno').textContent = `第 ${qi + 1} 题，共 ${qs.length} 题`; $('pgood').textContent = `一次做对 ${good} 题`; $('pq').textContent = cur.q; $('say6').textContent = '想好了再放行。'; $('next6').hidden = true; $('how6').open = false; $('howt').innerHTML = cur.how.map((s) => `<div>${s}</div>`).join(''); $('go6').hidden = false; if (api.on) ready(); else sc = null; };
  const fresh = () => { const r = rng(); qs = TASKS.map((f) => f(r)); qi = 0; good = 0; ask(); };
  el.addEventListener('input', () => put(+el.value));
  $('go6').addEventListener('click', () => {
    J = judge(cur, x); const j = J; $('say6').textContent = '放行！';
    sc = { ...scene(cur, x, j), onEnd: () => {
      if (J !== j) return; $('say6').textContent = j.ok ? `对了！${j.say}` : `${j.say}改一改再放行。`;
      if (j.ok) { if (!tried) good++; $('go6').hidden = true; $('next6').hidden = false; $('next6').textContent = qi + 1 < qs.length ? '下一题' : '再来一组，数字会变'; $('how6').open = true; $('pgood').textContent = `一次做对 ${good} 题`; if (qi + 1 === qs.length) { const b = Math.max(good, loadProgress()[`k${n}`]?.best || 0); saveProgress(`k${n}`, { done: true, best: b }); $('say6').textContent += `4 题做完，最好成绩 ${b} 题。`; } }
      tried = true;
    } };
    lab.show(sc, { play: true }); hand();
  });
  $('next6').addEventListener('click', () => { if (++qi < qs.length) ask(); else fresh(); });
  const api = { on: false, get q() { return cur; }, get J() { return J; }, put, enter: () => { api.on = true; ready(); }, mine: () => sc && lab.scene === sc }; fresh(); return api;
}
