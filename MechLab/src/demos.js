import { example, validate } from './catalog.js'
export const faults = [
  ['齿轮装配', '中心距少 5 mm，从动轮转向和速度错误', 'gear'],
  ['滑块撞限位', '零度没有接触，运行中发生碰撞', 'move'],
  ['轴与轴承', '轴线偏心 4 mm，轴径与内孔相同', 'bearing'],
  ['清洗槽互锁', '禁用高液位切断和进排互锁，重放故障', 'tank'],
  ['约束冲突', '齿数和模数锁定，要求无法达到的中心距', 'setting'],
]
export function fault(i) {
  if (i === 0)
    return validate({
      title: '齿轮装配 · 故障样例',
      rpm: 15,
      qa: { pairs: [{ kind: 'mesh', a: 'pinion', b: 'output' }], locks: ['pinion'] },
      parts: [
        {
          id: 'pinion',
          name: '主动轮',
          type: 'gear',
          pos: [-90, 0, 0],
          params: { teeth: 18, mod: 5, hole: 18 },
          motion: { mode: 'spin', axis: 'z', ratio: 1 },
        },
        {
          id: 'output',
          name: '从动轮',
          type: 'gear',
          pos: [85, 0, 0],
          color: '#427198',
          params: { teeth: 54, mod: 5, hole: 28 },
          motion: { mode: 'spin', axis: 'z', ratio: 1 },
        },
      ],
    })
  if (i === 1)
    return validate({
      title: '滑块与限位 · 故障样例',
      rpm: 10,
      qa: { pairs: [{ kind: 'avoid', a: 'slide', b: 'stop' }], locks: ['stop'] },
      parts: [
        {
          id: 'slide',
          name: '往复滑块',
          type: 'box',
          pos: [0, 0, 0],
          color: '#ed632c',
          params: { w: 60, h: 44, d: 78, round: 0 },
          motion: { mode: 'slide', axis: 'x', amplitude: 100 },
        },
        {
          id: 'stop',
          name: '限位块',
          type: 'box',
          pos: [121, 7, 0],
          color: '#314e68',
          params: { w: 22, h: 58, d: 92, round: 0 },
        },
        {
          id: 'rail',
          name: '导轨',
          type: 'box',
          pos: [0, -27, 0],
          params: { w: 310, h: 10, d: 110, round: 0 },
          color: '#99acbc',
        },
      ],
    })
  if (i === 2)
    return validate({
      title: '同轴度 · 故障样例',
      rpm: 18,
      qa: { pairs: [{ kind: 'shaft', a: 'bearing', b: 'shaft' }], locks: ['bearing'] },
      parts: [
        { id: 'bearing', type: 'bearing', name: '支承轴承', params: { hole: 48, r: 58, width: 30 } },
        {
          id: 'shaft',
          type: 'cylinder',
          name: '输入轴',
          rot: [90, 0, 0],
          pos: [4, 0, 0],
          params: { r: 24, h: 168 },
          color: '#e86b32',
          motion: { mode: 'spin', axis: 'y' },
        },
      ],
    })
  if (i === 3)
    return validate({
      ...example(2),
      title: '清洗槽 · 逻辑故障注入',
      qa: { tank: { off: ['limit', 'mutex'] } },
    })
  const gear = example(1)
  return validate({
    ...gear,
    title: '锁定条件 · 无可行解',
    qa: { locks: ['train1'], targets: [{ id: 'train1', key: 'center', op: 'eq', value: 175 }] },
  })
}
