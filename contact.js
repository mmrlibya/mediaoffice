(function(){
const WEB3FORMS_ACCESS_KEY = "76f3cdbb-5b25-4bca-8471-5960c30b7186";
const form=document.getElementById("contactForm");
if(!form)return;
const btn=document.getElementById("c-send"),box=document.getElementById("c-status");
const label=btn.textContent;
if(new URLSearchParams(location.search).get("subject")==="media")form.elements.topic.value="استفسار إعلامي / صحفي";
const emailRe=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function show(kind,msg){box.className="c-status "+kind;box.textContent=msg;box.hidden=false}
function invalid(el,msg){el.setAttribute("aria-invalid","true");show("err",msg);el.focus()}
form.addEventListener("input",e=>e.target.removeAttribute&&e.target.removeAttribute("aria-invalid"));
form.addEventListener("submit",async e=>{
  e.preventDefault();
  box.hidden=true;
  form.querySelectorAll("[aria-invalid]").forEach(x=>x.removeAttribute("aria-invalid"));
  const f=form.elements;
  const name=f.name.value.trim(),email=f.email.value.trim(),msg=f.message.value.trim();
  if(!name)return invalid(f.name,"يرجى كتابة الاسم الكامل.");
  if(!emailRe.test(email))return invalid(f.email,"يرجى إدخال بريد إلكتروني صحيح.");
  if(!msg)return invalid(f.message,"يرجى كتابة نص الرسالة.");
  btn.disabled=true;btn.textContent="جاري الإرسال...";
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
  try{
    const res=await fetch("https://api.web3forms.com/submit",{
      method:"POST",
      headers:{"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify({
        access_key:WEB3FORMS_ACCESS_KEY,
        subject:"رسالة جديدة من موقع المكتب: "+f.topic.value,
        from_name:name,
        name:name,
        role:f.role.value.trim(),
        email:email,
        phone:f.phone.value.trim(),
        topic:f.topic.value,
        message:msg,
        botcheck:f.botcheck.checked
      }),
      signal:ctl.signal
    });
    const data=await res.json().catch(()=>({}));
    if(res.ok&&data.success){
      form.reset();
      show("ok","تم إرسال رسالتك بنجاح. سيتواصل معك مكتب الإعلام والتواصل في أقرب وقت ممكن.");
    }else throw new Error(data.message||"failed");
  }catch(err){
    show("err","تعذّر إرسال الرسالة. تحقق من اتصالك بالإنترنت وأعد المحاولة، أو راسلنا مباشرة على mediaoffice@mmr.gov.ly");
  }finally{
    clearTimeout(timer);btn.disabled=false;btn.textContent=label;
  }
});
})();
