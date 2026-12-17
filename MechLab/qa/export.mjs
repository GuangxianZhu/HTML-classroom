import assert from 'node:assert/strict'
import { example, templates } from '../src/catalog.js'
import { build, dispose } from '../src/machines.js'
import { exportMesh } from '../src/render.js'
import validator from 'gltf-validator'
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((res) => {
      this.result = res
      this.onloadend?.()
    })
  }
}
for (let idx = 0; idx < templates.length - 1; idx++) {
  const pr = example(idx),
    b = build(pr)
  b.update(0.4, pr.rpm)
  const glb = await exportMesh(b.root, 'glb')
  const rep = await validator.validateBytes(new Uint8Array(await glb.arrayBuffer()), { maxIssues: 30 })
  console.log(
    pr.title,
    glb.size,
    'bytes, errors:',
    rep.issues.numErrors,
    'warnings:',
    rep.issues.numWarnings,
  )
  if (rep.issues.numErrors) console.log(rep.issues.messages.slice(0, 4))
  assert.equal(rep.issues.numErrors, 0)
  const stl = await exportMesh(b.root, 'stl')
  const buf = new DataView(await stl.arrayBuffer())
  assert.equal(stl.size, 84 + 50 * buf.getUint32(80, true))
  const obj = await exportMesh(b.root, 'obj')
  assert.match(await obj.text(), /\nf /)
  dispose(b.root)
}
