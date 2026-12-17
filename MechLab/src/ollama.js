import { kinds, compact, motions, materials, mergePlan } from './catalog.js'
export const served = location.hostname === '127.0.0.1' && location.protocol === 'http:'
const base = served ? '' : 'http://127.0.0.1:11434'
const num = { type: 'number' },
  str = { type: 'string' },
  bool = { type: 'boolean' }
const object = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const arr = (items, n, m = n) => ({ type: 'array', items, minItems: n, maxItems: m })
const xyz = arr(num, 3)
const enumOf = (o) => ({ type: 'string', enum: Object.keys(o) })
const dict = Object.fromEntries(
  Object.values(kinds).flatMap((k) => Object.keys(k.fields).map((key) => [key, num])),
)
export function schema(mode) {
  const part = object(
    {
      id: str,
      type: enumOf(kinds),
      name: str,
      parent: str,
      pos: xyz,
      rot: xyz,
      params: object(dict),
      points: arr(arr(num, 2, 3), 2, 96),
      color: str,
      material: enumOf(materials),
      opacity: num,
      motion: object({
        mode: enumOf(motions),
        axis: { type: 'string', enum: ['x', 'y', 'z'] },
        ratio: num,
        phase: num,
        amplitude: num,
        pivot: xyz,
      }),
      cut: bool,
      hidden: bool,
    },
    mode === 'edit' ? ['id'] : ['id', 'type'],
  )
  return object(
    {
      ...(mode === 'new' ? { title: str } : {}),
      ...(mode !== 'add' ? { rpm: num } : {}),
      parts: { type: 'array', items: part },
      ...(mode === 'edit' ? { remove: { type: 'array', items: str } } : {}),
    },
    ['parts'],
  )
}
const catalog = Object.entries(kinds)
  .map(
    ([id, k]) =>
      id +
      ' ' +
      k.label +
      ' ' +
      Object.entries(k.fields)
        .map(([key, f]) => key + '=' + f.d + '(' + f.title + ')')
        .join(' ') +
      ' ' +
      k.desc,
  )
  .join('\n')
const system =
  `你是一个参数化三维装配设计师。只返回一个精简的 JSON 对象，不写代码和解释。先想清每个零件的中心坐标，支撑面必须接触。长度用 mm，角度用度。右手系，+X向右，+Y向上，+Z朝前，旋转顺序XYZ。所有零件以中心为原点，除非另有说明。ID为不含空格的短英文串，显示名用中文。
格式 {"title":"名称","rpm":12,"parts":[{"id":"p1","type":"box","name":"底座","pos":[0,10,0],"params":{"w":200,"h":20,"d":140},"color":"#345166"},{"id":"p2","type":"cylinder","name":"立柱","pos":[0,90,0],"params":{"r":18,"h":140}}]}
只写需要的字段。尺寸在params内。pos和rot是相对parent的三维数组，parent是父级ID，缺省为空。用parent组成多关节父子结构。子件跟随父级的运动。圆柱沿Y，rot:[90,0,0]后沿Z，rot:[0,0,-90]后沿X。颜色为#RRGGBB。material选metal/paint/plastic/rubber/glass/wood，opacity为0.04到1。可用cut:true的圆柱或方块作刀具，用parent指定被切削的普通box、cylinder、tube、sphere、cone、profile或lathe，通孔刀具要穿透两端，刀具没有运动。points放在零件顶层。
motion可省略。例 {"mode":"spin","axis":"z","ratio":1}，或{"mode":"swing","axis":"x","amplitude":35,"pivot":[0,-50,0],"ratio":1,"phase":90}。mode为spin自转、slide往复直移、swing往复摆动或none固定，axis为x/y/z，pivot为零件局部支点，amplitude为单边振幅，ratio为主轴转速倍率，phase为起始相位。engine、train、belt、tank、suspension自带内部联动，只设ratio和phase，mode保持none。一个机构总成只需一个零件，无需重复造内部零件。如果没有现成类型，就用基本体、轮廓和父子关系组合近似，禁止发明类型或参数。除了用户明确要求，优先精简到2至16个零件，配色协调。
零件目录及params默认值：\n` + catalog
export function prompts(pr, sel, text, mode) {
  const modeText =
    mode === 'new'
      ? '生成全新的完整工程。'
      : mode === 'add'
        ? '只输出要新增的零件，必须用全新ID，不要重复已有零件。'
        : '只输出有变动的零件补丁。修改时沿用原ID，只给需变动的字段，params允许局部更新。例如 {"parts":[{"id":"p1","params":{"h":30}}]}。新增零件要新ID和type。只有用户明确要求删除时才用remove数组列出待删ID，子件会随父件删除。'
  const state =
    mode === 'new'
      ? ''
      : '\n当前选中的ID ' +
        (sel || '无') +
        '。已有工程 ' +
        JSON.stringify({ rpm: pr.rpm, parts: pr.parts.map(compact) })
  return [
    { role: 'system', content: system },
    { role: 'user', content: modeText + state + '\n需求：' + text },
  ]
}
export async function callAPI(path, signal, payload) {
  const headers = served ? { 'X-MechLab': '1' } : {}
  if (!served) throw Error('当前页面不连接本机服务。请启动 MechLab 桌面版，或使用手动复制功能。')
  if (payload) headers['Content-Type'] = 'application/json'
  let res
  try {
    res = await fetch(base + '/api/' + path, {
      signal,
      method: payload ? 'POST' : 'GET',
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
      cache: 'no-store',
      redirect: 'error',
    })
  } catch (e) {
    if (signal.aborted) throw e
    throw Error(
      served
        ? '启动器或 Ollama 没有响应，请检查本机服务。'
        : '独立文件无法直连时，请用 MechLab 启动器打开。',
    )
  }
  const t = await res.text()
  let d
  try {
    d = JSON.parse(t)
  } catch {
    throw Error(
      t.startsWith('<')
        ? '当前为离线编辑模式。启动桌面版即可连接 Ollama。'
        : t.slice(0, 220) || '本机服务没有返回内容',
    )
  }
  if (!res.ok || d.error) throw Error(d.error || 'Ollama 返回 ' + res.status)
  return d
}
export async function getModels() {
  const c = new AbortController(),
    tm = setTimeout(() => c.abort(), 5500)
  try {
    const d = await callAPI('tags', c.signal)
    return (d.models || [])
      .filter((m) => m.name && !m.remote_host && !m.remote_model && !/cloud|^ollama\.com\//i.test(m.name))
      .map((m) => m.name)
  } finally {
    clearTimeout(tm)
  }
}
export function decode(s) {
  if (typeof s !== 'string') throw Error('模型没有返回文字')
  const content = s.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
  const first = content.indexOf('{'),
    last = content.lastIndexOf('}')
  if (first < 0 || last <= first) throw Error('未收到完整的 JSON 对象')
  try {
    return JSON.parse(content.slice(first, last + 1))
  } catch {
    throw Error('JSON 不完整，请减少一次生成的零件数量')
  }
}
export async function generate({ pr, sel, text, mode, model, ctx, signal, status }) {
  const messages = prompts(pr, sel, text, mode)
  const payload = {
    model,
    messages,
    format: schema(mode),
    stream: false,
    think: false,
    options: { temperature: 0.1, num_ctx: ctx, num_predict: Math.min(ctx / 2, 8192) },
  }
  let repair = false,
    compat = false
  for (let i = 0; i < 5; i++) {
    signal.throwIfAborted()
    status(repair ? '正在修正参数' : compat ? '正在兼容模式下生成' : '本机生成中')
    let res
    try {
      res = await callAPI('chat', signal, payload)
    } catch (e) {
      if (signal.aborted) throw e
      if ('think' in payload && /think|reasoning/i.test(e.message)) {
        delete payload.think
        continue
      }
      if (!compat && /format|schema|grammar|unmarshal/i.test(e.message)) {
        payload.format = 'json'
        compat = true
        continue
      }
      throw e
    }
    if (res.done_reason === 'length')
      throw Error('输出已达长度上限。请分步追加零件，或在设置里增加上下文。')
    const raw = res.message?.content || '',
      warn = []
    try {
      const draft = mergePlan(pr, decode(raw), mode, warn)
      return { draft, warn, raw }
    } catch (e) {
      if (repair) throw Error('自动修正后仍有错误。' + e.message)
      repair = true
      messages.push(
        { role: 'assistant', content: raw.slice(0, 4800) },
        {
          role: 'user',
          content: '校验未通过：' + e.message + '。纠正后重新返回符合原任务要求的完整 JSON，不要解释。',
        },
      )
    }
  }
  throw Error('无法得到可用的参数，请缩短需求或换用其他模型。')
}
