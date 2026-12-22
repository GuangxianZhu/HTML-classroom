// 第 9～12 站：测试、叠层、成品、混合键合
import * as C from './core.js';
import { quiz, slider, seg, button, stats, note, tag, src, more } from './ui.js';
import { S } from './stations_a.js';

const pct = (x) => `${(x * 100).toFixed(x > 0.995 ? 1 : 0)}%`;
export const st9 = {
  key: 'yield', nav: '先测再叠', title: '为什么要先测，再叠？', pipe: 6,
  steps: [
    { gate: true, t: '先猜一猜', view: { solo: 'b', b: { view: 'cubes', n: 16, good: 1 }, caps: ['', '<b>40 颗叠好的 HBM</b>每颗 16 层'] },
      html: '<p>一片晶圆上总有几颗芯片是坏的。假设每颗芯片有 95% 的概率是好的，不检查，直接拿 16 片叠一颗。只要有一片坏，整颗就报废。</p>',
      ui: (h, c) => quiz(h, { q: '叠好的 HBM，有多少是好的？', onDone: () => { c.view({ ...c.spec, b: { view: 'cubes', n: 16, good: 0.95 } }); c.unlock(); }, options: [{ t: '约 95%', why: '那是一片的概率。16 片都好才算好，要乘 16 次。' }, { t: '约 80%', why: '再低一点。每多叠一层就要再乘一次 0.95。' }, { t: '约 44%', ok: true, why: '<code>0.95 ** 16 = 0.44</code>。一半以上报废，而且每颗里都有十几片好芯片跟着陪葬。' }] }) },
    { t: '叠之前，先一颗颗测', view: { a: { view: 'probe', p: 0.95 }, b: { view: 'cubes', n: 16, good: 0.95 }, caps: ['<b>工厂</b>探针台', '<b>不测就叠</b>红色是坏片'] },
      html: `<p>探针卡上有一排排细针，扎在芯片的测试点上通电检查。好的标绿，坏的标红，切开以后只拿绿的。这叫<b>已知良品</b>。</p><p>铜柱太细太密，探针扎不到每一根，只能靠专门的测试图形和芯片自检来判断。${tag('资料')} ${S.test}</p>` },
    { t: '动手：测和不测差多少', view: { solo: 'b', b: { view: 'cubes', n: 16, good: 0.95 }, caps: ['', '<b>40 颗</b>红色是坏片，暗掉的是报废的'] },
      html: '<p>拖一拖每片的良率和层数，再打开“先测再叠”。</p>',
      ui: (h, c) => { let p = 95, n = 16, t = 0, seed = 0; const st = stats(h, [['按公式算'], ['这一批 40 颗里'], ['白搭进去的好芯片']]), code = note(h);
        const go = () => { const q = t ? C.afterTest(p / 100, C.CATCH) : p / 100, y = C.stackYield(q, n); c.view({ ...c.spec, b: { view: 'cubes', n, good: q, seed, onCount: (ok, M) => st([pct(y), y > 0.9 ? 'ok' : y < 0.6 ? 'bad' : ''], `${ok} 颗好`, `约 ${Math.round((1 - y) * 40 * n * q)} 片`) } }); code.set(`<code>${q.toFixed(t ? 4 : 2)} ** ${n} = ${y.toFixed(2)}</code>`); };
        slider(h, { label: '每片芯片的良率', min: 80, max: 100, step: 0.5, value: 95, show: (v) => `${v}%`, onInput: (v) => { p = v; go(); } });
        seg(h, { label: '层数', options: [[4, '4'], [8, '8'], [12, '12'], [16, '16']], value: 16, onChange: (v) => { n = +v; go(); } });
        seg(h, { label: '测试', options: [[0, '不测'], [1, '先测再叠']], value: 0, onChange: (v) => { t = +v; go(); } });
        button(c.row(h), '换一批', () => { seed++; go(); }); go();
        h.insertAdjacentHTML('beforeend', `<p class="fine">假设坏片有 98% 能被测出来，粘的过程不出错。真实产品还有备用的铜柱和存储行，坏一点能修。${tag('示意')}</p><p class="keep">记住：叠得越高，每一片越要靠得住。所以先测、先挑，再叠。</p>`); } },
  ],
};

export const st10 = {
  key: 'bond', nav: '叠起来', title: '16 片怎么粘到一起？', pipe: 7,
  steps: [
    { t: '一片片吸起来，放上去', view: { a: { view: 'bond' }, b: { view: 'joint', kind: 'bump', u: 0 }, caps: ['<b>工厂</b>键合机', '<b>显微镜</b>两片之间的接点'] },
      html: `<p>左边蓝膜上是切好的芯片，键合头吸起一片，对准，放到右边的底座晶圆上。对得要很准：凸点比头发丝还细。</p><p>底座晶圆这时还没切开，几百颗 HBM 一起往上长。${tag('资料')} ${S.flow}</p>`,
      ui: (h, c) => { let u = 0; button(c.row(h), '贴上去，加热', () => { u = 0; c.anim((dt) => { u = Math.min(1, u + dt / 1.8); c.view({ ...c.spec, b: { view: 'joint', kind: 'bump', u: u * u * (3 - 2 * u) } }); return u < 1; }); }, 'primary');
        h.insertAdjacentHTML('beforeend', more('想深入：凸点怎么长出来的', `<p>五道工序：溅射一层薄金属 → 涂胶、曝光，在要长凸点的地方开口 → 泡进药水，只在开口里镀铜和焊锡 → 用药水去掉胶 → 再用药水蚀掉没被盖住的薄金属。后三道都是湿法。${tag('资料')} ${S.bump}</p>`)); } },
    { t: '两种粘法赛跑', view: { a: { view: 'stack', n: 0, chip: 30, gap: 10 }, b: { view: 'stack', n: 0, chip: 30, gap: 10 }, caps: ['<b>逐层热压</b>一层一层来', '<b>一次回流</b>全放好再加热'] },
      html: `<p><b>逐层热压</b>：每放一片，热压头压住加热几秒，焊好再放下一片，像串行处理。</p><p><b>一次回流</b>：16 片先全部放好，整片晶圆一起进炉子，焊锡同时熔化，像批处理。</p>`,
      ui: (h, c) => { const st = stats(h, [['逐层热压', 'd'], ['一次回流', 'h']]), T = C.bondTime(16), B = C.BONDING;
        const at = (t, tc) => { const per = tc ? B.tc : B.place, n = Math.min(16, Math.floor(t / per)), f = t / per - n; let lift = 0, head = null, heat = 0, k = n; if (n < 16) { k = n + 1; const drop = Math.min(1, f / (tc ? 0.3 : 0.8)); lift = 520 * (1 - drop) ** 2; const y = 60 + k * 40; head = y + lift; if (tc && drop >= 1) heat = Math.sin(Math.PI * Math.min(1, (f - 0.3) / 0.7)); } else if (!tc) heat = Math.max(0, Math.sin(Math.PI * Math.min(1, (t - 16 * per) / B.reflow))); return { view: 'stack', n: k, chip: 30, gap: 10, lift, head, heat }; };
        const run = () => { let t = 0; c.anim((dt) => { t += dt * 6; c.view({ ...c.spec, a: at(Math.min(t, T.tc), true), b: at(Math.min(t, T.mr), false) }); st(`${Math.min(t, T.tc).toFixed(0)} 秒`, `${Math.min(t, T.mr).toFixed(0)} 秒`); return t < T.tc; }); };
        button(c.row(h), '再跑一次', run, 'primary'); run();
        h.insertAdjacentHTML('beforeend', `<p class="fine">示意时间：热压每层 5 秒，资料给的范围是 2～10 秒；回流合计约快 3 倍，也是行业分析给的数。${tag('资料')} ${S.bond}</p>`); } },
    { t: '各有各的用法', view: { a: { view: 'stack', n: 16, chip: 30, gap: 10 }, b: { view: 'stack', n: 16, chip: 30, gap: 10, mold: 1 }, caps: ['<b>逐层热压</b>片间夹着胶膜', '<b>一次回流</b>最后统一灌胶'] },
      html: `<table><thead><tr><th></th><th>逐层热压（TC-NCF）</th><th>一次回流（MR-MUF）</th></tr></thead><tbody><tr><td>片间的缝</td><td>先贴胶膜，一起压实</td><td>焊完再灌液态胶</td></tr><tr><td>快慢</td><td>慢</td><td>快</td></tr><tr><td>怕什么</td><td>薄片在又热又重的压力下容易翘</td><td>缝太窄，胶不好灌满</td></tr><tr><td>谁在用</td><td>三星、美光</td><td>SK hynix</td></tr></tbody></table><p>${tag('资料')} ${S.bond}、${S.sth}</p><p class="fine">谁散热更好，公开资料互相矛盾：SK hynix 说自家的回流加灌胶更好，Hot Chips 2026 的报道说它热阻更高（${S.sth}）。这里不下结论。</p><p class="keep">记住：一层层压像串行，全放好一起焊像批处理。</p>` },
  ],
};

export const st11 = {
  key: 'height', nav: '变成一颗', title: '怎么变成一颗成品？', pipe: 8,
  steps: [
    { t: '灌胶：把缝填满', view: { a: { view: 'mold' }, b: { view: 'stack', n: 16, chip: 30, gap: 10, mold: 0.02 }, caps: ['<b>工厂</b>模封压机', '<b>显微镜</b>胶把缝一层层填满'] },
      html: `<p>16 片之间的缝只有约 10 μm，得灌满胶，芯片才不会晃，热也好往外传。</p><p>抽真空，合模，用大约 70 吨的力把胶压进去。${tag('资料')} ${S.muf}</p>`,
      ui: (h, c) => { button(c.row(h), '合模，灌胶', () => { let t = 0; c.anim((dt) => { t += dt; const f = Math.min(1, Math.max(0.02, (t - 1.1) / 1.6)); c.view({ ...c.spec, a: { view: 'mold', close: true }, b: { view: 'stack', n: 16, chip: 30, gap: 10, mold: f } }); return t < 2.8; }); }, 'primary'); button(h.lastChild, '打开', () => { c.anim(null); c.view({ ...c.spec, a: { view: 'mold', close: false } }); }); } },
    { t: '磨顶，切开，就是一颗颗的了', view: { a: { view: 'saw' }, b: { view: 'hbmCut' }, caps: ['<b>工厂</b>切割机', '<b>一颗 HBM 的角</b>'] },
      html: `<p>先把顶面磨平，磨到规定的高度；再用薄薄的刀片横着竖着切开，一颗颗 HBM 就分开了。最后再测一遍。${tag('资料')} ${S.flow}</p><p>为什么要卡高度？HBM 旁边就是处理器，两者要一样高，散热器才能同时贴住。${tag('推断')}</p>` },
    { t: '动手：高度预算', view: { solo: 'b', b: { view: 'stack', n: 16, chip: 50, gap: 20, base: 60, limit: true, slab: true, frame: { w: 2700, h: 1700, c: [-280, 470, -200] } }, caps: ['', '<b>高度预算</b>左边是一片普通晶圆'], note: '高度按真实比例' },
      html: '<p>回到开头的问题：17 片怎么塞进 775 μm？自己配一配。现在这样是超的。</p>',
      ui: (h, c) => { const v = { n: 16, chip: 50, gap: 20, base: 60 }, st = stats(h, [['总高'], ['离上限']]), m = note(h);
        const go = () => { const H = C.stackHeight(v), ok = H <= 775; st([`${H} μm`, ok ? 'ok' : 'bad'], ok ? `还剩 ${775 - H}` : `超了 ${H - 775}`); m.set(!ok ? '太高了，装不进去。' : v.n < 16 ? '放得下，但层数少了，容量也就少了。' : `16 层放下了。剩下的 ${775 - H} μm 留给最上面一片，它可以厚一点，保护下面的。`, ok && v.n === 16 ? 'good' : ''); c.view({ ...c.spec, b: { ...c.spec.b, ...v } }); };
        slider(h, { label: '每片磨到多厚', min: 25, max: 80, value: 50, show: (x) => `${x} μm`, onInput: (x) => { v.chip = x; go(); } });
        slider(h, { label: '片与片的缝', min: 5, max: 30, value: 20, show: (x) => `${x} μm`, onInput: (x) => { v.gap = x; go(); } });
        seg(h, { label: '层数', options: [[8, '8'], [12, '12'], [16, '16']], value: 16, onChange: (x) => { v.n = +x; go(); } }); go();
        h.insertAdjacentHTML('beforeend', `<p class="fine">芯片 30～50 μm 有资料（${S.height}）。缝的大小和 60 μm 的底座厚度，厂家没有完整公开，是本页的假设。${tag('示意')}</p><p class="keep">记住：总高 = 层数 ×（芯片 + 缝）+ 底座。每片磨薄一点，乘 16 就省出一大截。</p>`); } },
  ],
};

export const st12 = {
  key: 'next', nav: '再往上', title: '还想叠更高，怎么办？', pipe: 9,
  steps: [
    { t: '把凸点去掉，铜直接接铜', view: { a: { view: 'joint', kind: 'bump', u: 1 }, b: { view: 'joint', kind: 'hybrid', u: 0 }, caps: ['<b>现在：凸点</b>', '<b>混合键合</b>'], note: '两边同一比例' },
      html: `<p>缝也占高度。<b>混合键合</b>不用焊锡：把两面磨得极平，室温下一贴就粘住，再加热到两百度以上，两边的铜自己长到一起。${tag('资料')} ${S.sth}</p><p>没有缝，接点也能排得更密。</p>`,
      ui: (h, c) => { button(c.row(h), '贴上去', () => { let u = 0; c.anim((dt) => { u = Math.min(1, u + dt / 1.6); c.view({ ...c.spec, b: { view: 'joint', kind: 'hybrid', u: u * u * (3 - 2 * u) } }); return u < 1; }); }, 'primary'); } },
    { t: '同一把尺子，再算一遍', view: { a: { view: 'stack', n: 20, chip: 30, gap: 10, base: 60, limit: true, frame: { w: 2100, h: 1500, c: [0, 460, -200] } }, b: { view: 'stack', n: 20, chip: 30, gap: 0, base: 60, limit: true, frame: { w: 2100, h: 1500, c: [0, 460, -200] } }, caps: ['<b>凸点</b>缝 10 μm', '<b>混合键合</b>没有缝'], note: '两边同一比例' },
      html: '<p>芯片都是 30 μm，拖层数，看谁先顶到上限。</p>',
      ui: (h, c) => { const st = stats(h, [['凸点', 'd'], ['混合键合', 'h']]), m = note(h); const go = (n) => { const a = C.stackHeight({ n, chip: 30, gap: 10 }), b = C.stackHeight({ n, chip: 30, gap: 0 }); st([`${a} μm`, a > 775 ? 'bad' : 'ok'], [`${b} μm`, b > 775 ? 'bad' : 'ok']); m.set(a > 775 && b <= 775 ? '凸点方案顶到头了，混合键合还有余地。' : a <= 775 ? '两种都放得下，那就用便宜成熟的。' : '两种都超了。', a > 775 && b <= 775 ? 'good' : ''); c.view({ ...c.spec, a: { ...c.spec.a, n }, b: { ...c.spec.b, n } }); };
        slider(h, { label: '层数', min: 12, max: 24, value: 20, show: (v) => `${v} 层`, onInput: go }); go(20);
        h.insertAdjacentHTML('beforeend', `<p>那为什么现在不用？表面要平到纳米级，一粒灰就毁掉一颗，机器也贵，良率还上不去。${tag('资料')} ${S.bond}</p><p>HBM4 把高度上限从 720 放宽到 775 μm，老办法还够用，所以大家先往后推了。${tag('资料')} ${S.height}</p>`); } },
    { t: '回头看一遍', view: { solo: 'b', b: { view: 'packageBig' }, caps: ['', '<b>装好了</b>六颗 HBM 围着处理器'] },
      html: `<ol class="recap"><li>格子和普通 DRAM 一样，差在线多。</li><li>线多，大片连着读就快；东跳西跳帮不上忙。</li><li>先挖盲孔、填铜，再从背面磨薄，铜就露出来。</li><li>先测再叠，叠完灌胶、磨顶、切开。</li><li>总高不能超过一片晶圆的厚度。</li></ol><p>截至 2026 年 8 月的公开资料，HBM4 的 12 层已经量产，16 层在认证。${tag('资料')} ${S.sth}</p>`,
      ui: (h, c) => { quiz(h, { q: '最后一题：HBM 比普通内存贵得多，下面哪个原因站不住？', onDone: c.unlock, options: [{ t: '多了挖孔、填铜、磨薄、叠层这么多步', why: '这是真的原因，每一步都花钱，也都可能出废品。' }, { t: '同样的容量要用约 3 倍的晶圆', why: '这也是真的，第 1 站的表里有。' }, { t: '用了更高级的存储格子', ok: true, why: '格子是同一种，第 1 站放到最大看过。' }] });
        h.insertAdjacentHTML('beforeend', `<p>想继续拆？同一个仓库里有 ${src('H200 显卡拆解', 'https://guangxianzhu.github.io/HTML-classroom/H200%E6%98%BE%E5%8D%A1%E6%8B%86%E8%A7%A3/index.html')}，从散热器一路剖到 HBM 里的铜柱。</p>`); } },
  ],
};
