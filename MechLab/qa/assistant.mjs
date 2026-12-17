import assert from 'node:assert/strict'
import { example, validate, mergePlan } from '../src/catalog.js'
globalThis.location = { protocol: 'http:', hostname: '127.0.0.1' }
const { generate, getModels, decode } = await import('../src/ollama.js')
const pr = example(5)
assert.deepEqual(validate(JSON.parse(JSON.stringify(pr))), pr)
assert.throws(() => mergePlan(pr, { parts: [{ id: 'arm', type: 'box' }] }, 'add'))
assert.throws(() => mergePlan(pr, { parts: [{ id: 'stand', parent: 'arm' }] }, 'edit'))
assert.ok(!mergePlan(pr, { parts: [], remove: ['turn'] }, 'edit').parts.some((x) => x.id === 'end'))
const request = {
  pr,
  model: 'local:27b',
  sel: 'arm',
  mode: 'edit',
  text: '把大臂改成蓝色，宽度改为 99 毫米',
  ctx: 8192,
  status() {},
  signal: new AbortController().signal,
}
const fixture = { parts: [{ id: 'arm', color: '#3366ee', params: { w: 99 } }] }
const res = (data) => new Response(JSON.stringify(data), { status: 200 })
const answer = (data) => res({ message: { content: JSON.stringify(data) } })
let calls = 0
globalThis.fetch = async (url, options) => {
  assert.equal(options.headers['X-MechLab'], '1')
  if (url === '/api/tags')
    return res({
      models: [
        { name: 'local:27b' },
        { name: 'test:cloud' },
        { name: 'remote', remote_model: 'not_local' },
      ],
    })
  const body = JSON.parse(options.body)
  assert.equal(body.messages[1].content.includes('大臂'), true)
  assert.equal(body.stream, false)
  assert.ok(body.format.properties.parts.items.properties.params)
  calls++
  if (calls === 1) return answer({ parts: [{ id: 'oops', type: 'invalid' }] })
  return answer(fixture)
}
assert.deepEqual(await getModels(), ['local:27b'])
const { draft } = await generate(request)
assert.equal(calls, 2)
const a = draft.parts.find((p) => p.id === 'arm')
assert.equal(a.color, '#3366ee')
assert.equal(a.params.w, 99)
assert.equal(a.params.h, 210)
assert.equal(a.parent, 'turn')
assert.equal(pr.parts.find((p) => p.id === 'arm').params.w, 58)
assert.deepEqual(
  draft.parts.filter((p) => p.id !== 'arm'),
  pr.parts.filter((p) => p.id !== 'arm'),
)
globalThis.fetch = async () =>
  answer({ title: '齿轮', parts: [{ type: 'train', id: 'g1', params: { teeth: 18, driven: 36, mod: 4 } }] })
assert.equal((await generate({ ...request, mode: 'new' })).draft.parts.length, 1)
assert.equal((await generate({ ...request, mode: 'add' })).draft.parts.length, pr.parts.length + 1)
let fallbacks = 0
globalThis.fetch = async (url, { body }) => {
  const b = JSON.parse(body)
  fallbacks++
  if ('think' in b) return new Response('{"error":"thinking unsupported"}', { status: 400 })
  if (b.format !== 'json') return new Response('{"error":"format unsupported"}', { status: 400 })
  return answer(fixture)
}
await generate(request)
assert.equal(fallbacks, 3)
const ac = new AbortController()
ac.abort()
await assert.rejects(generate({ ...request, signal: ac.signal }), { name: 'AbortError' })
assert.throws(() => decode('非 JSON 结果'))
console.log('Mock Ollama, merge, validation, retry, compatibility and abort passed')
