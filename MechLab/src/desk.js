import { cleanQA, guards, relations, targetLabels, targetValue, opLabel } from './constraints.js'
import { audit, solve, recap, find } from './checks.js'
import { kinds } from './catalog.js'
import { fault, faults } from './demos.js'
import { stateLabel } from './process.js'
import { getCases, saveCases } from './lessons.js'
import { visionReview } from './ollama.js'

const labels = { error: '错误', warning: '复核', pass: '通过', note: '说明' }
const tabs = {
  report: '报告',
  rules: '规则',
  tank: '互锁',
  cases: '案例库',
  vision: '看图',
  demos: '故障样例',
}
const num = (x) => (Number.isFinite(x) ? +x.toFixed(5) : '—')
export function createDesk({
  $,
  esc,
  ic,
  opt,
  options,
  showModal,
  closeModal,
  save,
  toast,
  problem,
  current,
  selection,
  pending,
  stop,
  revise,
  replace,
  locate,
  preview,
  correct,
  screen,
}) {
  let timer,
    latest,
    vision,
    image,
    scenario = 0,
    active = 'report'
  const button = (id, name, icon = '', cls = '', value = '') =>
    `<button data-qa="${id}" data-val="${esc(value)}" class="${cls}">${icon ? ic(icon) : ''}${esc(name)}</button>`
  const note = (s) => `<div class="qaNote">${esc(s)}</div>`
  const project = () => pending()?.draft || current()
  const report = () => pending()?.report || (latest.report ??= audit(current(), latest.ctx))
  const download = (data, ext) =>
    save(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), ext)
  function badge() {
    const e = $('#qaBtn'),
      c = report().counts
    e.dataset.level = c.error ? 'error' : c.warning ? 'warning' : 'pass'
    $('#qaCount').textContent = c.error || c.warning || '✓'
    e.title = `模型检查 · ${c.error} 错误 · ${c.warning} 复核 · ${c.pass} 通过`
  }
  function reset(result = null, warnings = []) {
    clearTimeout(timer)
    latest = result
      ? {
          ctx: result.ctx,
          report: result.report,
          history: result.history,
          trials: result.trials,
          lesson: result.lesson,
          guides: result.guides,
          chosenRound: result.chosenRound,
          diff: result.diff,
          original: result.original,
        }
      : { ctx: { warnings } }
    $('#qaBtn').dataset.level = ''
    $('#qaCount').textContent = '…'
    // Rebuild the geometry once after an edit, never per animation frame.
    timer = setTimeout(badge, 240)
  }
  function row(r, i, pr) {
    const ids = r.ids.map((id) => find(pr, id)?.name || id).join(' / ')
    const fix = r.fixes?.length
      ? r.fixes.every((f) => f.id && pr.qa?.locks.includes(f.id))
        ? '已锁定'
        : '可尝试修复'
      : ''
    return `<div class="qaItem" data-level="${r.level}"><span class="qaTag">${labels[r.level]}</span><div><b>${esc(r.title)}</b>${fix ? ' <small>' + fix + '</small>' : ''}<div>${esc(r.detail)}</div>${ids && ids !== r.title ? '<small>' + esc(ids) + '</small>' : ''}</div>${r.ids.some((id) => find(pr, id)) ? button('locate', r.angle === undefined ? '定位' : num(r.angle) + '°', 'fit', 'qaLink', i) : ''}</div>`
  }
  function unpinned(pr, r) {
    const all = [...(pr.qa?.targets || [])],
      next = []
    for (const row of r.rows) {
      const t = row.target
      if (
        !t ||
        !Number.isFinite(row.actual) ||
        all.some((a) => a.id === t.id && a.key === t.key && a.op === t.op && a.value === t.value)
      )
        continue
      all.push(t)
      next.push(t)
    }
    return next
  }
  function renderReport(pr, r) {
    const { stats: s, counts: c } = r,
      info = pending() || latest,
      log = info?.history || [],
      trials = info?.trials || [],
      diff = info?.diff || []
    const summary = `<div class="qaSummary">${['error', 'warning', 'pass'].map((k) => `<div data-level="${k}"><strong>${c[k]}</strong>${labels[k]}</div>`).join('')}</div>`
    const changes =
      log.length || trials.length || diff.length
        ? `<details class="qaLog" ${pending() ? 'open' : ''}><summary>修改记录${log.length ? ' · 自动修复 ' + log[0].before + ' → ' + log.at(-1).after + ' 个错误' : ''}${trials.length ? ' · 采用第 ' + info.chosenRound + ' / ' + trials.length + ' 轮候选' : ''}</summary>
   ${trials.map((t, i) => note('第 ' + (i + 1) + ' 轮　' + (t.error || t.errors + ' 错误 · ' + t.warnings + ' 待复核') + (t.feedback ? '\n' + t.feedback : ''))).join('')}
   ${info.lesson ? note('参考案例　' + info.lesson) : ''}
   ${(info.guides || []).map(note).join('')}
   ${log.map((h) => note('自动修复 ' + h.round + '　' + h.causes.join('、') + '\n' + h.changes.join('\n'))).join('')}
   ${diff.length && !log.length ? note(diff.join('\n')) : diff.length ? '<details><summary>与原工程对比</summary>' + note(diff.join('\n')) + '</details>' : ''}
   </details>`
        : ''
    const relevant = r.rows.map((x, i) => row(x, i, pr))
    const pins = unpinned(pr, r)
    const issues = relevant.slice(0, c.error + c.warning).join('')
    return `<div class="qaHead"><strong>${esc(pr.title)}</strong>${button('download', '下载报告', 'export', 'qaLink')}</div>
   ${summary}
   ${s ? note((s.end ? '主轴 0–' + s.end + '°，每 ' + s.step + '° 取样，共 ' + s.samples + ' 帧' : '静态检查') + ' · ' + s.meshes + ' 个可见网格 · ' + s.pairs + ' 对干涉筛查') : ''}
   ${changes}
   ${!pending() && pins.length ? `<div class="qaLine"><span>本次需求中有 ${pins.length} 条数值条件尚未保存。<div>存为规则后，每次编辑和重新打开工程都会检查。</div></span>${button('pin', '存为规则', 'plus', 'qaLink')}</div>` : ''}
   ${issues || '<div class="qaGood">' + ic('ok') + ' 当前检查范围内未发现异常</div>'}
   <details class="qaLog" ${!issues && !changes ? 'open' : ''}><summary>通过项与计算说明（${c.pass + c.note}）</summary>${relevant.slice(c.error + c.warning).join('')}</details>
   ${note('自动筛查方块和球体。其他实体请在「规则」中指定禁止重叠。网格检查可能漏掉完全包容，采样间也可能漏检。结果仅用于教学。')}
   <div class="qaBar">${pending() ? button('back', '返回预览', 'box', 'primary') : button('rerun', '重新检查', 'refresh', 'minor') + (c.error || c.warning ? button('correct', $('#models').value ? '交给 Ollama' : '复制纠错指令', 'wand', 'minor') : '') + (r.canFix ? button('repair', '预览修复', 'setting', 'primary') : '')}</div>`
  }
  const partOpt = (pr, id) => pr.parts.map((p) => opt(p.id, p.name + ' · ' + p.id, id)).join('')
  function renderRules(pr, q) {
    const name = (id) => find(pr, id)?.name || id || '主轴'
    const del = (k, i) => button('remove', '移除', '', 'qaLink', k + '/' + i)
    const line = (s, k, i) => `<div class="qaLine"><span>${esc(s)}</span>${del(k, i)}</div>`
    const selected = selection() || pr.parts[0]?.id || ''
    return `<h3>运动检查</h3>
   <div class="qaForm"><label>主轴步长<select id="qStep">${[1, 2, 5, 10, 15].map((n) => opt(n, n + '°', q.step)).join('')}</select></label>
   <label>范围<select id="qTurns">${[1, 2, 3, 4].map((n) => opt(n, n + ' 圈', q.turns)).join('')}</select></label>${button('range', '应用', 'ok', 'minor')}</div>
   <h3>锁定零件</h3>${note('锁定保护零件本身的参数和局部位姿，限制 AI 修改和自动修复。仍可手调或改变父级运动。新建会整体替换工程。')}
   ${q.locks.map((a, i) => line(name(a), 'locks', i)).join('')}
   ${pr.parts.length ? `<div class="qaForm"><select id="qLock" aria-label="要锁定的零件">${partOpt(pr, selected)}</select>${button('lock', '锁定', 'lock', 'minor')}</div>` : ''}
   <h3>尺寸与数值要求</h3>
   ${q.targets.map((t, i) => line(name(t.id) + ' · ' + (targetLabels(find(pr, t.id), kinds)[t.key] || t.key) + ' ' + opLabel[t.op] + ' ' + t.value + '　实测 ' + num(targetValue(pr, t.id, t.key)), 'targets', i)).join('')}
   <div class="qaForm"><select id="qTarget" aria-label="检查对象">${opt('', '工程主轴', selected) + partOpt(pr, selected)}</select><select id="qField" aria-label="检查属性"></select></div>
   <div class="qaForm"><select id="qOp" aria-label="约束类型">${options({ eq: '等于', min: '不低于', max: '不高于' }, 'eq')}</select><input type="number" step="any" id="qValue" aria-label="目标值">${button('target', '添加条件', 'plus', 'minor')}</div>
   <h3>零件关系</h3>
   ${q.pairs.map((p, i) => line(relations[p.kind] + '　' + name(p.a) + ' → ' + name(p.b), 'pairs', i)).join('')}
   ${
     pr.parts.length >= 2
       ? `<div class="qaForm"><select id="qA" aria-label="第一件">${partOpt(pr, selected)}</select><select id="qB" aria-label="第二件">${partOpt(pr, pr.parts.find((p) => p.id !== selected)?.id)}</select></div>
   <div class="qaForm"><select id="qRelation" aria-label="装配关系">${options(relations, 'avoid')}</select>${button('pair', '添加关系', 'plus', 'minor')}</div>`
       : ''
   }
   ${note('外啮合按主动轮、从动轮排序，支持共用父级的两个 Z 轴直齿轮。轴孔按孔件、圆柱轴排序。允许重叠用于有意相交的装配。')}
   <div class="qaBar">${button('rerun', '查看检查结果', 'checklist', 'primary')}</div>`
  }
  function renderTank(q, r) {
    if (!r.traces.length)
      return (
        note('当前工程没有清洗槽。载入互锁故障样例，查看传感器、进排水阀和报警的逐秒变化。') +
        (pending() ? '' : button('demo', '载入清洗槽样例', 'tank', 'primary', 3))
      )
    const t = r.traces[scenario] || r.traces[0]
    return `<div class="qaHead"><h3>清洗槽 · 虚拟控制器</h3><strong>${r.traces.filter((x) => x.ok).length} / ${r.traces.length} 通过</strong></div>
   ${note('以下实验共用一套模拟信号，每步 1 秒。实验与 3D 周期动画独立，不连接真实设备。取消勾选可模拟保护失效。')}
   <div class="qaForm"><label>高液位 (%)<input id="qHigh" type="number" min="5" max="100" value="${q.tank.high}"></label>
   <label>注水超时 (秒)<input id="qTimeout" type="number" min="1" max="300" value="${q.tank.timeout}"></label></div>
   <div class="qaChecks">${Object.entries(guards)
     .map(
       ([k, v]) =>
         `<label><input type="checkbox" data-guard="${k}" ${q.tank.off.includes(k) ? '' : 'checked'}>${v}</label>`,
     )
     .join('')}</div>
   ${button('guards', '运行全部实验', 'play', 'primary')}
   <h3>逐步回放</h3>
   <select id="qScenario" aria-label="互锁实验">${r.traces.map((x, i) => opt(i, (x.ok ? '通过' : '失败') + ' · ' + x.title, scenario)).join('')}</select>
   <div class="qaTranscript">${note('预期　' + t.expect)}
   ${t.trace.map((x) => `<div><b>${x.t} s　${x.input.fill ? '请求进水 ' : ''}${x.input.drain ? '请求排水 ' : ''}${x.input.automatic ? '切到自动 ' : ''}${x.input.reset ? '复位 ' : ''}${x.input.probe === false ? '信号失效 ' : ''}${x.input.flow === 0 ? '流量为零 ' : ''}</b><small>液位 ${num(x.before.level)} → ${num(x.after.level)}%</small><div>${stateLabel(x.after)}</div></div>`).join('')}</div>`
  }
  function renderCases(pr, r, entries) {
    return `<h3>本机案例 · ${entries.length} / 18</h3>${note('只保存你主动收录的工程。生成时从本浏览器选取一条相关案例，给模型看备注、修复记录和最多三个零件。复制手动指令也会包含这些信息。清除网站数据会删除案例。')}
   ${r.counts.error ? note('当前工程有错误，修正后才能收录。') : `<div class="qaForm"><input id="qMemo" maxlength="360" placeholder="记下这次的做法或注意事项" aria-label="案例备注">${button('saveCase', '收录工程', 'plus', 'primary')}</div>`}
   ${entries.map((e, i) => `<div class="qaLine"><span><b>${esc(e.pr.title)}</b><small>　${esc(e.saved.slice(0, 10))}</small><div>${esc(e.note || e.lesson)}</div></span>${button('openCase', '载入', '', 'qaLink', i)}${button('delCase', '移除', '', 'qaLink', i)}</div>`).join('')}
   <div class="qaBar">${entries.length ? button('backup', '备份案例', 'save', 'minor') : ''}${button('restore', '导入案例', 'folder', 'minor')}<input id="qFile" type="file" accept=".json" hidden></div>`
  }
  function renderVision() {
    const models = $('#models'),
      enabled = !!models.value
    return `<h3>外观复核</h3>${note('先调整视角。点击复核时，仅将下方视图和工程名称发给选定的本机视觉模型。结果仅供参考，不改变工程或数值检查结论。')}
   <img class="qaPhoto" alt="当前模型视图" src="data:image/jpeg;base64,${image}">
   ${enabled ? `<div class="qaForm"><select id="qModel" aria-label="视觉模型">${[...models.options].map((o) => opt(o.value, o.value, models.value)).join('')}</select>${button('look', '复核当前视图', 'png', 'primary')}</div>` : note('使用 Windows 版连接支持图片的 Ollama 模型后可复核。')}
   <div id="qResult"></div>`
  }

  function cancelVision() {
    vision?.abort()
    vision = null
  }
  $('#dialog').addEventListener('close', cancelVision)
  function open(tab = 'report', keep = false) {
    stop()
    cancelVision()
    const y = keep ? $('#dialog').scrollTop : 0
    const pr = project(),
      r = report(),
      q = cleanQA(pr.qa)
    active = pending() && !['report', 'vision'].includes(tab) ? 'report' : tab
    if (active === 'vision') image = screen()
    const content = {
      report: () => renderReport(pr, r),
      rules: () => renderRules(pr, q),
      demos: () =>
        note('载入一个带已知故障的工程，先看实测结果，再尝试修复。载入和修复都能撤销。') +
        `<div class="cards">${faults.map(([title, desc, icon], i) => `<button data-qa="demo" data-val="${i}">${ic(icon)}<span>${title}<small>${desc}</small></span></button>`).join('')}</div>`,
      tank: () => renderTank(q, r),
      cases: () => renderCases(pr, r, getCases()),
      vision: renderVision,
    }[active]()
    showModal(
      pending() ? '预览检查' : '模型检查',
      `<section class="qaRoot"><div class="qaTabs">${Object.entries(tabs)
        .filter(([key]) => !pending() || ['report', 'vision'].includes(key))
        .map(([key, n]) => button('tab', n, '', key === active ? 'active' : '', key))
        .join('')}</div>${content}</section>`,
    )
    if (active === 'rules') {
      const field = $('#qField'),
        target = $('#qTarget')
      function change() {
        field.innerHTML = options(targetLabels(find(pr, target.value), kinds), '')
        field.onchange()
      }
      field.onchange = () => {
        $('#qValue').value = num(targetValue(pr, target.value, field.value))
      }
      target.onchange = change
      change()
    }
    if ($('#qScenario'))
      $('#qScenario').onchange = (e) => {
        scenario = +e.target.value
        open('tank', true)
      }
    if ($('#qFile'))
      $('#qFile').onchange = async (e) => {
        const f = e.target.files?.[0]
        if (!f) return
        try {
          if (f.size > 8e6) throw Error('案例文件超过 8 MB')
          const data = JSON.parse(await f.text())
          if (!Array.isArray(data) || !data.length || data.length > 18)
            throw Error('请选择 1 到 18 项案例的备份文件')
          if (data.some((e) => audit(e.pr).counts.error)) throw Error('有工程未通过检查，未导入。')
          saveCases([...getCases(), ...data])
          open('cases')
        } catch (err) {
          problem(err)
        }
      }
    $('#dialog').scrollTop = y
    badge()
  }
  const value = (s) => $('#q' + s).value
  const number = (s) => {
    const v = value(s)
    if (v.trim() === '' || !Number.isFinite(Number(v))) throw Error('请输入有效数值')
    return Number(v)
  }
  async function click(id, v) {
    const pr = project(),
      r = report(),
      info = pending() || latest
    if (id === 'tab') return open(v)
    if (id === 'back') return closeModal()
    if (id === 'download')
      return download(
        {
          version: 2,
          project: pr,
          report: r,
          initial: info?.original,
          history: info?.history,
          trials: info?.trials,
          chosenRound: info?.chosenRound,
          changes: info?.diff,
        },
        'check.json',
      )
    if (id === 'locate') {
      closeModal()
      locate(r.rows[+v])
      return
    }
    if (id === 'look') {
      if (vision) {
        cancelVision()
        $('#qResult').textContent = '复核已停止'
        $('[data-qa=look]').textContent = '复核当前视图'
        return
      }
      const ctrl = new AbortController(),
        out = $('#qResult'),
        b = $('[data-qa=look]')
      vision = ctrl
      out.textContent = '正在请本机模型看图…'
      b.textContent = '停止复核'
      try {
        const res = await visionReview(value('Model'), image, pr.title, ctrl.signal)
        if (!ctrl.signal.aborted)
          out.innerHTML =
            '<h3>观察</h3>' +
            res.findings.map(note).join('') +
            '<h3>建议</h3>' +
            res.advice.map(note).join('')
      } catch (e) {
        if (!ctrl.signal.aborted) out.textContent = '未完成复核，请确认模型支持图片。' + e.message
      } finally {
        if (vision === ctrl) {
          vision = null
          b.textContent = '复核当前视图'
        }
      }
      return
    }
    if (pending()) return
    const q = cleanQA(pr.qa),
      entries = getCases()
    const apply = () => {
      revise(cleanQA(q))
      open(active, true)
    }
    switch (id) {
      case 'repair': {
        const result = solve(pr, latest?.ctx, r)
        result.ctx = latest?.ctx
        if (!result.history.length)
          throw Error('没有可直接采用的修复。请检查锁定、数值范围或相互冲突的条件。')
        preview(result)
        closeModal()
        return
      }
      case 'correct':
        closeModal()
        return correct(recap(r))
      case 'rerun':
        latest = { ...latest, report: audit(pr, latest?.ctx) }
        return open()
      case 'demo':
        scenario = +v === 3 ? 2 : 0
        replace(fault(+v))
        return open()
      case 'pin':
        q.targets.push(...unpinned(pr, r))
        revise(cleanQA(q))
        return open('rules')
      case 'lock':
        q.locks.push(value('Lock'))
        return apply()
      case 'range':
        q.step = number('Step')
        q.turns = number('Turns')
        return apply()
      case 'target': {
        const t = { id: value('Target'), key: value('Field'), op: value('Op'), value: number('Value') }
        if (q.targets.some((x) => x.id === t.id && x.key === t.key && x.op === t.op && x.value === t.value))
          throw Error('已有相同条件')
        q.targets.push(t)
        return apply()
      }
      case 'pair':
        q.pairs.push({ a: value('A'), b: value('B'), kind: value('Relation') })
        return apply()
      case 'remove': {
        const [key, i] = v.split('/')
        q[key].splice(+i, 1)
        return apply()
      }
      case 'guards':
        q.tank = {
          high: number('High'),
          timeout: number('Timeout'),
          off: Object.keys(guards).filter((k) => !$('[data-guard="' + k + '"]').checked),
        }
        if (!Number.isInteger(q.tank.timeout)) throw Error('模拟时间步长为 1 秒，请输入整数秒')
        scenario = Math.max(0, 2 + Object.keys(guards).indexOf(q.tank.off[0]))
        if (!q.tank.off.length) scenario = 0
        return apply()
      case 'saveCase': {
        if (r.counts.error) throw Error('当前工程尚有错误')
        const lesson = (latest?.history || []).flatMap((h) => h.changes).join('，')
        saveCases([{ pr, note: value('Memo'), lesson, saved: new Date().toISOString() }, ...entries])
        return open('cases')
      }
      case 'openCase':
        replace(entries[+v].pr)
        closeModal()
        return
      case 'delCase': {
        const b = $('[data-qa=delCase][data-val="' + v + '"]')
        if (b.textContent !== '确认移除') {
          b.textContent = '确认移除'
          return
        }
        entries.splice(+v, 1)
        saveCases(entries)
        return open('cases', true)
      }
      case 'backup':
        download(entries, 'cases.json')
        return
      case 'restore':
        $('#qFile').click()
        return
    }
  }
  $('#dialogBody').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-qa]')
    if (!b) return
    try {
      await click(b.dataset.qa, b.dataset.val)
    } catch (err) {
      problem(err)
    }
  })
  return { reset, open, restoreBadge: badge }
}
