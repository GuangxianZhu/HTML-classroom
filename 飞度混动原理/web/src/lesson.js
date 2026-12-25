// 课的外壳：侧栏、章节条、三维标签、能量流图例。汽车模拟器的「学」用它，混动八章和电机十章共用这一份。
import { B } from './stage.js';
import { CHAPTERS } from './chapters.js';

export { CHAPTERS };
const KIND = [['elec', '电', 'var(--dc)'], ['mech', '机械', 'var(--mech)'], ['fuel', '油和气', 'var(--fuel)'], ['heat', '热', 'var(--heat)']];

// car.glb 里的件（两套动力共用的那些）在这一页的说明
const EXTRA = {
  tank: { cn: '油箱', en: 'Fuel tank', desc: '装汽油的塑料箱，在后排座椅下面。一根细油管沿地板下面走到发动机的油轨。飞度本身的油箱在前排座椅下面，这辆演示车的车身是模拟器那辆三厢车，所以位置不一样。' },
  radiator: { cn: '水箱和风扇', en: 'Radiator & fan', desc: '发动机烧油有一大半变成了热，冷却液把热带到这里，被迎面的风吹走。电机和 PCU 也要散热，走另一条温度低一些的回路。' },
  chassis: { cn: '副车架和悬架', en: 'Subframe & suspension', desc: '动力总成坐在前副车架上，车轮通过摆臂和减振器连在车身上。' },
  body: { cn: '车身', en: 'Body', desc: '模拟器那辆直线造型的三厢车。这一页的数字按飞度 e:HEV 的官方参数算，车身只是个载体。' },
};
for (const t of ['FL', 'FR', 'RL', 'RR']) {
  EXTRA[`wheel_${t}`] = { cn: `${{ F: '前', R: '后' }[t[0]]}轮（${{ L: '左', R: '右' }[t[1]]}）`, en: 'Wheel', desc: t[0] === 'F'
    ? '前轮是驱动轮：半轴把扭矩送到这里，轮胎往后蹬地，地面往前推车。松油门或踩刹车时反过来，车轮拖着电机发电。'
    : '后轮不带动力，只管承重和跟着滚。' };
}
/** 零件说明 = 混动的件（spec_ehev.json）+ 两套动力共用的件（上面这张表） */
export const makeSpec = (specE, specCar) => ({ ...specE, axes: specE.derived.axes, groups: { ...specE.groups, ...EXTRA }, car: specCar });

/**
 * stage = stage.js 的舞台；els = { side 侧栏, nav 章节条, tags 标签层, lg 图例, slow 慢放提示, flab 能量流数字, canvas }；
 * onChapter(id) 换章时调，页面用它改网址；chapters = 哪一门课，不写就是混动八章。
 * 两门课轮流用同一套 els：go() 时发现章节条不是自己的就重新排一遍
 */
export function makeLesson(stage, spec, els, onChapter, chapters = CHAPTERS) {
const $ = (id) => document.getElementById(id);
const { side, nav, tags: tagsEl, lg, slow, flab, ov } = els, hybrid = chapters === CHAPTERS;
const flowUi = { elec: true, mech: true, fuel: true, heat: true, num: true, tint: false };

const A = {
  stage, spec, partHost: null,
  setSlow(t) { slow.textContent = t || ''; slow.hidden = !t; },
  /** 能量流的图例：现在是一排开关，点一下只看 / 不看某一种 */
  setLegend(h) {
    lg.hidden = !h;
    if (!h) { flab.innerHTML = ''; A._fl = {}; return; }
    if (!hybrid) { lg.innerHTML = h; return; }            // 电机十章：图例就是几句颜色说明
    lg.innerHTML = `<span class="lgt">只看</span>${KIND.map(([k, t, c]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${flowUi[k]}"><i style="background:${c}"></i>${t}</button>`).join('')}`
      + `<button type="button" class="chip" data-k="num" aria-pressed="${flowUi.num}">标数字</button>`
      + `<button type="button" class="chip" data-k="tint" aria-pressed="${flowUi.tint}" title="发动机这一边橙色，车轮这一边绿色，离合器夹在中间">按跟谁转上色</button>`;
    lg.querySelectorAll('.chip').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.k;
        flowUi[k] = !flowUi[k];
        b.setAttribute('aria-pressed', flowUi[k]);
        if (k === 'tint') stage.setTint(flowUi.tint);
        else if (k !== 'num') stage.setFlowFilter({ [k]: flowUi[k] });
      };
    });
  },
  /** 电机十章：贴在三维上的一圈小字（槽里哪一相、电流往哪边） */
  setLabels(items) {
    while (ov.children.length > items.length) ov.lastChild.remove();
    while (ov.children.length < items.length) ov.append(document.createElementNS('http://www.w3.org/2000/svg', 'text'));
    items.forEach((it, i) => {
      const n = ov.children[i];
      n.setAttribute('x', it.x.x.toFixed(1)); n.setAttribute('y', it.x.y.toFixed(1));
      n.setAttribute('fill', it.c); n.setAttribute('opacity', it.o === undefined ? 1 : it.o.toFixed(2));
      if (n.textContent !== it.t) n.textContent = it.t;
    });
  },
  thM: 0,
  top() { side.scrollTop = 0; },
  _fl: {},
  /** 三维里每条能量流旁边的字（多少千瓦、往哪走） */
  flowLabels() {
    if (!hybrid) return;
    const list = !lg.hidden && flowUi.num && stage.explodeT < .02 ? stage.flowLabels() : [];
    const seen = new Set(), placed = [];
    for (const f of list) {
      seen.add(f.id);
      let el = A._fl[f.id];
      if (!el) { el = A._fl[f.id] = document.createElement('div'); el.className = 'fl'; flab.append(el); }
      const p = stage.project(f.pos);
      el.hidden = p.behind;
      if (el._t !== f.text) { el.textContent = f.text; el._t = f.text; el._w = 0; }
      if (p.behind) continue;
      if (!el._w) el._w = el.offsetWidth || f.text.length * 9 + 14;
      // 几条流挤在前舱里时字会叠在一起：后来的那条往下让
      let y = p.y;
      for (let i = 0; i < 8 && placed.some((q) => Math.abs(q.x - p.x) < (q.w + el._w) / 2 + 4 && Math.abs(q.y - y) < 23); i++) y += 23;
      placed.push({ x: p.x, y, w: el._w });
      el.style.color = f.color; el.style.borderColor = f.color;
      el.style.transform = `translate(calc(${p.x.toFixed(1)}px - 50%),calc(${y.toFixed(1)}px - 50%))`;
    }
    for (const k in A._fl) if (!seen.has(k)) { A._fl[k].remove(); delete A._fl[k]; }
  },
  _tags: [],
  setTags(list, onClick) {
    tagsEl.innerHTML = ''; A._tags = [];
    for (const [g, t, p] of list) {
      const b = document.createElement('button');
      b.className = 'tag'; b.type = 'button'; b.textContent = t;
      b.onclick = () => onClick(g);
      tagsEl.append(b);
      A._tags.push({ el: b, v: B(p[0], p[1], p[2]), g });
    }
  },
  tagsUpdate(views = ['home', 'ptrain']) {
    const show = views.includes(stage.view) && stage.explodeT < .02;
    for (const t of A._tags) {
      const p = stage.project(t.v);
      t.el.hidden = !show || p.behind;
      t.el.style.transform = `translate(calc(${p.x.toFixed(1)}px - 50%),calc(${p.y.toFixed(1)}px - 50%))`;
    }
  },
  showPart(g) {
    const info = spec.groups[g];
    stage.highlight(g);
    if (!info || !A.partHost) return;
    const el = $(A.partHost);
    if (el) el.innerHTML = `<h4>${info.cn}<span>${info.en}</span></h4><p>${info.desc}</p>`;
  },
};

let cur = null, curIdx = -1;
function go(i) {
  const first = curIdx < 0;
  if (nav._owner !== A) mount();
  leave();
  curIdx = i;
  const ch = chapters[i], total = chapters.length;
  side.scrollTop = 0;
  side.innerHTML = `
    <header><div class="chno">${String(i + 1).padStart(2, '0')} / ${total}</div><h2>${ch.title}</h2><p class="lead">${ch.lead}</p></header>
    <section class="lab" aria-label="实验">${ch.body()}</section>
    <section class="notes">${ch.notes()}</section>
    <div class="pn">
      ${i > 0 ? `<button class="btn" data-ch="${i - 1}" type="button">← ${chapters[i - 1].nav}</button>` : '<span></span>'}
      ${i < total - 1 ? `<button class="btn" data-ch="${i + 1}" type="button">下一章：${chapters[i + 1].nav} →</button>` : ''}
    </div>`;
  side.querySelectorAll('.pn [data-ch]').forEach((b) => { b.onclick = () => go(+b.dataset.ch); });
  [...nav.children].forEach((b, k) => { if (k === i) { b.setAttribute('aria-current', 'true'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else b.removeAttribute('aria-current'); });
  stage.applyView(ch.view, first);
  cur = ch.enter(A);
  if (onChapter) onChapter(ch.id);
}
/** 离开现在这一章：停掉实验，三维恢复原样 */
function leave() {
  if (cur && cur.leave) cur.leave();
  cur = null;
  A.setLegend(''); A.setSlow(''); A.setTags([]); A.setLabels([]); A.partHost = null;
  stage.highlight(null); stage.hiddenExtra = []; stage.setExplode(0);
}

/** 把章节条换成这门课的 */
function mount() {
  nav._owner = A;
  nav.replaceChildren(...chapters.map((c, i) => {
    const b = document.createElement('button');
    b.className = 'nv'; b.type = 'button';
    b.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b>${c.nav}`;
    b.onclick = () => go(i);
    return b;
  }));
}
let dn = null;
els.canvas.addEventListener('pointerdown', (e) => { dn = cur ? [e.clientX, e.clientY] : null; });
els.canvas.addEventListener('pointerup', (e) => {
  if (!dn || !cur || !A.partHost || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 6) return;
  const g = stage.pick(e.clientX, e.clientY);
  if (g) A.showPart(g);
});

return {
  A, go, leave,
  get index() { return curIdx; },
  /** 按章的 id 找，找不到就是第一章 */
  find: (id) => Math.max(0, chapters.findIndex((c) => c.id === id)),
  tick(dt) {
    try { if (cur && cur.tick) cur.tick(dt); } catch (e) { console.error(e); }
    stage.frame(dt);
    A.flowLabels();
  },
};
}
