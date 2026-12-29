// 界面：目录、时间轴、省一步、对比页。画面只由（幕、模式、时间）决定，所以进度条随便拖
import { phoneSheet } from '../../../手机抽屉/sheet.js';
import { act1 } from './act1.js';
import { act2 } from './act2.js';
import { act3 } from './act3.js';
import { act4 } from './act4.js';
import { act5 } from './act5.js';
import { Stage } from './stage.js';
import { LOAD } from './core.js';
import { PIC } from './pics.js';
const $ = (q) => document.querySelector(q), qs = new URLSearchParams(location.search), still = qs.has('still'), lite = qs.has('lite');
export const ACTS = [act1, act2, act3, act4, act5];
const ALL1 = { post: 1, beam: 1, lashL: 1, wrap: 1, tight: 1, knot: 1, load: 1 }, ALL4 = { cbar: 1, cage: 1, joint: 1, wire: 1, form: 1, pour: 1, cure: 1, strip: 1, load: 1 };
const VR = [1.24, 1.98, -.08, 28, 10, 1, .8], VF = [1.1, 1.25, 0, 22, 8, 1.7, 2.1], VJ = [-1.08, 1.94, 0, 26, 11, .85, .7], WR = [.22, 1.12, 0, 12, 7, 3.7, 2.5], WJ = [0, 1.25, 0, 14, 7, 3.6, 2.7];
const cmp = { id: 'cmp', name: '重点对比：绳子和扎丝', short: '对比', ready: true, dual: true, steps: [
  { key: 'c1', d: 4, t: '看起来都是“绑”', x: `上面压着同样的 ${LOAD} 公斤。一边梁靠<b>绳子</b>绑在柱子上，一边钢筋用<b>扎丝</b>绑着。`, views: [VR, VJ], tags: [[[1.3, 1.86, 0, '绳子', 1]], [[-1.0, 2.07, .06, '扎丝']]] },
  { key: 'c2', d: 5, t: '现在都拆掉', x: '第 1 幕把绳子剪断，第 4 幕把混凝土里的扎丝全部抽走。', views: [VF, VJ], tags: [[], []] },
  { key: 'c3', d: 5, t: '一个掉了，一个没事', x: '<b>绳子真的在扛重量</b>，剪断梁就掉。<b>扎丝只是固定位置</b>，混凝土硬了以后，扛重量的是钢筋和混凝土。', views: [WR, WJ], tags: [[], []] } ],
  names: ['第 1 幕　右柱的绳子', '第 4 幕　混凝土里的扎丝'], verdict: ['绳子没了，梁掉了', '扎丝没了，照样扛得住'],
  more: '<h3>为什么扎丝可以没有</h3><p>混凝土硬了以后，把每根钢筋从四面握住。钢筋跑不掉，也拔不出来，扎丝的活就干完了。</p><p>混凝土还是糊的时候可不行：没有扎丝，钢筋会被冲歪。第 4 幕的小演示能看到。</p><h3>一句话区分</h3><p>想知道一个零件受不受力，就问：<b>拿掉它，东西会不会掉？</b></p><p class="src">抽走硬混凝土里的扎丝是假想实验，真的做不到。扎丝不增加强度，依据见第 4 幕的“想深入”。</p>' };
// 五幕总对比：一幕一张卡片。ok / bad 是跳到哪一步
const SUM = { 1: { hold: '左边靠树杈<b>托住</b>，右边靠绳子勒紧的<b>摩擦力</b>', way: ['梁', '树杈和绳子', '柱子', '土里'], miss: '绳子不勒紧', bad: '梁顺着柱子滑到地上', ok: 7 }, 2: { hold: '梁<b>坐在</b>柱头上，凸榫卡住不让滑；横木把柱子拉住', way: ['梁', '柱头', '木柱', '石墩', '土里'], miss: '燕尾榫换成直榫', bad: '一晃，横木被拔出来，柱子倒了', ok: 5 }, 3: { hold: '梁头<b>压在垫块上</b>，再被砖墙夹住', way: ['梁', '垫块', '一大片砖', '墙脚', '地里'], miss: '不放垫块', bad: '梁头下面的砖被压碎', ok: 6 }, 4: { hold: '钢筋伸进柱子，和混凝土<b>连成一整块</b>', way: ['梁', '接头', '柱子', '基础', '地里'], miss: '梁筋不伸进柱子', bad: '接头裂开，梁整根掉下来', ok: 10 }, 5: { hold: '高强螺栓把两块钢板<b>夹死</b>，靠摩擦力', way: ['梁', '端板和螺栓', '钢柱', '底板', '基础', '地里'], miss: '少穿螺栓、不拧紧', bad: '接头张开，梁垂下去', ok: 10 } };
const all = { id: 'all', name: '五幕总对比', short: '总对比', ready: true, sheet: true, steps: [] };
const PAGES = [...ACTS, cmp, all], built = {};
const S = Object.assign(new Stage($('#gl'), { still, lite }), { dpr: +qs.get('dpr') || 0 }), A = S.eye($('#vA')), B = S.eye($('#vB')), get = (a) => built[a.id] ||= a.build(lite);
const cur = { act: null, fault: null, T: 0, play: false, stop: null, k: -1, xray: null }; let clock = 0;
const list = () => cur.fault ? cur.fault.steps : cur.act.steps, total = () => list().reduce((s, q) => s + q.d, 0), t0 = (k) => list().slice(0, k).reduce((s, q) => s + q.d, 0);
const where = () => { const L = list(); let t = cur.T, k = 0; while (k < L.length - 1 && t >= L[k].d - 1e-6) { if (cur.stop !== null && Math.abs(t - L[k].d) < 1e-6) break; t -= L[k].d; k++; } return [k, Math.min(1, t / L[k].d)]; };

function pose() {
  const L = list(), [k, u] = where(), st = L[k]; if (k !== cur.k) { cur.k = k; cur.xray = null; text(st, k); (st.views || [st.view]).forEach((v, i) => S.view([A, B][i], v)); }
  if (cur.act.dual) {
    const q = [k > 0 ? 1 : u, k > 1 ? 1 : k === 1 ? u : 0, k === 2 ? u : 0], pa = { ...ALL1, cut: q[1] > .1 ? Math.min(1, (q[1] - .1) * 1.05) : 0, hot: k ? 0 : 1 }, pb = { ...ALL4, unwire: q[1], hot: 0 }; pa.cut2 = q[1] > .3 ? Math.min(1, (q[1] - .3) * 1.3) : 0; if (k === 2) { pa.cut = pa.cut2 = 1; pb.path = Math.min(1, u * 2); pa.hot = 0; }
    get(act1).pose(pa); get(act4).pose(pb, { xray: true }); cur.flow = [[act1, 0], [act4, pb.path || 0]]; S.tags(A, k ? [] : st.tags[0]); S.tags(B, k ? [] : st.tags[1]);
    [['#cA', 0], ['#cB', 1]].forEach(([id, i]) => { $(id).textContent = k === 2 && u > .15 ? cmp.verdict[i] : cmp.names[i]; $(id).className = 'cap ' + (k === 2 && u > .15 ? (i ? 'ok' : 'bad') : ''); });
  } else {
    const p = { ...(cur.fault?.base || {}) }; L.forEach((q, i) => { if (i <= k) p[q.key] = i < k ? 1 : u; }); const X = cur.xray ?? !!st.xray, sc = get(cur.act); sc.pose(p, { xray: X, ghost: st.ghost }); cur.flow = [[cur.act, sc.show(p)]]; cur.ex = sc.extra || null; S.tags(A, u > .45 ? st.tags || [] : []);
    const h = sc.hud?.(p) || ''; $('#hud').hidden = !h; $('#hud').textContent = h; const can = cur.act.xray && (p.strip || p.pour >= 1 || p.short || p.dend); $('#xray').hidden = !can; $('#xray').setAttribute('aria-pressed', X); $('#xray').textContent = X ? '看外表' : '透视钢筋';
  }
  const r = $('#bar'); r.value = cur.T / total() * 1000; r.style.setProperty('--p', cur.T / total() * 100 + '%'); [...$('#ticks').children].forEach((o, i) => o.className = i === k ? 'on' : i < k ? 'did' : ''); S.dirty = S.moved = true; ui();
}
const text = (s, k) => { $('#no').textContent = `${cur.fault ? '省一步的后果　' : ''}第 ${k + 1} 步，共 ${list().length} 步`; $('#t').innerHTML = s.t; $('#x').innerHTML = s.x; };
const ui = () => { const [k, u] = where(), n = list().length, end = cur.T >= total() - 1e-3; const s = cur.play ? '暂停' : end ? '重播' : '播放'; if ($('#play').textContent !== s) $('#play').textContent = s; $('#prev').disabled = k === 0 && cur.T < .01; $('#next').disabled = end; };
function setT(t, { play = false, stop = null } = {}) { cur.T = Math.max(0, Math.min(total(), t)); cur.play = play; cur.stop = stop; pose(); }
const goStep = (k, play = true) => { cur.k = -1; const a = t0(k); setT(a, { play: play && !still }); cur.stop = a + list()[k].d; if (still) { cur.stop = null; } };
function open(id, { fault = null, step = 0, play = true } = {}) {
  const a = PAGES.find((q) => q.id === id); [...$('#nav').children].forEach((b) => b.setAttribute('aria-current', b.dataset.id === (id || 'home'))); { const n = $('#nav'), b = n.querySelector('[aria-current=true]'); if (b) n.scrollLeft = b.offsetLeft - n.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2; }
  $('#all').hidden = !a?.sheet; if (a?.sheet) { cur.act = null; cur.play = false; $('#home').hidden = true; $('#panel').inert = true; $('#all').scrollTop = 0; history.replaceState(null, '', '#all'); return; }
  if (!a || !a.ready) { cur.act = null; cur.play = false; $('#home').hidden = false; $('#panel').inert = true; history.replaceState(null, '', '#'); return; }
  $('#home').hidden = true; $('#panel').inert = false; $('#more').hidden = true; const same = cur.act === a; cur.act = a; cur.fault = fault ? a.faults.find((f) => f.id === fault) : null; cur.k = -1;
  $('#vB').hidden = !a.dual; for (const q of ['#views', '#panel']) $(q).classList.toggle('dual', !!a.dual); for (const q of ['#cA', '#cB']) $(q).hidden = !a.dual; for (const q of ['#hud', '#xray']) $(q).hidden = true;
  A.scene = get(a.dual ? act1 : a).scene; B.scene = a.dual ? get(act4).scene : null; if (!same) { A.fly = null; S.view(A, (a.steps[0].views || [a.steps[0].view])[0], true); } if (a.dual) S.view(B, a.steps[0].views[1], true);
  A.top = a.dual || a.badge || fault || a.id === '4' ? 52 : 8; B.top = 52; $('#badge').hidden = !a.badge; $('#badge').textContent = a.badge || ''; $('#warn').hidden = !cur.fault; $('#warn').textContent = '省了一步　破坏过程是示意'; $('#act').textContent = a.dual ? a.name : `第 ${a.id} 幕　${a.name}`; $('#moreIn').innerHTML = a.more;
  $('#ticks').replaceChildren(...list().map((s, i) => { const b = document.createElement('button'); b.style.flex = s.d; b.title = s.t; b.setAttribute('aria-label', `第 ${i + 1} 步 ${s.t}`); b.onclick = () => goStep(i); return b; }));
  const F = $('#faults'); F.replaceChildren(); const btn = (t, c, f) => { const b = document.createElement('button'); b.textContent = t; b.className = c; b.onclick = f; F.append(b); };
  if (cur.fault) btn('恢复正常', 'ok', () => { const k = a.steps.findIndex((s) => s.key === cur.fault.back); open(id, { step: k }); }); else for (const f of a.faults || []) btn(f.btn, 'bad', () => open(id, { fault: f.id })); btn('想深入', '', () => { $('#more').hidden = false; sheet.set('high'); });
  history.replaceState(null, '', '#' + id + (fault ? '-' + fault : step ? '-' + (step + 1) : '')); goStep(step, play); sheet.step();
}
$('#play').onclick = () => { if (cur.play) { cur.play = false; ui(); return; } const end = cur.T >= total() - 1e-3; if (end) cur.k = -1; setT(end ? 0 : cur.T, { play: true }); };
$('#next').onclick = () => { const [k, u] = where(); if (k < list().length - 1) goStep(k + 1); else setT(total()); };
$('#prev').onclick = () => { const [k, u] = where(); goStep(Math.max(0, u > .3 && !cur.play ? k - 1 : u > .3 ? k : k - 1)); };
$('#bar').oninput = (e) => setT(e.target.value / 1000 * total()); $('#xray').onclick = () => { const X = $('#xray').getAttribute('aria-pressed') === 'true'; cur.xray = !X; pose(); }; $('#close').onclick = () => { $('#more').hidden = true; };
$('#eye').onclick = () => { const s = list()[cur.k]; (s.views || [s.view]).forEach((v, i) => S.view([A, B][i], v)); };
addEventListener('keydown', (e) => { if (!cur.act || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight') $('#next').click(); else if (e.key === 'ArrowLeft') $('#prev').click(); else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('#play').click(); } else if (e.key === 'Escape') $('#more').hidden = true; });
const nav = (id, t, off) => { const b = document.createElement('button'); b.textContent = t; b.dataset.id = id; b.disabled = !!off; b.onclick = () => open(id === 'home' ? '' : id); $('#nav').append(b); }; nav('home', '目录'); PAGES.forEach((a) => nav(a.id, (a.dual || a.sheet ? '' : a.id + ' ') + a.short, !a.ready));
$('#cards').innerHTML = PAGES.map((a) => `<button data-id="${a.id}"${a.dual || a.sheet ? ' class="dk"' : ''}><b>${a.dual ? '重点对比' : a.sheet ? '全部看完再来' : '第 ' + a.id + ' 幕'}</b><strong>${a.dual ? '绳子和扎丝' : a.name}</strong><span>${a.dual ? '都是绑，一个受力，一个不受力' : a.sheet ? '靠什么停住，重量怎么走，省哪步会坏' : a.card}</span></button>`).join(''); $('#cards').onclick = (e) => { const b = e.target.closest('button'); if (b) open(b.dataset.id); };
$('#sum').innerHTML = ACTS.map((a) => { const q = SUM[a.id], f = a.faults[0].id, im = (k, t, c) => `<figure class="${c}">${PIC[a.id + k] ? `<img src="${PIC[a.id + k]}" alt="${t}" width="400" height="260">` : ''}<figcaption>${t}</figcaption></figure>`; return `<article><h3><i>第 ${a.id} 幕</i>${a.name}</h3><div class="pics">${im('ok', '做对了', 'ok')}${im('bad', '省了一步', 'bad')}</div><dl><dt>靠什么停住</dt><dd>${q.hold}</dd><dt>重量怎么走</dt><dd class="way">${q.way.map((w) => `<span>${w}</span>`).join('<s>→</s>')}</dd><dt>省哪步会坏</dt><dd><b class="r">${q.miss}</b>：${q.bad}</dd></dl><div class="row"><button data-go="${a.id}-${q.ok + 1}">看重量路线</button><button class="bad" data-go="${a.id}-${f}">看它怎么坏</button></div></article>`; }).join('');
$('#sum').onclick = (e) => { const b = e.target.closest('[data-go]'); if (b) { const [id, q] = b.dataset.go.split('-'); +q ? open(id, { step: +q - 1 }) : open(id, { fault: q }); } };
new ResizeObserver(() => { S.resize(); }).observe($('#views'));
function step(dt) {
  clock += dt; if (cur.act) { if (cur.play) { let n = cur.T + dt; if (cur.stop !== null && n >= cur.stop) { n = cur.stop; cur.play = false; } if (n >= total()) { n = total(); cur.play = false; } cur.T = n; pose(); } (cur.flow || []).forEach(([a, u]) => { get(a).flow.set(u ? Math.min(1, u * 1.6) : 0, clock); if (u) S.dirty = true; }); if (cur.ex) { cur.ex.set(cur.ex.k || 0, clock); if (cur.ex.k) S.dirty = true; } S.tick(dt); if (S.dirty) S.draw(); }
}
let last = 0; const loop = (t) => { step(Math.min(.1, (t - last) / 1000)); last = t; requestAnimationFrame(loop); }; if (!still) requestAnimationFrame(loop);
const sheet = phoneSheet({ stage: '#stage', panel: '#panel', scroll: '#body', foot: '#ctl', top: 'header', title: '#t', mid: .48, change: (q) => { const f = $('#faults'), at = q.on ? $('#body') : $('#ctl'); if (f.parentElement !== at) at.append(f); } }); // 手机上“省一步”那排按钮跟着文字滚，画面多留一点
$('#close').addEventListener('click', () => sheet.step('mid'));
const route = () => { const [id, q] = location.hash.slice(1).split('-'); if (!id) return open(''); if (id === 'all') return open('all'); const a = PAGES.find((x) => x.id === id), n = +q; a?.faults?.some((f) => f.id === q) ? open(id, { fault: q }) : open(id, { step: n > 0 ? Math.min(n, a.steps.length) - 1 : 0 }); };
addEventListener('hashchange', route); S.resize(); route(); $('#load').hidden = true;
window.__beam = { S, A, B, cur, open, PAGES, step, setT, total, t0, list, snap(id, fault, k, u) { open(id, { fault, play: false }); cur.k = -1; const L = list(); cur.stop = u >= 1 ? 0 : null; cur.T = t0(k) + L[k].d * u; pose(); (L[k].views || [L[k].view]).forEach((v, i) => S.view([A, B][i], v, true)); step(0); S.dirty = true; S.draw(); return L[k].t; } }; window.__ready = true;
