/* نافذة عرض الفيديو: تفتح فيديو واحداً فقط، وإغلاقها يوقف التشغيل */
(function(){
  var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(m){return({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[m]})};
  var box=document.createElement("div");
  box.className="modal vmodal";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");
  box.innerHTML='<div class="m-box vm-box"></div>';
  document.body.appendChild(box);
  var inner=box.firstChild,lastFocus=null;
  function src(u){return "https://www.facebook.com/plugins/video.php?href="+encodeURIComponent(u)+"&show_text=false&width=1000&autoplay=true&mute=0"}

  var P=function(d){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="'+d+'"/></svg>'};
  var S=function(d){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'};
  var IC={
    share:S('<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/>'),
    mail:S('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>'),
    fb:P("M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a9 9 0 0 1 1.141.195v3.325a9 9 0 0 0-.653-.036 27 27 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.7 1.7 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647"),
    x:P("M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"),
    wa:P("M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"),
    tg:P("M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm4.962 7.224c.1-.002.321.023.465.14a.5.5 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024q-.159.037-5.061 3.345-.72.495-1.302.48c-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789q.04-.324.893-.663 5.247-2.286 6.998-3.014c3.332-1.386 4.025-1.627 4.476-1.635")
  };
  function shareHtml(d){
    var u=encodeURIComponent(d.url),t=encodeURIComponent(d.title),tu=encodeURIComponent(d.title+" "+d.url);
    var items=[["فيسبوك",IC.fb,"https://www.facebook.com/sharer/sharer.php?u="+u],["إكس",IC.x,"https://twitter.com/intent/tweet?url="+u+"&text="+t],["واتساب",IC.wa,"https://wa.me/?text="+tu],["تيليجرام",IC.tg,"https://t.me/share/url?url="+u+"&text="+t],["البريد",IC.mail,"mailto:?subject="+t+"&body="+u]];
    return '<div class="vsh" role="dialog" aria-label="مشاركة الفيديو"><div class="vsh-card"><button class="vsh-x" type="button" aria-label="إغلاق">×</button><h4>مشاركة الفيديو</h4><p>شارك هذا الفيديو عبر منصاتك المفضلة</p>'+
      '<div class="vsh-link"><input type="text" readonly value="'+esc(d.url)+'" aria-label="رابط الفيديو"><button type="button" class="vsh-copy">نسخ الرابط</button></div>'+
      '<div class="vsh-grid">'+items.map(function(i){return '<a href="'+esc(i[2])+'" target="_blank" rel="noopener"><i>'+i[1]+'</i><span>'+i[0]+'</span></a>'}).join("")+'</div></div></div>';
  }

  /* تشغيل تلقائي بالصوت عبر مشغّل فيسبوك (SDK)، مع بديل iframe إن تعذّر تحميله */
  var tok=0,sdkP=null,curP=null,curD=null;
  function loadSDK(){
    if(sdkP)return sdkP;
    sdkP=new Promise(function(res,rej){
      if(window.FB&&window.FB.XFBML){res(window.FB);return}
      var done=false,t=setTimeout(function(){if(!done){done=true;rej()}},3500);
      var prev=window.fbAsyncInit;
      window.fbAsyncInit=function(){try{FB.init({xfbml:false,version:"v19.0"})}catch(e){}if(prev)try{prev()}catch(e){}if(!done){done=true;clearTimeout(t);res(window.FB)}};
      var sc=document.createElement("script");sc.async=true;sc.defer=true;sc.crossOrigin="anonymous";sc.src="https://connect.facebook.net/ar_AR/sdk.js";
      sc.onerror=function(){if(!done){done=true;clearTimeout(t);rej()}};
      document.head.appendChild(sc);
    });
    sdkP["catch"](function(){sdkP=null});
    return sdkP;
  }
  function iframeFallback(hold,d){
    curP=null;curD=d;
    hold.innerHTML='<iframe src="'+src(d.url)+'" title="'+esc(d.title)+'" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen scrolling="no" frameborder="0"></iframe>';
  }
  function startPlayer(d){
    var my=++tok,hold=inner.querySelector(".fbhold");if(!hold)return;
    curP=null;curD=d;
    var failed=false;
    loadSDK().then(function(FB){
      if(my!==tok||!hold.isConnected)return;
      hold.innerHTML='<div class="fb-video" data-href="'+esc(d.url)+'" data-autoplay="true" data-allowfullscreen="true" data-show-text="false" data-show-captions="false" data-width="1000"></div>';
      var h=FB.Event.subscribe("xfbml.ready",function(m){
        if(my!==tok||m.type!=="video")return;
        var p=m.instance;if(!p)return;
        curP=p;
        try{p.unmute();p.setVolume&&p.setVolume(1)}catch(e){}
        try{p.play()}catch(e){}
      });
      FB.XFBML.parse(hold);
      /* إن لم يظهر المشغّل خلال ثوانٍ نستخدم الإطار العادي */
      setTimeout(function(){if(my===tok&&hold.isConnected&&!hold.querySelector("iframe")){iframeFallback(hold,d)}},4000);
    },function(){if(my===tok&&hold.isConnected)iframeFallback(hold,d)});
  }
  function open(card){
    var d=card.dataset;lastFocus=document.activeElement;
    inner.innerHTML='<button class="m-close" aria-label="إغلاق">×</button>'+
      '<div class="fbv'+(d.vertical==="1"?' vert':'')+'"><div class="fbhold"></div></div>'+
      '<div class="m-body"><h3>'+esc(d.title)+'</h3>'+(d.dateText?'<div class="meta"><span class="calendar-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3 10h18M8 15h3"/></svg></span> '+esc(d.dateText)+'</div>':'')+
      '<a class="vlink" href="'+esc(d.url)+'" target="_blank" rel="noopener">فتح على فيسبوك ↗</a></div>';
    box.classList.add("open");document.body.style.overflow="hidden";startPlayer(d);var kz=function(){if(window.kashida)window.kashida(inner)};kz();requestAnimationFrame(kz);setTimeout(kz,350);
    box.setAttribute("tabindex","-1");box.focus({preventScroll:true});
  }
  function close(){
    if(!box.classList.contains("open"))return;
    tok++;box.classList.remove("open");box.classList.remove("hv");inner.innerHTML=""; /* حذف الإطار يوقف الفيديو فوراً */
    document.body.style.overflow="";
    if(lastFocus&&lastFocus.focus)lastFocus.focus();
  }
  document.addEventListener("click",function(e){
    var sb=e.target.closest&&e.target.closest(".vmodal .vshare-btn");
    if(sb){var p=inner.querySelector(".vsh");p&&p.classList.add("open");var i=inner.querySelector(".vsh-copy");i&&i.focus();return}
    if(e.target.closest&&e.target.closest(".vmodal .vsh-x")||(e.target.classList&&e.target.classList.contains("vsh"))){var p2=inner.querySelector(".vsh");p2&&p2.classList.remove("open");return}
    var cp=e.target.closest&&e.target.closest(".vmodal .vsh-copy");
    if(cp){var inp=inner.querySelector(".vsh-link input");var done=function(){cp.textContent="✓ تم النسخ";cp.classList.add("done");setTimeout(function(){cp.textContent="نسخ الرابط";cp.classList.remove("done")},1800)};
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(inp.value).then(done,function(){inp.select();try{document.execCommand("copy")}catch(_){}done()})}else{inp.select();try{document.execCommand("copy")}catch(_){}done()}return}

    var c=e.target.closest&&e.target.closest(".vcard[data-url]");
    if(c&&!e.target.closest("a")){e.preventDefault();open(c);return}
    if(e.target.closest&&e.target.closest(".vmodal .m-close")||e.target===box)close();
  });
  /* زر الإغلاق يظهر فقط أثناء التمرير على الفيديو (mouseenter يصل من الإطار الخارجي أيضاً) */
  var hvT=null;
  function hv(on){clearTimeout(hvT);if(on)box.classList.add("hv");else hvT=setTimeout(function(){box.classList.remove("hv")},350)}
  box.addEventListener("mouseover",function(e){hv(!!(e.target.closest&&(e.target.closest(".fbv")||e.target.closest(".m-close"))))});
  box.addEventListener("mouseleave",function(){hv(false)});
  document.addEventListener("keydown",function(e){
    if(e.key==="Escape"){var sh=inner.querySelector(".vsh.open");if(sh){sh.classList.remove("open");return}close();}
    if(e.key==="Enter"&&e.target.classList&&e.target.classList.contains("vcard")&&e.target.dataset.url)open(e.target);
  });
})();
