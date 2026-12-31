// 干燥恢复页的数据从哪些 JSON 来：网页、自检、矩阵都用这一份
import fs from 'node:fs';
import { table, defaults } from './src/dry/model.js';
import { trayTime } from './src/back/run-backdry.js';
const js = (f) => JSON.parse(fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'));
export const raw = { P: js('dry/spec/参数.json'), R: js('dry/spec/配方.json'), S: js('dry/spec/应对.json'), TT: js('dry/spec/时序表.json'), Q: js('dry/spec/要求.json'), TB: js('dry/spec/物性.json'), B: js('back/干燥恢复.json') };
export const A = { P: { ...raw.P, ...raw.B.P }, R: raw.R, S: raw.S, TT: raw.TT, B: raw.B, tb: table(raw.TB), set: defaults(raw.R) }, facts = { tray: Math.floor(trayTime(A)), pcm: +A.tb.pcm(A.set.temp).toFixed(1) };
