// 第 6 章的规则（浏览器和 Node 通用）
// 星际客机首飞：飞船从火箭那里要时间，要得太早，钟快了约 11 小时
export const DUR = 34, OFF = 11 * 60;
export const mins = t => t < 5 ? 14 + t * .3 : t < 19 ? 15.5 + (t - 5) / 14 * 15.5 : t < 26 ? 31 + (t - 19) / 7 * .7 : 31.7 + (t - 26) / 8 * 28;
export function story(mode, t) {
  const m = mins(t), sep = m >= 15, bad = mode === 'early', burn = !bad && m >= 31 && m < 31.7, jit = bad && m > 15.6 && m < 45;
  const fuel = bad ? m < 15.6 ? 100 : Math.max(28, 100 - (m - 15.6) * 4.6) : m < 31 ? 100 : Math.max(74, 100 - (m - 31) / .7 * 26);
  return {m, clock: bad ? m + OFF : m, sep, burn, jit, fuel, late: bad && m >= 31, think: !sep ? '还挂在火箭上' : bad ? '早就入轨了，正在精细调姿态' : m < 31 ? '滑行，等 31 分钟' : burn ? '点火入轨' : '入轨了，去空间站', ok: !bad && m >= 31.7};
}
export const hm = m => { const h = Math.floor(m / 60), k = Math.floor(m % 60), s = Math.floor(m * 60 % 60); return `${h}:${String(k).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
// 炸薯条：要炸 180 秒。三个开关 × 四种情况，算真的炸了多久
export const NEED = 180;
export const SC = [['norm', '平常一锅'], ['slow', '篮子降得慢'], ['two', '接着炸第二锅'], ['lift', '中途提起来看一眼']];
export function fry(c, sc) {
  const drop = sc === 'slow' ? 60 : 8, begin = c.start === 'cmd' ? 0 : drop, left = c.reset ? 0 : sc === 'two' ? NEED : 0, need = Math.max(0, NEED - left), lift = sc === 'lift' ? 45 : 0, L0 = 100; // 第 100 秒提起来 45 秒
  let end = begin + need; if (lift && end > L0) end = c.pause ? end + lift : end; const inOil = Math.max(0, end - drop - (lift && end > L0 ? Math.min(lift, Math.max(0, end - L0)) : 0));
  return {drop, begin, end, inOil, lift: lift && end > L0 ? [L0, Math.min(end, L0 + lift)] : null, ok: Math.abs(inOil - NEED) <= 15, look: inOil < NEED - 15 ? inOil < 60 ? '还是生的' : '没炸透' : inOil > NEED + 15 ? '炸焦了' : '金黄'};
}
// 洗车机五步：每步等什么
export const STEP = [{id: 'park', n: '车停到位', mv: 1, d: 5}, {id: 'foam', n: '喷泡沫', mv: 0, d: 6}, {id: 'down', n: '刷子放下来', mv: 1, d: 4}, {id: 'brush', n: '刷', mv: 0, d: 9}, {id: 'up', n: '刷子升上去', mv: 1, d: 4}];
export const WAIT = [['time', '等时间'], ['sig', '等信号'], ['both', '等信号，最多等多久']];
export const WSC = [['norm', '平常的一天'], ['cold', '冬天，动作慢一倍'], ['sw', '到位开关坏了']];
export function wash(cfg, sc) {
  let t = 0; const log = []; for (const s of STEP) {
    const real = s.mv && sc === 'cold' ? s.d * 2 : s.d, w = cfg[s.id]; let dur, st = 'ok', why = '';
    if (!s.mv) { if (w === 'time') dur = s.d; else if (w === 'sig') { dur = 14; st = 'hang'; why = `“${s.n}”没有哪个传感器会说“够了”，它一直等下去。`; } else { dur = 12; st = 'bad'; why = `“${s.n}”没有信号可等，每次都等到超时，报假警。`; } }
    else if (w === 'time') { dur = s.d + .6; if (real > dur) { st = 'crash'; why = {park: '车还在往前开，泡沫就喷了，喷到车窗里。', down: '刷子还在半空就开始转，刷了个空。', up: '刷子还没升上去就放行，刮掉一只后视镜。'}[s.id]; } }
    else if (sc === 'sw') { if (w === 'sig') { dur = 14; st = 'hang'; why = `“${s.n}”已经做完了，信号不来，机器一声不吭地等着，司机困在里面。`; } else { dur = 12; st = 'alarm'; why = `“${s.n}”等了太久，停下来报警，叫人来看。`; } } else dur = real;
    log.push({...s, t0: t, t1: t + dur, real, w, st, why}); t += dur; if (st === 'hang' || st === 'alarm' || st === 'crash') break;
  }
  return {log, T: t, ok: log.every(x => x.st === 'ok' || x.st === 'alarm'), bad: log.find(x => !['ok', 'alarm'].includes(x.st)), alarm: log.find(x => x.st === 'alarm')};
}
export function judge(cfg) { return WSC.map(([k, n]) => { if (k !== 'sw') { const r = wash(cfg, k); return {k, n, ok: r.ok, r, t: r.ok ? '洗完了，车开走。' : r.bad.why}; } const L = STEP.filter(s => s.mv && cfg[s.id] !== 'time'); if (!L.length) { const r = wash(cfg, 'sw'); return {k, n, ok: r.ok, r, t: r.ok ? '没用到开关，侥幸没事。' : r.bad.why}; } const r = wash(cfg, 'sw'); return {k, n, ok: r.ok, r, t: r.ok ? r.alarm ? r.alarm.why : '洗完了。' : r.bad.why}; }); }
export const GOODW = {park: 'both', foam: 'time', down: 'both', brush: 'time', up: 'both'};
// 烤漆：零件要在 170 度以上待 20 分钟。从哪一刻开始数
export const FROM = [['door', '门一关就数'], ['air', '炉子到 180 度才数'], ['part', '零件到 170 度才数']];
export function bake(from, thick) { const tau = thick ? 13 : 3, L = []; let A = 25, B = 25, s = from === 'door' ? 0 : -1, hot = 0; for (let t = 0; t <= 100; t += .1) { const on = s < 0 || t < s + 20; A += on ? Math.min(.1 * 17, (180 - A)) : (25 - A) * .012; A = Math.min(180, A); B += (A - B) / tau * .1; if (s < 0 && (from === 'air' && A >= 179.9 || from === 'part' && B >= 170)) s = t; if (B >= 170) hot += .1; L.push([t, A, B, on]); if (!on && t > s + 34) break; } return {L, s, end: s + 20, hot, ok: hot >= 19.5 && hot <= 27, look: hot < 3 ? '一碰就掉漆' : hot < 19.5 ? '漆没烤透' : hot > 27 ? '烤过头，发黄' : '正好'}; }
