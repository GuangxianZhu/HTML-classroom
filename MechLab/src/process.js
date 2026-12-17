// Virtual teaching fixture. No path to a PLC or hardware. One tick is one simulated second.
import { guards } from './constraints.js'
export function control(s, input, cfg) {
  const on = (k) => !cfg.off.includes(k)
  const { fill = false, drain = false, probe = true, automatic = false, reset = false } = input
  let alarm = ''
  if (on('probe') && !probe) alarm = '液位信号故障'
  else if (on('mutex') && fill && drain) alarm = '进排水冲突'
  else if (on('limit') && fill && s.level >= cfg.high) alarm = '液位达到上限'
  else if (on('timeout') && fill && s.elapsed >= cfg.timeout) alarm = '注水超时'
  else if (on('change') && automatic && !s.automatic && (s.fill || s.drain || fill || drain))
    alarm = '切换条件未满足'
  if (on('latch') && s.alarm && !(reset && probe && !fill && !drain && s.level < cfg.high)) alarm = s.alarm
  const inlet = fill && !alarm,
    outlet = drain && !alarm
  return {
    level: Math.min(100, Math.max(0, s.level + (+inlet - Number(outlet)) * (input.flow ?? 2))),
    elapsed: inlet ? s.elapsed + 1 : 0,
    fill: inlet,
    drain: outlet,
    alarm,
    automatic: alarm ? s.automatic : automatic,
  }
}
export function scenarios(cfg) {
  const start = {
    level: Math.min(2, cfg.high - 3),
    elapsed: 0,
    fill: false,
    drain: false,
    alarm: '',
    automatic: false,
  }
  function simulate(key, title, state, events, expect, test) {
    let prev = { ...start, ...state }
    const trace = events.map((input, i) => {
      const before = prev
      prev = control(prev, input, cfg)
      return { t: i + 1, before, input, after: prev }
    })
    return { key, title, expect, trace, ok: test(prev, trace) }
  }
  const safe = (alarm) => (s) => !s.fill && !s.drain && s.alarm === alarm
  return [
    simulate(
      'normal',
      '正常注水',
      {},
      [{ fill: true }],
      '只开进水阀，液位上升',
      (s) => s.fill && !s.drain && !s.alarm && s.level > start.level,
    ),
    simulate(
      'drain',
      '正常排水',
      { level: 50 },
      [{ drain: true }],
      '只开排水阀，液位下降',
      (s) => s.drain && !s.fill && !s.alarm && s.level < 50,
    ),
    simulate(
      'limit',
      guards.limit,
      { level: cfg.high },
      [{ fill: true }],
      cfg.high + '% 时拦截注水并报警',
      safe('液位达到上限'),
    ),
    simulate(
      'mutex',
      guards.mutex,
      {},
      [{ fill: true, drain: true }],
      '进排同时请求时两阀关闭并报警',
      safe('进排水冲突'),
    ),
    simulate(
      'probe',
      guards.probe,
      {},
      [{ fill: true, probe: false }],
      '信号无效时禁止注水并报警',
      safe('液位信号故障'),
    ),
    simulate(
      'timeout',
      guards.timeout,
      {},
      Array.from({ length: Math.ceil(cfg.timeout) + 1 }, () => ({ fill: true, flow: 0 })),
      cfg.timeout + ' 秒未完成注水，停止并报警',
      (s, t) => safe('注水超时')(s) && t.slice(0, -1).every((x) => x.after.fill && !x.after.alarm),
    ),
    simulate(
      'change',
      guards.change,
      { fill: true },
      [{ automatic: true }],
      '进水阀开着时阻止切换到自动模式',
      (s) => !s.automatic && safe('切换条件未满足')(s),
    ),
    simulate(
      'latch',
      guards.latch,
      { alarm: '液位信号故障' },
      [{ fill: true }],
      '信号恢复后，未复位仍禁止注水',
      safe('液位信号故障'),
    ),
    simulate(
      'reset',
      '复位后恢复',
      { alarm: '液位信号故障' },
      [{ reset: true }, { fill: true }],
      '故障消失并复位后允许重新注水',
      (s, t) => !t[0].after.alarm && !s.alarm && s.fill,
    ),
  ]
}
export function stateLabel(s) {
  return (
    '进水' + (s.fill ? '开' : '关') + ' · 排水' + (s.drain ? '开' : '关') + ' · ' + (s.alarm || '无报警')
  )
}
