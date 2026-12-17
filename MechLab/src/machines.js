import * as T from 'three'
import {
  group,
  cyl,
  sleeve,
  box,
  bar,
  mesh,
  mat,
  ringShape,
  extrude,
  hole,
  gear,
  donut,
  sphere,
  align,
  coil,
  wheel,
  simple,
  cuts,
  surface,
  V,
  PI,
  TAU,
  D,
  X,
  Z,
  steel,
  light,
  black,
  graphite,
  brass,
  dark,
  white,
  copper,
} from './solid.js'
const f = (v, n = 1) => v.toFixed(n)
export const machineTypes = ['engine', 'train', 'tank', 'suspension', 'belt']
function engine(g, p) {
  const { bore: b, count: n, rod: L, stroke, fly, pitch, shell } = p.params,
    R = stroke / 2,
    r = b * 0.5,
    end = (pitch * n) / 2
  const accent = surface(p),
    chrome = mat('#c6d2db', 0.77, 0.26),
    alloy = mat('#b4c2ce', 0.64, 0.3),
    blue = mat('#354c63', 0.64, 0.33),
    gold = mat('#d59345', 0.65, 0.28)
  const rot = group(g, 0, 0, 0, '曲轴'),
    cranks = [],
    rad = Math.min(r * 0.43, R * 0.5),
    gap = Math.min(0.21 * pitch, 0.55 * r),
    thick = (pitch / 2 - gap) * 0.67
  const offset = (i) =>
    n === 4
      ? [0, PI, PI, 0][i]
      : n === 6
        ? [0, (2 * PI) / 3, (4 * PI) / 3, (4 * PI) / 3, (2 * PI) / 3, 0][i]
        : (TAU * i) / n
  const shaftRad = r * 0.41
  const outer = Math.max(rad * 1.25 + R, r * 1.44)
  const baseY = -Math.max(fly / 2 + 17, outer + 15)
  const bed = group(g, 0, baseY, 0, '主轴承座')
  box(bed, end * 2 + 45, 14, r * 3.08, blue, 0, -7, 0, 4)
  box(bed, end * 2 + 47, 4, r * 3.1, graphite, 0, -15, 0, 1)
  for (const s of [-1, 1]) {
    box(bed, end * 2 + 25, 5, r * 0.13, steel, 0, 0, s * r * 1.27, 1)
    for (const q of [-1, 1]) cyl(bed, 5, 5, chrome, q * (end + 1), 4, s * r * 1.27, 'y', 6)
  }
  for (let i = 0; i <= n; i++) {
    const x = i * pitch - end,
      l = pitch - 2 * (gap + thick)
    cyl(
      rot,
      shaftRad,
      l + (i === 0 || i === n ? 42 : 0),
      chrome,
      x + (i === 0 ? -21 : i === n ? 21 : 0),
      0,
      0,
      'x',
    )
    if (i !== 0 && i !== n) continue
    const mount = group(g, x, 0, 0, '轴承支架')
    box(mount, 19, -baseY, 1.42 * r, blue, 0, baseY / 2, 0, 4)
    box(mount, 26, 12, 2.22 * r, blue, 0, baseY + 6, 0, 3)
    for (const s of [-1, 1]) cyl(mount, 5.2, 6, chrome, 0, baseY + 14, s * r * 0.89, 'y', 6)
    sleeve(mount, shaftRad * 1.68, shaftRad * 1.03, 22, blue, 0, 0, 0, 'x', 1.5)
    sleeve(mount, shaftRad * 1.24, shaftRad, 25, gold, 0, 0, 0, 'x', 1.1)
  }
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * pitch,
      phase = offset(i)
    const web = group(rot, x, 0, 0, '曲柄 ' + (i + 1))
    web.rotation.x = phase
    for (const sign of [-1, 1]) {
      const xx = sign * (gap + thick / 2)
      const blade = new T.Shape(),
        u = Math.max(R * 0.85, r * 0.95)
      blade.moveTo(-rad * 1.26, R)
      blade.absarc(0, R, rad * 1.26, PI, 0, true)
      blade.lineTo(u * 0.99, -u * 0.44)
      blade.quadraticCurveTo(0, -u * 1.77, -u * 0.99, -u * 0.44)
      blade.closePath()
      mesh(web, extrude(blade, thick, 1.15), blue, xx).rotation.y = X
      cyl(web, rad * 0.86, thick + 1.8, steel, xx, R, 0, 'x')
      cyl(web, rad * 0.55, thick + 2.4, graphite, xx, R, 0, 'x')
      cyl(web, rad * 0.31, thick + 2.9, black, xx, R, 0, 'x', 6)
      cyl(web, rad * 0.42, thick + 2.6, graphite, xx, -u * 0.56, 0, 'x')
    }
    cyl(web, rad, 2 * gap + 3, chrome, 0, R, 0, 'x')
    const link = group(g, x, 0, 0, '连杆 ' + (i + 1)),
      big = rad * 1.56,
      small = r * 0.37
    const plate = new T.Shape()
    plate.moveTo(-big * 0.73, 0)
    plate.lineTo(-big * 0.44, L * 0.32)
    plate.lineTo(-small * 0.7, L)
    plate.lineTo(small * 0.7, L)
    plate.lineTo(big * 0.44, L * 0.32)
    plate.lineTo(big * 0.73, 0)
    plate.closePath()
    mesh(link, extrude(plate, 1.34 * gap, 1.3), alloy).rotation.y = X
    for (const s of [-1, 1]) {
      box(link, 1.6, L * 0.67, big * 0.53, graphite, s * gap * 0.7, L * 0.51, 0, 0.65)
      box(link, gap * 1.48, L * 0.77, r * 0.076, chrome, 0, L * 0.53, s * big * 0.408, 1).rotation.x =
        -s * 0.03
      cyl(link, r * 0.1, r * 0.4, chrome, 0, 0, s * big, 'y', 6)
    }
    sleeve(link, big, rad, 1.87 * gap, alloy, 0, 0, 0, 'x', 1.6)
    sleeve(link, rad * 1.18, rad * 0.88, 1.94 * gap, gold, 0, 0, 0, 'x', 0.65)
    cyl(link, small, gap * 1.67, alloy, 0, L, 0, 'x')
    const head = group(g, x, 0, 0, '活塞 ' + (i + 1))
    sleeve(head, r * 0.985, r * 0.77, r * 0.98, alloy, 0, r * 0.11, 0, 'y', 1.3)
    cyl(head, r * 0.95, r * 0.54, graphite, 0, r * 0.765)
    for (const height of [0.59, 0.775, 0.957]) {
      sleeve(head, r * 0.997, r * 0.91, r * 0.084, black, 0, height * r, 0, 'y', 0.4)
      cyl(head, r * 0.99, r * 0.088, chrome, 0, (height + 0.087) * r)
    }
    cyl(head, r * 0.989, r * 0.098, alloy, 0, 1.11 * r)
    sleeve(head, r * 0.985, r * 0.78, r * 0.045, chrome, 0, 1.166 * r, 0, 'y', 0.6)
    cyl(head, r * 0.768, r * 0.024, steel, 0, 1.156 * r)
    cyl(head, r * 0.246, 2.008 * r, graphite, 0, 0, 0, 'x')
    sleeve(head, r * 0.215, r * 0.135, 2.026 * r, chrome, 0, 0, 0, 'x', 0.8)
    cyl(head, r * 0.129, r * 2.024, black, 0, 0, 0, 'x')
    if (shell) {
      const y0 = L - R - r * 0.42,
        h = stroke + 1.7 * r
      sleeve(g, r + 3, r, h, mat('#70b8cd', 0.13, 0.18, 0.14), x, y0 + h / 2)
      for (const y of [y0, y0 + h]) sleeve(g, r + 4, r, 2.3, steel, x, y)
    }
    cranks.push({ head, link, phase })
  }
  // The flywheel, webs and every crankpin share the shaft's rotation.
  const F = fly / 2,
    fw = group(rot, end + 25, 0, 0, '飞轮')
  fw.rotation.y = X
  const plate = ringShape(F * 0.89, 0)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    hole(plate, F * 0.6 * Math.cos(a), F * 0.6 * Math.sin(a), F * 0.163)
  }
  mesh(fw, extrude(plate, 12, 1), accent)
  sleeve(fw, F, 0.86 * F, 23, accent, 0, 0, 0, 'z', 2.5)
  sleeve(fw, F * 1.004, 0.975 * F, 10, blue, 0, 0, 0, 'z', 0.7)
  cyl(fw, 0.34 * F, 27, blue, 0, 0, 0, 'z')
  cyl(fw, 0.208 * F, 31, chrome, 0, 0, 0, 'z')
  cyl(fw, 0.125 * F, 33, black, 0, 0, 0, 'z', 6)
  for (let i = 0; i < 6; i++)
    cyl(
      fw,
      F * 0.037,
      32,
      chrome,
      F * 0.274 * Math.cos((i * PI) / 3),
      F * 0.274 * Math.sin((i * PI) / 3),
      0,
      'z',
      6,
    )
  const drive = group(rot, -end - 24, 0, 0, '驱动端')
  drive.rotation.y = X
  gear(drive, 20, r * 0.083, 18, shaftRad, accent)
  cyl(drive, shaftRad * 0.8, 42, blue, 0, 0, 0, 'z', 6)
  return (a, rpm) => {
    rot.rotation.x = a
    let travel = 0
    for (const { phase, head, link } of cranks) {
      const t = a + phase,
        y = R * Math.cos(t),
        z = R * Math.sin(t),
        h = y + Math.sqrt(L * L - z * z)
      head.position.y = h
      link.position.y = y
      link.position.z = z
      link.rotation.x = -Math.asin(z / L)
      if (!phase) travel = R + L - h
    }
    return [
      ['总排量', f((n * PI * r * r * stroke) / 1e6, 3) + ' L'],
      ['一缸下移', f(travel) + ' mm'],
      ['曲轴转速', f(rpm) + ' rpm'],
    ]
  }
}
function train(g, p) {
  const { teeth: t, driven: u, mod: m, width: w, hole: b } = p.params,
    dist = (m * (t + u)) / 2,
    groups = []
  for (let i = 0; i < 2; i++) {
    const x = ((i ? 1 : -1) * dist) / 2,
      o = group(g, x, 0, 0, i ? '从动轮' : '主动轮'),
      r = ((i ? u : t) * m) / 2
    gear(o, i ? u : t, m, w, b, i ? mat('#53728b', 0.7, 0.28) : surface(p), true)
    const h = Math.min(r * 0.75, Math.max(b * 0.78, r * 0.34))
    sleeve(o, h, b / 2, w * 1.35, i ? graphite : p.color, 0, 0, 0, 'z', 0.5)
    cyl(o, b / 2, w * 1.86, steel, 0, 0, 0, 'z')
    cyl(o, b * 0.27, w * 1.9, black, 0, 0, 0, 'z', 6)
    cyl(o, r * 0.04, 1, white, r * 0.81, 0, w / 2 + 0.4, 'z')
    groups.push(o)
  }
  return (a, rpm) => {
    groups[0].rotation.z = a
    groups[1].rotation.z = PI + PI / u - (a * t) / u
    return [
      ['中心距', f(dist) + ' mm'],
      ['传动比', f(u / t, 2) + ' ∶ 1'],
      ['从动转速', f((-rpm * t) / u) + ' rpm'],
    ]
  }
}
function tank(g, p) {
  const { w, h, d, level, lid, cycle } = p.params,
    a = surface(p),
    b = Math.min(w, h, d) * 0.034
  const glass = mat('#bcdbe5', 0.06, 0.24, 0.2)
  box(g, w + 2 * b, b, d + 2 * b, steel, 0, -b / 2, 0, 2)
  const fluid = box(g, w - 0.8, 1, d - 0.8, mat('#2db8ce', 0.05, 0.16, 0.57), 0, 0.5)
  fluid.name = '液体'
  const top = box(g, w - 0.5, 1, d - 0.5, mat('#47e4f2', 0.1, 0.15, 0.74))
  for (const s of [-1, 1]) {
    box(g, w, b, d * 0.028, steel, 0, h, s * (d / 2 + b / 2), 1)
    box(g, w, h, b, glass, 0, h / 2, (s * (d + b)) / 2)
    box(g, b, h, d + 2 * b, glass, (s * (w + b)) / 2, h / 2)
    box(g, b, b, d + 2 * b, steel, (s * (w + b)) / 2, h)
    for (const t of [-1, 1])
      box(g, b * 0.52, h, b * 0.52, white, (s * (w + b)) / 2, h / 2, (t * (d + b)) / 2)
    const cap = group(g, (s * w) / 2, h + b, 0, '槽盖')
    box(cap, w / 2 - 2, b, d, a, (-s * w) / 4, 0, 0, 2)
    box(cap, b, b, d * 0.23, graphite, -s * w * 0.421, b, 0, 2)
    cyl(cap, b * 0.78, d * 0.9, steel, 0, 0, 0, 'z')
    cap.rotation.z = -s * lid * D
    const x = s * w * 0.285,
      off = -h * 0.25,
      rr = b * 1.55
    bar(g, [x, 0, 0], [x, off, 0], rr, steel)
    bar(g, [x, off, 0], [s * w * 0.69, off, 0], rr, steel)
    sphere(g, rr, steel, x, off, 0)
    cyl(g, rr * 1.48, rr * 1.9, graphite, s * w * 0.467, off, 0, 'x')
    box(
      g,
      rr * 2,
      rr * 1.3,
      rr * 1.85,
      s === -1 ? '#2688a4' : '#de6836',
      s * w * 0.467,
      off + rr * 1.75,
      0,
      rr * 0.25,
    )
  }
  for (let i = 0; i <= 10; i++)
    box(g, w * (i % 5 ? 0.032 : 0.065), 1.8, 2, graphite, -w * 0.39, (h * i) / 10, d / 2 + b + 1)
  top.name = '液体'
  cyl(g, b * 0.85, h * 0.84, graphite, w * 0.4, h * 0.51, -d * 0.26)
  cyl(g, b * 1.55, b * 2, brass, w * 0.4, h * 0.93, -d * 0.26)
  box(g, w * 0.1, b, b * 2, steel, w * 0.45, h * 0.93, -d * 0.26)
  box(g, w * 0.4, b * 2, d * 0.74, graphite, 0, -2 * b, 0, 3)
  const indicator = group(g)
  cyl(indicator, b * 1.05, 2.6 * b, '#ec7d32', 0, 0, 0, 'y', 16, 0)
  return (a, rpm) => {
    const t = Math.acos(1 - (2 * level) / 100) + a,
      fraction = cycle ? (1 - Math.cos(t)) / 2 : level / 100,
      y = h * fraction
    fluid.visible = top.visible = fraction > 0.0001 && !p.masked?.includes('液体')
    fluid.scale.y = Math.max(y, 0.001)
    fluid.position.y = y / 2
    top.position.y = y
    const up = Math.sin(t) * rpm >= 0
    indicator.visible = !!cycle
    indicator.position.set((up ? -1 : 1) * w * 0.285, -h * 0.12, b * 2.1)
    indicator.rotation.z = up ? 0 : PI
    return [
      ['液位', f(100 * fraction) + ' %'],
      ['液体体积', f((w * d * y) / 1e6) + ' L'],
      ['工况', cycle ? (up ? '注水' : '排水') : '保持'],
    ]
  }
}
function suspension(g, p) {
  const { arm: L, gap: G, radius: R, travel: H, steer, tire } = p.params
  const mount = group(g, -L * 0.5, 0, 0, '车架')
  const out = group(mount, L, 0, 0, '转向节')
  const arms = []
  const z = 0.37 * L
  for (const side of [-1, 1]) {
    const y = (side * G) / 2,
      arm = group(mount, 0, y, 0, side === 1 ? '上摆臂' : '下摆臂')
    arms.push(arm)
    for (const s of [-1, 1]) {
      bar(arm, [0, 0, s * z], [L, 0, 0], L * 0.041, steel)
      cyl(arm, L * 0.073, L * 0.16, graphite, 0, 0, z * s, 'z')
      cyl(arm, L * 0.035, L * 0.185, light, 0, 0, z * s, 'z')
      box(mount, 0.15 * L, G * 1.75, 0.09 * L, black, -0.11 * L, 0, z * s, 6)
    }
    bar(arm, [L * 0.5, 0, -z * 0.5], [L * 0.5, 0, z * 0.5], L * 0.052, graphite)
    sphere(arm, L * 0.074, brass, L, 0, 0)
  }
  box(mount, L * 0.59, 0.099 * L, z * 2 + 0.14 * L, graphite, 0.11 * L, G * 0.82, 0, 4)
  cyl(mount, L * 0.075, 0.18 * L, steel, 0.32 * L, G * 0.82, 0, 'z')
  const damper = group(mount, 0, 0, 0, '减震器'),
    scale = group(damper)
  cyl(scale, L * 0.054, 1, steel)
  cyl(scale, L * 0.073, 0.52, black, 0, -0.24)
  coil(scale, L * 0.113, L * 0.016, L, 9, surface(p)).scale.y = 1 / L
  for (const s of [-1, 1]) cyl(scale, L * 0.137, 0.045, graphite, 0, 0.48 * s)
  cyl(out, L * 0.066, G, graphite)
  cyl(out, R * 0.24, R * 0.44, steel, 0.21 * R, 0, 0, 'x')
  cyl(out, R * 0.5, R * 0.074, graphite, 0.2 * R, 0, 0, 'x')
  sleeve(out, R * 0.53, R * 0.32, 0.087 * R, steel, 0.2 * R, 0, 0, 'x', 1)
  box(out, 0.14 * R, 0.41 * R, 0.19 * R, p.color, 0.2 * R, 0, 0.425 * R, 5)
  const w = group(out, 0.435 * R, 0, 0, '车轮')
  w.rotation.y = X
  if (tire) wheel(w, R, 0.58 * R, 7, steel)
  else {
    cyl(w, R * 0.23, R * 0.086, graphite, 0, 0, 0, 'z')
    for (let i = 0; i < 5; i++)
      cyl(
        w,
        0.034 * R,
        R * 0.15,
        brass,
        0.17 * R * Math.sin((i * TAU) / 5),
        0.17 * R * Math.cos((i * TAU) / 5),
        0,
        'z',
        6,
      )
  }
  return (a) => {
    const y = H * Math.sin(a),
      x = Math.sqrt(L * L - y * y),
      ang = Math.asin(y / L)
    for (const arm of arms) arm.rotation.z = ang
    out.position.set(x, y, 0)
    out.rotation.y = steer * D
    const top = [0.32 * L, G * 0.82, 0],
      base = [x * 0.5, y * 0.5 - G / 2, 0],
      len = V(...top).distanceTo(V(...base))
    align(damper, base, top)
    scale.scale.y = len
    return [
      ['轮心跳动', f(y) + ' mm'],
      ['摆臂角度', f(ang / D) + '°'],
      ['减震器长度', f(len) + ' mm'],
    ]
  }
}
function belt(g, p) {
  const { r1: r, r2: s, dist: d, width: w } = p.params,
    angle = Math.acos((r - s) / d),
    a1 = TAU - 2 * angle,
    a2 = 2 * angle,
    len = Math.sqrt(d * d - (s - r) ** 2),
    total = a1 * r + a2 * s + 2 * len
  const center = [-d / 2, d / 2],
    rotors = []
  for (const [i, rad] of [r, s].entries()) {
    const o = group(g, center[i], 0, 0, i ? '从动带轮' : '主动带轮')
    rotors.push(o)
    cyl(o, rad, w * 0.98, i ? graphite : surface(p), 0, 0, 0, 'z')
    for (const z of [-1, 1]) {
      sleeve(o, rad + 2, rad * 0.82, w * 0.13, steel, 0, 0, z * w * 0.54, 'z', 0.6)
      for (let k = 0; k < 6; k++)
        cyl(
          o,
          rad * 0.113,
          w * 0.036,
          black,
          rad * 0.576 * Math.sin((k * PI) / 3),
          rad * 0.576 * Math.cos((k * PI) / 3),
          z * 0.49 * w,
          'z',
        )
    }
    cyl(o, rad * 0.3, w * 1.38, steel, 0, 0, 0, 'z')
    cyl(o, rad * 0.15, w * 1.43, black, 0, 0, 0, 'z', 6)
  }
  const circle = (x, r, a) => [x + r * Math.cos(a), r * Math.sin(a)]
  function pos(u) {
    u = ((u % total) + total) % total
    if (u < r * a1) return circle(-d / 2, r, angle + u / r)
    u -= r * a1
    if (u < len)
      return [
        -d / 2 + r * Math.cos(angle) + u * Math.sin(angle),
        -r * Math.sin(angle) + u * Math.cos(angle),
      ]
    u -= len
    if (u < s * a2) return circle(d / 2, s, -angle + u / s)
    u -= s * a2
    return [d / 2 + s * Math.cos(angle) - u * Math.sin(angle), s * Math.sin(angle) - u * Math.cos(angle)]
  }
  const s0 = new T.Shape()
  s0.absarc(-d / 2, 0, r + 5, angle, TAU - angle, false)
  s0.absarc(d / 2, 0, s + 5, -angle, angle, false)
  s0.closePath()
  const inner = new T.Path()
  inner.absarc(-d / 2, 0, r, angle, TAU - angle, false)
  inner.absarc(d / 2, 0, s, -angle, angle, false)
  inner.closePath()
  s0.holes.push(inner)
  mesh(g, extrude(s0, w * 0.92, 0.1), mat('#283442', 0.01, 0.78))
  const strips = Array.from({ length: 12 }, () => box(g, 4, 5, w * 0.98, brass))
  return (a, rpm) => {
    rotors[0].rotation.z = a
    rotors[1].rotation.z = (a * r) / s
    strips.forEach((o, i) => {
      const u = r * a + (i * total) / strips.length,
        [x, y] = pos(u),
        [x1, y1] = pos(u + 0.1)
      const t = Math.atan2(y1 - y, x1 - x)
      o.rotation.z = t
      o.position.set(x + 2.5 * Math.sin(t), y - 2.5 * Math.cos(t), 0)
    })
    return [
      ['带长', f(total) + ' mm'],
      ['带速', f((TAU * r * rpm) / 60000, 3) + ' m/s'],
      ['从动转速', f((rpm * r) / s) + ' rpm'],
    ]
  }
}
const factory = { engine, train, suspension, tank, belt }
export function dispose(root) {
  const geos = new Set(),
    mats = new Set()
  root.traverse((o) => {
    if (o.geometry) geos.add(o.geometry)
    if (o.material) for (const m of [].concat(o.material)) mats.add(m)
  })
  for (const geo of geos) geo.dispose()
  for (const m of mats) m.dispose()
}
export function build(project) {
  const root = group(null)
  root.name = project.title
  const nodes = new Map(),
    metrics = new Map(),
    steps = []
  try {
    for (const p of project.parts) {
      // The static placement is the gizmo's frame. An independent pivot
      // carries both the geometry and the attached children through the cycle.
      const base = group(null, ...p.pos, p.name),
        pivot = group(base, ...p.motion.pivot),
        local = group(pivot, ...p.motion.pivot.map((v) => -v))
      base.rotation.set(...p.rot.map((x) => x * D), 'XYZ')
      base.visible = !p.hidden && !p.cut
      base.userData.partID = p.id
      nodes.set(p.id, { base, pivot, local })
      if (p.cut) continue
      let updater
      if (factory[p.type]) updater = factory[p.type](local, p)
      else {
        const solid = simple(local, p)
        const tools = project.parts.filter((v) => v.parent === p.id && v.cut && !v.hidden)
        if (tools.length) cuts(solid, tools)
      }
      if (p.opacity < 1 && updater) {
        local.traverse((o) => {
          if (o.isMesh) {
            o.material.opacity = Math.min(p.opacity, o.material.opacity)
            o.material.transparent = true
            o.material.depthWrite = false
          }
        })
      }
      if (p.masked?.length)
        local.traverse((o) => {
          const name = o.name.startsWith('活塞 ')
            ? '活塞组'
            : o.name.startsWith('连杆 ')
              ? '连杆组'
              : o.name
          if (p.masked.includes(name)) o.visible = false
        })
      const m = p.motion
      steps.push((a, rpm) => {
        const t = a * m.ratio + m.phase * D,
          pos = Math.sin(t) * m.amplitude
        if (m.mode === 'spin') pivot.rotation[m.axis] = t
        if (m.mode === 'swing') pivot.rotation[m.axis] = pos * D
        if (m.mode === 'slide') pivot.position[m.axis] = m.pivot[['x', 'y', 'z'].indexOf(m.axis)] + pos
        if (updater) metrics.set(p.id, updater(t, rpm * m.ratio))
        else if (m.mode !== 'none')
          metrics.set(p.id, [
            [
              m.mode === 'slide' ? '轴向位移' : '当前转角',
              m.mode === 'slide' ? f(pos) + ' mm' : f(m.mode === 'spin' ? (t / D) % 360 : pos) + '°',
            ],
            ['运动轴', m.axis.toUpperCase()],
            ['倍率', m.ratio + '×'],
          ])
      })
    }
    for (const p of project.parts) (p.parent ? nodes.get(p.parent).local : root).add(nodes.get(p.id).base)
    return {
      root,
      nodes,
      metrics,
      update(a, rpm) {
        for (const fn of steps) fn(a, rpm)
        root.updateMatrixWorld(true)
      },
    }
  } catch (err) {
    for (const { base } of nodes.values()) dispose(base)
    throw err
  }
}
