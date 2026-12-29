// 第二段“指令”：第 12～15 课。同一台小机器，这次开关由指令来拨，一条指令分五小步走。
// 画面只由（程序, 走到第几步 p）决定：p = 0 还没开始，之后每条指令占 5 步，所以往回退就是 p - 1 重算一遍。
import { CPU, assemble, displayChar, splitFields, MNEMONIC, bits } from './core.js';
import { board, SRC } from './board.js';
import { OP_CN, uses, meaning, aluOpCn } from './teach.js';
import { btn, rowOf } from './draw.js';

export const STEPS = ['取指令', '读懂', '拿数据', '计算', '存结果'];
const NO = '①②③④⑤';

export function shortCn(code) {
  const f = splitFields(code), op = MNEMONIC[f.opcode];
  if (op === 'LD') return `R${f.D} ← ${f.Data}`;
  if (op === 'MOV') return `R${f.D} ← R${f.A}`;
  if (op === 'DISP') return `屏幕 ← R${f.A} R${f.B}`;
  if (op === 'ADD' || op === 'SUB') return `R${f.D} ← R${f.A} ${op === 'ADD' ? '+' : '−'} R${f.B}`;
  return op === 'NOP' ? '空' : `R${f.D} ← R${f.A} ${OP_CN[op]} R${f.B}`;
}

// 走到第 p 步时，机器是什么样
export function machineAt(prog, regs0, p) {
  const cpu = new CPU();
  cpu.load(prog);
  if (regs0) cpu.regs = [...regs0];
  const ph = p ? (p - 1) % 5 : -1, line = p ? Math.floor((p - 1) / 5) : 0;
  for (let i = 0; i < line; i++) cpu.step();
  const t = cpu.preview();
  if (ph === 4) cpu.commit(t);
  return { cpu, t, ph, line };
}

// 每一步只说两件事：发生了什么（do），为什么（why）
export function say(t, ph, many) {
  const f = t.fields, c = t.ctrl, u = uses(t), op = MNEMONIC[f.opcode], al = t.alu;
  if (ph === 0) return [`把${many ? `第 ${t.pc} 行` : '这条'}指令摆到最上面的 16 格：${t.text}。`, many ? `书签指着第 ${t.pc} 行，所以取的是这一行。` : '后面每一步，都照着这 16 格来做。'];
  if (ph === 1) {
    const who = [c.WE ? '盖子：开' : '盖子：关', u.alu ? `计算器：${aluOpCn(c)}` : '计算器：不用', c.WE ? `岔路口：放${SRC[c.RSS]}` : '岔路口：不用'];
    if (c.DWE) who.push('屏幕：写');
    return [`领班看红色 4 格 ${bits(f.opcode)}，查表是“${OP_CN[op]}”，把开关拨好。`, `${who.join('；')}。`];
  }
  if (ph === 2) {
    if (op === 'LD') return [`要用的数字 ${f.Data} 就写在指令里，直接拿来，送到岔路口。`, '这条指令不用从盒子里拿数。'];
    if (!u.A) return ['这条指令不用拿数。', '什么也不做也算一条指令。'];
    return [u.B ? `从 R${f.A} 拿出 ${t.a_val} 当数1，从 R${f.B} 拿出 ${t.b_val} 当数2。` : `从 R${f.A} 拿出 ${t.a_val}，送到岔路口。`, '绿色和紫色的编号点到了这些盒子。拿出来只是看一眼，盒子里的数还在。'];
  }
  if (ph === 3) {
    if (!u.alu) return ['这一步没事做，直接过。', op === 'DISP' ? '显示不用计算。' : '数已经到岔路口了，不用计算。'];
    const logic = c.AFS !== 3;
    return [logic ? `计算器做“${aluOpCn(c)}”：${bits(al.a)} 和 ${bits(al.b)} 得 ${bits(al.result)}，也就是 ${al.result}。` : `计算器算出 ${al.a} ${c.SUB ? '−' : '+'} ${al.b} = ${al.result}，送到岔路口。`, `领班在第②步已经让它做${aluOpCn(c)}。`];
  }
  if (c.DWE) return [`屏幕打出“${displayChar(t.disp_code)}”。`, `前一半 ${t.a_val & 7} 和后一半 ${t.b_val} 拼成字符编号 0x${(t.disp_code).toString(16).toUpperCase()}。`];
  if (!c.WE) return ['什么也不存。', '盖子盖着。'];
  return [`岔路口放${SRC[c.RSS]}过去，时钟咔哒一下，${t.write_data} 存进 R${f.D}。`, `盖子开着，蓝色编号点的是 R${f.D}，所以存进它。${t.old_value === t.write_data ? '' : `R${f.D} 从 ${t.old_value} 变成 ${t.write_data}。`}`];
}

function runner(o) {
  return {
    ...o,
    init: () => ({ pick: 0, p: 0, seen: {}, run: false }),
    source(s) { const q = o.cases[s.pick]; return { prog: assemble(q.src), regs: q.regs }; },
    max(s) { return this.source(s).prog.length * 5; },
    on(k, s) {
      const m = this.max(s);
      if (k === 'run') { s.run = !s.run; if (s.run && s.p >= m) s.p = 0; if (!s.run) return ''; k = 'next'; } else if (k !== 'tick') s.run = false;
      const p0 = s.p;
      if (k === 'next' || k === 'tick') s.p = Math.min(m, s.p + 1);
      else if (k === 'back') s.p = Math.max(0, s.p - 1);
      else if (k === 'zero') s.p = 0;
      else if (/^c\d$/.test(k)) { s.pick = +k[1]; s.p = 0; }
      else if (/^s\d$/.test(k)) s.p = Math.floor(Math.max(0, s.p - 1) / 5) * 5 + +k[1] + 1;
      if (s.p >= m) s.run = false;
      if (s.p === m) s.seen[s.pick] = 1;
      return s.p !== p0 && k !== 'back' ? 'flow' : '';
    },
    frame(s) {
      const { prog, regs } = this.source(s), { cpu, t, ph, line } = machineAt(prog, regs, s.p), c = t.ctrl, u = uses(t);
      return { t, ph, line, many: prog.length > 1, b: board({
        show: { instr: true, prog: !!o.many, screen: !!o.screen }, prog: prog.map(([code, text]) => ({ code, text, cn: shortCn(code) })), pc: ph === 4 && cpu.pc < prog.length ? cpu.pc : t.pc,
        code: t.code, A: t.fields.A, B: t.fields.B, D: t.fields.D, data: t.fields.Data, a: t.a_val, b: t.b_val, r: t.alu.result, w: t.write_data, op: aluOpCn(c), sign: c.AFS === 3 ? (c.SUB ? '−' : '+') : OP_CN[MNEMONIC[t.fields.opcode]],
        rss: c.RSS, we: c.WE, dwe: c.DWE, ph, regs: cpu.regs, wrote: ph === 4 && !!c.WE, screen: cpu.display.map(displayChar).join(''),
        use: { ...u, copy: !!(c.WE && c.RSS >= 2) },
      }) };
    },
    view(s) {
      const f = this.frame(s), m = this.max(s), end = s.p >= m;
      const [a, b] = f.ph < 0 ? [`这条指令：${meaning(f.t)}。`, '点“下一步”，看它分五小步做完。'] : say(f.t, f.ph, o.many);
      if (f.ph < 0 && o.many) { return this.wrap(s, f, m, end, '书签停在第 0 行，盒子全是 0，屏幕是空的。', '点“下一步”一小步一小步看，或者点“自动走”。'); }
      return this.wrap(s, f, m, end, a, b + (f.ph === 4 && o.many ? (end ? ' 后面没有指令了，程序结束。' : ` 书签挪到第 ${f.line + 1} 行。`) : ''));
    },
    wrap(s, f, m, end, a, b) {
      return (o.cases.length > 1 ? rowOf('换一条', ...o.cases.map((q, i) => btn(`c${i}`, q.name, i === s.pick))) : '')
        + `<div class="steps">${STEPS.map((n, i) => `<button data-k="s${i}" class="${i === f.ph ? 'sel' : i < f.ph ? 'past' : ''}"><i>${NO[i]}</i>${n}</button>`).join('')}</div>`
        + f.b.svg
        + `<div class="stick"><p class="say two-line"><b>${a}</b><br><span>${b}</span></p><span class="bs">${btn('back', '◀ 退一步')}${end ? btn('zero', '从头再看', false, 'main') : btn('next', '下一步 ▶', false, 'main')}${o.many ? btn('run', s.run ? '暂停' : '自动走', s.run) : ''}</span></div>`;
    },
  };
}

const R0 = [0, 3, 1, 0, 0, 0, 0, 0];
export const PROGRAM = `LD  $1, 3
LD  $2, 1
ADD $3, $1, $2
LD  $4, 3
DISP $4, $3`;

export const FLOW = [
  runner({
    key: 'ld', title: '跟着“装数字”走一遍', one: '指令一条一条做，每条走<b>五小步</b>：取指令、读懂、拿数据、计算、存结果。',
    cases: [{ name: '3 放进 R1', src: 'LD $1, 3' }, { name: '1 放进 R2', src: 'LD $2, 1', regs: [0, 3, 0, 0, 0, 0, 0, 0] }],
    tries: [['一步一步，把 3 送进 R1', (s) => s.seen[0]], ['换成第二条，把 1 送进 R2', (s) => s.seen[1]]],
    body: `<h3>和{{hand}}是同一件事</h3><p>那时候开关是你拨的。现在是领班看着指令拨的，别的都没变。</p>
<h3>五小步是拆开给你看的</h3><p>真机器里没有停顿，电顺着线一口气流过去，咔哒一下，一条指令就做完了。</p>
<h3>颜色怎么看</h3><p><b class="cA">深橙</b>：这一步正在走的线。<b class="cU">浅橙</b>：前几步刚走过的线。变淡的零件：这条指令用不到，先别管它。</p>
<h3>最简单的一条先看懂</h3><p>装数字只用到领班、岔路口和盒子，计算器歇着。看懂这一条，后面的指令只是多走一段路。</p>`, place: 'ctrl',
  }),
  runner({
    key: 'addi', title: '跟着“加法”走一遍', one: '加法比装数字多两件事：<b>从两个盒子拿数</b>，再<b>过一趟计算器</b>。',
    cases: [{ name: '加 R1+R2', src: 'ADD $3, $1, $2', regs: R0 }, { name: '减 R1−R2', src: 'SUB $3, $1, $2', regs: R0 }, { name: '复制 R1', src: 'MOV $3, $1', regs: R0 }],
    tries: [['把加法走完，R3 变成 4', (s) => s.seen[0]], ['换成减法，看哪个开关变了', (s) => s.seen[1]], ['换成复制，看哪条路不走了', (s) => s.seen[2]]],
    body: `<h3>三条指令放在一起比</h3><p><b>加和减</b>：路线一模一样，只有“算哪种”那个开关不同，就是{{sub}}那根“减法”控制线。</p><p><b>复制</b>：数1 绕过计算器，直接到岔路口。</p>
<h3>拿数和存数会不会撞上</h3><p>不会。前四步用的都是盒子里的旧数，最后咔哒一下才换成新数。所以 <code>R1 = R1 + R2</code> 这种写法也没问题。</p>
<h3>所有指令都是这五步</h3><p>区别只在于走哪条路，而走哪条路由领班的那几个开关决定。CPU 执行指令，说到底就是这一件事。</p>`, place: 'calc',
  }),
  runner({
    key: 'disp', title: '屏幕：两个数拼成一个字', screen: true, one: '屏幕只认<b>字符编号</b>。“4”这个字的编号是 <b>34</b>，所以要拿 3 和 4 两个数来拼。',
    cases: [{ name: '打出 4', src: 'DISP $4, $3', regs: [0, 3, 1, 4, 3, 0, 0, 0] }, { name: '打出 H', src: 'DISP $4, $3', regs: [0, 3, 1, 8, 4, 0, 0, 0] }, { name: '打出 2', src: 'DISP $4, $3', regs: [0, 3, 1, 2, 3, 0, 0, 0] }],
    tries: [['走完五步，屏幕上打出 4', (s) => s.seen[0]], ['换成 H，看两个数变成了什么', (s) => s.seen[1]]],
    body: `<h3>数和字是两样东西</h3><p>盒子里的 4 是一个数，屏幕上的“4”是一个图案。电脑给每个字编了号，这张公用的表叫 <b>ASCII</b>：</p>
<div class="tw"><table><tr><th>字</th><th>前一半</th><th>后一半</th></tr><tr><td>0 ～ 9</td><td>3</td><td>0 ～ 9</td></tr><tr><td>A</td><td>4</td><td>1</td></tr><tr><td>H</td><td>4</td><td>8</td></tr></table></div>
<p>数字 0～9 的前一半都是 3。所以想显示一个数，先在一个盒子里放好 3，再和它拼起来。</p>
<h3>显示不动盒子</h3><p>看领班的开关：屏幕是“写”，盖子是“关”。所以盒子里的数一个都不变。</p>`, place: 'screen',
  }),
  runner({
    key: 'pc', title: '书签：一行接一行，程序就跑起来了', screen: true, many: true, one: '再加一个<b>书签</b>，记着做到第几行。做完一行就往下挪一行，机器就能自己跑完整段程序。',
    cases: [{ name: '', src: PROGRAM }],
    tries: [['让程序跑到底，屏幕打出 4', (s) => s.seen[0]]],
    body: `<h3>书签也是一个盒子</h3><p>它里面放的是<b>行号</b>，每次咔哒就加 1。专业名字叫<b>程序计数器</b>（PC）。指令本身放在上面那张表里，叫<b>程序存储器</b>。</p>
<h3>五行各干一件事</h3><ol start="0"><li>3 放进 R1</li><li>1 放进 R2</li><li>R1 + R2 放进 R3，得 4</li><li>3 放进 R4，给显示用</li><li>R4 和 R3 拼成“4”，打到屏幕上</li></ol>
<h3>到这里，一台 CPU 就看完了</h3><p>从一根线开始：线凑成数，门做成加法器，岔路口选路，盒子存数，领班照着指令拨开关，书签往下挪。整段程序就是五小步重复五遍。</p>
<p>想看原项目的完整电路和更多细节，接着往下看第三段。到这里停下也完全可以。</p>`, place: 'prog',
  }),
];
