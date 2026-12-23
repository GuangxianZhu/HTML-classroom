import {CHAPTERS, PARTS, file} from './book.js';
import {ICON} from './icons.js';
import {$, el, load} from './ui.js';
import p05 from './pic/05.webp'; import p08 from './pic/08.webp'; import p14 from './pic/14.webp';
const PIC = {5: p05, 8: p08, 14: p14}, got = load(), ALT = {5: '着陆器打开发动机，悬在火星地面上方', 8: '剖开的放疗机治疗头，下面是水箱', 14: '土星五号在雨云里被闪电击中'};
const lamps = n => { const d = got[String(n).padStart(2, '0')] || {}; return el('span', {class: 'lamps', 'aria-label': `七个小节完成了 ${Object.keys(d).length} 个`}, Array.from({length: 7}, (_, i) => el('a', {class: d['s' + (i + 1)] ? 'ok' : ''}, el('i')))); };
for (const p of PARTS) $('#parts').append(el('section', {class: 'part'}, el('div', {class: 'mark'}, el('b', {}, p.k), el('span', {}, p.s)), el('div', {class: 'list'}, CHAPTERS.filter(c => c.part === p.id).map(c => c.ready
  ? el('a', {class: 'big', href: 'chapters/' + file(c.n)}, el('img', {src: PIC[c.n], alt: ALT[c.n], width: 960, height: 600}), el('div', {class: 'tx'}, el('span', {class: 'no'}, `第 ${c.n} 章 · ${c.who}`), el('strong', {}, c.q), el('span', {class: 'hk'}, c.hook), lamps(c.n)))
  : el('div', {class: 'todo'}, el('span', {class: 'ic', html: ICON[c.n]}), el('div', {}, el('span', {class: 'no'}, `第 ${c.n} 章 · ${c.who}`), el('strong', {}, c.q), el('span', {class: 'hk'}, c.hook)))))));
const rd = CHAPTERS.filter(c => c.ready), sum = rd.reduce((s, c) => s + Object.keys(got[String(c.n).padStart(2, '0')] || {}).length, 0);
$('#prog').textContent = sum ? `已经点亮 ${sum} / ${rd.length * 7} 盏灯` : `现在能读 ${rd.length} 章，其余 ${CHAPTERS.length - rd.length} 章还在写`;
const nx = rd.find(c => { const k = Object.keys(got[String(c.n).padStart(2, '0')] || {}).length; return k < 7 && sum; }); if (nx) { $('#go').href = 'chapters/' + file(nx.n); $('#go').textContent = `接着读第 ${nx.n} 章`; }
