// 按表执行：时序表里写什么就做什么，自己没有主意。一行 = 从哪一行算起、等几秒、看到什么、做什么。
// 这个文件不认识清洗：信号怎么看由 kit 提供，所以以后别的腔（比如超临界干燥）的时序表也能直接跑。
// 行：{ id, k 属于哪道工序, from 起点行（空 = 一开始）, wait 秒, see [信号…], do [[点名, 值]…], gate 响过报警就不做 }
export function makeTable(rows, O, kit, { dt, stall }) {
  const fired = {}, hold = {}, alm = {}, log = [], since = {}, ge = (a, b) => a >= b - 1e-9; let t = -dt, last = 0, rk = rows[0]?.k, block = [], running = false;
  const raise = (id, from) => { if (!(id in alm)) { alm[id] = t; log.push({ t, alm: id, from }); } };
  return {
    scan(I) {
      t += dt; kit.scan(I, raise); block = []; running = false; let again = true;
      while (again) { again = false; for (const r of rows) {
        if (r.id in fired) continue; const t0 = r.from ? fired[r.from] : 0; if (t0 === undefined) continue;
        since[r.id] ??= {}; if (!ge(t - t0, r.wait)) { running = true; continue; }
        if (r.see.length && r.from && t0 >= t - 1e-9) { running = true; continue; }                // 刚做完的动作，回信最快下一次扫描才看得到
        const miss = r.see.filter((s) => !kit.see(s, I, r, since[r.id])), stop = r.gate && Object.keys(alm).length > 0;
        if (miss.length || stop) { hold[r.id] ??= t; if (!block.some((b) => b.id === r.id)) block.push({ id: r.id, miss, stop }); continue; }
        for (const [y, x] of r.do) O[y] = x; fired[r.id] = t; last = t; rk = r.k; log.push({ t, row: r.id }); again = true;
      } }
      for (const r of rows) if (since[r.id] && !(r.id in fired)) kit.count?.(I, since[r.id], dt);
      block = block.filter((b) => !(b.id in fired));
      for (const b of block) for (const m of b.miss) { const l = kit.limit?.(m); if (l && t - hold[b.id] >= l[1] - 1e-9) raise(l[0], b.id); }
      for (const b of block) if (b.miss.length && !Object.keys(alm).length && t - hold[b.id] > stall) raise('ALM-013', b.id);
      return O;
    },
    status: () => { const all = rows.every((r) => r.id in fired); return { step: all ? 'done' : block.length && !running ? 'wait' : 'table', rk, ts: t - last, alm: { ...alm }, moved: false, prep: false, chem: null, fired, block, running }; }, log,
  };
}
// 表本身写错的地方，不用跑就能看出来。返回 [{ id, text }]
export function lintTable(rows, points, signals) {
  const out = [], ids = new Set(), bad = (id, text) => out.push({ id, text }), P = Object.fromEntries(points.map((p) => [p.tag, p]));
  for (const r of rows) { if (ids.has(r.id)) bad(r.id, '行号重复'); ids.add(r.id); }
  for (const r of rows) {
    if (r.from && !ids.has(r.from)) bad(r.id, `起点行 ${r.from} 不存在`);
    if (!(r.wait >= 0)) bad(r.id, '等几秒要填 0 或更大的数');
    for (const s of r.see) if (!signals.includes(s)) bad(r.id, `没有这个信号：${s}`);
    for (const [y, x] of r.do) if (!P[y] || !/O$/.test(P[y].k)) bad(r.id, `没有这个输出点：${y}`); else if (!Number.isFinite(x) || x < 0 || (P[y].k === 'DO' && x !== 0 && x !== 1)) bad(r.id, `${y} 的值不对`);
    let p = r, n = 0; while (p && p.from && n++ <= rows.length) p = rows.find((q) => q.id === p.from); if (n > rows.length) bad(r.id, '起点绕成了圈，永远轮不到');
  }
  return out;
}
