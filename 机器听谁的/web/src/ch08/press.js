// 冲床：侧面画一台 C 型压力机，按测试项演一遍
import {css, plot, loop, clamp, smooth, lerp, $, font} from '../ui.js';
export function pressView(cv) {
  let t = 0, job = null, end = null; const END = 3.6;
  // y：滑块行程 0 = 最上 1 = 最下
  const slide = () => {
    if (!job) return 0; const full = s => .5 - .5 * Math.cos(clamp((s - .5) / 2.2) * Math.PI * 2), id = job.id, half = .5 + 2.2 * .3, cut = full(half);
    if (id === 'norm') return job.ok ? full(t) : Math.min(full(t), .05);
    if (['door0', 'one', 'oil0', 'es0'].includes(id)) return job.ok ? 0 : full(t);
    if (id === 'mid') return job.ok ? lerp(.45, 0, smooth(1, 2, t)) : lerp(.45, 1, smooth(.6, 1.2, t)) - smooth(1.4, 2.4, t);
    if (id === 'again') return t < half ? full(t) : t < 2.3 || job.ok ? cut : lerp(cut, 1, smooth(2.3, 2.7, t));
    return t < half || !job.ok ? full(t) : cut;
  };
  const paint = plot(cv, .8, (c, w, h) => {
    const k = Math.min(w / 460, (h - 40) / 330); c.fillStyle = css('--sunk'); c.fillRect(0, 0, w, h); c.save(); c.translate(w / 2 - 230 * k, h - 340 * k); c.scale(k, k);
    const g = (x, y, w, h, a, b, r = 4, v = true) => { const q = v ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, a); q.addColorStop(1, b); c.fillStyle = q; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
    c.fillStyle = '#7e8786'; c.fillRect(-400, 312, 1300, 60);
    const id = job?.id, y = slide(), st = 78, half = .5 + 2.2 * .3;
    // 机身
    c.fillStyle = (() => { const q = c.createLinearGradient(230, 0, 400, 0); q.addColorStop(0, '#5f8f86'); q.addColorStop(.5, '#4b776f'); q.addColorStop(1, '#365952'); return q; })(); c.beginPath(); c.moveTo(150, 24); c.arcTo(392, 24, 392, 60, 22); c.lineTo(392, 312); c.lineTo(130, 312); c.lineTo(130, 244); c.lineTo(300, 244); c.arcTo(318, 244, 318, 220, 18); c.lineTo(318, 142); c.arcTo(318, 122, 296, 122, 18); c.lineTo(150, 122); c.closePath(); c.fill();
    g(150, 24, 168, 6, '#8bb5ad', '#5f8f86', 3); g(356, 60, 22, 180, '#2f4f49', '#3c625b', 5, false); c.strokeStyle = '#2f4f49'; c.lineWidth = 2; c.strokeRect(338, 252, 44, 44);
    c.save(); c.translate(262, 74); c.rotate(y * Math.PI + (job && t > 2 ? y : 0)); c.fillStyle = '#31504a'; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.fill(); c.strokeStyle = '#9cc0b9'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 26, .4, 2.4); c.stroke(); c.fillStyle = '#c9d6d2'; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.restore();
    // 滑块、模具、零件
    g(178, 60, 8, 90 + 0, '#cfd6d4', '#7f8987', 2, false); g(262 - 40, 110, 8, 30, '#cfd6d4', '#7f8987', 2, false); const sy = 112 + y * st; g(156, 100, 76, sy - 78, '#dfe4e2', '#98a2a0', 3); g(150, sy, 88, 26, '#c6cecb', '#79847f', 4); g(172, sy + 26, 44, 18, '#6e7880', '#454e55', 3);
    g(136, 236, 118, 10, '#8c9694', '#5f6967', 3); g(160, 222, 68, 15, '#6e7880', '#454e55', 3); const flat = y > .97 || job?.done; g(174, flat ? 217 : 214, 40, flat ? 5 : 8, '#f0c668', '#b98a2c', 2);
    // 门（透明护罩）
    const open = id === 'door0' ? 1 : id === 'door' ? smooth(half - .16, half, t) : id === 'again' ? smooth(half - .16, half, t) - smooth(1.9, 2.25, t) : 0; c.save(); c.translate(92, 206); c.translate(0, -open * 118); c.fillStyle = '#9fd0e655'; c.strokeStyle = open > .5 ? css('--lamp-stop') : '#4c6e7c'; c.lineWidth = 4; c.beginPath(); c.roundRect(0, -78, 40, 112, 4); c.fill(); c.stroke(); c.restore();
    // 木头手（测试用的假手）
    const inn = id === 'door0' ? smooth(.5, 1, t) : id === 'door' ? smooth(half, half + .3, t) : id === 'again' ? 1 * smooth(half, half + .3, t) : id === 'one' ? 1 : id === 'hand' ? smooth(half, half + .3, t) : 0;
    if (inn > .01) { c.save(); c.translate(lerp(-40, 120, inn), 214); g(-90, -13, 96, 24, '#d8a869', '#a6763b', 11); for (let i = 0; i < 4; i++) g(0, -13 + i * 6.2, 40 - Math.abs(i - 1.4) * 5, 5.4, '#e0b478', '#b5844a', 3); g(-4, 9, 24, 7, '#d8a869', '#a6763b', 4); c.fillStyle = '#7a5527'; c.font = font(11); c.fillText('木头手', -66, 4); c.restore(); }
    // 双手按钮、油压表、急停
    const L = id === 'hand' && t > half - .06 || id === 'one', on = job && t > .35 && t < 2.6; g(8, 262, 104, 50, '#4a5358', '#30383c', 5); for (const [x, off] of [[34, L], [86, false]]) { c.fillStyle = '#1f2528'; c.beginPath(); c.arc(x, 281, 15, 0, 7); c.fill(); c.fillStyle = on && !off ? '#23B457' : '#8c9796'; c.beginPath(); c.arc(x, 281, on && !off ? 10 : 12, 0, 7); c.fill(); } c.fillStyle = '#cfd6d4'; c.font = font(10.5); c.textAlign = 'center'; c.fillText('两只手', 60, 307);
    const oil = id === 'oil0' ? .2 : id === 'oil' ? 1 - .85 * smooth(half - .1, half + .1, t) : 1; c.fillStyle = '#f3f4f0'; c.beginPath(); c.arc(424, 96, 24, 0, 7); c.fill(); c.strokeStyle = '#59636a'; c.lineWidth = 4; c.stroke(); c.strokeStyle = oil > .5 ? '#137A37' : '#BE2419'; c.lineWidth = 3; c.beginPath(); c.moveTo(424, 96); const oa = lerp(2.5, 6.6, oil); c.lineTo(424 + Math.cos(oa) * 16, 96 + Math.sin(oa) * 16); c.stroke(); c.fillStyle = css('--ink2'); c.fillText('油压', 424, 138);
    const es = id === 'es0' || id === 'es' && t > half - .05; g(404, 170, 40, 40, '#f0c93a', '#c9a21c', 5); c.fillStyle = es ? '#8c1810' : '#d8291c'; c.beginPath(); c.arc(424, 190, es ? 12 : 15, 0, 7); c.fill(); c.fillStyle = css('--ink2'); c.fillText('急停', 424, 228); c.textAlign = 'left';
    // 出事
    const hitT = {door0: 1.5, one: 1.5, door: 1.45, hand: 1.45, again: 2.6, mid: 1.15}[id], hurt = job && !job.ok && hitT && t > hitT; if (hurt) { c.strokeStyle = css('--lamp-stop'); c.lineWidth = 6; const a = Math.max(0, 1 - (t - hitT) * 1.1); c.globalAlpha = a; for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283; c.beginPath(); c.moveTo(194 + Math.cos(q) * 34, 212 + Math.sin(q) * 22); c.lineTo(194 + Math.cos(q) * 62, 212 + Math.sin(q) * 42); c.stroke(); } c.globalAlpha = 1; }
    c.restore();
    const lampOn = job ? job.ok ? '--lamp-go' : t > (hitT ?? 1.2) ? '--lamp-stop' : '--lamp-off' : '--lamp-off'; c.fillStyle = css('--panel2'); c.fillRect(0, 0, w, 42); c.fillStyle = css(lampOn); c.beginPath(); c.arc(22, 22, 9, 0, 7); c.fill(); c.fillStyle = css('--ink'); c.font = font(14.5, 700); c.textBaseline = 'middle'; c.fillText(job ? job.n : '等待测试', 40, 22); c.textBaseline = 'alphabetic';
  }, 250, 500);
  const lp = loop(cv, dt => { t += dt; if (t >= END) { t = END; lp.stop(); paint(); end?.(); return; } paint(); });
  return {play(j, fn) { job = j; end = fn; t = 0; lp.go(); cv.scrollIntoView({block: 'center', behavior: 'smooth'}); }, at(j, s) { lp.stop(); job = j; t = s; paint(); }, paint};
}
