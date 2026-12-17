import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg'
import { clamp } from './catalog.js'
export const PI = Math.PI,
  TAU = 2 * PI,
  D = PI / 180,
  X = PI / 2,
  Z = -PI / 2,
  V = (...a) => new T.Vector3(...a)
export const steel = '#9aaebb',
  light = '#d4dfe4',
  black = '#202d3d',
  graphite = '#495c6e',
  brass = '#d79346',
  dark = '#122132',
  rubber = '#23303b',
  white = '#eef3f6',
  copper = '#b66f41'
export function group(parent, x = 0, y = 0, z = 0, name = '') {
  const a = new T.Group()
  a.position.set(x, y, z)
  a.name = name
  parent?.add(a)
  return a
}
export function mat(col, metalness = 0.58, roughness = 0.32, opacity = 1) {
  return new T.MeshStandardMaterial({
    color: col,
    metalness,
    roughness,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
    side: opacity < 1 ? T.DoubleSide : T.FrontSide,
  })
}
export function surface(p) {
  const [m, r] = {
    metal: [0.63, 0.31],
    paint: [0.28, 0.27],
    plastic: [0.06, 0.32],
    rubber: [0.04, 0.78],
    glass: [0.03, 0.15],
    wood: [0.03, 0.75],
  }[p.material]
  return mat(p.color, m, r, p.opacity)
}
export function mesh(g, geo, c, x = 0, y = 0, z = 0, name = '') {
  const m = new T.Mesh(geo, c?.isMaterial ? c : mat(c))
  m.position.set(x, y, z)
  m.name = name
  m.castShadow = !m.material.transparent
  m.receiveShadow = true
  g.add(m)
  return m
}
export function box(g, w, h, d, c, x = 0, y = 0, z = 0, b = 0, name = '') {
  return mesh(
    g,
    b > 0 ? new RoundedBoxGeometry(w, h, d, 2, b) : new T.BoxGeometry(w, h, d),
    c,
    x,
    y,
    z,
    name,
  )
}
export function cyl(g, r, h, c, x = 0, y = 0, z = 0, axis = 'y', n = 48, r2 = r, name = '') {
  const a = mesh(g, new T.CylinderGeometry(r2, r, h, n), c, x, y, z, name)
  if (axis === 'z') a.rotation.x = X
  if (axis === 'x') a.rotation.z = Z
  return a
}
export function sphere(g, r, c, x = 0, y = 0, z = 0, n = 24) {
  return mesh(g, new T.SphereGeometry(r, n, Math.max(10, n / 2)), c, x, y, z)
}
export function donut(g, r, w, c, x = 0, y = 0, z = 0, axis = 'z', segments = 64) {
  const a = mesh(g, new T.TorusGeometry(r, w, 12, segments), c, x, y, z)
  if (axis === 'y') a.rotation.x = X
  if (axis === 'x') a.rotation.y = X
  return a
}
export function extrude(shape, depth, bevel = 0) {
  let b = Math.min(bevel, depth * 0.25)
  const geo = new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * b,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 24,
    steps: 1,
  })
  geo.translate(0, 0, -depth / 2 + b)
  return geo
}
export function hole(s, x, y, r) {
  if (r <= 0) return
  const h = new T.Path()
  h.absarc(x, y, r, 0, TAU, true)
  s.holes.push(h)
}
export function ringShape(r, ri = 0) {
  const s = new T.Shape()
  s.absarc(0, 0, r, 0, TAU, false)
  hole(s, 0, 0, ri)
  return s
}
export function sleeve(g, r, ri, h, c, x = 0, y = 0, z = 0, axis = 'y', b = 0) {
  // A revolved cross-section keeps the inner bore and the two annular faces distinct.
  const b0 = Math.min(b, (r - ri) / 3, h / 3),
    a = h / 2
  const path =
    b0 > 0
      ? [
          [ri, -a],
          [r - b0, -a],
          [r, -a + b0],
          [r, a - b0],
          [r - b0, a],
          [ri, a],
          [ri, -a],
        ]
      : [
          [ri, -a],
          [r, -a],
          [r, a],
          [ri, a],
          [ri, -a],
        ]
  const obj = mesh(g, latheGeo(path, TAU, 64, true), c, x, y, z)
  if (axis === 'x') obj.rotation.z = Z
  if (axis === 'z') obj.rotation.x = X
  return obj
}
function latheGeo(pts, angle = TAU, n = 64, flat = false) {
  // Duplicate the vertices at changes of slope for sharp machined edges.
  if (!flat)
    return new T.LatheGeometry(
      pts.map(([x, y]) => new T.Vector2(x, y)),
      n,
      0,
      angle,
    )
  const a = [],
    indices = [],
    norm = [],
    uv = []
  for (let i = 1; i < pts.length; i++) {
    const [r, y] = pts[i - 1],
      [s, h] = pts[i],
      l = Math.hypot(h - y, r - s) || 1,
      offset = a.length / 3
    for (let k = 0; k <= n; k++) {
      const t = (k * angle) / n,
        si = Math.sin(t),
        co = Math.cos(t)
      a.push(r * si, y, r * co, s * si, h, s * co)
      for (let j = 0; j < 2; j++) norm.push((si * (h - y)) / l, (r - s) / l, (co * (h - y)) / l)
      uv.push(k / n, 0, k / n, 1)
      if (k < n) {
        const j = offset + 2 * k
        indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3)
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [key, p, m] of [
    ['position', a, 3],
    ['normal', norm, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(p, m))
  return g.setIndex(indices)
}
export function align(obj, start, end, scaleY = false) {
  const a = V(...start),
    b = V(...end),
    v = b.clone().sub(a)
  obj.position.copy(a).lerp(b, 0.5)
  if (scaleY) obj.scale.y = v.length()
  obj.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize())
  return obj
}
export function bar(g, start, end, r, c, n = 20) {
  return align(cyl(g, r, V(...start).distanceTo(V(...end)), c, 0, 0, 0, 'y', n), start, end)
}
export function coil(g, r, wire, h, n, c) {
  class Helix extends T.Curve {
    getPoint(t, target = V()) {
      return target.set(r * Math.sin(t * n * TAU), h * (t - 0.5), r * Math.cos(t * n * TAU))
    }
  }
  return mesh(g, new T.TubeGeometry(new Helix(), Math.ceil(n * 32), wire, 10, false), c)
}
export function gear(g, t, mod, w, bore, c, drill = false) {
  // Involute flanks sampled from the base circle, 20 degree pressure angle.
  const pitch = (mod * t) / 2,
    outer = pitch + mod,
    root = pitch - 1.25 * mod,
    base = pitch * Math.cos(20 * D),
    s = new T.Shape(),
    step = TAU / t
  const inv = (r) => {
    const a = Math.acos(Math.min(1, base / r))
    return Math.tan(a) - a
  }
  const half = (r) => PI / (2 * t) + inv(pitch) - inv(r) - 0.01 / t
  const point = (r, a, first = false) => s[first ? 'moveTo' : 'lineTo'](r * Math.cos(a), r * Math.sin(a))
  const lo = Math.max(base, root)
  for (let i = 0; i < t; i++) {
    const a = i * step
    point(root, a - step / 2, !i)
    if (lo > root) point(root, a - half(lo))
    for (let j = 0; j <= 5; j++) {
      const r = lo + ((outer - lo) * j) / 5
      point(r, a - half(r))
    }
    point(outer, a)
    for (let j = 5; j >= 0; j--) {
      const r = lo + ((outer - lo) * j) / 5
      point(r, a + half(r))
    }
    if (lo > root) point(root, a + half(lo))
  }
  s.closePath()
  hole(s, 0, 0, bore / 2)
  if (drill && bore < root * 0.93)
    for (let i = 0; i < 6; i++)
      hole(s, Math.sin((i * PI) / 3) * root * 0.66, Math.cos((i * PI) / 3) * root * 0.66, root * 0.145)
  return mesh(g, extrude(s, w, Math.min(0.14, mod * 0.03)), c)
}
export function wheel(g, r, w, n, c) {
  const tire = mat('#202936', 0.06, 0.8)
  sleeve(g, r, r * 0.71, w, tire, 0, 0, 0, 'z', r * 0.08)
  for (let i = -1; i <= 1; i++) donut(g, r * 0.997, r * 0.008, black, 0, 0, w * i * 0.24)
  sleeve(g, 0.735 * r, 0.65 * r, w * 0.93, steel, 0, 0, 0, 'z', 2)
  const hub = cyl(g, r * 0.21, w * 0.88, c, 0, 0, 0, 'z')
  cyl(g, r * 0.12, w * 0.91, graphite, 0, 0, 0, 'z')
  for (let i = 0; i < n; i++) {
    const a = group(g)
    a.rotation.z = (i * TAU) / n
    box(a, r * 0.105, r * 0.55, w * 0.14, c, 0, r * 0.425, w * 0.334, r * 0.014).rotation.z = 0.1
  }
  for (let i = 0; i < 5; i++)
    cyl(
      g,
      r * 0.025,
      w * 0.94,
      light,
      r * 0.16 * Math.sin((i * TAU) / 5),
      r * 0.16 * Math.cos((i * TAU) / 5),
      0,
      'z',
      6,
    )
  return hub
}
export function bearing(g, x, c) {
  const r = x.r,
    b = x.hole / 2,
    th = (r - b) * 0.22
  sleeve(g, r, r - th, x.width, c, 0, 0, 0, 'z', th * 0.12)
  sleeve(g, b + th, b, x.width, c, 0, 0, 0, 'z', th * 0.12)
  const rad = (r - b - 2 * th) * 0.5,
    mid = (r + b) / 2,
    num = clamp(Math.floor(((PI * mid) / rad) * 0.86), 6, 46)
  donut(g, mid, rad * 0.28, brass)
  for (let i = 0; i < num; i++)
    sphere(g, rad, light, mid * Math.cos((i * TAU) / num), mid * Math.sin((i * TAU) / num), 0)
}
export function simple(g, p) {
  const x = p.params,
    c = surface(p)
  let o
  switch (p.type) {
    case 'box':
      o = box(g, x.w, x.h, x.d, c, 0, 0, 0, x.round)
      break
    case 'cylinder':
    case 'cone':
      o = cyl(g, x.r, x.h, c, 0, 0, 0, 'y', 64, x.top ?? x.r)
      break
    case 'tube':
      o = sleeve(g, x.r, x.r - x.wall, x.h, c)
      break
    case 'ring':
      o = donut(g, x.r, x.wire, c, 0, 0, 0, 'y')
      break
    case 'sphere':
      o = sphere(g, x.r, c, 0, 0, 0, 48)
      break
    case 'spring':
      o = coil(g, x.r, x.wire, x.h, x.turns, c)
      break
    case 'gear':
      o = gear(g, x.teeth, x.mod, x.width, x.hole, c)
      break
    case 'bearing':
      bearing(g, x, c)
      break
    case 'bolt': {
      const a = x.dia
      cyl(g, a * 0.92, a * 0.63, c, 0, a * 0.315, 0, 'y', 6)
      cyl(g, a * 0.5, x.h, c, 0, -x.h / 2)
      cyl(g, a * 0.34, 1, graphite, 0, a * 0.63, 0, 'y', 6)
      const n = Math.min(32, Math.floor(x.h / (a * 0.18)))
      for (let i = 0; i < n; i++)
        donut(g, 0.49 * a, 0.045 * a, c, 0, -x.h + (i + 0.5) * 0.18 * a, 0, 'y', 24)
      break
    }
    case 'wheel':
      wheel(g, x.r, x.width, x.spokes, c)
      break
    case 'pipe':
      for (let i = 1; i < p.points.length; i++) {
        bar(g, p.points[i - 1], p.points[i], x.r, c, 32)
        if (i > 1) sphere(g, x.r, c, ...p.points[i - 1])
      }
      break
    case 'lathe':
      o = mesh(g, latheGeo(p.points, x.angle * D, 72, true), c)
      c.side = T.DoubleSide
      break
    case 'profile': {
      const shape = new T.Shape(p.points.map((v) => new T.Vector2(...v)))
      shape.closePath()
      o = mesh(g, extrude(shape, x.d), c)
      break
    }
  }
  if (o) o.name = p.name
  return o
}
export function cuts(solid, tools) {
  const ev = new Evaluator()
  ev.useGroups = false
  ev.attributes = ['position', 'normal']
  let base = new Brush(solid.geometry)
  for (const p of tools) {
    const g = group(),
      obj = simple(g, p)
    obj.updateMatrix()
    const brush = new Brush(obj.geometry)
    brush.position.fromArray(p.pos)
    brush.rotation.set(...p.rot.map((x) => x * D))
    brush.updateMatrixWorld()
    base.updateMatrixWorld()
    const out = ev.evaluate(base, brush, SUBTRACTION)
    base.geometry.dispose()
    brush.geometry.dispose()
    obj.material.dispose()
    base = out
    if (!out.geometry.attributes.position?.count)
      throw Error('切削体完全覆盖了母体，请减小尺寸或移开切削体')
  }
  solid.geometry = base.geometry
}
