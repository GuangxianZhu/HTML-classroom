import { cpuRenderer } from './cpu.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { STLExporter } from 'three/addons/exporters/STLExporter.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js'
import { build, dispose } from './machines.js'
import { V, D } from './solid.js'
export function makeViewport(view, events) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 50000)
  let renderer,
    hardware = false
  try {
    const c = document.createElement('canvas'),
      opts = {
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      }
    const gl = c.getContext('webgl2', opts) || c.getContext('webgl', opts)
    if (gl) {
      renderer = new T.WebGLRenderer({ canvas: c, context: gl, ...opts })
      const pm = new T.PMREMGenerator(renderer),
        room = new RoomEnvironment()
      scene.environment = pm.fromScene(room, 0.04).texture
      room.dispose()
      pm.dispose()
      hardware = true
    }
  } catch (e) {
    console.warn('GPU unavailable', e)
  }
  if (!hardware) renderer = cpuRenderer()
  const canvas = renderer.domElement
  view.prepend(canvas)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const sun = new T.DirectionalLight(0xfff6e8, 2.35),
    rim = new T.DirectionalLight(0xcbe7ff, 1.52)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 3
  sun.shadow.bias = -0.0003
  scene.add(sun, sun.target, rim, rim.target, new T.HemisphereLight(0xe9f6ff, 0xc2ccd5, 1.43))
  const ground = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShadowMaterial({ color: 0x38516c, opacity: 0.16 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
  const orbit = new OrbitControls(cam, canvas)
  orbit.enableDamping = false
  orbit.zoomSpeed = 1.15
  orbit.minZoom = 0.015
  orbit.maxZoom = 200
  const gizmo = new TransformControls(cam, canvas)
  gizmo.setSize(0.76)
  scene.add(gizmo)
  let current,
    sel,
    mode = 'select',
    span = 800,
    grid,
    gridOn = true,
    wire = false,
    bounds,
    dirty = true
  let measurement = new T.Group(),
    picks = [],
    start,
    drag = false,
    measureText = ''
  scene.add(measurement)
  const ray = new T.Raycaster()
  const axes = view.querySelector('#axes')
  function dirtyFrame() {
    dirty = true
  }
  orbit.addEventListener('change', dirtyFrame)
  gizmo.addEventListener('change', dirtyFrame)
  gizmo.addEventListener('dragging-changed', (e) => {
    orbit.enabled = !e.value
    if (e.value) {
      drag = true
      events.hold()
    }
  })
  gizmo.addEventListener('objectChange', () => {
    const o = gizmo.object
    events.transform(
      o.position.toArray(),
      o.rotation
        .toArray()
        .slice(0, 3)
        .map((a) => a / D),
      false,
    )
  })
  gizmo.addEventListener('mouseUp', () => {
    const o = gizmo.object
    if (o)
      queueMicrotask(() =>
        events.transform(
          o.position.toArray(),
          o.rotation
            .toArray()
            .slice(0, 3)
            .map((a) => a / D),
          true,
        ),
      )
  })
  let marked = [],
    clearTimer
  function highlight(ids = []) {
    clearTimeout(clearTimer)
    for (const [mesh, original] of marked) {
      mesh.material.dispose()
      mesh.material = original
    }
    if (marked.length) dirty = true
    marked = []
    if (!ids.length) return
    current.root.traverse((o) => {
      if (!o.isMesh) return
      let p = o
      while (p && !p.userData.partID) p = p.parent
      const i = ids.indexOf(p?.userData.partID)
      if (i < 0) return
      marked.push([o, o.material])
      o.material = o.material.clone()
      o.material.color.set(i % 2 ? '#f99e22' : '#e33549')
      o.material.emissive?.set(i % 2 ? '#472306' : '#4c0715')
    })
    dirty = true
    clearTimer = setTimeout(() => highlight(), 8500)
  }
  function selection(id) {
    highlight()
    sel = id
    gizmo.detach()
    const obj = current?.nodes.get(sel)?.base
    if (obj && ['translate', 'rotate'].includes(mode)) {
      gizmo.setMode(mode)
      gizmo.attach(obj)
    }
    dirty = true
  }
  function clearMeasure() {
    dispose(measurement)
    measurement.clear()
    picks = []
    measureText = ''
    events.measure('')
    dirty = true
  }
  function setMode(m) {
    mode = m
    clearMeasure()
    selection(sel)
    canvas.style.cursor = m === 'measure' ? 'crosshair' : 'grab'
  }
  function getPoint(e) {
    const rect = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      cam,
    )
    const list = []
    current.root.traverseVisible((o) => {
      if (o.isMesh) list.push(o)
    })
    const hits = ray.intersectObjects(list, false)
    return hits[0]
  }
  canvas.addEventListener('pointerdown', (e) => {
    start = [e.clientX, e.clientY, e.pointerId]
    drag = !!gizmo.dragging
  })
  canvas.addEventListener('pointerup', (e) => {
    if (
      !start ||
      start[2] !== e.pointerId ||
      Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5 ||
      drag ||
      !current ||
      e.button !== 0
    )
      return
    start = null
    const hit = getPoint(e)
    if (mode === 'measure') {
      if (!hit) return
      if (picks.length === 2) clearMeasure()
      picks.push(hit.point.clone())
      const dot = new T.Mesh(
        new T.SphereGeometry((span * 0.006) / cam.zoom, 14, 10),
        new T.MeshBasicMaterial({ color: 0xfa6022, depthTest: false }),
      )
      dot.position.copy(hit.point)
      dot.renderOrder = 900
      measurement.add(dot)
      if (picks.length === 2) {
        const line = new T.Line(
          new T.BufferGeometry().setFromPoints(picks),
          new T.LineBasicMaterial({ color: 0xe34c10, depthTest: false }),
        )
        line.renderOrder = 901
        measurement.add(line)
        measureText = picks[0].distanceTo(picks[1]).toFixed(2) + ' mm'
      } else measureText = '请点选第二个表面点'
      events.measure(measureText)
      dirty = true
      return
    }
    if (!hit) return
    let o = hit.object
    while (o && !o.userData.partID) o = o.parent
    if (o) events.select(o.userData.partID)
  })
  function refreshBounds() {
    const b = new T.Box3()
    current.root.traverseVisible((o) => {
      if (!o.isMesh) return
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))
    })
    if (b.isEmpty()) b.set(V(-135, 0, -135), V(135, 240, 135))
    if (![...b.min, ...b.max].every(Number.isFinite)) throw Error('几何数据无效，请检查零件尺寸')
    return b
  }
  function floor() {
    const b = bounds,
      center = b.getCenter(V()),
      s = Math.max(...b.getSize(V()).toArray(), 1)
    if (grid) {
      scene.remove(grid)
      dispose(grid)
    }
    const ideal = s / 12,
      q = 10 ** Math.floor(Math.log10(ideal)),
      step = [1, 2, 5, 10].find((a) => a * q >= ideal) * q
    grid = new T.GridHelper(step * 100, 100, 0x93a7b7, 0x9baab8)
    grid.material.transparent = true
    grid.material.opacity = 0.22
    grid.material.depthWrite = false
    grid.visible = gridOn
    grid.position.set(
      Math.round(center.x / step) * step,
      b.min.y - 0.015 * s,
      Math.round(center.z / step) * step,
    )
    scene.add(grid)
    ground.position.set(center.x, grid.position.y + 0.0001 * s, center.z)
    ground.scale.setScalar(s * 16)
    sun.target.position.copy(center)
    rim.target.position.copy(center)
    sun.position.copy(center).addScaledVector(V(1.1, 2.6, 1.4), s)
    rim.position.copy(center).addScaledVector(V(-1.8, 1, -2), s)
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: s * 0.05, far: s * 8 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = s * 0.001
    events.step(step)
  }
  function resize() {
    const w = view.clientWidth || 600,
      h = view.clientHeight || 500,
      ratio = w / h
    renderer.setSize(w, h, false)
    cam.left = (-span * ratio) / 2
    cam.right = -cam.left
    cam.top = span / 2
    cam.bottom = -span / 2
    cam.updateProjectionMatrix()
    dirty = true
  }
  const observer = new ResizeObserver(() => resize())
  observer.observe(view)
  function fit(direction = 'same') {
    bounds = refreshBounds()
    floor()
    const c = bounds.getCenter(V()),
      s = Math.max(1, ...bounds.getSize(V()).toArray())
    let v = cam.position.clone().sub(orbit.target).normalize()
    if (direction === 'iso' || !v.length()) v = V(0.78, 0.56, 1.28)
    if (direction === 'front') v = V(0, 0, 1)
    if (direction === 'top') v = V(0, 1, 0.0001)
    if (direction === 'side') v = V(1, 0, 0)
    orbit.target.copy(c)
    cam.position.copy(c).addScaledVector(v.normalize(), s * 4)
    cam.near = s * 0.0001
    cam.far = s * 50
    cam.zoom = 1
    orbit.update()
    cam.updateMatrixWorld()
    const b = new T.Box3()
    current.root.traverseVisible((o) => {
      if (o.isMesh)
        b.union(
          o.geometry.boundingBox
            .clone()
            .applyMatrix4(new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld)),
        )
    })
    const dims = b.isEmpty() ? V(300, 300, 300) : b.getSize(V())
    span = Math.max(
      1,
      (dims.x / Math.max(0.08, view.clientWidth / view.clientHeight)) * 1.19,
      dims.y * 1.42,
    )
    if (!b.isEmpty()) {
      const a = b.getCenter(V())
      a.z = 0
      a.applyQuaternion(cam.quaternion)
      orbit.target.add(a)
      cam.position.add(a)
    }
    resize()
    orbit.update()
  }
  function updateWire() {
    current.root.traverse((o) => {
      if (o.isMesh) o.material.wireframe = wire
    })
    dirty = true
  }
  function replace(pr, angle, doFit = false) {
    highlight()
    const fresh = build(pr)
    fresh.update(angle, pr.rpm)
    const prev = current
    current = fresh
    try {
      bounds = refreshBounds()
    } catch (e) {
      current = prev
      dispose(fresh.root)
      throw e
    }
    gizmo.detach()
    clearMeasure()
    if (prev) {
      scene.remove(prev.root)
      dispose(prev.root)
    }
    scene.add(fresh.root)
    updateWire()
    if (doFit || !prev) fit(doFit === true ? 'iso' : doFit || 'iso')
    else floor()
    selection(sel)
  }
  function tick(angle, rpm) {
    current.update(angle, rpm)
    dirty = true
  }
  const inv = new T.Quaternion()
  function draw() {
    if (!dirty) return
    renderer.render(scene, cam)
    dirty = false
    inv.copy(cam.quaternion).invert()
    for (const [i, k] of ['X', 'Y', 'Z'].entries()) {
      const u = V().setComponent(i, 1).applyQuaternion(inv)
      const x = 42 + u.x * 28,
        y = 42 - u.y * 28
      const axis = axes.querySelector('#ax' + k)
      axis.setAttribute('transform', 'translate(' + x + ' ' + y + ')')
      const line = axes.querySelector('#ln' + k)
      line.setAttribute('x2', x)
      line.setAttribute('y2', y)
    }
  }
  function snapshot() {
    highlight()
    draw()
    const pic = document.createElement('canvas')
    const k = Math.min(1, 1024 / Math.max(canvas.width, canvas.height))
    pic.width = Math.max(1, Math.round(canvas.width * k))
    pic.height = Math.max(1, Math.round(canvas.height * k))
    const context = pic.getContext('2d')
    context.fillStyle = '#eff3f7'
    context.fillRect(0, 0, pic.width, pic.height)
    context.drawImage(canvas, 0, 0, pic.width, pic.height)
    return pic.toDataURL('image/jpeg', 0.86).split(',')[1]
  }
  async function exportFile(type) {
    highlight()
    draw()
    if (type === 'png')
      return await new Promise((resolve) => {
        const c = document.createElement('canvas')
        c.width = canvas.width
        c.height = canvas.height
        const ctx = c.getContext('2d')
        ctx.fillStyle = '#eff3f7'
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.drawImage(canvas, 0, 0)
        c.toBlob(resolve)
      })
    return exportMesh(current.root, type)
  }
  return {
    replace,
    selection,
    setMode,
    fit,
    draw,
    tick,
    exportFile,
    highlight,
    snapshot,
    clearMeasure,
    metrics: () => current.metrics,
    grid: () => {
      grid.visible = gridOn = !gridOn
      dirty = true
      return gridOn
    },
    wire: () => {
      wire = !wire
      updateWire()
      return wire
    },
    snap: (on) => {
      gizmo.setTranslationSnap(on ? 5 : null)
      gizmo.setRotationSnap(on ? 5 * D : null)
    },
  }
}

export async function exportMesh(root, type) {
  const exp = root.clone()
  const invisible = []
  exp.traverse((o) => {
    if (!o.visible) invisible.push(o)
    if (o.isMesh) {
      o.material = o.material.clone()
      o.material.wireframe = false
    }
  })
  invisible.forEach((o) => o.removeFromParent())
  exp.updateMatrixWorld(true)
  if (type === 'stl')
    return new Blob([new STLExporter().parse(exp, { binary: true })], { type: 'model/stl' })
  if (type === 'obj') return new Blob([new OBJExporter().parse(exp)], { type: 'text/plain' })
  exp.scale.setScalar(0.001)
  exp.updateMatrixWorld(true)
  const data = await new GLTFExporter().parseAsync(exp, { binary: true, onlyVisible: true, trs: true })
  return new Blob([data], { type: 'model/gltf-binary' })
}
