import { templates, example, kinds, validate, mergePlan } from '../src/catalog.js'
import { build, dispose } from '../src/machines.js'
import { Box3 } from 'three'
import assert from 'node:assert/strict'
for (const pr of [
  ...templates.map((_, i) => example(i)),
  ...Object.keys(kinds).map((type) => validate({ title: type, parts: [{ id: 'piece', type }] })),
]) {
  const scene = build(pr)
  for (const a of [0, 0.3, 1.4, Math.PI, 5.6, 22]) {
    scene.update(a, pr.rpm)
    const b = new Box3().setFromObject(scene.root)
    if (!['group', '空白工程'].includes(pr.title))
      assert.ok(!b.isEmpty() && b.min.toArray().every(isFinite), pr.title)
    if (pr.parts[0]?.type === 'engine') {
      const o = scene.root.getObjectByName('活塞 1')
      const z = 43 * Math.sin(a)
      assert.ok(Math.abs((o.position.y - 43 * Math.cos(a)) ** 2 + z * z - 148 ** 2) < 1e-5)
    }
  }
  console.log(pr.title, Array.from(scene.metrics.values())[0] || 'OK')
  dispose(scene.root)
}
