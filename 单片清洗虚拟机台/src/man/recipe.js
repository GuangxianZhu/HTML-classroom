// 配方本：改一个数就留一行记录，先在虚拟机台上跑过才能送审，改的人不能自己批。浏览器和 Node 通用，不碰画面。
// 一版 = { id, from 从哪版改来, val { 'sc1.sec': 30, … }, by, at, st 草稿 draft / 待批 wait / 可用 ok / 停用 off, chk 跑过的结果 }
const key = (f) => f.split('.');
export const baseVal = (R, F) => Object.fromEntries(Object.keys(F).map((f) => { const [k, q] = key(f); return [f, R.steps.find((s) => s.key === k)[q]]; }));
// 一串字算一个八位的指纹：内容差一个字，指纹就不一样
export const mark = (s) => { let a = 2166136261, b = 5381; for (const c of String(s)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 16777619) >>> 0; b = (Math.imul(b, 33) ^ n) >>> 0; } return ((a ^ (b >>> 7)) >>> 0).toString(16).padStart(8, '0').toUpperCase(); };
const sign = (v) => mark(JSON.stringify(Object.keys(v).sort().map((k) => [k, v[k]])));
export function makeBook(R, F, saved, who0 = { n: '主管 丙', lv: 3 }) {
  const B = saved || { vers: [], log: [] }, V = (id) => B.vers.find((q) => q.id === id), no = (why, x = {}) => ({ ok: false, why, ...x });
  // 每一行带着上一行的指纹，中间哪行被改过，后面全对不上
  const line = (u, at, act, ver, x = {}) => { const prev = B.log.at(-1)?.sum || '0', e = { n: B.log.length + 1, at, who: u.n, act, ver, ...x }; B.log.push({ ...e, sum: mark(prev + JSON.stringify(e)) }); };
  const api = {
    B, V, sign, get live() { return B.vers.find((q) => q.st === 'ok'); },
    recipe: (q) => ({ ...R, steps: R.steps.map((s) => ({ ...s, ...Object.fromEntries(Object.keys(F).filter((f) => key(f)[0] === s.key).map((f) => [key(f)[1], q.val[f]])) })) }),
    diff: (a, b) => Object.keys(F).filter((f) => a.val[f] !== b.val[f]).map((f) => [f, a.val[f], b.val[f]]),
    draft(u, at, from = api.live.id) { if (u.lv < 2) return no('LV', { need: 2 }); if (B.vers.some((q) => q.st === 'draft')) return no('ONE'); const q = { id: 'V' + (B.vers.length + 1), from, val: { ...V(from).val }, by: u.n, at, st: 'draft', chk: null }; B.vers.push(q); line(u, at, '新建草稿', q.id, { why: `从 ${from} 抄来` }); return { ok: true, q }; },
    set(u, at, id, f, x, why) { const q = V(id), [lo, hi] = F[f].r; if (u.lv < 2) return no('LV', { need: 2 }); if (q.st !== 'draft') return no('LOCK'); if (!(x >= lo && x <= hi)) return no('RANGE', { lo, hi }); if (!String(why || '').trim()) return no('WHY'); if (q.val[f] === x) return { ok: true }; const old = q.val[f]; q.val[f] = x; q.by = u.n; (q.eds ||= []).includes(u.n) || q.eds.push(u.n); q.chk = null; line(u, at, '改', id, { f, old, x, why }); return { ok: true }; },
    checked(u, at, id, red, sec) { const q = V(id); q.chk = { sum: sign(q.val), red, sec }; line(u, at, '试跑', id, { why: red.length ? `没做到 ${red.join('、')}` : `全部做到，${sec} 秒一片` }); return q.chk; },
    submit(u, at, id) { const q = V(id); if (u.lv < 2) return no('LV', { need: 2 }); if (q.st !== 'draft') return no('LOCK'); if (!q.chk || q.chk.sum !== sign(q.val)) return no('CHK'); if (q.chk.red.length) return no('RED', { red: q.chk.red }); q.st = 'wait'; (q.eds ||= []).includes(u.n) || q.eds.push(u.n); line(u, at, '送审', id); return { ok: true }; },
    approve(u, at, id) { const q = V(id); if (u.lv < 3) return no('LV', { need: 3 }); if (q.st !== 'wait') return no('LOCK'); if ((q.eds || [q.by]).includes(u.n)) return no('SELF'); for (const x of B.vers) if (x.st === 'ok') x.st = 'off'; q.st = 'ok'; q.ok = u.n; line(u, at, '批准', id, { why: `指纹 ${sign(q.val)}` }); return { ok: true }; },
    back(u, at, id, why) { const q = V(id); if (u.lv < 3) return no('LV', { need: 3 }); if (q.st !== 'wait') return no('LOCK'); if (!String(why || '').trim()) return no('WHY'); q.st = 'draft'; line(u, at, '退回', id, { why }); return { ok: true }; },
    drop(u, at, id) { const q = V(id); if (u.lv < 2) return no('LV', { need: 2 }); if (q.st !== 'draft') return no('LOCK'); q.st = 'off'; q.never = 1; line(u, at, '作废草稿', id); return { ok: true }; },
    // 换回老版本：不许直接改状态，要重新抄一份走一遍；这样记录里看得到是谁换回去的
    audit() { let prev = '0'; for (const { sum, ...e } of B.log) { if (mark(prev + JSON.stringify(e)) !== sum) return e.n; prev = sum; } return 0; },
  };
  if (!B.vers.length) { B.vers.push({ id: 'V1', from: null, val: baseVal(R, F), by: '工程师 乙', ok: who0.n, at: '', st: 'ok', chk: { sum: '', red: [] } }); B.vers[0].chk.sum = sign(B.vers[0].val); line(who0, '', '批准', 'V1', { why: '第一版，照第 2 章的流程' }); }
  return api;
}
