// 第 10～15 课：小机器的真电路板。零件位置、走线、这一步谁在用，全部来自 board() 交出来的 v 和 geo，和平面图同一份。
import { THREE, U, HUE, std, mesh, box, cyl, group, txt, rr, panel, putPanel, pcb, trace, ring, drawNum, led, bits3, ball } from './kit.js';
import { bits, hex } from '../core.js';

const CELL = 22.5, fieldOf = (b) => (b >= 12 ? 'op' : b >= 8 && b <= 10 ? 'D' : b >= 4 && b <= 6 ? 'A' : b <= 2 ? 'B' : 'none');
const SOLID = { op: '#c92a2a', D: '#1971c2', A: '#2f9e44', B: '#7048e8', none: '#5c6a64' };
const prism = (pts, h) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * U, -y * U))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); return g; };

export function machine(ctx, first) {
  const G = first.geo, V = first.v, show = V.show || {}, H = G.H + 14, root = group(), body = std(0x1c1f23, 0.48, 0.05), ink = std(0x2a2f35, 0.4, 0.1);
  const put = (p, x, y, w, h, z) => { putPanel(p, (x + w / 2) * U, z, (y + h / 2) * U); root.add(p); return p; };
  const block = (x, y, w, h, high, mat = body) => { const m = mesh(box(w * U, high, h * U, 0.12), mat, (x + w / 2) * U, 0.1 + high / 2, (y + h / 2) * U); root.add(m); return m; };

  const silk = (g) => {
    g.translate(8, 0); g.strokeStyle = 'rgba(235,245,240,.55)';
    rr(g, 34, G.fy, 230, G.fh, 6, null, 'rgba(235,245,240,.55)', 1.3); txt(g, '8 个盒子', 40, G.fy + 11, 12.5, { a: 'left', b: 1 });
    txt(g, '盖子', 17, G.fy + 6, 12.5, { b: 1 });
  };
  const base = pcb(416, H, silk); base.position.x = -0.8; root.add(base);
  root.add(bits3([['c', 280, G.ay + 44, 1], ['r', 24, G.my + 40, 1], ['r', 24, G.my + 26, 1], ['c', 268, G.my + 44], ['e', 278, G.ay + 8], ['c', 24, G.fy + G.fh - 4, 1]]));

  // ── 走线 ──
  const wires = G.wires.map((w, i) => { const m = trace(w.pts, { arrow: true, y: 0.05 + i * 0.004 }); root.add(m); return m; });
  const ctl = G.chips.map((c) => { const m = trace([[298, c.y], [c.to, c.y]], { w: 0.26, y: 0.13, dash: 0.8, arrow: false }); root.add(m); return m; });

  // ── 程序：一块小屏，左边一只书签夹 ──
  let prog, clip;
  if (show.prog) {
    block(8, 4, 384, G.progH, 0.7);
    prog = put(panel(376, G.progH - 6, (g, d) => {
      rr(g, 0, 0, 376, G.progH - 6, 5, '#0d1a24'); txt(g, '程序（一行一条指令）', 10, 12, 13, { a: 'left', b: 1, f: '#cfe3f1' });
      d.rows.forEach(([code, text, cn], i) => { const y = 33 + i * 22, cur = i === d.pc; if (cur) rr(g, 22, y - 11, 350, 22, 3, '#5a2d0c'); txt(g, String(i), 36, y, 13, { m: 1, f: '#8fa6b5' }); ['op', 'D', 'A', 'B'].forEach((k, j) => txt(g, hex((code >> (12 - 4 * j)) & 15), 58 + j * 10, y, 14, { m: 1, b: 1, f: HUE[k] })); txt(g, text, 110, y, 13, { a: 'left', m: 1, f: cur ? '#fff' : '#9fb4c1' }); txt(g, cn, 368, y, 13, { a: 'right', f: cur ? '#fff' : '#9fb4c1' }); });
    }), 12, 7, 376, G.progH - 6, 0.84);
    clip = group(mesh(box(3.2, 0.34, 1.5, 0.12), std(0xff7a1a, 0.4), 0, 0, 0), mesh(new THREE.CylinderGeometry(0, 0.75, 1.1, 3), std(0xff7a1a, 0.4), 1.9, 0, 0)); clip.children[1].rotation.z = -Math.PI / 2; clip.position.set(0.7, 1.05, 4); root.add(clip);
  }
  const clipZ = (pc) => (4 + 36 + pc * 22) * U;

  // ── 指令：16 个发光格 ──
  let ins;
  if (show.instr) {
    block(6, G.cy - 2, 364, 32, 0.6);
    ins = put(panel(364, 32, (g, c) => { rr(g, 0, 0, 364, 32, 3, '#0b0f0d'); for (let i = 0; i < 16; i++) { const b = 15 - i, x = 2 + i * CELL, k = fieldOf(b), v = c === null ? null : (c >> b) & 1; rr(g, x + 0.5, 2, CELL - 2, 28, 3, v ? SOLID[k] : '#1b2420', c === null ? '#33413b' : SOLID[k], 1.6); if (v !== null) txt(g, String(v), x + CELL / 2 - 0.5, 16, 16, { m: 1, b: 1, f: v ? '#fff' : HUE[k] ?? '#7d8b85' }); } }), 6, G.cy - 2, 364, 32, 0.72);
    [['做什么', 'op'], ['存到几号', 'D'], ['数1 几号', 'A'], ['数2 几号/数字', 'B']].forEach(([s, k], j) => { put(panel(90, 15, (g) => txt(g, s, 45, 8, 12, { f: HUE[k], b: 1 })).set(1), 8 + j * 90, G.cy + 31, 90, 15, 0.14); });
  }
  let num;
  if (V.hand) { const y = G.fy - 40; block(194, y, 100, 25, 0.7); num = put(panel(100, 25, (g, d) => { rr(g, 1, 1, 98, 23, 4, '#0d1a24', d.on ? HUE.on : '#3b4a55'); txt(g, `数字 ${d.v}`, 50, 13, 14, { b: 1, f: d.on ? '#fff' : '#8fa6b5' }); }), 194, y, 100, 25, 0.82); }

  // ── 8 个盒子 ──
  const regs = Array.from({ length: 8 }, (_, i) => {
    const x = 40 + (i % 4) * 55.5, y = G.fy + 32 + (i >> 2) * 54, o = { x, y, i };
    block(x, y, 52, 42, 0.95);
    o.p = put(panel(52, 42, (g, d) => { rr(g, 1, 1, 50, 40, 4, '#121518', d.c, d.c === '#3a4247' ? 1 : 2.5); txt(g, `R${i}`, 12, 13, 12.5, { b: 1, f: '#cfd8dd' }); drawNum(g, d.v, 22, 5, 25, 20, 2, d.fresh ? '#58b6ff' : '#ff5a36', '#2a1814'); txt(g, bits(d.v), 26, 33, 12, { m: 1, f: '#93a1a8' }); }), x, y, 52, 42, 1.06);
    o.tag = put(panel(58, 15, (g, d) => d.forEach(([s, c], j) => { const q = 58 - (d.length - j) * 29; rr(g, q, 0.5, 28, 14, 3, c); txt(g, s, q + 14, 8, 11, { b: 1, f: '#fff' }); })), x - 5, y - 11, 58, 15, 1.1);
    return o;
  });
  const vals = [...V.regs];

  // ── 盖子：一根拦在路上的杆 ──
  const post = group(mesh(box(1.3, 1.7, 1.1, 0.12), ink, 0, 0.85, 0)), arm = group(); post.position.set(2.2, 0, (G.dy - 17) * U);
  const stripe = [std(0xd9362b, 0.45), std(0xf3f3f1, 0.45)]; for (let i = 0; i < 5; i++) arm.add(mesh(new THREE.BoxGeometry(0.5, 0.42, 0.72), stripe[i % 2], 0, 0, 0.4 + i * 0.72)); arm.position.y = 1.25; post.add(arm); root.add(post);
  let open = null; const lid = (v) => { const a = v ? -1.35 : 0; if (open === null) arm.rotation.x = a; else ctx.to(arm.rotation, 'x', a, 260); open = v; };

  // ── 计算器、岔路口：和平面图同样的外形 ──
  const { ay, ah, my, mh } = G;
  root.add(mesh(prism([[84, ay], [138, ay], [150, ay + 12], [162, ay], [216, ay], [184, ay + ah], [116, ay + ah]], 0.95), body, 0, 0.12, 0));
  const alu = put(panel(110, 44, (g, d) => { txt(g, d.a, 55, 13, 13.5, { b: 1, f: '#e8edf0' }); txt(g, d.b, 55, 32, d.done ? 19 : 12, { b: d.done, f: d.done ? HUE.on : '#93a1a8' }); }), 95, ay + 9, 110, 44, 1.17);
  root.add(mesh(prism([[42, my], [258, my], [196, my + mh], [104, my + mh]], 0.8), body, 0, 0.12, 0));
  const mux = put(panel(200, 18, (g, sel) => [['复制', 24, 2], ['计算结果', 100, 1], ['数字', 176, 0]].forEach(([s, x, k]) => txt(g, s, x, 9, 12.5, { b: k === sel, f: k === sel ? HUE.on : '#a9b4ba' }))), 50, my + 3, 200, 18, 1.03);
  put(panel(60, 16, (g) => txt(g, '岔路口', 30, 8, 12.5, { b: 1 })).set(1), 34, my + 32, 60, 16, 0.14);
  const lever = group(mesh(box(0.55, 0.3, 3.2, 0.12), std(0xff8a2b, 0.35), 0, 0.3, -1.45), mesh(cyl(0.55, 0.5, 24), std(0xc4c9ce, 0.25, 0.9), 0, 0.25, 0)); lever.position.set(15, 1.0, (my + mh - 6) * U); root.add(lever);
  let mv = null; const swing = (sel) => { const a = [-0.98, 0, 0.98][sel] ?? 0; if (mv === null) lever.rotation.y = a; else ctx.to(lever.rotation, 'y', a, 280); mv = sel; };
  const wout = put(panel(110, 18, (g, s) => { if (s) txt(g, s, 0, 9, 13.5, { a: 'left', b: 1 }); }), 196, my + mh + 1, 110, 18, 0.2);

  // ── 屏幕 ──
  let scr;
  if (show.screen) { block(18, G.sy - 1, 260, G.sh + 2, 0.9, std(0x2b3036, 0.35, 0.5)); scr = put(panel(248, G.sh - 6, (g, s) => { rr(g, 0, 0, 248, G.sh - 6, 3, '#16351f'); txt(g, '屏幕', 8, G.sh / 2 - 3, 12, { a: 'left', f: '#7fb48e' }); txt(g, `${s}▌`, 126, G.sh / 2 - 3, 22, { m: 1, b: 1, f: '#9dffb0' }); }), 24, G.sy + 3, 248, G.sh - 6, 1.02); }

  // ── 领班（控制） ──
  const cw = 92, ch = G.bot - G.fy; block(298, G.fy, cw, ch, 0.75);
  const boss = put(panel(cw, ch, (g, d) => {
    rr(g, 1.5, 1.5, cw - 3, ch - 3, 5, '#15181c', d.hot ? HUE.on : '#3a4247', d.hot ? 3 : 1); txt(g, d.t, cw / 2, 14, 13.5, { b: 1 }); if (d.t === '领班') txt(g, '（译码器）', cw / 2, 29, 11.5, { f: '#93a1a8' });
    d.chips.forEach(([y, q, v, on]) => { const yy = y - G.fy; rr(g, 6, yy - 19, cw - 12, 38, 4, '#0d1013', on ? HUE.on : '#3a4247', 1.6); txt(g, q, cw / 2 + 5, yy - 9, 12, { f: '#aab5bb' }); txt(g, v, cw / 2 + 3, yy + 8, 14, { b: 1, f: on ? HUE.on : '#8b979d' }); });
  }), 298, G.fy, cw, ch, 0.88);
  const leds = G.chips.map((c) => { const l = led(309, c.y, 0xff8a1a, 0.3); l.position.y = 0.72; root.add(l); return l; });

  // ── 正在用的零件外面亮一圈 ──
  const R = { prog: show.prog && ring(6, 2, 388, G.progH + 4), regs: ring(33, G.fy - 1, 232, G.fh + 2), alu: ring(82, ay - 3, 136, ah + 6), mux: ring(40, my - 3, 220, mh + 6), scr: show.screen && ring(15, G.sy - 4, 266, G.sh + 8) };
  Object.values(R).forEach((r) => r && root.add(r));

  const tokens = Array.from({ length: 4 }, () => { const b = ball(ctx, 0, 0xff7a1a, 0.98); b.visible = false; root.add(b); return b; });
  const along = (pts, u) => { let L = 0; const seg = pts.slice(1).map((p, i) => { const l = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); L += l; return l; }); let d = u * L; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 1; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; } d -= seg[i]; } return pts[0]; };

  // 先动开关和走线，数字跑到了才改数
  let turn = 0;
  const now = (b) => {
    const { v, geo } = b, { ph = 9, use = {} } = v, live = ph === 9, at = (p) => live || ph >= p, faded = !live && ph >= 1;
    geo.wires.forEach((w, i) => wires[i]?.set(w.hot ? 'on' : w.past ? 'past' : 'off'));
    geo.chips.forEach((c, i) => { ctl[i].set(c.on ? 'on' : 'off'); leds[i].set(c.on); });
    prog?.set({ rows: v.prog.map((p) => [p.code, p.text, p.cn]), pc: v.pc }); if (clip) { if (clip.z === undefined) clip.position.z = clipZ(v.pc); else ctx.to(clip.position, 'z', clipZ(v.pc), 350); clip.z = 1; }
    ins?.set(at(0) && v.code !== undefined ? v.code : null); num?.set({ v: v.data, on: !!use.data });
    boss.set({ t: v.hand ? '你来拨开关' : '领班', hot: ph === 1, chips: geo.chips.map((c) => [c.y, c.q, String(c.val), c.on]) });
    lid(!!(v.we && at(1))); swing(use.D && at(4) ? (v.rss >= 2 ? 2 : v.rss) : live ? v.rss : mv ?? 1); mux.set(use.D && at(4) ? (v.rss >= 2 ? 2 : v.rss) : -1);
    if (R.prog) R.prog.visible = ph === 0;
    R.regs.visible = (ph === 2 && !!(use.A || use.B)) || (ph === 4 && !!use.D); R.alu.visible = ph === 3 && !!use.alu; R.mux.visible = ph === 4 && !!use.D; if (R.scr) R.scr.visible = ph === 4 && !!use.disp;
    alu.dim(faded && !use.alu); mux.dim(faded && !use.D); scr?.dim(faded && !use.disp && !v.screen);
    regs.forEach((o) => {
      const t = []; if (use.A && at(2) && o.i === v.A) t.push(['数1', SOLID.A]); if (use.B && at(2) && o.i === v.B) t.push(['数2', SOLID.B]); if (use.D && at(4) && o.i === v.D) t.push([v.wrote ? '存好' : '存这', SOLID.D]);
      o.tag.visible = t.length > 0; if (t.length) o.tag.set(t); o.c = t.length ? t[t.length - 1][1] : '#3a4247'; o.fresh = !!(v.wrote && use.D && o.i === v.D); o.p.dim(faded && !t.length && !(use.A || use.B || use.D));
      o.p.set({ v: vals[o.i], c: o.c, fresh: false });
    });
  };
  const later = (b) => {
    const { v } = b, { ph = 9, use = {} } = v, live = ph === 9, at = (p) => live || ph >= p, done = !!(use.alu && at(3));
    alu.set(done ? { a: `${v.a} ${v.sign} ${v.b}`, b: `= ${v.r}`, done } : { a: '计算器', b: '（ALU）', done }); wout.set(use.D && at(4) ? `要存的数 ${v.w}` : ''); scr?.set(v.screen || '');
    regs.forEach((o) => { vals[o.i] = v.regs[o.i]; o.p.set({ v: v.regs[o.i], c: o.c, fresh: o.fresh }); });
  };
  return {
    root, box: [-0.8, -1.4, 0, 40.8, 1.6, H * U], floor: -1.5, az: 0, el: 1.0,
    caption: V.hand ? '同一台机器的电路板。下面的按钮照常用，看哪根铜线亮、哪根杆抬起来。' : '橙色铜线 = 这一步在用；小球上的数字 = 正在送的数；红白杆 = 盖子。',
    update(b, anim) {
      const id = ++turn; now(b);
      let tk = anim === 'flow' ? b.tokens : [];
      if (anim === 'clk') { const w = b.geo.wires.filter((q) => q.used && q.name === 'fork').pop(); if (w) tk = [{ pts: w.pts, val: String(b.v.w) }]; }
      tokens.forEach((t) => { t.visible = false; });
      if (!tk.length || ctx.calm) { later(b); return; }
      tk.slice(0, 4).forEach((t, i) => { const q = tokens[i]; q.set(t.val); q.visible = true; const [x, y] = along(t.pts, 0); q.position.set(x * U, 1.9, y * U); });
      ctx.tween(850, (u) => { if (id !== turn) return; tk.slice(0, 4).forEach((t, i) => { const [x, y] = along(t.pts, u); tokens[i].position.set(x * U, 1.9, y * U); }); }, () => { if (id !== turn) return; tokens.forEach((t) => { t.visible = false; }); later(b); });
    },
  };
}
