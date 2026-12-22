// 各站共用的小部件
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

// 依据标签。k：公认 / 资料 / 估算 / 示意 / 推断
export const tag = (k) => `<span class="ev ev-${{ 公认: 'g', 资料: 's', 估算: 'e', 示意: 'm', 推断: 'i' }[k]}">${k}</span>`;
export const src = (t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
export const more = (title, html) => `<details class="more"><summary>${title}</summary><div>${html}</div></details>`;

export function quiz(host, { q, options, onDone }) {
  const box = el(`<div class="quiz"><p class="q">${q}</p><div class="opts"></div><button type="button" class="skip">不猜了，直接看</button><p class="fb" hidden></p></div>`), fb = $('.fb', box);
  let done = false; const finish = () => { if (!done) { done = true; onDone(); } $('.skip', box).hidden = true; };
  options.forEach((o) => {
    const b = el(`<button type="button">${o.t}</button>`);
    b.addEventListener('click', () => { $$('.opts button', box).forEach((x) => x.classList.remove('right', 'wrong')); b.classList.add(o.ok ? 'right' : 'wrong'); fb.hidden = false; fb.className = 'fb ' + (o.ok ? 'right' : 'wrong'); fb.innerHTML = `<b>${o.ok ? '猜对了。' : '再想想。'}</b>${o.why}`; finish(); });
    $('.opts', box).append(b);
  });
  $('.skip', box).addEventListener('click', () => { const i = options.findIndex((o) => o.ok); $$('.opts button', box)[i].classList.add('right'); fb.hidden = false; fb.className = 'fb right'; fb.innerHTML = `<b>答案在这里。</b>${options[i].why}`; finish(); });
  host.append(box); return box;
}
export function slider(host, { label, min, max, step = 1, value, show = (v) => v, onInput, marks }) {
  const box = el(`<label class="slider"><span class="row"><span>${label}</span><b class="val"></b></span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}">${marks ? `<span class="marks">${marks.map((m) => `<i>${m}</i>`).join('')}</span>` : ''}</label>`), inp = $('input', box);
  const paint = () => { $('.val', box).textContent = show(+inp.value); inp.style.setProperty('--p', `${(inp.value - min) / (max - min) * 100}%`); };
  inp.addEventListener('input', () => { paint(); onInput(+inp.value); }); paint(); host.append(box);
  return { get value() { return +inp.value; }, set(v) { inp.value = v; paint(); }, el: box };
}
export function seg(host, { label, options, value, onChange }) {
  const box = el(`<div class="seg">${label ? `<span class="lab">${label}</span>` : ''}<span class="btns"></span></div>`); let cur = value;
  const paint = () => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(cur))));
  options.forEach(([v, t]) => { const b = el(`<button type="button" data-v="${v}">${t}</button>`); b.addEventListener('click', () => { cur = v; paint(); onChange(v); }); $('.btns', box).append(b); });
  paint(); host.append(box); return { set(v) { cur = v; paint(); }, el: box };
}
export function button(host, text, fn, cls = '') { const b = el(`<button type="button" class="act ${cls}">${text}</button>`); b.addEventListener('click', () => fn(b)); host.append(b); return b; }
export function stats(host, items) {                                   // items: [[标题, 类名]]
  const box = el(`<div class="stats">${items.map(([k, c]) => `<div class="stat ${c || ''}"><span>${k}</span><b></b></div>`).join('')}</div>`); host.append(box);
  return (...v) => v.forEach((x, i) => { const s = box.children[i], b = s.lastChild; if (Array.isArray(x)) { b.textContent = x[0]; s.classList.toggle('bad', x[1] === 'bad'); s.classList.toggle('ok', x[1] === 'ok'); } else b.textContent = x; });
}
export const note = (host, html = '', cls = '') => { const p = el(`<p class="say ${cls}">${html}</p>`); host.append(p); return { set(h, c = '') { p.innerHTML = h; p.className = 'say ' + c; }, el: p }; };
