(function(){
  var root=document.documentElement; root.className+=' js';
  if('speechSynthesis' in window){ root.className+=' can-tts'; }

  // 今天
  try{
    var today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'}).format(new Date());
    var el=document.querySelector('.day[data-date="'+today+'"]');
    if(el){
      el.className+=' today';
      var card=document.getElementById('todaycard');
      card.href='#'+el.id;
      card.innerHTML='<small>今天 '+el.querySelector('.w').textContent+' '+el.querySelector('.n').textContent+' 日</small><b>'+el.querySelector('h3').textContent+'</b>';
      card.hidden=false;
    }
  }catch(e){}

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
    if(ok){ btn.className+=' done'; }
    setTimeout(function(){ btn.textContent=old; btn.className=btn.className.replace(' done',''); },1600);
  }
  document.addEventListener('click',function(ev){
    var t=ev.target; if(!t.closest) return;
    var btn=t.closest('.copy');
    if(btn){
      var text=btn.getAttribute('data-copy');
      if(!text){ var src=document.getElementById(btn.getAttribute('data-copy-from')); text=src?src.textContent:''; }
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(function(){flash(btn,true);},function(){flash(btn,fallbackCopy(text));});
      }else{ flash(btn,fallbackCopy(text)); }
      return;
    }
    // 没有录音时用系统语音朗读
    var say=t.closest('.say');
    if(say){
      var synth=window.speechSynthesis; if(!synth) return;
      var playing=say.getAttribute('data-on')==='1';
      synth.cancel();
      var all=document.querySelectorAll('.say'); for(var i=0;i<all.length;i++){ all[i].textContent='朗读'; all[i].removeAttribute('data-on'); }
      if(playing) return;
      var u=new SpeechSynthesisUtterance(say.parentNode.getAttribute('data-say'));
      u.lang='zh-CN'; u.rate=0.95;
      var vs=synth.getVoices(), pick=null;
      for(var j=0;j<vs.length;j++){ if(/Xiaoxiao|晓晓/.test(vs[j].name)){ pick=vs[j]; break; } }
      if(!pick){ for(var k=0;k<vs.length;k++){ if(/^zh[-_]CN/i.test(vs[k].lang)){ pick=vs[k]; break; } } }
      if(pick) u.voice=pick;
      u.onend=u.onerror=function(){ say.textContent='朗读'; say.removeAttribute('data-on'); };
      say.textContent='停止'; say.setAttribute('data-on','1');
      synth.speak(u);
    }
  });

  // 同时只放一段录音
  document.addEventListener('play',function(ev){
    var a=document.querySelectorAll('audio');
    for(var i=0;i<a.length;i++){ if(a[i]!==ev.target){ a[i].pause(); } }
  },true);

  // 记住勾选
  var boxes=document.querySelectorAll('.checks input[type=checkbox]');
  for(var i=0;i<boxes.length;i++){(function(b){
    var key='sh11-'+b.id;
    try{ if(localStorage.getItem(key)==='1'){ b.checked=true; } }catch(e){}
    b.addEventListener('change',function(){ try{ localStorage.setItem(key,b.checked?'1':'0'); }catch(e){} });
  })(boxes[i]);}
})();
