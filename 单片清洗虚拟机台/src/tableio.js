// 时序表的读写：信号和动作怎么用中文说、CSV 进出、两张表差在哪。只认点表，不认识清洗
import { lintTable } from './control/table.js';
// 不是单个输入点的信号：程序自己算出来的
export const EXTRA = { TANK: '供液罐的温度和液位都对', ML_WTR: '水量冲够了（等几秒 × 设定流量的九成）' };
export const signalsOf = (points) => [...points.filter((p) => p.k === 'DI').flatMap((p) => [p.tag, '!' + p.tag]), ...points.filter((p) => /^(F_|N_)/.test(p.tag)).map((p) => p.tag), ...Object.keys(EXTRA)];
const find = (points, tag) => points.find((p) => p.tag === tag);
export function sigText(points, s) {
  if (EXTRA[s]) return EXTRA[s]; const p = find(points, s.replace('!', '')); if (!p) return s;
  return s[0] === '!' ? `“${p.name}”没有亮` : s[0] === 'F' ? `${p.name}出来了` : s === 'N_RPM' ? '转速到了' : p.name;
}
export function doText(points, list) {
  if (!list.length) return '只记下这一刻'; const g = new Map(), out = [];
  for (const [y, x] of list) { const p = find(points, y); if (!p) { out.push(`${y} = ${x}`); continue; } if (p.k === 'AO') { if (x || !list.some(([q, w]) => q === y.replace('A_', 'Y_') && !w)) out.push(`${p.name.replace('设定', '')} ${x} ${p.on}`); continue; } const w = (x ? p.on : p.off || '关').replace('断电', ''), n = p.name.replace(/升降$/, ''); g.set(w, [...(g.get(w) || []), n]); }
  return [...[...g].map(([w, n]) => `${n.join('、')}：${w}`), ...out].join('；');
}
// CSV：前 7 列是程序认的，后 2 列是给人看的，读回来时不看
export const HEAD = ['行号', '工序', '起点行', '等几秒', '要看到的信号', '做什么', '报警后不做', '说明：看到什么', '说明：做什么'];
const q = (s) => (/[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
export const csvText = (rows) => '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n') + '\r\n';
export const toCsv = (rows, points) => csvText([HEAD, ...rows.map((r) => ['#' + r.id, r.k, r.from && '#' + r.from, r.wait, r.see.join(';'), r.do.map(([y, x]) => `${y}=${x}`).join(';'), r.gate ? 1 : 0, r.see.map((s) => sigText(points, s)).join('、'), doText(points, r.do)])]);
function split(text) {
  const sep = text.split(/\r?\n/)[0].includes('\t') ? '\t' : ',', out = [[]]; let cur = '', inq = false;
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (inq) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inq = false; } else cur += c; } else if (c === '"') inq = true; else if (c === sep) { out.at(-1).push(cur); cur = ''; } else if (c === '\n') { out.at(-1).push(cur); cur = ''; out.push([]); } else if (c !== '\r') cur += c; }
  out.at(-1).push(cur); return out.filter((r) => r.some((c) => c.trim()));
}
// 读回来。返回 { rows, err: [{ id, text }] }，有 err 就不要用
export function fromCsv(text, points, steps) {
  // 行号前面带 #，不然表格软件会把 10-1 认成 10 月 1 日。读的时候有没有 # 都认
  const all = split(text.replace(/^\ufeff/, '')), err = [], half = (s) => String(s ?? '').trim().replace(/[，；＝]/g, (c) => ({ '，': ',', '；': ';', '＝': '=' })[c]), rows = all.slice(1).map((c, i) => {
    const f = c.map(half), no = (x) => (x || '').replace(/^[#＃]/, ''), id = no(f[0]), w = f[3] === '' ? 0 : Number(f[3]);
    if (!/^\d+-\d+$/.test(id)) err.push({ id: id || `第 ${i + 2} 行`, text: '行号要写成 #60-1 这样，可能被表格软件改成了日期' });
    if (!steps.includes(f[1])) err.push({ id, text: `没有这道工序：${f[1] || '空的'}` });
    return { id, k: f[1], from: no(f[2]), wait: w, see: (f[4] || '').split(';').map((s) => s.trim()).filter(Boolean), do: (f[5] || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => { const [y, x] = s.split('='); return [y.trim(), x === undefined || x.trim() === '' ? NaN : Number(x)]; }), gate: f[6] === '1' ? 1 : 0 };
  });
  if (!rows.length) err.push({ id: '', text: '表里没有内容' }); return { rows, err: [...err, ...lintTable(rows, points, signalsOf(points))] };
}
// 两张表差在哪：a 是对照，b 是现在。返回 [{ id, what: [中文…] }]
export function diffRows(a, b, points) {
  const out = [], A = Object.fromEntries(a.map((r) => [r.id, r])), B = Object.fromEntries(b.map((r) => [r.id, r])), see = (r) => r.see.map((s) => sigText(points, s)).join('、') || '不看信号';
  for (const r of a) if (!B[r.id]) out.push({ id: r.id, what: [`删掉了：${doText(points, r.do)}`] });
  for (const r of b) {
    const p = A[r.id]; if (!p) { out.push({ id: r.id, what: [`新加：${doText(points, r.do)}`] }); continue; } const w = [];
    if (p.from !== r.from) w.push(`起点行 ${p.from || '一开始'} → ${r.from || '一开始'}`); if (p.wait !== r.wait) w.push(`等 ${p.wait} 秒 → ${r.wait} 秒`);
    if (p.see.join() !== r.see.join()) w.push(`看到：${see(p)} → ${see(r)}`); if (JSON.stringify(p.do) !== JSON.stringify(r.do)) w.push(`做：${doText(points, p.do)} → ${doText(points, r.do)}`); if (!!p.gate !== !!r.gate) w.push(r.gate ? '改成响过报警就不做' : '改成响过报警也照做');
    if (w.length) out.push({ id: r.id, what: w });
  }
  return out;
}
