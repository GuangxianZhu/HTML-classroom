// 启 24 的动手练习：圆圈分 60 格，定“在哪里没了力”或者“会滑到哪”。Node 能直接测。
import { ringPath, runTurn } from '../world/moves.js';
import { RING } from '../world/params.js';
export const PATH = ringPath(), GRID = 60, arcOf = (g) => g / GRID * 2 * Math.PI * RING.r, HIT = 4;
/** 从第 g 格直直滑出去 d 米，到哪 */
export const slideTo = (g, d) => { const q = PATH.at(arcOf(g)); return { x: q.x + Math.cos(q.psi) * d, y: q.y + Math.sin(q.psi) * d }; };
const at = (x) => `第 ${x} 格`;
const gate = (list, D, who) => (r) => { const g = r.pick(list), d = r.pick(D); return { kind: 'gate', goal: slideTo(g, d), d, ans: g, tag: '橙色门', min: 0, max: 59, x0: g > 30 ? 5 : 55, fmt: at, q: `${who}绿圈摆好了。橙色门放在第几格，${who ? '球' : '车'}才能滑进去？`, how: ['没了力，就照那一刻的方向直直走', '从绿圈往圆圈引一条擦着边的直线', `碰到圆圈的地方是第 ${g} 格`] }; };
export const TASKS = [
  gate([10, 15, 20, 25, 30, 35, 40, 45], [30, 38], ''),
  (r) => { const g = r.pick([15, 30, 45, 20, 40, 10]), d = 38; return { kind: 'goal', gate: g, d, ans: g, tag: '往哪边', min: 0, max: 59, x0: (g + 15) % 60, fmt: (x) => `${x} 号方向`, q: `橙色门在第 ${g} 格。车会往哪边滑？转动方向，把绿圈摆到它会到的地方。`, how: ['开到第 0 格时，车头朝正右，算 0 号方向', '每过一格，车头也转过一格', `第 ${g} 格就是 ${g} 号方向，直直滑出去`] }; },
  gate([12, 18, 22, 28, 33, 38, 42, 48], [30, 36], '这回是链球，松手就没了力。'),
  gate([8, 13, 17, 27, 32, 37, 43], [34, 42], ''),
];
/** 练习里绿圈在哪：摆门的题是定死的，摆绿圈的题跟着 x 转 */
export const goalOf = (q, x) => { if (q.kind === 'gate') return q.goal; const p = PATH.at(arcOf(q.gate)), a = x / GRID * 2 * Math.PI; return { x: p.x + Math.cos(a) * q.d, y: p.y + Math.sin(a) * q.d }; };
/** 放行：离绿圈中心最近时差几米 */
export function release(g, goal, after = 60) {
  const rec = runTurn({ v: RING.v, path: PATH, cut: arcOf(g) || 1e-3, after }); let near = 1e9, tn = 0;
  for (const s of rec.f) if (s.t >= rec.cut.t) { const d = Math.hypot(s.x - goal.x, s.y - goal.y); if (d < near) { near = d; tn = s.t; } }
  return { rec, near, tn, ok: near <= HIT };
}
export function judge(q, x) { const g = q.kind === 'gate' ? x : q.gate, J = release(g, goalOf(q, x)); return { ...J, g, say: J.ok ? '滑进绿圈了。' : `离绿圈最近还有 ${Math.round(J.near)} 米。` }; }
