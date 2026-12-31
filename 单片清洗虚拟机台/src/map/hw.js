// 硬件这一层：点表里的每一点排到哪张卡、哪个端子、哪根线，通到哪件东西；这一刻线上有没有电、管里有没有气。三维、管路图、接线图都只问这里
// 浏览器和 Node 通用，不碰画面以外的东西
export const C = { cmd: '#d9730d', fb: '#0b8a5a', air: '#3a7bd5', off: '#9aa7b3', ink: '#1c2733', sub: '#5b6875', bad: '#b3261e' };
export const PLUG = /^(L|W|D)_[A-Z]+$/;      // 两只腔和机械手之间的信号
const PNEU = ['nc', 'no', 'divert', 'suck', 'lock', 'clamp'], pad = (n) => String(n).padStart(2, '0');

// 自动排线：同一种点按点表顺序往下排。卡满了换下一张
export function wireUp(M, points) {
  const cnt = {}, W = {}, own = {}; let yv = 0, kl = 0; for (const d of M.devs) for (const t of d.tags) own[t] = d;
  for (const p of points) {
    const i = (cnt[p.k] = (cnt[p.k] ?? -1) + 1), size = M.cards[p.k], card = Math.floor(i / size) + 1, ch = i % size, strip = { DO: 'X1', DI: 'X2', AI: 'X3', AO: 'X4' }[p.k], d = own[p.tag];
    W[p.tag] = { ...p, card: p.k + card, ch, n: i, term: `${strip}:${i + 1}`, wire: `${{ DO: 1, DI: 2, AI: 3, AO: 4 }[p.k]}${card}${pad(ch + 1)}`, dev: d.id };
    if (p.k === 'DO') W[p.tag].load = d.load ? d.load : d.mech === 'sig' || d.mech === 'plug' ? 'KL' + pad(++kl) : PNEU.includes(d.mech) ? 'YV' + pad(++yv) : d.mech === 'heater' ? 'KM1' : d.mech === 'direct' ? 'YS' + d.id.at(-1) : d.mech === 'servo' ? '使能' : d.mech === 'motor' ? 'KM2' : d.mech === 'fan' ? 'KA1' : d.mech === 'doorlock' ? '门锁' : '看门狗';
  }
  return W;
}
export const cardsOf = (W) => { const o = {}; for (const w of Object.values(W)) (o[w.card] ||= []).push(w); return o; };

// 这一刻：r 是 run.js 的一条记录。live 输出卡有没有电，air 阀组有没有气
export function nowOf(r, P) {
  const live = !r.x.cut && !!r.I.X_PWR, src = !!r.I.X_AIR, air = live && src, gas = !r.x.gas;
  const val = (t) => (t === 'X_SAF' ? !r.x.cut : t === 'Y_HB' ? Math.round(r.t / P.scan.v) % 2 === 0 : t === 'X_RST' || t === 'X_GO' || PLUG.test(t) ? false : t === 'T_TK1B' ? r.I.T_TK1 : t === 'F_MAIN' ? r.x.flow.water + (r.x.back.on ? P['back.flow'].v : 0) : t in r.I ? r.I[t] : r.O[t]);
  const coil = (t) => (t === 'Y_HB' ? !!val(t) : !!val(t) && live && (t !== 'Y_IPA' || gas));       // 线圈有没有电
  const q = { r, live, src, air, gas, val, coil, state: (d, W) => stateOf(d, q, W), flows: (mix) => flowsOf(q, mix) }; return q;
}
export const mA = (M, t, v) => { const [a, b] = M.sig.range[t]; return 4 + 16 * Math.max(0, Math.min(1, (v - a) / (b - a))); };
// 这件东西现在什么样：[一句话, 亮不亮]
const RK = { r_base: 'base', r_acid: 'acid', r_water: 'water', r_org: 'org', e_base: 'eb', e_acid: 'ea', e_org: 'eo', a1: 'a1', a2: 'a2' };
export function stateOf(d, q, W) {
  const { r, val, coil, air, live } = q, x = r.x, y = d.tags.find((t) => W[t].k === 'DO'), on = y && coil(y), f = (v, n) => (+v).toFixed(n), pos = (v, a, b) => (v > .999 ? a : v < .001 ? b : '正在动');
  switch (d.mech) {
    case 'nc': return on && air ? ['开着', 1] : [on ? '线圈有电，没有气，关着' : '关着', 0];
    case 'suck': return on || !air ? ['正在吸', 1] : ['顶住，不吸', 0];
    case 'divert': { const v = d.id === 'dv' ? x.dv : x.da; return [pos(v, '在回收位', '在排废位'), v > .001 ? 1 : 0]; }
    case 'lock': { const v = x[RK[d.id]], e = d.g === 'exh', a = d.g === 'arm'; return [pos(v, e ? '全开' : a ? '在中心' : '在高位', e ? '全关' : a ? '收在外面' : '在低位') + (air ? '' : '，锁住了'), v > .5 ? 1 : 0]; }
    case 'clamp': return [pos(x.clamp, '夹着', '松开了'), x.clamp > .999 ? 1 : 0];
    case 'direct': return on ? ['在补液', 1] : ['关着', 0];
    case 'heater': return on ? ['在加热', 1] : ['停着', 0];
    case 'servo': return [`${f(x.rpm, 0)} 转/分`, x.rpm > 1 ? 1 : 0];
    case 'flow': return [`${f(val(d.tags[1]), 2)} L/min`, val(d.tags[1]) > .01 ? 1 : 0];
    case 'meter': return [d.id === 't_sc1' ? `${f(val('T_TK1'), 1)} ℃` : d.id === 'p_exh' ? `${f(val('P_EXH'), 0)} Pa` : d.id === 'm_wtr' ? `${f(val('F_MAIN'), 2)} L/min` : `${f(val(d.tags[0]), 2)} L`, 1];
    case 'switch': return val('X_WAF') ? ['片子在', 1] : ['没有片子', 0];
    case 'button': return ['没人按', 0]; case 'plug': return ['这一页没有接机械手，全灭', 0];
    case 'doorlock': return [val('X_DOOR') ? (on ? '关着，锁放开了' : '关着，锁着') : '开着', val('X_DOOR') ? 1 : 0];
    case 'relay': return val('X_SAF') ? ['吸合', 1] : ['放开了', 0];
    case 'dump': return air ? ['在送气', 1] : [live ? '通着，但没有气' : '放气，关着', 0];
    default: return val(d.tags[0]) ? ['正常', 1] : [{ emo: '按下了', psu: '没电', air: '气压不够', gas: '浓度太高', leak: '漏了', drn: '堵了' }[d.id], 0];
  }
}
// 每根管里现在是什么：键和管路图、三维一样。值是颜色，没有就是空的（停着不流）
export function flowsOf(q, mix) {
  const { r, air, coil } = q, x = r.x, L = x.last, o = {}, only = (m) => ({ sc1: 0, water: 0, dhf: 0, ipa: 0, [m]: 1 });
  for (const m of ['sc1', 'dhf', 'water', 'ipa']) if (x.flow[m] > 0) o['s_' + m] = mix(only(m));
  if (coil('Y_N2') && air) o.s_n2 = '#7fa6bd'; if (x.back.on && air) o.bsw = mix(only('water')); if (coil('Y_BSN') && air) o.bsn = '#7fa6bd';
  if (L.dest && (L.out > .3 || L.back > 0) && L.gap !== 'down') { const c = mix(L); o['d_' + L.gap] = c; if (L.gap === 'base') o[x.dv > .001 ? 'r_base' : 'w_base'] = c; if (L.gap === 'acid') o[x.da > .001 ? 'r_acid' : 'w_acid'] = c; }
  if (coil('Y_F1')) o.fill1 = mix(only('sc1')); if (coil('Y_F2')) o.fill2 = mix(only('dhf')); return o;
}

// ---------- 接线图 ----------
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s || 12}" text-anchor="${o.a || 'start'}" fill="${o.c || C.ink}"${o.b ? ' font-weight="600"' : ''}>${s}</text>`;
const L = (x0, y0, x1, y1, c, w = 2, d) => `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="${c}" stroke-width="${w}" fill="none"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
const B = (x, y, w, h, s, on, c, z = 11) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${on ? c : '#fff'}" stroke="${on ? c : '#7d8995'}" stroke-width="1.3"/>` + T(x + w / 2, y + h / 2 + z * .36, s, { a: 'middle', s: z, c: on ? '#fff' : C.ink });
// 触点：合着是一条直线，断开是抬起来的一片
const K = (x, y, w, on, c) => L(x, y, x + 6, y, c) + (on ? L(x + 6, y, x + w - 6, y, c, 2.6) : L(x + 6, y, x + w - 10, y - 11, C.off, 2.6)) + L(x + w - 6, y, x + w, y, c) + `<circle cx="${x + 6}" cy="${y}" r="2.6" fill="${c}"/><circle cx="${x + w - 6}" cy="${y}" r="2.6" fill="${c}"/>`;
export const DRAW = { T, L, B, K };
const SW = { ring: '磁性开关', exh: '磁性开关', arm: '磁性开关', dv: '阀位开关', door: '磁性开关', in: '阀位开关', out: '阀位开关', rob: '到位开关' };
export function wiring(M, W, d, q) {
  const S = []; let y = 6; const { live, air, src, val, coil } = q, dos = d.tags.filter((t) => W[t].k === 'DO' && t !== 'Y_HB'), head = (s, x) => { S.push(T(6, y + 13, s, { b: 1, s: 12.5 })); if (x) S.push(T(394, y + 13, x[0], { a: 'end', c: x[1], b: 1 })); };
  // 1. 电从哪来
  if (d.mech === 'plug') {                                                      // 交接信号的插头：一行一根，只写两头
    head('和机械手柜之间的线', ['看交接图纸', C.sub]); y += 22; for (const t of d.tags) { const w = W[t], o = w.k === 'DO', Y = y + 12; S.push(`<rect x="6" y="${Y - 10}" width="80" height="20" rx="3" fill="#2f3a45"/>`, T(14, Y + 4, `${w.card} · ${pad(w.ch + 1)}`, { c: '#fff', s: 11.5 }), L(86, Y, 128, Y, C.off), T(107, Y - 3, w.wire, { a: 'middle', s: 10.5, c: C.sub }), B(128, Y - 9, 44, 18, w.term, 0, C.off, 10.5), T(180, Y + 4, o ? '→' : '←', { c: C.sub }), T(196, Y + 4, w.name, { s: 11.5 }), T(394, Y + 4, o ? w.load : w.tag, { a: 'end', s: 11, c: C.sub })); y += 26; }
    return `<svg viewBox="0 0 400 ${y + 4}" role="img" aria-label="${d.n}的接线图">${S.join('')}</svg>`;
  }
  if (q.two && ['relay', 'rst', 'go'].includes(d.id)) {                          // 干燥腔：两级。复位合 K1（阀和加热），恢复才合 K2（门和锁）
    const p = !!val('X_PWR'), s = !!val('X_SAF'), m = q.mv, r = !!val('X_RST'), g = !!val('X_GO'), c = (k) => (k ? C.cmd : C.off); let Y = y + 40; head('第一级：复位以后，阀和加热有电有气', [s ? '吸合' : '放开', s ? C.fb : C.bad]);
    S.push(T(4, Y + 4, '+24V', { s: 11 }), L(34, Y, 48, Y, c(p)), K(48, Y, 60, true, c(p)), L(108, Y, 124, Y, c(p)), K(124, Y, 60, q.wd, c(p)), L(184, Y, 200, Y, c(p && q.wd)), K(200, Y, 60, r || s, c(p && q.wd)), L(260, Y, 290, Y, c(s)), B(290, Y - 11, 54, 22, 'K1', s, C.cmd), L(344, Y, 366, Y, C.off), T(370, Y + 4, '0V', { s: 11 }), T(78, Y + 20, '急停', { a: 'middle', s: 11, c: C.sub }), T(154, Y + 20, '看门狗', { a: 'middle', s: 11, c: C.sub }), T(230, Y + 20, s && !r ? 'K1 自己保持' : '复位按钮', { a: 'middle', s: 11, c: C.sub })); y += 74; Y = y + 40;
    head('第二级：恢复以后，门和锁才动得了', [m ? '吸合' : '放开', m ? C.fb : C.bad]); S.push(T(4, Y + 4, '+24V', { s: 11 }), L(34, Y, 48, Y, c(p)), K(48, Y, 76, s, c(p)), L(124, Y, 144, Y, c(s)), K(144, Y, 76, g || m, c(s)), L(220, Y, 260, Y, c(m)), B(260, Y - 11, 84, 22, 'K2 气控锁', m, C.cmd), L(344, Y, 366, Y, C.off), T(370, Y + 4, '0V', { s: 11 }), T(86, Y + 20, 'K1 合着', { a: 'middle', s: 11, c: C.sub }), T(182, Y + 20, m && !g ? 'K2 自己保持' : '恢复按钮', { a: 'middle', s: 11, c: C.sub })); y += 74;
  } else if (['emo', 'door', 'relay'].includes(d.id)) {
    const e = !!val('X_EMO'), g = !!val('X_DOOR'), w = q.wd ?? true, p = !!val('X_PWR'), c = (k) => (k ? C.cmd : C.off); head('安全回路：全接通才吸合', [val('X_SAF') ? '吸合' : '放开', val('X_SAF') ? C.fb : C.bad]); const Y = y + 40;
    S.push(T(4, Y + 4, '+24V', { s: 11 }), L(34, Y, 48, Y, c(p)), K(48, Y, 60, e, c(p)), L(108, Y, 128, Y, c(p && e)), K(128, Y, 60, g, c(p && e)), L(188, Y, 208, Y, c(p && e && g)), K(208, Y, 60, w, c(p && e && g)), L(268, Y, 296, Y, c(p && e && g)), B(296, Y - 11, 54, 22, 'K1', !!val('X_SAF'), C.cmd), L(350, Y, 366, Y, C.off), T(370, Y + 4, '0V', { s: 11 }), T(78, Y + 20, '急停', { a: 'middle', s: 11, c: C.sub }), T(158, Y + 20, '门', { a: 'middle', s: 11, c: C.sub }), T(238, Y + 20, '看门狗', { a: 'middle', s: 11, c: C.sub }), T(323, Y + 26, '安全继电器', { a: 'middle', s: 11, c: C.sub })); y += 76;
  } else if (dos.length || d.id === 'dump') {
    const p = !!val('X_PWR'), k = !!val('X_SAF'), Y = y + 34; head(d.id === 'dump' ? '它的线圈怎么得电' : '输出卡的电从哪来', [live ? '有电' : '没电', live ? C.fb : C.bad]);
    S.push(B(6, Y - 11, 84, 22, '24V 输出电源', p, C.cmd), L(90, Y, 130, Y, p ? C.cmd : C.off), K(130, Y, 76, k, p ? C.cmd : C.off), T(168, Y + 18, '安全继电器 K1', { a: 'middle', s: 11, c: C.sub }), L(206, Y, 262, Y, live ? C.cmd : C.off), d.id === 'dump' ? B(262, Y - 11, 70, 22, 'YV00', live, C.cmd) + L(332, Y, 366, Y, C.off) + T(370, Y + 4, '0V', { s: 11 }) : B(262, Y - 11, 132, 22, `${[...new Set(dos.map((t) => W[t].card))].join('、')} 公共端`, live, C.cmd)); y += 66;
  }
  // 2. 每一点一行：卡 → 线号 → 端子 → 现场
  const row = (t, dim) => {
    const w = W[t], v = val(t), out = w.k[1] === 'O', dig = w.k[0] === 'D', on = w.k === 'DO' ? coil(t) : dig ? !!v : true, c = !on ? C.off : out ? C.cmd : C.fb, Y = y + 36, u = w.on;
    head(`${dim ? '靠它确认：' : ''}${w.name}`, dig ? [w.k === 'DO' ? (v && !on ? '有命令，没有电' : on ? '有电' : '没电') : on ? '亮' : '灭', w.k === 'DO' && v && !on ? C.bad : on ? c : C.sub] : [`${(+v).toFixed(w.k === 'AO' || /^F/.test(t) ? 2 : 1).replace(/\.00?$/, '')} ${u}`, c]);
    S.push(`<rect x="6" y="${Y - 12}" width="86" height="24" rx="3" fill="#2f3a45"/><circle cx="17" cy="${Y}" r="4.2" fill="${on ? (out ? '#ffab4a' : '#5fe0a5') : '#5b6875'}"/>`, T(28, Y + 4, `${w.card} · ${pad(w.ch + 1)}`, { c: '#fff', s: 12 }), L(92, Y, 146, Y, c), T(119, Y - 5, w.wire, { a: 'middle', s: 11, c: C.sub }), B(146, Y - 9, 42, 18, w.term, 0, c, 11));
    if (w.k === 'DO') { const g = t === 'Y_IPA'; if (g) S.push(K(188, Y, 50, q.gas, v && live ? C.cmd : C.off), T(213, Y + 19, '气体触点', { a: 'middle', s: 11, c: C.sub })); else S.push(L(188, Y, 238, Y, c)); S.push(L(238, Y, 252, Y, c), B(252, Y - 12, 62, 24, w.load, on, C.cmd), L(314, Y, 366, Y, C.off), T(370, Y + 4, '0V', { s: 11 })); }
    else if (w.k === 'DI') S.push(L(188, Y, 240, Y, c), K(240, Y, 76, on, C.fb), L(316, Y, 358, Y, C.fb), T(361, Y + 4, '+24V', { s: 11 }), T(278, Y + 19, t === 'X_WAF' || t === 'X_WET' ? '光电开关' : /^X_(ZERO|SRV)/.test(t) ? '驱动器触点' : SW[M.devs.find((k) => k.id === w.dev).g] || (/^X_(RST|GO)/.test(t) ? '常开按钮' : '常闭触点'), { a: 'middle', s: 11, c: C.sub }));
    else S.push(L(188, Y, 252, Y, c), T(220, Y - 5, `${mA(M, t, v).toFixed(1)} mA`, { a: 'middle', s: 11, c }), B(252, Y - 12, 62, 24, w.k === 'AO' ? '设定口' : '变送器', 1, c), L(314, Y, 366, Y, C.off), T(370, Y + 4, '0V', { s: 11 }));
    y += t === 'Y_IPA' || w.k === 'DI' ? 62 : 58;
  };
  for (const t of d.tags) row(t); for (const t of d.see || []) row(t, 1);
  // 3. 气从哪来，或者电最后推动什么
  const t = dos[0], chain = (h, A, st) => { head(h, st); const n = A.length, g = 12, w = (388 - g * (n - 1)) / n, Y = y + 34; A.forEach(([s, on, k], i) => { const X = 6 + i * (w + g); S.push(B(X, Y - 12, w, 24, s, on, k || C.air, n > 4 ? 11 : 11.5)); if (i) S.push(L(X - g, Y, X, Y, A[i - 1][1] ? A[i - 1][2] || C.air : C.off, 3)); }); y += 58; };
  if (PNEU.includes(d.mech)) { const on = coil(t), s = q.state(d, W), gasOn = d.mech === 'suck' ? !on : on; chain('气路', [['气源', src], ['安全排气阀', air], [W[t].load, air && (d.mech === 'lock' || gasOn)], ...(d.mech === 'lock' ? [['气控锁', air && q.mv !== false]] : []), [d.mech === 'lock' ? '气缸' : d.mech === 'clamp' ? '夹爪气缸' : '阀头', air && (d.mech === 'lock' ? q.mv !== false : gasOn)]], [s[0], s[1] ? C.air : C.sub]); }
  if (d.id === 'dump') chain('气路', [['气源', src], ['安全排气阀', air], ['液体阀组', air], ['气缸组和锁', air]], [air ? '有气' : '没气', air ? C.air : C.bad]);
  if (d.id === 'air') chain('装在哪', [['气源', src], ['减压阀', src], ['气压开关', src], ['安全排气阀', air]], [src ? '气压够' : '气压不够', src ? C.air : C.bad]);
  if (d.mech === 'motor' || d.mech === 'fan') chain('电最后推动什么', d.mech === 'fan' ? [['KA1 继电器', coil(t), C.cmd], ['风机高速', q.state(d, W)[1], C.cmd]] : [['KM2 接触器', coil(t), C.cmd], ['电机', q.state(d, W)[1], C.cmd]], [q.state(d, W)[0], q.state(d, W)[1] ? C.cmd : C.sub]);
  if (d.mech === 'relief') chain('它不接电，也不接气', [['腔里的压力', 1, C.air], ['弹簧', q.state(d, W)[1], C.air], ['放空管', q.state(d, W)[1], C.air]], [q.state(d, W)[0], C.sub]);
  if (d.mech === 'heater') chain('电最后推动什么', [['KM1 接触器', coil(t), C.cmd], ['加热器', coil(t), C.cmd]], q.state(d, W)[1] ? ['在加热', C.cmd] : ['停着', C.sub]);
  if (d.mech === 'servo') chain('电最后推动什么', [['驱动器', !!val('X_SRV_OK'), C.cmd], ['电机', q.r.x.rpm > 1, C.cmd], ['转速和零速', 1, C.fb]], [q.state(d, W)[0], C.cmd]);
  return `<svg viewBox="0 0 400 ${y + 2}" role="img" aria-label="${d.n}的接线图">${S.join('')}</svg>`;
}
