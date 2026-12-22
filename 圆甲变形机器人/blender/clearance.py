# 穿模检查：python clearance.py [--step N] [--top N] [--json 文件] [--pair a,b]
# 每个实体零件单独成网格，逐帧求交；同一根轴、同一条滑轨上的配合件算正常接触，其余一律列出来。
import sys, os, json, math, re, argparse, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, fcl
from mathutils import Vector, Matrix
import robot, anim
ap = argparse.ArgumentParser(); ap.add_argument('--step', type=int, default=2); ap.add_argument('--top', type=int, default=40); ap.add_argument('--json'); ap.add_argument('--pair'); ap.add_argument('--strict', action='store_true'); ap.add_argument('--t', default='')
A = ap.parse_args([a for a in sys.argv[1:] if a != '--'])
PR = {}                       # joint -> [(name, verts, faces)]
st = {'shell': None}
raw0, shell0, box0 = robot.raw, robot.shell, robot.box
def raw(j, mat, vs, fs):
    s = robot.S; v = [(p[0]*(-1 if s < 0 else 1), p[1], p[2]) for p in vs]; f = [tuple(q) if s > 0 else tuple(reversed(q)) for q in fs]
    if st['shell'] is not None: o = len(st['shell'][1]); st['shell'][1] += v; st['shell'][2] += [tuple(i+o for i in q) for q in f]
    else: PR.setdefault(j, []).append((mat, v, f))
    raw0(j, mat, vs, fs)
def flush():
    if st['shell'] and st['shell'][1]: PR.setdefault(st['shell'][0], []).append(('SHELL', st['shell'][1], st['shell'][2]))
    st['shell'] = None
def shell(j, *a, **k): st['shell'] = [j, [], []]; shell0(j, *a, **k); flush()
def box(*a, **k): flush(); box0(*a, **k)
robot.raw, robot.shell, robot.box = raw, shell, box
bpy.ops.wm.read_factory_settings(use_empty=True)
robot.build_center(); robot.build_side(1); robot.build_side(-1)
SOFT = {'bristle'}             # 刷毛允许碰
from mathutils.geometry import tessellate_polygon
def tri(f, v):                 # 凹多边形不能按扇形拆，会多出跨空的面
    if len(f) == 3: return [tuple(f)]
    return [(f[a], f[b], f[c]) for a, b, c in tessellate_polygon([[Vector(v[i]) for i in f]])]
OB = {}; OWN = {}
for j, L in PR.items():
    piv = np.array(robot.JOINT[j][1]); V = []; T = []; own = []; o = 0
    for k, (m, v, f) in enumerate(L):
        if m in SOFT: continue
        v = np.array(v)-piv; t = [q for g in f for q in tri(g, v)]; V.append(v); T.append(np.array(t)+o); own += [k]*len(t); o += len(v)
    if not V: continue
    V = np.concatenate(V); T = np.concatenate(T); M = fcl.BVHModel(); M.beginModel(len(V), len(T)); M.addSubModel(V, T); M.endModel()
    OB[j] = fcl.CollisionObject(M, fcl.Transform()); OWN[j] = (np.array(own), V)
CEN = {n: (OWN[n][1].min(0)+OWN[n][1].max(0))/2 for n in OB}; HALF = {n: (OWN[n][1].max(0)-OWN[n][1].min(0))/2 for n in OB}
J = robot.JOINT; PAR = {n: J[n][0] for n in J}
PIS = {}
for ja, a, jb, b, na, nb in robot.PISTONS:
    if isinstance(na, list):
        for n in na: PIS[n] = {ja, jb, *na}
    else: PIS[na] = {ja, jb, nb}; PIS[nb] = {ja, jb, na}
# 正常配合：杆在套筒里、轴在孔里、盖在座里。只放行写明的这两类零件，同一对关节上别的零件照查
OK = {('pelvis','root'): ('steel','*','腰部导杆在躯干套筒里滑动'), ('neck','root'): ('*','*','颈部升降杆在躯干里滑动'), ('root','shcar'): ('*','*','肩部滑架的杆在躯干导孔里'),
      ('foreroll','forext'): ('*','steel','前臂伸缩杆'), ('hip','thighext'): ('*','steel','大腿伸缩杆'), ('knee','shinext'): ('*','steel','小腿伸缩杆'),
      ('lidar','root'): ('*','*','雷达座圈'), ('lidar','lidcap'): ('*','steel','雷达盖导销'), ('elbow','uparm'): ('*','steel','肘轴穿过前臂鼓'), ('hip','pelvis'): ('steel','*','髋轴'),
      ('ankle','heel'): ('*','copper','后跟刺的转轴'), ('muzzle','roller'): ('*','*','炮管在滚刷芯里'), ('cannon','roller'): ('*','*','滚刷轴承'), ('cannon','muzzle'): ('*','*','炮管在滚刷芯里'), ('brmount','brush'): ('*','*','边刷轴')}
base = lambda n: n[:-2] if n[-2:] in ('_L','_R') else n
def fit(a, b, p):
    return b in PIS.get(a, ()) or a in PIS.get(b, ())
def okp(a, b, ma, mb):
    A_, B_ = base(a), base(b)
    if a[-2:] != b[-2:] and a[-2:] in ('_L','_R') and b[-2:] in ('_L','_R'): return False
    if A_ > B_: A_, B_, ma, mb = B_, A_, mb, ma
    r = OK.get((A_, B_)); return bool(r) and r[0] in ('*', ma) and r[1] in ('*', mb)
def related(a, b): return PAR[a] == b or PAR[b] == a
def run(frames, rig, pairs=None):
    names = list(OB); objs = [OB[n] for n in names]; res = {}; floor = {}
    for t in frames:
        L, W = rig.pose(t)
        for n in names:
            m = W[n]; q = m.to_quaternion(); OB[n].setTransform(fcl.Transform(np.array([q.w, q.x, q.y, q.z]), np.array(m.translation)))
            z = (OWN[n][1] @ np.array(m.to_3x3())[2]).min()+m.translation.z
            if z < -1.05: k = floor.setdefault(n, [0, 0, []]); k[2].append(round(t-anim.TS, 2)); k[0] = min(k[0], z)
        lo, hi = [], []
        for n in names: m = np.array(W[n].to_3x3()); c = CEN[n] @ m.T+np.array(W[n].translation); h = HALF[n] @ np.abs(m).T; lo.append(c-h); hi.append(c+h)
        lo, hi = np.array(lo), np.array(hi); ov = np.all((lo[:, None] <= hi[None]) & (lo[None] <= hi[:, None]), axis=2); cand = [(names[p], names[q]) for p, q in zip(*np.nonzero(np.triu(ov, 1)))]
        for a, b in cand:
            if pairs and {a, b} != pairs: continue
            if fit(a, b, None): continue
            r = fcl.CollisionResult(); n = fcl.collide(OB[a], OB[b], fcl.CollisionRequest(num_max_contacts=4000, enable_contact=True), r)
            if not n: continue
            P = np.array([c.pos for c in r.contacts])
            if related(a, b):        # 只看离转轴 26 mm 以外的部分
                ch = a if PAR[a] == b else b; P0 = np.array(W[ch].translation); far = np.linalg.norm(P-P0, axis=1) > 26
            else: far = np.ones(len(P), bool)
            far &= np.array([not okp(a, b, PR[a][OWN[a][0][q.b1]][0], PR[b][OWN[b][0][q.b2]][0]) for q in r.contacts])
            if not far.any(): continue
            P = P[far]; ext = float(np.linalg.norm(P.max(0)-P.min(0)))
            if ext < 3: continue
            k = tuple(sorted((a, b))); e = res.setdefault(k, dict(ext=0, t=[], at=0, prim={}))
            e['t'].append(round(t-anim.TS, 3))
            for c, f_ in zip(r.contacts, far):
                if f_:
                    pa = PR[a][OWN[a][0][c.b1]][0]+str(OWN[a][0][c.b1]); pb = PR[b][OWN[b][0][c.b2]][0]+str(OWN[b][0][c.b2]); kk = (pa, pb) if a < b else (pb, pa); e['prim'][kk] = e['prim'].get(kk, 0)+1
            if ext > e['ext']:
                e['ext'] = ext; e['at'] = round(t-anim.TS, 2); inv = W[a].inverted(); q = inv @ Vector(P.mean(0)); e['loc'] = tuple(round(v) for v in (q+J[a][1])); inv = W[b].inverted(); q = inv @ Vector(P.mean(0)); e['locb'] = tuple(round(v) for v in (q+J[b][1]))
    return res, floor
SPIN = re.compile(r'^(brush|roller|wheel)_|^lidspin$|^pis')
def jumps(rig, t0, t1):
    """动作连续性：关节单帧转角和手脚的加速度突变。不穿模但一帧跳一下，也算没过"""
    prev = None; bad = {}; tip = {k: [] for k in ('hand_L','hand_R','ankle_L','ankle_R','head')}
    for i in range(int(t0*24), int(t1*24)):
        L, W = rig.pose(i/24); q = {n: L[n].to_quaternion() for n in L if not SPIN.search(n)}
        for k in tip: tip[k].append(W[k].translation.copy())
        if prev:
            for n in q:
                d = math.degrees(prev[n].rotation_difference(q[n]).angle); d = min(d, 360-d)
                if d > bad.get(n, (0, 0))[0]: bad[n] = (round(d, 1), round(i/24-anim.TS, 2))
        prev = q
    acc = {k: max((round((v[j+1]-2*v[j]+v[j-1]).length, 1), round(t0-anim.TS+j/24, 2)) for j in range(1, len(v)-1)) for k, v in tip.items()}
    return sorted(((d, n, t) for n, (d, t) in bad.items()), reverse=True)[:6], acc
if __name__ == '__main__':
    t0 = time.time(); rig = anim.Rig(robot.JOINT, robot.PISTONS)
    fr = [i/24 for i in range(0, int((anim.TS+20.4)*24), A.step)] if not A.t else [anim.TS+float(x) for x in A.t.split(',')]
    fr = [t for t in fr if t >= anim.TS-.7]
    if fr[0] > 0:
        for i in range(int(fr[0]*24)): rig.pose(i/24) if i/24 > anim.TS+1.6 else None
    res, floor = run(fr, rig, set(A.pair.split(',')) if A.pair else None)
    rank = sorted(res.items(), key=lambda kv: -kv[1]['ext']*len(kv[1]['t'])**.5)
    print(f'{len(fr)} 个时刻，{len(res)} 对零件有穿插，用时 {time.time()-t0:.0f}s')
    for (a, b), e in rank[:A.top]: print(f"{a:12s} {b:12s} 最大范围 {e['ext']:5.0f} mm @T={e['at']:5.2f}  {len(e['t']):3d} 次  T {min(e['t']):.2f}~{max(e['t']):.2f}  {[k for k, _ in sorted(e['prim'].items(), key=lambda x: -x[1])[:3]]} {e['loc']} {e['locb']}")
    print('地面', {k: (round(float(v[0]), 1), v[2][0], v[2][-1]) for k, v in floor.items()})
    if A.json: json.dump({f'{a}|{b}': dict(ext=e['ext'], at=e['at'], t=e['t']) for (a, b), e in res.items()}, open(A.json, 'w'))
    print('支臂伸展', round(rig.span,2), '最短', round(rig.short,2), 'IK', round(rig.err,2), '撑地', round(getattr(rig,'plerr',0),1), '够薯片', round(getattr(rig,'rerr',0),2))
    if A.step == 1 and not A.t: print('单帧最大转角', *jumps(anim.Rig(robot.JOINT, robot.PISTONS), anim.TS-.7, anim.TS+20.4), sep='\n  ')
    if A.strict and (res or floor): sys.exit(1)
