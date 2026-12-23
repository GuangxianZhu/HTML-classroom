// 取件工位：机械臂被气管蹭一下，“夹到了”闪一次。三种看信号的办法
import {$, el, clamp, lerp, smooth, css, plot, font, loop} from '../ui.js';
export const MODES = [['pow', '一上电就开始看'], ['pos', '伸到位才看，但旧记录没清'], ['clr', '伸到位，先清掉旧记录再看']];
// 结果：ok 夹回来了 / empty 空着手回来 / wait 等不到，超时报警
export function grip(mode, part) { const fooled = mode !== 'clr', jaw = fooled ? 2.1 : 3.0; return {fooled, lift: fooled ? 2.25 : part ? 3.25 : null, jaw, out: fooled ? 'empty' : part ? 'ok' : 'wait'}; }
export function arm(done) {
  const cv = $('#arm'); let mode = null, t = 0, g = grip('clr', true), part = true; const END = 6.2;
  const paint = plot(cv, .62, (c, w, h) => {
    const sh = h * .7, ink = css('--ink'), k = Math.min(w / 640, sh / 300), ox = w / 2 - 320 * k, oy = sh - 20 * k; c.save();
    c.fillStyle = css('--sunk'); c.fillRect(0, 0, w, sh); c.beginPath(); c.rect(0, 0, w, sh); c.clip(); c.translate(ox, oy); c.scale(k, k);
    // 地面、料台、放料箱
    c.fillStyle = '#8d9493'; c.fillRect(-900, 0, 2400, 60); c.fillStyle = '#7b8382'; c.fillRect(-900, 0, 2400, 4);
    const boxy = (x, y, w, h, a, b) => { const q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); c.fillStyle = q; c.beginPath(); c.roundRect(x, y, w, h, 4); c.fill(); };
    boxy(470, -92, 128, 92, '#59646a', '#3d464b'); boxy(462, -100, 144, 12, '#aab3b6', '#7f898d'); boxy(20, -58, 108, 58, '#2f6fa8', '#22527d'); boxy(14, -64, 120, 9, '#4b8cc4', '#2f6fa8');
    // 动作：手的位置
    const go = smooth(.2, 1.9, t), lift = g.lift ?? 99, back = smooth(lift, lift + .5, t), ret = smooth(lift + .5, lift + 2, t), jaw = clamp((t - g.jaw + .55) / .5) * (g.lift && g.fooled ? 0 : 1);
    const hx = lerp(lerp(210, 534, go), 74, ret), hy = lerp(lerp(-210, -132, smooth(1.1, 1.9, t)), -218, back) + smooth(lift + 2, lift + 2.4, t) * 92, bump = t > 1 && t < 1.18;
    const bx = 250, by = -92, tx = hx - bx, ty = hy - 34 - by, d = Math.min(272, Math.hypot(tx, ty)), A = Math.atan2(ty, tx), a = Math.acos(clamp(d / 276, -1, 1)), sg = tx < 0 ? 1 : -1, ex = bx + Math.cos(A + a * sg) * 138, ey = by + Math.sin(A + a * sg) * 138, wx = bx + Math.cos(A) * d, wy = by + Math.sin(A) * d;
    // 零件
    const held = g.out === 'ok' && t > g.jaw, px = held ? hx : 534, py = held ? hy + 22 : -110, drop = held && t > lift + 2.4;
    if (part) { const y = drop ? -74 : py; boxy(px - 15, y - 10, 30, 20, '#e0b04a', '#a97a1f'); c.fillStyle = '#7a5716'; c.beginPath(); c.arc(px, y, 4.5, 0, 7); c.fill(); }
    // 气管
    c.strokeStyle = '#2b2f31'; c.lineWidth = 5; c.beginPath(); c.moveTo(400, -420); c.bezierCurveTo(bump ? 430 : 400, -300, 372, -250, 398 + (bump ? 26 * Math.sin((t - 1) * 60) : 0), -196); c.stroke();
    // 臂
    const link = (x1, y1, x2, y2, r1, r2) => { const n = Math.atan2(y2 - y1, x2 - x1), q = c.createLinearGradient(x1 + Math.sin(n) * r1, y1 - Math.cos(n) * r1, x1 - Math.sin(n) * r1, y1 + Math.cos(n) * r1); q.addColorStop(0, '#fbfbf8'); q.addColorStop(.5, '#d9dcda'); q.addColorStop(1, '#8f9796'); c.fillStyle = q; c.beginPath(); c.arc(x1, y1, r1, n + Math.PI / 2, n - Math.PI / 2); c.arc(x2, y2, r2, n - Math.PI / 2, n + Math.PI / 2); c.closePath(); c.fill(); };
    const joint = (x, y, r) => { c.fillStyle = '#4c5559'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#7d878b'; c.beginPath(); c.arc(x - r * .2, y - r * .25, r * .55, 0, 7); c.fill(); };
    boxy(208, -26, 84, 26, '#5b666b', '#3a4347'); boxy(224, -88, 52, 64, '#dfe2df', '#969e9d'); link(bx, by, ex, ey, 25, 19); link(ex, ey, wx, wy, 19, 13); joint(bx, by, 17); joint(ex, ey, 13); joint(wx, wy, 9);
    boxy(hx - 7, hy - 34, 14, 14, '#9aa3a5', '#6b7578'); boxy(hx - 24, hy - 20, 48, 14, '#586368', '#39434a'); const o = lerp(22, held || g.out === 'wait' && t > g.jaw ? 15 : 22, jaw); for (const s of [-1, 1]) boxy(hx + s * o - (s > 0 ? 0 : 7), hy - 7, 7, 34, '#8d979a', '#5d686c');
    if (bump) { c.strokeStyle = css('--lamp-stop'); c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(hx - 4, hy - 26, 26 + i * 11, -2.5, -1.3); c.stroke(); } }
    c.restore();
    // 时序：信号和程序认为的
    const y0 = sh + 24, bh = h - y0 - 4, l = 82, r = w - 12, X = s => l + (r - l) * s / END; c.font = font(12.5); c.textBaseline = 'middle';
    const rowY = i => y0 + bh * (i + .5) / 2, amp = Math.min(10, bh / 5); c.fillStyle = css('--ink2'); c.textAlign = 'left'; c.fillText('“夹到了”', 6, rowY(0)); c.fillText('程序记录', 6, rowY(1));
    const sig = s => s > 1 && s < 1.18 || part && g.out === 'ok' && s > 3 && s < 5.65, rec = s => mode === 'clr' ? part && s > 3 && s < 5.65 : s > 1.02 && s < lift + .3;
    [[sig, '--blue'], [rec, '--stop']].forEach(([f, col], i) => { c.strokeStyle = f === rec && mode === 'clr' ? css('--go') : css(col); c.lineWidth = 2.4; c.beginPath(); for (let x = l, on = false; x <= Math.max(l, X(Math.min(t, END))); x += 1) { const s = (x - l) / (r - l) * END, v = !!f(s), y = rowY(i) + (v ? -amp : amp); if (x === l) c.moveTo(x, y); else { if (v !== on) c.lineTo(x, rowY(i) + (on ? -amp : amp)); c.lineTo(x, y); } on = v; } c.stroke(); });
    c.setLineDash([4, 4]); c.strokeStyle = css('--ink3'); c.lineWidth = 1; for (const [s, n] of [[2, '伸到位']]) { c.beginPath(); c.moveTo(X(s), y0 - 18); c.lineTo(X(s), h - 4); c.stroke(); c.fillStyle = css('--ink3'); c.textAlign = 'left'; c.fillText(n, X(s) + 5, y0 - 10); } c.setLineDash([]);
  }, 300, 520);
  const TELL = {empty: ['bad', '<b>空着手回来了。</b>路上那一蹭被记成“夹到了”。手刚到位，程序就以为活干完了，转身就走。后面每一步都跟着错。'], ok: ['good', '<b>夹回来了。</b>路上那一闪发生过，但到位以后先清掉，不作数。'], wait: ['warn', '<b>等到超时，报警。</b>没有零件，信号就一直不来。这一格也得有人写：等多久算太久。']};
  const lp = loop(cv, dt => { t += dt; paint(); if (t >= END) { lp.stop(); t = END; paint(); const [c, m] = TELL[g.out]; $('#arm-tell').className = 'tell ' + c; $('#arm-tell').innerHTML = m; if (g.out === 'ok') done('s5'); } });
  const run = m => { mode = m; part = !$('#arm-no').checked; g = grip(m, part); t = 0; $('#arm-tell').className = 'tell'; $('#arm-tell').textContent = '看着手和下面两条线。'; bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); lp.go(); };
  const bs = MODES.map(([m, n]) => el('button', {class: 'btn', type: 'button', 'data-m': m, onclick: () => run(m)}, n)); $('#arm-o').append(...bs); $('#arm-no').onchange = () => mode && run(mode);
  window.__arm = {run, at(s) { lp.stop(); t = s; paint(); }};
}
