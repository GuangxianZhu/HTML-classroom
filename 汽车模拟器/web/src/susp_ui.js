// 前悬架的侧栏：跳动滑块、四个数字、两条曲线、杆长表、零件说明。三维在 susp.js。
import { SUSP_PARTS, SUSP_VIEWS, RODS, MAXT } from './susp.js';

const sg = (v, n) => { const x = Math.abs(v) < .5 * 10 ** -n ? 0 : v; return `${x < 0 ? '−' : x > 0 ? '+' : ''}${Math.abs(x).toFixed(n)}`; };
const WM = ['实体', '透明', '隐藏'];

export function suspPanel(st, $) {
  const press = (id, on) => $(id).setAttribute('aria-pressed', on), hint = () => { $('suspHint').hidden = true; };
  // 曲线：点哪跳到哪
  const chart = (el, key, lo, hi, ticks, dec) => {
    const W = 340, H = 122, L = 34, R = 10, T = 10, B = 20, x = (t) => L + (t + MAXT) / (2 * MAXT) * (W - L - R), y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img">${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="${v ? 'gr' : 'ax'}"/><text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v ? sg(v, dec) : 0}</text>`).join('')}`
      + `${[-80, -40, 0, 40, 80].map((t) => `<text x="${x(t)}" y="${H - 5}" text-anchor="${t === 80 ? 'end' : 'middle'}">${t ? sg(t, 0) : 0}</text>`).join('')}<path d="${st.sweep.map((s, i) => `${i ? 'L' : 'M'}${x(s.travel).toFixed(1)} ${y(s[key]).toFixed(1)}`).join('')}" class="ln"/><line class="cur" y1="${T}" y2="${H - B}"/><circle r="5" class="pt"/></svg>`;
    const svg = el.firstChild, c = svg.querySelector('.pt'), l = svg.querySelector('.cur');
    const go = (e) => { const r = svg.getBoundingClientRect(); st.stop(); st.setTravel(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * 2 * MAXT - MAXT); };
    svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); go(e); }); svg.addEventListener('pointermove', (e) => { if (e.buttons) go(e); });
    return (s) => { c.setAttribute('cx', x(s.travel)); c.setAttribute('cy', y(s[key])); l.setAttribute('x1', x(s.travel)); l.setAttribute('x2', x(s.travel)); };
  };
  const marks = [chart($('chCam'), 'camber', -3.2, 1.2, [1, 0, -1, -2, -3], 0), chart($('chToe'), 'toe', -.22, .22, [.2, .1, 0, -.1, -.2], 1)];
  $('suspTiles').innerHTML = [['cam', '外倾角', '°'], ['toe', '前束角', '°'], ['dmp', '减震器长', 'mm'], ['mr', '杠杆比', '']].map(([k, n, u]) => `<div class="tile"><div class="k">${n}</div><div class="v"><span id="sv_${k}"></span><small>${u}</small></div></div>`).join('');
  $('rods').innerHTML = RODS.map(([n], i) => `<tr><td>${n}</td><td id="rod${i}"></td><td id="rerr${i}"></td></tr>`).join('');
  const up = st.kin.solve(MAXT), dn = st.kin.solve(-MAXT), z = st.kin.solve(0), toe = st.sweep.map((s) => s.toe), mr = st.leverage();
  $('suspFacts').innerHTML = [
    ['结论', `车轮往上跳 80 mm，外倾角从 ${sg(z.camber, 1)}° 变到 ${sg(up.camber, 1)}°；往下 80 mm 变到 ${sg(dn.camber, 1)}°。上叉臂比下叉臂短，画的圆弧弯得急，把车轮上沿往里拉。过弯时车身往外歪，外侧车轮正好需要这个角度，轮胎才能平贴地面。`],
    ['结论', `前束角一直在 ${sg(Math.min(...toe), 2)}° 到 ${sg(Math.max(...toe), 2)}° 之间，几乎不变。转向拉杆的长度和位置是照着叉臂配的，所以过坎时车不会自己跑偏。`],
    ['结论', `车轮走 1 mm，减震器只走约 ${mr.toFixed(2)} mm，因为它斜着装、下端拧在叉臂中间。弹簧要按这个比例做得更硬。`],
    ['算法', '曲线由硬点位置按“杆长不变”解出来。硬点是原创设定，不对应哪一款车；衬套当成刚性的铰链，没算橡胶变形。'],
  ].map(([t, x]) => `<li><span class="tag ${t === '结论' ? 't1' : 't2'}">${t}</span>${x}</li>`).join('');

  st.onChange = (s) => {
    const t = st.travel, el = $('trav');
    el.value = t; el.style.setProperty('--p', `${(t + MAXT) / (2 * MAXT) * 100}%`); $('travOut').textContent = `${sg(t, 0)} mm`;
    $('sv_cam').textContent = sg(s.camber, 2); $('sv_toe').textContent = sg(s.toe, 2); $('sv_dmp').textContent = s.damper.toFixed(1); $('sv_mr').textContent = st.leverage().toFixed(2);
    st.rods().forEach(([l, d], i) => { $(`rod${i}`).textContent = l.toFixed(2); $(`rerr${i}`).textContent = Math.abs(d).toFixed(3); });
    marks.forEach((m) => m(s));
    press('suspPlay', !!st.playing);
  };
  $('trav').addEventListener('input', (e) => { st.stop(); st.setTravel(+e.target.value); hint(); });
  const setEx = (v) => { $('suspExp').value = v; $('suspExp').style.setProperty('--p', `${v}%`); $('suspExpOut').textContent = `${v}%`; st.setExplode(v / 100); };
  $('suspExp').addEventListener('input', (e) => setEx(+e.target.value));
  $('suspExp').addEventListener('change', () => st.setView(st.view));                     // 松手后把镜头退到装得下
  $('suspPlay').addEventListener('click', () => { if (st.playing) st.stop(); else { if (st.exTo) { setEx(0); st.setView(st.view); } st.play(); press('suspPlay', true); hint(); } });
  $('suspZero').addEventListener('click', () => { st.stop(); st.setTravel(0); });
  $('suspWheel').addEventListener('click', () => { st.setWheel((st.wheelMode + 1) % 3); $('suspWheel').textContent = `车轮：${WM[st.wheelMode]}`; });
  $('suspLines').addEventListener('click', () => { st.setLines(!st.lines); press('suspLines', st.lines); });
  $('suspViews').innerHTML = Object.entries(SUSP_VIEWS).map(([k, [n]]) => `<button data-sv="${k}" aria-pressed="${k === st.view}">${n}</button>`).join('');
  $('suspViews').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.setView(b.dataset.sv); $('suspViews').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });

  const show = (id, name = '') => {
    st.select(id); const p = SUSP_PARTS.find((x) => x[0] === id);
    $('suspCard').innerHTML = p ? `<h3>${p[1]}${name && name !== p[1] ? `：${name}` : ''}</h3><p>${p[3]}</p>` : '<h3>双叉臂前悬架</h3><p>上下两根叉臂夹着转向节，车轮只能沿着它们定好的弧线上下走。按住车轮上下拖，看它们怎么一起动；点零件，这里会说它是干什么的。</p>';
    $('suspParts').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sp === id));
  };
  $('suspParts').innerHTML = SUSP_PARTS.map(([id, n]) => `<button data-sp="${id}" aria-pressed="false">${n}</button>`).join('');
  $('suspParts').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.sp === st.sel ? '' : b.dataset.sp); });
  st.onPick = (id, name) => show(SUSP_PARTS.some((p) => p[0] === id) ? id : '', name);
  st.onGrab = hint;
  show(''); st.onChange(st.state);
}
