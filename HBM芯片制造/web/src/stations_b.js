// 第 4～8 站：打孔、填铜、磨薄、露铜
import * as C from './core.js';
import { quiz, slider, seg, button, stats, note, tag, more } from './ui.js';
import { S } from './stations_a.js';

const DN = { w: 92, h: 84, c: [0, 22, -8], az: 0.3, pol: 1.22 };
const BIG = { w: 300, h: 1020, c: [0, 380, -8], az: 0.3, pol: 1.3 };
const front = { fet: true, beol: true, bumpF: true, cu: 'full', depth: 50 };

const ORDER = [
  { k: '晶体管', s: { fet: true }, l: [['晶体管', -12, -1]], x: '先在硅片表面做好晶体管和电容。这一步要上千度的高温，铜受不了，所以铜柱得等它做完。' },
  { k: '挖孔', s: { fet: true, depth: 50 }, l: [['深 50 μm', 2.5, -30], ['下面还有 725 μm 的硅', 10, -58]], x: '往下挖约 50 μm 深、5 μm 宽的孔。注意：没有挖穿。' },
  { k: '填铜', s: { fet: true, depth: 50, cu: 'full' }, l: [['就跟着这一根', 2.5, -28, 'hot']], x: '孔壁先垫一层绝缘膜，再把铜填进去，表面磨平。' },
  { k: '布线', s: { fet: true, beol: true, depth: 50, cu: 'full' }, l: [['好几层细线', 14, 3]], x: '在上面铺好几层细线，把晶体管和铜柱接起来。' },
  { k: '凸点', s: { ...front }, l: [['凸点：以后和下一层焊在一起', 0, 10]], x: '最后长出小凸点。正面到这里做完。' },
];
export const st4 = {
  key: 'order', nav: '先打孔', title: '上下层的线从哪走？', pipe: 0,
  steps: [
    { gate: true, t: '制造部分的主问题', view: { a: { view: 'stack', n: 16, chip: 30, gap: 10, base: 60, slab: true, limit: true, frame: { w: 2700, h: 1500, c: [-280, 380, -200] } }, solo: 'a', caps: ['<b>一片晶圆，和一颗 HBM4</b>'], note: '切出来的一小条，高度按真实比例' },
      html: `<p>做芯片用的整片硅叫<b>晶圆</b>，厚 775 μm，不到 1 毫米。${tag('公认')}</p><p>HBM4 要叠 17 片芯片，总高上限也是 775 μm。${tag('资料')} ${S.height}</p>`,
      ui: (h, c) => quiz(h, { q: '17 片怎么塞进 1 片的厚度？', onDone: c.unlock, options: [{ t: '用特制的超薄晶圆来做', why: '几十微米厚的整片晶圆软得像纸，做晶体管时根本拿不住。' }, { t: '用普通晶圆做好，再从背面磨掉九成以上', ok: true, why: '每片只留 30～50 μm，比一根头发还细。难就难在怎么磨、磨完怎么拿。' }, { t: '把 17 片用力压扁', why: '硅很脆，压只会碎。' }] }) },
    { t: '铜柱要穿过每一层', view: { a: { view: 'hbmCut' }, b: { view: 'micro', ...front, labels: [['铜柱', 2.5, -28, 'hot']] }, caps: ['<b>叠好的 HBM</b>', '<b>显微镜</b>做到一半的一片'] },
      html: `<p>叠起来以后，上面那片的数据要送到最下面，最短的路就是直着穿过去。做法是在硅片上打孔，再灌满铜。这种铜柱叫 <b>TSV</b>（硅通孔）。</p><p>一颗 HBM4 里有两万多根。${tag('资料')} ${S.sth}</p>` },
    { t: '先打孔，还是先磨薄？', view: { solo: 'b', b: { view: 'micro', fet: true, labels: [['晶体管', -12, -1], ['下面是厚厚的硅', 6, -50]] }, caps: ['', '<b>显微镜</b>切开看'] },
      html: '<p>这里有两件事要做：打孔和磨薄。</p>',
      ui: (h, c) => quiz(h, { q: '哪个先？', onDone: c.unlock, options: [{ t: '先磨薄，孔就好打了', why: '听着合理。但磨薄以后晶圆又软又脆，后面还有布线、长凸点一大串工序，很难不碎。' }, { t: '先打孔，但不打穿', ok: true, why: '趁晶圆还厚实，把孔和线都做好，最后才从背面磨，磨到铜露出来为止。' }, { t: '先打穿，再磨薄', why: `775 μm 深、5 μm 宽，深是宽的 ${C.aspect(C.WAFER_T, 5)} 倍，像用筷子粗的钻头打穿一米厚的墙。` }] }) },
    { t: '正面一共五步', view: { solo: 'b', b: { view: 'micro', fet: true }, caps: ['', '<b>显微镜</b>切开看'] }, html: `<p>点按钮，看同一小块硅怎么一步步变样。${tag('资料')} ${S.flow}</p>`,
      ui: (h, c) => { const s = note(h); const go = (i) => { const o = ORDER[i]; c.view({ ...c.spec, b: { view: 'micro', ...o.s, labels: o.l } }); s.set(`<b>${o.k}。</b>${o.x}`); };
        seg(h, { options: ORDER.map((o, i) => [i, `${i + 1} ${o.k}`]), value: 0, onChange: (v) => go(+v) }); go(0);
        h.append(s.el); h.insertAdjacentHTML('beforeend', '<p class="keep">记住：先挖盲孔，后磨薄。普通 DRAM 没有挖孔和填铜这两步。</p>'); } },
  ],
};

export const st5 = {
  key: 'etch', nav: '挖深孔', title: '孔怎么挖得又深又直？', pipe: 1,
  steps: [
    { t: '用气体来挖', view: { a: { view: 'etch', protect: false }, b: { view: 'micro', W: 78, fet: true, depth: 50, labels: [['宽 5 μm', 2.5, -3], ['深 50 μm', 2.5, -47]] }, caps: ['<b>工厂</b>刻蚀机，切开看', '<b>显微镜</b>'] },
      html: `<p>这么细的孔没有钻头能打。办法是用气体：线圈把气体变成发光的<b>等离子体</b>，里面的粒子会把硅一点点变成气体带走。</p><p>表面盖一层胶，只在要挖的地方开口。这叫<b>刻蚀</b>。${tag('公认')}</p>` },
    { t: '一直挖，会挖成大肚子', view: { a: { view: 'etch', protect: false }, b: { view: 'micro', W: 78, protect: false, depth: 2 }, caps: ['<b>工厂</b>一直刻', '<b>显微镜</b>'] },
      html: '<p>气体可不只往下走，它往旁边也啃。拖动滑块，一直挖到 50 μm 看看。</p>',
      ui: (h, c) => { const m = note(h); const go = (d) => { c.view({ ...c.spec, b: { view: 'micro', W: 78, protect: false, depth: d, tau: 0 } }); const w = 2 * C.holeR(0, d, { protect: false }); m.set(w > 20 ? `孔口已经有 ${w.toFixed(0)} μm 宽，快要和旁边的孔连上了。` : `挖了 ${d} μm 深，孔口 ${w.toFixed(0)} μm 宽。`, w > 20 ? 'warn' : ''); }; slider(h, { label: '挖多深', min: 2, max: 50, value: 2, show: (v) => `${v} μm`, onInput: go }); go(2); h.insertAdjacentHTML('beforeend', `<p class="fine">往旁边啃的速度是示意值。${tag('示意')}</p>`); } },
    { t: '动手：刻一下，护一下', view: { a: { view: 'etch', protect: true }, b: { view: 'micro', W: 34, tau: 4, depth: 50, frame: { w: 30, h: 27, c: [0, -12, -3], az: 0.32, pol: 1.2 } }, caps: ['<b>工厂</b>看等离子体换颜色', '<b>显微镜</b>放大三倍看孔壁'] },
      html: `<p>解决办法很巧：刻一小会儿，停下来给孔壁糊一层保护膜，再接着刻。底下的膜会被垂直砸下来的粒子打掉，侧面的留着，所以只往下走。来回很多次，就挖出又深又直的孔。${tag('资料')} ${S.tsv}</p>`,
      ui: (h, c) => { const st = stats(h, [['来回几次'], ['孔壁波纹'], ['总时间']]), m = note(h); const go = (t) => { const b = C.bosch(t); st(`${b.cycles} 次`, [`${(b.scallop * 1000).toFixed(0)} nm`, b.scallop > 0.3 ? 'bad' : 'ok'], [`${(b.seconds / 60).toFixed(1)} 分钟`, b.seconds > 420 ? 'bad' : 'ok']); m.set(b.scallop > 0.3 ? '每次刻太久，孔壁一圈圈像搓衣板。下一站要在上面垫膜填铜，凹坑里容易出毛病。' : b.seconds > 420 ? '孔壁很光滑，但一片晶圆要等很久。' : '波纹不大，时间也还行。量产就是在这两头之间找平衡。', b.scallop <= 0.3 && b.seconds <= 420 ? 'good' : ''); c.view({ ...c.spec, b: { ...c.spec.b, tau: t } }); };
        slider(h, { label: '每次刻多久', min: 1, max: 14, step: 0.5, value: 4, show: (v) => `${v} 秒`, onInput: go }); go(4);
        h.insertAdjacentHTML('beforeend', `<p class="fine">速度和波纹大小是示意值，趋势和真机一致：刻得越久，波纹越大，总时间越短。${tag('示意')}</p>${more('想深入：用的什么气体', `<p>刻的时候通六氟化硫（SF₆），护的时候通八氟环丁烷（C₄F₈）。这套做法叫 Bosch 工艺，HBM 的铜柱直径 2～5 μm、深 30～60 μm。${tag('资料')} ${S.tsv}</p>`)}<p class="keep">记住：刻一下、护一下，来回很多次，孔才又深又直。</p>`); } },
  ],
};

export const st6 = {
  key: 'fill', nav: '填满铜', title: '铜怎么填满这么深的孔？', pipe: 2,
  steps: [
    { t: '把晶圆泡进电镀液', view: { a: { view: 'plate' }, b: { view: 'micro', depth: 50, cu: { b: 0.8, t: C.fill(0.8).tEnd * 0.45 }, frame: { w: 56, h: 52, c: [0, -26, -6], az: 0.3, pol: 1.2 }, labels: [['铜从底下往上长', 2.4, -40, 'hot']] }, caps: ['<b>工厂</b>电镀槽，切开看', '<b>显微镜</b>'] },
      html: `<p>晶圆正面朝下，泡在含铜的药水里。通上电，铜离子跑到晶圆上，变成实心的铜。${tag('公认')}</p><p>镀铜之前要先在孔壁上垫三层很薄的膜：绝缘层、阻挡层（不让铜钻进硅里）、铜种子层（好让电流通过）。${tag('资料')} ${S.tsv}</p>` },
    { gate: true, t: '先猜一猜', view: { solo: 'b', b: { view: 'micro', depth: 50, cu: { b: 0, t: C.fill(0).tEnd * 0.4 }, frame: { w: 56, h: 52, c: [0, -26, -6], az: 0.3, pol: 1.2 } }, caps: ['', '<b>显微镜</b>铜正在四面一起长'] },
      html: '<p>孔口离药水近，铜离子充足；孔底又深又窄，补给慢。</p>',
      ui: (h, c) => quiz(h, { q: '如果什么都不管，铜会长成什么样？', onDone: c.unlock, options: [{ t: '慢一点，但总会填满', why: '孔口先长满就把门关上了，里面再也进不去铜。' }, { t: '孔口先封住，里面留个空洞', ok: true, why: '孔口长得快，先封了口，中间就空着。空洞会让电阻变大，用久了还可能断。' }, { t: '孔底先满，孔口后满', why: '这正是我们想要的样子，但得加点料才行。' }] }) },
    { t: '动手：让铜从孔底往上长', view: { a: { view: 'plate' }, b: { view: 'micro', depth: 50, cu: { b: 0, t: 0 }, frame: { w: 56, h: 52, c: [0, -26, -6], az: 0.3, pol: 1.2 } }, caps: ['<b>工厂</b>', '<b>显微镜</b>'] },
      html: `<p>药水里加两种添加剂：一种待在孔口，拦着铜长；一种沉到孔底，催着铜长。调一调比例，再点开始镀。${tag('公认')}</p>`,
      ui: (h, c) => { let b = 0.1; const st = stats(h, [['填了多少'], ['空洞']]), m = note(h, '先用少一点试试。');
        const draw = (t) => c.view({ ...c.spec, b: { ...c.spec.b, cu: { b, t } } });
        const run = () => { const f = C.fill(b); let u = 0; m.set('正在镀……'); c.anim((dt) => { u = Math.min(1, u + dt / 2.8); draw(f.tEnd * u); st(`${Math.round(u * (100 - f.voidPct))}%`, u < 1 ? '…' : f.voided ? [`${f.voidPct.toFixed(0)}%`, 'bad'] : ['没有', 'ok']); if (u >= 1) m.set(f.voided ? '孔口先封上了，中间是空的。这根铜柱报废。再多加一点试试。' : '从底下一路长到孔口，填得实实的。', f.voided ? 'warn' : 'good'); return u < 1; }); };
        slider(h, { label: '添加剂', min: 0, max: 100, value: 10, show: (v) => `${v}%`, onInput: (v) => { b = v / 100; c.anim(null); draw(0); st('0%', '…'); m.set('点“开始镀”。'); } });
        button(c.row(h), '开始镀', run, 'primary'); draw(0); st('0%', '…');
        h.insertAdjacentHTML('beforeend', `<p class="fine">生长速度是示意值。${tag('示意')}</p>${more('想深入：多出来的铜怎么办', `<p>镀完以后，晶圆表面也会盖上一层铜。用化学机械抛光（CMP）一边腐蚀一边磨，只留下孔里的铜。${tag('公认')}</p>`)}<p class="keep">记住：铜要从孔底往上长，否则孔口先封，里面留空洞。</p>`); } },
  ],
};

export const st7 = {
  key: 'thin', nav: '磨薄', title: '磨到几十微米，怎么不碎？', pipe: 4,
  steps: [
    { gate: true, t: '先猜一猜', view: { a: { view: 'bend', T: 775 }, b: { view: 'bend', T: 775, carrier: true }, caps: ['<b>直接磨</b>', '<b>粘在载片上磨</b>'], note: '弯曲画得比真实夸张' },
      html: '<p>正面都做好了，现在翻过来，从背面往下磨。晶圆直径 300 mm，最后只留 50 μm，比例上像一张边长 6 米、厚 1 毫米的玻璃。</p>',
      ui: (h, c) => quiz(h, { q: '磨的过程中最怕什么？', onDone: c.unlock, options: [{ t: '磨得太慢', why: '慢可以加机器。碎了就全没了。' }, { t: '越磨越软，弯起来就碎', ok: true, why: '正面的铜和线会拉着硅片。厚的时候拉不动，薄了就跟着弯，边上有一点小缺口就会裂开。' }, { t: '磨出来的粉末', why: '边磨边冲水，粉末就带走了。' }] }) },
    { t: '动手：有载片，和没载片', view: { a: { view: 'bend', T: 775 }, b: { view: 'bend', T: 775, carrier: true }, caps: ['<b>直接磨</b>', '<b>粘在载片上磨</b>'], note: '弯曲画得比真实夸张' },
      html: '<p><b>载片</b>是一片厚实的玻璃或硅，用临时的胶把晶圆粘在上面，磨完再揭下来。拖滑块，两边一起磨。</p>',
      ui: (h, c) => { const st = stats(h, [['剩下的厚度'], ['直接磨', 'd'], ['有载片', 'h']]), m = note(h); const go = (T) => { c.view({ ...c.spec, a: { view: 'bend', T }, b: { view: 'bend', T, carrier: true } }); const bad = T < C.BREAK_T; st(`${T} μm`, bad ? ['碎了', 'bad'] : T < 260 ? '弯了' : '还行', ['平的', 'ok']); m.set(bad ? '<i class="pa"></i>没撑住。<i class="pb"></i>有载片托着，可以一路磨到底。' : T < 260 ? '<i class="pa"></i>已经明显弯了。' : '还厚的时候，两边看不出差别。', bad ? 'warn' : ''); };
        slider(h, { label: '磨到剩多厚', min: 30, max: 775, step: 5, value: 775, show: (v) => `${v} μm`, onInput: go }); go(775);
        h.insertAdjacentHTML('beforeend', `<p class="fine">弯曲量和碎裂的位置是示意值。${tag('示意')}</p>`); } },
    { t: '砂轮一层层磨下去', view: { a: { view: 'grind', T: 775 }, b: { view: 'micro', ...front, carrier: true, flip: true, T: 775, frame: BIG, labels: [['最后只留这一截', 39, 25, 'hot'], ['这些硅全部磨掉', 39, 430]] }, caps: ['<b>工厂</b>磨床', '<b>显微镜</b>整片的厚度，正面朝下'], note: '显微镜里的高度按真实比例' },
      html: `<p>杯子形的砂轮转得飞快，晶圆在下面慢慢转，边磨边冲水。粗磨、中磨、细磨换三种砂轮。${tag('资料')} ${S.tsv}</p><p><i class="pb"></i>是真实比例：铜柱只占最底下那一小截，上面的硅全是要磨掉的。</p>`,
      ui: (h, c) => { const m = note(h); let T = 775; const draw = () => { const k = (T - 60) / 715; c.view({ ...c.spec, a: { view: 'grind', T }, b: { ...c.spec.b, T: Math.round(T), labels: T > 200 ? [['最后只留这一截', 39, 25, 'hot'], ['这些硅全部磨掉', 39, T * 0.55]] : [], frame: { w: 92 + 208 * k, h: 84 + 936 * k, c: [0, 22 + 358 * k, -8], az: 0.3, pol: 1.22 + 0.08 * k } } }); m.set(`还剩 <b>${Math.round(T)} μm</b>，磨掉了 ${Math.round((1 - T / 775) * 100)}%。${T <= 60.5 ? '再往下就碰到铜了，先停。' : ''}`, T <= 60.5 ? 'good' : ''); };
        const run = () => { T = 775; c.anim((dt) => { T = Math.max(60, T - dt * (T > 160 ? 210 : 50)); draw(); return T > 60; }); }; button(c.row(h), '开始磨', run, 'primary'); draw();
        h.insertAdjacentHTML('beforeend', '<p class="keep">记住：先粘到载片上，再磨。磨掉的硅占九成以上。</p>'); } },
  ],
};

export const st8 = {
  key: 'reveal', nav: '露出铜', title: '铜怎么从背面露出来？', pipe: 5,
  steps: [
    { t: '从背面看，什么都看不见', view: { a: { view: 'grind', T: 90 }, b: { view: 'micro', vias: 5, depths: C.reveal(3, 90).d, cu: 'full', fet: true, beol: true, bumpF: true, carrier: true, flip: true, T: 62, frame: { w: 118, h: 92, c: [0, 24, -8], az: 0.26, pol: 1.22 }, labels: [['磨到这里停', 30, 62], ['孔底有深有浅', 20, 52]] }, caps: ['<b>工厂</b>磨床带测厚探头', '<b>显微镜</b>正面朝下'] },
      html: `<p>现在铜还埋在硅里，隔着几微米。磨床从上面看，只看到一片灰。</p><p>更麻烦的是，孔的深浅每处差一点。磨多了会磨到铜，磨少了铜出不来。业内的说法是，这一步是“盲”的。${tag('资料')} ${S.tsv}</p>` },
    { t: '动手：磨到哪里停？', view: { solo: 'b', b: { view: 'micro', vias: 5, depths: C.reveal(1.5, 60).d, cu: 'full', fet: true, beol: true, bumpF: true, carrier: true, flip: true, T: 58, frame: { w: 118, h: 92, c: [0, 24, -8], az: 0.26, pol: 1.22 } }, caps: ['', '<b>显微镜</b>五根铜柱，深浅不一'] },
      html: `<p>分两步走。第一步，砂轮磨到铜柱上方几微米停下。第二步，换一种只吃硅、不吃铜的刻蚀，再吃掉 ${C.ETCH} μm，铜头就冒出来了。</p>`,
      ui: (h, c) => { let sp = 1.5, T = 58, done = false; const st = stats(h, [['砂轮碰到铜'], ['露出来的铜柱']]), m = note(h);
        const go = () => { const r = C.reveal(sp, T), hit = r.ground.filter(Boolean).length, out = r.out.filter(Boolean).length; c.view({ ...c.spec, b: { ...c.spec.b, depths: r.d, T, etched: done ? C.ETCH : 0, hurt: r.ground, labels: done ? [] : [['磨到这里停', 32, T]] } });
          st(hit ? [`${hit} 根`, 'bad'] : ['没有', 'ok'], done ? [`${out} / 5`, out === 5 ? 'ok' : 'bad'] : '还没刻');
          m.set(hit ? '砂轮磨到铜了。铜屑抹在硅上会钻进去，晶体管会坏。停早一点。' : !done ? '位置选好了就点“刻蚀”。' : out === 5 ? '五根全露头，也没碰到砂轮。' : `有 ${5 - out} 根还埋着，这几根就断路了。`, hit || (done && out < 5) ? 'warn' : done ? 'good' : ''); };
        slider(h, { label: '砂轮停在', min: 46, max: 64, step: 0.5, value: 58, show: (v) => `${v} μm`, onInput: (v) => { T = v; done = false; go(); } });
        slider(h, { label: '孔深误差', min: 0, max: 5, step: 0.5, value: 1.5, show: (v) => `±${v} μm`, onInput: (v) => { sp = v; done = false; go(); } });
        button(c.row(h), '刻蚀', () => { done = true; go(); }, 'primary'); go();
        h.insertAdjacentHTML('beforeend', `<p class="fine">把误差拖到 ±3 以上再试：怎么停都不行。所以第 5 站挖孔时，深度要挖得整齐。刻蚀量是示意值。${tag('示意')}</p>`); } },
    { t: '背面也长上凸点', view: { solo: 'b', b: { view: 'micro', ...front, flip: true, T: 50, etched: 4, passiv: true, bumpB: true, frame: { ...DN, c: [0, 24, -8] }, labels: [['背面凸点', 24, 54], ['正面凸点', 24, -8], ['一根铜柱从上通到下', 2.5, 30, 'hot']] }, caps: ['', '<b>显微镜</b>两面都做好的一片'] },
      html: `<p>露头以后，先盖一层绝缘膜，再在铜头上长出背面的凸点，然后把载片揭下来。${tag('资料')} ${S.flow}</p><p>现在这一片上下两面都有接点，中间铜柱直通，可以往上叠了。</p><p class="keep">记住：砂轮停在铜的上方，最后几微米交给只吃硅的刻蚀。</p>` },
  ],
};
