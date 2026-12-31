// 恢复页的数据从哪些 JSON 来：网页、自检、矩阵都用这一份
import fs from 'node:fs';
const js = (f) => JSON.parse(fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'));
export const raw = { P: js('spec/参数.json'), R: js('spec/配方.json'), S: js('spec/应对.json'), B: js('back/恢复.json'), WQ: Object.fromEntries(js('spec/要求.json').items.map((q) => [q.id, q.name])), WALM: Object.fromEntries(Object.entries(js('spec/时序.json').alarms).map(([k, v]) => [k, v.name])) };
export const A = { P: { ...raw.P, ...raw.B.P }, R: raw.R, S: raw.S, B: raw.B };
