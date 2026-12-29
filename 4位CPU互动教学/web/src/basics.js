// 第一段“基础”：第 1～11 课。一课只加一个新东西，每课一张能动手的图。
// 每课 = { key, title, one 一句话结论, init() 初始状态, view(s) 画面（HTML 字符串）, on(k, s) 点了什么, tries 动手清单, body 讲解, place 装在机器的哪里 }
// 全程只用一道题：3 + 1 = 4。文案里提到别的课写 {{key}}，由 lesson.js 换成课号。
import { C, T, R, L, wire, dot, svg, lamp, bitKey, bitBox, btn, rowOf, pick, stepper } from './draw.js';
import { bits, hex, controlSignals, splitFields, assembleLine, disassemble, fullAdder, MNEMONIC, OPCODES } from './core.js';
import { board, SRC } from './board.js';
import { OP_CN, meaning } from './teach.js';

const flip = (s, k) => { s[k] = s[k] ? 0 : 1; };
const step = (k, s, key, lo = 0, hi = 15) => { if (k === `${key}+`) s[key] = Math.min(hi, s[key] + 1); if (k === `${key}-`) s[key] = Math.max(lo, s[key] - 1); };
const setNum = (k, s) => { const [n, v] = k.split('='); if (v !== undefined) s[n] = Number.isNaN(+v) ? v : +v; };
const table = (heads, rows, cur = -1) => `<div class="tw"><table><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr>${
  rows.map((r, i) => `<tr${i === cur ? ' class="cur"' : ''}>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const bitOf = (v, i) => (v >> i) & 1;

// ─── 1 ───
const wire1 = {
  key: 'wire', title: '一根线：有电是 1，没电是 0',
  one: '一根线只有两种状态。有电记作 <b>1</b>，没电记作 <b>0</b>。',
  init: () => ({ a: 0, n: 0 }),
  on(k, s) { if (k === 'a') { flip(s, 'a'); s.n++; } },
  view(s) {
    const c = s.a;
    let o = wire([[60, 70], [60, 40], [150, 40]], 1) + wire([[230, 40], [330, 40], [330, 85]], c) + wire([[330, 115], [330, 160], [60, 160], [60, 110]], c);
    o += R(40, 70, 40, 40, { f: '#495057' }) + T(60, 90, '电池', { z: 13, f: '#fff', b: 1 });
    o += `<g class="tap" data-k="a" role="button" tabindex="0" aria-label="开关，现在${c ? '合上' : '断开'}">${R(134, 4, 112, 72, { f: '#fff', s: '#8a949e' })}${
      dot(155, 40, C.on)}${dot(225, 40, c ? C.on : C.off)}${L(c ? [[155, 40], [225, 40]] : [[155, 40], [216, 14]], { s: '#343a40', w: 6 })}${T(190, 63, c ? '开关：合上' : '开关：断开', { z: 13 })}</g>`;
    o += lamp(330, 100, c, 18) + T(196, 108, c, { z: 54, b: 1, m: 1, f: c ? C.on : C.muted }) + T(196, 143, c ? '有电 = 1' : '没电 = 0', { z: 14, f: C.muted });
    return svg(176, o, '电池、开关和灯') + rowOf('', btn('a', c ? '断开开关' : '合上开关', false, 'big'));
  },
  tries: [['合上开关，灯亮，线上是 1', (s) => s.a === 1], ['再断开，线上是 0', (s) => s.n >= 2 && s.a === 0]],
  body: `<h3>为什么只用两种</h3><p>“有电”和“没电”差得很远，电路不会认错。要是分成十档，稍微有点干扰就读错了。</p>
<h3>芯片里的开关</h3><p>这里的开关要用手拨。芯片里的开关叫<b>晶体管</b>，它由<b>另一根线上的电</b>来拨。所以一个开关的输出，可以去拨下一个开关。CPU 就是几千到几百亿个这样的开关连在一起。</p>
<h3>这门课要做到什么</h3><p>从这一根线开始，一课加一个零件，最后让机器自己算出 <b>3 + 1</b>，再把 <b>4</b> 打到屏幕上。</p>`,
};

// ─── 2 ───
const four = {
  key: 'bits', title: '四根线：凑成一个数',
  one: '四根线分别代表 <b>8、4、2、1</b>。哪根有电就加上哪个数。',
  init: () => ({ v: 0, seen: {} }),
  on(k, s) { if (k[0] === 'b') s.v ^= 1 << +k[1]; if (k.startsWith('v=')) s.v = +k.slice(2); s.seen[s.v] = 1; },
  view(s) {
    let o = '';
    [3, 2, 1, 0].forEach((i, j) => {
      const x = 62 + j * 92, v = bitOf(s.v, i);
      o += T(x, 18, `代表 ${1 << i}`, { z: 15, b: 1, f: v ? C.on : C.muted }) + bitKey(x, 58, v, `b${i}`, `代表 ${1 << i} 的线`, 62) + wire([[x, 80], [x, 112]], v, { arrow: 1 })
        + T(x, 132, v ? 1 << i : 0, { z: 24, b: 1, f: v ? C.on : C.off }) + (j < 3 ? T(x + 46, 132, '+', { z: 18, f: C.muted }) : '');
    });
    o += T(200, 176, `= ${s.v}`, { z: 36, b: 1 });
    return svg(200, o, '四根线凑成一个数') + rowOf('直接看', btn('v=3', '3', s.v === 3), btn('v=1', '1', s.v === 1), btn('v=4', '4', s.v === 4), btn('v=15', '15', s.v === 15));
  },
  tries: [['点方块（3D 里是开关），凑出 3（0011）', (s) => s.v === 3], ['凑出 1（0001）', (s) => s.v === 1], ['四根全开，看最大是几', (s) => s.v === 15]],
  body: `<h3>和平时的数一样，只是满二进一</h3><p>平时的数，从右往左是个位、十位、百位，每一位大十倍。这里每一位大<b>两倍</b>：1、2、4、8。这种写法叫<b>二进制</b>。</p>
<h3>四根线最多到 15</h3><p>全开是 8 + 4 + 2 + 1 = 15。所以这台机器里的数都在 <b>0～15</b> 之间。“4 位 CPU”的“4 位”，说的就是这四根线。</p>
<p>记住今天的两个数：<b>3 是 0011，1 是 0001</b>。后面每一课都用它们。</p>`,
};

// ─── 3 ───
const gates = {
  key: 'gate', title: '门：用开关做判断',
  one: '几个开关换种接法，就能做判断。这样的小电路叫<b>门</b>，今天认识三种。',
  init: () => ({ a: 0, b: 0, seen: {} }),
  on(k, s) { if (k === 'a' || k === 'b') flip(s, k); s.seen[`${s.a}${s.b}`] = 1; },
  view(s) {
    const { a, b } = s, sw = (x, y, v, n) => dot(x, y, '#495057') + dot(x + 40, y, '#495057') + L(v ? [[x, y], [x + 40, y]] : [[x, y], [x + 34, y - 15]], { s: '#343a40', w: 5 }) + T(x + 20, y + 13, n, { z: 12, b: 1 });
    let o = '';
    const row = (y, name, say, on, g) => { o += R(4, y, 392, 92, { f: on ? '#fffaf0' : '#fff', s: on ? C.done : '#dee2e6' }) + T(14, y + 17, name, { a: 'start', z: 15, b: 1 }) + T(386, y + 17, say, { a: 'end', z: 13, f: C.muted }) + g(y + 58) + lamp(362, y + 58, on, 14); };
    row(4, '与', '两个都是 1，才亮', a & b, (y) => wire([[24, y], [90, y]], 1) + wire([[130, y], [190, y]], a) + wire([[230, y], [346, y]], a & b) + sw(90, y, a, 'A') + sw(190, y, b, 'B'));
    row(104, '或', '有一个是 1，就亮', a | b, (y) => wire([[24, y], [100, y], [100, y - 14], [150, y - 14]], 1) + wire([[100, y], [100, y + 16], [150, y + 16]], 1)
      + wire([[190, y - 14], [250, y - 14], [250, y]], a) + wire([[190, y + 16], [250, y + 16], [250, y]], b) + wire([[250, y], [346, y]], a | b)
      + dot(150, y - 14, '#495057') + dot(190, y - 14, '#495057') + L(a ? [[150, y - 14], [190, y - 14]] : [[150, y - 14], [184, y - 26]], { s: '#343a40', w: 5 }) + T(138, y - 22, 'A', { z: 12, b: 1 })
      + dot(150, y + 16, '#495057') + dot(190, y + 16, '#495057') + L(b ? [[150, y + 16], [190, y + 16]] : [[150, y + 16], [184, y + 4]], { s: '#343a40', w: 5 }) + T(138, y + 25, 'B', { z: 12, b: 1 }));
    // 楼梯灯接法：A 选上线或下线，B 从上线或下线取
    row(204, '异或', '两个不一样，才亮', a ^ b, (y) => { const u = y - 14, d = y + 16; return wire([[24, y], [100, y]], 1) + wire([[140, u], [220, u]], a) + wire([[140, d], [220, d]], !a) + wire([[260, y], [346, y]], a ^ b)
      + [[100, y], [140, u], [140, d], [220, u], [220, d], [260, y]].map(([x, yy]) => dot(x, yy, '#495057')).join('') + L([[100, y], [140, a ? u : d]], { s: '#343a40', w: 5 }) + L([[260, y], [220, b ? d : u]], { s: '#343a40', w: 5 }) + T(112, y + 20, 'A', { z: 12, b: 1 }) + T(250, y + 20, 'B', { z: 12, b: 1 }); });
    return rowOf('', btn('a', `A = ${a}`, a, 'big'), btn('b', `B = ${b}`, b, 'big')) + svg(300, o, '与、或、异或三种接法')
      + table(['A', 'B', '与', '或', '异或'], [[0, 0, 0, 0, 0], [0, 1, 0, 1, 1], [1, 0, 0, 1, 1], [1, 1, 1, 1, 0]], a * 2 + b);
  },
  tries: [['只开 A：“或”和“异或”亮', (s) => s.a && !s.b], ['两个都开：“与”亮，“异或”灭', (s) => s.a && s.b], ['四种组合都试一遍', (s) => Object.keys(s.seen).length >= 4 || (Object.keys(s.seen).length === 3 && !s.seen['00'])]],
  body: `<h3>三种接法，你都见过</h3><p><b>与</b>：两个开关接成一串，少合一个电就过不去。</p><p><b>或</b>：两个开关并排，走哪边都行。</p><p><b>异或</b>：就是楼梯灯。楼上楼下各一个开关，拨任何一个，灯都会变。</p>
<h3>异或还有个用处</h3><p>把 B 固定成 1，输出就总和 A <b>相反</b>；把 B 固定成 0，输出就和 A 一样。所以异或能当“要不要翻过来”的开关，{{sub}}会用到。</p>`,
};

// ─── 4 ───
const half = {
  key: 'half', title: '一位加法：两个门就够',
  one: '1 + 1 = 2，二进制写成 <b>10</b>：本位写 0，向左进 1。本位用<b>异或</b>，进位用<b>与</b>。',
  init: () => ({ a: 1, b: 0 }),
  on(k, s) { if (k === 'a' || k === 'b') flip(s, k); },
  view(s) {
    const { a, b } = s, x = a ^ b, c = a & b;
    let o = T(40, 26, 'A', { b: 1 }) + bitKey(40, 62, a, 'a', 'A') + T(40, 126, 'B', { b: 1 }) + bitKey(40, 162, b, 'b', 'B');
    o += wire([[64, 162], [100, 162], [100, 184], [160, 184]], b) + wire([[100, 162], [100, 84], [160, 84]], b) + wire([[64, 62], [160, 62]], a) + wire([[124, 62], [124, 162], [160, 162]], a) + dot(100, 162, b ? C.on : C.off) + dot(124, 62, a ? C.on : C.off);
    const g = (y, n, say, on) => R(160, y - 30, 92, 60, { s: on ? C.on : '#8a949e', sw: 2 }) + T(206, y - 9, n, { z: 17, b: 1 }) + T(206, y + 13, say, { z: 12, f: C.muted });
    o += g(73, '异或', '不一样才是 1', x) + g(173, '与', '都是 1 才是 1', c) + wire([[252, 73], [306, 73]], x, { arrow: 1 }) + wire([[252, 173], [306, 173]], c, { arrow: 1 });
    o += bitBox(332, 73, x, { w: 46, h: 42 }) + T(332, 40, '本位', { b: 1 }) + bitBox(332, 173, c, { w: 46, h: 42 }) + T(332, 140, '进位', { b: 1 });
    o += T(200, 232, `${a} + ${b} = ${a + b}，写成 ${c}${x}`, { z: 21, b: 1, f: C.on });
    return svg(252, o, '用异或门和与门做一位加法');
  },
  tries: [['点 A、B 的方块或开关，看 1 + 0', (s) => s.a + s.b === 1], ['两个都变成 1，看进位出来', (s) => s.a && s.b]],
  body: `<h3>怎么想到的</h3><p>把一位加法的四种情况全列出来：</p>${table(['A + B', '进位', '本位'], [['0 + 0', 0, 0], ['0 + 1', 0, 1], ['1 + 0', 0, 1], ['1 + 1', 1, 0]])}
<p>“本位”那一列和异或的表一模一样，“进位”那一列和与的表一模一样。所以接上这两个门，<b>电一通，答案就在那里了</b>。机器没有在“想”，加法就是接线接出来的。</p>`,
};

// ─── 5 ───
const adder = {
  key: 'add', title: '四位加法：进位往左传',
  one: '四个一位加法排成一排，右边的进位交给左边，就能算 <b>3 + 1</b>。',
  init: () => ({ a: 3, b: 1, k: 0 }),
  on(k, s) {
    if (k === 'next') s.k = Math.min(4, s.k + 1); if (k === 'zero') s.k = 0;
    if (/^[ab]\d$/.test(k)) { s[k[0]] ^= 1 << +k[1]; s.k = 0; }
  },
  view(s) {
    let o = T(24, 44, `A=${s.a}`, { b: 1, z: 15 }) + T(24, 92, `B=${s.b}`, { b: 1, z: 15 }) + T(24, 212, '结果', { b: 1, z: 15 }), c = 0, r = 0, say = '从最右边一列开始。每一列都是：数一数有几个 1。';
    const cs = [0], ss = [];
    for (let i = 0; i < 4; i++) { const [q, n] = fullAdder(bitOf(s.a, i), bitOf(s.b, i), c); ss.push(q); cs.push(n); c = n; r += q << i; }
    for (let i = 0; i < 4; i++) {
      const x = 352 - i * 84, done = i < s.k, hot = i === s.k - 1, a = bitOf(s.a, i), b = bitOf(s.b, i), n = a + b + cs[i];
      if (hot) o += R(x - 38, 4, 76, 236, { f: '#fff6ec', r: 8 });
      o += T(x, 14, 1 << i, { z: 13, f: C.muted }) + bitKey(x, 46, a, `a${i}`, `A 的 ${1 << i} 位`, 44) + bitKey(x, 94, b, `b${i}`, `B 的 ${1 << i} 位`, 44);
      o += R(x - 27, 128, 54, 48, { s: hot ? C.on : '#8a949e', sw: hot ? 3 : 1.5 }) + T(x, 143, done ? `${n} 个 1` : '加法', { z: 13, b: 1, f: done ? C.ink : C.muted }) + T(x, 163, done ? `写成 ${cs[i + 1]}${ss[i]}` : '？', { z: 13, f: done ? C.on : C.muted });
      o += wire([[x, 116], [x, 127]], 0) + wire([[x, 176], [x, 193]], done && ss[i]) + bitBox(x, 212, done ? ss[i] : '', { w: 40, h: 36 });
      if (i < 4) { const p = done && cs[i + 1]; o += wire(i < 3 ? [[x - 27, 152], [x - 55, 152]] : [[x - 27, 152], [x - 48, 152]], p, { arrow: 1 }) + (done ? T(x - 42, 138, cs[i + 1], { z: 15, b: 1, f: p ? C.on : C.muted }) : ''); }
      if (hot) say = `第 ${i + 1} 列：上面 ${a}，下面 ${b}，右边传来 ${cs[i]}，一共 ${n} 个 1。本位写 ${ss[i]}，向左进 ${cs[i + 1]}。`;
    }
    if (s.k === 4) say = `算完了：${s.a} + ${s.b} = ${r}。${cs[4] ? `正确答案是 ${s.a + s.b}，四根线装不下，最左边的进位丢掉了。` : ''}`;
    return svg(246, o, '四位加法器') + `<p class="say">${say}</p>` + rowOf('', btn('next', s.k < 4 ? '算下一列' : '算完了', false, 'big main'), btn('zero', '从头算', false, 'big'));
  },
  tries: [['连点“算下一列”，把 3 + 1 算到底', (s) => s.k === 4 && s.a === 3 && s.b === 1], ['改成 15 + 1 再算，看哪里装不下', (s) => s.k === 4 && s.a + s.b > 15]],
  body: `<h3>就是小学的竖式</h3><p>从右往左，满二进一。因为要加上右边传来的进位，每一列要数<b>三个</b>位置里有几个 1。这样的一格叫<b>全加器</b>，四格连起来叫<b>加法器</b>。</p>
<h3>这里分了四下，真机器是一口气</h3><p>线一接上电，进位自己就从右传到左，不用等人点。只是传过去要一点点时间，这件事到{{clock}}会用上。</p>
<h3>装不下就丢掉</h3><p>15 + 1 应该是 16，要五根线。这里只有四根，结果变成 0。这叫<b>溢出</b>，就像里程表从 9999 跳回 0000。</p>`,
  place: 'calc',
};

// ─── 6 ───
const subtract = {
  key: 'sub', title: '减法：倒着走，等于往前绕一圈',
  one: '四根线只有 16 个数，走到头会绕回来。所以 <b>−1</b> 和 <b>+15</b> 停在同一格，加法器就能做减法。',
  init: () => ({ a: 3, b: 1, seen: {} }),
  on(k, s) { step(k, s, 'a'); step(k, s, 'b'); s.seen[`${s.a},${s.b}`] = 1; },
  view(s) {
    const { a, b } = s, cx = 200, cy = 142, r = 112, p = (n, q) => { const t = (n / 16) * 2 * Math.PI - Math.PI / 2; return [cx + q * Math.cos(t), cy + q * Math.sin(t)]; };
    const res = (a - b) & 15, arc = (q, n, dir, col) => { const pts = []; for (let i = 0; i <= n * 6; i++) pts.push(p(a + (dir * i) / 6, q).map((v) => +v.toFixed(1))); return n ? L(pts, { s: col, w: 5, arrow: 1 }) : ''; };
    let o = '';
    for (let n = 0; n < 16; n++) { const [x, y] = p(n, r), hit = n === res, st = n === a; o += `<circle cx="${x}" cy="${y}" r="17" fill="${hit ? C.on : st ? '#343a40' : '#fff'}" stroke="#adb5bd"/>` + T(x, y + 1, n, { z: 14, b: hit || st, f: hit || st ? '#fff' : C.ink }); }
    o += arc(84, b, -1, C.D) + arc(66, (16 - b) % 16, 1, C.A);
    o += T(cx, cy - 26, `${a} − ${b} = ${res}`, { z: 17, b: 1 }) + T(cx, cy + 2, `蓝：倒退 ${b} 格`, { z: 13, f: C.D, b: 1 }) + T(cx, cy + 24, `绿：前进 ${(16 - b) % 16} 格`, { z: 13, f: C.A, b: 1 });
    const nb = b ^ 15, y0 = 282;
    o += R(8, y0, 384, 98, { f: '#f8f9fa' }) + T(18, y0 + 16, `“前进 ${(16 - b) % 16} 格”这个数，从 ${b} 变出来：`, { a: 'start', z: 13, b: 1 });
    [[`${b}`, b], ['每位翻过来', nb], ['再加 1', (nb + 1) & 15]].forEach(([n, v], i) => { const x = 66 + i * 134; o += T(x, y0 + 40, n, { z: 13, f: C.muted }) + T(x, y0 + 62, bits(v), { z: 22, m: 1, b: 1, f: i === 2 ? C.A : C.ink }) + T(x, y0 + 84, `= ${v}`, { z: 13 }) + (i < 2 ? L([[x + 42, y0 + 62], [x + 88, y0 + 62]], { s: C.muted, w: 2, arrow: 1 }) : ''); });
    return svg(384, o, '十六格的圆圈，倒退和前进停在同一格') + `<div class="two">${stepper('a', 'A', a)}${stepper('b', 'B', b)}</div>`;
  },
  tries: [['看 3 − 1：两条路都停在 2', () => true], ['把 B 加到 5，看 3 − 5 停在哪', (s) => s.a === 3 && s.b === 5]],
  body: `<h3>为什么要绕这个弯</h3><p>为了省零件。已经有加法器了，把 B 变个样再送进去，就不用另做一个减法器。</p>
<h3>机器里怎么变</h3><p>“每位翻过来”用{{gate}}的<b>异或</b>：四根线各过一个异或门，另一只脚都接到一根叫<b>“减法”</b>的线上。“再加 1”就把同一根线接到最右边那一列的进位口。</p>
<p>于是<b>一根线</b>就能换功能：它是 0，做加法；它是 1，做减法。用一根线去指挥别的电路，这根线就叫<b>控制线</b>。</p>
<h3>没有负数</h3><p>3 − 5 停在 14。机器不会报错，它只会存下 14。</p>`,
  place: 'calc',
};

// ─── 7 ───
const fork = {
  key: 'mux', title: '岔路口：一根线决定谁通过',
  one: '两个数同时送到路口，由一根<b>控制线</b>决定放哪一个过去。',
  init: () => ({ s: 0, n: 0 }),
  on(k, s) { if (k === 's') { flip(s, 's'); s.n++; } if (k.startsWith('s=')) { s.s = +k.slice(2); s.n++; } },
  view(s) {
    const q = s.s, v = q ? 4 : 3;
    let o = `<polygon points="150,24 260,64 260,136 150,176" fill="#fff" stroke="#8a949e" stroke-width="2"/>`;
    o += R(6, 40, 92, 40, { s: C.A }) + T(52, 53, '指令里的数字', { z: 12, f: C.muted }) + T(52, 69, 3, { z: 18, b: 1 }) + R(6, 120, 92, 40, { s: C.D }) + T(52, 133, '计算结果', { z: 12, f: C.muted }) + T(52, 149, 4, { z: 18, b: 1 });
    o += wire([[98, 60], [160, 60]], !q) + wire([[98, 140], [160, 140]], q) + L([[164, q ? 140 : 60], [250, 100]], { s: C.on, w: 9 }) + L([[164, q ? 60 : 140], [186, q ? 70 : 130]], { s: C.off, w: 4 });
    o += wire([[260, 100], [318, 100]], 1, { arrow: 1 }) + R(324, 76, 68, 48, { s: C.on, sw: 2.5 }) + T(358, 101, v, { z: 26, b: 1 }) + T(358, 64, '通过的是', { z: 12, f: C.muted }) + T(212, 32, '岔路口', { a: 'start', z: 14, b: 1 });
    o += L([[206, 206], [206, 160]], { s: q ? C.on : C.off, w: 3, dash: '5 4', arrow: 1 }) + bitKey(206, 228, q, 's', '控制线') + T(238, 228, '控制线（点我）', { a: 'start', z: 13, f: C.muted });
    return svg(254, o, '岔路口，控制线选一路通过') + rowOf('控制线', btn('s=0', '0：放数字', !q), btn('s=1', '1：放计算结果', !!q));
  },
  tries: [['把控制线拨到 1，让 4 通过', (s) => s.n && s.s === 1], ['再拨回 0，让 3 通过', (s) => s.n > 1 && s.s === 0]],
  body: `<h3>没通过的那个去哪了</h3><p>哪也没去，它还在路口等着，只是没人用。CPU 里很多零件一直在算，<b>控制线只决定听谁的</b>。这一点想通了，后面的图就好懂一大半。</p>
<h3>里面也是门</h3><p>每一根数据线用两个“与”把关：控制线是 0 时只放上面的，是 1 时只放下面的，最后用一个“或”合到一起。专业名字叫<b>选择器</b>（MUX）。</p>
<h3>机器里它管什么</h3><p>要存进盒子的数，有时来自计算器，有时直接写在指令里。这两路就在这里二选一。</p>`,
  place: 'fork',
};

// ─── 8 ───
const store = {
  key: 'clock', title: '盒子：咔哒一下才存进去',
  one: '盒子平时不理外面的变化。<b>盖子开着</b>，而且时钟<b>咔哒</b>一下，才把新数存进去。',
  init: () => ({ x: 3, we: 0, q: 0, log: [{ x: 3, we: 0, q: 0, c: 0 }], n: 0, miss: 0, got: 0, held: 0 }),
  on(k, s) {
    const x0 = s.x; step(k, s, 'x'); if (k === 'we') flip(s, 'we');
    if (x0 !== s.x && s.got && s.q !== s.x) s.held = 1;
    if (k === 'clk') { s.n++; if (s.we) { s.q = s.x; s.got = 1; } else if (s.q !== s.x) s.miss = 1; }
    s.log.push({ x: s.x, we: s.we, q: s.q, c: k === 'clk' ? 1 : 0 }); if (s.log.length > 14) s.log.shift();
  },
  view(s) {
    let o = R(8, 40, 84, 54, { s: C.D }) + T(50, 54, '外面来的数', { z: 12, f: C.muted }) + T(50, 76, s.x, { z: 22, b: 1 });
    o += wire([[92, 67], [166, 67]], 1) + wire([[166, 67], [244, 67]], s.we, { arrow: 1 }) + (s.we ? L([[166, 40], [186, 12]], { s: C.ok, w: 8 }) : L([[166, 40], [166, 94]], { s: '#495057', w: 8 })) + T(166, 110, s.we ? '盖子：开' : '盖子：关', { z: 14, b: 1, f: s.we ? C.ok : C.ink });
    o += R(252, 26, 100, 82, { f: '#fbfcfd', s: '#343a40', sw: 3 }) + T(302, 42, '盒子里', { z: 13, f: C.muted }) + T(302, 76, s.q, { z: 34, b: 1, f: C.on });
    // 时序图
    const x0 = 66, dx = 23.5, n = s.log.length, y = [158, 194, 230, 262];
    o += R(4, 132, 392, 150, { f: '#f8f9fa' });
    ['时钟', '盖子', '外面', '盒子里'].forEach((t, i) => { o += T(12, y[i], t, { a: 'start', z: 13, b: 1 }); });
    const ck = [], we = [];
    s.log.forEach((e, i) => {
      const x = x0 + i * dx;
      ck.push([x, y[0] + 9]); if (e.c) { ck.push([x + 4, y[0] + 9], [x + 4, y[0] - 9], [x + 14, y[0] - 9], [x + 14, y[0] + 9]); o += L([[x + 4, 140], [x + 4, 274]], { s: e.we ? '#ffc9a3' : '#dee2e6', w: 1.5, dash: '3 3' }); }
      ck.push([x + dx, y[0] + 9]); we.push([x, y[1] + (e.we ? -8 : 8)], [x + dx, y[1] + (e.we ? -8 : 8)]);
      o += T(x + dx / 2 + 1, y[2], e.x, { z: 13, m: 1 }) + T(x + dx / 2 + 1, y[3], e.q, { z: 13, m: 1, b: 1, f: i && s.log[i - 1].q !== e.q ? C.on : C.ink });
    });
    o += L(ck, { s: '#343a40', w: 2 }) + L(we, { s: C.ok, w: 2 });
    return svg(286, o, '一个带盖子的盒子，和它的时序图') + stepper('x', '外面来的数', s.x) + rowOf('', btn('we', s.we ? '盖上盖子' : '打开盖子', s.we, 'big'), btn('clk', '咔哒（时钟）', false, 'big main'));
  },
  tries: [['盖着盖子点“咔哒”：盒子不变', (s) => s.miss], ['打开盖子，再“咔哒”：3 存进去了', (s) => s.got], ['存好以后改外面的数：盒子还是旧的', (s) => s.held]],
  body: `<h3>为什么需要盒子</h3><p>加法器没有记性：输入一变，结果马上跟着变。想把 4 留下来以后用，就得有个地方<b>存住</b>它。这种盒子叫<b>寄存器</b>。</p>
<h3>为什么要等“咔哒”</h3><p>进位传过去要时间，刚开始那一小会儿结果是乱的。等大家都算稳了，再<b>一起存</b>，就不会存到半成品。“咔哒”是<b>时钟</b>从 0 跳到 1 的那一瞬间，手机芯片每秒要跳几十亿次。</p>
<h3>下面那张是时序图</h3><p>横着是先后顺序。看“盒子里”那一行：只有时钟跳上去、同时盖子开着的那一刻，它才会变。</p>`,
  place: 'boxes',
};

// ─── 9 ───
const REG9 = [0, 3, 1, 0, 7, 12, 5, 9];
const address = {
  key: 'addr', regs: REG9, title: '编号：三根线点名八个盒子',
  one: '机器有 8 个盒子。用三根线写出<b>编号</b>，就能点到其中一个。',
  init: () => ({ A: 0, B: 0 }),
  on(k, s) { if (/^[AB]\d$/.test(k)) s[k[0]] ^= 1 << +k[1]; },
  view(s) {
    let o = '';
    const X = (i) => 27 + i * 49.4, pin = (n, y, col, name) => { o += T(8, y, name, { a: 'start', z: 15, b: 1, f: col }) + T(8, y + 17, '编号', { a: 'start', z: 12, f: C.muted }); [2, 1, 0].forEach((i, j) => { o += bitKey(78 + j * 52, y + 6, bitOf(s[n], i), `${n}${i}`, `${name}编号的 ${1 << i} 位`, 44, col); }); o += T(222, y + 6, `= ${s[n]} 号`, { a: 'start', z: 17, b: 1, f: col }); };
    ['4', '2', '1'].forEach((t, j) => { o += T(78 + j * 52, 9, t, { z: 12, f: C.muted }); });
    pin('A', 36, C.A, '数1');
    o += L([[290, 42], [386, 42], [386, 78], [X(s.A), 78], [X(s.A), 100]], { s: C.A, arrow: 1 });
    REG9.forEach((v, i) => { const a = i === s.A, b = i === s.B; o += R(X(i) - 22, 104, 44, 54, { s: a ? C.A : b ? C.B : '#adb5bd', sw: a || b ? 3 : 1.5, f: a ? '#ebfbee' : b ? '#f3f0ff' : '#fff' }) + T(X(i), 118, `R${i}`, { z: 12, f: C.muted }) + T(X(i), 141, v, { z: 20, b: 1 }); });
    o += L([[290, 218], [386, 218], [386, 182], [X(s.B), 182], [X(s.B), 162]], { s: C.B, arrow: 1 });
    pin('B', 212, C.B, '数2');
    o += R(8, 250, 384, 40, { f: '#f8f9fa' }) + T(200, 271, `拿出来：数1 = ${REG9[s.A]}，数2 = ${REG9[s.B]}`, { z: 18, b: 1 });
    return svg(294, o, '用编号点名八个盒子');
  },
  tries: [['让数1 点到 1 号（001），拿出 3', (s) => s.A === 1], ['让数2 点到 2 号（010），拿出 1', (s) => s.B === 2]],
  body: `<h3>为什么是三根线</h3><p>三根线有 8 种组合，000～111，正好一个组合对一个盒子。盒子名字写成 <b>R0～R7</b>。编号也叫<b>地址</b>。</p>
<h3>编号和里面的数是两回事</h3><p>“R1”是盒子的名字，“3”是盒子里装的数。后面看到 <code>R1 + R2</code>，意思是“<b>1 号盒子里的数</b>加<b>2 号盒子里的数</b>”。</p>
<h3>看可以随时看，存只能等咔哒</h3><p>同一时刻可以看两个盒子，正好给计算器两个数。存的时候，也用一组编号说明存进哪一个。</p>`,
  place: 'boxes',
};

// ─── 10 ───
const PRE = [{ data: 3, src: 0, D: 1 }, { data: 1, src: 0, D: 2 }, { A: 1, B: 2, op: 'ADD', src: 1, D: 3 }];
const bench = {
  key: 'hand', title: '亲手开一次机器：算 3 + 1',
  one: '零件齐了。你来当指挥：<b>拨好开关，咔哒一下</b>，重复三趟，R3 里就是 4。',
  init: () => ({ regs: Array(8).fill(0), A: 0, B: 0, D: 0, data: 0, op: 'ADD', src: 0, we: 0, log: [], wrote: false }),
  on(k, s) {
    s.wrote = false;
    if (k === 'reset') Object.assign(s, this.init());
    else if (k === 'clk') {
      if (s.we) { s.last = this.now(s); s.regs[s.D] = s.last.w; s.wrote = true; s.log.push(s.src ? `R${s.D} ← R${s.A} ${s.op === 'ADD' ? '+' : '−'} R${s.B} = ${s.regs[s.D]}` : `R${s.D} ← 数字 ${s.data}`); if (s.log.length > 6) s.log.shift(); return 'clk'; }
    } else if (k.startsWith('pre')) Object.assign(s, PRE[+k[3]], { we: 1 });
    else { setNum(k, s); step(k, s, 'data'); }
  },
  now(s) { const a = s.regs[s.A], b = s.regs[s.B], r = (s.op === 'ADD' ? a + b : a - b) & 15; return { a, b, r, w: s.src ? r : s.data }; },
  board(s) {
    const n = s.wrote ? s.last : this.now(s);   // 刚存完时画面还停在存之前算的那一组数
    return board({ hand: true, ph: 9, regs: s.regs, A: s.A, B: s.B, D: s.D, data: s.data, ...n, sign: s.op === 'ADD' ? '+' : '−', op: s.op === 'ADD' ? '加' : '减', rss: s.src, we: s.we, dwe: 0, wrote: s.wrote, use: { A: s.src, B: s.src, alu: s.src, data: !s.src, D: s.we } });
  },
  view(s) {
    const o8 = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i, i]), step3 = s.regs[1] !== 3 ? 0 : s.regs[2] !== 1 ? 1 : 2;
    return this.board(s).svg + rowOf('替我拨好', ...['① 3 放进 R1', '② 1 放进 R2', '③ 加起来放 R3'].map((t, i) => btn(`pre${i}`, t, false, i === step3 && s.regs[3] !== 4 ? 'hint' : '')))
      + rowOf('', btn('clk', '咔哒（存进去）', false, 'big main'), btn('reset', '清空重来', false, 'big'))
      + `<div class="panelbox">${pick('src', '岔路口', [[0, '放数字'], [1, '放计算结果']], s.src)}${s.src ? pick('A', '数1 几号', o8, s.A) + pick('B', '数2 几号', o8, s.B) + pick('op', '计算器', [['ADD', '加'], ['SUB', '减']], s.op) : stepper('data', '数字', s.data)}${pick('D', '存到几号', o8, s.D)}${pick('we', '盖子', [[1, '开'], [0, '关']], s.we)}</div>`
      + (s.log.length ? `<p class="say">做过的事：<br>${s.log.map((t, i) => `${i + 1}. ${t}`).join('<br>')}</p>` : '');
  },
  tries: [['第一趟：把 3 存进 R1', (s) => s.regs[1] === 3], ['第二趟：把 1 存进 R2', (s) => s.regs[1] === 3 && s.regs[2] === 1], ['第三趟：R1 + R2 存进 R3，得到 4', (s) => s.regs[1] === 3 && s.regs[2] === 1 && s.regs[3] === 4]],
  body: `<h3>不知道怎么拨</h3><p>点橙色框的“替我拨好”，看看哪些开关变了，再点“咔哒”。做完一遍，清空，自己拨一次。</p>
<h3>你刚才到底做了什么</h3><p>每一趟，你都在回答同样几个问题：</p>
<ul><li>数从哪几个盒子拿？</li><li>计算器做加还是减？</li><li>岔路口放哪一路？</li><li>盖子开不开？存进几号？</li></ul>
<p>三趟拨了三组开关。<b>把这些答案提前写成一行一行，让机器自己照着拨，就是程序。</b>每一行就是一条<b>指令</b>，下一课就写它。</p>`,
};

// ─── 11 ───
const ROWS = [['第一趟', 'LD $1, 3'], ['第二趟', 'LD $2, 1'], ['第三趟', 'ADD $3, $1, $2']];
const instr = {
  key: 'instr', title: '指令：把开关位置写成一行 0 和 1',
  one: '一条指令是 16 个 0/1，分四段：<b>做什么、存到几号、数1 几号、数2 几号</b>。',
  init: () => ({ code: assembleLine('LD $1, 3'), seen: {} }),
  on(k, s) { if (/^r\d$/.test(k)) { s.code = assembleLine(ROWS[+k[1]][1]); s.seen[k] = 1; } if (/^i\d+$/.test(k)) { s.code ^= 1 << +k.slice(1); } if (k.startsWith('op=')) s.code = (s.code & 0xfff) | (+k.slice(3) << 12); },
  view(s) {
    const f = splitFields(s.code), c = controlSignals(f.opcode), name = MNEMONIC[f.opcode];
    const seg = [['做什么', C.op, 12], ['存到几号', C.D, 8], ['数1 几号', C.A, 4], ['数2 几号/数字', C.B, 0]];
    let o = '';
    seg.forEach(([t, col, sh], j) => {
      const x0 = 6 + j * 98;
      o += T(x0 + 46, 11, t, { z: 13, b: 1, f: col });
      for (let i = 0; i < 4; i++) { const b = sh + 3 - i, v = bitOf(s.code, b), dead = b === 11 || b === 7; o += `<g class="tap" data-k="i${b}" role="button" tabindex="0" aria-label="第 ${b} 位，现在是 ${v}">${R(x0 + i * 23.5, 24, 22, 36, { f: dead ? '#ced4da' : col, r: 3 })}${T(x0 + i * 23.5 + 11, 43, v, { z: 18, b: 1, m: 1, f: '#fff' })}</g>`; }
      const v = (s.code >> sh) & 15;
      o += L([[x0 + 46, 64], [x0 + 46, 78]], { s: col, w: 2, arrow: 1 }) + T(x0 + 46, 94, v > 9 ? `${hex(v)}（${v}）` : hex(v), { z: 22, m: v < 10, b: 1, f: col });
    });
    const imm = name === 'LD', none = '<span class="mut">用不到</span>', alu = c.WE && c.RSS === 1, need = { D: c.WE, A: alu || c.DWE || (c.WE && c.RSS > 1), B: alu || c.DWE };
    const ans = [['做什么', name ? `${OP_CN[name]}（${name}）` : '没有这种指令，什么也不做'], ['存到几号', need.D ? `R${f.D}` : none], ['数1', need.A ? `R${f.A} 里的数` : none], ['数2 / 数字', imm ? `数字 ${f.Data}` : need.B ? `R${f.B} 里的数` : none]];
    const ops = [1, 2, 3, 7, 15, 4, 5, 6, 0];
    return rowOf('上一课的', ...ROWS.map(([t, src], i) => btn(`r${i}`, t, assembleLine(src) === s.code))) + svg(112, o, '16 位指令，分成四段')
      + `<p class="say"><b>${meaning({ fields: f })}</b><br>给人看的写法：<code>${disassemble(s.code)}</code><br>短写法：<code>${hex(s.code, 4)}</code></p>` + `<dl>${ans.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`
      + `<p class="cap">领班手里的表：看前 4 位，查出开关怎么拨</p>` + table(['前 4 位', '名字', '盖子', '岔路口', '计算器', '屏幕'], ops.map((p) => { const q = controlSignals(p), al = q.WE && q.RSS === 1; return [`<code>${bits(p)}</code>`, OP_CN[MNEMONIC[p]], q.WE ? '开' : '关', q.WE ? SRC[q.RSS] : '—', al ? { 0: '异或', 1: '与', 2: '或', 3: q.SUB ? '减' : '加' }[q.AFS] : '—', q.DWE ? '写' : '—']; }), ops.indexOf(f.opcode));
  },
  tries: [['点“第三趟”，看加法怎么写', (s) => s.seen.r2], ['再点红色最左边那格，0111 变 1111，加法变减法', (s) => s.seen.r2 && s.code >> 12 === OPCODES.SUB]],
  body: `<h3>哪几段直接就是开关</h3><p>蓝、绿、紫三段就是{{addr}}的盒子编号，原样送过去。灰色两格没用到。</p>
<h3>红色那段要查表</h3><p>盖子、岔路口、计算器、屏幕的开关，常用的搭配只有几种。给每种搭配编个号，写进红色的 4 格。机器里有个零件专门查这张表，按编号把开关全拨好。它叫<b>译码器</b>，后面叫它<b>领班</b>。</p>
<h3>为什么会写成 1103</h3><p>16 个 0/1 太长，每 4 个并成一个字：0001→1，0001→1，0000→0，0011→3。10 以上用字母 A～F。这种写法叫<b>十六进制</b>，要一位一位读。</p>
<h3>紫色那段身兼两职</h3><p>装数字的时候，它就是要装的数；做加减的时候，它是数2 的编号。到底当哪个用，看岔路口。</p>`,
  place: 'instr',
};

export const BASICS = [wire1, four, gates, half, adder, subtract, fork, store, address, bench, instr];
