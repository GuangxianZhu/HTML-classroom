// 「拆」里混动用的精细台架：飞度动力总成拆解的模型（models/pt_fit.js，由 pack_fit.mjs 收拾好），不装进车里，单独摆着看。
// 和 stage.js 共用一块画布、一个渲染器；对外的名字（take / takeParts / setTake / focus / pick / update）和 stage.js 一样，main.js 换着用。
// 模型自己的坐标：x 向车左、y 向车尾、z 向上（mm）；three 里 = (x, z, -y) 米。
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180, MM = .001;
const V = (x, y, z) => new THREE.Vector3(x, z, -y);              // 方向或米
const M = (p) => V(p[0], p[1], p[2]).multiplyScalar(MM);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, wrap = (a, n) => ((a % n) + n) % n;
/** 齿数：官方速比 2.454 / 0.805 / 3.423 凑的；发电机那一对 60 : 30 = 2.0，和能量模型 sim.js 的 Gg 是同一个数（自检会查） */
export const FIT_TEETH = { gen: [60, 30], motor: [22, 54], direct: [41, 33], final: [26, 89] };
const Z = FIT_TEETH, GEN = Z.gen[0] / Z.gen[1], DRV = Z.motor[1] / Z.motor[0], DIR = Z.direct[1] / Z.direct[0], AXLE = Z.final[1] / Z.final[0];

/** 看哪一块：[名字, 包含哪几个总成, 从哪边看] */
export const FIT_VIEWS = {
  core: ['总成', 'ice tim air mg1 mg2 gear lock diff case pcu', [.56, -1, .38]],
  ice: ['发动机', 'ice tim air', [-.39, -1, .24]],
  timing: ['正时', 'tim', [-1, -.27, .19]],
  dual: ['双电机', 'mg1 mg2', [1, -.95, .42]],
  gear: ['齿轮', 'gear lock diff case', [1, -.32, -.44]],
  lock: ['离合器', 'lock', [.52, -1, .2]],
  diff: ['差速器', 'diff', [.72, -1, .39]],
  pcu: ['PCU', 'pcu', [.46, -.69, .92]],
  ipu: ['电池', 'ipu', [.44, -.76, .92]],
  wheel: ['前桥', 'diff axle wheel', [.56, -1, .43]],
  layout: ['全系统', 'ice tim air mg1 mg2 gear lock diff case pcu ipu hv axle wheel', [1.35, -.42, 1.24]],
};
/** 从零件跳过来时先切到哪一块 */
export const PART_VIEW = { eng_block: 'ice', eng_head: 'ice', valvetrain: 'ice', piston: 'ice', crank: 'ice', intake: 'ice', exhaust: 'ice', clutch: 'lock', edrive: 'gear', input: 'gear', counter: 'gear', diff: 'diff',
  gen_rotor: 'dual', gen_stator: 'dual', mot_rotor: 'dual', mot_stator: 'dual', bearing: 'gear', case: 'core', pcu: 'pcu', ipu: 'ipu', hv: 'layout', halfshaft: 'wheel', wheel: 'wheel' };
const ORDER = ['clutch', 'mot_rotor', 'mot_stator', 'gen_rotor', 'gen_stator', 'pcu', 'input', 'edrive', 'counter', 'diff', 'piston', 'crank', 'valvetrain', 'eng_head', 'eng_block', 'intake', 'exhaust', 'bearing', 'case', 'halfshaft', 'wheel', 'hv', 'ipu'];
/** 和 spec_ehev.json 里说法不一样的件（那边写的是装在三厢车里的样子）。没写的用那边的 */
const TEXT = {
  clutch: ['直连离合器', '整套系统里唯一的离合器：四片摩擦片和四片钢片交替叠着。红色压盘一推，片子压紧，发动机就和车轮连上了；松开就各转各的。选「直驱」看它压紧。这里把它画在中间轴上，「学」和装车版画在输入轴上，都是示意；传力的先后和速比一样。'],
  edrive: ['直驱齿轮', '一对固定速比的齿轮，33 ÷ 41 ≈ 0.805，发动机转得比中间轴还慢一点，所以只适合高速。大的装在发动机输入轴上，小的空套在中间轴上，离合器压紧以后才带着中间轴走。'],
  input: ['输入轴、减振盘和发电机大齿轮', '永远和发动机一样快。圆盘里的一圈弹簧把发动机一下一下的冲击缓成平稳的转动；金色大齿轮 60 齿，带着发电机转。'],
  counter: ['中间轴', '两条路在这里汇合：驱动电机经大齿轮（54 齿）过来，发动机经离合器过来；轴另一头的小齿轮去带差速器的大齿圈。'],
  crank: ['曲轴和皮带轮', '活塞上下动，曲轴把它变成转动，像脚踩自行车的曲柄。扇形的大块是配重，抵消活塞来回甩的力。混动车没有起动机，起动发动机靠发电机反过来拖。'],
  piston: ['活塞和连杆', '活塞在气缸里上下跑，连杆把它和曲轴连起来。1、4 缸同上同下，2、3 缸正好相反。活塞上面的颜色是四个冲程：蓝进气、紫压缩、橙做功、灰排气。'],
  gen_rotor: ['发电机转子和长轴', '细长的轴一头是 30 齿的小齿轮，被发动机的 60 齿大齿轮带着，转得正好是发动机的两倍；它穿过驱动电机的空心轴，另一头是转子。转子里埋着永磁体（红蓝两色表示南北极），一转，定子线圈里就发出电。'],
  ipu: ['动力电池', '48 个锂电芯分成 4 组串起来，约 173 V，容量只有 1 度电左右。旁边是监控电路和冷却风扇。它不负责跑长途，只当缓冲：刹车时存进来，起步和加速时放出去。飞度把它放在后备箱地板下面。'],
  pcu: ['PCU（电力控制单元）', '电的总调度。最上面是控制板，下面依次是电容和电抗器、三相铜排、功率模块、水冷底座。电池给的是直流，电机要三相交流，PCU 负责来回变，还把电池的一百多伏升到几百伏。'],
  wheel: ['前轮和制动', '前轮是驱动轮。里面是带通风孔的制动盘和卡钳。松油门时先靠电机减速，踩得重才轮到它们。'],
  bearing: ['轴承和旋变', '轴承让轴架在壳体上转，摩擦很小。电机轴尾上的蓝色小圈是旋转变压器，告诉 PCU 转子现在转到了哪个角度。'],
};
const NOTE_COL = { fuel: '#ffb05a', elec: '#5edafb', dc: '#ffe279', regen: '#69ebb6' };
/** 动力走的路：[哪些工况, 哪几块里画, 颜色, 经过的点, 箭头数, 粗细] */
const PATHS = (() => {
  const gear = [[146, -280, 333], [146, -236, 320], [146, -142, 289], [13, -142, 289], [13, 0, 301]];
  const wheel = [[672, 0, 301], [308, 0, 301], [13, 0, 301], [-347, 0, 301], [-670, 0, 301]];
  const eng = [[-365, -190, 425], [0, -190, 425], [43, -190, 425], [43, -280, 333], [126, -280, 333], [333, -280, 333]];
  const gen = [[333, -280, 333], [333, -280, 480], [333, -280, 551], [268, -280, 570]];
  const drive = [[229, -278, 570], [229, -278, 475], [229, -280, 333], [146, -280, 333]];
  const direct = [[-365, -190, 425], [0, -190, 425], [70, -190, 425], [70, -142, 289], [118, -142, 289], [13, -142, 289], [13, 0, 301]];
  const hv = [[-236, 2630, 354], [-236, 2370, 347], [-236, 1940, 202], [-236, 612, 200], [-215, 355, 208], [113, 184, 241], [196, 87, 425], [196, -61, 533], [199, -195, 539]];
  const rev = (p) => [...p].reverse(), C = NOTE_COL, L = [
    ['hyb boost', 'core layout', C.fuel, eng, 6], ['hyb boost', 'gear', C.fuel, eng.slice(1), 4], ['hyb boost', 'core layout', C.dc, gen, 3],
    ['ev hyb boost', 'core layout', C.elec, drive, 3], ['ev hyb boost', 'core layout gear', C.elec, gear, 5],
    ['direct', 'core layout', C.fuel, direct, 7], ['direct', 'gear', C.fuel, direct.slice(1), 4], ['direct', 'lock', C.fuel, [[77, -142, 289], [132, -142, 289]], 3, .9],
    ['ev boost', 'layout', C.dc, hv, 10, 5.4], ['regen', 'layout', C.regen, rev(hv), 11, 5.4],
    ['regen', 'core layout gear', C.regen, rev(gear), 5], ['regen', 'core layout', C.regen, rev(drive), 3],
    ['hyb boost', 'dual', C.fuel, [[380, -280, 333], [325, -280, 333], [325, -280, 460]], 2, 1.9], ['ev hyb boost', 'dual', C.elec, [[228, -280, 475], [228, -280, 333], [178, -280, 333]], 2, 1.9],
    ['regen', 'dual', C.regen, [[178, -280, 333], [228, -280, 333], [228, -280, 475]], 2, 1.9], ['hyb boost direct', 'ice', C.fuel, eng.slice(0, 2), 4]];
  for (const p of [wheel.slice(2), rev(wheel.slice(0, 3))]) L.push(['ev hyb boost', 'layout wheel', C.elec, p, 4, 4.2], ['direct', 'layout wheel', C.fuel, p, 4, 4.2], ['regen', 'layout wheel', C.regen, rev(p), 4, 4.2]);
  return L;
})();
const EXPOSURE = 1.13, STROKE = [0x5ccaff, 0xab86ed, 0xff641d, 0xaebdce];

export class FitStage {
  /** specE = spec_ehev.json，零件说明从那里来 */
  constructor(canvas, specE) {
    Object.assign(this, { canvas, specE, active: false, view: 'core', cond: { id: 'hyb', n: 0, wheel: 0, clutch: false }, items: [], byName: new Map(), tween: null, lock: 0, moving: true });
    this.take = { t: 0, target: 0, sel: '', only: false, cover: false };
    this.ang = { e: .71, t: .12, fan: 0, flow: 0 };
  }
  init(root, renderer) {
    this.renderer = renderer; this.chain = root.userData.chain;
    const scene = this.scene = new THREE.Scene(), cam = this.camera = new THREE.PerspectiveCamera(33, 1, .01, 40);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), .034).texture; pm.dispose(); scene.environmentIntensity = .85;
    scene.add(new THREE.HemisphereLight(0xdef4ff, 0x70869c, 1.0));
    for (const [x, y, z, c, k] of [[-1.7, -2, 3, 0xfff5e3, 2.0], [2.7, -1.65, 1.4, 0xcbe9ff, 1.4], [-1.6, 2.4, 1.8, 0xacd7ff, 2.0]]) { const l = new THREE.DirectionalLight(c, k); l.position.copy(V(x, y, z)); scene.add(l); }
    const ctl = this.controls = new OrbitControls(cam, this.canvas);
    Object.assign(ctl, { enableDamping: true, dampingFactor: .1, minDistance: .06, maxDistance: 12, enabled: false });
    ctl.addEventListener('start', () => { this.tween = null; });
    this.root = root; scene.add(root);
    for (const n of root.children) {
      const d = n.userData; if (!d.part) continue;
      const it = { node: n, name: n.name, ...d, sep: M(d.sep), base: M(d.base), meshes: [] };
      n.traverse((o) => {
        if (!o.isMesh) return;
        if (d.cover === 3) { o.material = new THREE.MeshBasicMaterial({ transparent: true, opacity: .33, depthWrite: false, side: THREE.DoubleSide }); o.renderOrder = 2; }
        o.userData.solid = o.material; o.userData.item = it; it.meshes.push(o);
      });
      this.items.push(it); this.byName.set(it.name, it);
    }
    this.flows = PATHS.map(([when, where, color, pts, count, r0 = 2.3]) => {
      const r = r0 * 1.5;
      const curve = new THREE.CatmullRomCurve3(pts.map(M)), g = new THREE.Group();
      const m = (o) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthTest: false, depthWrite: false });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, r * .00055, 5), m(.6)); tube.renderOrder = 5; g.add(tube);
      const cone = new THREE.ConeGeometry(r * .0027, r * .007, 9), am = m(1), arrows = [];
      for (let i = 0; i < count; i++) { const a = new THREE.Mesh(cone, am); a.renderOrder = 6; g.add(a); arrows.push(a); }
      g.visible = false; scene.add(g);
      return { g, curve, arrows, when: when.split(' '), where: where.split(' ') };
    });
    this._apply(); this._pose();
  }
  setActive(on) {
    this.active = on; this.controls.enabled = on;
    if (on) { this.renderer.toneMappingExposure = EXPOSURE; this.resize(); }
  }
  resize() {
    if (!this.active) return;
    const w = this.canvas.clientWidth || 2, h = this.canvas.clientHeight || 2;
    this.aspect = w / h; this.renderer.setSize(w, h, false); this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix();
  }

  /** 零件清单，格式和 take.js 的 partList 一样 */
  takeParts() {
    return ORDER.map((id) => {
      const g = this.specE.groups[id] || {}, t = TEXT[id];
      return { id, cn: t ? t[0] : g.cn, desc: t ? t[1] : g.desc, names: this.items.filter((i) => i.part === id).map((i) => i.name) };
    }).filter((p) => p.names.length);
  }
  /** 现在这一块里看得到哪几组零件 */
  partsInView() { const u = this._units(); return new Set(this.items.filter((i) => u.has(i.unit)).map((i) => i.part)); }
  _units() { return new Set(FIT_VIEWS[this.view][1].split(' ')); }
  _takeView() { return this.view; }
  setView(id, fly = true) { this.view = id; this.take.only = false; this._apply(); this.fit(true, fly ? .7 : 0); }
  setTake(o, fly = false) { Object.assign(this.take, o); this._apply(); if (fly) this.fit(false, .6); }
  focus(id) { this.fit(false, .7, id); }
  /** 工况：{ id, n 发动机 rpm, wheel 车轮 rpm, clutch 离合器压没压紧 }。数字由 main.js 用「学」那套能量模型算好给进来 */
  setCond(c) { this.cond = c; }

  _apply() {
    const T = this.take, u = this._units();
    for (const it of this.items) {
      const inView = u.has(it.unit) || (this.view === 'dual' && /^(发电机长轴|驱动电机空心轴)/.test(it.cn));
      let on = inView && (it.cover !== 1 || T.cover) && (it.cover !== 3 || !T.cover);
      if (T.sel === 'case' && it.part === 'case' && inView) on = true;            // 平时不画外壳，点名要看它时画出来
      if (T.only && T.sel) on = it.part === T.sel;
      it.show = on; it.node.visible = on;
    }
    const mixed = this.items.some((i) => i.show && i.part !== T.sel);              // 画面里全是它，就不用再上色了
    for (const it of this.items) {
      const hl = mixed && T.sel && !T.only && it.part === T.sel && it.cover !== 3;
      for (const o of it.meshes) o.material = hl ? this._hl(o.userData.solid) : o.userData.solid;
    }
  }
  _hl(m) {
    const c = this._hlMap || (this._hlMap = new Map());
    if (!c.has(m)) { const k = m.clone(); k.emissive.set('#ff9a1e'); k.emissiveIntensity = .24; c.set(m, k); }
    return c.get(m);
  }
  _shift(it, f) { return it.cover === 1 ? Math.min(1, f * 1.7) : f; }

  /** 按现在的转角把每个会动的件摆好，再加上拆开的位移 */
  _pose() {
    const { e, t, fan } = this.ang, ctr = -t * AXLE, free = -e / DIR, lock = this.lock, f = this.take.t;
    const A = { eng: e, gen: -e * GEN, cam: e / 2, drv: -ctr * DRV, ctr, out: t, free, fan, pressure: ctr };
    for (const it of this.items) {
      if (!it.show) continue;
      const k = it.k, n = it.node, p = n.position.copy(it.base);
      if (k) {
        let r = 0, sc = 1;
        if (k in A) { r = A[k]; if (k === 'pressure') p.x -= lock * .0062; }
        else if (k.startsWith('plate')) { const i = +k.slice(5); r = i % 2 ? ctr : free; p.x -= i * .00082 * lock; }
        else if (k.startsWith('ln')) {
          const ch = this.chain, a = wrap(+k.slice(2) + e * 17 / TAU, ch.length), i = Math.floor(a), j = (i + 1) % ch.length;
          p.z = -mix(ch[i][0], ch[j][0], a - i) * MM; p.y = mix(ch[i][1], ch[j][1], a - i) * MM;
        } else {
          // 曲柄 44.7、连杆 135；四个缸的先后 1-3-4-2
          const i = +k[3], a = e - [0, 3 * Math.PI, Math.PI, TAU][i], o = 44.7 * Math.sin(a), h = 44.7 * Math.cos(a), len = Math.sqrt(135 * 135 - o * o), deg = wrap(a / RAD, 720);
          if (k.startsWith('pis')) p.y += (h + len) * MM;
          else if (k.startsWith('rod')) { p.z += o * MM; p.y += h * MM; r = -Math.asin(o / 135); }
          else if (k.startsWith('gas')) {
            sc = Math.max(.01, (181 - h - len) / 32);
            const m = it.meshes[0].material, s = Math.floor(deg / 180);
            m.color.set(STROKE[s]); m.opacity = this.cond.n ? (s === 2 ? .75 - (deg - 360) / 350 : .28) : .03;
          } else {
            const ex = +k[4], q = deg - (ex ? 500 : 0), w = ex ? 219 : 236, lift = q > 0 && q < w ? 8.2 * Math.sin(Math.PI * q / w) ** 2 : 0;
            if (k.startsWith('val')) { p.y -= lift * MM; p.z -= (ex ? 1 : -1) * lift * .000465; } else sc = 1 - lift / 21;
          }
        }
        n.rotation.x = r; n.scale.y = sc;
      }
      if (f > 1e-4) p.addScaledVector(it.sep, this._shift(it, f));
    }
  }

  /** 把看得见的件（或某一组）放进画面。reset = 用这一块预设的方向；按“拆开到位以后”的位置算远近 */
  fit(reset, dur = .6, part = '') {
    const box = new THREE.Box3(), b = new THREE.Box3(), pts = [], f = this.take.target;
    this._pose(); this.root.updateMatrixWorld(true);
    for (const it of this.items) {
      if (!it.show || it.cover === 3 || (part && it.part !== part)) continue;
      const d = this._shift(it, f) - this._shift(it, this.take.t);
      for (const o of it.meshes) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).translate(it.sep.clone().multiplyScalar(d)); box.union(b);
        for (let j = 0; j < 8; j++) pts.push(new THREE.Vector3(j & 1 ? b.min.x : b.max.x, j & 2 ? b.min.y : b.max.y, j & 4 ? b.min.z : b.max.z));
      }
    }
    if (!pts.length) return;
    const dir = reset ? V(...FIT_VIEWS[this.view][2]) : this.camera.position.clone().sub(this.controls.target); dir.normalize();
    const c = box.getCenter(new THREE.Vector3()), right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);
    const hf = Math.tan(this.camera.fov * RAD / 2), wf = hf * this.camera.aspect, padW = .9, bar = Math.min(.2, 52 / (this.canvas.clientHeight || 600)), padH = .92 - bar;      // 顶上那排按钮占掉的高度让出来
    let dist = .05; const q = new THREE.Vector3();
    for (let k = 0; k < 4; k++) {
      dist = .05;
      for (const p of pts) { q.copy(p).sub(c); dist = Math.max(dist, q.dot(dir) + Math.max(Math.abs(q.dot(right)) / (wf * padW), Math.abs(q.dot(up)) / (hf * padH))); }
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { q.copy(p).sub(c); const l = dist - q.dot(dir), x = q.dot(right) / (l * wf), y = q.dot(up) / (l * hf); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      c.addScaledVector(right, (x0 + x1) / 2 * wf * dist).addScaledVector(up, ((y0 + y1) / 2 + bar * .8) * hf * dist);
    }
    const pos = c.clone().addScaledVector(dir, dist * (part ? 1.5 : 1));
    if (!dur) { this.tween = null; this.camera.position.copy(pos); this.controls.target.copy(c); this.controls.update(); } else this.tween = { t: 0, dur, p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos, t1: c };
  }
  pick(x, y) {
    const r = this.canvas.getBoundingClientRect(), ray = this._ray || (this._ray = new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.camera);
    const hit = ray.intersectObjects(this.items.filter((i) => i.show && i.cover !== 3).flatMap((i) => i.meshes), false)[0];
    return hit ? hit.object.userData.item.name : '';
  }

  /** slow = 零件动作放慢多少倍 */
  update(dt, slow = 60) {
    const a = this.ang, c = this.cond, T = this.take, k = this.moving ? dt / slow : 0;
    a.e += c.n * TAU / 60 * k; a.t += (c.clutch ? c.n / (AXLE * DIR) : c.wheel) * TAU / 60 * k; if (this.moving && c.id !== 'idle') { a.fan += dt * 2.7; a.flow += dt; }
    this.lock = clamp(this.lock + (c.clutch ? 3 : -3) * dt, 0, 1);
    T.t += clamp(T.target - T.t, -dt * .9, dt * .9);
    this._pose();
    const show = T.t < .01 && !(T.only && T.sel) && !T.cover;
    for (const f of this.flows) {
      f.g.visible = show && f.when.includes(c.id) && f.where.includes(this.view);
      if (f.g.visible) f.arrows.forEach((m, i) => { const x = wrap((i + a.flow * 1.3) / f.arrows.length, 1); f.curve.getPointAt(x, m.position); m.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, f.curve.getTangentAt(x, new THREE.Vector3())); });
    }
    if (this.tween) {
      const w = this.tween; w.t += dt; const x = clamp(w.t / w.dur, 0, 1), s = x * x * (3 - 2 * x);
      this.camera.position.lerpVectors(w.p0, w.p1, s); this.controls.target.lerpVectors(w.t0, w.t1, s); if (x >= 1) this.tween = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
