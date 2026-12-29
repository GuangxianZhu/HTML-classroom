// 前 15 课共用的画图小工具：只拼字符串，不碰页面，node 里也能跑。
// 画布一律宽 400，手机上接近 1:1，所以字号不要小于 12。
export const C = {
  on: '#e8590c', done: '#f4a261', off: '#ced4da', faint: '#e3e7ec', ink: '#212529', muted: '#7b848d',
  op: '#c92a2a', D: '#1971c2', A: '#2f9e44', B: '#7048e8', none: '#adb5bd', ok: '#2f9e44',
};
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const T = (x, y, s, { a = 'middle', z = 14, f = C.ink, b = 0, m = 0, cls = '' } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${a}" dominant-baseline="central" font-size="${z}" fill="${f}"${b ? ' font-weight="700"' : ''}${m || cls ? ` class="${m ? 'm ' : ''}${cls}"` : ''}>${esc(s)}</text>`;
export const R = (x, y, w, h, { f = '#fff', s = 'none', sw = 1.5, r = 5, more = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${s}" stroke-width="${sw}" ${more}/>`;
export const L = (pts, { s = C.off, w = 3, dash = '', arrow = 0 } = {}) =>
  `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>${arrow ? head(pts, s) : ''}`;
// 箭头自己画，不用 marker，免得每种颜色都要登记一次
function head(pts, s) {
  const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2];
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d;
  const p = (k, n) => `${(x1 - ux * k - uy * n).toFixed(1)},${(y1 - uy * k + ux * n).toFixed(1)}`;
  return `<polygon points="${(x1 + ux * 2).toFixed(1)},${(y1 + uy * 2).toFixed(1)} ${p(8, 5)} ${p(8, -5)}" fill="${s}"/>`;
}
export const wire = (pts, v, o = {}) => L(pts, { s: v ? C.on : C.off, w: v ? 4 : 3, ...o });
export const dot = (x, y, s) => `<circle cx="${x}" cy="${y}" r="4" fill="${s}"/>`;
export const svg = (h, body, label) => `<svg viewBox="0 0 400 ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;

// 灯泡
export function lamp(x, y, on, r = 15) {
  let o = on ? `<circle cx="${x}" cy="${y}" r="${r + 9}" fill="#ffe8a3" opacity=".75"/>` : '';
  o += `<circle cx="${x}" cy="${y}" r="${r}" fill="${on ? '#ffd43b' : '#f1f3f5'}" stroke="${on ? '#e67700' : '#adb5bd'}" stroke-width="2"/>`;
  const k = r * 0.68;
  return o + `<path d="M${x - k},${y - k} L${x + k},${y + k} M${x - k},${y + k} L${x + k},${y - k}" stroke="${on ? '#e67700' : '#adb5bd'}" stroke-width="2"/>`;
}
// 能点的 0/1 方块
export const bitKey = (x, y, v, k, name, w = 46, col = C.on) =>
  `<g class="tap" data-k="${k}" role="button" tabindex="0" aria-label="${esc(name)}，现在是 ${v}">${
    R(x - w / 2, y - 21, w, 42, { f: v ? col : '#fff', s: v ? col : '#8a949e', sw: 2, r: 7 })}${T(x, y + 1, v, { z: 22, b: 1, m: 1, f: v ? '#fff' : C.ink })}</g>`;
// 不能点的 0/1
export const bitBox = (x, y, v, { w = 34, col = C.on, h = 32 } = {}) =>
  R(x - w / 2, y - h / 2, w, h, { f: v === '' ? '#f8f9fa' : v ? '#fff1e6' : '#fff', s: v === '' ? C.off : v ? col : C.off, sw: 1.5 })
  + (v === '' ? T(x, y, '?', { f: C.none, z: 15 }) : T(x, y + 1, v, { z: 18, b: 1, m: 1, f: v ? col : C.muted }));

export const btn = (k, label, on = false, cls = '') => `<button data-k="${k}" class="${on ? 'sel ' : ''}${cls}"${on ? ' aria-pressed="true"' : ''}>${esc(label)}</button>`;
export const rowOf = (label, ...b) => `<div class="ctl"><span class="lb">${esc(label)}</span><span class="bs">${b.join('')}</span></div>`;
export const pick = (key, label, opts, cur) => rowOf(label, ...opts.map(([v, n]) => btn(`${key}=${v}`, n, String(v) === String(cur))));
export const stepper = (key, label, v) => rowOf(label, btn(`${key}-`, '−', false, 'sq'), `<b class="num">${v}</b>`, btn(`${key}+`, '＋', false, 'sq'));
