(function(){
var IDS=["tripoli","zuwara","zawiya","misrata","sirte","benghazi","derna","tobruk"];
var NAMES=["طرابلس","زوارة","الزاوية","مصراتة","سرت","بنغازي","درنة","طبرق"];
var LAT="32.90,32.93,32.76,32.38,31.21,32.12,32.77,32.08",LON="13.18,12.08,12.73,15.09,16.59,20.07,22.64,23.98";
var U_MARINE="https://marine-api.open-meteo.com/v1/marine?latitude="+LAT+"&longitude="+LON+"&current=wave_height,sea_surface_temperature&timezone=auto";
var U_WIND="https://api.open-meteo.com/v1/forecast?latitude="+LAT+"&longitude="+LON+"&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kn&timezone=auto";
var KEY="mmr_wx_all",TTL=1800000,MAXSTALE=10800000;
var DIRS=["شمالية","شمالية شرقية","شرقية","جنوبية شرقية","جنوبية","جنوبية غربية","غربية","شمالية غربية"];
var nf=new Intl.NumberFormat("en-US",{maximumFractionDigits:1,minimumFractionDigits:1});
var ni=new Intl.NumberFormat("en-US",{maximumFractionDigits:0});
function ok(v){return typeof v==="number"&&isFinite(v)}
function dirName(d){return ok(d)?DIRS[Math.round(((d%360)+360)%360/45)%8]:""}
/* أخضر: موج < 1.2 م ورياح < 15 عقدة | برتقالي: موج 1.2–2.2 أو رياح 15–22 | أحمر: أعلى من ذلك */
function status(w,k){
  if(!ok(w)&&!ok(k))return["na","البيانات غير متاحة"];
  if((ok(w)&&w>2.2)||(ok(k)&&k>22))return["bad","غير ملائم للإبحار"];
  if((ok(w)&&w>=1.2)||(ok(k)&&k>=15))return["warn","يُنصح بالحذر"];
  if(!ok(w)||!ok(k))return["na","البيانات غير مكتملة"]; /* لا نعلن «ملائم» إلا بتوفر الموج والرياح معاً */
  return["ok","ملائم للإبحار"];
}
function get(u){
  var c=new AbortController(),t=setTimeout(function(){c.abort()},12000);
  return fetch(u,{signal:c.signal}).then(function(r){if(!r.ok)throw 0;return r.json()}).finally(function(){clearTimeout(t)});
}
function arr(j){return j?(Array.isArray(j)?j:[j]):null}
var pending=null;
function load(){
  var c=null;
  try{c=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
  if(c&&c.cities&&c.cities.length===8&&Date.now()-c.t<TTL)return Promise.resolve(c);
  if(pending)return pending;
  pending=Promise.all([get(U_MARINE).then(arr).catch(function(){return null}),get(U_WIND).then(arr).catch(function(){return null})]).then(function(r){
    pending=null;
    if(!r[0]&&!r[1])return c&&c.cities&&c.cities.length===8&&Date.now()-c.t<MAXSTALE?c:null; /* بيانات قديمة جداً لا تُعرض */
    var out=IDS.map(function(_,i){
      var m=r[0]&&r[0][i]&&r[0][i].current||{},w=r[1]&&r[1][i]&&r[1][i].current||{};
      return{wave:m.wave_height,sst:m.sea_surface_temperature,wind:w.wind_speed_10m,windDir:w.wind_direction_10m};
    });
    var d={t:Date.now(),cities:out};
    try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){}
    return d;
  });
  return pending;
}
function txt(el,s){var n=document.createElement(el);n.textContent=s;return n}
/* ---------- الشريط المتحرك ---------- */
var bar=document.getElementById("wxBar"),run=document.getElementById("wxRun");
function renderBar(d){
  if(!bar||!run)return;
  if(!d){
    var msg="نشرة الطقس البحري: يرجى متابعة تحديثات الأرصاد البحرية قبل الإبحار";
    run.className="run";run.textContent=msg;
    if(run.scrollWidth>run.parentElement.clientWidth+1){ /* لا تتسع في الشاشة الضيقة: تتحرك كبقية الشرائط */
      run.textContent="";
      [0,1].forEach(function(c){var s=txt("span",msg);if(c)s.setAttribute("aria-hidden","true");run.appendChild(s)});
      run.style.animationDuration=Math.max(30,Math.round(run.scrollWidth/2/55))+"s";run.className="run go";
    }
    return;
  }
  function sep(){var i=document.createElement("i");i.setAttribute("aria-hidden","true");i.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.5c2.5-2.5 5-2.5 7.500 0s5 2.500 7.500 0 3-1.700 5-.500M2 15.500c2.500-2.500 5-2.500 7.500 0s5 2.500 7.500 0 3-1.700 5-.500"/></svg>';return i}
  run.textContent="";
  for(var copy=0;copy<2;copy++){
    d.cities.forEach(function(c,i){
      var s=status(c.wave,c.wind),it=document.createElement("span");
      it.className="wi";
      if(copy)it.setAttribute("aria-hidden","true");
      it.appendChild(txt("b",NAMES[i]+":"));
      var parts=["الموج "+(ok(c.wave)?nf.format(c.wave)+" م":"--"),
        "الرياح "+(ok(c.wind)?ni.format(c.wind)+" عقدة"+(ok(c.windDir)?" ("+dirName(c.windDir)+")":""):"--"),
        "حرارة البحر "+(ok(c.sst)?nf.format(c.sst)+"°‎م":"--")];
      parts.forEach(function(p,j){if(j)it.appendChild(sep());it.appendChild(document.createTextNode(p))});
      var b=txt("em",s[1]);b.dataset.s=s[0];it.appendChild(b);
      run.appendChild(it);
    });
  }
  run.style.animationDuration=Math.max(60,Math.round(run.scrollWidth/2/55))+"s"; /* سرعة ≈ 55px/ث */
  run.className="run go";
}
/* ---------- بطاقة القسم الخدمي ---------- */
var sel=document.getElementById("mwCity");
function $(i){return document.getElementById(i)}
function renderCard(d){
  var g=$("mwGrid");if(!g)return;
  var b=$("mwBadge");
  if(!d){b.dataset.s="na";b.textContent="تعذّر تحميل البيانات";g.setAttribute("aria-busy","false");return}
  var c=d.cities[IDS.indexOf(sel.value)]||{},s=status(c.wave,c.wind);
  $("mwWave").textContent=ok(c.wave)?nf.format(c.wave)+" م":"--";
  $("mwWind").textContent=ok(c.wind)?ni.format(c.wind)+" عقدة":"--";
  $("mwWindS").textContent=ok(c.windDir)?"رياح "+dirName(c.windDir):" ";
  $("mwTemp").textContent=ok(c.sst)?nf.format(c.sst)+"°‎م":"--";
  b.dataset.s=s[0];b.textContent=s[1]==="غير ملائم للإبحار"?"غير ملائم للقوارب الصغيرة":s[1];
  var t=new Date(d.t);$("mwUpd").textContent="آخر تحديث "+("0"+t.getHours()).slice(-2)+":"+("0"+t.getMinutes()).slice(-2);
  g.setAttribute("aria-busy","false");
}
var last=null;
function go(){load().then(function(d){last=d;renderBar(d);if(sel)renderCard(d)})}
if(sel)sel.addEventListener("change",function(){if(last)renderCard(last);else go()});
/* تأجيل الجلب إلى وقت الخمول لعدم التأثير على التحميل الأولي */
if("requestIdleCallback"in window)requestIdleCallback(go,{timeout:2500});else setTimeout(go,1200);
})();
