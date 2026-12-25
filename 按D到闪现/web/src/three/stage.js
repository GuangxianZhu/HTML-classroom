// 舞台：渲染、镜头、标注、参数过渡。main.js 只用 go(i)、onFail。
import * as THREE from 'three';
import { V, clamp, lerp, smooth, sph, glow, canvas, makeEnv, fade } from './kit.js';
import { makeRoom } from './room.js';
import { makeCity } from './city.js';
import { makeDC } from './dc.js';
import { makeTour, SETS, DWELL, REST } from './tour.js';

export { DWELL };
export function mountStage(host) {
  const lite = /[?&]lite=1/.test(location.search), cv = document.createElement('canvas'); host.prepend(cv); const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !lite, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.localClippingEnabled = true;
  const env = makeEnv(renderer), room = makeRoom(renderer, env), city = makeCity(renderer), dc = makeDC(renderer, env), W = { room, city, dc }, T = makeTour(W), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = new THREE.PerspectiveCamera(36, 1.6, .01, 60), pos = V(0, 0, 0), look = V(0, 0, 0); let fov = 36;
  // 信号点：小亮球 + 光晕 + 拖尾
  const gt = canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,200,140,.6)'); q.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const dots = {}; for (const k of ['room', 'city', 'dc']) { const G = new THREE.Group(), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: '#ffa45c', transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })), c = new THREE.Mesh(sph(.5, 18, 12), glow('#fff2e2', 2, { depthTest: false, transparent: true })); s.scale.setScalar(5); s.renderOrder = 20; c.renderOrder = 21; G.add(s, c); const tail = [...Array(12)].map((_, i) => { const m = new THREE.Sprite(s.material.clone()); m.material.opacity = .5 * (1 - i / 12); m.renderOrder = 19; W[k].S.add(m); return m; }); W[k].S.add(G); dots[k] = { G, tail, hist: [] }; }
  const asks = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(sph(.0042, 14, 10), glow('#63b8ff', 2.4)); room.S.add(m); return m; });
  // 标注层
  const lay = document.createElement('div'); lay.className = 'lbls'; const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); lay.append(svg); host.append(lay); let els = []; const tagEl = document.createElement('div'); tagEl.className = 'lbl tagm'; lay.append(tagEl);
  const veil = document.createElement('div'); veil.className = 'veil'; host.append(veil);
  let cur = -1, sh = 0, t0 = 0, now = 0, fly = null, open = true, yaw = 0, pit = 0, zoom = 1, ty = 0, tp = 0, tz = 1, pr = Math.min(devicePixelRatio || 1, 2), W0 = 0, H0 = 0, pend = null; const par = { ...REST };
  const buildLabels = () => { els.forEach(e => { e.d.remove(); e.l.remove(); e.c.remove(); }); els = T[cur].labels.map(L => { const d = document.createElement('div'); d.className = 'lbl' + (L.hot ? ' hot' : '') + (L.minor ? ' minor' : ''); if (typeof L.t === 'string') d.textContent = L.t; const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 3); svg.append(l, c); lay.append(d); return { L, d, l, c }; }); };
  const enter = (i, quick) => { const old = cur; cur = i; t0 = now; ty = tp = 0; tz = 1; const [p, l, f] = T[i].cam; if (quick || old < 0) { pos.copy(p); look.copy(l); fov = f; fly = null; yaw = pit = 0; zoom = 1; } else fly = { p: pos.clone(), l: look.clone(), f: fov, t: now, d: calm ? .01 : 1.5 }; for (const k in dots) dots[k].hist.length = 0; buildLabels(); };
  function go(i) { if (i === cur && !pend) return; if (cur < 0) return enter(i, true); if (SETS[i] === SETS[pend ? pend.i : cur] && Math.abs(i - cur) < 4 && !pend) return enter(i); pend = { i, t: now }; veil.classList.add('on'); }
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (w === W0 && h === H0) return; W0 = w; H0 = h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); };
  const tmp = V(0, 0, 0), off = V(0, 0, 0), sp = new THREE.Spherical();
  function draw(dt, snap) {
    if (pend && now - pend.t > .28) { const i = pend.i; pend = null; enter(i, true); veil.classList.remove('on'); snap = true; }
    size(); const st = T[cur], set = SETS[cur], t = Math.max(0, now - t0 - (fly ? fly.d * .55 : .25)), r = st.tick(t), k = snap ? 1 : 1 - Math.exp(-dt * 5.5);
    const goal = { ...REST, ...st.par }; if (!open) for (const q of ['kb', 'glass', 'cooler', 'shroud', 'rear', 'lid', 'mon', 'zoom']) goal[q] = REST[q]; for (const q in par) par[q] = lerp(par[q], goal[q], k);
    if (fly) { const u = clamp((now - fly.t) / fly.d), e = smooth(u); pos.lerpVectors(fly.p, st.cam[0], e); pos.y += Math.sin(e * Math.PI) * fly.p.distanceTo(st.cam[0]) * .08; look.lerpVectors(fly.l, st.cam[1], e); fov = lerp(fly.f, st.cam[2], e); if (u >= 1) fly = null; }
    yaw = lerp(yaw, ty, snap ? 1 : 1 - Math.exp(-dt * 10)); pit = lerp(pit, tp, snap ? 1 : 1 - Math.exp(-dt * 10)); zoom = lerp(zoom, tz, snap ? 1 : 1 - Math.exp(-dt * 10));
    off.copy(pos).sub(look); sp.setFromVector3(off); const sway = calm || fly ? 0 : Math.sin((now - t0) * .35) * .035; sp.theta += yaw + sway; sp.phi = clamp(sp.phi + pit, .12, 1.52); const asp = W0 / Math.max(1, H0), wide = clamp(1.55 / asp, 1, 1.75); sp.radius *= zoom * lerp(1, wide, .62); cam.position.setFromSpherical(sp).add(look); cam.lookAt(look);
    if (set === 'room') { cam.position.z = Math.min(cam.position.z, 3); cam.position.x = clamp(cam.position.x, -2.3, 2.3); } if (set === 'dc') cam.position.x = clamp(cam.position.x, -.62, .62);
    cam.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * lerp(1, wide, .38)) * 180 / Math.PI; cam.aspect = asp; const D = cam.position.distanceTo(look); cam.near = Math.max(.002, D * .06); cam.far = set === 'room' ? Math.max(6, D * 9) : set === 'city' ? 60 : 16; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // 各套模型
    if (set === 'room') {
      room.frame(now, dt); room.kb.set({ open: par.kb, ...(cur === 0 ? r.kb : {}) }); const pc = room.pc; fade(pc.glass, par.glass); fade(pc.cooler, par.cooler); fade(pc.shroud, par.shroud); fade(pc.rear, par.rear); fade(room.rt.lid, par.lid); room.inner.intensity = par.inner * .16;
      room.mon.set({ open: par.mon, zoom: par.zoom, y: cur === 11 ? r.y : 0, line: r.line || 0 }); pc.loop.visible = par.loop > .02; pc.loop.scale.setScalar(Math.max(.01, par.loop)); if (r.hand !== undefined) pc.handG.rotation.z = r.hand;
      const ck = cur === 4 ? (r.cardK || 0) : 0; room.card.visible = ck > .01; room.card.scale.setScalar(Math.max(.01, ck)); room.card.position.set(.36, 1.03 + Math.sin(now * 1.6) * .002, -.62); room.card.lookAt(tmp.copy(cam.position).lerp(room.card.position.clone().add(V(0, 0, 1)), .5));
      room.env4.visible = cur === 5 && r.envS > .02; if (room.env4.visible) { room.env4.position.copy(r.envP); room.env4.scale.setScalar(r.envS); room.env4.rotation.y = -Math.PI / 2 + .35; room.shells.forEach((s, i) => { const on = i < r.envN; s.userData.k = lerp(s.userData.k || 0, on ? 1 : 0, snap ? 1 : 1 - Math.exp(-dt * 8)); s.visible = s.userData.k > .03; s.scale.setScalar(Math.max(.01, s.userData.k)); }); }
      room.Q.visible = par.queue > .03; if (room.Q.visible) room.qm.forEach((m, i) => { const s = (cur === 10 ? r.shift : 0), x = [92, -12, -116][i]; m.position.copy(room.pp(x - s * 104, 336, 130)); m.scale.setScalar(par.queue * (i === 2 ? 1 - s * .98 : 1)); m.userData.u.f.value = i === 0 ? (r.fill ?? 0) : 1; });
      asks.forEach((a, i) => { a.visible = !!r.asks; if (r.asks) a.position.copy(r.asks[i]); });
    }
    if (set === 'city') { city.fb.visible = cur === 7; city.arcs.visible = cur === 9; if (cur === 7) city.fiber(now); if (r.cast !== undefined) r.dot = city.cast(r.cast); }
    if (set === 'dc') { dc.set(...r.dc); dc.blink(now); }
    // 信号点
    const d = dots[set], sz = D * (r.small ? .013 : r.big ? .0095 : .011), show = r.dot && !(fly && now - fly.t < .4); d.G.visible = !!show; if (show) { d.G.position.copy(r.dot); d.G.scale.setScalar(sz * (1 + .12 * Math.sin(now * 7))); d.hist.unshift(r.dot.clone()); if (d.hist.length > 13) d.hist.length = 13; } else d.hist.length = 0; d.tail.forEach((m, i) => { const h = d.hist[i + 1]; m.visible = !!h && h.distanceTo(d.hist[0]) > sz * .3; if (h) { m.position.copy(h); m.scale.setScalar(sz * 3 * (1 - i / 14)); } });
    if (snap || fly || ++sh % 3 === 0) renderer.shadowMap.needsUpdate = true; renderer.render(W[set].S, cam);
    // 标注
    const a = clamp((now - t0 - (fly || !snap ? .7 : 0)) / .4), s = W0 < 620 ? .55 : 1; lay.style.opacity = snap ? 1 : a;
    const place = (el, p, dx, dy, line, c) => { tmp.copy(p).project(cam); const x = (tmp.x + 1) / 2 * W0, y = (1 - tmp.y) / 2 * H0, vis = tmp.z < 1 && x > -20 && x < W0 + 20 && y > -20 && y < H0 + 20; el.style.visibility = vis ? '' : 'hidden'; if (line) { line.style.visibility = c.style.visibility = vis ? '' : 'hidden'; } if (!vis) return; const w = el.offsetWidth / 2 + 6, h = el.offsetHeight / 2 + 6, X = clamp(x + dx * s, w, W0 - w), Y = clamp(y + dy * s, h, H0 - h); el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-50%)`; if (line) { line.setAttribute('x1', x); line.setAttribute('y1', y); line.setAttribute('x2', X); line.setAttribute('y2', Y); c.setAttribute('cx', x); c.setAttribute('cy', y); } };
    for (const e of els) { if (typeof e.L.t === 'function') { const q = e.L.t(t); if (e.d.textContent !== q) e.d.textContent = q; } place(e.d, e.L.p, e.L.dx, e.L.dy, e.l, e.c); }
    tagEl.style.display = r.tag && show ? '' : 'none'; if (r.tag && show) { tagEl.textContent = r.tag; place(tagEl, r.dot, 0, -30); }
  }
  // 拖动转、按钮缩放；竖着划还是翻页
  let drag = null; cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, ty, tp]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (!drag) return; ty = clamp(drag[2] - (e.clientX - drag[0]) * .006, -1.1, 1.1); if (e.pointerType === 'mouse') tp = clamp(drag[3] - (e.clientY - drag[1]) * .005, -.9, .7); }); for (const q of ['pointerup', 'pointercancel']) cv.addEventListener(q, () => { drag = null; }); cv.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); tz = clamp(tz * Math.exp(e.deltaY * .004), .45, 1.7); }, { passive: false });
  let seen = true, last = 0, slow = 0, n = 0, manual = /[?&]still=1/.test(location.search); new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(host);
  const loop = ms => { requestAnimationFrame(loop); if (manual || !seen || document.hidden) { last = ms; return; } const raw = (ms - last) / 1000, dt = Math.min(.05, raw); last = ms; now += Math.min(.1, raw); draw(dt); if (raw < .5) { slow += raw; if (++n === 45) { if (slow / n > .034 && pr > .8) { pr = Math.max(.75, pr * .8); W0 = 0; } slow = n = 0; } } };
  requestAnimationFrame(ms => { last = ms; loop(ms); });
  return { go, zoom(k) { tz = clamp(tz * k, .45, 1.7); }, home() { ty = tp = 0; tz = 1; }, toggle() { open = !open; return open; }, info: renderer.info, W, T,
    snap(i, t, y = 0, p = 0, z = 1) { manual = true; pend = null; veil.classList.remove('on'); enter(i, true); t0 = 0; ty = y; tp = p; tz = z; now = t + .25; draw(.04, true); return renderer.info.render.calls + ' / ' + renderer.info.render.triangles; }, resume() { manual = false; }, state: () => ({ cur, now, pend, pos: cam.position.toArray(), pr }) };
}
