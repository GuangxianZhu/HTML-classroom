import {
  createElement,
  ClipboardCheck,
  LockKeyhole,
  LayoutGrid,
  Undo2,
  Redo2,
  Pencil,
  CircleHelp,
  FolderOpen,
  Save,
  Download,
  Settings2,
  RefreshCw,
  Lightbulb,
  WandSparkles,
  ListTree,
  Plus,
  Braces,
  ChevronRight,
  MousePointer2,
  Move,
  Rotate3D,
  Ruler,
  Magnet,
  Grid2X2,
  Box,
  Scan,
  Maximize,
  RotateCcw,
  Play,
  Pause,
  X,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Layers,
  BoxSelect,
  SlidersHorizontal,
  Activity,
  Cog,
  Orbit,
  Container,
  Blend,
  Cylinder,
  Circle,
  Cone,
  Torus,
  Nut,
  CircleDot,
  Cable,
  Route,
  Component,
  Spline,
  Boxes,
  SquareStack,
  Armchair,
  Workflow,
  Camera,
  FileJson,
  FileBox,
  FileOutput,
  Check,
  Square,
  ChevronDown,
  Cuboid,
  Move3D,
  Paintbrush,
  FileCode2,
  FilePlus2,
  Info,
  SquareDashed,
} from 'lucide'
import {
  kinds,
  materials,
  motions,
  axes,
  palette,
  validate,
  normalize,
  templates,
  example,
  copy,
  idFor,
  clamp,
} from './catalog.js'
import { createDesk } from './desk.js'
import { evaluatePlan, recap, diffProject } from './checks.js'
import { makeViewport } from './render.js'
import { machineTypes } from './machines.js'
import { generate, getModels, decode, prompts, served } from './ollama.js'
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s))
const boot = JSON.parse($('#initial').textContent)
$('#initial').textContent = 'null'
const source = '<!doctype html>' + document.documentElement.outerHTML
const icons = {
  checklist: ClipboardCheck,
  lock: LockKeyhole,
  layout: LayoutGrid,
  undo: Undo2,
  redo: Redo2,
  edit: Pencil,
  help: CircleHelp,
  folder: FolderOpen,
  save: Save,
  export: Download,
  setting: Settings2,
  refresh: RefreshCw,
  bulb: Lightbulb,
  wand: WandSparkles,
  tree: ListTree,
  plus: Plus,
  code: Braces,
  chev: ChevronRight,
  select: MousePointer2,
  move: Move,
  rotate: Rotate3D,
  ruler: Ruler,
  magnet: Magnet,
  grid: Grid2X2,
  wire: BoxSelect,
  fit: Scan,
  expand: Maximize,
  reset: RotateCcw,
  play: Play,
  pause: Pause,
  x: X,
  show: Eye,
  hide: EyeOff,
  copy: Copy,
  delete: Trash2,
  params: SlidersHorizontal,
  anim: Activity,
  engine: Component,
  gear: Cog,
  tank: Container,
  susp: Cable,
  belt: Blend,
  box: Box,
  cylinder: Cylinder,
  sphere: Circle,
  cone: Cone,
  ring: Torus,
  bolt: Nut,
  bearing: CircleDot,
  wheel: Orbit,
  pipe: Route,
  profile: SquareStack,
  lathe: Spline,
  tube: Cylinder,
  group: Boxes,
  arm: Workflow,
  desk: Armchair,
  blank: FilePlus2,
  flange: CircleDot,
  png: Camera,
  json: FileJson,
  glb: FileBox,
  stl: Cuboid,
  obj: FileOutput,
  html: FileCode2,
  ok: Check,
  stop: Square,
  child: Layers,
  position: Move3D,
  paint: Paintbrush,
  fold: ChevronDown,
  info: Info,
  cut: SquareDashed,
}
const ic = (name) =>
  createElement(icons[name] || Box, { width: 18, height: 18, 'stroke-width': 1.8, 'aria-hidden': 'true' })
    .outerHTML
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const attr = (name, s) => `data-${name}="${esc(s)}"`
const btn = (act, icon, label = '', title = '', cls = '') =>
  `<button ${attr('act', act)} title="${esc(title || label)}" class="${cls}">${ic(icon)}${esc(label)}</button>`
const opt = (v, label, sel) =>
  `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(label)}</option>`
const options = (o, v) =>
  Object.entries(o)
    .map(([k, l]) => opt(k, l, v))
    .join('')
const round = (v) => Math.round(v * 1000) / 1000
function storage(k, v) {
  try {
    if (v === undefined) return localStorage.getItem('mechlab1-' + k)
    localStorage.setItem('mechlab1-' + k, v)
    return true
  } catch {
    return null
  }
}
$$('[data-i]').forEach((el) => (el.outerHTML = ic(el.dataset.i)))
$('#axes').innerHTML =
  axes
    .map(
      (k, i) =>
        `<line id="ln${k.toUpperCase()}" x1="42" y1="42" stroke="${['#db5945', '#1c977e', '#3e7cd0'][i]}" stroke-width="2"/>`,
    )
    .join('') +
  axes
    .map(
      (k, i) =>
        `<g id="ax${k.toUpperCase()}" data-view="${['side', 'top', 'front'][i]}"><circle r="9" fill="${['#d95841', '#148f75', '#3676c9'][i]}"/><text y="4" fill="white" font-size="11" font-family="Arial" font-weight="600" text-anchor="middle">${k.toUpperCase()}</text></g>`,
    )
    .join('')
let pr = example(),
  sel = pr.parts[0].id,
  angle = 38,
  playing = false,
  tool = 'select',
  gen = 'new',
  token = null,
  candidate = null,
  ctx = Number(storage('ctx')) || 8192,
  retries = [0, 1, 2].includes(Number(storage('retries') ?? 2)) ? Number(storage('retries') ?? 2) : 2
let viewport,
  toastTimer,
  snapshot = null,
  history = [],
  future = [],
  snap = false,
  folded = new Set(),
  detailsOpen = new Set(),
  lastStamp = 0
if (boot) {
  try {
    pr = validate(boot)
    sel = pr.parts[0]?.id || ''
    angle = Number(boot.angle) || 0
  } catch {}
} else if (served && storage('draft')) {
  try {
    const draft = JSON.parse(storage('draft'))
    pr = validate(draft)
    sel = pr.parts[0]?.id || ''
    angle = Number(draft.angle) || 0
  } catch {}
}
const chosen = () => pr.parts.find((p) => p.id === sel)
function toast(s, ms = 2700) {
  const e = $('#toast')
  e.textContent = s
  e.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (e.hidden = true), ms)
}
function status(s = '') {
  $('#notice').hidden = !s
  $('#notice').textContent = s
}
function progress(el) {
  el.style.setProperty(
    '--progress',
    (100 * (+el.value - Number(el.min))) / (Number(el.max) - Number(el.min)) + '%',
  )
}
function showModal(title, body) {
  $('#dialogTitle').textContent = title
  $('#dialogBody').innerHTML = body + '<div class="dialogerror" id="error" hidden></div>'
  if (!$('#dialog').open) $('#dialog').showModal()
  $('#dialog').scrollTop = 0
}
function closeModal() {
  $('#dialog').close()
}
function problem(error) {
  const s = error.message || String(error)
  if ($('#dialog').open) {
    $('#error').textContent = s
    $('#error').hidden = false
    $('#error').scrollIntoView({ block: 'nearest' })
  } else toast(s, 5000)
}
function mobile(which = 'Stage') {
  document.body.classList.toggle('leftOpen', which === 'Left')
  document.body.classList.toggle('rightOpen', which === 'Right')
  $$('#mobile button').forEach((b) => b.classList.toggle('active', b.dataset.act === 'show' + which))
}
function run(on) {
  playing = on
  $('#play').innerHTML = ic(on ? 'pause' : 'play')
  lastStamp = performance.now()
}
function saveLocal() {
  if (served && !storage('draft', JSON.stringify({ ...pr, angle })))
    toast('本机缓存不可用，请点保存下载工程')
}
const state = () => ({ pr: copy(pr), sel, angle })
function remember(prev) {
  history.push(prev)
  if (history.length > 60) history.shift()
  future = []
  saveLocal()
}
function load(next, id = next.parts[0]?.id || '', fit = true, start = 0, record = true) {
  if (candidate) throw Error('请先采用或放弃本次预览')
  const prev = state(),
    warnings = []
  const clean = validate(next, warnings)
  viewport.replace(clean, (start * Math.PI) / 180, fit)
  if (fit) run(false)
  pr = clean
  sel = id
  angle = start
  if (record) remember(prev)
  if (fit === true) $('#viewMode').value = 'iso'
  snapshot = null
  refreshUI(null, warnings)
  if (warnings.length) toast([...new Set(warnings)].slice(0, 3).join('，'))
}
function undo(isRedo = false) {
  if (candidate || token) return
  const dest = isRedo ? future : history,
    other = isRedo ? history : future
  if (!dest.length) return
  const prev = state(),
    st = dest.pop()
  run(false)
  other.push(prev)
  load(st.pr, st.sel, true, st.angle, false)
  saveLocal()
}
function mutate(fn, id = sel, fit = false) {
  const next = copy(pr)
  fn(
    next,
    next.parts.find((p) => p.id === sel),
  )
  load(next, id, fit, angle)
}
function choose(id) {
  if (candidate || token) return
  sel = id
  viewport.selection(id)
  renderTree()
  inspector()
  timeUI()
}
function setTool(v) {
  if (['translate', 'rotate', 'measure'].includes(v)) run(false)
  tool = v
  viewport.setMode(v)
  $$('[data-tool]').forEach((e) => e.classList.toggle('active', e.dataset.tool === tool))
  $('#helpLine').textContent = {
    select: '拖动旋转　右键平移　滚轮缩放',
    translate: '拖动坐标轴移动零件',
    rotate: '拖动圆环旋转零件',
    measure: '依次点击模型上的两个点',
  }[v]
  if (v === 'measure') measureInfo('点击模型表面，选择第一个点')
}
function measureInfo(s) {
  $('#measureInfo').hidden = !s
  $('#measureInfo').textContent = s
}
function onTransform(pos, rot, done) {
  if (!chosen() || candidate || token) return
  for (const [field, v] of Object.entries({ pos, rot }))
    v.forEach((n, i) => {
      const el = $('[data-field="' + field + '.' + i + '"]')
      if (el) el.value = round(n)
    })
  if (done) {
    try {
      mutate((_, p) => {
        p.pos = pos.map(round)
        p.rot = rot.map(round)
      })
    } catch (e) {
      viewport.replace(pr, (angle * Math.PI) / 180)
      problem(e)
    }
  }
}
const labels = {
  engine: [
    ['活塞组', 'cylinder'],
    ['连杆组', 'pipe'],
    ['曲轴', 'engine'],
    ['飞轮', 'bearing'],
    ['主轴承座', 'layers'],
  ],
  train: [
    ['主动轮', 'gear'],
    ['从动轮', 'gear'],
  ],
  suspension: [
    ['上摆臂', 'pipe'],
    ['下摆臂', 'pipe'],
    ['减震器', 'susp'],
    ['车轮', 'wheel'],
  ],
  tank: [
    ['液体', 'tank'],
    ['槽盖', 'box'],
  ],
  belt: [
    ['主动带轮', 'wheel'],
    ['从动带轮', 'wheel'],
  ],
}
function descendants(id, list = pr.parts) {
  const ids = new Set([id])
  for (let i = 0; i < list.length; i++) {
    const n = ids.size
    for (const a of list) if (ids.has(a.parent)) ids.add(a.id)
    if (ids.size === n) break
  }
  return ids
}
function renderTree() {
  const el = $('#list'),
    scroll = el.scrollTop
  const row = (a, depth) => {
    const items = pr.parts.filter((p) => p.parent === a.id),
      subs = labels[a.type] || []
    let html = `<div style="padding-left:${Math.min(depth, 5) * 12}px" class="item ${a.id === sel ? 'chosen' : ''} ${a.hidden ? 'dim' : ''}"><button ${attr('pick', a.id)} title="${esc(a.name)}"><span class="clip row">${items.length || subs.length ? `<span data-fold="${a.id}">${ic(folded.has(a.id) ? 'chev' : 'fold')}</span>` : ''}${ic(a.cut ? 'cut' : kinds[a.type].icon)}<span class="clip">${esc(a.name)}</span>${pr.qa?.locks.includes(a.id) ? '<small title="已锁定自动修改">' + ic('lock') + '</small>' : ''}</span></button><button ${attr('eye', a.id)} title="显示或隐藏">${ic(a.hidden ? 'hide' : 'show')}</button></div>`
    if (!folded.has(a.id)) {
      if (!a.hidden)
        for (const [s, i] of subs) {
          const off = a.masked?.includes(s)
          html += `<div class="item sub ${off ? 'dim' : ''}">${ic(i)}<span class="clip">${s}</span><button data-mask="${s}" data-own="${a.id}" title="显示或隐藏${s}">${ic(off ? 'hide' : 'show')}</button></div>`
        }
      html += items.map((o) => row(o, depth + 1)).join('')
    }
    return html
  }
  $('#pieceCount').textContent = pr.parts.length
  el.innerHTML =
    pr.parts
      .filter((p) => !p.parent)
      .map((p) => row(p, 0))
      .join('') || '<div class="empty">先添加一个零件，或输入中文描述来生成模型。</div>'
  el.scrollTop = scroll
}

function param(field, label, val, min, max, step, unit, range = true) {
  const f = attr('field', field)
  if (min === 0 && max === 1 && step === 1 && !unit)
    return `<label class="field"><span>${label}</span><input type="checkbox" ${f} ${val ? 'checked' : ''}></label>`
  return `<div class="param"><label class="field"><span>${label}</span><span class="val"><input type="number" step="${step}" value="${round(val)}" ${f}><small>${unit}</small></span></label>${range ? `<input type="range" aria-label="${label}" data-range="${field}" min="${min}" max="${Math.max(max, val)}" value="${val}" step="${step}">` : ''}</div>`
}
const vec = (label, key, v) =>
  `<div class="label">${label}</div><div class="vec">${v.map((a, i) => `<label>${'XYZ'[i]}<input type="number" step="0.1" value="${round(a)}" data-field="${key}.${i}"></label>`).join('')}</div>`
const drop = (title, key, values) =>
  `<label class="field"><span>${title}</span><select data-field="${key}">${values}</select></label>`
const sec = (key, icon, title, body) =>
  `<details class="panel" data-details="${key}" ${detailsOpen.has(key) ? 'open' : ''}><summary class="heading">${ic(icon)}${title}</summary>${body}</details>`
function inspector() {
  const p = chosen(),
    el = $('#inspector')
  const scroll = el.dataset.id === sel ? el.scrollTop : 0
  el.dataset.id = sel
  if (!p) {
    el.innerHTML = '<div class="empty">选中零件后，可在这里修改尺寸、位置和运动。</div>'
    return
  }
  const k = kinds[p.type],
    m = p.motion,
    ids = descendants(sel),
    parents = pr.parts.filter((a) => !ids.has(a.id) && !a.cut)
  const metrics = viewport.metrics().get(p.id)
  let html = `<section class="panel"><div class="row between"><h2>零件属性</h2><div class="row">${btn('duplicate', 'copy', '', '复制零件及子件') + btn('delete', 'delete', '', '删除零件及子件', 'delete')}</div></div><label class="identity">${ic(k.icon)}<input data-field="name" maxlength="48" aria-label="零件名称" value="${esc(p.name)}"></label>`
  if (metrics)
    html += `<div class="metrics">${metrics.map(([label, v], i) => `<div><small>${label}</small><output id="metric${i}">${v}</output></div>`).join('')}</div>`
  html += '</section>'
  const fields = Object.entries(k.fields)
    .map(([key, f]) => param('params.' + key, f.title, p.params[key], f.min, f.max, f.step, f.unit))
    .join('')
  if (fields || p.points)
    html += `<section class="panel"><div class="heading">${ic('params')}${machineTypes.includes(p.type) ? '机构参数' : '尺寸参数'}</div>${fields}${p.points ? btn('points', 'code', '编辑轮廓坐标', '', 'wide') : ''}</section>`
  html += sec(
    'position',
    'position',
    '位置与装配',
    vec('位置 · mm', 'pos', p.pos) +
      vec('旋转 · °', 'rot', p.rot) +
      drop(
        '父级',
        'parent',
        opt('', '世界坐标', p.parent) + parents.map((a) => opt(a.id, a.name, p.parent)).join(''),
      ) +
      '<p class="muted gap">改变父级后，位置与角度将按父级坐标解释。</p>' +
      (p.parent && ['box', 'cylinder', 'tube', 'sphere', 'cone', 'profile'].includes(p.type)
        ? `<label class="field">从父级切除<input type="checkbox" data-field="cut" ${p.cut ? 'checked' : ''}></label>`
        : ''),
  )
  if (!p.cut) {
    html += sec(
      'motion',
      'anim',
      '运动设置',
      drop('运动模式', 'motion.mode', options(motions, m.mode)) +
        (m.mode !== 'none'
          ? drop('运动轴', 'motion.axis', options({ x: 'X 轴', y: 'Y 轴', z: 'Z 轴' }, m.axis))
          : '') +
        (['slide', 'swing'].includes(m.mode)
          ? param('motion.amplitude', '单侧振幅', m.amplitude, 0, 180, 1, m.mode === 'slide' ? 'mm' : '°')
          : '') +
        param('motion.ratio', '速度倍率', m.ratio, -8, 8, 0.1, '×', false) +
        param('motion.phase', '初始相位', m.phase, -360, 360, 1, '°', false) +
        (['swing', 'spin'].includes(m.mode) ? vec('局部支点 · mm', 'motion.pivot', m.pivot) : '') +
        '<p class="muted gap">' +
        (machineTypes.includes(p.type)
          ? '固定模式保留内部联动。速度倍率为 0 时，机构停止。'
          : '倍率为负可反向，有子件时一起运动。') +
        '</p>',
    )
    if (p.type !== 'group')
      html += sec(
        'material',
        'paint',
        '颜色与材质',
        drop('表面', 'material', options(materials, p.material)) +
          `<div class="swatches">${palette.map((c) => `<button title="${c}" data-color="${c}" style="background:${c}" class="${p.color === c ? 'active' : ''}"></button>`).join('')}<input type="color" title="自定义颜色" data-field="color" value="${p.color}"></div>` +
          param('opacity', '不透明度', p.opacity, 0.04, 1, 0.01, ''),
      )
  }
  html += `<div class="muted panel">${esc(k.desc)}<br>ID　${esc(p.id)}</div>`
  el.innerHTML = html
  el.scrollTop = scroll
  $$('[data-range]').forEach(progress)
  $$('[data-details]').forEach(
    (d) =>
      (d.ontoggle = () => {
        if (d.isConnected) {
          if (d.open) detailsOpen.add(d.dataset.details)
          else detailsOpen.delete(d.dataset.details)
        }
      }),
  )
}
function timeUI() {
  const a = ((angle % 360) + 360) % 360,
    shown = angle === 360 ? 360 : a
  $('#phase').value = shown
  progress($('#phase'))
  $('#angle').textContent = shown.toFixed(1) + '°'
  const metrics = viewport.metrics().get(sel)
  if (metrics)
    metrics.forEach(([, v], i) => {
      const el = $('#metric' + i)
      if (el) el.textContent = v
    })
}
function refreshUI(result = null, warnings = [], keep = false) {
  if (!keep) desk.reset(result, warnings)
  else desk.restoreBadge()
  document.title = pr.title + ' · MechLab'
  $('#projectName').textContent = pr.title
  $('#undo').disabled = !history.length
  $('#redo').disabled = !future.length
  $('#rpm').value = pr.rpm
  viewport.selection(sel)
  if (!chosen() && tool !== 'select') setTool('select')
  renderTree()
  inspector()
  timeUI()
}
function assign(p, key, v) {
  const path = key.split('.'),
    last = path.pop()
  const obj = path.reduce((a, k) => a[k], p)
  obj[last] = v
  if (key === 'material') p.opacity = v === 'glass' ? 0.36 : 1
  if (key === 'parent' && !v) p.cut = false
}
$('#inspector').addEventListener('input', (e) => {
  const el = e.target,
    key = el.dataset.range
  if (!key || candidate || token) return
  if (!snapshot) snapshot = state()
  progress(el)
  const box = $('[data-field="' + key + '"]')
  box.value = el.value
  const next = copy(snapshot.pr)
  assign(
    next.parts.find((a) => a.id === sel),
    key,
    +el.value,
  )
  try {
    viewport.replace(validate(next), (angle * Math.PI) / 180, false)
    timeUI()
  } catch {}
})
$('#inspector').addEventListener('change', (e) => {
  const el = e.target,
    key = el.dataset.field || el.dataset.range
  if (!key || candidate || token) return
  try {
    const v =
      el.type === 'checkbox'
        ? key === 'cut'
          ? el.checked
          : +el.checked
        : ['number', 'range'].includes(el.type)
          ? +el.value
          : el.value
    if (el.type === 'number' && !el.value.trim()) throw Error('请输入一个数字')
    mutate((_, p) => assign(p, key, v))
  } catch (err) {
    snapshot = null
    viewport.replace(pr, (angle * Math.PI) / 180)
    inspector()
    problem(err)
  }
})
function addPart(type) {
  const id = idFor(type, pr.parts),
    part = normalize({ id, type, name: kinds[type].label })
  if (pr.parts.length) part.pos[0] = 100 + 40 * (pr.parts.length % 8)
  closeModal()
  mutate((o) => o.parts.push(part), id, true)
  mobile()
  setTool('translate')
}
function duplicate() {
  const group = descendants(sel),
    parts = copy(pr.parts.filter((a) => group.has(a.id))),
    map = new Map()
  mutate(
    (o) => {
      for (const p of parts) {
        const old = p.id
        p.id = idFor(p.type, o.parts)
        map.set(old, p.id)
        o.parts.push(p)
      }
      for (const p of parts) {
        if (map.has(p.parent)) p.parent = map.get(p.parent)
        else {
          p.pos[0] += 100
          p.name += ' 副本'
        }
      }
    },
    sel,
    false,
  )
  choose(map.get(sel))
  setTool('translate')
}
function save(data, ext) {
  const url = URL.createObjectURL(data),
    a = document.createElement('a')
  a.href = url
  a.download = pr.title.replace(/[\\/:*?"<>|]/g, '_') + '.' + ext
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
function pack() {
  return { ...pr, angle: round(angle) }
}
async function exportAs(ext) {
  if (ext === 'json') {
    save(new Blob([JSON.stringify(pack(), null, 2)], { type: 'application/json' }), 'mech.json')
    return
  }
  if (ext === 'html') {
    const begin = '<script id="initial" type="application/json">null</script>'
    if (!source.includes(begin)) throw Error('无法打包独立页面，请先保存工程')
    const s = source.replace(begin, () =>
      begin.replace('>null<', () => '>' + JSON.stringify(pack()).replaceAll('<', '\\u003c') + '<'),
    )
    save(new Blob([s], { type: 'text/html' }), 'html')
    return
  }
  if (!pr.parts.some((p) => !p.hidden && !p.cut && p.type !== 'group')) throw Error('请先添加可见实体')
  setTool('select')
  run(false)
  save(await viewport.exportFile(ext), ext)
}
$('#openFile').onchange = async (e) => {
  const f = e.target.files[0]
  if (!f) return
  try {
    if (f.size > 2e6) throw Error('工程文件过大，请选用本工具保存的 JSON')
    const obj = JSON.parse((await f.text()).replace(/^\uFEFF/, ''))
    load(obj, undefined, true, Number(obj.angle) || 0)
    mobile()
    toast('已打开工程，撤销可回到上一版')
  } catch (err) {
    problem(err)
  }
  e.target.value = ''
}

const ideas = {
  new: [
    '做一对主动轮 18 齿、从动轮 36 齿、模数 4 的外啮合齿轮，主动轮橙色，转速 15 rpm。',
    '做一个直列四缸发动机，缸径 86，行程 90，连杆长 152，显示透明缸套。',
    '做一个 500 × 330 × 300 mm 的清洗槽，液位 40%，双盖打开 60 度，暂停注排水。',
    '做直径 180 mm、厚 20 mm 的法兰，中间孔 60 mm，半径 70 mm 的圆周上均布 6 个直径 12 mm 的通孔。',
    '搭一张宽 1400 深 750 高 720 mm 的木桌，四条深灰色金属腿，加一个能往复开合的抽屉。',
  ],
  add: [
    '在右侧另加一台模数 3 的双齿轮减速器，中心放在 [470,50,0]。',
    '添加一个蓝色圆柱，半径 30，高 150，中心在 [-370,0,0]，沿 Y 轴往复运动 50 mm。',
    '添加一个宽 700、厚 20、深 400 的深灰色底板，放在 y=-160。',
  ],
  edit: [
    '把选中的零件改成蓝色，其他零件保持不变。',
    '把选中的零件沿 X 轴向右移 50 mm。',
    '把主轴转速改为 8 rpm，选中零件的运动速度减半。',
  ],
}
function setGen(v) {
  gen = v
  $$('[data-gen]').forEach((b) => b.classList.toggle('active', b.dataset.gen === v))
  $('#prompt').placeholder = {
    new: '描述你想做的模型，例如一台缸径 86 mm、行程 90 mm 的四缸发动机…',
    add: '描述新增的零件、尺寸和安装位置…',
    edit: '例如，把选中的零件改成深蓝色，转速减半…',
  }[v]
  status()
}
async function refresh(explicit = false) {
  const select = $('#models')
  const last = select.value || storage('model')
  $('#light').classList.remove('on')
  select.innerHTML = opt('', '正在检测 Ollama…')
  try {
    const models = await getModels()
    if (!models.length) throw Error('Ollama 中没有可用的本地模型，请先在本机安装一个对话模型。')
    const name = models.includes(last)
      ? last
      : models.find((m) => /qwen.*27b/i.test(m)) || models.find((m) => /qwen/i.test(m)) || models[0]
    select.innerHTML = models.map((m) => opt(m, m, name)).join('')
    select.title = name
    $('#light').classList.add('on')
    status()
    if (explicit) toast('检测到 ' + models.length + ' 个本机模型')
  } catch (e) {
    select.innerHTML = opt('', 'Ollama 未连接')
    select.title = e.message
    if (explicit) status(e.message)
  }
}
function lock() {
  const stage = !!candidate,
    busy = !!token
  $('#inspector').inert = stage || busy
  $('.tree').inert = stage || busy
  $('#rpm').disabled = stage || busy
  $('#prompt').disabled = stage || busy
  $('#models').disabled = stage || busy || !served
  $$('header button,.foot,[data-gen],.composer button:not(#generate)').forEach((b) => {
    b.disabled = busy || stage
  })
  $('#generate').disabled = stage
  $('#generate').innerHTML = busy
    ? ic('stop') + '停止生成'
    : ic('wand') + (served ? '生成模型' : '获取建模指令')
  if (!stage && !busy) {
    $('#undo').disabled = !history.length
    $('#redo').disabled = !future.length
  }
}
function preview(result, mode = gen) {
  const { draft, warn = [], report, history: steps = [] } = result
  if (report.blocked) throw Error('保留原工程。' + recap(report))
  run(false)
  setTool('select')
  const diff = diffProject(pr, draft)
  const summary =
    mode === 'new'
      ? '新工程 · 共 ' + draft.parts.length + ' 件，将替换当前工程'
      : diff.length + ' 处变更' + (diff.length ? ' · ' + diff[0].slice(0, 50) : '')
  viewport.replace(draft, 0, true)
  candidate = { ...result, diff, mode, prev: state() }
  angle = 0
  const review = $('#review')
  const c = report.counts
  const label = c.error ? '保留草稿' : mode === 'repair' ? '采用修复' : '采用模型'
  review.innerHTML = `<strong>${mode === 'repair' ? '修复预览' : '预览'} · ${esc(draft.title)}</strong><p class="muted">${esc(summary)}</p><div class="qaVerdict" data-level="${c.error ? 'error' : c.warning ? 'warning' : 'pass'}">${steps.length ? '修复后 · ' : ''}${c.error} 错误　${c.warning} 复核　${c.pass} 通过</div>${c.error ? '<p>' + esc(report.rows[0].detail.slice(0, 120)) + '</p>' : warn.length ? '<p class="muted">' + esc(warn.slice(0, 2).join('，')) + '</p>' : ''}<div class="row">${btn('checks', 'checklist', '详情') + btn('reject', 'x', '放弃') + btn('accept', 'ok', label, '', c.error ? 'minor' : 'primary')}</div>`
  review.hidden = false
  lock()
  mobile()
  timeUI()
}
function reviewResult(ok) {
  const prior = candidate
  const { draft, prev, mode } = candidate
  candidate = null
  $('#review').hidden = true
  lock()
  run(false)
  if (ok) {
    pr = draft
    remember(prev)
    sel =
      (mode === 'add'
        ? draft.parts.find((a) => !prev.pr.parts.some((b) => a.id === b.id))?.id
        : mode !== 'new' && draft.parts.some((a) => a.id === prev.sel)
          ? prev.sel
          : draft.parts[0]?.id) || ''
    saveLocal()
    if (mode !== 'repair') {
      $('#prompt').value = ''
      setGen('edit')
    }
    toast(prior.report.counts.error ? '已保留草稿，仍有待解决的错误' : '已采用，Ctrl Z 可撤销')
  } else {
    angle = prev.angle
    viewport.replace(pr, (angle * Math.PI) / 180, true)
    status()
  }
  refreshUI(ok ? prior : undefined, [], !ok)
}
const desk = createDesk({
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
  current: () => pr,
  selection: () => sel,
  pending: () => candidate,
  stop: () => run(false),
  revise: (qa) => mutate((p) => (p.qa = qa)),
  replace: (next) => {
    setTool('select')
    load(next)
    mobile()
    setGen('edit')
  },
  locate: (r) => {
    run(false)
    setTool('select')
    mobile()
    if (!candidate) choose(r.ids.find((id) => pr.parts.some((p) => p.id === id)) || sel)
    if (Number.isFinite(r.angle)) angle = r.angle
    viewport.tick((angle * Math.PI) / 180, (candidate?.draft || pr).rpm)
    viewport.highlight(r.ids)
    timeUI()
    toast(
      r.title + (Number.isFinite(r.angle) ? ' · 主轴 ' + round(angle) + '°' : '') + '　' + r.detail,
      4800,
    )
  },
  preview: (out) => preview(out, 'repair'),
  correct: (feed) => {
    setGen('edit')
    const instruction = '根据检查报告纠正当前工程。保留全部零件、可见性及验收规则，不改变无关属性。'
    if ($('#models').value) return ask(feed, instruction)
    jsonDialog('manual', feed, instruction)
  },
  screen: () => viewport.snapshot(),
})

async function ask(feedback = '', instruction = '') {
  if (token) {
    token.abort()
    return
  }
  const text = instruction || $('#prompt').value.trim(),
    model = $('#models').value
  if (!text) {
    $('#prompt').focus()
    status('先输入建模需求，或点「试试示例」。')
    return
  }
  if (!model) {
    if (served) configure()
    else jsonDialog('manual')
    return
  }
  token = new AbortController()
  lock()
  run(false)
  setTool('select')
  const start = Date.now()
  let step = '连接中'
  const indicator = () => status(step + ' · ' + Math.floor((Date.now() - start) / 1000) + ' 秒')
  const interval = setInterval(indicator, 500)
  try {
    const result = await generate({
      pr,
      sel,
      text,
      mode: gen,
      feedback,
      retries,
      model,
      ctx,
      signal: token.signal,
      status: (s) => {
        step = s
        indicator()
      },
    })
    token.signal.throwIfAborted()
    status()
    preview(result)
  } catch (e) {
    status(token.signal.aborted ? '已停止，原工程保留。' : e.message)
  } finally {
    clearInterval(interval)
    token = null
    lock()
  }
}
function configure() {
  showModal(
    '本机 Ollama',
    `<p>在 Windows 电脑上，先运行机造工坊启动器和 Ollama。桌面版可通过「重新检测」列出本地模型。</p><p class="muted">${served ? '桌面启动器只向 127.0.0.1:11434 转发模型列表和生成请求。' : '这是独立页面。请用 Windows 版启动器连接本机 Ollama，也可复制指令到本地对话，再把 JSON 粘贴回来。'}</p>
 <label class="field">上下文长度<select id="context">${[4096, 8192, 16384, 32768, 65536].map((n) => opt(n, n + ' tokens', ctx)).join('')}</select></label><p class="muted">长上下文会占用更多内存。复杂工程可分步追加，或提高上下文。每次只把当前需求和必要的零件数据交给选定模型。</p>
 <label class="field">最多追问纠错<select id="retries">${[0, 1, 2].map((n) => opt(n, n ? n + ' 次' : '关闭', retries)).join('')}</select></label><p class="muted">本地规则先检查并尝试修复。仍有错误时，将具体差异反馈给所选模型。相同错误连续出现就停止。可预览每次改动，采用后才替换工程。</p>
 ${served ? btn('recheck', 'refresh', '重新检测', '', 'primary wide') : '<p class="muted">仅桌面版可自动读取本机已安装的模型。</p>'}${btn('manual', 'code', '手动复制指令和粘贴 JSON', '', 'wide')}`,
  )
  $('#retries').onchange = (e) => {
    retries = +e.target.value
    storage('retries', retries)
  }
  $('#context').onchange = (e) => {
    ctx = +e.target.value
    storage('ctx', ctx)
  }
}
function jsonDialog(which, feedback = '', instruction = '') {
  const manual = which === 'manual',
    pts = which === 'points'
  const content = manual
    ? prompts(pr, sel, instruction || $('#prompt').value || '在此补充需求', gen)
        .map((a) => a.content)
        .join('\n\n') + (feedback ? '\n检查结果\n' + feedback : '')
    : JSON.stringify(pts ? chosen().points : pack(), null, 2)
  showModal(
    manual ? '手动建模指令' : pts ? '编辑轮廓点' : '工程 JSON',
    `<p class="muted">${manual ? '先复制下面的指令给本机模型，再将文本框内容全部换成它返回的 JSON。当前模式为' + { new: '新建', add: '追加', edit: '修改' }[gen] + '。' : pts ? esc(kinds[chosen().type].desc) : '可以直接修改工程。坐标单位为 mm，角度为度。应用后仍可撤销。'}</p>
 <textarea id="raw" spellcheck="false"></textarea><div class="row between">${btn('clip', 'copy', '复制内容') + btn('parse', 'ok', manual ? '预览模型' : '应用修改', '', 'primary')}</div>`,
  )
  $('#raw').value = content
  $('#dialogBody [data-act=parse]').onclick = () => {
    try {
      const txt = $('#raw').value
      if (manual) {
        preview(evaluatePlan(pr, decode(txt), gen, instruction || $('#prompt').value, sel))
      } else if (pts) {
        const pts = JSON.parse(txt)
        mutate((_, p) => {
          p.points = pts
        })
      } else {
        const p = JSON.parse(txt)
        load(p, undefined, true, Number(p.angle) || 0)
      }
      closeModal()
    } catch (e) {
      problem(e)
    }
  }
}
const actions = {
  checks: () => desk.open(),
  examples() {
    showModal(
      '从模板开始',
      `<p class="muted">选择后载入工程，可随时撤销。每个模板都可以继续添加零件。</p><div class="cards">${templates.map(([title, type, , desc], i) => `<button data-example="${i}">${ic(kinds[type]?.icon || type)}<span>${title}<small>${desc}</small></span></button>`).join('')}</div>`,
    )
  },
  add() {
    const section = (title, keys) =>
      `<h3>${title}</h3><div class="cards parts">${keys.map((type) => `<button data-part="${type}">${ic(kinds[type].icon)}${kinds[type].label}</button>`).join('')}</div>`
    showModal(
      '添加零件',
      section('基础零件与轮廓', Object.keys(kinds).slice(5)) + section('联动机构', machineTypes),
    )
  },
  title() {
    showModal(
      '工程名称',
      `<input id="titleEdit" maxlength="48" value="${esc(pr.title)}">${btn('rename', 'ok', '确定', '', 'primary')}`,
    )
    $('#titleEdit').select()
    $('#titleEdit').onkeydown = (e) => {
      if (e.key === 'Enter') actions.rename()
    }
  },
  rename() {
    const v = $('#titleEdit').value.trim()
    if (v) {
      mutate((x) => (x.title = v))
      closeModal()
    }
  },
  undo: () => undo(),
  redo: () => undo(true),
  save: () => exportAs('json'),
  open: () => $('#openFile').click(),
  export() {
    const opts = {
      html: ['独立 HTML', '可交互、可播放，保留工程参数'],
      glb: ['GLB 模型', '当前姿态与材质，单位为米，适合 Blender'],
      stl: ['STL 网格', '当前姿态的三角面，尺寸按毫米输出'],
      obj: ['OBJ 网格', '当前姿态的几何体，单位为毫米'],
      png: ['PNG 图片', '当前视角的 3D 画面'],
    }
    showModal(
      '导出模型',
      Object.entries(opts)
        .map(
          ([k, [title, d]]) =>
            `<button class="choice" data-export="${k}">${ic(k)}<span>${title}<small>${d}</small></span></button>`,
        )
        .join('') +
        '<p class="muted">要保留可编辑工程，请使用顶部「保存」。网格导出只包含可见实体，不含运动或工程约束。</p>',
    )
  },
  duplicate,
  delete() {
    const ids = descendants(sel)
    if (ids.size > 1) {
      showModal(
        '删除装配',
        `<p>将移除「${esc(chosen().name)}」及其子件，共 ${ids.size} 件。删除后可以撤销。</p>${btn('remove', 'delete', '删除', '', 'primary')}`,
      )
      return
    }
    actions.remove()
  },
  remove() {
    const ids = descendants(sel),
      left = pr.parts.filter((p) => !ids.has(p.id))
    mutate((o) => (o.parts = left), left[0]?.id || '')
    closeModal()
  },
  config: configure,
  refresh: () => refresh(true),
  recheck() {
    closeModal()
    refresh(true)
  },
  ideas() {
    showModal(
      '试一条中文需求',
      ideas[gen]
        .map(
          (v, i) => `<button class="choice" data-idea="${i}">${ic('bulb')}<span>${esc(v)}</span></button>`,
        )
        .join('') + '<p class="muted">选一条填入输入框，再按需要改写。</p>',
    )
  },
  generate: ask,
  accept: () => reviewResult(true),
  reject: () => reviewResult(false),
  play() {
    if (['measure', 'translate', 'rotate'].includes(tool)) setTool('select')
    run(!playing)
  },
  reset() {
    run(false)
    angle = 0
    viewport.tick(0, (candidate?.draft || pr).rpm)
    timeUI()
  },
  grid() {
    thisButton('grid').classList.toggle('active', viewport.grid())
  },
  wire() {
    thisButton('wire').classList.toggle('active', viewport.wire())
  },
  fit: () => viewport.fit(),
  snap() {
    snap = !snap
    viewport.snap(snap)
    thisButton('snap').classList.toggle('active', snap)
    toast(snap ? '移动按 5 mm、旋转按 5° 吸附' : '已关闭吸附')
  },
  focus() {
    document.body.classList.toggle('focus')
    requestAnimationFrame(() => viewport.fit())
  },
  showLeft: () => mobile('Left'),
  showRight: () => mobile('Right'),
  showStage: () => mobile(),
  close: closeModal,
  json: () => jsonDialog('project'),
  points: () => jsonDialog('points'),
  manual: () => jsonDialog('manual'),
  async clip() {
    const e = $('#raw')
    e.select()
    try {
      await navigator.clipboard.writeText(e.value)
    } catch {
      if (!document.execCommand('copy')) throw Error('内容已选中，请按 Ctrl+C')
    }
    thisButton('clip').textContent = '已复制'
  },
  help() {
    showModal(
      '使用机造工坊',
      `<h3>从中文描述开始</h3><p>启动本机 Ollama，选择左上角模型。在新建模式写明尺寸、轴向和运动，生成后先旋转检查，再点「采用模型」。追加只添加零件，修改模式可针对选中件继续说。没有连接时，也能使用模板库和添加零件。</p>
 <h3>检查、修复与案例</h3><p>顶部「检查」会列出错误、待复核项和实测结果。点「故障样例」体验定位和修复。在「规则」指定必须满足的数值、零件关系和锁定件。检查范围内可修的错误可先预览，点采用才生效。仅能自动识别部分中文表达。采用后进入检查报告，点「存为规则」保留识别出的数值条件，也能手动添加。检查通过后可在「案例库」手动收录，供后续本地生成参考。</p>
 <h3>怎样搭一个新机构</h3><p>试试机械臂模板。位置与装配里能指定父级，运动设置里能设置轴、局部支点、速度倍率和相位。子件跟随父级。内置总成的子组可以单独隐藏，总成的形状由右侧参数控制。</p>
 <p>想开孔时，添加一个圆柱，选择普通实体作为父级，调整位置使其穿透实体，勾选「从父级切除」。路径管道、轮廓拉伸和旋转成型能直接编辑坐标。</p>
 <h3>视图与快捷键</h3><p>拖动旋转，右键平移，滚轮缩放。Q 选择，W 移动，E 旋转，M 测距，F 适配画面，G 网格。空格播放，Ctrl S 保存，Ctrl Z 撤销，Ctrl Y 重做。播放时以主轴转速驱动机构。测距取可见表面点。</p>
 <h3>保存与范围</h3><p>「保存」下载可编辑的 .mech.json 工程。「导出」可另存单文件演示或静态网格。桌面版还会在当前浏览器缓存最近的工程，请另存重要文件。</p><p>这是简化的参数化建模与运动学演示。双叉臂按等长平行机构计算，带传动假设无滑动，槽内液位使用周期函数，体积按理想内腔计算。齿轮为近似渐开线。干涉只在指定范围离散采样，槽体互锁实验与动画独立。未计算强度、流体或加工公差。模型建议需人工复核。</p>`,
    )
  },
}
const thisButton = (a) => $('[data-act="' + a + '"]')

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-fold],button,[data-view]')
  if (!el || el.disabled) return
  const d = el.dataset
  try {
    if (d.act && actions[d.act]) return await actions[d.act]()
    if (d.gen) setGen(d.gen)
    if (d.tool && (!(candidate || token) || ['select', 'measure'].includes(d.tool))) setTool(d.tool)
    if (d.view) {
      viewport.fit(d.view)
      $('#viewMode').value = d.view
    }
    if (d.pick) choose(d.pick)
    if (d.fold) {
      if (folded.has(d.fold)) folded.delete(d.fold)
      else folded.add(d.fold)
      renderTree()
    }
    if (d.eye)
      mutate((o) => {
        const a = o.parts.find((a) => a.id === d.eye)
        a.hidden = !a.hidden
      })
    if (d.mask)
      mutate((o) => {
        const a = o.parts.find((a) => a.id === d.own),
          s = new Set(a.masked || [])
        if (s.has(d.mask)) s.delete(d.mask)
        else s.add(d.mask)
        a.masked = [...s]
      })
    if (d.color) mutate((_, p) => (p.color = d.color))
    if (d.example !== undefined) {
      closeModal()
      setTool('select')
      load(example(+d.example), undefined, true, +d.example === 0 ? 38 : 0)
      mobile()
      $('#viewMode').value = 'iso'
    }
    if (d.part) addPart(d.part)
    if (d.export) {
      closeModal()
      await exportAs(d.export)
    }
    if (d.idea !== undefined) {
      $('#prompt').value = ideas[gen][+d.idea]
      closeModal()
      $('#prompt').focus()
    }
  } catch (e) {
    problem(e)
  }
})
$('#models').onchange = (e) => {
  storage('model', e.target.value)
  e.target.title = e.target.value
}
$('#phase').oninput = (e) => {
  run(false)
  angle = +e.target.value
  viewport.tick((angle * Math.PI) / 180, (candidate?.draft || pr).rpm)
  timeUI()
}
$('#rpm').onchange = (e) => {
  if (!e.target.value) {
    e.target.value = pr.rpm
    return
  }
  mutate((o) => (o.rpm = +e.target.value))
}
$('#viewMode').onchange = (e) => viewport.fit(e.target.value)
document.addEventListener('keydown', (e) => {
  if ($('#dialog').open) return
  const k = e.key.toLowerCase(),
    cmd = e.ctrlKey || e.metaKey
  if (e.key === 'Escape') {
    if (candidate) reviewResult(false)
    else if (token) token.abort()
    else {
      mobile()
      setTool('select')
      if (document.body.classList.contains('focus')) actions.focus()
    }
    return
  }
  if (cmd && k === 'enter' && !candidate && !token) {
    e.preventDefault()
    ask()
    return
  }
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) || candidate || token) return
  const a = cmd
    ? { s: 'save', z: e.shiftKey ? 'redo' : 'undo', y: 'redo', d: 'duplicate', o: 'open' }[k]
    : { ' ': 'play', f: 'fit', g: 'grid', delete: 'delete' }[k]
  if (a) {
    e.preventDefault()
    if ((a === 'duplicate' || a === 'delete') && !chosen()) return
    actions[a]()
    return
  }
  if (!cmd && ['q', 'w', 'e', 'm'].includes(k)) {
    e.preventDefault()
    setTool({ q: 'select', w: 'translate', e: 'rotate', m: 'measure' }[k])
  }
})
function frame(now) {
  if (playing) {
    const current = candidate?.draft || pr
    angle += clamp((now - lastStamp) / 1000, 0, 0.25) * current.rpm * 6
    viewport.tick((angle * Math.PI) / 180, current.rpm)
    timeUI()
  }
  lastStamp = now
  viewport.draw()
  requestAnimationFrame(frame)
}
try {
  viewport = makeViewport($('#viewport'), {
    transform: onTransform,
    measure: measureInfo,
    step: (v) => ($('#spacing').textContent = round(v) + ' mm / 格'),
    select: choose,
    hold: () => run(false),
  })
  viewport.replace(pr, (angle * Math.PI) / 180, true)
  refreshUI()
  requestAnimationFrame(frame)
  $('#viewport canvas').addEventListener('pointermove', (e) => {
    if (e.buttons === 1 && tool === 'select') $('#viewMode').value = 'same'
  })
  if (served) refresh()
  else {
    $('#models').innerHTML = opt('', '独立版 · 手动建模')
    $('#models').disabled = true
    thisButton('refresh').title = '独立版说明'
    thisButton('refresh').innerHTML = ic('info')
    thisButton('refresh').dataset.act = 'config'
    $('#generate').innerHTML = ic('wand') + '获取建模指令'
  }
} catch (e) {
  console.error(e)
  $('#viewport').innerHTML =
    '<div class="empty">3D 视图启动失败。请使用支持 WebGL 的桌面版 Edge 或 Chrome，并检查硬件加速。<br>' +
    esc(e.message) +
    '</div>'
}
