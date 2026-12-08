(function(){
  var root=document.documentElement;
  root.className+=' js spa';
  if('speechSynthesis' in window){ root.className+=' can-tts'; }
  function $(id){ return document.getElementById(id); }
  function all(sel,el){ return Array.prototype.slice.call((el||document).querySelectorAll(sel)); }
  function store(k,v){ try{ if(v===undefined){ return localStorage.getItem(k); } localStorage.setItem(k,v); }catch(e){ return null; } }

  var sections=all('main > section');
  var dayEls=all('.day'), chips=all('.dchip'), daylist=$('daylist');
  var todayStr='';
  try{ todayStr=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'}).format(new Date()); }catch(e){}
  var first=dayEls[0].getAttribute('data-date'), last=dayEls[dayEls.length-1].getAttribute('data-date');
  var todayEl=null;
  dayEls.forEach(function(d){ if(d.getAttribute('data-date')===todayStr){ todayEl=d; d.className+=' today'; } });
  chips.forEach(function(c){ if(c.getAttribute('data-date')===todayStr){ c.className+=' today'; } });

  // 首页的大卡片：出发前倒计时，途中显示今天
  (function(){
    var now=$('now'); if(!now||!todayStr) return;
    function days(a,b){ return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000); }
    if(todayEl){
      now.href='#'+todayEl.id;
      now.innerHTML='<small>今天 '+todayEl.querySelector('.w').textContent+' '+todayEl.querySelector('.n').textContent+' 日</small><b>'+
        todayEl.querySelector('h3').textContent+'</b><span>'+todayEl.querySelector('.who').textContent+'。点开看安排</span>';
    }else if(todayStr<first){
      now.href='#before';
      now.innerHTML='<small>12月23日 周三 12:20 从关西起飞</small><b>还有 '+days(todayStr,first)+' 天出发</b><span>点开看出发前要做的事</span>';
    }else if(todayStr>last){
      now.innerHTML='<small>12月23日 到 1月2日</small><b>行程结束了</b><span>点开回看每天的安排</span>';
    }
  })();

  // 一次只看一部分
  var curDay=null;
  function selectDay(id){
    var el=id?$(id):null;
    if(!el){ el=todayEl||dayEls[0]; }
    curDay=el;
    dayEls.forEach(function(d){ d.classList.toggle('sel',d===el); });
    chips.forEach(function(c){
      var on=('d'+c.getAttribute('data-date'))===el.id; c.classList.toggle('sel',on);
      if(on&&c.scrollIntoView){ try{ c.scrollIntoView({block:'nearest',inline:'center'}); }catch(e){} }
    });
    var i=dayEls.indexOf(el);
    $('dprev').disabled=(i<=0); $('dnext').disabled=(i>=dayEls.length-1);
  }
  function route(){
    var h=decodeURIComponent(location.hash.slice(1))||'home', sec=h, day=null;
    if(/^d20/.test(h)){ sec='days'; day=h; }
    if(!$(sec)||sections.indexOf($(sec))<0){ sec='home'; }
    sections.forEach(function(s){ s.classList.toggle('on',s.id===sec); });
    all('[data-sec]').forEach(function(a){ a.classList.toggle('on',a.getAttribute('data-sec')===sec); });
    $('bartitle').textContent=$(sec).getAttribute('data-title');
    if(sec==='days'){
      if(day){ daylist.classList.add('one'); $('dall').textContent='看全部'; }
      selectDay(day||(curDay&&curDay.id));
    }
    root.classList.remove('nav-open');
    window.scrollTo(0,0);
  }
  daylist.classList.add('one');
  window.addEventListener('hashchange',route);
  route();

  $('dprev').onclick=function(){ var i=dayEls.indexOf(curDay); if(i>0){ location.hash=dayEls[i-1].id; } };
  $('dnext').onclick=function(){ var i=dayEls.indexOf(curDay); if(i<dayEls.length-1){ location.hash=dayEls[i+1].id; } };
  $('dall').onclick=function(){
    var one=daylist.classList.toggle('one'); this.textContent=one?'看全部':'一天一页';
  };

  // 侧边栏
  $('menu').onclick=function(){ root.classList.toggle('nav-open'); };
  $('more').onclick=function(){ root.classList.toggle('nav-open'); };
  $('shade').onclick=function(){ root.classList.remove('nav-open'); };
  $('nav').addEventListener('click',function(ev){ if(ev.target.closest('a')){ root.classList.remove('nav-open'); } });

  // 字放大
  var big=$('bigtext');
  function setBig(on){ root.classList.toggle('big',on); big.textContent=on?'字恢复原样':'字放大'; store('sh11-big',on?'1':'0'); }
  if(store('sh11-big')==='1'){ setBig(true); }
  big.onclick=function(){ setBig(!root.classList.contains('big')); };

  // 手机上先把清单类的卡片收起来
  if(window.matchMedia&&window.matchMedia('(max-width:999px)').matches){
    all('#lists details.fold, #before details.fold').forEach(function(d){ d.removeAttribute('open'); });
  }

  // 复制
  function fallbackCopy(text){
    var ta=document.createElement('textarea'); ta.value=text;
    ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.top='0'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0,text.length);
    var ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
    document.body.removeChild(ta); return ok;
  }
  function flash(btn,ok){
    var old=btn.getAttribute('data-label')||btn.textContent;
    btn.setAttribute('data-label',old);
    btn.textContent=ok?'已复制':'请长按文字复制';
    if(ok){ btn.classList.add('done'); }
    setTimeout(function(){ btn.textContent=old; btn.classList.remove('done'); },1600);
  }

  // 没有录音时用系统语音
  function speak(say){
    var synth=window.speechSynthesis; if(!synth) return;
    var playing=say.getAttribute('data-on')==='1';
    synth.cancel();
    all('.say').forEach(function(b){ b.textContent='朗读'; b.removeAttribute('data-on'); });
    if(playing) return;
    var u=new SpeechSynthesisUtterance(say.parentNode.getAttribute('data-say'));
    u.lang='zh-CN'; u.rate=0.95;
    var vs=synth.getVoices(), pick=null, i;
    for(i=0;i<vs.length;i++){ if(/Xiaoxiao|晓晓/.test(vs[i].name)){ pick=vs[i]; break; } }
    if(!pick){ for(i=0;i<vs.length;i++){ if(/^zh[-_]CN/i.test(vs[i].lang)){ pick=vs[i]; break; } } }
    if(pick) u.voice=pick;
    u.onend=u.onerror=function(){ say.textContent='朗读'; say.removeAttribute('data-on'); };
    say.textContent='停止'; say.setAttribute('data-on','1');
    synth.speak(u);
  }

  document.addEventListener('click',function(ev){
    var t=ev.target; if(!t.closest) return;
    var btn=t.closest('.copy');
    if(btn){
      var text=btn.getAttribute('data-copy');
      if(!text){ var src=$(btn.getAttribute('data-copy-from')); text=src?src.textContent:''; }
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(function(){flash(btn,true);},function(){flash(btn,fallbackCopy(text));});
      }else{ flash(btn,fallbackCopy(text)); }
      return;
    }
    var say=t.closest('.say'); if(say){ speak(say); }
  });

  // 录音：同时只放一段；“从头连着听”用同一个播放器换着放
  var clips=all('.listen audio'), player=null, idx=-1;
  document.addEventListener('play',function(ev){
    clips.forEach(function(a){ if(a!==ev.target){ a.pause(); } });
    if(player&&ev.target!==player){ stopAll(); }
  },true);
  function clipTitle(a){
    var d=a.closest('.day'); if(d){ return d.querySelector('.w').textContent+' '+d.querySelector('.n').textContent+' 日，'+d.querySelector('h3').textContent; }
    return a.closest('section').getAttribute('data-title');
  }
  function playAt(i){
    if(i>=clips.length){ stopAll(); return; }
    idx=i; var a=clips[i], d=a.closest('.day');
    var target='#'+(d?d.id:a.closest('section').id);
    if(location.hash!==target){ location.hash=target; }
    $('minititle').textContent='正在朗读：'+clipTitle(a);
    $('mini').hidden=false;
    player.src=a.getAttribute('src');
    var pr=player.play(); if(pr&&pr.catch){ pr.catch(function(){ stopAll(); }); }
  }
  function stopAll(){
    if(player){ player.pause(); }
    idx=-1; $('mini').hidden=true; $('playall').textContent='从头连着听';
  }
  var pa=$('playall');
  if(!clips.length){ pa.style.display='none'; }
  pa.onclick=function(){
    if(idx>=0){ stopAll(); return; }
    if(!player){
      player=new Audio(); player.preload='auto';
      player.addEventListener('ended',function(){ if(idx>=0){ playAt(idx+1); } });
      player.addEventListener('error',function(){ if(idx>=0){ playAt(idx+1); } });
    }
    clips.forEach(function(a){ a.pause(); });
    pa.textContent='停止朗读';
    playAt(0);
  };
  $('ministop').onclick=stopAll;

  // 清单：记住勾选，显示进度
  var boxes=all('.checks input[type=checkbox]');
  var cards=[];
  all('.card').forEach(function(c){
    var bs=all('.checks input',c); if(!bs.length) return;
    var h=c.querySelector('summary h3')||c.querySelector('h3'); if(!h) return;
    var cnt=document.createElement('span'); cnt.className='cnt';
    if(c.tagName==='DETAILS'){ c.querySelector('summary').appendChild(cnt); } else { h.appendChild(cnt); }
    cards.push({bs:bs,cnt:cnt});
  });
  var lists=$('lists'), prog=document.createElement('div');
  prog.className='prog';
  prog.innerHTML='<b></b><div class="barline"><u></u></div><button type="button">只看没勾的</button>';
  lists.insertBefore(prog,lists.querySelector('.grid'));
  var lb=all('.checks input',lists);
  prog.querySelector('button').onclick=function(){
    var on=lists.classList.toggle('todo-only'); this.classList.toggle('on',on); this.textContent=on?'看全部':'只看没勾的';
    if(on){ all('details.fold',lists).forEach(function(d){ d.setAttribute('open',''); }); }
  };
  function refresh(){
    cards.forEach(function(c){
      var n=c.bs.filter(function(b){ return b.checked; }).length;
      c.cnt.textContent=n+'/'+c.bs.length; c.cnt.classList.toggle('full',n===c.bs.length);
    });
    var n=lb.filter(function(b){ return b.checked; }).length;
    prog.querySelector('b').textContent='已勾 '+n+' / '+lb.length;
    prog.querySelector('u').style.width=(lb.length?Math.round(100*n/lb.length):0)+'%';
  }
  boxes.forEach(function(b){
    var key='sh11-'+b.id;
    if(store(key)==='1'){ b.checked=true; }
    b.closest('li').classList.toggle('done',b.checked);
    b.addEventListener('change',function(){ store(key,b.checked?'1':'0'); b.closest('li').classList.toggle('done',b.checked); refresh(); });
  });
  refresh();
})();
