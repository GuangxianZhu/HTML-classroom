import * as L from './logic.js';
import {makeMars} from './lander3d.js';
import {still} from '../stage3.js';
import {$, $$, el, clamp, lerp, smooth, css, plot, font, loop, quiz, card, done, initBar, seen} from '../ui.js';
initBar();

// ---------- 三维画面：一个画面，两个位置，滚到哪就搬到哪
const view = el('div', {class: 'view'}), hud = el('div', {class: 'hud'}), say = el('div', {class: 'say', 'aria-live': 'off'});
const H = {}; for (const [k, n] of [['h', '离地'], ['v', '下降速度'], ['e', '发动机'], ['m', '触地记录'], ['s', '现在这一步']]) { H[k] = el('span', {}); hud.append(H[k].box = el('div', {}, el('small', {}, n), H[k])); }
view.append(hud, say);
const slots = Object.fromEntries($$('.slot').map(s => [s.dataset.slot, s])); slots.hero.append(view);
const W = makeMars(view), stName = Object.fromEntries(L.STATES.map(s => [s[0], s[1]]));
const mk = (res, name) => ({res, name, t: 0, play: false, slow: 1});
const P = {hero: mk(L.fly(L.ORIGINAL, L.RUNS[0])), lab: null}; let cur = 'hero';
const rate = f => f.t < 2.2 ? .75 : f.h > 130 ? 5 : f.h > 48 ? 2.4 : f.contact >= 0 ? 1 : .9;
const frame = (res, t) => {
  const a = res.frames, x = clamp(t / .05, 0, a.length - 1), i = Math.floor(x), p = a[i], q = a[Math.min(a.length - 1, i + 1)], k = x - i;
  return {...p, h: lerp(p.h, q.h, k), v: lerp(p.v, q.v, k), t};
};
function show() {
  const p = P[cur]; if (!p) return; const f = frame(p.res, p.t); W?.pose(f, p.t, p.res);
  H.h.textContent = `${f.h < 100 ? f.h.toFixed(1) : f.h.toFixed(0)} 米`; H.v.textContent = `${f.v.toFixed(1)} 米/秒`; H.e.textContent = f.on ? '开' : f.chute ? '还没点火' : '关'; H.m.textContent = f.mem ? '有：碰过地' : '没有'; H.s.textContent = f.contact >= 0 ? '已碰地' : stName[f.st];
  H.m.box.className = f.mem ? 'bad' : ''; H.e.box.className = f.on ? 'good' : !f.chute && f.contact < 0 ? 'bad' : '';
  const l = p.res.log.filter(x => x.t <= p.t + .01 && p.t - x.t < (x.h > 100 ? 9 : 3.2)).pop(), end = p.t >= p.res.tEnd - .1;
  say.textContent = end ? L.verdict(p.res) : l ? l.txt : ''; say.className = 'say' + (end ? p.res.out === 'safe' ? ' good' : ' bad' : l?.bad ? ' bad' : '');
  if (cur === 'hero') $('#h-t').value = p.t / p.res.tEnd * 1000;
}
const tick = dt => { const p = P[cur]; if (p?.play) { p.t += dt * rate(frame(p.res, p.t)) * p.slow; if (p.t >= p.res.tEnd - .06) { p.t = p.res.tEnd - .06; p.play = false; ended(); } } show(); };
if (W) W.S.onframe = tick; else { const lp = loop(view, tick); lp.go(); }
function ended() { if (cur === 'hero') { $('#h-play').textContent = '再播一遍'; done('s1'); } else report(); }
function mount(k) { if (cur === k || !P[k] && k === 'lab') return; cur = k; slots[k].append(view); show(); }
new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) mount(e.target.dataset.slot); }), {rootMargin: '-15% 0px -15% 0px'}).observe(slots.hero);
new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) mount('lab'); }), {rootMargin: '-15% 0px -15% 0px'}).observe(slots.lab);
const holdH = () => { slots.hero.style.minHeight = view.offsetHeight + 'px'; }; addEventListener('resize', holdH); setTimeout(holdH, 50);

const heroAt = t => { const r = P.hero.res; $('#h-tell').innerHTML = t < 2 ? '第 1 件事：<b>放腿。</b>注意脚上闪的红光，还有“触地记录”那一格。' : t < 30.2 ? '第 2 件事：<b>减速。</b>一切正常，除了那条没人擦掉的记录。' : t < r.tHit ? '第 3 件事：<b>到 40 米，开始查记录。</b>发动机关了。' : `撞上地面时约 ${r.vi.toFixed(0)} 米每秒，正常应该是 2.4 米每秒。`; };
$('#h-play').onclick = () => { mount('hero'); const p = P.hero; if (p.play) { p.play = false; $('#h-play').textContent = '接着播'; return; } if (p.t >= p.res.tEnd - .1) p.t = 0; p.play = true; $('#h-play').textContent = '暂停'; };
$('#h-slow').onclick = e => { const on = P.hero.slow === 1; P.hero.slow = on ? .3 : 1; e.currentTarget.setAttribute('aria-pressed', on); };
$('#h-40').onclick = () => { mount('hero'); P.hero.t = 29.2; P.hero.play = true; $('#h-play').textContent = '暂停'; };
$('#h-t').oninput = e => { mount('hero'); P.hero.play = false; $('#h-play').textContent = '接着播'; P.hero.t = e.target.value / 1000 * (P.hero.res.tEnd - .06); show(); };
setInterval(() => heroAt(P.hero.t), 200); heroAt(0);

// ---------- 信号放大镜
const sc = {w: 25, p: 3.5};
const scope = plot($('#scope'), .42, (c, w, h) => {
  const l = 14, r = w - 10, X = ms => l + (r - l) * ms / 60, top = 30, bot = h - 40, hi = top + 14, lo = bot - 8, a = 10 + sc.p, b = a + sc.w, ink = css('--ink'), line = css('--line'), dim = css('--ink3');
  c.fillStyle = css('--stop-soft'); c.fillRect(X(a), top, X(b) - X(a), bot - top);
  c.font = font(12.5); c.textAlign = 'center';
  let run = 0, latch = -1; const S = [];
  for (let t = 0; t <= 60; t += 10) { const on = t >= a && t < b; run = on ? run + 1 : 0; if (run >= 2 && latch < 0) latch = t; S.push([t, on]); c.strokeStyle = line; c.lineWidth = 1; c.beginPath(); c.moveTo(X(t), top); c.lineTo(X(t), bot); c.stroke(); c.fillStyle = dim; c.fillText(t, X(t), bot + 18); }
  c.fillText('毫秒', (l + r) / 2, bot + 34);
  c.strokeStyle = ink; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i <= 360; i++) { const t = i / 6, up = t >= a && t < b, e = up ? Math.exp(-(t - a) * .5) : Math.exp(-Math.max(0, t - b) * .8) * (t > b ? 1 : 0), y = up ? hi + Math.sin((t - a) * 2.6) * 12 * e : lo - Math.sin(t * 3.1) * 1.2 - e * 10 * Math.sin(t * 2.2); i ? c.lineTo(X(t), y) : c.moveTo(X(t), y); } c.stroke();
  for (const [t, on] of S) { c.beginPath(); c.arc(X(t), on ? hi : lo, 6, 0, 7); c.fillStyle = on ? css('--stop') : css('--panel'); c.fill(); c.strokeStyle = on ? css('--stop') : dim; c.lineWidth = 2; c.stroke(); }
  c.textAlign = 'left'; c.fillStyle = css('--stop'); c.font = font(13, 700); c.fillText('“碰到了”', Math.min(X(a) + 2, r - 60), top - 9);
  if (latch >= 0) { c.strokeStyle = css('--stop'); c.lineWidth = 2.5; c.beginPath(); c.moveTo(X(latch - 10), hi + 18); c.lineTo(X(latch - 10), hi + 25); c.lineTo(X(latch), hi + 25); c.lineTo(X(latch), hi + 18); c.stroke(); c.textAlign = 'center'; c.fillText('连续两次', X(latch - 5), hi + 42); }
}, 190, 300);
function scUpd() {
  $('#sc-wo').textContent = sc.w + ' 毫秒'; $('#sc-po').textContent = '+' + sc.p.toFixed(1) + ' 毫秒'; const n = L.hits(sc.w, 10 + sc.p), t = $('#sc-tell'), ch = Math.round(L.chance(sc.w) * 100);
  t.className = 'tell ' + (n >= 2 ? 'bad' : 'good'); t.innerHTML = (n >= 2 ? `<b><i class="lamp stop"></i>混过去了。</b>程序看到 ${n} 次“碰到了”，记下：已着陆。` : `<b><i class="lamp go"></i>挡住了。</b>只看到 ${n} 次，不算数。`) + ` 抖 ${sc.w} 毫秒，随便落在哪个时刻，有 ${ch}% 的机会混过去。`; scope();
}
$('#sc-w').oninput = e => { sc.w = +e.target.value; scUpd(); }; $('#sc-p').oninput = e => { sc.p = e.target.value / 10; scUpd(); }; scUpd();
let D = null; const dots = plot($('#dots'), .2, (c, w, h) => { if (!D) return; const n = 25, g = Math.min(w / n, 26), x0 = (w - g * n) / 2; D.forEach((b, i) => { c.beginPath(); c.arc(x0 + g * (i % n + .5), g * (Math.floor(i / n) + .7), g * .34, 0, 7); c.fillStyle = b ? css('--lamp-stop') : css('--lamp-off'); c.fill(); }); }, 74);
$('#dots').hidden = true;
$('#sc-100').onclick = () => { D = Array.from({length: 100}, () => L.hits(5 + Math.random() * 28, 10 + Math.random() * 10) >= 2); $('#dots').hidden = false; dots(); const k = D.filter(Boolean).length; $('#sc-tell').className = 'tell bad'; $('#sc-tell').innerHTML = `<b>100 次里混过去 ${k} 次。</b>抖动长度在 5 到 33 毫秒之间随机。靠“连续两次”这道过滤，挡不住。`; };

// ---------- 找丢掉的那句
$$('#req .s').forEach((b, i) => { b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }; b.onclick = () => {
  const t = $('#req-tell'); t.hidden = false;
  if (i === 2) { $$('#req .s').forEach(x => x.classList.remove('wrong')); b.classList.add('right'); t.className = 'tell good'; t.innerHTML = '<b>就是这句。</b>软件组没见过它，自然不会去想“之前的记录要不要清掉”。测试照着软件需求测，也没人测这一条。一句话从上一层掉到下一层的缝里，后面每一关都看不见它。'; $('#fix').hidden = false; done('s2'); }
  else { b.classList.add('wrong'); t.className = 'tell'; t.innerHTML = '这句第二份里有。再找找，有一句在第二份里完全没有。'; }
}; });
const FIX = [
  ['到 40 米以前，不使用触地信号。', 'warn', '比没有强。但“不使用”有两种理解：不看，或者看了、记了、先不用。1999 年的程序就是第二种。'],
  ['软件应当防止误触发。', 'bad', '听着对，没法照着写，也没法测。什么算误触发？防到什么程度？各人想各人的。'],
  ['到 40 米时，先把触地记录清零，再开始判断。40 米以上读到的触地信号一律不保留。', 'good', '什么时候、做什么、旧的怎么处理，都写了。测试也有了：40 米以上给一个假信号，看它记没记住。'],
];
FIX.forEach(([t, c, w]) => $('#fix-o').append(el('button', {class: 'btn', type: 'button', onclick(e) { $$('#fix-o .btn').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); const r = $('#fix-tell'); r.hidden = false; r.className = 'tell ' + c; r.innerHTML = `<b>${{warn: '还差一点。', bad: '不行。', good: '好需求。'}[c]}</b>${w}`; }}, t)));

// ---------- 状态事件表
let T = {}, sel = null, last = null, ran = {}, blame = null;
const lab = (id, k) => L.OPT[id].find(o => o.k === k)?.s;
function table() {
  const t = $('#tab'); t.replaceChildren(el('thead', {}, el('tr', {}, el('th', {}, '事件'), L.STATES.map(s => el('th', {scope: 'col'}, s[1])))), el('tbody', {}, L.EVENTS.map(([e, n, src]) => el('tr', {}, el('th', {scope: 'row', html: `<small>${src}</small>${n}`}), L.STATES.map(([s]) => {
    const id = `${e}.${s}`, g = L.GIVEN[id], v = T[id];
    return el('td', {}, el('button', {type: 'button', class: 'cell' + (g ? ' given' : v ? '' : ' empty') + (sel === id ? ' on' : '') + (blame === id ? ' bad' : last && id in last.used ? ' hit' : ''), 'aria-label': `${stName[s]}，${n}：${g ? g[0] : v ? lab(id, v) : '空着'}`, onclick() { sel = sel === id ? null : id; table(); picker(); }}, g ? g[0] : v ? lab(id, v) : '空'));
  })))));
}
function picker() {
  const p = $('#pick'); p.hidden = !sel; if (!sel) return; const [e, s] = sel.split('.'), ev = L.EVENTS.find(x => x[0] === e), st = L.STATES.find(x => x[0] === s), g = L.GIVEN[sel];
  p.replaceChildren(el('p', {}, `${st[1]}（${st[2]}），${ev[1]}。怎么办？`), g ? el('div', {}, `${g[0]}：${g[1]}`) : el('div', {class: 'row'}, L.OPT[sel].map(o => el('button', {class: 'btn', type: 'button', 'aria-pressed': T[sel] === o.k, onclick() {
    T[sel] = o.k; last = null; blame = null; ran = {}; const rest = L.CELLS.find(c => !T[c]); sel = rest || null; table(); picker(); runs();
  }}, o.t))));
}
function runs() {
  $('#runs').replaceChildren(...L.RUNS.map((r, i) => el('li', {}, el('button', {class: 'btn', type: 'button', 'aria-pressed': P.lab?.name === r.id, onclick() { start(r); }}, el('i', {class: 'lamp ' + (ran[r.id] ? ran[r.id].out === 'safe' ? 'go' : 'stop' : '')}), el('b', {}, `试飞 ${i + 1}：${r.name}`), el('small', {}, r.sub)))));
}
function start(r) { sel = null; picker(); last = null; blame = null; table(); P.lab = mk(L.fly(T, r), r.id); P.lab.play = true; runs(); mount('lab'); $('#l-tell').className = 'tell'; $('#l-tell').textContent = '正在飞……'; slots.lab.scrollIntoView({block: 'start', behavior: still ? 'auto' : 'smooth'}); }
function report() {
  const p = P.lab, r = p.res; last = r; ran[p.name] = r; blame = r.cause?.id || null; table(); runs(); const t = $('#l-tell'), empty = L.CELLS.filter(c => !T[c]).length, all = L.RUNS.every(x => ran[x.id]?.out === 'safe'), nm = id => { const [e, s] = id.split('.'); return `“${stName[s]} × ${L.EVENTS.find(x => x[0] === e)[1]}”`; };
  if (r.out === 'safe') {
    const luck = Object.entries(r.used).filter(([, k]) => !k).map(([id]) => id), saved = r.log.some(l => l.bad && l.id);
    t.className = 'tell good'; t.innerHTML = `<b>${L.verdict(r)}。</b>` + (luck.length ? `不过 ${luck.map(nm).join('、')} 还空着，这次碰巧没事。` : saved ? '前面有一格留了隐患，被后面那一格接住了。两道保险，少一道就看运气。' : '用到的格子都接住了。') + (all && !empty ? ' <b>四次全过，表也填满了。这张表可以交出去了。</b>' : all ? ` 四次全过，还有 ${empty} 格空着，补上它。` : ' 换一次试飞试试。');
    if (all && !empty) done('s4');
  } else { t.className = 'tell bad'; t.innerHTML = `<b>${L.verdict(r)}。</b>` + (r.cause ? `问题出在 ${nm(r.cause.id)}：${r.cause.why} 表里标红的就是它，改完再飞。` : '这次没有单独一格要背锅。'); }
}
$('#t-orig').onclick = () => { T = {...L.ORIGINAL}; sel = null; last = null; blame = null; ran = {}; table(); picker(); runs(); $('#l-tell').className = 'tell warn'; $('#l-tell').textContent = '这张表每格都写了，看着挺完整。飞一下试飞 1 和试飞 3。'; };
$('#t-clear').onclick = () => { T = {}; sel = null; last = null; blame = null; ran = {}; table(); picker(); runs(); };
$('#l-play').onclick = () => { if (!P.lab) return start(L.RUNS[0]); mount('lab'); P.lab.t = 0; P.lab.play = true; };
$('#l-skip').onclick = () => { if (!P.lab) return start(L.RUNS[0]); mount('lab'); P.lab.t = P.lab.res.tEnd - .06; P.lab.play = false; show(); report(); };
table(); runs();

// ---------- 机械臂
import('./arm.js').then(m => m.arm(done));

seen($('#s3 .motto'), () => done('s3'));
quiz($('#quiz'), [
  {q: '放腿时来了触地信号。只写“不理”，不写“清掉记录”，行不行？', o: ['行，反正当时什么动作都没有', '不行，它可能留在记录里，后面才发作', '行，只要后面某一格会清掉就完全不用管'], a: 1, w: ['当时没动作，看着最安全。隔了三十秒才炸的问题，查起来最费劲。', '这就是着陆器的故事。“不理”要写清楚：连记录也不留。', '后面那一格确实能接住。但两格由两个人写时，谁都会以为对方清了。写的时候两边都写，才叫两道保险。']},
  {q: '高度雷达坏了，只剩最后 20 米。最好的决定是？', o: ['马上关发动机，出故障就该停', '按推算的高度，算到 0 就关', '保持慢速，等触地信号来关'], a: 2, w: ['在地面上“出故障就停”常常是对的。在天上，停下来就是掉下去。往哪边倒才安全，每一步都不一样。', '推算总有误差。差 3 米，就是从 3 米高掉下去。', '一个信号没了，由另一个信号接班，前提是先把速度降到碰地也没事。']},
  {q: '同事说：“这种情况不会发生，表里就不写了。”你会？', o: ['同意，写了占地方', '请他把“不会发生”和理由一起写进格子', '改成弹一个报警'], a: 1, w: ['空格和“不会发生”看着一样，意思差很多。空格是没想过。', '理由写下来，别人才能查。哪天理由不成立了，马上知道该回来改哪一格。', '不会发生的事真的发生了，说明前面的理由破了。先写理由，再决定要不要报警。']},
]);
card($('#card'), '状态和事件：动手前过一遍', ['状态写全了吗？机器此刻只能待在其中一个吗？', '四个来源都找过了吗：传感器、时间、坏了、人？', '同一个信号，在每一步里各是什么意思？', '从哪一步开始看它？看之前，旧记录清掉了吗？', '还有空格吗？写“不会发生”的，理由写了吗？', '上一层的要求，每一句都传到下一层了吗？']);

if (still) window.__ch = {P, L, W, show, mount, start: i => start(L.RUNS[i]), set(t, k = cur) { mount(k); P[k].t = t; P[k].play = false; W.S.draw(0); }, table(x) { T = {...x}; table(); runs(); }, skip() { $('#l-skip').click(); }};
