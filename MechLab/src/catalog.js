import { cleanQA } from './constraints.js'
// All dimensions use millimetres. The catalog is shared by the inspector,
// validator and Ollama prompt. No user or model text is interpreted as code.
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export const copy = (v) => JSON.parse(JSON.stringify(v))
export const kinds = {},
  palette = [
    '#ed632c',
    '#147e85',
    '#3168ae',
    '#d6a755',
    '#b7c5d0',
    '#354455',
    '#1f2631',
    '#f5f2eb',
    '#b7503a',
    '#67ad99',
  ]
function add(id, label, icon, col, spec, desc, material = 'metal') {
  let fields = {}
  if (spec)
    for (const s of spec.split('|')) {
      const [key, title, d, min, max, step = 1, unit = 'mm'] = s.split(' ')
      fields[key] = { title, d: +d, min: +min, max: +max, step: +step, unit: unit === '-' ? '' : unit }
    }
  kinds[id] = { label, icon, color: palette[col], fields, desc, material }
}
add(
  'engine',
  '曲柄连杆',
  'engine',
  0,
  'count 气缸数 4 1 8 1 缸|bore 缸径 82 32 140|stroke 活塞行程 86 20 150|rod 连杆长度 148 80 260|pitch 气缸间距 108 50 200|fly 飞轮直径 194 80 340|shell 透明缸套 0 0 1 1 -',
  '直列活塞发动机下半部，曲轴沿X，活塞沿Y。缸距至少缸径+10。',
)
add(
  'train',
  '齿轮传动',
  'gear',
  0,
  'teeth 主动轮齿数 18 8 64 1 齿|driven 从动轮齿数 36 8 96 1 齿|mod 模数 5 1 12 0.5 mm|width 齿宽 26 5 80|hole 轴径 22 3 100',
  '一对啮合的外齿轮，中心距和速比自动计算，旋转轴Z。',
)
add(
  'tank',
  '清洗槽',
  'tank',
  1,
  'w 内宽 420 150 1200|h 内高 320 120 900|d 内深 310 120 850|level 初始液位 52 0 100 1 %|lid 开盖角度 32 0 110 1 °|cycle 注排水循环 1 0 1 1 -',
  '透明方槽、双开盖、底部进排水，cycle=1时液位随角度在0到100%间往返。',
)
add(
  'suspension',
  '双叉臂悬架',
  'susp',
  0,
  'arm 摆臂长度 300 180 460|gap 球头间距 230 120 340|radius 车轮半径 260 150 370|travel 单侧跳动 56 0 115|steer 转向角 12 -38 38 1 °|tire 显示轮胎 1 0 1 1 -',
  '单侧等长平行双叉臂，X向外，Y向上，随角度上下运动。',
)
add(
  'belt',
  '带传动',
  'belt',
  1,
  'r1 主动轮半径 65 15 145|r2 从动轮半径 108 15 160|dist 中心距 320 80 720|width 带宽 32 8 90',
  '两带轮，Z向转轴，开口带无滑动传动。',
)
add(
  'box',
  '长方体',
  'box',
  4,
  'w 宽度X 120 0.1 3000|h 高度Y 64 0.1 3000|d 深度Z 90 0.1 3000|round 圆角 2 0 100 0.5',
  '中心在原点',
)
add('cylinder', '圆柱', 'cylinder', 4, 'r 半径 38 0.1 1500|h 高度 110 0.1 3000', 'Y轴，中心在原点')
add(
  'tube',
  '空心管',
  'tube',
  4,
  'r 外半径 42 0.5 1500|wall 壁厚 5 0.1 250|h 高度 140 0.1 3000',
  'Y轴，中心在原点',
)
add('sphere', '球体', 'sphere', 1, 'r 半径 48 0.1 2000', '球心在原点')
add(
  'cone',
  '圆锥台',
  'cone',
  0,
  'top 顶半径 15 0 1500|r 底半径 46 0.1 1500|h 高度 90 0.1 3000',
  'Y轴，中心在原点，top=0得到圆锥',
)
add('ring', '圆环', 'ring', 3, 'r 中心线半径 50 0.2 1500|wire 截面半径 6 0.1 250', '环在XZ平面')
add(
  'gear',
  '直齿轮',
  'gear',
  0,
  'teeth 齿数 24 8 120 1 齿|mod 模数 4 0.5 20 0.5|width 齿宽 22 1 240|hole 轴孔直径 15 0 300',
  '中心在原点，Z轴，分度圆直径=齿数×模数',
)
add('bolt', '六角螺栓', 'bolt', 4, 'dia 公称直径 14 2 72|h 杆长 64 2 400', '螺帽朝+Y，杆从原点向下')
add(
  'bearing',
  '滚珠轴承',
  'bearing',
  4,
  'r 外半径 56 6 500|hole 内径 54 2 900|width 宽度 22 2 180',
  '轴线Z',
)
add(
  'spring',
  '螺旋弹簧',
  'susp',
  0,
  'r 中径半径 32 2 500|wire 线材半径 3 0.1 50 0.5|h 高度 150 4 1200|turns 圈数 10 2 60 1 圈',
  'Y轴，中心在原点',
)
add(
  'wheel',
  '车轮',
  'wheel',
  4,
  'r 轮胎半径 155 20 700|width 胎宽 70 5 340|spokes 辐条数 6 3 16 1 根',
  '轴线Z',
)
add(
  'pipe',
  '路径管道',
  'pipe',
  1,
  'r 管半径 8 0.1 250',
  'points为局部XYZ折线点，如[[0,0,0],[0,100,0],[90,100,0]]',
)
add(
  'profile',
  '轮廓拉伸',
  'profile',
  1,
  'd 拉伸深度 40 0.1 1200',
  'points为不重复首点的XY多边形，沿Z对称拉伸',
)
add(
  'lathe',
  '旋转成型',
  'lathe',
  3,
  'angle 旋转角度 360 1 360 1 °',
  'points为连续的[半径,高度]母线，以Y轴旋转。封闭时首尾接轴或重合',
)
add('group', '空装配组', 'group', 5, '', '无实体，用作多个子零件的转轴或安装点')
export const profiles = {
  pipe: [
    [0, 0, 0],
    [0, 85, 0],
    [90, 85, 0],
  ],
  profile: [
    [-60, -50],
    [60, -50],
    [60, -28],
    [-38, -28],
    [-38, 50],
    [-60, 50],
  ],
  lathe: [
    [0, -55],
    [42, -55],
    [42, -47],
    [28, -40],
    [18, -10],
    [12, 40],
    [16, 55],
    [11, 55],
    [8, 40],
    [12, -30],
    [24, -46],
    [0, -46],
  ],
}
export const materials = {
  metal: '金属',
  paint: '烤漆',
  plastic: '塑料',
  rubber: '橡胶',
  glass: '玻璃',
  wood: '木色哑光',
}
export const motions = { none: '固定', spin: '连续转动', slide: '直线往复', swing: '往复摆动' }
export const axes = ['x', 'y', 'z']
const has = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k)
const cleanStr = (s, d, len = 48) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, len) : d)
const ident = (s) => (typeof s === 'string' && /^[a-zA-Z0-9_\-\u4e00-\u9fff]{1,40}$/.test(s) ? s : '')
const num = (v, d, a = -100000, b = 100000) => (Number.isFinite(+v) && v !== null ? clamp(+v, a, b) : d)
const vec = (v, n = 3) => Array.from({ length: n }, (_, i) => num(v?.[i], 0))
export const idFor = (type, list) => {
  let i = 1
  while (list.some((p) => p.id === type + i)) i++
  return type + i
}
export function normalize(p, warn = []) {
  if (!p || typeof p.type !== 'string' || !has(kinds, p.type))
    throw Error('未知零件类型 ' + String(p?.type || '').slice(0, 60))
  const k = kinds[p.type],
    id = ident(p.id)
  if (!id) throw Error('零件需要一个不含空格的短 ID')
  const a = {
    id,
    type: p.type,
    name: cleanStr(p.name, k.label),
    parent: ident(p.parent),
    pos: vec(p.pos),
    rot: vec(p.rot),
    params: {},
    color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : k.color,
    material: has(materials, p.material) ? p.material : k.material,
    opacity: num(p.opacity, p.material === 'glass' ? 0.36 : 1, 0.04, 1),
    hidden: !!p.hidden,
  }
  if (Array.isArray(p.masked) && p.masked.length)
    a.masked = p.masked.filter((s) => typeof s === 'string' && s.length < 40).slice(0, 32)
  const x = a.params
  for (const [key, f] of Object.entries(k.fields)) {
    const v = p.params?.[key] ?? p[key] ?? f.d
    x[key] = num(
      v,
      f.d,
      f.min,
      20000 > f.max &&
        f.unit === 'mm' &&
        ['box', 'tube', 'cylinder', 'cone', 'sphere', 'profile', 'ring'].includes(p.type) &&
        key !== 'round'
        ? 20000
        : f.max,
    )
    if (f.step === 1 && f.unit !== 'mm') x[key] = Math.round(x[key])
    if (x[key] !== +v) warn.push(a.name + '的' + f.title + '已限制到 ' + x[key])
  }
  for (let key of Object.keys(p.params || {}))
    if (!has(k.fields, key)) warn.push(a.name + ' 未识别参数 ' + key.slice(0, 30))
  const adjust = (key, v) => {
    if (Math.abs(x[key] - v) > 1e-6) {
      x[key] = Math.round(v * 10000) / 10000
      warn.push(a.name + '的' + k.fields[key].title + '已调整为 ' + x[key])
    }
  }
  switch (p.type) {
    case 'engine':
      adjust('pitch', Math.max(x.bore + 10, x.pitch))
      adjust('rod', Math.max(x.rod, x.stroke * 0.8 + 25))
      break
    case 'box':
      adjust('round', Math.min(x.round, Math.min(x.w, x.h, x.d) / 2))
      break
    case 'tube':
      adjust('wall', Math.min(x.wall, x.r * 0.999))
      break
    case 'ring':
    case 'spring':
      adjust('wire', Math.min(x.wire, x.r * 0.95))
      break
    case 'gear':
    case 'train':
      adjust('hole', Math.min(x.hole, (Math.min(x.teeth, x.driven || 200) - 2.5) * x.mod * 0.72))
      break
    case 'belt':
      adjust('dist', Math.max(x.dist, x.r1 + x.r2 + 10))
      break
    case 'bearing':
      adjust('hole', Math.min(x.hole, x.r * 1.72))
      break
  }
  if (has(profiles, p.type)) {
    const d = p.type === 'pipe' ? 3 : 2
    const pts = p.points ?? profiles[p.type]
    if (
      !Array.isArray(pts) ||
      pts.length < (p.type === 'profile' ? 3 : 2) ||
      pts.length > 96 ||
      pts.some((l) => !Array.isArray(l) || l.length < d || l.slice(0, d).some((v) => !Number.isFinite(+v)))
    )
      throw Error(a.name + ' 的轮廓点格式不正确，请输入 2 至 96 个坐标点，多边形至少 3 点')
    a.points = pts.map((l) => vec(l, d))
    if (p.type === 'lathe') for (const q of a.points) q[0] = Math.abs(q[0])
  }
  const m = p.motion || {}
  a.motion = {
    mode: has(motions, m.mode) ? m.mode : 'none',
    axis: axes.includes(m.axis?.toLowerCase?.()) ? m.axis.toLowerCase() : 'z',
    ratio: num(m.ratio, 1, -100, 100),
    phase: num(m.phase, 0, -3600, 3600),
    amplitude: num(m.amplitude, 40, 0, 20000),
    pivot: vec(m.pivot),
  }
  a.cut = !!p.cut && !!a.parent && ['cylinder', 'box', 'sphere', 'cone', 'tube', 'profile'].includes(a.type)
  for (const [key, source, target] of [
    ['位置', p.pos, a.pos],
    ['角度', p.rot, a.rot],
    ['支点', m.pivot, a.motion.pivot],
  ]) {
    if (
      source != null &&
      (!Array.isArray(source) || source.length !== 3 || target.some((x, i) => x !== Number(source[i])))
    )
      warn.push(a.name + key + '已转换成 ' + target.join(', '))
  }
  for (const k of ['ratio', 'phase', 'amplitude'])
    if (m[k] != null && Number(m[k]) !== a.motion[k])
      warn.push(a.name + ' 的 ' + k + ' 已限制到 ' + a.motion[k])
  if (m.mode != null && m.mode !== a.motion.mode) warn.push(a.name + ' 运动模式无效')
  if (a.cut) a.motion.mode = 'none'
  return a
}
export function validate(project, warn = []) {
  if (!project || !Array.isArray(project.parts)) throw Error('缺少 parts 零件列表')
  if (project.parts.length > 160) throw Error('单个工程最多 160 个零件，建议分开建模')
  const parts = project.parts.map((p) => normalize(p, warn))
  const dict = new Map(parts.map((o) => [o.id, o]))
  if (dict.size !== parts.length) throw Error('存在同名 ID，请重新命名')
  let weight = 0
  for (const a of parts) {
    let p = a
    for (let depth = 0; p.parent; depth++) {
      if (!dict.has(p.parent)) throw Error(p.name + ' 的父级 ' + p.parent + ' 不存在')
      if (depth >= 20) throw Error('装配关系成环或超过 20 层')
      p = dict.get(p.parent)
      if (p.cut) throw Error('不能把其他零件安装在切削体上')
    }
    if (
      a.cut &&
      !['box', 'cylinder', 'tube', 'sphere', 'cone', 'profile', 'lathe'].includes(dict.get(a.parent).type)
    )
      throw Error('切削体需要普通实体作为父级')
    weight +=
      a.type === 'engine'
        ? a.params.count * 4
        : ['train', 'suspension', 'bearing', 'tank', 'belt', 'wheel'].includes(a.type)
          ? 6
          : a.cut
            ? 4
            : 1
  }
  if (weight > 380) throw Error('重复机构太多，请分成两个工程')
  if (project.rpm != null && num(project.rpm, 12, 0.1, 600) !== Number(project.rpm))
    warn.push(
      '主轴转速要求 ' +
        String(project.rpm).slice(0, 30) +
        ' rpm，实际限制到 ' +
        num(project.rpm, 12, 0.1, 600) +
        ' rpm',
    )
  return {
    ...(project.qa ? { qa: cleanQA(project.qa) } : {}),
    version: 1,
    title: cleanStr(project.title, '未命名工程'),
    rpm: num(project.rpm, 12, 0.1, 600),
    parts,
  }
}
export function compact(p) {
  const a = { id: p.id, type: p.type, name: p.name, params: p.params, pos: p.pos, color: p.color }
  for (const k of ['parent', 'hidden', 'points', 'cut']) if (p[k]) a[k] = p[k]
  if (p.rot.some((v) => v)) a.rot = p.rot
  if (p.material !== 'metal') a.material = p.material
  if (p.opacity !== 1) a.opacity = p.opacity
  if (
    p.motion.mode !== 'none' ||
    (['engine', 'train', 'suspension', 'tank', 'belt'].includes(p.type) &&
      (p.motion.phase || p.motion.ratio !== 1))
  )
    a.motion = p.motion
  return a
}
export function mergePlan(base, data, mode, warn = []) {
  if (!Array.isArray(data?.parts)) throw Error('未收到 parts 数组')
  const old = mode === 'new' ? [] : copy(base.parts)
  const del = new Set(mode === 'edit' && Array.isArray(data.remove) ? data.remove : [])
  if (!data.parts.length && !del.size && !(mode === 'edit' && data.rpm !== undefined))
    throw Error('本次没有有效零件。请补充形状、尺寸或轴向。')
  const seen = new Set()
  for (const raw of data.parts) {
    const p = { ...raw }
    if (!p.id && p.type) p.id = idFor(p.type, old)
    if (!p.id || seen.has(p.id)) throw Error('缺失或重复的零件 ID')
    seen.add(p.id)
    const idx = old.findIndex((o) => o.id === p.id)
    if (idx < 0) old.push(p)
    else {
      if (mode !== 'edit') throw Error('重复 ID ' + p.id + '。追加模式需要全新 ID')
      const v = old[idx],
        same = !p.type || p.type === v.type
      old[idx] = {
        ...v,
        ...p,
        params: { ...(same ? v.params : {}), ...p.params },
        motion: { ...v.motion, ...p.motion },
      }
    }
  }
  for (let i = 0; i < old.length; i++) {
    let more = false
    for (const a of old)
      if (del.has(a.parent) && !del.has(a.id)) {
        del.add(a.id)
        more = true
      }
    if (!more) break
  }
  const result = validate(
    {
      title: mode === 'new' ? data.title : base.title,
      ...(mode !== 'new' && base.qa ? { qa: base.qa } : {}),
      rpm: mode === 'new' ? data.rpm : mode === 'edit' ? (data.rpm ?? base.rpm) : base.rpm,
      parts: old.filter((o) => !del.has(o.id)),
    },
    warn,
  )
  if (mode !== 'new' && JSON.stringify(result) === JSON.stringify(base))
    throw Error('参数没有变化，请明确要修改的零件和尺寸')
  return result
}
const arm = [
  { id: 'stand', name: '安装底座', type: 'cylinder', params: { r: 90, h: 28 }, color: '#354455' },
  {
    id: 'turn',
    name: '回转台',
    type: 'cylinder',
    parent: 'stand',
    pos: [0, 44, 0],
    params: { r: 68, h: 60 },
    color: '#e46b28',
    motion: { mode: 'swing', axis: 'y', amplitude: 44 },
  },
  {
    id: 'arm',
    name: '大臂',
    type: 'box',
    parent: 'turn',
    pos: [0, 112, 0],
    rot: [0, 0, 18],
    params: { w: 58, h: 210, d: 56, round: 14 },
    motion: { mode: 'swing', axis: 'z', pivot: [0, -100, 0], amplitude: 16 },
    color: '#e46b28',
  },
  {
    id: 'joint',
    name: '肘关节',
    type: 'cylinder',
    parent: 'arm',
    pos: [0, 100, 0],
    rot: [90, 0, 0],
    params: { r: 40, h: 84 },
    color: '#354455',
  },
  {
    id: 'small',
    name: '小臂',
    type: 'box',
    parent: 'arm',
    pos: [94, 100, 0],
    params: { w: 202, h: 46, d: 54, round: 10 },
    color: '#ef7c27',
    motion: { mode: 'swing', axis: 'z', pivot: [-94, 0, 0], amplitude: 35, phase: 95 },
  },
  {
    id: 'end',
    name: '腕关节',
    type: 'cylinder',
    parent: 'small',
    pos: [90, 0, 0],
    rot: [90, 0, 0],
    params: { r: 32, h: 73 },
    color: '#354455',
  },
  {
    id: 'hand',
    name: '夹爪支座',
    type: 'box',
    parent: 'small',
    pos: [90, -35, 0],
    params: { w: 90, h: 22, d: 40 },
  },
  ...[-1, 1].map((s, i) => ({
    id: 'finger' + i,
    type: 'box',
    name: (i ? '右' : '左') + '夹爪',
    parent: 'hand',
    pos: [s * 28, -35, 0],
    params: { w: 10, h: 55, d: 35 },
    color: '#354455',
    motion: { mode: 'slide', axis: 'x', ratio: 2, phase: i ? 0 : 180, amplitude: 12 },
  })),
]
const table = [
  {
    type: 'box',
    id: 'top',
    name: '桌板',
    pos: [0, 735, 0],
    params: { w: 1400, h: 30, d: 750, round: 10 },
    material: 'wood',
    color: '#c2905d',
  },
  ...[0, 1, 2, 3].map((i) => ({
    type: 'box',
    id: 'leg' + i,
    name: '桌腿 ' + (i + 1),
    pos: [i % 2 ? 630 : -630, 360, i > 1 ? 305 : -305],
    params: { w: 54, h: 720, d: 54 },
    color: '#3d4c5d',
  })),
  {
    type: 'box',
    name: '桌下抽屉',
    id: 'drawer',
    params: { w: 455, h: 110, d: 530, round: 6 },
    pos: [-325, 661, 20],
    color: '#dbd6c4',
    motion: { mode: 'slide', axis: 'z', amplitude: 86 },
  },
  {
    type: 'box',
    id: 'handle',
    parent: 'drawer',
    pos: [0, 0, 275],
    name: '拉手',
    params: { w: 156, h: 14, d: 20 },
    color: '#473c34',
  },
]
const flange = [
  { id: 'body', type: 'cylinder', name: '法兰盘', params: { r: 95, h: 20 }, color: '#93acbc' },
  { id: 'bore', type: 'cylinder', name: '中孔', cut: true, parent: 'body', params: { r: 35, h: 36 } },
  ...Array.from({ length: 6 }, (_, i) => ({
    id: 'hole' + i,
    type: 'cylinder',
    name: '安装孔 ' + (i + 1),
    pos: [70 * Math.cos((i * Math.PI) / 3), 0, 70 * Math.sin((i * Math.PI) / 3)],
    params: { r: 8, h: 36 },
    cut: true,
    parent: 'body',
  })),
]
export const templates = [
  ['直列四缸发动机', 'engine', 12, '缸径、行程与曲轴联动'],
  ['双齿轮减速器', 'train', 15, '外啮合传动与速比'],
  ['双开盖清洗槽', 'tank', 6, '进排水循环与容积'],
  ['双叉臂悬架', 'suspension', 10, '等长摇臂与车轮跳动'],
  ['双带轮传动', 'belt', 24, '带速与从动轮转速'],
  ['三轴机械臂', 'arm', 8, '层级、转轴与夹爪', arm],
  ['六孔法兰盘', 'flange', 12, '用子零件切出通孔', flange],
  ['带抽屉的书桌', 'desk', 6, '组合零件与直线运动', table],
  ['空白工程', 'blank', 10, '从一个基础零件开始', []],
]
export function example(idx = 0) {
  const [title, key, rpm, , parts] = templates[idx]
  return validate({
    title,
    rpm,
    parts: parts || [{ id: key + '1', type: key, name: kinds[key].label + '总成' }],
  })
}
