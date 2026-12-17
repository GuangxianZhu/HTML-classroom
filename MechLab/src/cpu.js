// Orthographic, triangle-based fallback for machines with disabled WebGL.
// Uses the same hierarchy, cameras, normals, pointer controls and animation.
import * as T from 'three'
export function cpuRenderer() {
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d', { willReadFrequently: true })
  let width = 0,
    height = 0,
    zbuf,
    points = new Float32Array(0),
    ratio = 1
  const mat = new T.Matrix4(),
    proj = new T.Matrix4(),
    norm = new T.Matrix3(),
    color = new T.Color()
  function resize(w, h) {
    const scale = Math.min(1.5, Math.sqrt(1450000 / (w * h)))
    ratio = scale
    width = canvas.width = Math.max(1, Math.round(w * scale))
    height = canvas.height = Math.max(1, Math.round(h * scale))
    zbuf = new Float32Array(width * height)
  }
  function render(scene, cam) {
    scene.updateMatrixWorld(true)
    cam.updateMatrixWorld(true)
    proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    ctx.clearRect(0, 0, width, height)
    const objects = [],
      trans = [],
      over = [],
      lines = []
    scene.traverseVisible((o) => {
      if (
        !o.geometry ||
        !o.material ||
        !o.material.visible ||
        o.material.isShadowMaterial ||
        o.material.opacity < 0.01
      )
        return
      if (o.isLine) lines.push(o)
      if (o.isMesh)
        (o.material.depthTest === false ? over : o.material.transparent ? trans : objects).push(o)
    })
    function line(o) {
      const m = mat.multiplyMatrices(proj, o.matrixWorld).elements,
        a = o.geometry.attributes.position.array
      ctx.lineWidth = (o.type === 'GridHelper' ? 0.68 : 1.7) * ratio
      ctx.strokeStyle = o.type === 'GridHelper' ? '#95a7ba42' : '#' + o.material.color.getHexString()
      ctx.beginPath()
      for (let i = 0; i < a.length; i += 3) {
        const x = ((1 + m[0] * a[i] + m[4] * a[i + 1] + m[8] * a[i + 2] + m[12]) * width) / 2,
          y = ((1 - m[1] * a[i] - m[5] * a[i + 1] - m[9] * a[i + 2] - m[13]) * height) / 2
        if (i === 0 || (o.isLineSegments && i % 6 === 0)) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    for (const o of lines) if (o.type === 'GridHelper') line(o)
    const shadow = scene.children.find((o) => o.material?.isShadowMaterial)
    if (shadow && objects.length && cam.position.y > shadow.position.y) {
      const p = shadow.position.clone().project(cam),
        s = ((shadow.scale.x / 16) * cam.zoom * width) / (cam.right - cam.left)
      ctx.save()
      ctx.translate((1 + p.x) * width * 0.5, (1 - p.y) * height * 0.5)
      ctx.scale(s * 0.62, s * 0.21)
      const grad = ctx.createRadialGradient(0, 0, 0.03, 0, 0, 1)
      grad.addColorStop(0, '#40516840')
      grad.addColorStop(1, '#40516800')
      ctx.fillStyle = grad
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
    const frame = ctx.getImageData(0, 0, width, height),
      data = frame.data
    zbuf.fill(2)
    function raster(o, overlay = false) {
      const g = o.geometry,
        m = mat.multiplyMatrices(proj, o.matrixWorld).elements
      const n = norm.getNormalMatrix(
        new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld),
      ).elements
      const a = g.attributes.position.array,
        N = g.attributes.normal?.array,
        idx = g.index?.array
      const matl = o.material,
        alpha = matl.opacity,
        wire = matl.wireframe
      if (points.length < a.length * 2) points = new Float32Array(a.length * 2 + 1000)
      const q = points
      color.copy(matl.color).convertLinearToSRGB()
      const cr = color.r * 255,
        cg = color.g * 255,
        cb = color.b * 255,
        shine = (matl.metalness || 0) * 0.81 + 0.1
      for (let i = 0, v = 0; i < a.length; i += 3, v += 5) {
        const x = a[i],
          y = a[i + 1],
          z = a[i + 2]
        q[v] = (1 + m[0] * x + m[4] * y + m[8] * z + m[12]) * 0.5 * width
        q[v + 1] = (1 - m[1] * x - m[5] * y - m[9] * z - m[13]) * 0.5 * height
        q[v + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
        if (overlay || !N) {
          q[v + 3] = 1
          q[v + 4] = 0
          continue
        }
        let nx = n[0] * N[i] + n[3] * N[i + 1] + n[6] * N[i + 2],
          ny = n[1] * N[i] + n[4] * N[i + 1] + n[7] * N[i + 2],
          nz = n[2] * N[i] + n[5] * N[i + 1] + n[8] * N[i + 2]
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz || 1)
        nx *= inv
        ny *= inv
        nz *= inv
        const lit = Math.max(0, -0.38 * nx + 0.78 * ny + 0.49 * nz),
          rim = Math.max(0, 0.77 * nx + 0.54 * ny - 0.13 * nz),
          hi = Math.max(0, -0.3 * nx + 0.46 * ny + 0.836 * nz)
        const edge = 1 - Math.abs(nz)
        q[v + 3] = 0.54 + 0.52 * lit + 0.24 * rim + 0.08 * ny + 0.11 * edge * edge
        q[v + 4] =
          shine *
          (Math.pow(hi, 20) * 120 +
            Math.pow(Math.max(0, nx * 0.68 + ny * 0.06 + nz * 0.73), 36) * 88 +
            Math.pow(edge, 3) * 62)
      }
      const count = idx ? idx.length : a.length / 3
      for (let ii = 0; ii < count - 2; ii += 3) {
        const i = (idx ? idx[ii] : ii) * 5,
          j = (idx ? idx[ii + 1] : ii + 1) * 5,
          k = (idx ? idx[ii + 2] : ii + 2) * 5
        const x = q[i],
          y = q[i + 1],
          x1 = q[j],
          y1 = q[j + 1],
          x2 = q[k],
          y2 = q[k + 1]
        const det = (y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)
        if (
          Math.abs(det) < 0.00001 ||
          (det > 0 && (matl.side !== T.DoubleSide || g.type === 'BoxGeometry') && !wire)
        )
          continue
        const left = Math.max(0, Math.ceil(Math.min(x, x1, x2))),
          right = Math.min(width - 1, Math.floor(Math.max(x, x1, x2)))
        const top = Math.max(0, Math.ceil(Math.min(y, y1, y2))),
          bot = Math.min(height - 1, Math.floor(Math.max(y, y1, y2)))
        const ax = (y1 - y2) / det,
          ay = (x2 - x1) / det,
          bx = (y2 - y) / det,
          by = (x - x2) / det
        for (let h = top; h <= bot; h++) {
          let u = ax * (left - x2) + ay * (h - y2),
            v = bx * (left - x2) + by * (h - y2),
            p = h * width + left
          for (let w = left; w <= right; w++, p++, u += ax, v += bx) {
            const t = 1 - u - v
            if (u < -0.0001 || v < -0.0001 || t < -0.0001) continue
            if (
              wire &&
              u > Math.max(Math.abs(ax), Math.abs(ay)) * 0.64 &&
              v > Math.max(Math.abs(bx), Math.abs(by)) * 0.64 &&
              t > Math.max(Math.abs(ax + bx), Math.abs(ay + by)) * 0.64
            )
              continue
            const z = u * q[i + 2] + v * q[j + 2] + t * q[k + 2]
            if (!overlay && z >= zbuf[p]) continue
            if (!overlay) zbuf[p] = z
            const l = u * q[i + 3] + v * q[j + 3] + t * q[k + 3],
              s = u * q[i + 4] + v * q[j + 4] + t * q[k + 4],
              o4 = p * 4,
              ia = 1 - alpha
            data[o4] = (cr * l + s) * alpha + (data[o4 + 3] ? data[o4] : 239) * ia
            data[o4 + 1] = (cg * l + s) * alpha + (data[o4 + 3] ? data[o4 + 1] : 244) * ia
            data[o4 + 2] = (cb * l + s) * alpha + (data[o4 + 3] ? data[o4 + 2] : 248) * ia
            data[o4 + 3] = 255
          }
        }
      }
    }
    for (const o of objects) raster(o)
    for (const o of trans) raster(o)
    for (const o of over) raster(o, true)
    ctx.putImageData(frame, 0, 0)
    for (const o of lines) if (o.type !== 'GridHelper') line(o)
  }
  return { domElement: canvas, shadowMap: {}, setSize: resize, setPixelRatio() {}, render }
}
