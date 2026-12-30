// 自检：时间表自洽、能量对得上、倾翻不碰、文案齐全
import * as C from './src/core.js';
let n = 0, bad = 0; const ok = (c, s) => { n++; if (!c) { bad++; console.log('✗ ' + s); } }, near = (a, b, e) => Math.abs(a - b) <= e;
const { G } = C;
ok(near(C.ALLOY.reduce((s, a) => s + a[2], 0), 100, 1e-6), '成分加起来是 100%');
ok(C.TOTAL / C.RHO / G.area < G.H - .04, '500 kg 装得下，还留出隆起的余量');
{ const need = C.BASE * C.enthalpy(C.key(C.KT, 125)), give = C.energy(27, 125) * C.ETA - C.LOSS * C.COLD * 98 * 60; console.log('化清需要', (need / 3600).toFixed(0), 'kWh，送进', (give / 3600).toFixed(0), 'kWh'); ok(Math.abs(give / need - 1) < .12, '熔化期能量对得上 ' + (give / need).toFixed(2)); }
{ const need = C.LOSS / C.ETA; ok(C.key(C.KW, 160) >= need && C.key(C.KW, 160) < need * 1.5, '精炼保温功率接近散热'); }
{ const m = 280, T = C.key(C.KT, 72), need = m * .56 * (T - 20) + C.key(C.KM, 72) * 270, give = C.energy(27, 72) * C.ETA - C.LOSS * C.COLD * 45 * 60; ok(Math.abs(give / need - 1) < .12, '第一篮能量对得上 ' + (give / need).toFixed(2)); }
ok(Math.max(...C.KW.map((k) => k[1])) === C.MELT, '功率不超过熔化时的实际功率'); ok(C.key(C.KM, C.POUR[0]) === C.TOTAL && C.key(C.KM, C.POUR[1]) === 0, '浇注起止和钢液量对得上');
ok(C.pressureRise() > 1 && C.pressureRise() <= 5, '压升率 ≤ 5 Pa/h：' + C.pressureRise().toFixed(1));
{ const s = C.pumpTime(C.VOL, .15, 101325, 1000) / 60; console.log('容积', C.VOL.toFixed(1), 'm³；150 L/s 抽到 1 kPa', s.toFixed(1), '分'); ok(s < 10, '前级泵抽得完'); }
let last = 9; for (let th = 0; th <= 100; th += 2) { const k = C.keep(th * Math.PI / 180); ok(k <= last + 1e-6, '越倾越少'); last = k; } ok(C.keep(95 * Math.PI / 180) < 1e-4, '95° 能倒空');
for (let t = 0; t <= C.END; t += .25) { const s = C.heatAt(t); for (const [k, v] of Object.entries(s)) if (typeof v === 'number') ok(Number.isFinite(v), `t=${t} ${k} 不是数`); if (s.tilt > .01) ok(s.lance < .01 && s.chute < .01 && s.basket < .01 && s.car < .01, `t=${t} 倾翻时上面的东西没收起来`); if (s.basket > .01) ok(s.topGate > .99, '料篮下来时闸板没开'); if (s.car > .01 && s.car < .99) ok(s.gate > .99, `t=${t} 锭模车过门时门没开`); }
ok(near(C.heatAt(230).inM, 500, 1), '全部进锭模'); ok(C.TOTAL / C.RHO / (3 * Math.PI * G.mould.r ** 2) < G.mould.h - .03, '锭模装得下');
// 倾翻扫过的半径（炉架最远角）小于炉壁
ok(Math.abs(G.ax) + Math.hypot(G.ax - G.cx + .40, G.ay - 1.02) < G.ch.r, '倾翻不碰炉壁 ' + (Math.abs(G.ax) + Math.hypot(G.ax - G.cx + .40, G.ay - 1.02)).toFixed(2));
{ const q = C.TOTAL / 3 / (C.POURMIN * 60) / C.RHO, v = Math.sqrt(2 * 9.8 * .15), d = Math.sqrt(q / v / Math.PI) * 2000; console.log('水口直径', d.toFixed(1), 'mm'); ok(near(d, G.nozzle * 1000, 1.5), '水口直径和浇注时间对得上'); }
for (const f of [150, 500, 1000, 2500]) console.log(f, 'Hz 透入', (C.skin(f) * 1000).toFixed(1), 'mm 隆起', (C.hump(C.MELT, f) * 1000).toFixed(0), 'mm 电压', C.coilV(C.MELT, f).toFixed(0), 'V 电流', C.coilA(C.MELT, f).toFixed(0), 'A');
console.log(C.MELT + ' kW ' + C.FREQ + ' Hz', C.coilV(C.MELT, C.FREQ).toFixed(0), 'V');
try { const S = await import('./src/text.js'); ok(S.CHECKS.length >= 20, '请师傅检查的条目'); ok(S.TODO.every((k) => S.CHECKS[k - 1]) && Object.keys(S.REV).every((k) => S.CHECKS[k - 1]), '要看的序号越界'); for (const c of S.CHECKS) ok(c.q && c.v && ['资料', '估算', '假设', '通识', '师傅'].includes(c.tag), '条目缺内容 ' + c.q); for (const [k, p] of Object.entries(S.PARTS)) ok(p[0] && p[1], '零件缺说明 ' + k); const all = JSON.stringify([S.CHECKS, S.PARTS, S.SRC]); ok(!/undefined|NaN/.test(all), '文案里有坏数字'); } catch (e) { ok(false, '文案读不了 ' + e.message); }
console.log(bad ? `${bad} / ${n} 项不过` : `${n} 项都过`); process.exit(bad ? 1 : 0);
