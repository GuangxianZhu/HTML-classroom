// 交接页的数据从哪些 JSON 来：网页、自检、矩阵都用这一份
import fs from 'node:fs';
import { table, defaults } from './src/dry/model.js';
const js = (f) => JSON.parse(fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'));
export const raw = { W: { P: js('spec/参数.json'), R: js('spec/配方.json') }, D: { P: js('dry/spec/参数.json'), R: js('dry/spec/配方.json'), S: js('dry/spec/应对.json'), TT: js('dry/spec/时序表.json'), TB: js('dry/spec/物性.json') }, J: { ...js('link/交接.json'), sigs: js('map/交接图纸.json').sigs }, WQ: Object.fromEntries(js('spec/要求.json').items.map((q) => [q.id, q.name])), DQ: js('dry/spec/要求.json').items };
export const A = { W: raw.W, D: { ...raw.D, set: defaults(raw.D.R) }, J: raw.J, tb: table(raw.D.TB) };
