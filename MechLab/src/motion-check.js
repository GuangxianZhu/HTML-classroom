import * as T from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { build, dispose, machineTypes } from './machines.js'
import { cleanQA } from './constraints.js'
const V = (...a) => new T.Vector3(...a),
  rad = Math.PI / 180,
  eps = 1e-5
const fmt = (n) => Number(n.toFixed(4))
const pairKey = (a, b) => [a, b].sort().join('/')
const ownMeshes = (obj) => {
  const meshes = []
  function walk(o) {
    if (!o.visible || o.userData.partID) return
    if (o.isMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      meshes.push(o)
    }
    o.children.forEach(walk)
  }
  walk(obj)
  return meshes
}
function pose(item) {
  const m = item.node.local.matrixWorld
  item.center.setFromMatrixPosition(m)
  item.axes.forEach((v, i) => v.setFromMatrixColumn(m, i).normalize())
  item.bounds.makeEmpty()
  for (const mesh of item.meshes)
    item.bounds.union(temp.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld))
}
const temp = new T.Box3()
function sphereBox(s, b) {
  const diff = V().subVectors(s.center, b.center)
  const ds = b.axes.map((n, i) => Math.abs(diff.dot(n)) - b.half[i])
  const signed = Math.hypot(...ds.map((x) => Math.max(0, x))) + Math.min(0, Math.max(...ds))
  return s.p.params.r - signed
}
function extent(o, n) {
  return (
    o.half[0] * Math.abs(o.axes[0].dot(n)) +
    o.half[1] * Math.abs(o.axes[1].dot(n)) +
    o.half[2] * Math.abs(o.axes[2].dot(n))
  )
}
// Separating axis test for oriented boxes. Touching faces do not constitute penetration.
function overlap(a, b) {
  if (a.p.type === 'sphere')
    return b.p.type === 'sphere'
      ? a.p.params.r + b.p.params.r - a.center.distanceTo(b.center)
      : sphereBox(a, b)
  if (b.p.type === 'sphere') return sphereBox(b, a)
  const diff = V().subVectors(a.center, b.center)
  let best = Infinity
  for (const n of [
    ...a.axes,
    ...b.axes,
    ...a.axes.flatMap((x) => b.axes.map((y) => V().crossVectors(x, y))),
  ]) {
    if (n.lengthSq() < 1e-14) continue
    n.normalize()
    best = Math.min(best, extent(a, n) + extent(b, n) - Math.abs(n.dot(diff)))
    if (best <= eps) return best
  }
  return best
}
function meshHit(a, b, cache, budget) {
  for (const u of a.meshes)
    for (const v of b.meshes) {
      if (--budget.n < 0) return null
      if (
        !temp
          .copy(u.geometry.boundingBox)
          .applyMatrix4(u.matrixWorld)
          .intersectsBox(new T.Box3().copy(v.geometry.boundingBox).applyMatrix4(v.matrixWorld))
      )
        continue
      for (const mesh of [u, v])
        if (!cache.has(mesh.geometry)) {
          const geo = mesh.geometry
          geo.boundsTree = new MeshBVH(geo, { indirect: true, verbose: false })
          cache.set(geo, geo.boundsTree)
        }
      if (
        cache
          .get(u.geometry)
          .intersectsGeometry(
            v.geometry,
            new T.Matrix4().copy(u.matrixWorld).invert().multiply(v.matrixWorld),
          )
      )
        return true
    }
  return false
}
// Only shorten an isolated linear slide, never change a coupled mechanism or a fixed stop.
function travelFix(a, b) {
  const { p } = a,
    q = b.p
  if (
    p.type !== 'box' ||
    q.type !== 'box' ||
    p.parent !== q.parent ||
    p.motion.mode !== 'slide' ||
    q.motion.mode !== 'none' ||
    [...p.rot, ...q.rot].some((v) => v !== 0)
  )
    return
  const i = 'xyz'.indexOf(p.motion.axis),
    limit = Math.abs(p.pos[i] - q.pos[i]) - a.half[i] - b.half[i]
  if (limit <= 0 || limit >= p.motion.amplitude) return
  return { id: p.id, field: 'motion.amplitude', value: Math.floor(limit * 10000) / 10000 }
}
function telemetry(p, local) {
  // Check the transforms the renderer actually uses, independently of display labels.
  const x = p.params,
    obj = (n) => local.getObjectByName(n)
  if (p.type === 'engine') {
    const rods = Array.from({ length: x.count }, (_, i) => [
      obj('活塞 ' + (i + 1)),
      obj('连杆 ' + (i + 1)),
      obj('曲柄 ' + (i + 1)),
    ])
    return [
      '曲柄销与连杆两端闭合',
      'mm',
      () => {
        let max = 0
        for (const [piston, rod, web] of rods) {
          const head = V(0, x.rod, 0).applyMatrix4(rod.matrixWorld)
          const pin = V(0, x.stroke / 2, 0).applyMatrix4(web.matrixWorld)
          max = Math.max(
            max,
            pin.distanceTo(rod.getWorldPosition(V())),
            head.distanceTo(piston.getWorldPosition(V())),
          )
        }
        return max
      },
    ]
  }
  if (p.type === 'train') {
    const a = obj('主动轮'),
      b = obj('从动轮')
    return [
      '齿轮角位移与速比',
      '°',
      () =>
        Math.abs(b.rotation.z - Math.PI - Math.PI / x.driven + (a.rotation.z * x.teeth) / x.driven) / rad,
    ]
  }
  if (p.type === 'belt') {
    const a = obj('主动带轮'),
      b = obj('从动带轮')
    return ['带轮圆周位移差', 'mm', () => Math.abs(a.rotation.z * x.r1 - b.rotation.z * x.r2)]
  }
  if (p.type === 'suspension') {
    const knot = obj('转向节'),
      arm = obj('下摆臂'),
      upper = obj('上摆臂')
    return [
      '两侧球头与摆臂端点闭合',
      'mm',
      () =>
        Math.max(
          ...[arm, upper].map((o, i) =>
            V(x.arm, 0, 0)
              .applyMatrix4(o.matrixWorld)
              .distanceTo(V(0, (i - 0.5) * x.gap, 0).applyMatrix4(knot.matrixWorld)),
          ),
        ),
    ]
  }
  if (p.type === 'tank') {
    const fluid = obj('液体')
    return [
      '液面在槽底与槽口之间',
      'mm',
      () => Math.max(0, -fluid.position.y * 2, fluid.position.y * 2 - x.h),
    ]
  }
}
// Sample this range, without assuming a single revolution is the period for every element.
export function inspectMotion(pr, emit) {
  const cfg = cleanQA(pr.qa),
    count = (360 * cfg.turns) / cfg.step + 1
  const scene = build(pr),
    nodes = scene.nodes,
    cache = new Map(),
    budget = { n: 60000 }
  try {
    const items = [],
      tests = [],
      map = new Map(),
      cuts = new Set(pr.parts.filter((p) => p.cut && !p.hidden).map((p) => p.parent))
    const hasMotion = pr.parts.some((p) => p.motion.mode !== 'none' || machineTypes.includes(p.type))
    let meshes = 0,
      bad = false
    for (const p of pr.parts) {
      if (p.cut || p.type === 'group') continue
      const node = nodes.get(p.id)
      const m = ownMeshes(node.local)
      const record = {
        p,
        node,
        meshes: m,
        center: V(),
        axes: [V(), V(), V()],
        bounds: new T.Box3(),
        half: [p.params.w / 2, p.params.h / 2, p.params.d / 2],
        simple: ['sphere', 'box'].includes(p.type) && !cuts.has(p.id),
      }
      if (node.base.visible && m.length) {
        let shown = true
        for (let o = node.base; o; o = o.parent) if (!o.visible) shown = false
        if (shown) meshes += m.length
      }
      for (const obj of m) {
        const a = obj.geometry.attributes.position
        if (!a?.count || !a.array.every(Number.isFinite)) bad = true
      }
      items.push(record)
      map.set(p.id, record)
      if (machineTypes.includes(p.type)) tests.push({ p, test: telemetry(p, node.local), max: 0, at: 0 })
    }
    emit(
      bad || !meshes ? 'error' : 'pass',
      'geometry',
      '可见几何体',
      bad ? '发现无效顶点' : meshes + ' 个可见网格' + (!meshes ? '，请添加或显示实体' : ''),
    )
    const checks = [],
      explicit = new Set(cfg.pairs.map((x) => pairKey(x.a, x.b)))
    for (const v of cfg.pairs.filter((e) => e.kind === 'avoid')) {
      const a = map.get(v.a),
        b = map.get(v.b)
      if (!a || !b || !a.meshes.length || !b.meshes.length) {
        emit('error', 'pair.empty', '无法检查指定对象', '请选择两个有几何体的独立实体', [v.a, v.b])
        continue
      }
      checks.push({ a, b, declared: true })
    }
    const primitives = items.filter((a) => a.simple)
    let skipped = 0
    for (let i = 0; i < primitives.length; i++)
      for (let j = i + 1; j < primitives.length; j++) {
        const a = primitives[i],
          b = primitives[j]
        if (explicit.has(pairKey(a.p.id, b.p.id))) continue
        if (checks.length >= 400) {
          skipped++
          continue
        }
        checks.push({ a, b })
      }
    const watched = new Set(checks.flatMap((c) => [c.a, c.b]))
    const samples = hasMotion ? count : 1
    for (let i = 0; i < samples; i++) {
      const angle = i * cfg.step
      scene.update(angle * rad, pr.rpm)
      for (const t of tests) {
        const v = t.test[2]()
        if (!Number.isFinite(v)) throw Error(t.p.name + ' 出现无效的运动坐标')
        if (v > t.max) {
          t.max = v
          t.at = angle
        }
      }
      for (const rec of watched) pose(rec)
      for (const c of checks) {
        const { a, b } = c
        if (c.incomplete || !a.bounds.intersectsBox(b.bounds)) continue
        let depth
        if (a.simple && b.simple) {
          depth = overlap(a, b)
          if (depth <= eps) continue
        } else {
          if (c.hit) continue
          const hit = meshHit(a, b, cache, budget)
          if (hit === null) {
            c.incomplete = true
            continue
          }
          if (!hit) continue
          depth = 0
        }
        if (!c.hit) c.hit = { first: angle, peak: angle, depth }
        if (depth > c.hit.depth) {
          c.hit.peak = angle
          c.hit.depth = depth
        }
      }
    }
    for (const { p, test, max, at } of tests) {
      const ok = max < 1e-4
      emit(
        ok ? 'pass' : 'error',
        'motion.' + p.type,
        p.name + ' · ' + test[0],
        '最大误差 ' + fmt(max) + ' ' + test[1],
        [p.id],
        { angle: at },
      )
    }
    let ok = 0
    for (const c of checks) {
      const { a, b } = c,
        names = a.p.name + ' / ' + b.p.name,
        ids = [a.p.id, b.p.id]
      if (c.incomplete) {
        emit('warning', 'motion.budget', names, '检查预算已用完，未覆盖整个区间', ids)
        continue
      }
      if (!c.hit) {
        ok++
        if (c.declared)
          emit(
            'pass',
            'motion.clear',
            names,
            a.simple && b.simple ? '采样未发现重叠' : '采样未发现网格表面相交，未排除完全包容',
            ids,
          )
        continue
      }
      const { first, peak, depth } = c.hit
      const rounded = a.p.params.round > 0 || b.p.params.round > 0
      const fix = c.declared && depth > 0 && !rounded ? travelFix(a, b) || travelFix(b, a) : null
      const detail =
        '首个命中角 ' +
        first +
        '°。' +
        (depth > 0
          ? '最大重叠 ' + fmt(depth) + ' mm，出现在 ' + peak + '°' + (rounded ? '，圆角使用外包长方体' : '')
          : '检测到网格表面相交或接触。') +
        (fix ? '。建议将振幅缩至 ' + fix.value + ' mm。' : '')
      emit(
        c.declared && !rounded && depth > 0 ? 'error' : 'warning',
        c.declared ? 'motion.hit' : 'motion.review',
        names,
        detail,
        ids,
        { angle: peak, first, depth, fixes: fix ? [fix] : [] },
      )
    }
    if (skipped)
      emit('warning', 'motion.limit', '部分零件对未检查', skipped + ' 对超过自动筛查上限，请单独指定关系')
    if (checks.length)
      emit(
        'note',
        'motion.range',
        '零件对筛查',
        ok +
          ' / ' +
          checks.length +
          ' 对在采样点未检出重叠。基础方块和球体自动筛查，其他网格需指定禁止重叠。',
      )
    if (
      hasMotion &&
      pr.parts.some((p) => Math.abs(p.motion.ratio) * cfg.step > 30 && p.motion.mode !== 'none')
    )
      emit(
        'warning',
        'motion.fast',
        '采样间隔较大',
        '部分零件在相邻采样点之间的相位差超过 30°，建议减小步长。',
      )
    return { samples, step: cfg.step, end: hasMotion ? 360 * cfg.turns : 0, pairs: checks.length, meshes }
  } finally {
    dispose(scene.root)
  }
}
