from test import *
from math import isclose
with sync_playwright() as play:
 br=launch(play)
 p=load(br,1366,830);errors=[];p.on('pageerror',lambda err:errors.append(str(err)))
 def state():return p.evaluate('fitLab.state')
 def do(s):return p.evaluate('()=>{const $=id=>document.getElementById(id), val=(id,v)=>{let r=$(id);r.value=v;r.dispatchEvent(new Event("input"))};'+s+'}')
 def snap(s):
  p.wait_for_timeout(650);p.screenshot(path='work/'+s+'.png',timeout=32000)
 do("$('play').click()");print('nodes',state()['parts'],flush=True)
 for i in range(6):
  do("$('presets').children[%d].click()"%i);st=state();q=st['sim'];print('Preset',i,q,flush=True)
  assert st['mode']==i and st['lock']==(i==4)
  assert isclose(q['wheel']*(89/26)*(54/22),q['motor'])
  if i==4:assert isclose(q['rpm'],q['wheel']*(89/26)*(33/41)) and q['pm']==0
  if i==5:assert q['pb']<0 and q['pm']<0
  if i==3:assert q['pb']>0 and q['pm']<=80
  if i in [0,1,5]:assert q['rpm']==0
 do("fitLab.setMode(4);val('assist',15)");q=state()['sim'];assert state()['mode']==4 and q['pm']==15 and q['pb']>15 and q['ib']>0 and q['vbus']>q['vbat']
 do("val('assist',-10)");q=state()['sim'];assert q['pm']==-10 and q['pb']<0 and q['ib']<0
 do("fitLab.setMode(4)");q=state()['sim'];assert q['pm']==0 and abs(q['vbus']-q['vbat'])<1e-9
 do("fitLab.setMode(3)");q=state()['sim'];assert 160<q['vbat']<190 and q['vbus']==570
 do("val('speed',83);val('pedal',89)");assert state()['mode']==3
 do("val('brake',44)");assert state()['mode']==5
 do("fitLab.setMode(2);val('scrub',280);$('step').click()");assert abs((state()['e']*180/3.14159265359)%720-290)<.01
 do("val('cover',100)");snap('case')
 do("val('cover',0);val('explode',76)");snap('explosion')
 do("$('cutreset').click();document.querySelector('[data-axis=X]').click();val('cut',63);$('flip').click()");snap('cut')
 do("fitLab.setView('dual',true);val('explode',78)");snap('separated')
 do("$('list').click();val('find','永磁转子');$('partlist').firstChild.click();$('solo').click()")
 assert state()['visible']==1
 do("$('back').click();fitLab.select(5);$('hideOne').click();$('restore').click()")
 do("fitLab.setView('gear',true);fitLab.setMode(4);$('play').click()")
 p.wait_for_timeout(600);assert state()['e']>0
 do("$('play').click();$('reset').click();$('play').click()")
 for w,h in [(1366,768),(1440,900),(1280,720),(390,844),(844,390)]:
  p.set_viewport_size({'width':w,'height':h})
  print(w,h,do("return ['left','right','viewer','stage','mbar'].map(i=>[$(i).clientHeight,$(i).scrollHeight,$(i).clientWidth,$(i).scrollWidth])"),flush=True)
  if w==390:
   do("$('mpreset').children[4].click();$('mpanel').click()");assert state()['mode']==4;assert p.locator('#right').is_visible()
   do("$('over').click();$('openL').click();$('nav').children[2].firstChild.click();val('mex',66)")
   assert state()['section']=='dual';snap('phone2')
  if h==390:snap('landscape')
 assert not errors, errors
 print("Browser smoke checks passed.",flush=True)
 br.close()
