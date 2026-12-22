// 第 1～3 站：HBM 和普通内存比
import * as C from './core.js';
import { quiz, slider, seg, button, stats, note, tag, src, more } from './ui.js';
import { GN } from './views_product.js';

export const S = {
  jedec: src("Tom's Hardware 转述 JEDEC", 'https://www.tomshardware.com/uk/pc-components/ram/jedec-finalizes-hbm4-memory-standard-with-major-bandwidth-and-efficiency-upgrades'),
  ddr5: src('Wikipedia：DDR5', 'https://en.wikipedia.org/wiki/DDR5'),
  xeon: src('arXiv 2504.03632', 'https://export.arxiv.org/pdf/2504.03632'),
  micron: src('Micron 在 Hot Chips 2026 的说法', 'https://www.tomshardware.com/tech-industry/semiconductors/micron-says-the-silicon-gap-between-hbm-and-ddr5-is-widening-with-every-generation'),
  height: src('Semiconductor Engineering：HBM4 高度', 'https://semiengineering.com/hbm4-sticks-with-microbumps-postponing-hybrid-bonding/'),
  tsv: src('Semiconductor Engineering：TSV', 'https://semiengineering.com/tsv-complexity-leads-to-manufacturing-bottleneck/'),
  test: src('Semiconductor Engineering：HBM 测试', 'https://semiengineering.com/hbm-becomes-testbed-for-3d-assembly-yield/'),
  flow: src('SK hynix：TSV 封装流程', 'https://news.skhynix.com/en/semiconductor-back-end-process-episode-8-the-process-stages-of-wafer-level-packages/'),
  bump: src('SK hynix：晶圆级封装工序', 'https://news.skhynix.com/en/semiconductor-back-end-process-episode-7-the-wafer-level-packaging-process/'),
  muf: src('SK hynix：12 层 HBM3', 'https://news.skhynix.com/en/meet-the-sk-hynix-team-behind-the-worlds-first-12-layer-hbm3/'),
  sth: src('ServeTheHome：Hot Chips 2026', 'https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/'),
  bond: src('SemiHub：HBM4 键合', 'https://semihub.io/en/blog/hbm-guide-4.html'),
};
const D = '<b class="d">DDR5</b>', HB = '<b class="h">HBM</b>';
const whole = { a: { view: 'dimm' }, b: { view: 'package' }, caps: ['<b>普通内存条</b>DDR5', '<b>HBM</b>和处理器封在一起'], note: '两边同一比例，内存条长 133 mm' };

export const st1 = {
  key: 'cell', nav: '同一种格子', title: 'HBM 和内存条，存数据的办法一样吗？',
  steps: [
    { gate: true, t: '先猜一猜', view: whole, html: '<p><i class="pa"></i>是电脑里常见的内存条，<i class="pb"></i>是 AI 芯片，处理器两侧各站着三颗 HBM。拖动可以转，滚轮或双指可以放大。</p>',
      ui: (h, c) => quiz(h, { q: '把两边一直放大到最小的存储格子，会看到什么？', onDone: c.unlock, options: [
        { t: '两种完全不同的格子，HBM 用了新材料', why: '格子其实没换。往下放大几步就能看到。' },
        { t: '同一种格子，只是接线方式不同', ok: true, why: 'HBM 的全名是 High Bandwidth Memory（高带宽内存），里面装的还是 DRAM。差别全在怎么摆、怎么接线。' },
        { t: 'HBM 的格子小得多，所以更快', why: '格子大小差不多。快的原因在线上，下一站会算。' }] }) },
    { t: '一个插在主板上，一个贴着处理器', view: whole,
      html: `<p>内存条插在主板插槽里，信号要在主板上走好几厘米。坏了能换，不够能加。</p><p>HBM 和处理器封在同一块底板上，中间只隔几毫米。买来是多少就是多少，不能加。${tag('公认')}</p><p class="ask">离得近有什么好处？先记着，第 2 站回答。</p>` },
    { t: '掀开外壳：里面分成很多小块', view: { a: { view: 'dieDdr' }, b: { view: 'dieHbm' }, caps: ['<b>内存条上的一片芯片</b>', '<b>HBM 里的一片芯片</b>'], note: '两边同一比例。小块的排布是示意' },
      html: `<p>每个小方块叫一个 <b>bank</b>。各个 bank 能同时干活，像一间办公室里的多个窗口。</p><p>DDR5 的一片芯片有 32 个 bank，HBM4 的一片有 256 个。${tag('资料')} ${S.micron}</p><p><i class="pb"></i>中间多了一排排<b class="h">铜柱</b>。它们通向哪里？切开看。</p>` },
    { t: '切开看侧面：一片，和 17 片', view: { a: { view: 'chipCut' }, b: { view: 'hbmCut' }, caps: ['<b>内存条上的芯片</b>切开', '<b>HBM</b>切开'], note: '两边同一比例，每个窗口宽约 3.5 mm' },
      html: `<p><i class="pa"></i>的黑壳里只有一片芯片。${tag('公认')}</p><p><i class="pb"></i>在差不多的高度里叠了 16 片存储芯片，加最下面 1 片底座，一共 17 片。竖着的<b class="h">铜柱</b>从上穿到下，每一层的数据都从这里走，像大楼里的电梯井。</p>${more('普通内存条就没有叠层的吗', `<p>有。大容量的服务器内存条也会把几片芯片叠起来，同样用铜柱连。常见的家用内存条是一片。${tag('公认')}</p>`)}` },
    { t: '放到最大：格子一模一样', view: { a: { view: 'cells' }, b: { view: 'cells' }, caps: ['<b>内存条里的格子</b>', '<b>HBM 里的格子</b>'], note: '示意模型。真实的电容更细更高' },
      html: `<p>两边用的是同一个模型，因为它们本来就是同一种东西：一个晶体管当开关，一个电容存电。有电是 1，没电是 0。${tag('公认')}</p>`,
      ui: (h, c) => { const s = note(h, '写一个数进去试试，看哪两根线会亮。');
        const w = (v) => { ['a', 'b'].forEach((k) => c.api(k) && c.api(k).write(v)); s.set(v ? '绿色那条线（字线）先打开开关，紫色那条线（位线）再把电送进电容。写进了 <b>1</b>。' : '开关打开，电容里的电放掉。写进了 <b>0</b>。'); };
        const r = c.row(h); button(r, '写 1', () => w(1), 'primary'); button(r, '写 0', () => w(0));
        h.insertAdjacentHTML('beforeend', more('为什么叫“动态”内存', `<p>电容会慢慢漏电，几十毫秒不管它，1 就可能变成 0。所以要不停地读出来再写回去，这叫刷新。DRAM 的 D（Dynamic）说的就是这件事，两边都一样。${tag('公认')}</p>`)); } },
    { t: '记住：格子一样，差在接线', view: whole,
      html: `<table><thead><tr><th></th><th class="d">DDR5 内存条</th><th class="h">HBM4 一颗</th></tr></thead><tbody><tr><td>存储格子</td><td colspan="2">一个晶体管 + 一个电容</td></tr><tr><td>芯片层数</td><td>通常 1</td><td>4～16，加底座</td></tr><tr><td>数据线</td><td>64 根</td><td>2048 根</td></tr><tr><td>装在哪</td><td>主板插槽</td><td>处理器旁边</td></tr><tr><td>能换吗</td><td>能</td><td>不能</td></tr><tr><td>同样容量占的晶圆</td><td>1</td><td>约 3（HBM3E）</td></tr></tbody></table><p>${tag('资料')} ${S.jedec}、${S.ddr5}、${S.micron}</p><p class="ask">64 根和 2048 根，差了 32 倍。下一站看它有多大用。</p>` },
  ],
};

const lines = (v) => `${v} 根`;
export const st2 = {
  key: 'wide', nav: '线多 32 倍', title: '带宽为什么差 40 倍？',
  steps: [
    { gate: true, t: '先猜一猜', view: { stack: true, a: { view: 'wires', ...C.DDR5 }, b: { view: 'wires', ...C.HBM4 }, caps: ['<b>DDR5</b>一条内存', '<b>HBM4</b>一颗'], note: '64 根捆成一束，方便数' },
      html: `<p><b>带宽</b>是每秒能搬多少数据。一条 DDR5-6400 内存是 51.2 GB/s，一颗 HBM4 约 2 TB/s，差了 40 倍。</p>`,
      ui: (h, c) => quiz(h, { q: '这 40 倍主要从哪来？', onDone: c.unlock, options: [{ t: '每根线跑得快很多', why: `只快一点：6.4 对 8 Gb/s，1.25 倍。` }, { t: '线多得多', ok: true, why: '线多了 32 倍，每根再快 1.25 倍，乘起来正好 40 倍。' }, { t: '存储格子读得快', why: '上一站看过，格子是同一种。' }] }) },
    { t: '数一数：1 束，和 32 束', view: { stack: true, a: { view: 'wires', ...C.DDR5 }, b: { view: 'wires', ...C.HBM4 }, caps: ['<b>DDR5</b>1 束，64 根', '<b>HBM4</b>32 束，2048 根'], note: '64 根捆成一束，方便数' },
      html: `<p>跑动的亮点是数据。两边每根线的速度差不多，差的是车道数。</p><pre>带宽 = 线数 × 每根速度 ÷ 8

DDR5   64 × 6.4 ÷ 8 =   51.2 GB/s
HBM4 2048 × 8   ÷ 8 = 2048   GB/s</pre><p>除以 8 是因为 8 个 bit 才是 1 个字节。${tag('资料')} ${S.jedec}</p>` },
    { t: '动手：不加线，只提速，追得上吗？', view: { stack: true, a: { view: 'wires', ...C.DDR5 }, b: { view: 'wires', ...C.HBM4 }, caps: ['<b>你来设计</b>', '<b>HBM4</b>要追的目标'], note: '64 根捆成一束，方便数' },
      html: '<p>上面这组线归你管。先只拖速度，试试 64 根线能不能追上 HBM4。</p>',
      ui: (h, c) => { let L = 64, G = 6.4; const st = stats(h, [['你的带宽', 'd'], ['是 HBM4 的'], ['现实吗']]), msg = note(h);
        const go = () => { const b = C.bandwidth(L, G), r = b / C.bandwidth(2048, 8), hard = G > 17; st(C.fmtBw(b), `${Math.round(r * 100)}%`, hard ? ['太快了', 'bad'] : ['可以', 'ok']);
          msg.set(r >= 0.99 ? (hard ? `追上了，但每根线要跑 ${Math.round(G)} Gb/s。隔着主板和插槽，普通内存线跑不到这么快。` : '追上了，而且每根线都很轻松。HBM 走的就是这条路。') : `还差 ${C.fmtBw(C.bandwidth(2048, 8) - b)}。`, r >= 0.99 && !hard ? 'good' : '');
          c.view({ ...c.spec, a: { view: 'wires', lines: L, gbps: G } }); };
        slider(h, { label: '每根线的速度', min: 0, max: 100, step: 0.1, value: 100 * Math.log(6.4 / 4) / Math.log(64), show: (v) => { const g = 4 * 64 ** (v / 100); return `${g < 10 ? g.toFixed(1) : Math.round(g)} Gb/s`; }, onInput: (v) => { G = 4 * 64 ** (v / 100); go(); } });
        slider(h, { label: '线数', min: 6, max: 11, value: 6, show: (v) => lines(2 ** v), onInput: (v) => { L = 2 ** v; go(); } }); go();
        h.insertAdjacentHTML('beforeend', `<p class="fine">“现实吗”以每根 17 Gb/s 为界，这是本页取的示意值。${tag('示意')}</p>`); } },
    { t: '那主板上为什么不铺 2048 根？', view: { a: { view: 'lay' }, b: { view: 'lay' }, caps: ['<b>铺在主板上</b>', '<b>铺在硅片上</b>HBM 的做法'], note: '两边同一比例' },
      html: `<p>主板上一根信号线连同空隙约占 0.2 mm。2048 根并排要 410 mm，比整块主板还长。${tag('估算')}</p><p>HBM 和处理器坐在同一块硅片上（硅中介层），用做芯片的办法画线，能细到几微米。2048 根挤在 HBM 的一条边里，只要 11 mm，平均每根 ${C.hbmPitch().toFixed(1)} μm。${tag('估算')}</p><p>线这么细，走不了远路，所以 HBM 必须贴着处理器。第 1 站留下的问题，答案就在这里。</p><p class="keep">记住：HBM 靠线多取胜。线要多，就得细；线一细，就得贴着处理器。</p>` },
  ],
};

// 两段程序赛跑
const D_ = C.MEAS.ddr, H_ = C.MEAS.hbm;
const gridSpec = (caps, note) => ({ stack: true, a: { view: 'grid' }, b: { view: 'grid' }, caps, note });
const seq = (n, s) => { const a = [0]; for (let i = 1; i < n; i++) a.push(Math.floor(((Math.sin((i + s) * 78.233) * 43758.5453) % 1 + 1) % 1 * GN)); return a; };
export const st3 = {
  key: 'race', nav: '程序赛跑', title: '换成 HBM，所有程序都变快吗？',
  steps: [
    { gate: true, t: '先猜一猜', view: gridSpec(['<b>DDR5</b>', '<b>HBM</b>'], '每个小方块是一批数据，亮了表示已经读到'),
      html: `<p>有人在同一颗服务器 CPU 上，把两种内存都测了一遍：</p><table><thead><tr><th></th><th class="d">DDR5</th><th class="h">HBM</th></tr></thead><tbody><tr><td>带宽：每秒搬多少</td><td>235 GB/s</td><td>680 GB/s</td></tr><tr><td>延迟：要一个数，等多久</td><td>113 ns</td><td>135 ns</td></tr></tbody></table><p>${tag('资料')} ${S.xeon}，整颗 CPU 一起跑，HBM 是 HBM2e 这一代。</p>`,
      ui: (h, c) => quiz(h, { q: '把内存从 DDR5 换成 HBM，哪段程序会变慢？', onDone: c.unlock, options: [{ t: '把一个大数组从头加到尾', why: '数组是一大片连着读，吃的是带宽，会变快。' }, { t: '大矩阵相乘', why: '也是大片大片地读，会变快。' }, { t: '沿着链表一个一个往下找', ok: true, why: '每一步都要等上一步读完才知道去哪，吃的是延迟。HBM 的延迟还长一点。' }] }) },
    { t: '从头扫到尾：HBM 快 2.9 倍', view: gridSpec(['<b>DDR5</b>读 8 GB', '<b>HBM</b>读 8 GB'], '慢放约 150 倍'),
      html: `<pre>for (i = 0; i < n; i++)
    sum += a[i];      // 下一个在哪，早就知道</pre><p>CPU 知道接下来要读什么，可以一次要一大批。这时拼的是带宽。</p>`,
      ui: (h, c) => { const st = stats(h, [['DDR5 用时', 'd'], ['HBM 用时', 'h']]); const T = [C.scanMs(8, D_), C.scanMs(8, H_)];
        const run = () => { let t = 0; ['a', 'b'].forEach((k) => c.api(k).reset()); c.anim((dt) => { t += dt * 1000 / 150; ['a', 'b'].forEach((k, i) => c.api(k).fill(GN * Math.min(1, t / T[i]))); st(`${Math.min(t, T[0]).toFixed(1)} ms`, `${Math.min(t, T[1]).toFixed(1)} ms`); return t < T[0]; }); };
        button(c.row(h), '再跑一次', run, 'primary'); run(); h.insertAdjacentHTML('beforeend', `<p class="fine">8 GB ÷ 实测带宽。${tag('估算')}</p>`); } },
    { t: '跟着链表跳：HBM 反而慢一点', view: gridSpec(['<b>DDR5</b>跳 100 万次', '<b>HBM</b>跳 100 万次'], '画面里只跳 12 次，慢放约 800 万倍'),
      html: `<pre>while (p)
    p = p->next;      // 读完这个，才知道下一个在哪</pre><p>每次只要一个数，拿到之前什么都干不了。线再多也帮不上忙，拼的是等一次要多久。</p>`,
      ui: (h, c) => { const st = stats(h, [['DDR5 用时', 'd'], ['HBM 用时', 'h']]), J = 12, way = seq(J + 1, 3), T = [D_.lat, H_.lat];
        const run = () => { let t = 0; const at = [0, 0]; ['a', 'b'].forEach((k) => { c.api(k).reset(); c.api(k).on(way[0], 1); }); c.anim((dt) => { t += dt * 125; ['a', 'b'].forEach((k, i) => { const u = t / T[i], n = Math.min(J, Math.floor(u)); while (at[i] < n) { c.api(k).arc(way[at[i]], way[at[i] + 1]); at[i]++; c.api(k).on(way[at[i]], 1); } if (n < J) c.api(k).jump(way[n], way[n + 1], u - n); }); const f = (i) => `${(Math.min(J, t / T[i]) / J * C.chaseMs(1e6, i ? H_ : D_)).toFixed(0)} ms`; st(f(0), f(1)); return t < J * T[1]; }); };
        button(c.row(h), '再跳一次', run, 'primary'); run(); h.insertAdjacentHTML('beforeend', `<p class="fine">100 万次 × 实测延迟。${tag('估算')}</p>`); } },
    { t: '动手：跳一次，读多少才划算？', view: gridSpec(['<b>DDR5</b>', '<b>HBM</b>'], '跳 3 次，每次落地后连着读一段'),
      html: '<p>真实程序多半在两者之间：跳到一个地方，再连着读一段。拖滑块，找到两边打平的位置。</p>',
      ui: (h, c) => { let bytes = 256; const st = stats(h, [['DDR5 每跳一次', 'd'], ['HBM 每跳一次', 'h'], ['谁快']]), msg = note(h), way = [10, 170, 330];
        const run = () => { const T = [C.jumpNs(bytes, D_), C.jumpNs(bytes, H_)], cells = Math.max(1, Math.round(bytes / 65536 * 110)), slow = Math.max(...T) / 1.5; let t = 0; ['a', 'b'].forEach((k) => c.api(k).reset());
          const w = T[0] / T[1]; st(`${T[0].toFixed(0)} ns`, `${T[1].toFixed(0)} ns`, Math.abs(w - 1) < 0.02 ? '打平' : w < 1 ? `DDR5 快 ${Math.round((1 / w - 1) * 100)}%` : `HBM 快 ${w.toFixed(1)} 倍`);
          msg.set(Math.abs(w - 1) < 0.02 ? `找到了：每次连着读约 ${(C.crossover() / 1024).toFixed(1)} KB，多花的等待时间刚好被带宽赚回来。` : w < 1 ? '读得太少，时间都花在等上。' : '读得够多，带宽开始起作用。', Math.abs(w - 1) < 0.02 ? 'good' : '');
          c.anim((dt) => { t += dt * slow; ['a', 'b'].forEach((k, i) => { const M = i ? H_ : D_, n = Math.floor(t / T[i]); for (let j = 0; j <= Math.min(2, n); j++) { const q = t - j * T[i]; if (q < M.lat) c.api(k).jump(j ? way[j - 1] : 0, way[j], q / M.lat); else c.api(k).on(way[j], Math.min(cells, Math.ceil(cells * (q - M.lat) / (T[i] - M.lat)))); } }); return t < 3 * Math.max(...T); }); };
        slider(h, { label: '每次连着读', min: 6, max: 16, step: 0.1, value: 8, show: (v) => C.fmtBytes(Math.round(2 ** v / 64) * 64), onInput: (v) => { bytes = Math.round(2 ** v / 64) * 64; run(); }, marks: ['64 B', '2 KB', '64 KB'] }); run();
        h.insertAdjacentHTML('beforeend', `<p class="fine">简化模型：一次的时间 = 延迟 + 字节数 ÷ 带宽。数据小到 CPU 缓存装得下时，两种内存没有差别。${tag('估算')}</p>`); } },
    { t: '大模型为什么抢着要 HBM', view: gridSpec(['<b>两条 DDR5</b>102 GB/s', '<b>一颗 HBM4</b>2 TB/s'], '真实速度，没有慢放'),
      html: `<p>大模型每写一个字，都要把全部参数从头读一遍，正好是“从头扫到尾”的程序。</p><p>7 GB 的模型，只看内存带宽，两条 DDR5 每秒最多约 15 个字，一颗 HBM4 约 290 个。${tag('估算')}</p>`,
      ui: (h, c) => { const T = '高带宽内存把许多片存储芯片叠在一起，用竖着的铜柱连通，再贴着处理器放好。线多了，每秒能搬的数据就多。大模型每写一个字，都要把几十亿个参数读一遍，所以它最怕搬得慢。你现在看到的速度，就是内存带宽允许的上限。';
        const v = [C.tokensPerSec(C.LLM.gb, C.LLM.ddrBw), C.tokensPerSec(C.LLM.gb, C.LLM.hbmBw)];
        const run = () => { let t = 0; c.anim((dt) => { t += dt; ['a', 'b'].forEach((k, i) => { const n = t * v[i]; c.stage.text(k, T.slice(0, Math.floor(n)) + (n < T.length ? '▌' : '')); c.api(k).fill(n >= T.length ? GN : GN * (i ? Math.min(1, n / T.length) : n % 1)); }); return t * v[0] < T.length; }); };
        button(c.row(h), '再写一遍', run, 'primary'); run();
        h.insertAdjacentHTML('beforeend', `<p class="keep">记住：大片连着读，HBM 快很多；东跳西跳，HBM 帮不上忙。</p><p class="ask">好处讲完了。接下来看这 17 片芯片到底怎么叠起来。</p>`); } },
  ],
};
