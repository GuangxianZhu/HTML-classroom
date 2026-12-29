// 站点导航、步骤、解锁，以及把模型装进舞台。
import { phoneSheet } from '../../../手机抽屉/sheet.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import products from '../dist/models.glb';
import machines from '../dist/machines.glb';
import { createStage } from './stage.js';
import { glb, productViews } from './views_product.js';
import { microViews } from './views_micro.js';
import { factoryViews } from './views_factory.js';
import { $, el } from './ui.js';
import { st1, st2, st3 } from './stations_a.js';
import { st4, st5, st6, st7, st8 } from './stations_b.js';
import { st9, st10, st11, st12 } from './stations_c.js';

const ST = [st1, st2, st3, st4, st5, st6, st7, st8, st9, st10, st11, st12];
// 工序条：第二项 true 表示普通 DRAM 也有这一步
const PIPE = [['做晶体管', true], ['挖深孔', false], ['填铜', false], ['布线', true], ['磨薄', true], ['露出铜', false], ['测试', true], ['叠起来', false], ['灌胶切开', true], ['装到处理器旁', false]];
const Q = new URLSearchParams(location.search), manual = Q.has('manual');

const load = (bin) => new Promise((ok, no) => {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  l.parse(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), '', ok, no);
});
// 打不开 WebGL 时，文字和实验照常能用
const blank = () => { const nop = () => {}; const api = new Proxy({}, { get: () => nop }); return { show: nop, zoom: nop, advance: nop, api: () => api, setFrame: nop, text: nop, settle: nop, dirty: nop, info: () => ({}) }; };

const nav = $('#nav'), body = $('#body'), foot = $('#foot'), dots = $('#dots'), prev = $('#prev'), next = $('#next');
let stage, si = 0, pi = 0, cur = null; const open = new Set(), seen = new Set();
// 带 gate 的那一步有猜题，答了（或点“不猜了”）才放行后面的步骤
const gate = (s) => ST[s].steps.findIndex((x) => x.gate), locked = (s, p) => gate(s) >= 0 && p > gate(s) && !open.has(ST[s].key);

ST.forEach((s, i) => {
  if (i === 0) nav.append(el('<span class="grp">先比一比</span>'));
  if (i === 3) nav.append(el('<span class="grp">再看怎么造</span>'));
  const b = el(`<button type="button"><i>${i + 1}</i>${s.nav}</button>`); b.addEventListener('click', () => go(i, 0)); nav.append(b);
});
const pipe = $('#pipe');
PIPE.forEach(([t, both]) => pipe.append(el(`<li class="${both ? 'both' : 'only'}">${t}</li>`)));

const sheet = phoneSheet({ stage: '#stage', panel: '#panel', scroll: '#in', foot: '#foot', top: 'header', title: '#title', mid: .42 });
function go(s, p, keep) {
  sheet.step();
  si = s; pi = locked(s, p) ? gate(s) : p; const S = ST[si], step = S.steps[pi]; if (pi === S.steps.length - 1) seen.add(si);
  [...nav.querySelectorAll('button')].forEach((b, i) => { b.setAttribute('aria-current', i === si ? 'step' : 'false'); b.classList.toggle('seen', seen.has(i)); });
  const nb = nav.querySelectorAll('button')[si]; nav.scrollTo({ left: nb.offsetLeft - nav.clientWidth / 2 + nb.offsetWidth / 2, behavior: manual ? 'auto' : 'smooth' });
  $('#pipebox').hidden = S.pipe == null; [...pipe.children].forEach((li, i) => { li.classList.toggle('on', i === S.pipe || (S.pipe === 0 && i < 1)); li.classList.toggle('past', S.pipe != null && i < S.pipe); });
  if (S.pipe != null) { const li = pipe.children[S.pipe]; pipe.scrollTo({ left: li.offsetLeft - pipe.clientWidth / 2 + li.offsetWidth / 2 }); }
  stage.setFrame(null);
  const c = cur = {
    stage, spec: step.view,
    view(v) { if (cur !== c) return; c.spec = v; stage.show(v); },
    api: (k) => stage.api(k),
    anim(fn) { if (cur === c) stage.setFrame(fn && ((dt) => { const on = fn(dt); if (!on) stage.setFrame(null); return true; })); },
    row(h) { const r = el('<div class="acts"></div>'); h.append(r); return r; },
    unlock() { open.add(S.key); try { sessionStorage.setItem('hbm-open', [...open].join()); } catch { /* 隐私模式 */ } if (cur === c) paintFoot(); },
  };
  $('#kick').textContent = `第 ${si + 1} 站`; $('#title').textContent = S.title;
  body.innerHTML = `<h2>${step.t}</h2><div class="txt">${step.html || ''}</div><div class="ui"></div>`;
  c.view(step.view); if (step.ui) step.ui($('.ui', body), c);
  paintFoot(); if (!keep) $('#panel').scrollTop = 0;
  if (!manual) history.replaceState(null, '', `#${si + 1}.${pi + 1}`);
}
function paintFoot() {
  const S = ST[si], last = pi === S.steps.length - 1, lock = !last && locked(si, pi + 1);
  dots.innerHTML = ''; S.steps.forEach((x, i) => { const b = el(`<button type="button" aria-label="第 ${i + 1} 步" aria-current="${i === pi ? 'step' : 'false'}"></button>`); b.disabled = locked(si, i); b.addEventListener('click', () => go(si, i)); dots.append(b); });
  prev.disabled = si === 0 && pi === 0;
  next.disabled = lock; next.textContent = lock ? '先猜一下' : last ? (si === ST.length - 1 ? '从头再看' : `下一站：${ST[si + 1].nav}`) : '下一步';
}
next.addEventListener('click', () => { const S = ST[si]; if (pi < S.steps.length - 1) go(si, pi + 1); else go((si + 1) % ST.length, 0); });
prev.addEventListener('click', () => { if (pi > 0) go(si, pi - 1); else if (si > 0) go(si - 1, ST[si - 1].steps.length - 1); });
addEventListener('keydown', (e) => { if (/INPUT|BUTTON|SUMMARY|A/.test(e.target.tagName)) return; if (e.key === 'ArrowRight' && !next.disabled) next.click(); if (e.key === 'ArrowLeft' && !prev.disabled) prev.click(); });
$('#zin').addEventListener('click', () => stage.zoom(1.3)); $('#zout').addEventListener('click', () => stage.zoom(1 / 1.3));

(async () => {
  try { (sessionStorage.getItem('hbm-open') || '').split(',').filter(Boolean).forEach((k) => open.add(k)); } catch { /* 隐私模式 */ }
  try {
    const all = await Promise.all([load(products), load(machines)]);
    all.forEach((g) => [...g.scene.children].forEach((o) => { glb[o.name] = o; }));
    stage = createStage($('#gl'), $('#over'), { ...productViews, ...microViews, ...factoryViews }, { manual, fine: Q.has('coarse') ? false : undefined });
  } catch (e) { console.error(e); stage = blank(); $('#nogl').hidden = false; }
  const m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash), s = m ? Math.min(ST.length, Math.max(1, +m[1])) - 1 : 0, p = m && m[2] ? Math.max(1, +m[2]) - 1 : 0;
  if (Q.has('open')) ST.forEach((x) => open.add(x.key));
  go(s, Math.min(p, ST[s].steps.length - 1)); $('#load').remove();
  window.__hbm = { stage, go, ST, count: ST.map((x) => x.steps.length) };
})();
