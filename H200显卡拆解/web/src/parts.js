// 网页的全部文字和数字：零件说明、章节、标注、小实验的公式。不 import three，node 里也能跑（test_parts.mjs）。
// 坐标一律用 Blender 的 mm（x 右、y 往里、z 向上），main.js 负责换成 three 的米。
// 依据标签：pub 公开资料 / com 通识 / inf 推断 / est 估算 / asm 假设 / mdl 模型取值

export const TAGS = {
  pub: '公开资料', com: '通识', inf: '推断', est: '估算', asm: '假设', mdl: '模型取值',
};
export const tag = (k) => `<span class="tag t-${k}">${TAGS[k]}</span>`;

// 页底依据表（公开、能查到的来源）
export const SOURCES = [
  { id: 'nv', text: 'NVIDIA H200 产品页：141 GB HBM3e、4.8 TB/s、TDP 最高 700 W（可配置）、NVLink 900 GB/s', url: 'https://www.nvidia.com/en-us/data-center/h200/' },
  { id: 'th', text: "Tom's Hardware 对 H100 SXM5 模组照片的拆解：29 颗大电流电感各配两个功率级，另有 3 颗电感各配一个", url: 'https://www.tomshardware.com/news/nvidia-hopper-h100-sxm5-pictured' },
  { id: 'die', text: 'GH100 核心面积 814 mm²（NVIDIA 公布，H100 / H200 同一颗核心）', url: 'https://www.techpowerup.com/gpu-specs/h100-sxm5.c3900' },
  { id: 'bus', text: 'H200 SXM 显存位宽 6144 bit', url: 'https://technical.city/en/gpu/H200-SXM-141-GB' },
];

// 公开参数（页面上的数字都从这里取）
export const SPEC = {
  memGB: 141,          // 可用容量
  stacks: 6,
  stackGB: 24,         // 每颗 8 层 HBM3e
  bwTBs: 4.8,
  busBits: 6144,       // 6 颗 × 1024 bit
  tdpW: 700,
  nvlinkGBs: 900,
  dieMM2: 814,
  hbmMM2: 11 * 11,     // 模型里每颗 HBM 的占地
};
export const perPinGbps = () => SPEC.bwTBs * 1e12 * 8 / SPEC.busBits / 1e9;           // 6.25 Gb/s
export const siliconMM2 = () => SPEC.dieMM2 + SPEC.stacks * SPEC.hbmMM2;                 // 1540 mm²

// 散热小实验：芯片温度 = 进风温度 + 功率 × 热阻
export function dieTemp(powerW, airC = 35, rKW = 0.065) { return airC + powerW * rKW; }
// 供电小实验：电流 = 功率 / 电压，均摊到每一相
export function vrm(powerW, volt = 0.8, phases = 30) {
  const amps = powerW / volt;
  return { amps, perPhase: amps / phases };
}
// 布线小实验：并排走 n 根线需要的宽度（mm）
export function routeWidthMM(lines, pitchUM, layers = 1) { return lines * pitchUM / 1000 / layers; }

// 零件说明：按名字前缀匹配（先匹配到的算），size 网页按包围盒自动算
export const PARTS = [
  ['Heatsink_Fins', '铝鳍片', '43 片薄铝片，把热交给吹过的风。片越多、面积越大，同样的风能带走的热越多。', 'mdl'],
  ['Heatsink_HeatPipes', '热管', '密封铜管里有少量液体：热端蒸发、冷端凝结，把底座的热很快搬到鳍片高处。', 'com'],
  ['Heatsink_VaporChamber', '铜均热板', '扁平的大“热管”，把芯片那一小块地方的热先摊到整块底板，鳍片才能都用上。', 'com'],
  ['Heatsink_Pedestal', '铜凸台', '底座中间凸出来的一块，正好压在 GPU 核心和 6 颗 HBM 的顶面上。', 'mdl'],
  ['Heatsink_Screws', '固定螺丝', '四角带弹簧的螺丝，让散热器压得紧、压得匀，压力不够芯片会过热。', 'com'],
  ['TIM', '导热界面材料（TIM）', '金属和硅片表面看着平，其实有微小的坑，中间夹着空气就不导热；TIM 把这些缝填满。', 'com'],
  ['PCB_mask', '阻焊层', 'PCB 表面那层绿色的漆，保护下面的铜线，焊接时焊锡只留在焊盘上。', 'com'],
  ['PCB_fr4', 'PCB 基材（玻纤环氧）', '一层层绝缘板，中间夹着铜层。模型里 PCB 厚 2.4 mm、6 层内铜。', 'mdl'],
  ['PCB_cu', 'PCB 内层铜', '整片的电源层和地层，几百安的电流就是从这些铜层流到封装下面。', 'inf'],
  ['PCB_HoleRings', '安装孔', '四个角的金色孔，模组用螺丝固定在服务器的 HGX 主板上。', 'mdl'],
  ['VRM_Inductors', 'VRM 电感', '供电电路里存能量的“缓冲池”。一颗电感 + 功率级是一“相”，模型里约 30 相围在 GPU 四周。', 'pub'],
  ['VRM_PowerStages', '功率级（DrMOS）', '每相的开关管和驱动做在一颗芯片里，每秒开关几十万次，把 54 V / 12 V 降成不到 1 V。', 'inf'],
  ['PCB_MLCC', '陶瓷电容（MLCC）', '成排的小电容贴在电感之间，吸收电流的快速跳变，让电压稳住。', 'com'],
  ['PCB_PolymerCaps_ICs', '聚合物电容和小芯片', '板边的大电容储能；小方块是控制芯片（示意）。', 'asm'],
  ['Mezzanine_Pins', '连接器触点', '连接器底部的金色触点，压在主板对应的焊盘上。', 'mdl'],
  ['Mezzanine_Connectors', '板对板连接器（模组背面）', 'SXM 模组没有金手指，靠背面的高密度连接器插在 HGX 主板上，供电、PCIe 和 NVLink 都从这里走。', 'com'],
  ['BGA_Balls', 'BGA 焊球', '封装底部的一大片锡球，把封装焊在 PCB 上。模型里球径约 0.58 mm、间距 1 mm。', 'mdl'],
  ['Substrate_PTH_Vias', '基板芯层通孔', '竖着穿过基板芯层的镀铜孔，让上下两面的线路接通。', 'com'],
  ['Substrate_Decaps', '基板去耦电容', '贴在中介层旁边的小电容，离芯片越近，越能压住电压的瞬间波动。', 'com'],
  ['Substrate_core', '基板芯层', '封装基板中间最厚的一层硬板，给整个封装提供刚性。', 'com'],
  ['Substrate_abf', '基板积层（ABF）', '芯层上下各几层很薄的绝缘膜，每层之间夹一层细铜线，把中介层的几万个触点“扇出”到底部的焊球。', 'com'],
  ['Substrate_cu', '基板铜层', '积层里的布线层。', 'com'],
  ['Substrate_sres', '基板阻焊层', '基板上下表面的保护层。', 'com'],
  ['Stiffener_Ring', '加强框', '封装很大又很薄，受热会翘；一圈金属框把它压平。', 'com'],
  ['C4_Bumps', 'C4 凸点', '中介层和基板之间的焊点，模型里直径约 80 μm、间距 150 μm。', 'mdl'],
  ['C4_Underfill', '底部填充胶（C4 层）', '灌在凸点之间的胶，把应力分散开，凸点才不会因为冷热反复而开裂。', 'com'],
  ['Silicon_Interposer', '硅中介层（CoWoS-S）', '一块很薄的硅片，上面用芯片工艺做出极细的线，把 GPU 和 6 颗 HBM 连在一起。比普通芯片大好几倍。', 'com'],
  ['Interposer_TSV', '中介层 TSV', '竖着穿过中介层的铜柱，把上面的信号和电源接到下面的 C4 凸点。', 'com'],
  ['Micro_Bumps', '微凸点（μbump）', 'GPU 和 HBM 焊在中介层上用的小凸点，比 C4 小得多，模型里间距 45～55 μm。', 'mdl'],
  ['uBump_Underfill', '底部填充胶（微凸点层）', '填在芯片和中介层之间。', 'com'],
  ['Mould_Compound', '模封料', '灌在芯片之间的黑色树脂，磨平后和芯片背面齐平，散热器才能同时压到所有芯片。', 'com'],
  ['GPU_Die_GH100', 'GPU 核心（GH100）', '一整块硅片，面积 814 mm²，几乎是一次光刻能做的最大尺寸。H100 和 H200 用的是同一颗核心。', 'pub'],
  ['HBM3e_', null, null, null], // 下面单独处理
];
const HBM = {
  BaseDie: ['HBM3e 底部逻辑 die', '堆叠最下面一层，负责和 GPU 通信，再把读写分给上面 8 层 DRAM。', 'com'],
  DRAM: ['HBM3e DRAM 层', '8 层 DRAM 叠在一起，每颗 24 GB；6 颗是 144 GB，标称可用 141 GB。', 'inf'],
  Bond: ['层间粘接层', '每两层 DRAM 之间的薄胶膜，微凸点就埋在里面。', 'com'],
  InnerBumps: ['层间微凸点', '上下两层 DRAM 之间的焊点，和 TSV 对齐。', 'com'],
  TSV: ['TSV 硅通孔', '竖着打穿每一层 DRAM 的铜柱，上千根并排，8 层的数据都从这里上下走。', 'com'],
};

export function partInfo(name) {
  const base = name.replace(/__cut$/, '');
  if (base.startsWith('HBM3e_')) {
    const kind = base.split('_').pop();
    const h = HBM[kind];
    if (!h) return null;
    return { title: h[0], body: h[1], tag: h[2], cut: name.endsWith('__cut') };
  }
  for (const [p, title, body, t] of PARTS) {
    if (p !== 'HBM3e_' && base.startsWith(p)) return { title, body, tag: t, cut: name.endsWith('__cut') };
  }
  return null;
}

// 爆炸量（mm，沿 z）：和 Blender 动画一致
export const EXPLODE = { hs: 70, tim: 40, pkg: 18, ipo: 4, die: 4, con: -15 };
export const GROUP_NODES = {
  mod: 'H200_Module', hs: 'Explode_Heatsink', tim: 'Explode_TIM', pkg: 'Explode_Package',
  ipo: 'Explode_Interposer', die: 'Explode_Dies', con: 'Explode_Connectors', pcb: 'PCB',
};

const PCX = -15;
// 机位：pos / target 都是 Blender mm
export const VIEWS = {
  overview: { pos: [190, -210, 140], target: [0, 0, 8], name: '整体' },
  exploded: { pos: [330, -330, 250], target: [0, 0, 42], name: '爆炸' },
  heat: { pos: [170, -230, 160], target: [0, 0, 40], name: '散热' },
  vrm: { pos: [120, -150, 150], target: [20, 0, 0], name: '供电' },
  package: { pos: [70, -110, 70], target: [PCX, 0, 14], name: '封装' },
  section: { pos: [12, -72, 30], target: [PCX + 5, 0, 2], name: '封装剖面' },
  closeup: { pos: [-0.5, -4.7, 3.25], target: [-0.7, 0, 2.7], name: '放大' },
  hbm: { pos: [1.6, -3.4, 3.35], target: [0.9, 0, 2.85], name: 'HBM' },
};

// 标注：g 是挂在哪个爆炸组上（跟着动），p 是 Blender mm，dx/dy 是文字相对锚点的屏幕偏移（px）
export const LABELS = {
  hs: { g: 'hs', p: [60, -20, 35], dx: 70, dy: -40, t: '散热器' },
  tim: { g: 'tim', p: [PCX + 20, -10, 3.3], dx: 90, dy: -10, t: 'TIM 导热材料' },
  die: { g: 'die', p: [PCX, -8, 3.2], dx: -30, dy: -90, t: 'GPU 核心 GH100' },
  hbm: { g: 'die', p: [PCX - 20.3, 12, 3.2], dx: -150, dy: -10, t: 'HBM3e × 6' },
  ipo: { g: 'ipo', p: [PCX - 27, -10, 2.4], dx: -120, dy: 20, t: '硅中介层' },
  sub: { g: 'pkg', p: [PCX - 34, -15, 1.5], dx: -110, dy: 40, t: '封装基板' },
  stiff: { g: 'pkg', p: [PCX + 33, -10, 2.95], dx: 80, dy: -20, t: '加强框' },
  vrm: { g: 'pcb', p: [49, -16, 5], dx: 80, dy: -50, t: 'VRM 约 30 相' },
  pcb: { g: 'pcb', p: [55, -45, -1.2], dx: 60, dy: 40, t: 'SXM 模组 PCB' },
  conn: { g: 'con', p: [PCX + 28, 22, -6.6], dx: 80, dy: 30, t: '板对板连接器' },
  mlcc: { g: 'pcb', p: [43.25, -30, 0.8], dx: 70, dy: 30, t: '陶瓷电容' },
  // 剖面（封装落座）
  s_die: { g: 'die', p: [PCX + 3, -0.01, 3.0], dx: -60, dy: -70, t: 'GPU 核心' },
  s_hbm: { g: 'die', p: [PCX + 20.3, -0.01, 3.0], dx: 60, dy: -70, t: 'HBM3e' },
  s_ipo: { g: 'ipo', p: [PCX - 10, -0.01, 2.38], dx: -90, dy: -40, t: '硅中介层' },
  s_sub: { g: 'pkg', p: [PCX - 20, -0.01, 1.3], dx: -100, dy: 20, t: '封装基板' },
  s_bga: { g: 'pkg', p: [PCX - 12, -0.01, 0.22], dx: -40, dy: 60, t: 'BGA 焊球' },
  s_pcb: { g: 'pcb', p: [PCX + 10, -0.01, -1.2], dx: 80, dy: 50, t: 'PCB' },
  // 放大
  c_hbm: { g: 'die', p: [0.4, -0.01, 3.1], dx: 40, dy: -60, t: 'HBM3e：逻辑 die + 8 层 DRAM' },
  c_tsv: { g: 'die', p: [0.61, -0.01, 2.75], dx: 70, dy: -10, t: 'TSV 硅通孔' },
  c_die: { g: 'die', p: [-1.9, -0.01, 2.9], dx: -20, dy: -80, t: 'GPU 核心（约 0.78 mm 厚）' },
  c_mold: { g: 'die', p: [-0.7, -0.01, 2.9], dx: 10, dy: -110, t: '模封料' },
  c_ub: { g: 'die', p: [-1.35, -0.01, 2.443], dx: -80, dy: 30, t: '微凸点' },
  c_ipo: { g: 'ipo', p: [-0.9, -0.01, 2.38], dx: -60, dy: 60, t: '硅中介层（约 0.1 mm）' },
  c_c4: { g: 'ipo', p: [-0.6, -0.01, 2.29], dx: 30, dy: 70, t: 'C4 凸点' },
  c_sub: { g: 'pkg', p: [0.3, -0.01, 2.0], dx: 80, dy: 60, t: '基板里的铜层' },
};

const EX0 = { hs: 0, tim: 0, pkg: 0, ipo: 0, die: 0, con: 0 };
const EX1 = { hs: 1, tim: 1, pkg: 1, ipo: 1, die: 1, con: 1 };

// 章节：state 决定画面（爆炸、剖面、机位、标注、高亮），html 是右侧讲解，lab 是小实验
export const CHAPTERS = [
  {
    id: 'intro', title: '这是什么',
    state: { ex: EX0, cut: false, view: 'overview', labels: ['hs', 'vrm', 'pcb'], glow: [] },
    html: () => `
<p>这是一块 H200 SXM 模组：一颗 GPU、6 颗显存、一套供电和一个散热器装在一块板上。服务器里 8 块并排插在一块 HGX 主板上一起用。</p>
<table class="kv">
<tr><td>显存</td><td>${SPEC.memGB} GB HBM3e ${tag('pub')}</td></tr>
<tr><td>显存带宽</td><td>${SPEC.bwTBs} TB/s ${tag('pub')}</td></tr>
<tr><td>功耗上限</td><td>最高 ${SPEC.tdpW} W，可配置 ${tag('pub')}</td></tr>
<tr><td>卡间互联</td><td>NVLink ${SPEC.nvlinkGBs} GB/s ${tag('pub')}</td></tr>
</table>
<p>模型按真实尺寸建（单位 mm）。模组外形和供电相数是照公开照片估的 ${tag('est')}，芯片和封装里的层厚按通识量级取 ${tag('inf')}。</p>
<p class="hint">拖动旋转、滚轮缩放、右键平移；点任何零件看它是什么。</p>`,
  },
  {
    id: 'explode', title: '一层层拆开',
    state: { ex: EX1, cut: false, view: 'exploded', labels: ['hs', 'tim', 'hbm', 'die', 'ipo', 'sub', 'vrm'], glow: [] },
    html: () => `
<p>从上往下：</p>
<ol>
<li><b>散热器</b>：铜底 + 热管 + 铝鳍片</li>
<li><b>TIM</b>：一层导热材料</li>
<li><b>封装</b>：GPU 核心和 6 颗 HBM 并排焊在一块硅中介层上，中介层再焊在封装基板上</li>
<li><b>PCB</b>：一圈 VRM 供电，背面两个连接器插到主板</li>
</ol>
<p>下面的“拆开”滑条可以自己拉。</p>`,
  },
  {
    id: 'heat', title: '700 W 怎么散掉',
    state: { ex: { ...EX0, hs: 0.55, tim: 0.3 }, cut: false, view: 'heat', labels: ['hs', 'tim'], glow: ['Heatsink_Pedestal', 'Heatsink_VaporChamber', 'Heatsink_HeatPipes', 'TIM'] },
    html: () => `
<p>热几乎全从 GPU 核心和 HBM 这几块硅片上出来。它们加起来约 ${siliconMM2()} mm²（核心 ${SPEC.dieMM2} + HBM 6 × ${SPEC.hbmMM2}）${tag('est')}，700 W 摊下来每平方毫米约 ${(SPEC.tdpW / siliconMM2()).toFixed(2)} W。一块 1000 W、底板约 200 cm² 的熨斗只有约 0.05 W/mm² ${tag('est')}。</p>
<p>热的路线：硅片 → TIM → 铜凸台 → 均热板摊开 → 热管往上搬 → 鳍片交给风。每一段都有“热阻”，串起来就是芯片比进风热多少。</p>`,
    lab: 'heat',
  },
  {
    id: 'vrm', title: '几百安电流从哪来',
    state: { ex: { ...EX0, hs: 1, tim: 1 }, hide: ['hs', 'tim'], cut: false, view: 'vrm', labels: ['vrm', 'mlcc'], glow: ['VRM_'] },
    html: () => `
<p>GPU 核心工作电压不到 1 V ${tag('inf')}。功率 = 电压 × 电流，700 W 在 0.8 V 下就是约 ${Math.round(vrm(700).amps)} A，一根普通电线根本扛不住。</p>
<p>办法是分成很多“相”：每相一颗电感 + 一个功率级，轮流开关，各自出一部分电流，再在铜平面里汇合。照片拆解里 H100 SXM5 有 29 颗大电流电感各配两个功率级，另有 3 颗各配一个 ${tag('pub')}；模型里放了 30 相 ${tag('mdl')}。</p>`,
    lab: 'vrm',
  },
  {
    id: 'cowos', title: '封装：CoWoS',
    state: { ex: { ...EX0, hs: 1, tim: 1, pkg: 1, ipo: 1, die: 1 }, hide: ['hs', 'tim'], cut: false, view: 'package', labels: ['die', 'hbm', 'ipo', 'sub', 'stiff'], glow: ['Silicon_Interposer', 'GPU_Die', 'HBM3e_'] },
    html: () => `
<p>GPU 核心和显存不是各自封装再焊到 PCB 上，而是先一起焊在一块<b>硅中介层</b>上（Chip on Wafer），整体再焊到<b>封装基板</b>上（on Substrate）${tag('com')}。</p>
<p>中介层本身也是硅片，能用芯片工艺做出微米级的细线，GPU 和 6 颗 HBM 之间几千根线就从这里走；普通 PCB 的线宽是它的几十倍 ${tag('com')}。</p>
<p>基板负责把中介层底下密密麻麻的触点“扇出”成 1 mm 间距的焊球，才能焊到 PCB 上。外圈的加强框防止这块大封装受热翘起来。</p>`,
  },
  {
    id: 'section', title: '剖开封装',
    state: { ex: { ...EX0, hs: 1, tim: 1 }, hide: ['hs', 'tim'], cut: true, view: 'section', labels: ['s_die', 's_hbm', 's_ipo', 's_sub', 's_bga', 's_pcb'], glow: [] },
    html: () => `
<p>沿着中间切一刀（切面正好穿过 GPU 核心和中间两颗 HBM）。从下往上的厚度量级：</p>
<table class="kv">
<tr><td>PCB</td><td>2.4 mm ${tag('mdl')}</td></tr>
<tr><td>BGA 焊球</td><td>约 0.45 mm ${tag('mdl')}</td></tr>
<tr><td>封装基板</td><td>约 1.8 mm ${tag('inf')}</td></tr>
<tr><td>硅中介层</td><td>约 0.1 mm ${tag('inf')}</td></tr>
<tr><td>GPU 核心 / HBM 堆叠</td><td>约 0.78 mm，两者磨到一样高 ${tag('inf')}</td></tr>
</table>
<p>上面几层加起来不到 1 mm，在这个距离下几乎看不出来，下一章放大看。</p>`,
  },
  {
    id: 'closeup', title: '放大到微米',
    state: { ex: { ...EX0, hs: 1, tim: 1 }, hide: ['hs', 'tim'], cut: true, view: 'closeup', labels: ['c_hbm', 'c_tsv', 'c_die', 'c_mold', 'c_ub', 'c_ipo', 'c_c4', 'c_sub'], glow: [] },
    html: () => `
<p>现在画面宽只有约 3 mm（右下角有读数）。左边灰色一整块是 GPU 核心的切面，中间是模封料，右边是一颗 HBM3e。</p>
<p>HBM 是 9 层叠起来的：最下面一层逻辑 die，上面 8 层 DRAM，每层之间一层薄胶 ${tag('com')}。竖着的细铜线是 <b>TSV</b>：打穿每一层的硅通孔，8 层的数据都从这里上下走 ${tag('com')}。</p>
<p>最下面能看到三种连接一层比一层大：微凸点（几十 μm）→ 中介层里的 TSV → C4 凸点（上百 μm）→ 基板铜层。尺寸是模型取的量级 ${tag('mdl')}。</p>`,
  },
  {
    id: 'bw', title: '显存为什么要贴着 GPU',
    state: { ex: { ...EX0, hs: 1, tim: 1 }, hide: ['hs', 'tim'], cut: true, view: 'hbm', labels: ['c_hbm', 'c_tsv', 'c_ub', 'c_ipo'], glow: [] },
    html: () => `
<p>每颗 HBM 有 1024 根数据线，6 颗一共 ${SPEC.busBits} 根 ${tag('pub')}。4.8 TB/s 摊到每根线上是 ${perPinGbps().toFixed(2)} Gb/s ${tag('est')}。</p>
<p>普通显卡的 GDDR 显存走 PCB，一共几百根线，每根跑得很快。HBM 反过来：线多、每根慢一点、距离极短，所以总带宽大、每传 1 bit 花的电也少 ${tag('com')}。</p>
<p>代价是这么多线只能在硅中介层上走。下面的小实验比一比同样 ${SPEC.busBits} 根线在 PCB 上和在中介层上要占多宽。</p>`,
    lab: 'route',
  },
];

// 小实验的默认值和范围
export const LABS = {
  heat: { power: [100, 700, 700], air: [20, 45, 35], r: 0.065, limitC: 90 },
  vrm: { power: [100, 700, 700], volt: [0.65, 1.0, 0.8], phases: [8, 40, 30], perPhaseLimitA: 60 },
  route: { lines: SPEC.busBits, pcbUM: 100, ipoUM: 2, pkgMM: 68 },
};
