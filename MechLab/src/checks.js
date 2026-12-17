import { Vector3, Euler } from 'three'
import { cleanQA, readIntent, targetValue, targetLabels, opLabel } from './constraints.js'
import { validate, kinds, copy, mergePlan } from './catalog.js'
import { inspectMotion } from './motion-check.js'
import { scenarios, stateLabel } from './process.js'
const DEG = Math.PI / 180,
  V = (...v) => new Vector3(...v)
const fmt = (x) => (Number.isFinite(x) ? Number(x.toFixed(5)) : '缺失')
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const near = (a, b, tol = 1e-5) => Math.abs(a - b) <= tol
const C = (id, field, value) => ({ id, field, value })
export const find = (pr, id) => pr.parts.find((o) => o.id === id)
const spinOK = (p) =>
  p.motion.mode === 'spin' && p.motion.axis === 'z' && !p.motion.pivot.slice(0, 2).some(Boolean)
function gearPair(a, b, emit) {
  const A = a.params,
    B = b.params,
    ids = [a.id, b.id]
  const aligned =
    a.parent === b.parent && [...a.rot.slice(0, 2), ...b.rot.slice(0, 2)].every((v) => near(v, 0))
  if (!aligned) {
    emit(
      'error',
      'gear.axis',
      '需同一父级、两轴均沿 Z',
      '此啮合规则只处理同一坐标系内的平行直齿轮，请先校正安装方向。',
      ids,
    )
    return
  }
  const x = b.pos[0] - a.pos[0],
    y = b.pos[1] - a.pos[1],
    actual = Math.hypot(x, y),
    want = (A.mod * (A.teeth + B.teeth)) / 2,
    overlap = (A.width + B.width) / 2 - Math.abs(b.pos[2] - a.pos[2])
  emit(
    near(A.mod, B.mod) ? 'pass' : 'error',
    'gear.module',
    '模数一致',
    A.mod + ' mm / ' + B.mod + ' mm',
    ids,
  )
  if (near(A.mod, B.mod)) {
    const fix =
      actual > 0
        ? C(b.id, 'pos', [a.pos[0] + (x * want) / actual, a.pos[1] + (y * want) / actual, b.pos[2]])
        : null
    emit(
      near(actual, want, 0.001) ? 'pass' : 'error',
      'gear.center',
      '两轮中心距',
      '实测 ' + fmt(actual) + ' mm，理论 ' + fmt(want) + ' mm，偏差 ' + fmt(actual - want) + ' mm',
      ids,
      { actual, expected: want, fixes: fix ? [fix] : [] },
    )
  }
  emit(
    overlap > 0 ? 'pass' : 'error',
    'gear.width',
    '轴向啮合宽度',
    '重合 ' + fmt(Math.max(0, Math.min(A.width, B.width, overlap))) + ' mm，需大于 0',
    ids,
  )
  if (!spinOK(a) || !spinOK(b) || !a.motion.ratio) {
    emit('error', 'gear.motion', '转轴与驱动', '请将两轮设为绕自身 Z 轴连续转动，主动轮倍率不能为零。', ids)
    return
  }
  const ratio = (-a.motion.ratio * A.teeth) / B.teeth,
    t = Math.atan2(y, x) / DEG,
    phase =
      (1 + A.teeth / B.teeth) * t +
      180 +
      180 / B.teeth -
      ((a.rot[2] + a.motion.phase) * A.teeth) / B.teeth -
      b.rot[2],
    step = 360 / B.teeth,
    delta = phase - b.motion.phase - Math.round((phase - b.motion.phase) / step) * step
  emit(
    near(ratio, b.motion.ratio, 1e-6) ? 'pass' : 'error',
    'gear.ratio',
    '转向和速度倍率',
    '实测 ' + fmt(b.motion.ratio) + '×，应为 ' + fmt(ratio) + '×，外啮合方向相反',
    ids,
    { actual: b.motion.ratio, expected: ratio, fixes: [C(b.id, 'motion.ratio', ratio)] },
  )
  emit(
    near(delta, 0, 0.01) ? 'pass' : 'error',
    'gear.phase',
    '齿与齿槽的初始相位',
    '从动轮需转动 ' + fmt(delta) + '°，按一个齿距取最近角度',
    ids,
    { fixes: [C(b.id, 'motion.phase', b.motion.phase + delta)] },
  )
}
function shaftPair(a, b, emit) {
  const ids = [a.id, b.id],
    pa = a.params,
    diameter = a.type === 'tube' ? 2 * (pa.r - pa.wall) : pa.hole
  const axis = (p, k) => V(...k).applyEuler(new Euler(...p.rot.map((x) => x * DEG)))
  const u = axis(a, a.type === 'tube' ? [0, 1, 0] : [0, 0, 1]),
    v = axis(b, [0, 1, 0])
  if (
    a.parent !== b.parent ||
    Math.abs(u.dot(v)) < 0.999999 ||
    [a, b].some(
      (p) =>
        p.motion.mode !== 'none' &&
        (!['spin'].includes(p.motion.mode) ||
          p.motion.pivot.some(Boolean) ||
          p.motion.axis !== (['tube', 'cylinder'].includes(p.type) ? 'y' : 'z')),
    )
  ) {
    emit(
      'error',
      'shaft.axis',
      '轴线不满足简化配合条件',
      '轴和孔需要同一父级、轴线平行，且固定或绕自身轴线旋转。',
      ids,
    )
    return
  }
  const d = V(...b.pos).sub(V(...a.pos)),
    axial = d.dot(u),
    err = d.clone().addScaledVector(u, -axial).length()
  const desired = V(...a.pos)
    .addScaledVector(u, axial)
    .toArray()
    .map((x) => (Math.abs(x) < 1e-8 ? 0 : x))
  const delta = diameter - 2 * b.params.r,
    axialOverlap = (b.params.h + (pa.width ?? pa.h)) / 2 - Math.abs(axial)
  emit(
    err <= 0.001 ? 'pass' : 'error',
    'shaft.offset',
    '轴线偏心',
    '偏心 ' + fmt(err) + ' mm，教学容差 0.001 mm',
    ids,
    { actual: err, expected: 0, fixes: [C(b.id, 'pos', desired)] },
  )
  emit(
    delta < -1e-5 ? 'error' : delta > 0.001 ? 'warning' : 'pass',
    'shaft.diameter',
    '轴径与孔径',
    '孔径 ' +
      fmt(diameter) +
      ' mm，轴径 ' +
      fmt(b.params.r * 2) +
      ' mm，名义直径间隙 ' +
      fmt(delta) +
      ' mm。未指定工程配合等级。',
    ids,
  )
  emit(
    axialOverlap > 0 ? 'pass' : 'error',
    'shaft.depth',
    '轴向插入',
    '轴向重合 ' + fmt(Math.max(0, Math.min(b.params.h, pa.width ?? pa.h, axialOverlap))) + ' mm',
    ids,
  )
}
function partChecks(pr, p, emit) {
  const x = p.params,
    ids = [p.id]
  if (p.cut) {
    if (p.hidden) {
      emit('note', 'cut.off', p.name, '切削体已停用', ids)
      return
    }
    const b = find(pr, p.parent)
    if (p.type === 'cylinder' && ['box', 'cylinder'].includes(b.type) && !p.rot.some(Boolean)) {
      const a = b.params,
        [u, y, v] = p.pos,
        t = x.r
      const reach =
        b.type === 'box' ? Math.min(a.w / 2 - Math.abs(u), a.d / 2 - Math.abs(v)) : a.r - Math.hypot(u, v)
      const through = x.h / 2 - Math.abs(y) >= a.h / 2
      const miss = reach <= -t || Math.abs(y) >= (a.h + x.h) / 2
      emit(
        miss ? 'error' : reach < t || !through ? 'warning' : 'pass',
        'cut.extent',
        p.name + ' · 切孔',
        miss
          ? '刀具未接触母体'
          : (through ? '贯穿' : '未贯穿，确认是否为盲孔') + '，至外缘余量 ' + fmt(reach - t) + ' mm',
        [p.id, b.id],
      )
    }
    return
  }
  switch (p.type) {
    case 'engine':
      emit(
        x.rod > x.stroke * 0.5 ? 'pass' : 'error',
        'engine.rod',
        '连杆几何',
        '连杆长 ' + x.rod + ' mm，曲柄半径 ' + x.stroke / 2 + ' mm',
        ids,
      )
      emit(
        x.pitch >= x.bore + 10 ? 'pass' : 'error',
        'engine.pitch',
        '缸间距',
        '缸间余量 ' + fmt(x.pitch - x.bore) + ' mm，本模板预留 10 mm',
        ids,
      )
      emit(
        'note',
        'engine.volume',
        '理论排量',
        fmt((Math.PI * x.bore * x.bore * x.stroke * x.count) / 4e6) + ' L',
        ids,
      )
      break
    case 'train':
      emit(
        'pass',
        'train.distance',
        '标准外啮合',
        '中心距 ' +
          fmt((x.mod * (x.teeth + x.driven)) / 2) +
          ' mm，速比 ' +
          fmt(x.driven / x.teeth) +
          '，从动轮 ' +
          fmt((-pr.rpm * p.motion.ratio * x.teeth) / x.driven) +
          ' rpm',
        ids,
      )
      break
    case 'spring': {
      const pitch = x.h / x.turns
      emit(
        pitch < 2 * x.wire ? 'error' : 'pass',
        'spring.spacing',
        '弹簧节距',
        '节距 ' + fmt(pitch) + ' mm，线径 ' + fmt(2 * x.wire) + ' mm。按相邻整圈轴向间隔初筛。',
        ids,
        { fixes: [C(p.id, 'params.h', 2 * x.wire * x.turns + 1)] },
      )
      break
    }
    case 'belt':
      emit(
        x.dist > x.r1 + x.r2 ? 'pass' : 'error',
        'belt.span',
        '两轮净距',
        fmt(x.dist - x.r1 - x.r2) + ' mm',
        ids,
      )
      break
    case 'suspension':
      emit(
        x.arm > x.travel ? 'pass' : 'error',
        'arm.reach',
        '摆臂可达性',
        '单侧跳动 ' + x.travel + ' mm，臂长 ' + x.arm + ' mm',
        ids,
      )
      break
    case 'tank':
      emit(
        'note',
        'tank.volume',
        '理想内腔容积',
        fmt((x.w * x.h * x.d) / 1e6) + ' L，初始液量 ' + fmt((x.w * x.h * x.d * x.level) / 1e8) + ' L',
        ids,
      )
      break
    case 'profile':
    case 'pipe':
    case 'lathe': {
      const pts = p.points
      if (pts.some((a, i) => i > 0 && same(a, pts[i - 1])))
        emit('error', 'profile.duplicate', '相邻坐标点重复', '请删除重复点，避免零长边。', ids)
      if (p.type === 'profile') {
        const area =
          pts.reduce((s, [x, y], i) => {
            const b = pts[(i + 1) % pts.length]
            return s + x * b[1] - y * b[0]
          }, 0) / 2
        const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        let self = false
        pts.forEach((a, i) => {
          const b = pts[(i + 1) % pts.length]
          for (let j = i + 2; j < pts.length; j++) {
            const c = pts[j],
              d = pts[(j + 1) % pts.length]
            if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) self = true
          }
        })
        emit(
          self || Math.abs(area) < 1e-7 ? 'error' : 'pass',
          'profile.shape',
          '轮廓有效性',
          self ? '轮廓存在交叉边' : '轮廓面积 ' + fmt(Math.abs(area)) + ' mm²',
          ids,
        )
      }
      break
    }
  }
  if (
    (p.motion.mode !== 'none' || ['tank', 'train', 'suspension', 'engine', 'belt'].includes(p.type)) &&
    p.motion.ratio === 0
  )
    emit('note', 'motion.stop', p.name, '倍率为零，运动暂停', ids)
}
function checkIntent(pr, ctx, emit) {
  const { base, sel, mode, text = '' } = ctx
  if (!base || !mode) return
  const intent = readIntent(text, base, sel, mode)
  const before = new Map(base.parts.map((a) => [a.id, a]))
  const changed = pr.parts.filter((a) => !same(before.get(a.id), a))
  const removed = base.parts.filter((a) => !find(pr, a.id))
  if (mode !== 'new') {
    const hidden = changed.filter((a) => before.has(a.id) && !before.get(a.id).hidden && a.hidden)
    if (
      hidden.length &&
      (!/隐藏|不可见|不显示/.test(text) || /不(?:要|能|得)?隐藏|保留全部零件|保持可见/.test(text))
    )
      emit(
        'error',
        'scope.hide',
        '需求没有同意隐藏',
        '将隐藏 ' + hidden.map((p) => p.name).join('、'),
        hidden.map((p) => p.id),
        { blocked: true },
      )
    if (removed.length && !intent.allowRemove)
      emit(
        'error',
        'scope.delete',
        '需求没有同意删除',
        '将移除 ' + removed.map((p) => p.name).join('、'),
        removed.map((p) => p.id),
        { blocked: true },
      )
    if (mode === 'add' && (removed.length || changed.some((a) => before.has(a.id)) || pr.rpm !== base.rpm))
      emit('error', 'scope.add', '追加影响已有对象', '追加模式只允许创建新零件。', [], { blocked: true })
    if (intent.restrict && intent.subject) {
      const extra = changed.concat(removed).filter((a) => a.id !== intent.subject)
      if (extra.length)
        emit(
          'error',
          'scope.extra',
          '超出指定范围',
          '额外改动 ' + extra.map((p) => p.name).join('、'),
          extra.map((a) => a.id),
          { blocked: true },
        )
      if (pr.rpm !== base.rpm && !intent.facts.some((f) => f.key === 'rpm'))
        emit(
          'error',
          'scope.speed',
          '未要求改变主轴转速',
          '原设定 ' + base.rpm + ' rpm，收到 ' + pr.rpm + ' rpm',
          [],
          { blocked: true },
        )
      const keys = intent.facts
        .filter((a) => a.id === intent.subject && a.key.startsWith('params.'))
        .map((a) => a.key.slice(7))
      const a = before.get(intent.subject),
        b = find(pr, intent.subject)
      if (
        a &&
        b &&
        keys.length &&
        intent.facts.every((f) => f.key === 'rpm' || f.key.startsWith('params.')) &&
        !/颜色|色|位置|移动|旋转|相位|材质/.test(text) &&
        !/其[他余它]零件/.test(text)
      ) {
        const fields = Object.keys(a.params).filter((k) => !keys.includes(k) && a.params[k] !== b.params[k])
        for (const k of [
          'type',
          'parent',
          'name',
          'pos',
          'rot',
          'motion',
          'hidden',
          'color',
          'material',
          'opacity',
          'cut',
          'points',
          'masked',
        ])
          if (!same(a[k], b[k])) fields.push(k)
        if (fields.length)
          emit('error', 'scope.fields', '额外改动了受保护字段', fields.join('、'), [a.id], {
            blocked: true,
          })
      }
    }
    for (const id of cleanQA(base.qa).locks)
      if (!same(find(pr, id), find(base, id)))
        emit('error', 'scope.lock', '锁定件被修改', id + ' 已锁定，不允许自动修改或删除。', [id], {
          blocked: true,
        })
  }
  if (!intent.text) return
  const use = mode === 'add' ? changed : pr.parts
  if (mode !== 'edit' && /法兰/.test(text)) flangeIntent(use, text, emit)
  if (mode !== 'edit' && /桌子|书桌|木桌|桌板/.test(text)) deskIntent(use, text, emit)
  for (const type of intent.types)
    if (
      mode !== 'edit' &&
      !use.some((a) => a.type === type) &&
      !(type === 'train' && use.filter((a) => a.type === 'gear').length >= 2)
    )
      emit(
        'error',
        'intent.missing',
        '缺少要求的机构',
        '未找到 ' + kinds[type].label + '，请核对是否以其他方式组合。',
      )
  for (const f of intent.facts) {
    const pool = f.id ? use.filter((a) => a.id === f.id) : use.filter((a) => !f.type || f.type === a.type)
    if (f.key !== 'rpm' && pool.length !== 1) {
      emit(
        'warning',
        'intent.ambiguous',
        f.label + ' · 需确认',
        '要求 ' + f.value + '，没有唯一可匹配的对象。',
      )
      continue
    }
    const id = f.key === 'rpm' ? '' : pool[0].id,
      v = targetValue(pr, id, f.key)
    emit(
      near(v, f.value) ? 'pass' : 'error',
      'intent.value',
      '需求 · ' + f.label,
      '要求 ' + f.value + '，得到 ' + fmt(v),
      id ? [id] : [],
      { actual: v, expected: f.value, target: { id, key: f.key, op: 'eq', value: f.value } },
    )
  }
  emit(
    !intent.facts.length && /\d/.test(text) && !/法兰|木桌|书桌|桌子/.test(text) ? 'warning' : 'note',
    'intent.coverage',
    '中文需求覆盖',
    '识别 ' + intent.facts.length + ' 条数值条件。外形、用途和未识别的语句请人工复核。',
  )
}

export function audit(project, ctx = {}) {
  const rows = [],
    warn = [...(ctx.warnings || [])]
  const emit = (level, code, title, detail, ids = [], extra = {}) => {
    const row = { level, code, title, detail, ids, ...extra }
    if (level !== 'error' || !row.fixes?.length) delete row.fixes
    rows.push(row)
  }
  let pr,
    stats = null,
    traces = []
  try {
    pr = validate(project, warn)
    const qa = cleanQA(pr.qa)
    emit(
      'pass',
      'structure',
      '装配关系',
      '已检查 ' + pr.parts.length + ' 个对象的 ID、父级、循环引用与切削体关系。',
    )
    for (const detail of new Set(warn)) emit('warning', 'normalize', '参数被转换', detail)
    for (const p of pr.parts) partChecks(pr, p, emit)
    for (const t of qa.targets) {
      const part = find(pr, t.id)
      const actual = targetValue(pr, t.id, t.key),
        ok =
          Number.isFinite(actual) &&
          (t.op === 'eq' ? near(actual, t.value) : t.op === 'min' ? actual >= t.value : actual <= t.value)
      const label = targetLabels(part, kinds)[t.key] || t.key
      const locked = qa.locks.includes(t.id)
      const hint =
        !part && t.id
          ? '。目标零件已移除。'
          : locked
            ? '。零件已锁定，请手动核对条件。'
            : t.key === 'center' && part?.type === 'train'
              ? '。中心距由两轮齿数和模数共同决定。'
              : ''
      const fix =
        t.key === 'rpm'
          ? 'rpm'
          : ['x', 'y', 'z'].includes(t.key) && part
            ? t.key
            : t.key.startsWith('params.') && Object.hasOwn(part?.params || {}, t.key.slice(7))
              ? t.key
              : ['phase', 'ratio', 'amplitude'].includes(t.key)
                ? 'motion.' + t.key
                : null
      emit(
        ok ? 'pass' : 'error',
        'target.' + t.key,
        (part?.name || '工程') + ' · ' + label,
        '要求 ' + opLabel[t.op] + ' ' + t.value + '，实际 ' + fmt(actual) + (ok ? '' : hint),
        t.id ? [t.id] : [],
        { actual, expected: t.value, fixes: fix ? [C(t.id, fix, t.value)] : [] },
      )
    }
    for (const id of qa.locks)
      if (!find(pr, id))
        emit('error', 'locked.missing', '锁定对象不存在', '原 ID ' + id + ' 已不存在，请核对规则。', [id])
    for (const pair of qa.pairs) {
      const a = find(pr, pair.a),
        b = find(pr, pair.b)
      if (!a || !b || a.cut || b.cut) {
        emit('error', 'pair.missing', '装配关系失效', '对象不存在或已改为切削体，请更新关系。', [
          pair.a,
          pair.b,
        ])
        continue
      }
      if (pair.kind === 'mesh') {
        if (a.type === 'gear' && b.type === 'gear') gearPair(a, b, emit)
        else emit('error', 'gear.type', '啮合关系需要两个直齿轮', '请选择两个独立直齿轮。', [a.id, b.id])
      }
      if (pair.kind === 'shaft') {
        if (['bearing', 'tube', 'gear'].includes(a.type) && b.type === 'cylinder') shaftPair(a, b, emit)
        else
          emit('error', 'shaft.type', '轴孔关系类型不符', '第一件选轴承、直齿轮或管，第二件选圆柱。', [
            a.id,
            b.id,
          ])
      }
    }
    if (pr.parts.filter((p) => p.type === 'gear').length >= 2 && !qa.pairs.some((p) => p.kind === 'mesh'))
      emit(
        'warning',
        'gear.unbound',
        '未指定啮合关系',
        '请在规则中按顺序选择主动轮和从动轮，才能校核中心距和速比。',
      )
    if (pr.parts.some((p) => p.type === 'tank')) {
      traces = scenarios(qa.tank)
      for (const t of traces)
        emit(
          t.ok ? 'pass' : 'error',
          'tank.' + t.key,
          '互锁实验 · ' + t.title,
          t.expect + '。第 ' + t.trace.length + ' 秒，' + stateLabel(t.trace.at(-1).after),
          [],
          { fixes: qa.tank.off.includes(t.key) ? [C('', 'guard', t.key)] : [] },
        )
    }
    checkIntent(pr, ctx, emit)
    stats = inspectMotion(pr, emit)
  } catch (e) {
    emit('error', 'invalid', '模型无法完成检查', e.message, [], { blocked: true })
  }
  rows.sort(
    (a, b) =>
      ['error', 'warning', 'pass', 'note'].indexOf(a.level) -
      ['error', 'warning', 'pass', 'note'].indexOf(b.level),
  )
  const counts = { error: 0, warning: 0, pass: 0, note: 0 }
  for (const row of rows) counts[row.level]++
  return {
    title: pr?.title || '未通过校验',
    counts,
    rows,
    stats,
    traces,
    blocked: rows.some((r) => r.blocked),
    canFix: rows.some((r) => r.fixes?.some((x) => !x.id || !pr?.qa?.locks.includes(x.id))),
  }
}
export const problems = (report) => report.rows.filter((r) => r.level === 'error')
export const recap = (report) =>
  report.rows
    .filter((r) => ['error', 'warning'].includes(r.level))
    .slice(0, 12)
    .map((r) => r.code + ' ' + r.ids.join('/') + ' ' + r.title + ' ' + r.detail)
    .join('\n')
function applyPatch(p, f) {
  if (f.field === 'guard') {
    p.qa.tank.off = p.qa.tank.off.filter((k) => k !== f.value)
    return
  }
  if (f.field === 'rpm') {
    p.rpm = f.value
    return
  }
  const a = find(p, f.id)
  if (!a) return
  if (f.field === 'pos') {
    a.pos = f.value
    return
  }
  if (['x', 'y', 'z'].includes(f.field)) {
    a.pos['xyz'.indexOf(f.field)] = f.value
    return
  }
  const [group, key] = f.field.split('.')
  if ((group === 'motion' || group === 'params') && Object.hasOwn(a[group], key)) a[group][key] = f.value
}
export function diffProject(old, pr) {
  const lines = []
  const mark = (name, a, b) => {
    if (!same(a, b))
      lines.push(
        name +
          '　' +
          (Array.isArray(a) ? a.map(fmt).join(', ') : typeof a === 'number' ? fmt(a) : String(a ?? '无')) +
          ' → ' +
          (Array.isArray(b) ? b.map(fmt).join(', ') : typeof b === 'number' ? fmt(b) : String(b ?? '无')),
      )
  }
  mark('主轴转速', old.rpm, pr.rpm)
  if (!same(old.qa?.tank, pr.qa?.tank)) lines.push('更新虚拟槽的互锁设置')
  for (const b of pr.parts) {
    const a = find(old, b.id)
    if (!a) {
      lines.push('新增 ' + b.name)
      continue
    }
    for (const key of [
      'pos',
      'rot',
      'parent',
      'type',
      'name',
      'color',
      'material',
      'hidden',
      'opacity',
      'cut',
    ])
      mark(b.name + ' · ' + ({ pos: '位置', rot: '角度', color: '颜色' }[key] || key), a[key], b[key])
    for (const k of Object.keys(b.params))
      mark(b.name + ' · ' + kinds[b.type].fields[k].title, a.params[k], b.params[k])
    for (const k of Object.keys(b.motion))
      mark(
        b.name + ' · ' + ({ ratio: '倍率', phase: '相位', amplitude: '振幅' }[k] || k),
        a.motion[k],
        b.motion[k],
      )
    if (!same(a.points, b.points)) lines.push(b.name + ' · 轮廓坐标变化')
  }
  for (const a of old.parts) if (!find(pr, a.id)) lines.push('删除 ' + a.name)
  return lines
}
export function solve(pr, ctx = {}, first = audit(pr, ctx)) {
  let draft = copy(pr),
    report = first
  const history = []
  for (let round = 1; round <= 3 && report.canFix; round++) {
    const work = copy(draft)
    const fixes = problems(report)
      .flatMap((r) => r.fixes || [])
      .filter((f) => !(f.id && draft.qa?.locks.includes(f.id)))
    if (!fixes.length) break
    for (const f of fixes) applyPatch(work, f)
    const warn = []
    let next
    try {
      next = validate(work, warn)
    } catch {
      break
    }
    if (warn.length || same(next, draft)) break
    const after = audit(next, ctx)
    const signature = (r) => [r.code, r.title, r.expected, ...r.ids].join('/')
    // Never silently trade an error for a new one, change an out-of-scope part, or relax a user rule.
    if (
      after.blocked ||
      after.counts.error >= report.counts.error ||
      after.rows.some(
        (r) =>
          ['error', 'warning'].includes(r.level) &&
          !report.rows.some((x) => signature(x) === signature(r) && x.level === r.level),
      )
    )
      break
    history.push({
      round,
      changes: diffProject(draft, next),
      before: report.counts.error,
      after: after.counts.error,
      causes: problems(report).map((r) => r.title),
    })
    draft = next
    report = after
  }
  return { draft, report, history, original: first }
}
export function evaluatePlan(base, data, mode, text, sel) {
  const warnings = [],
    draft = mergePlan(base, data, mode, warnings)
  const ctx = { base, mode, text, sel, warnings }
  const result = solve(draft, ctx)
  return { ...result, warn: warnings, ctx }
}

// For common multi-part prompts, measure the parts used for the actual cut or assembly.
function flangeIntent(parts, text, emit) {
  const s = text.normalize('NFKC').replace(/\s/g, '')
  const bodies = parts.filter(
    (p) => !p.cut && p.type === 'cylinder' && parts.some((b) => b.cut && b.parent === p.id),
  )
  if (bodies.length !== 1) {
    emit('warning', 'flange.unknown', '法兰结构需复核', '未识别到唯一的圆柱母体和切孔组合。')
    return
  }
  const body = bodies[0],
    ids = [body.id]
  const holes = parts.filter((p) => p.parent === body.id && p.cut && !p.hidden && p.type === 'cylinder')
  if (holes.some((p) => p.rot.some(Boolean))) {
    emit('warning', 'flange.axis', '法兰孔轴向', '自动检查只支持平行 Y 轴的圆柱切削体。', ids)
    return
  }
  const radius = (p) => Math.hypot(p.pos[0], p.pos[2])
  const center = holes.filter((p) => radius(p) < 1e-4),
    outer = holes.filter((p) => radius(p) >= 1e-4)
  function measure(pattern, label, values, code, targets = ids, unit = ' mm') {
    const v = s.match(pattern)
    if (!v) return
    const x = +v[1],
      ok = values.length && values.every((a) => near(a, x, 0.001))
    emit(
      ok ? 'pass' : 'error',
      'flange.' + code,
      label,
      '要求 ' +
        x +
        unit +
        '，实际 ' +
        (values.length ? [...new Set(values.map(fmt))].join(' / ') + unit : '未找到'),
      targets,
      { expected: x },
    )
  }
  measure(
    /(?:外径|直径)(\d+(?:\.\d+)?)(?:mm|毫米)?(?:、|,|的|法兰|厚)/i,
    '法兰外径',
    [body.params.r * 2],
    'diameter',
  )
  measure(/厚(?:度)?(\d+(?:\.\d+)?)(?![\d.]|厘米|cm)/i, '法兰厚度', [body.params.h], 'thickness')
  measure(
    /(?:中间孔|中心孔|中孔|内孔)(?:直径)?(\d+(?:\.\d+)?)(?![\d.]|厘米|cm)/i,
    '中心孔直径',
    center.map((p) => p.params.r * 2),
    'bore',
  )
  measure(/(?:均布|分布|开|钻|打)(\d+)(?:个|孔)/, '外围孔数', [outer.length], 'count', ids, ' 个')
  measure(
    /半径(\d+(?:\.\d+)?)(?:mm|毫米)?(?:的)?(?:圆周|圆上|分度圆)/i,
    '孔分布半径',
    outer.map(radius),
    'pitch',
  )
  measure(
    /(?:孔径|个直径|个孔直径)(\d+(?:\.\d+)?)(?![\d.]|厘米|cm)/i,
    '外围孔径',
    outer.map((p) => p.params.r * 2),
    'hole',
  )
  if (/均布|均匀分布/.test(s) && outer.length >= 2) {
    const angles = outer.map((p) => Math.atan2(p.pos[2], p.pos[0]) / DEG).sort((a, b) => a - b)
    const max = Math.max(
      ...angles.map((a, i) => Math.abs((angles[i + 1] ?? angles[0] + 360) - a - 360 / angles.length)),
    )
    const radii = outer.map(radius),
      delta = Math.max(...radii) - Math.min(...radii)
    emit(
      max < 0.1 && delta < 0.05 ? 'pass' : 'error',
      'flange.pattern',
      '周向均布',
      '最大角距偏差 ' + fmt(max) + '°，半径差 ' + fmt(delta) + ' mm。教学判定阈值为 0.1° 和 0.05 mm。',
      ids,
    )
  }
  if (/通孔|贯穿/.test(s)) {
    const invalid = outer.filter(
      (p) =>
        p.params.h / 2 - Math.abs(p.pos[1]) < body.params.h / 2 || radius(p) + p.params.r > body.params.r,
    )
    emit(
      outer.length && !invalid.length ? 'pass' : 'error',
      'flange.through',
      '外围通孔',
      '有 ' + invalid.length + ' 处未贯穿或越过外缘，共 ' + outer.length + ' 个外围圆孔。',
      ids,
    )
  }
}
function deskIntent(parts, text, emit) {
  const s = text.normalize('NFKC').replace(/\s/g, '')
  const flat = parts.filter((p) => p.type === 'box' && !p.cut && !p.hidden && !p.rot.some(Boolean))
  const top = flat.find((p) => /桌板|桌面|台面/.test(p.name))
  const legs = flat.filter((p) => p.parent === top?.parent && /腿|桌脚|支脚/.test(p.name))
  if (!top || !legs.length) {
    emit(
      'warning',
      'desk.unknown',
      '桌面和桌腿需复核',
      '仅自动检查同级、未旋转、按桌板和桌腿命名的长方体。',
    )
    return
  }
  const ids = [top.id, ...legs.map((p) => p.id)]
  const ys = legs.map((p) => p.pos[1] - p.params.h / 2)
  const gaps = legs.map((p) => Math.abs(top.pos[1] - top.params.h / 2 - (p.pos[1] + p.params.h / 2)))
  const outside = legs.some((p) =>
    [0, 2].some(
      (i) => Math.abs(p.pos[i] - top.pos[i]) >= (p.params[i ? 'd' : 'w'] + top.params[i ? 'd' : 'w']) / 2,
    ),
  )
  const spread = Math.max(...ys) - Math.min(...ys),
    max = Math.max(...gaps)
  emit(
    max < 0.01 && spread < 0.01 && !outside ? 'pass' : 'error',
    'desk.contact',
    '桌面支撑点',
    '顶面与桌板底面的最大高度差 ' +
      fmt(max) +
      ' mm，支脚落差 ' +
      fmt(spread) +
      ' mm。' +
      (outside ? '有桌腿在板面范围之外。' : ''),
    ids,
  )
  if (/四条|4条|四根|4根/.test(s))
    emit(
      legs.length === 4 ? 'pass' : 'error',
      'desk.count',
      '桌腿数量',
      '要求 4 件，实际 ' + legs.length + ' 件。',
      ids,
    )
  for (const [label, x] of [
    ['宽', top.params.w],
    ['深', top.params.d],
    ['高', top.pos[1] + top.params.h / 2 - Math.min(...ys)],
  ]) {
    const match = s.match(new RegExp(label + '(?:度)?(\\d+(?:\\.\\d+)?)(?![\\d.]|厘米|cm|米|m(?!m))', 'i'))
    if (match)
      emit(
        near(x, +match[1], 0.01) ? 'pass' : 'error',
        'desk.size',
        '书桌 · ' + label,
        '要求 ' + match[1] + ' mm，实际 ' + fmt(x) + ' mm',
        ids,
        { expected: +match[1], actual: x },
      )
  }
}
