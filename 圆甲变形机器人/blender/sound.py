# procedural soundtrack: everything is synthesised, timing is read from the motion tracks
import numpy as np, sys, types, re
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 48000; DUR = 39.7; N = int(SR*DUR); rng = np.random.default_rng(35); TS = 5.0
dry = np.zeros((N, 2)); wet = np.zeros((N, 2))
src = open('anim.py').read(); ns = {}
exec('O6=(0,)*6\nREST={}\n'+src[src.index('TR = {'):src.index("CENTER = {")], ns); TR, EXTRA = ns['TR'], ns['EXTRA']
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo/(SR/2), min(hi, SR*.49)/(SR/2)], 'band', output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f/(SR/2), output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f/(SR/2), 'high', output='sos'), x)
def put(x, t, g=1., pan=0., rv=.25):
    i = int(t*SR)
    if i < 0: x = x[-i:]; i = 0
    x = x[:max(0, N-i)]; l = np.cos((pan+1)*np.pi/4); r = np.sin((pan+1)*np.pi/4); s = np.stack([x*l, x*r], 1)*g
    dry[i:i+len(x)] += s; wet[i:i+len(x)] += s*rv
def tt(d): return np.arange(int(d*SR))/SR
def env(d, a, r): t = tt(d); return np.minimum(1, t/a)*np.minimum(1, (d-t)/r).clip(0)
def servo(d, f, up=1.):
    t = tt(d); u = t/d; sp = np.sin(np.pi*u)**.6; fr = f*(.62+.5*sp*up); ph = 2*np.pi*np.cumsum(fr)/SR
    x = .5*np.sin(ph)+.28*np.sin(2*ph+.4)+.20*np.sin(3.01*ph)+.10*np.sign(np.sin(ph*.5)); x *= 1+.25*np.sin(2*np.pi*47*t)
    return (hp(x, 180)*.6+bp(rng.normal(size=len(t)), f*1.6, f*4.5)*.28)*sp*env(d, .012, .03)
def clank(size=1., bright=1.):
    d = .30+.45*size; t = tt(d); x = np.zeros(len(t)); b = 1500/(.55+size)
    for k, r in enumerate((1, 1.58, 2.24, 2.92, 3.76, 5.1, 6.7)): x += np.sin(2*np.pi*b*r*(1+rng.uniform(-.02,.02))*t+rng.uniform(0,6))*np.exp(-t*(16+9*k)/(.35+size))/(1+.5*k)*(bright if k > 2 else 1)
    n = rng.normal(size=len(t))*np.exp(-t*160); return x*.45+bp(n, 900, 9000)*1.1+np.sin(2*np.pi*(95/(.6+size))*t)*np.exp(-t*24)*.9*size
def thud(f=52, d=.9, drv=1.):
    t = tt(d); fr = f*(1+1.6*np.exp(-t*32)); x = np.sin(2*np.pi*np.cumsum(fr)/SR)*np.exp(-t*6.5); return np.tanh(x*1.8*drv)*.8+lp(rng.normal(size=len(t)), 420)*np.exp(-t*26)*.9
def whoosh(d, lo, hi): t = tt(d); u = t/d; n = rng.normal(size=len(t)); a = bp(n, lo, hi*.5); b = bp(n, hi*.4, hi); return (a*(1-u)+b*u)*np.sin(np.pi*u)**2
# room tone
put(lp(rng.normal(size=N), 160, 1)*.05, 0, .5, 0, 0)
# vacuum motor: comes closer, spins down
t = tt(5.0); near = np.interp(t, [0,1.4,2.8,4,5], [.10,.28,.85,1,.0]); rpm = np.interp(t, [0,3.7,4.7,5], [1,1,.25,.0]); ph = 2*np.pi*np.cumsum(172*rpm)/SR
m = sum(np.sin(ph*k+k)*a for k, a in ((1,.5),(2,.42),(3,.2),(4,.18),(7,.10),(11,.06)))+bp(rng.normal(size=len(t)), 500, 5200)*.75*rpm; put(m*near*np.minimum(1, t/.4), 0, .15, .05, .2)
put(lp(rng.normal(size=len(t)), 240)*near*rpm*np.minimum(1, t/.4), 0, .5, 0, .1); put(whoosh(1.0, 200, 2600), 3.05, .32, .1)
for i in range(26): put(clank(.08, .6), .3+i*.13, .010*(1+i/9), .1, .1)
# wake-up tone and sub drop
for k, (f, dt) in enumerate(((392,0),(587.3,.13))): d = .5; put(np.sin(2*np.pi*f*tt(d))*np.exp(-tt(d)*7)+.3*np.sin(4*np.pi*f*tt(d))*np.exp(-tt(d)*11), 4.52+dt, .11, 0, .5)
t = tt(1.2); put(np.sin(2*np.pi*np.cumsum(38+60*(t/1.2)**2)/SR)*env(1.2, .5, .1), 4.4, .30); put(thud(40, 1.4), 5.52, .55, 0, .5)
# joints -> servo + latch
SIZE = dict(chest=.8, collar=.6, pauldron=1.1, shield=.7, skirt=.8, thighpl=.6, kneecap=.5, shcar=.7, shoulder=1.0, uparm=.7, elbow=.8, foreroll=.6, thighext=1.0, shinext=.9, pelvis=1.1, cannon=1.0, muzzle=.6, pod=.7, brmount=.5, neck=.4, head=.4, lidar=.5, pack=.7)
CEN = {'pelvis','lidar','lidcap','pack','neck','head'}
def joint(n, t0, t1, sz, pan):
    d = max(.16, t1-t0); mv = n in ('head','fa0','fa1','fa2','fb0','fb1','fb2','ta','tb'); put(servo(d*.92, 760/(.45+sz)*rng.uniform(.88,1.12)), TS+t0, .034*(.6+sz)*(1.3 if mv else 1), pan, .25)
    if n != 'head': put(clank(sz, rng.uniform(.7,1.2)), TS+t0+d*.74, .060*(.35+sz), pan, .4)
for n, ks in TR.items():
    sz = SIZE.get(n, .22)
    for k in ks:
        if n in CEN: joint(n, k[0], k[1], sz, 0)
        else: joint(n, k[0], k[1], sz, .35); joint(n, k[0]+(.10 if k[0] < 10.5 else 0), k[1]+.1, sz, -.35)
for n, ks in EXTRA.items():
    for k in ks: joint(n[:-2], k[0], k[1], .8, .35 if n[-1] == 'L' else -.35)
# legs: big servos and foot falls
for a, b, f in ((1.95,3.05,150),(3.4,5.0,120),(5.0,7.2,96),(15.2,16.35,130),(18.6,19.7,120)): put(servo(b-a, f, 1.4), TS+a, .13, 0, .3); put(whoosh(b-a, 120, 900), TS+a, .10)
for t0, g in ((3.05,.5),(3.2,.5),(7.35,.45),(10.35,.35),(11.41,1.0),(15.45,.4),(16.35,.4)): put(thud(46), TS+t0, .62*g, 0, .6); put(clank(1.2, .8), TS+t0, .16*g, 0, .5)
for t0, g in ((8.8,.24),(8.98,.18)): put(clank(1.5, 1.4), TS+t0, g, .2, .7); put(hp(rng.normal(size=int(.4*SR)), 3500)*np.exp(-tt(.4)*14), TS+t0, .05, .2, .5)
# eyes
for k, dt in enumerate((0,.12,.19,.31)): d = .07; put(np.sign(np.sin(2*np.pi*118*tt(d)))*env(d, .003, .02), TS+10.07+dt, .05, 0, .3)
t = tt(1.6); put((np.sin(2*np.pi*np.cumsum(220+440*(1-np.exp(-t*5)))/SR)+.4*np.sin(2*np.pi*np.cumsum(440+885*(1-np.exp(-t*5)))/SR))*np.exp(-t*2.4)*np.minimum(1, t/.02), TS+10.42, .12, 0, .8)
# blades
def blade(t0, t1, g, pan):
    d = t1-t0; t = tt(d); w = np.minimum(1, t/.6)*np.minimum(1, (d-t)/.9).clip(0); ph = 2*np.pi*np.cumsum(20*w)/SR; put(bp(rng.normal(size=len(t)), 900, 6500)*(.45+.55*np.maximum(0, np.sin(ph)))*w**1.3+.35*np.sin(ph*13)*w, t0, g, pan, .3)
blade(TS+9.55, TS+14.4, .085, .3); blade(TS+16.25, TS+18.7, .14, -.3)
# score: original low pulse that tightens, then a held chord on the hero shot
b = TS; k = 0
while b < TS+10.0: put(thud(44 if k % 4 else 36, .7), b, .20+.022*k*.6, 0, .5); put(clank(.15, .3), b+.31, .018, .3 if k % 2 else -.3, .4); b += max(.42, .98-.045*k); k += 1
def pad(t0, d, fs, g, a=.4, r=1.0):
    t = tt(d); x = np.zeros((2, len(t)))
    for f in fs:
        for c in (0, 1):
            for det in (-.35, .0, .42): ph = f*(1+det*.006*(1 if c else -1))*t+rng.random(); x[c] += 2*(ph % 1)-1
    x = np.array([lp(lp(c, 520), 900) for c in x]); e = np.minimum(1, t/a)*np.minimum(1, (d-t)/r).clip(0); i = int(t0*SR); s = (x*e).T*g; s = s[:N-i]; dry[i:i+len(s)] += s; wet[i:i+len(s)] += s*.5
pad(TS+.4, 5.2, (36.7,73.4), .030, 1.5, .6); pad(TS+5.6, 4.6, (36.7,73.4,110), .034, 1.2, .3); pad(TS+7.9, 2.2, (146.8,174.6), .020, 1.2, .2)
t = tt(1.3); put(whoosh(1.3, 200, 5000)*np.linspace(0, 1, len(t)), TS+10.1, .30, 0, .5)
pad(TS+11.41, 3.6, (36.7,55,73.4,110,146.8,220,293.7), .034, .02, 1.4); pad(TS+13.0, 2.2, (174.6,349.2), .020, .6, 1.2); put(thud(32, 1.8, 1.4), TS+11.41, .85, 0, .8)
# the crisp: silence, crunch, tidy little chime
def crunch():
    x = np.zeros(int(.22*SR))
    for _ in range(26): i = int(rng.exponential(.045)*SR); d = tt(.02); s = bp(rng.normal(size=len(d)), 1800, 11000)*np.exp(-d*320); x[i:i+len(s)] += (s[:max(0, len(x)-i)] if i < len(x) else 0)
    return x
put(crunch(), TS+17.04, .9, -.1, .2); put(whoosh(.4, 500, 5000), TS+17.06, .16, -.5)
# ---- second half: the same joints, played backwards along the film's variable-speed map ----
MAP = eval(src[src.index('REV_MAP = ')+10:].split('\n')[0]); REV0 = 25.5; CLOSE = REV0+MAP[-1][0]
def back(T): return REV0+float(np.interp(-T, [-b for _, b in MAP], [a for a, _ in MAP]))
def rjoint(n, t0, t1, sz, pan):
    if t1 > MAP[0][1]: return
    a, b = back(t1), back(t0); d = max(.16, b-a); put(servo(d*.92, 700/(.45+sz)*rng.uniform(.88,1.12), .8), a, .034*(.6+sz), pan, .25)
    if n != 'head': put(clank(sz, rng.uniform(.7,1.2)), b-.03, .060*(.35+sz), pan, .4)
for n, ks in TR.items():
    sz = SIZE.get(n, .22)
    for k_ in ks:
        if n in CEN: rjoint(n, k_[0], k_[1], sz, 0)
        else: rjoint(n, k_[0], k_[1], sz, .35); rjoint(n, k_[0]+.1, k_[1]+.1, sz, -.35)
t = tt(1.3); put(np.sin(2*np.pi*np.cumsum(660*np.exp(-t*1.9)+90)/SR)*np.exp(-t*2.2)*np.minimum(1, t/.02), back(10.4), .10, 0, .7)   # eyes go out
for T0, T1, f in ((7.2,5.0,96),(5.0,3.4,120),(3.05,1.95,150)): a, b = back(T0), back(T1); put(servo(b-a, f, 1.2), a, .13, 0, .3); put(whoosh(b-a, 120, 900), a, .09)
for T0, g in ((7.4,.4),(4.9,.55),(3.1,.35)): put(thud(44), back(T0), .6*g, 0, .5)
pad(REV0+.3, 5.4, (73.4,110,146.8), .020, 1.2, 1.4); pad(REV0+5.2, 3.2, (73.4,110,185), .018, .8, 1.0)
put(thud(40, 1.1), CLOSE-.02, .55, 0, .6); put(clank(1.3, 1.1), CLOSE-.02, .20, 0, .6)
for k_, (f, dt) in enumerate(((587.3,0),(392,.13))): d = .5; put(np.sin(2*np.pi*f*tt(d))*np.exp(-tt(d)*7), CLOSE+.25+dt, .11, 0, .5)
# motor restarts, turns, drives up to the lens, swallows the crisp
D = 37.1-CLOSE-.25; t = tt(D); rpm = np.interp(t, [0,.7,D], [.1,1,1.04]); near = np.interp(t, [0,1.2,2.0,D-.35,D], [.12,.22,.42,1.25,1.35]); ph = 2*np.pi*np.cumsum(172*rpm)/SR
m = sum(np.sin(ph*k_+k_)*a for k_, a in ((1,.5),(2,.42),(3,.2),(4,.18),(7,.10),(11,.06)))+bp(rng.normal(size=len(t)), 500, 5200)*.75*rpm
m *= near*np.minimum(1, t/.5)*np.minimum(1, (D-t)/.05); put(m, CLOSE+.25, .17, 0, .15); put(lp(rng.normal(size=len(t)), 240)*near*np.minimum(1, (D-t)/.05), CLOSE+.25, .5, 0, .1)
SUCK = 36.204
put(crunch(), SUCK, .8, 0, .15); put(whoosh(.32, 400, 7000), SUCK-.12, .34, 0, .1)
for k_ in range(5): put(clank(.06, 1.3), SUCK+.05+k_*.045, .05*(1-k_*.15), 0, .1)
for f, dt in ((659.3,0),(880,.15),(1318.5,.30)): d = 1.2; put((np.sin(2*np.pi*f*tt(d))+.25*np.sin(2*np.pi*3*f*tt(d))*np.exp(-tt(d)*9))*np.exp(-tt(d)*5), 37.45+dt, .12, 0, .6)
# room reverb, soft limiter
L = int(1.5*SR); t = np.arange(L)/SR; out = dry.copy()
for c in (0, 1): ir = lp(rng.normal(size=L), 5200)*np.exp(-t*4.6); ir[:int(.012*SR)] = 0; ir /= np.sqrt((ir**2).sum()); out[:, c] += fftconvolve(wet[:, c], ir)[:N]*.55
out = hp(out.T, 26).T; g = np.ones(N); g[:int(.25*SR)] = np.linspace(0, 1, int(.25*SR)); f0 = int(38.9*SR); g[f0:] = np.linspace(1, 0, N-f0)**2; out *= g[:, None]
out = np.tanh(out*1.55); out *= .89/np.abs(out).max(); wavfile.write('film.wav', SR, (out*32767).astype(np.int16))
r = [round(float(20*np.log10(np.sqrt((out[int(s*SR):int((s+1)*SR)]**2).mean())+1e-9)), 1) for s in range(39)]; print('rms dB per s', r)
