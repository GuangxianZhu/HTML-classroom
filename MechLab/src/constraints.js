// A declarative contract. Neither a project nor a model can supply executable rules.
export const relations = { mesh: '外齿轮啮合', shaft: '轴与孔配合', avoid: '禁止重叠', allow: '允许重叠' }
export const guards = {
  limit: '高液位切断',
  mutex: '进排互锁',
  probe: '液位信号故障',
  timeout: '注水超时',
  change: '模式切换检查',
  latch: '报警保持',
}
export const baseQA = () => ({
  locks: [],
  targets: [],
  pairs: [],
  step: 5,
  turns: 1,
  tank: { high: 90, timeout: 12, off: [] },
})
const id = (v) => {
  if (typeof v !== 'string' || !/^[\w\u4e00-\u9fff-]{1,40}$/.test(v)) throw Error('验收规则中有无效零件 ID')
  return v
}
const val = (x, a, b) => {
  if (!Number.isFinite(x) || x < a || x > b) throw Error('验收规则数值超出范围')
  return x
}
const list = (x, n) => {
  if (x === undefined) return []
  if (!Array.isArray(x) || x.length > n) throw Error('规则列表格式或数量不正确')
  return x
}
export function cleanQA(raw) {
  const q = baseQA()
  if (raw == null) return q
  if (typeof raw !== 'object' || Array.isArray(raw)) throw Error('规则配置格式不正确')
  q.step = [1, 2, 5, 10, 15].includes(raw.step) ? raw.step : 5
  q.turns = [1, 2, 3, 4].includes(raw.turns) ? raw.turns : 1
  q.locks = [...new Set(list(raw.locks, 160).map(id))]
  q.targets = list(raw.targets, 128).map((t) => {
    if (
      typeof t?.key !== 'string' ||
      !/^(rpm|center|volume|reduction|amplitude|ratio|phase|x|y|z|params\.[a-zA-Z0-9_]{1,24})$/.test(
        t.key,
      ) ||
      !['eq', 'min', 'max'].includes(t.op)
    )
      throw Error('未知验收项')
    return { id: t.key === 'rpm' ? '' : id(t.id), key: t.key, op: t.op, value: val(t.value, -1e9, 1e9) }
  })
  const seen = new Set()
  q.pairs = list(raw.pairs, 80).map((t) => {
    const a = id(t.a),
      b = id(t.b),
      k = [a, b].sort().join('/')
    if (a === b || seen.has(k) || typeof t.kind !== 'string' || !Object.hasOwn(relations, t.kind))
      throw Error('请为两个不同的零件指定一种关系，每对零件只设置一次')
    seen.add(k)
    return { a, b, kind: t.kind }
  })
  if (raw.tank) {
    q.tank.high = val(raw.tank.high ?? 90, 5, 100)
    q.tank.timeout = val(raw.tank.timeout ?? 12, 1, 300)
    q.tank.off = [
      ...new Set(list(raw.tank.off, 6).filter((x) => typeof x === 'string' && Object.hasOwn(guards, x))),
    ]
  }
  return q
}
export function targetValue(pr, id, key) {
  if (key === 'rpm') return pr.rpm
  const p = pr.parts.find((e) => e.id === id)
  if (!p) return
  const v = p.params
  if (['x', 'y', 'z'].includes(key)) return p.pos['xyz'.indexOf(key)]
  if (['amplitude', 'ratio', 'phase'].includes(key)) return p.motion[key]
  if (key.startsWith('params.')) return v[key.slice(7)]
  if (key === 'center' && p.type === 'train') return ((v.teeth + v.driven) * v.mod) / 2
  if (key === 'center' && p.type === 'belt') return v.dist
  if (key === 'volume' && p.type === 'tank') return (v.w * v.h * v.d) / 1e6
  if (key === 'reduction' && p.type === 'train') return v.driven / v.teeth
}
export const opLabel = { eq: '=', min: '≥', max: '≤' }
export function targetLabels(p, kinds) {
  if (!p) return { rpm: '主轴转速 (rpm)' }
  const keys = {}
  for (const [key, f] of Object.entries(kinds[p.type].fields))
    keys['params.' + key] = f.title + (f.unit ? ' (' + f.unit + ')' : '')
  if (p.type === 'train') {
    keys.center = '理论中心距 (mm)'
    keys.reduction = '传动比'
  }
  if (p.type === 'tank') keys.volume = '内腔容积 (L)'
  return {
    ...keys,
    x: '局部 X (mm)',
    y: '局部 Y (mm)',
    z: '局部 Z (mm)',
    ratio: '运动倍率',
    amplitude: '单侧振幅',
    phase: '相位 (°)',
  }
}
// Deterministic subset of Chinese intents. Unrecognised clauses always remain for human review.
export function readIntent(text, pr, sel, mode) {
  const facts = [],
    s = String(text || '')
      .normalize('NFKC')
      .replace(/\s+/g, '')
      .replace(
        /(\d+(?:\.\d+)?)[xX×*](\d+(?:\.\d+)?)[xX×*](\d+(?:\.\d+)?)(厘米|公分|cm|米|m)(?![a-z米])/gi,
        (_, x, y, z, u) =>
          [x, y, z]
            .map((v) => Number((Number(v) * (/^(米|m)$/i.test(u) ? 1000 : 10)).toFixed(6)))
            .join('×') + 'mm',
      )
      .replace(
        /(-?\d+(?:\.\d+)?)(厘米|公分|cm|米|m)(?![a-z米])/gi,
        (_, value, unit) =>
          Number((Number(value) * (/^(米|m)$/i.test(unit) ? 1000 : 10)).toFixed(6)) + 'mm',
      )
  const n = '(-?\\d+(?:\\.\\d+)?)',
    eq = '(?:改为|改成|设为|设置为|调到|增加到|为|等于|=|:|到|取)?'
  const cylinders = s.match(/([一二三四五六七八1-8])(?:气)?缸(?!径|距|套|盖|体)/)
  const entity = [
    ['engine', /发动机|引擎|气缸|曲柄连杆|缸径/],
    ['train', /外啮合|齿轮副|齿轮传动|双齿轮|一对.{0,36}齿轮/],
    ['tank', /清洗槽|水槽|液槽/],
    ['suspension', /双叉臂|悬架/],
    ['belt', /带传动|皮带轮|带轮传动/],
    ['bearing', /轴承/],
    ['tube', /空心管|套管/],
    ['gear', /直齿轮|单个齿轮/],
    ['cylinder', /圆柱/],
    ['spring', /弹簧/],
    ['sphere', /球体/],
    ['box', /长方体|方块/],
  ]
    .filter(([, r]) => r.test(s))
    .map(([t]) => t)
  const selected = mode === 'edit' ? pr.parts.find((p) => p.id === sel) : undefined
  const named =
    mode === 'edit' ? pr.parts.filter((p) => s.includes(p.name.normalize('NFKC').replace(/\s+/g, ''))) : []
  const ref = named.length === 1 ? named[0] : selected
  const type = entity[0] || ref?.type
  function fact(key, value, label, kind = type) {
    if (Number.isFinite(value))
      facts.push({
        key,
        value,
        label,
        type: kind || '',
        id: ref && (!kind || ref.type === kind) ? ref.id : '',
      })
  }
  function match(re, key, label, t, factor = 1) {
    const v = s.match(new RegExp(re + eq + n + '(?![\\d.]|厘米|cm|米(?!米)|英寸|倍)', 'i'))
    if (v) fact(key, Number(v[1]) * factor, label, t)
  }
  const rpm =
    s.match(new RegExp('(?:主轴转速|转速|每分钟|主轴每分钟)' + eq + n + '(?:rpm|转|r/min)?', 'i')) ||
    s.match(/(\d+(?:\.\d+)?)rpm/i)
  if (rpm && !/从动(?:轮|轴)?转速/.test(s))
    facts.push({ key: 'rpm', value: Number(rpm[1]), label: '主轴转速', type: '', id: '' })
  if (!rpm && mode === 'edit' && /(?:主轴)?转速减半/.test(s))
    facts.push({ key: 'rpm', value: pr.rpm / 2, label: '主轴转速', type: '', id: '' })
  if (ref && /运动(?:倍率|速度)减半/.test(s)) fact('ratio', ref.motion.ratio / 2, '运动倍率')
  if (cylinders && type === 'engine')
    fact('params.count', Number(cylinders[1]) || '一二三四五六七八'.indexOf(cylinders[1]) + 1, '气缸数')
  if (type === 'engine') {
    match('缸径', 'params.bore', '缸径')
    match('行程', 'params.stroke', '行程')
    match('连杆长(?:度)?', 'params.rod', '连杆长度')
    match('(?:缸间距|缸距)', 'params.pitch', '缸距')
    if (/显示透明缸套|带透明缸套/.test(s)) fact('params.shell', 1, '透明缸套')
  }
  if (type === 'gear') {
    match('(?:主动轮|从动轮|齿数)', 'params.teeth', '齿数')
    match('模数', 'params.mod', '模数')
    match('齿宽', 'params.width', '齿宽')
    match('轴孔(?:直径)?', 'params.hole', '轴孔直径')
  } else if (type === 'train' || /主动轮.{0,6}齿.*从动轮/.test(s)) {
    match('主动轮(?:齿数)?', 'params.teeth', '主动轮齿数', 'train')
    match('从动轮(?:齿数)?', 'params.driven', '从动轮齿数', 'train')
    match('模数', 'params.mod', '模数', 'train')
    match('中心距', 'center', '中心距', 'train')
  }
  if (type === 'suspension') {
    match('摆臂长(?:度)?', 'params.arm', '摆臂长度')
    match('(?:单侧)?跳动', 'params.travel', '单侧跳动')
    match('球头间距', 'params.gap', '球头间距')
    match('车轮半径', 'params.radius', '车轮半径')
    match('转向角(?:度)?', 'params.steer', '转向角')
  }
  if (type === 'belt') {
    match('主动轮半径', 'params.r1', '主动轮半径')
    match('从动轮半径', 'params.r2', '从动轮半径')
    match('中心距', 'params.dist', '中心距')
    match('带宽', 'params.width', '带宽')
  }
  if (type === 'tank') {
    match('(?:初始)?液位', 'params.level', '液位')
    match('(?:开盖角度|双盖打开|开盖)', 'params.lid', '开盖角度')
    match('(?:内腔)?容积', 'volume', '内腔容积')
    if (/暂停注排水|关闭注排水|停止循环/.test(s)) fact('params.cycle', 0, '注排水循环')
  }
  if (['box', 'cylinder', 'sphere', 'tank', 'spring'].includes(type)) {
    for (const [w, k, l] of [
      ['宽(?:度)?', 'w', '宽'],
      ['高(?:度)?', 'h', '高'],
      ['深(?:度)?', 'd', '深'],
      ['半径', 'r', '半径'],
    ]) {
      if (
        k === 'r'
          ? !['sphere', 'cylinder', 'spring'].includes(type)
          : k === 'h'
            ? type === 'sphere'
            : !['box', 'tank'].includes(type)
      )
        continue
      match(w, 'params.' + k, l)
    }
    const dims = s.match(/(\d+(?:\.\d+)?)[xX×*](\d+(?:\.\d+)?)[xX×*](\d+(?:\.\d+)?)(?:mm|毫米)/)
    if (dims && ['tank', 'box'].includes(type))
      ['w', 'h', 'd'].forEach((v, i) => fact('params.' + v, +dims[i + 1], ['宽', '高', '深'][i]))
  }
  if (['cylinder', 'sphere'].includes(type)) match('直径', 'params.r', '按直径换算的半径', type, 0.5)
  if (['bearing', 'tube'].includes(type)) match('外径', 'params.r', '按外径换算的半径', type, 0.5)
  if (type === 'tube') {
    match('壁厚', 'params.wall', '壁厚')
    match('(?:高|长)(?:度)?', 'params.h', '长度')
  }
  if (type === 'bearing') {
    match('(?:内径|孔径)', 'params.hole', '内径')
    match('宽(?:度)?', 'params.width', '宽度')
  }
  if (type === 'spring') {
    match('线径', 'params.wire', '按线径换算的半径', type, 0.5)
    match('圈数', 'params.turns', '圈数')
  }
  match('(?:单侧)?振幅', 'amplitude', '单侧振幅')
  match('(?:初始)?相位', 'phase', '相位')
  if (ref) {
    const move = s.match(/(?:向|往)(左|右|上|下|前|后)(?:移|移动|平移)(\d+(?:\.\d+)?)(?:mm|毫米)/i)
    if (move) {
      const [axis, factor] = { 左: [0, -1], 右: [0, 1], 上: [1, 1], 下: [1, -1], 前: [2, 1], 后: [2, -1] }[
        move[1]
      ]
      fact('xyz'[axis], ref.pos[axis] + factor * Number(move[2]), '局部位置 ' + 'XYZ'[axis])
    }
  }
  const pos = s.match(
    /(?:中心放|放|中心|位置|坐标)(?:在|为|设为)?[\[(](-?[\d.]+),(-?[\d.]+),(-?[\d.]+)[\])]/,
  )
  if (pos) ['x', 'y', 'z'].forEach((k, i) => fact(k, +pos[i + 1], '位置 ' + k.toUpperCase()))
  return {
    facts,
    types: entity.slice(0, 1),
    restrict: mode === 'edit' && /只(?:把|改|修改|调整)|其[他余它].{0,4}(?:不变|保持|不动)|仅修改/.test(s),
    subject: ref?.id,
    allowRemove: /删除|去掉|移除|删掉/.test(s) && !/不要删|不删|不得删|保留全部/.test(s),
    text: !!s,
  }
}
