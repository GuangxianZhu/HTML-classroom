// 截图专用的精简页：只有三维舞台，不带实验台和文字，软件渲染也快。由 snapshot.mjs 使用。
import glb from '../dist/flowmeters.glb.gz';
import spec from '../../blender/out/spec.json';
import { createStage } from './stage.js';
window.__fm = createStage({ canvas: document.querySelector('#gl'), glb, spec, pinsEl: document.querySelector('#pins'), onPin() {}, onValues() {} });
