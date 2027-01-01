// 记录页的数据从哪些 JSON 来：网页、自检、示范班次都用这一份。机台就是管理页那一台
import fs from 'node:fs';
import { raw as man } from './man-spec.mjs';
import { makeBook } from './src/man/recipe.js';
const js = (f) => JSON.parse(fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'));
export const M = js('rec/记录.json'), raw = { ...man, N: M, AL: { ...js('spec/时序.json').alarms, ...man.B.alm } };
export const A = { P: { ...man.P, ...man.B.P, ...man.M.P, ...M.P }, R: man.R, S: man.S, B: man.B, M: man.M };
export const rcpOf = () => { const K = makeBook(A.R, man.M.fields), q = K.live; return { id: q.id, sum: K.sign(q.val), R: K.recipe(q) }; };
