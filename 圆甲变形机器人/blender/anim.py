# 圆甲 O-35 -- motion. All parts move on hinges / slides; nothing is scaled, hidden or swapped.
import math, random
from mathutils import Matrix, Vector, Quaternion
FPS = 24
TS = 5.0           # film second at which the transformation starts
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def mech(u):       # servo move: quick, tiny overshoot, settle
    u = clamp(u)
    if u < .8: v = u/.8; return 1.025*(v*v*v*(v*(6*v-15)+10))
    v = (u-.8)/.2; return 1+.025*math.cos(v*math.pi*1.5)*(1-v)**1.5
def soft(u): u = clamp(u); return u*u*u*(u*(6*u-15)+10)
EASE = {'m': mech, 's': soft, 'l': clamp}

# track: joint -> [(t0, t1, (dx,dy,dz,rx,ry,rz) target, ease)], start pose = REST.get(j) or zeros. Times are T = film - TS
O6 = (0,)*6
REST = {}
for k in range(3): REST[f'fa{k}'] = (0,0,0,0,-74,0); REST[f'fb{k}'] = (0,0,0,0,-92,0)
REST['ta'] = O6; REST['tb'] = O6
ORDER = {'cannon': 'XYZ', 'shoulder': 'XYZ', 'skirt': 'YXZ', 'head': 'ZXY'}
ARM_SPLIT = 1
TR = {   # centre + left side definitions; right side is mirrored with a small delay
 'lidcap':   [(.0,.5,(0,-1.5,0,0,0,0),'m'),(9.6,10.2,(0,-7,0,0,0,0),'m')],
 'lidar': [(4.7,5.5,(0,-9,0,0,0,0),'m'),(15.3,15.8,(0,-17,13,0,0,0),'m'),(19.0,19.5,(0,-9,0,0,0,0),'m')],
 'chest': [(.55,.95,(7,-13,2,0,0,0),'m'),(1.5,2.0,(8,-24,18,0,0,4),'m'),(6.6,7.2,(9,-24,7,0,0,9),'m'),(8.3,9.0,(7,-11,7,-5,0,9),'m'),(15.4,15.9,(7,-15,20,-5,0,9),'m'),(18.9,19.4,(7,-11,7,-5,0,9),'m')],
 'collar': [(.45,.85,(6,-14,16,0,0,0),'m'),(4.8,5.6,(31,-12,64,-50,0,0),'s'),(5.6,6.5,(31,14,17,-92,0,0),'m')],
 'pauldron': [(.50,.9,(13,-13,9,0,0,0),'m'),(1.0,1.45,(22,-98,14,0,0,0),'m'),(7.6,8.3,(24,-84,20,0,8,-14),'s'),(8.3,8.9,(24,-12,20,6,8,-14),'m')],
 'armpl': [(.45,.85,(12,-9,0,0,0,0),'m'),(.95,1.15,(12,-9,18,0,0,0),'m'),(1.5,2.0,(0,-3,0,0,0,0),'m')],
 'shield': [(.42,.8,(24,-12,0,0,0,0),'m'),(2.5,3.0,(4,-7,46,0,0,0),'m')],
 'skirt': [(.70,1.05,(12,-14,-6,0,0,0),'m'),(1.05,1.4,(44,-90,-6,0,0,0),'m'),(1.4,1.8,(80,-96,0,0,0,0),'m'),(5.7,6.3,(94,-10,14,0,-6,72),'s'),(6.4,6.95,(14,2,6,0,-13,72),'m'),(15.3,15.8,(26,4,2,0,-15,72),'m'),(19.1,19.6,(14,2,6,0,-13,72),'m')],
 'thighpl': [(.45,.85,(0,-13,-8,0,0,0),'m'),(1.5,1.95,(0,-10,-38,0,0,0),'m'),(6.2,6.7,(0,-10,-30,0,0,0),'m'),(15.4,15.9,(0,-10,-60,0,0,0),'m'),(18.9,19.4,(0,-10,-30,0,0,0),'m')],
 'kneecap': [(.36,.75,(0,-15,-22,0,0,0),'m'),(1.1,1.45,(0,-52,-34,-90,0,0),'m'),(1.6,1.95,(0,-38,2,-90,0,0),'m')],
 'forepl': [(1.0,1.4,(8,8,0,0,0,0),'m'),(2.4,3.0,(6,8,36,0,0,0),'m'),(3.8,4.2,(0,4,36,0,0,0),'m')],
 'shinpl': [(1.75,2.15,(0,8,-20,0,0,0),'m'),(2.15,2.6,(0,4,-38,0,0,0),'m'),(6.1,6.6,(0,4,-24,0,0,0),'m'),(15.5,16.0,(0,4,-40,0,0,0),'m'),(18.8,19.3,(0,4,-24,0,0,0),'m')],
 'pod': [(1.6,2.15,(38,4,0,0,0,-90),'s'),(5.7,6.1,(27,0,0,0,0,-90),'m')],
 'heel': [(2.3,2.8,(0,0,0,180,0,0),'m')],
 'footpl': [(2.52,2.85,(0,3,8,0,0,0),'m'),(3.0,3.5,(0,-1.5,16,20,0,0),'m')],
 'thighext': [(5.0,5.8,(0,0,-52,0,0,0),'m')],
 'shinext': [(2.25,2.8,(0,0,44,0,0,0),'m')],
 'pelvis': [(1.45,1.95,(0,0,-30,0,0,0),'m'),(15.4,16.0,(0,0,-44,0,0,0),'s'),(18.7,19.4,(0,0,-30,0,0,0),'s')],
 'pack': [(4.0,4.6,(0,64,-20,0,0,0),'m'),(7.5,8.1,(0,40,0,0,0,0),'m')],
 'shcar': [(1.25,1.75,(50,0,0,0,0,0),'m'),(7.8,8.4,(27,0,0,0,0,0),'m')],
 'shoulder': [(1.5,2.3,(0,0,0,0,-86,0),'m'),(3.3,3.95,(0,0,0,-10,-80,0),'s'),(4.2,4.5,(0,0,0,-30,-80,0),'s'),(4.65,5.6,(0,0,0,10,-60,0),'s'),(6.8,7.7,(0,0,0,-12,-15,0),'m')],
 'uparm': [(3.25,3.9,(0,0,0,0,0,110),'s'),(3.95,4.25,(0,0,0,0,0,88),'s'),(4.7,5.9,(0,0,0,0,0,-60),'s'),(6.8,7.7,(0,0,0,0,0,-78),'m')],
 'elbow': [(1.7,2.6,(0,0,0,0,158,0),'m'),(3.4,3.95,(0,0,0,0,140,0),'s'),(4.2,4.5,(0,0,0,0,125,0),'s'),(4.65,5.9,(0,0,0,0,150,0),'s'),(6.8,7.7,(0,0,0,0,122,0),'m')],
 'foreroll': [(5.6,6.6,(0,0,0,0,0,180),'m')],
 'forext':   [(2.3,2.8,(0,0,12,0,0,0),'m'),(7.4,7.9,(0,0,20,0,0,0),'m')],
 'hand':     [(2.3,2.8,(0,0,4,0,0,0),'m')],
 'brmount': [(1.0,1.4,(8,9,0,0,0,0),'m'),(2.4,3.0,(6,11,0,0,0,0),'m'),(3.8,4.2,(0,11,0,0,0,0),'m'),(8.7,9.3,(0,9,46,0,0,0),'m')],
 'cannon': [(1.1,1.5,(4,1,8,0,0,0),'m'),(3.3,3.95,(8,40,8,0,0,0),'s'),(4.1,4.8,(12,74,8,0,0,0),'s'),(6.5,7.3,(38,70,16,-8,-90,0),'m'),(7.3,7.8,(38,32,14,-8,-90,0),'m'),(10.95,11.6,(38,28,26,62,-90,0),'m')],
 'muzzle':   [(11.45,11.8,(34,0,0,0,0,0),'m')],
 'neck':     [(8.9,9.5,(0,0,9,0,0,0),'m')],
 'head':     [(9.2,9.9,(0,0,9,0,0,0),'m'),(10.45,10.8,(0,0,9,5,0,12),'s'),(11.4,11.9,(0,0,9,-3,0,-4),'s'),
              (15.3,15.9,(0,0,9,30,0,-10),'m'),(16.2,16.7,(0,0,9,16,0,-12),'s'),(17.5,17.9,(0,0,9,8,0,-22),'s'),(18.9,19.6,(0,0,9,2,0,6),'s')],
 'ta':       [(5.3,5.8,(0,0,0,10,0,0),'m'),(9.4,9.8,(0,0,0,0,0,0),'m')], 'tb': [(5.3,5.8,(0,0,0,10,0,0),'m'),(9.4,9.8,(0,0,0,0,-60,0),'m')],
}
for k in range(3):
    TR[f'fa{k}'] = [(5.2+.05*k,5.7+.05*k,(0,0,0,0,8,(k-1)*-7),'m'),(9.2+.09*k,9.5+.09*k,(0,0,0,0,-80,0),'m')]
    TR[f'fb{k}'] = [(5.3+.05*k,5.8+.05*k,(0,0,0,0,-14,0),'m'),(9.3+.09*k,9.6+.09*k,(0,0,0,0,-96,0),'m')]
# late asymmetric acting (per side, absolute targets)
EXTRA = {
 'shoulder_L': [(11.2,11.9,(0,0,0,-36,-24,0),'m'),(15.6,16.4,(0,0,0,8,-48,0),'s'),(19.0,19.8,(0,0,0,-26,-22,0),'s')],
 'elbow_L':    [(11.2,11.9,(0,0,0,0,100,0),'m'),(15.6,16.4,(0,0,0,0,112,0),'s'),(19.0,19.8,(0,0,0,0,104,0),'s')],
 'shoulder_R': [(11.3,12.0,(0,0,0,10,-24,0),'m'),(15.2,15.9,(0,0,0,-34,-40,0),'s'),(19.0,19.7,(0,0,0,10,-24,0),'s')],
 'elbow_R':    [(11.3,12.0,(0,0,0,0,132,0),'m'),(15.2,15.9,(0,0,0,0,116,0),'s'),(19.0,19.7,(0,0,0,0,132,0),'s')],
 'forext_R': [(15.5,16.2,(0,0,52,0,0,0),'m'),(18.6,19.3,(0,0,20,0,0,0),'m')],
 'brmount_R': [(15.6,16.3,(0,9,62,0,0,0),'m'),(18.6,19.3,(0,9,46,0,0,0),'m')],
 'pauldron_L': [(15.2,15.6,(30,-14,44,6,8,-14),'m'),(16.2,16.6,(24,-12,20,6,8,-14),'m')],
 'pauldron_R': [(15.1,15.5,(36,-40,60,6,6,-14),'m'),(19.3,19.8,(24,-12,20,6,8,-14),'m')],
 'chest_L': [], }
CENTER = {'root','pelvis','lidar','lidspin','lidcap','pack','neck','head'}

# body: (T, y, z of hip axis above floor, pitch deg, yaw deg, x)
BODY = [(-9,-30,69,-90,0,0),(0,-30,69,-90,0,0),(.5,-30,76,-90,0,0),(1.6,-30,94,-90,0,0),(2.7,-30,99,-88,0,0),(3.4,-34,108,-72,0,0),(4.2,-42,116,-54,0,0),(5.0,-62,128,-22,0,0),(5.6,-74,176,6,0,0),
        (6.4,-92,262,15,0,0),(7.2,-96,325,2,0,0),(8.0,-96,327,0,0,0),(10.95,-96,325,0,0,0),(11.4,-98,298,5,-3,0),(11.9,-94,316,0,-9,0),(15.2,-94,316,0,-9,0),(16.35,-116,180,34,4,0),(18.6,-116,180,34,4,0),(19.7,-94,318,-2,-5,0),(30,-94,318,-2,-5,0)]
# feet: (T, x, y, lift, toe-out yaw, foot flatten 0..1)
ANK = 20.8
FOOT_L = [(1.95,38,-56,None,0,0),(3.05,39,-98,0,0,1),(10.95,39,-98,0,0,1),(11.18,60,-116,28,10,1),(11.4,80,-138,0,18,1),(40,80,-138,0,18,1)]
FOOT_R = [(2.05,-38,-56,None,0,0),(3.2,-39,-98,0,0,1),(9.9,-39,-98,0,0,1),(10.1,-58,-80,20,-12,1),(10.35,-76,-60,0,-24,1),(14.95,-76,-60,0,-24,1),(15.2,-72,-96,24,-16,1),(15.45,-68,-130,0,-10,1),(40,-68,-130,0,-10,1)]

def interp(keys, T):
    if T <= keys[0][0]: return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if T <= b[0]:
            u = soft((T-a[0])/(b[0]-a[0])) if len(a) == 7 else (T-a[0])/(b[0]-a[0])
            return tuple(p if (p is None or q is None) else p+(q-p)*u for p, q in zip(a[1:], b[1:]))
    return keys[-1][1:]
def catmull(keys, T):     # smooth monotone-ish body path (Hermite, finite difference, clamped)
    if T <= keys[0][0]: return keys[0][1:]
    n = len(keys)
    for i in range(n-1):
        a, b = keys[i], keys[i+1]
        if T <= b[0]:
            h = b[0]-a[0]; u = (T-a[0])/h; out = []
            for k in range(1, len(a)):
                def slope(q):
                    if q == 0 or q == n-1: return 0
                    d0 = (keys[q][k]-keys[q-1][k])/(keys[q][0]-keys[q-1][0]); d1 = (keys[q+1][k]-keys[q][k])/(keys[q+1][0]-keys[q][0])
                    return 0 if d0*d1 <= 0 else 2*d0*d1/(d0+d1)
                m0, m1 = slope(i)*h, slope(i+1)*h
                out.append((2*u**3-3*u*u+1)*a[k]+(u**3-2*u*u+u)*m0+(-2*u**3+3*u*u)*b[k]+(u**3-u*u)*m1)
            return tuple(out)
    return keys[-1][1:]

def rot(o, r):
    m = Matrix()
    for a in o: m = m @ Matrix.Rotation(math.radians(r['XYZ'.index(a)]), 4, a)
    return m

class Rig:
    def __init__(s, JOINT, PISTONS):
        s.J = JOINT; s.P = PISTONS; s.order = []
        def v(n):
            if n in s.order: return
            if JOINT[n][0]: v(JOINT[n][0])
            s.order.append(n)
        for n in JOINT: v(n)
        s.off = {n: (JOINT[n][1]-JOINT[JOINT[n][0]][1] if JOINT[n][0] else Vector((0,0,0))) for n in JOINT}
        s.sol = {'L': [0.,0.,-20.], 'R': [0.,0.,-20.]}; s.asol = [-40., -20., 100.]
    def track(s, n, T):
        base = n[:-2] if n[-2:] in ('_L','_R') else n; sd = -1 if n.endswith('_R') else 1
        keys = list(TR.get(base, [])); p = REST.get(base, O6); keys += EXTRA.get(n, [])
        dl = 0 if sd > 0 or base in CENTER else (.10 if T < 10.5 else 0)
        for t0, t1, q, e in keys:
            u = (T-dl-t0)/(t1-t0)
            if u <= 0: break
            w = EASE[e](u); p = tuple(a+(b-a)*w for a, b in zip(p, q))
        p = list(p)
        if sd < 0: p[0] = -p[0]; p[4] = -p[4]; p[5] = -p[5]
        return p
    def loc(s, n, p):
        b = n[:-2] if n[-2:] in ('_L','_R') else n
        return Matrix.Translation(s.off[n]+Vector(p[:3])) @ rot(ORDER.get(b, 'ZYX'), p[3:])
    def pose(s, t, reset=False):
        T = t-TS; L = {}; W = {}
        # ---- body ----
        y, z, pit, yaw, x = catmull(BODY, T)
        dy = drive(t)
        pelv = s.track('pelvis', T)
        hp = Vector((0,-17,-30+pelv[2]))            # hip axis in root space
        R = Matrix.Rotation(math.radians(yaw),4,'Z') @ Matrix.Rotation(math.radians(pit),4,'X')
        if T < 0: root = dy @ Matrix.Translation(Vector((0,0,52))) @ Matrix.Rotation(math.radians(-90),4,'X')
        else:     root = Matrix.Translation(Vector((x,y,z))-(R @ hp)) @ R
        if T >= 0: root = Matrix.Translation(shake(T)) @ root
        s.root = root
        for n in s.order:
            if n.startswith('pis'): continue
            par = s.J[n][0]
            if n == 'root': L[n] = root; W[n] = root; continue
            p = s.track(n, T); b = n[:-2]
            if n == 'lidspin': p[4] = 0; L[n] = Matrix.Translation(s.off[n]) @ Matrix.Rotation(lidar_angle(t),4,'Y'); W[n] = W[par] @ L[n]; continue
            if b == 'wheel': L[n] = Matrix.Translation(s.off[n]) @ Matrix.Rotation(wheel_angle(t),4,'X'); W[n] = W[par] @ L[n]; continue
            if b == 'brush': L[n] = Matrix.Translation(s.off[n]) @ Matrix.Rotation(brush_angle(t, n[-1])*(1 if n[-1]=='L' else -1),4,'Y'); W[n] = W[par] @ L[n]; continue
            if b == 'roller': L[n] = Matrix.Translation(s.off[n]) @ Matrix.Rotation(roller_angle(t),4,'X'); W[n] = W[par] @ L[n]; continue
            L[n] = s.loc(n, p); W[n] = W[par] @ L[n]
        # ---- legs ----
        if T > 1.7:
            for sd, FT in (('L', FOOT_L), ('R', FOOT_R)):
                fx, fy, fl, fyaw, flat = [v for v in s.foot(FT, T, sd, W)]
                s.leg(sd, Vector((fx, fy, fl)), fyaw, flat, L, W)
        w = soft((T-16.05)/.6)*(1-soft((T-18.45)/.8))
        if w > 0: s.reach(w, T, L, W)
        for jA, a, jB, b, na, nb in s.P:
            pa = W[jA] @ (a-s.J[jA][1]); pb = W[jB] @ (b-s.J[jB][1])
            if isinstance(na, list):        # telescopic arm: nb is the section length
                d = pb-pa; ln = d.length; q3 = W[jA].to_3x3().inverted() @ d.normalized(); m = Vector((0,0,1)).rotation_difference(q3).to_matrix().to_4x4()
                for k, n in enumerate(na): L[n] = Matrix.Translation(s.off[n]+q3*(max(0., ln-nb)*k/(len(na)-1))) @ m; W[n] = W[jA] @ L[n]
                s.span = max(getattr(s, 'span', 0), ln/(nb*len(na))); s.short = min(getattr(s, 'short', 9), ln/nb); continue
            for n, par, p, q in ((na, jA, pa, pb), (nb, jB, pb, pa)):
                q3 = (W[par].to_3x3().inverted() @ (q-p)).normalized()
                L[n] = Matrix.Translation(s.off[n]) @ Vector((0,0,1)).rotation_difference(q3).to_matrix().to_4x4(); W[n] = W[par] @ L[n]
        return L, W
    def foot(s, F, T, sd, W):
        if T <= F[0][0]:
            p = W['ankle_'+sd].translation; return p.x, p.y, p.z, 0, 0
        for a, b in zip(F, F[1:]):
            if T <= b[0]:
                u = soft((T-a[0])/(b[0]-a[0])); az = a[3]
                if az is None:           # swing out of the disc: start from folded position, arc over the rear edge
                    x0 = a[1]; y0 = a[2]; z0 = 55
                    ang = u*math.pi
                    return x0+(b[1]-x0)*u, y0+(b[2]-y0)*u-70*math.sin(ang), z0+(ANK-z0)*u+62*max(0., math.sin(ang))**.55, b[4]*u, soft(u/.55)
                l = (az+(b[3]-az)*u); return a[1]+(b[1]-a[1])*u, a[2]+(b[2]-a[2])*u, ANK+l, a[4]+(b[4]-a[4])*u, 1
        f = F[-1]; return f[1], f[2], ANK, f[4], 1
    def leg(s, sd, tgt, fyaw, flat, L, W):
        hip, te, kn, se, an = [k+'_'+sd for k in ('hip','thighext','knee','shinext','ankle')]
        P = W['pelvis']; q = s.sol[sd]
        def fk(q):
            A = P @ Matrix.Translation(s.off[hip]) @ Matrix.Rotation(math.radians(q[0]),4,'X') @ Matrix.Rotation(math.radians(q[1]),4,'Y')
            B = A @ L[te]; C = B @ Matrix.Translation(s.off[kn]) @ Matrix.Rotation(math.radians(q[2]),4,'X'); D = C @ L[se]
            return A, B, C, D, D @ s.off[an]
        # solve in the leg plane first; splay is set from the sideways offset and fades out when the leg is folded short
        hipw = (P @ Matrix.Translation(s.off[hip])).translation; dist = (tgt-hipw).length; wa = soft((dist-135)/60); at = q[1]*wa
        for _ in range(4):
            def f(v): e = fk(v)[4]-tgt; return Vector((v[1]-at, e.y, e.z))
            q = lm(f, q, [(-150,60),(-40,40),(-176,0)], reg=.02); ex = (tgt-fk(q)[4]).x
            at = max(-24., min(24., at-math.degrees(ex/max(dist, 60))*wa))
            if abs(ex)*wa < .05: break
        s.sol[sd] = q; A, B, C, D, e = fk(q)
        W[hip], W[te], W[kn], W[se] = A, B, C, D
        L[hip] = P.inverted() @ A; L[kn] = B.inverted() @ C
        want = Matrix.Rotation(math.radians(fyaw),4,'Z') @ Matrix.Rotation(math.radians(90),4,'X')
        qa = Quaternion(); qb = (D.inverted() @ want).to_quaternion()
        if qa.dot(qb) < 0: qb.negate()
        L[an] = Matrix.Translation(s.off[an]) @ qa.slerp(qb, flat).to_matrix().to_4x4(); W[an] = D @ L[an]
        s.err = max(getattr(s, 'err', 0), (e-tgt).yz.length) if flat > .9 else getattr(s, 'err', 0)
        s.refresh([hip], L, W, skip={hip, te, kn, se, an})
    def refresh(s, roots, L, W, skip=()):
        ch = set(roots)
        for n in s.order:
            if n.startswith('pis'): continue
            if s.J[n][0] in ch:
                ch.add(n)
                if n not in skip: W[n] = W[s.J[n][0]] @ L[n]
    APP = (-60, -40, 10)
    def reach(s, w, T, L, W):      # right arm IK: lower the side brush flat onto the crisp
        ns = ['shoulder_R','uparm_R','elbow_R','foreroll_R','forext_R','brmount_R','brush_R']
        P = W['shcar_R']; u = soft((T-16.55)/.5); c = T-17.05
        A_ = s.APP; g = CHIP + Vector((A_[0]+(-32-A_[0])*u, A_[1]+(20-A_[1])*u, 12+A_[2]*(1-u)))
        if c > 0: k = min(1, c/.3); g += Vector((-12*k*math.sin(c*4.2), -14*k*(1-math.cos(c*4.2)), 0))
        L0 = {n: L[n].copy() for n in ns}; down = Vector((.10,.14,-1)).normalized()
        def fk(q):
            M = P @ Matrix.Translation(s.off['shoulder_R']) @ rot('XYZ', (q[0], q[1], 0)); Q = {'shoulder_R': M}
            M = M @ L0['uparm_R']; Q['uparm_R'] = M
            M = M @ Matrix.Translation(s.off['elbow_R']) @ Matrix.Rotation(math.radians(q[2]),4,'Y'); Q['elbow_R'] = M
            for n in ns[3:5]: M = M @ L0[n]; Q[n] = M
            B = M @ L0['brmount_R']; y = B.to_3x3() @ Vector((0,1,0))      # gimbal: keep the blade level
            al = Quaternion().slerp(y.rotation_difference(down), w).to_matrix().to_4x4()
            M = Matrix.Translation(B.translation) @ al @ Matrix.Translation(-B.translation) @ B; Q['brmount_R'] = M
            Q['brush_R'] = M @ L0['brush_R']; return Q
        p0 = (s.track('shoulder_R', T)[3], s.track('shoulder_R', T)[4], s.track('elbow_R', T)[4])
        f = lambda v: fk(v)['brush_R'].translation-g
        lim = [(-150,60),(-15,95),(-178,-40)]
        if not hasattr(s, 'on'): s.asol = [-50., 33., -171.]; s.on = 1      # fixed start: every machine takes the same branch
        q = s.asol = lm(f, s.asol, lim, reg=.05)
        if 16.7 < T < 18.4: s.rerr = max(getattr(s, 'rerr', 0), f(q).length)
        q = [a_+(b-a_)*w for a_, b in zip(p0, q)]; Q = fk(q)
        for n in ns: W[n] = Q[n]
        L['shoulder_R'] = P.inverted() @ W['shoulder_R']; L['elbow_R'] = W['uparm_R'].inverted() @ W['elbow_R']; L['brmount_R'] = W['forext_R'].inverted() @ W['brmount_R']
        s.refresh(ns, L, W, skip=set(ns)); s.dbg = (round(T,2), [round(float(v)) for v in q], round(f(s.asol).length,1), [round(v) for v in W['brush_R'].translation])

def lm(f, q, lim, reg=.02, it=24):
    """damped Gauss-Newton; a step is taken only if it lowers the error, so the result does not depend on rounding"""
    import numpy as np
    cl = lambda v: np.array([min(max(x, a), b) for x, (a, b) in zip(v, lim)])
    q = cl(np.array(q, float)); r = np.array(f(q), float); e = float(r@r); lam = 1e-3+reg*.02
    for _ in range(it):
        J = np.zeros((3, 3))
        for i in range(3):
            d = q.copy(); d[i] += .05; J[:, i] = (np.array(f(d), float)-r)/.05
        while lam < 1e6:
            dq = np.clip(np.linalg.solve(J.T@J+lam*np.eye(3), -J.T@r), -12, 12); n = cl(q+dq); rn = np.array(f(n), float); en = float(rn@rn)
            if en < e: break
            lam = max(lam*6, 1e-3)
        else: break
        step = np.abs(n-q).max(); q, r, e = n, rn, en; lam = max(lam*.3, 1e-4)
        if e < 1e-7 or step < 1e-4: break
    return [float(x) for x in q]

CHIP = Vector((-190,-240,0))
def shake(T):    # impacts: feet plant, body lock, step
    v = Vector((0,0,0))
    for t0, a in ((.0,.5),(.55,1.0),(.95,.7),(3.08,1.6),(3.22,1.4),(7.4,1.4),(11.41,2.8)):
        d = T-t0
        if 0 < d < .6: v.z += a*math.exp(-d*9)*math.sin(d*62); v.x += .4*a*math.exp(-d*9)*math.sin(d*47)
    return v
def drive(t):    # arrival of the closed disc: glide in, slide-spin 180 deg and stop
    P = [(-.5,620,2300,196),(1.4,250,1150,198),(2.6,40,330,188),(3.3,0,40,120),(3.9,0,0,6),(4.15,0,0,0),(99,0,0,0)]
    x, y, a = catmull(P, t); return Matrix.Translation((x,y,0)) @ Matrix.Rotation(math.radians(a),4,'Z')
def _int(f, t, dt=1/48):
    return sum(f(i*dt) for i in range(int(t/dt)))*dt
_c = {}
def _cum(name, f, t):
    k = round(t*48)
    c = _c.setdefault(name, [0.])
    while len(c) <= k: c.append(c[-1]+f(len(c)/48)/48)
    return c[max(k, 0)]
def lidar_angle(t): return _cum('lid', lambda u: 26*(1-soft((u-4.2)/1.0))+20*soft((u-TS-9.7)/.8)*(1-.75*soft((u-TS-11.5)/1.5)), t)
def roller_angle(t): return _cum('rol', lambda u: 30*(1-soft((u-3.9)/.9))+34*soft((u-TS-11.0)/.5)*(1-soft((u-TS-12.6)/1.6)), t)
def brush_angle(t, sd='L'):
    return _cum('br'+sd, lambda u: 14*(1-soft((u-3.9)/.6))+42*soft((u-TS-9.6)/.5)*(1-soft((u-TS-13.6)/1.0))+(30*soft((u-TS-16.3)/.4)*(1-soft((u-TS-18.2)/.6)) if sd == 'R' else 0), t)
def wheel_angle(t):
    a = drive(t).translation; b = drive(t+1/48).translation
    return _cum('wh', lambda u: (drive(u+.02).translation-drive(u).translation).length/.02/32*1.0, t)
def glow(t):     # (core/amber, led) multipliers
    T = t-TS
    core = .02+.98*soft((T+.45)/.4); core *= 1+.35*math.exp(-max(0,T)*3)*(T > 0)
    core *= 1+.9*math.exp(-((T-11.5)/.35)**2)
    eye = 0. if T < 10.05 else ((.0,.9,.15,1.2,.3,.05,1.0)[min(6, int((T-10.05)*16))] if T < 10.45 else 1.+.8*math.exp(-(T-10.45)*4))
    return core, (.55 if T < -.5 else .55+.6*soft((T+.5)/.4)), .012+eye

# ================= second half: mech -> vacuum, then finish the job =================
REV0, REV_D, REV_T = 25.5, 8.1, 12.3           # film second, duration, transformation time at the start
CLOSE = REV0+REV_D                              # disc shut
REV_MAP = [(0,12.3),(.35,12.1),(2.0,9.3),(3.6,6.5),(4.9,4.4),(5.6,3.1),(7.05,1.85),(8.1,0.)]
def rev_T(t): return catmull(REV_MAP, t-REV0)[0] if t < CLOSE else 0.
REST_P = Vector((-540., -484., 6.))             # where the flicked crisp came to rest
HEAD = math.degrees(math.atan2(-REST_P.x, REST_P.y))   # yaw that points the front (+Y) at the crisp
def leave(t):   # spin on the spot, then drive over the crisp and into the lens
    a = HEAD*soft((t-CLOSE-.45)/.95); s = max(0., t-CLOSE-1.35); d = 560*s*s/(s+.55)*1.15
    k = REST_P.xy.normalized()*d; return Matrix.Translation((k.x, k.y, 0)) @ Matrix.Rotation(math.radians(a),4,'Z'), d
class Ext:
    """replays the forward transformation (without impact shake) backwards, then drives off"""
    def __init__(s, JOINT, PISTONS):
        global shake
        keep = shake; shake = lambda T: Vector((0,0,0)); r = Rig(JOINT, PISTONS); s.K = []
        for i in range(int((TS+REV_T)*24)+3): s.K.append(r.pose(i/24)[0])
        shake = keep; s.r = r; s.order = r.order
    def pose(s, t):
        T = rev_T(t); f = (TS+T)*24; i = int(f); u = f-i; A, B = s.K[i], s.K[i+1]; L = {}; W = {}; e = t-REV0
        on = soft((t-CLOSE-.25)/.8)
        for n in s.order:
            qa, qb = A[n].to_quaternion(), B[n].to_quaternion(); par = s.r.J[n][0]
            if qa.dot(qb) < 0: qb.negate()
            m = Matrix.Translation(A[n].translation.lerp(B[n].translation, u)) @ qa.slerp(qb, u).to_matrix().to_4x4()
            b = n[:-2]
            if n == 'root' and t > CLOSE-.02: m = leave(t)[0] @ m
            if n == 'lidspin': m = Matrix.Translation(s.r.off[n]) @ Matrix.Rotation(-_cum('lid2', lambda v: 26*soft((v-REV_D-.2)/.9), max(0,e)),4,'Y')
            elif b == 'wheel': m = Matrix.Translation(s.r.off[n]) @ Matrix.Rotation(leave(t)[1]/32,4,'X')
            elif b == 'brush': m = Matrix.Translation(s.r.off[n]) @ Matrix.Rotation(_cum('br2', lambda v: 15*soft((v-REV_D-.6)/.6), max(0,e))*(1 if n[-1] == 'L' else -1),4,'Y')
            elif b == 'roller': m = Matrix.Translation(s.r.off[n]) @ Matrix.Rotation(_cum('ro2', lambda v: 30*soft((v-REV_D-.6)/.6), max(0,e)),4,'X')
            L[n] = m; W[n] = m if par is None else W[par] @ m
        return L, W
def glow2(t):
    T = rev_T(t); c, l, e = glow(TS+T) if t < CLOSE else (.02+1.1*math.exp(-(t-CLOSE)*3.2), .55+.6*math.exp(-(t-CLOSE)*2), .012)
    return min(c, 1.5), l, e
