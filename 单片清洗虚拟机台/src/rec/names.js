// 编号换成人看得懂的名字，都从湿洗的 JSON 里读。raw 见 rec-spec.mjs
export function names(raw) {
  const { N: M, AL, S, B, R, IO } = raw, cls = Object.fromEntries(Object.keys(AL).map((k) => { const e = S.events.find((x) => x.alm === k); return [k, e ? (Object.values(e.act).includes('cut') ? 'cut' : Object.values(e.act).includes('wet') ? 'wet' : 'go') : 'go']; })), N = {
    base: M.base, u: M.units, cls, alm: Object.fromEntries(Object.entries(AL).map(([k, v]) => [k, v.name])), rk: { load: '等片子、夹紧', ...Object.fromEntries(R.steps.map((s) => [s.key, s.name])) }, pt: Object.fromEntries(IO.map((q) => [q.tag, q.name])), way: Object.fromEntries(Object.entries(B.ways).map(([k, v]) => [k, v.n])),
    ev: { ...Object.fromEntries(Object.entries(M.host.evs).map(([k, v], i) => [k, { id: 'EV-' + String(i + 1).padStart(2, '0'), n: v.n }])), alarm: { id: 'AL', n: '报警响了' }, clear: { id: 'AL', n: '报警清了' } }, st: { run: '在洗', stop: '停着', idle: '闲着' },
  };
  N.say = (m) => ({ placed: () => '', start: () => `第 ${m.w} 片，配方 ${m.rcp}`, step: () => `第 ${m.w} 片：${N.rk[m.rk]}`, done: () => `第 ${m.w} 片，${m.ok === 'ok' ? '正常' : '等人判定'}`, out: () => `第 ${m.w} 片`, halt: () => `第 ${m.stop} 次停机，${m.id} ${N.alm[m.id]}`, reset: () => `第 ${m.stop} 次停机，${m.who}`, go: () => `停了 ${Math.round(m.sec)} 秒，${N.way[m.way]}`, state: () => N.st[m.s], shot: () => `第 ${m.stop} 次停机`, alarm: () => `${m.id} ${N.alm[m.id]}${m.first ? '（第一条）' : ''}`, clear: () => `${m.id} ${N.alm[m.id]}` })[m.ev]();
  return N;
}
