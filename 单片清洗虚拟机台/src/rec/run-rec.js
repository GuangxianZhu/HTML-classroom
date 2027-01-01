// 跑一班：一台一直开着的虚拟机台（管理页那一台），旁边站一个照章办事的人。记录器只管抄
import { makeDesk } from '../man/run-man.js';
import { makeRecorder, halted } from './recorder.js';
// q = { n 几片, bad [{ w 第几片, rk 哪道工序, at 进去几秒, f 故障, take 人过多久来处理 }], dv [起点, 每片多几秒] }；rcp 是批准过的配方
export function makeShift(A, q, rcp, o = {}) {
  const P = A.P, dt = P.scan.v, drift = {}, D = makeDesk(A, { nojudge: !o.judge, keep: 0, drift }), Q = makeRecorder(P, o), who = '操作员 甲'; let w = 0, w0 = 0, tin = null, todo = null, plan = null, wait = 0, next = 'start', over = false, end = 0, tries = 0, quit = false;
  const say = (f) => { const r = f(); return r && r.ok; };
  const S = {
    D, Q, get over() { return over; }, get part() { return Math.min(1, (w - 1 + (D.st.step === 'done' ? 1 : .5)) / q.n); },
    step() {
      if (over) return S; const st = D.st, al = Object.keys(st.alm).length, stuck = al && halted(st), still = st.step === 'safe' || st.step === 'wait' || st.step === 'done';
      if (wait > 0) wait -= dt;
      else if (al && !quit && /start|swap|end/.test(next)) { next = 'fix'; wait = q.take ?? 60; }   // 换片子的时候也会响
      else if (next === 'start') { if (q.dv) drift.dv = +(q.dv[0] + q.dv[1] * (w - w0)).toFixed(3); if (D.plan().ok) { w++; D.start(rcp); plan = (q.bad || []).find((b) => b.w === w); tin = null; next = 'go'; } }
      else if (next === 'go') {
        if (plan) { const at = st.prep ? (st.chem === 'sc1' ? 'prep1' : 'prep2') : st.rk; if (at === plan.rk) { tin ??= D.t; if (D.t - tin >= plan.at - 1e-9) { D.inject(plan.f); todo = plan; plan = null; } } }
        if (stuck) { next = 'fix'; wait = todo?.take ?? q.take ?? 60; } else if (st.step === 'done') { wait = 2; next = 'swap'; }
      } else if (next === 'fix') { if (q.dv && !todo) { drift.dv = q.dv[0]; w0 = w; } D.fix(); todo = null; wait = 5; next = 'reset'; }
      else if (next === 'reset' && D.auto && !still && !halted(st)) { next = 'go'; }                                          // 起因好了，程序自己接着走：等这片走完再复位
      else if (next === 'reset') { if (D.busy && !still) { D.stop(); wait = 10; } else if (say(D.reset)) { next = 'again'; wait = 3; } else wait = 2; }
      else if (next === 'again' && al) { if (++tries > 2) { next = 'end'; end = 6; quit = true; } else { next = 'reset'; wait = 20; } }   // 刚复位又响：起因还没好。试三次还不行，这一班就到这里（罐太热，要慢慢凉）
      else if (next === 'again') { const p = D.plan(); if (p.ok && p.way !== 'fresh') { D.start(rcp); next = 'go'; tries = 0; } else next = 'swap'; }
      else if (next === 'swap') { if (w >= q.n) { next = 'end'; end = 6; } else if (D.auto || D.hand.atHome(D.I)) { if (say(D.swap)) { next = 'start'; wait = 1; } else { D.toHand(); D.home(); wait = 12; next = 'auto'; } } else { D.toHand(); D.home(); wait = 12; next = 'auto'; } }
      else if (next === 'auto') { D.toAuto(); next = 'swap'; }
      else if (next === 'end') { end -= dt; if (end <= 0) over = true; }
      D.step(); Q.see(D, who); if (D.t > (o.max || 7200)) throw new Error('这一班两小时还没完：' + next + ' ' + D.st.step); return S;
    },
    run() { while (!over) S.step(); return S; },
  };
  return S;
}
