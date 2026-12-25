from playwright.sync_api import sync_playwright
import os,shutil
from pathlib import Path
os.chdir(Path(__file__).resolve().parent.parent)
Path('work').mkdir(exist_ok=True)
def launch(play):
 browser=play.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
 return browser
def load(browser,w,h):
 p=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
 p.on('pageerror',lambda err:print('ERROR',err,flush=True))
 p.on('console',lambda m:print(m.type,m.text[:260],flush=True) if m.type in ['error','warning'] else None)
 p.goto(Path('work/page.html').resolve().as_uri(),wait_until='load')
 try:p.wait_for_function('window.fitLab!==undefined',timeout=18000)
 except:
  print('load error',p.locator('#busy').text_content(),flush=True);p.screenshot(path='work/err.png');raise
 return p
if __name__=='__main__':
 with sync_playwright() as play:
  br=launch(play);p=load(br,1440,900);print(p.evaluate('fitLab.state'),flush=True)
  p.evaluate("document.getElementById('play').click()")
  def snap(n):
   p.wait_for_timeout(420);p.screenshot(path='work/'+n+'.png',timeout=16000)
  snap('desktop')
  p.set_viewport_size(dict(width=393,height=785))
  snap('phone');p.set_viewport_size(dict(width=1320,height=780))
  for i in sys.argv[1:]:
   p.evaluate('(i)=>fitLab.setView(i,true)',i);snap(i)
  br.close()
