// 车和动力总成的模型都是“汽车模拟器”那边建的，这一页只管讲原理。课的外壳在 lesson.js
import carGlb from '../../../汽车模拟器/blender/out/car.glb';
import ptGlb from '../../../汽车模拟器/blender/out/pt_ehev.glb';
import specCar from '../../../汽车模拟器/blender/out/spec.json';
import specE from '../../../汽车模拟器/blender/out/spec_ehev.json';
import { Stage } from './stage.js';
import { makeLesson, makeSpec } from './lesson.js';

const $ = (id) => document.getElementById(id);
const spec = makeSpec(specE, specCar), stage = new Stage($('c'), spec, specCar);

function start() {
  const lesson = makeLesson(stage, spec, { side: $('side'), nav: $('nav'), tags: $('tags'), lg: $('lg'), slow: $('slow'), flab: $('flab'), canvas: $('c') }, (id) => {
    if (location.hash !== `#${id}`) { try { history.replaceState(null, '', `#${id}`); } catch (e) { location.hash = id; } }
  });
  const fromHash = () => lesson.find(location.hash.slice(1));
  window.addEventListener('hashchange', () => { const i = fromHash(); if (i !== lesson.index) lesson.go(i); });
  lesson.go(fromHash());
  let last = performance.now();
  window.__ready = true;
  window.__jump = () => { if (stage.fly) stage.fly.t = .999; };
  const loop = (t) => {
    const dt = Math.min((t - last) / 1000, .05); last = t;
    if (!document.hidden) lesson.tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

stage.init(carGlb, ptGlb).then(() => { $('loading').hidden = true; start(); }).catch((e) => {
  console.error(e);
  $('loading').firstElementChild.textContent = '三维模型载入失败。这个页面需要 WebGL，请换用支持硬件加速的浏览器，或打开浏览器的硬件加速选项后刷新。';
});
