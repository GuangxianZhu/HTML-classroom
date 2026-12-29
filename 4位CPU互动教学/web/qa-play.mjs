// 每课按什么顺序点，能把动手清单全打勾。qa.mjs（平面图）和 qa3d.mjs（3D）共用
const x = (k, n) => Array(n).fill(k);
export const PLAY = {
  wire: ['a', 'a'], bits: ['b0', 'b1', 'b1', 'v=15'], gate: ['a', 'b', 'a', 'b', 'a'], half: ['b'],
  add: [...x('next', 4), 'a2', 'a3', ...x('next', 4)], sub: x('b+', 4), mux: ['s', 's=0'], clock: ['clk', 'we', 'clk', 'x+'],
  addr: ['A0', 'B1'], hand: ['pre0', 'clk', 'pre1', 'clk', 'pre2', 'clk'], instr: ['r2', 'i15'],
  ld: [...x('next', 5), 'c1', ...x('next', 5)], addi: [...x('next', 5), 'c1', ...x('next', 5), 'c2', ...x('next', 5)],
  disp: [...x('next', 5), 'c1', ...x('next', 5)], pc: x('next', 25),
};
