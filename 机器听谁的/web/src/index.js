import {CHAPTERS, PARTS, file} from './book.js';
import {ICON} from './icons.js';
import {$, el, load} from './ui.js';
import PICS from './pics.js';
const PIC = PICS, got = load(), ALT = {1: '气囊在方向盘前面鼓起来', 2: '剖开的泄压阀，管子里有蒸汽', 3: '737 在海面上空低着头', 4: '透明车身里的混动系统', 6: '飞船和火箭分开，下面是地球', 7: '带飞球调速器的蒸汽机', 9: '一列木车厢的火车停在坡上', 10: '剖开的反应堆厂房和海', 11: '夜空里两架飞机迎面靠近', 12: '黄昏里的高压电塔和城市', 13: '探测器贴着火星大气飞过', 5: '着陆器打开发动机，悬在火星地面上方', 8: '剖开的放疗机治疗头，下面是水箱', 14: '土星五号在雨云里被闪电击中'};
const lamps = n => { const d = got[String(n).padStart(2, '0')] || {}; return el('span', {class: 'lamps', 'aria-label': `七个小节完成了 ${Object.keys(d).length} 个`}, Array.from({length: 7}, (_, i) => el('a', {class: d['s' + (i + 1)] ? 'ok' : ''}, el('i')))); };
for (const p of PARTS) $('#parts').append(el('section', {class: 'part'}, el('div', {class: 'mark'}, el('b', {}, p.k), el('span', {}, p.s)), el('div', {class: 'list'}, CHAPTERS.filter(c => c.part === p.id).map(c => c.ready
  ? el('a', {class: 'big', href: 'chapters/' + file(c.n)}, el('img', {src: PIC[c.n], alt: ALT[c.n], width: 960, height: 600}), el('div', {class: 'tx'}, el('span', {class: 'no'}, `第 ${c.n} 章 · ${c.who}`), el('strong', {}, c.q), el('span', {class: 'hk'}, c.hook), lamps(c.n)))
  : el('div', {class: 'todo'}, el('span', {class: 'ic', html: ICON[c.n]}), el('div', {}, el('span', {class: 'no'}, `第 ${c.n} 章 · ${c.who}`), el('strong', {}, c.q), el('span', {class: 'hk'}, c.hook)))))));
const rd = CHAPTERS.filter(c => c.ready), sum = rd.reduce((s, c) => s + Object.keys(got[String(c.n).padStart(2, '0')] || {}).length, 0);
$('#prog').textContent = sum ? `已经点亮 ${sum} / ${rd.length * 7} 盏灯` : rd.length === CHAPTERS.length ? '14 章都能读，每章十五分钟左右' : `现在能读 ${rd.length} 章，其余 ${CHAPTERS.length - rd.length} 章还在写`;
const nx = rd.find(c => { const k = Object.keys(got[String(c.n).padStart(2, '0')] || {}).length; return k < 7 && sum; }); if (nx) { $('#go').href = 'chapters/' + file(nx.n); $('#go').textContent = `接着读第 ${nx.n} 章`; }
