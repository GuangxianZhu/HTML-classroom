// 第 7 章的画面：故障矩阵。一行一种故障，一列一步；颜色和字都标出结局，不只靠颜色
import { begin, text, INK, SUB } from './draw.js';
export const END = { ok: ['#dcefe3', '○', '#0b6b3a'], mark: ['#fbe7a8', '△', '#5f4700'], wet: ['#8fc1ea', '水', '#0d3557'], back: ['#dfe5ea', '退', '#334251'], lost: ['#f0b27a', '停', '#5a2a00'], bad: ['#b3261e', '✕', '#fff'] };
const LX = 118, TOP = 40, RH = 19, GAP = 8, SUBN = { load: '', sc1head: '头', sc1: '主', sc1tail: '收', rinse1head: '头', rinse1: '后', prep1: '换', dhfhead: '头', dhf: '主', dhftail: '收', rinse2head: '头', rinse2: '后', prep2: '换', ipa: '', dry1: '低', dry2: '高', unload: '' };
const layout = (S) => { const rows = []; let y = TOP; for (const g in S.groups) { for (const f of S.groups[g]) { rows.push({ f, y }); y += RH; } y += GAP; } return { rows, H: y - GAP + 4, cw: (400 - LX - 4) / S.cols.length }; };
export function matrix(cv, S, cells, name, sel) {
  const { rows, H, cw } = layout(S), g = begin(cv, 400, H), X = (i) => LX + i * cw;
  let i = 0; while (i < S.cols.length) { let j = i; while (j < S.cols.length && S.cols[j].g === S.cols[i].g) j++; text(g, S.cols[i].g, (X(i) + X(j)) / 2, 11, { b: 1 }); g.strokeStyle = '#9aa6b2'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(i) + 1.5, 20); g.lineTo(X(j) - 1.5, 20); g.stroke(); i = j; }
  S.cols.forEach((c, k) => text(g, SUBN[c.k], X(k) + cw / 2, 30, { c: SUB }));
  for (const { f, y } of rows) {
    const on = sel?.f === f; text(g, name(f), LX - 5, y + RH / 2, { a: 'right', b: on, c: on ? INK : SUB });
    S.cols.forEach((c, k) => { const e = cells[f]?.[k]; g.fillStyle = e ? END[e[0]][0] : '#f4f6f8'; g.fillRect(X(k) + .6, y + .6, cw - 1.2, RH - 1.2); if (e) text(g, END[e[0]][1], X(k) + cw / 2, y + RH / 2 + .5, { c: END[e[0]][2], b: 1 }); });
  }
  if (sel) { const k = S.cols.findIndex((c) => c.k === sel.c), r = rows.find((q) => q.f === sel.f); if (r && k >= 0) { g.strokeStyle = INK; g.lineWidth = 2.4; g.strokeRect(X(k), r.y, cw, RH); } }
}
export function matrixHit(S, x, y) { const { rows, cw } = layout(S), r = rows.find((q) => y >= q.y && y < q.y + RH), k = Math.floor((x - LX) / cw); return r && k < S.cols.length ? { f: r.f, c: S.cols[Math.max(0, k)].k } : null; }
