import assert from 'node:assert/strict'
import { example, validate, copy } from '../src/catalog.js'
import { audit, solve, evaluatePlan, problems } from '../src/checks.js'
import { fault } from '../src/demos.js'
import { scenarios } from '../src/process.js'
import { baseQA, cleanQA, readIntent } from '../src/constraints.js'
import { getCases, saveCases, teach } from '../src/lessons.js'

const row = (r, code) => r.rows.find((v) => v.code === code)
for (let i = 0; i < 8; i++) assert.equal(audit(example(i)).counts.error, 0, example(i).title)
assert.equal(audit(example(8)).counts.error, 1)
for (let i = 0; i < 5; i++) {
  const pr = fault(i),
    before = copy(pr),
    r = audit(pr)
  assert.deepEqual(validate(JSON.parse(JSON.stringify(pr))), pr)
  assert.equal(r.counts.error, [3, 1, 1, 2, 1][i], pr.title)
  const result = solve(pr)
  assert.equal(result.report.counts.error, i === 4 ? 1 : 0, pr.title)
  assert.deepEqual(pr, before)
  assert.ok(result.history.every((h) => h.before > h.after))
  assert.deepEqual(audit(result.draft).counts, result.report.counts)
  for (const id of pr.qa.locks)
    assert.deepEqual(
      result.draft.parts.find((x) => x.id === id),
      pr.parts.find((x) => x.id === id),
    )
  if (i === 0) {
    assert.equal(row(r, 'gear.center').actual, 175)
    assert.equal(row(r, 'gear.center').expected, 180)
    assert.equal(result.draft.parts[1].motion.ratio, -1 / 3)
    assert.equal(result.draft.parts[1].pos[0], 90)
    assert.ok(Math.abs(Math.abs(result.draft.parts[1].motion.phase) - 180 / 54) < 1e-7)
  }
  if (i === 1) {
    const hit = row(r, 'motion.hit')
    assert.deepEqual([hit.first, hit.angle, hit.depth, r.stats.samples], [55, 90, 20, 73])
    assert.equal(result.draft.parts[0].motion.amplitude, 80)
    pr.qa.step = 1
    pr.qa.turns = 2
    assert.equal(audit(pr).stats.samples, 721)
    assert.equal(row(audit(pr), 'motion.hit').first, 54)
    pr.qa.targets.push({ id: 'slide', key: 'amplitude', op: 'min', value: 100 })
    assert.equal(solve(pr).history.length, 0, 'cannot shorten in violation of a requirement')
    pr.qa.locks.push('slide')
    assert.equal(audit(pr).canFix, false)
  }
  if (i === 2) assert.equal(row(r, 'shaft.offset').actual, 4)
  if (i === 3) {
    assert.equal(r.traces.length, 9)
    assert.deepEqual(
      r.traces.filter((t) => !t.ok).map((t) => t.key),
      ['limit', 'mutex'],
    )
    assert.equal(result.report.traces.filter((t) => t.ok).length, 9)
  }
  if (i === 4) assert.deepEqual(result.draft, pr)
}
const q = baseQA()
for (const key of ['limit', 'mutex', 'probe', 'timeout', 'change', 'latch']) {
  const traces = scenarios({ ...q.tank, off: [key] })
  assert.deepEqual(
    traces.filter((s) => !s.ok).map((s) => s.key),
    [key],
  )
}
assert.equal(scenarios({ ...q.tank, timeout: 1 }).find((x) => x.key === 'timeout').trace.length, 2)
assert.throws(() => cleanQA({ pairs: [{ a: 'a', b: 'a', kind: 'avoid' }] }))
assert.throws(() => cleanQA({ targets: [{ key: '__proto__.x', op: 'eq', value: 180 }] }))
assert.throws(() => cleanQA({ targets: [{ key: 'rpm', op: 'eq', value: Infinity }] }))
assert.throws(() => cleanQA({ tank: { high: 104 } }))
assert.throws(() =>
  cleanQA({
    pairs: [
      { a: 'a', b: 'b', kind: 'avoid' },
      { a: 'b', b: 'a', kind: 'allow' },
    ],
  }),
)
const A = fault(0)
A.parts[1].params.mod = 4
assert.equal(row(audit(A), 'gear.module').level, 'error')
const B = fault(2)
B.parts[1].params.r = 26
assert.equal(row(audit(B), 'shaft.diameter').level, 'error')
B.parts[1].rot = [0, 0, 0]
assert.equal(row(audit(B), 'shaft.axis').level, 'error')
const pair = (type, x, kind = 'avoid') =>
  validate({
    qa: { pairs: [{ a: 'a', b: 'b', kind }] },
    parts: [
      { type: 'box', id: 'a', params: { w: 40, h: 40, d: 40, round: 0 } },
      {
        type,
        id: 'b',
        pos: [x, 0, 0],
        params:
          type === 'cylinder'
            ? { r: 10, h: 50 }
            : type === 'sphere'
              ? { r: 10 }
              : { w: 40, h: 40, d: 40, round: 0 },
      },
    ],
  })
assert.equal(row(audit(pair('box', 40)), 'motion.clear').level, 'pass')
assert.equal(row(audit(pair('box', 39)), 'motion.hit').depth, 1)
assert.equal(row(audit(pair('sphere', 29)), 'motion.hit').depth, 1)
assert.equal(row(audit(pair('sphere', 0)), 'motion.hit').depth, 30)
assert.equal(audit(pair('box', 35, 'allow')).counts.error, 0)
assert.equal(row(audit(pair('cylinder', 24)), 'motion.hit').level, 'warning')
assert.equal(row(audit(pair('cylinder', 100)), 'motion.clear').level, 'pass')
const oriented = pair('box', 45)
oriented.parts[1].rot[2] = 45
assert.equal(audit(oriented).counts.error, 1)
const spring = validate({
  parts: [{ type: 'spring', id: 'spring', params: { wire: 3, h: 20, turns: 10 } }],
})
assert.equal(row(audit(spring), 'spring.spacing').level, 'error')
assert.equal(solve(spring).report.counts.error, 0)
assert.equal(
  row(
    audit({
      parts: [
        {
          type: 'profile',
          id: 'p',
          points: [
            [0, 0],
            [10, 10],
            [0, 10],
            [10, 0],
          ],
        },
      ],
    }),
    'profile.shape',
  ).level,
  'error',
)
const gear = example(1)
const change = (data, text, base = gear) => evaluatePlan(base, data, 'edit', text, base.parts[0].id)
assert.equal(change({ parts: [], rpm: 1200 }, '转速 1200 rpm').report.counts.error, 1)
assert.equal(change({ parts: [], rpm: 7.5 }, '主轴转速减半').report.counts.error, 0)
assert.equal(
  change({ parts: [{ id: 'train1', params: { driven: 54, teeth: 20 } }] }, '只把从动轮改为 54 齿，其余不变')
    .report.blocked,
  true,
)
assert.equal(
  change({ parts: [{ id: 'pinion', color: '#112233' }] }, '改颜色', fault(0)).report.blocked,
  true,
)
assert.equal(change({ parts: [], remove: ['stop'] }, '改颜色', fault(1)).report.blocked, true)
assert.equal(change({ parts: [{ id: 'rail', hidden: true }] }, '改颜色', fault(1)).report.blocked, true)
assert.equal(
  change({ parts: [{ id: 'rail', color: '#336699' }] }, '只改选中的零件', fault(1)).report.blocked,
  true,
)
const edits = change(
  { parts: [{ id: 'train1', params: { driven: 54 } }] },
  '只把从动轮改成 54 齿，其他保持不变',
)
assert.equal(edits.report.counts.error, 0)
const facts = (t) => readIntent(t, example(), 'engine1', 'edit').facts.map((f) => f.value)
assert.deepEqual(facts('四缸发动机，缸径 8.6 厘米，行程 9 cm，连杆长 150 mm'), [4, 86, 90, 150])
assert.deepEqual(facts('清洗槽 80 × 40 × 50 cm，液位 60%'), [60, 800, 400, 500])
assert.deepEqual(facts('向右移 5 厘米'), [50])
const flange = example(6),
  ft = '做直径 190 mm、厚 20 mm 的法兰，中间孔 70 mm，半径 70 mm 的圆周上均布 6 个直径 16 mm 的通孔。'
const checkNew = (data, text) => evaluatePlan(gear, data, 'new', text, '').report
assert.equal(checkNew(flange, ft).counts.error, 0)
flange.parts.pop()
assert.equal(row(checkNew(flange, ft), 'flange.count').level, 'error')
const table = example(7),
  tt = '搭一张宽 1400 深 750 高 720 mm 的木桌，四条深灰色金属腿'
assert.equal(problems(checkNew(table, tt))[0].actual, 750)
table.parts[1].pos[1] -= 10
assert.equal(row(checkNew(table, tt), 'desk.contact').level, 'error')
const cache = new Map()
globalThis.localStorage = { getItem: (k) => cache.get(k), setItem: (k, v) => cache.set(k, v) }
saveCases([{ pr: gear, note: '齿轮设计', saved: '2026-01-01' }])
assert.equal(teach('想要一对齿轮', gear, 'new').sample.title, gear.title)
assert.equal(teach('做清洗槽', gear, 'new').sample, null)
assert.equal(getCases().length, 1)
assert.throws(() => saveCases(Array(19).fill({ pr: gear })))
globalThis.location = { protocol: 'http:', hostname: '127.0.0.1' }
const { generate, visionReview } = await import('../src/ollama.js')
const req = {
  pr: gear,
  sel: 'train1',
  mode: 'edit',
  model: 'local:27b',
  text: '只把从动轮改成 54 齿，其他不变',
  signal: new AbortController().signal,
  ctx: 8192,
  status() {},
}
const calls = []
const respond = (data) => new Response(JSON.stringify({ message: { content: JSON.stringify(data) } }))
const mock = (fn) => {
  calls.length = 0
  globalThis.fetch = async (url, { body }) => {
    assert.equal(url, '/api/chat')
    calls.push(JSON.parse(body))
    return respond(fn(calls.length))
  }
}
mock((n) => ({ parts: [{ id: 'train1', params: { driven: n === 1 ? 42 : 54 } }] }))
const fixed = await generate(req)
assert.equal(fixed.chosenRound, 2)
assert.equal(fixed.report.counts.error, 0)
assert.ok(calls[1].messages.at(-1).content.includes('要求 54，得到 42'))
assert.equal(fixed.lesson, gear.title)
mock((n) => ({ parts: [{ id: 'train1', params: { driven: 41 + n } }] }))
assert.equal((await generate(req)).trials.length, 3)
assert.equal(calls.length, 3)
mock(() => ({ parts: [{ id: 'train1', params: { driven: 43 } }] }))
assert.equal((await generate(req)).trials.length, 2)
assert.equal((await generate({ ...req, retries: 0 })).trials.length, 1)
mock(() => ({ parts: [{ id: 'pinion', color: '#223344' }] }))
await assert.rejects(generate({ ...req, pr: fault(0), sel: 'pinion', text: '改变颜色' }), /锁定/)
mock(() => ({ findings: ['两件颜色接近'], advice: ['换个视角'] }))
const vision = await visionReview('local:27b', 'QUJD', gear.title, req.signal)
assert.deepEqual(calls[0].messages[0].images, ['QUJD'])
assert.deepEqual(vision.advice, ['换个视角'])
console.log('Validation, motion, constraints, interlocks, examples, retry limits and image requests passed')
