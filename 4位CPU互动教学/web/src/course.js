// 课表：三段连着编号，界面、网址 #课号、文案里的 {{key}} 都从这里来。
import { BASICS } from './basics.js';
import { FLOW } from './flow.js';
import { CHAPTERS } from './chapters.js';

export const PARTS = [
  { name: '基础', say: '开关怎么变成会算数的机器', list: BASICS },
  { name: '指令', say: '机器怎么照着指令自己干活', list: FLOW },
  { name: '原电路', say: '选看：完整电路和细节', list: CHAPTERS },
];
export const COURSE = PARTS.flatMap((p, part) => p.list.map((lesson) => ({ lesson, part })));
export const PART_START = PARTS.map((_, i) => COURSE.findIndex((c) => c.part === i));
const NO = Object.fromEntries(COURSE.map((c, i) => [c.lesson.key, i + 1]));
export const refs = (s) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!NO[k]) throw new Error(`没有这一课：${k}`); return `第 ${NO[k]} 课`; });
