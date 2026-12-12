/* شريط الموافقة على ملفات تعريف الارتباط + ربطه بـ Google Consent Mode v2
 * الحالة الافتراضية (denied) تُضبط في <head> قبل GTM؛ وهذا الملف يعرض الشريط ويرسل التحديث عند اختيار الزائر.
 * المفتاح: mmr_cookie_consent = {status:"granted"|"denied", expires:<ms>} بصلاحية 180 يوماً.
 * الإعلانات (ad_storage / ad_user_data / ad_personalization) تبقى denied دائماً. */
(function () {
  var KEY = "mmr_cookie_consent", DAYS = 180;
  var base = document.currentScript ? document.currentScript.src : location.href;
  var privacy = new URL("privacy-policy.html", base).href;

  function read() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.status && s.expires > Date.now()) return s; } catch (e) {}
    return null;
  }
  function save(status) {
    try { localStorage.setItem(KEY, JSON.stringify({ status: status, expires: Date.now() + DAYS * 864e5 })); } catch (e) {}
  }
  function update(status) {
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag("consent", "update", { analytics_storage: status });
  }

  var bar = null;
  function build() {
    bar = document.createElement("div");
    bar.className = "ck";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "ملفات تعريف الارتباط");
    bar.hidden = true;
    bar.innerHTML =
      '<div class="ck-in">' +
      '<p class="ck-t">نستخدم ملفات تعريف الارتباط التحليلية لفهم استخدام الموقع وتحسينه، ولا نستخدمها لأغراض إعلانية. ' +
      'يمكنك قبولها أو رفضها، وتغيير اختيارك في أي وقت من أسفل الصفحة. <a href="' + privacy + '">سياسة الخصوصية</a></p>' +
      '<div class="ck-b"><button type="button" class="btn primary" data-ck="granted">قبول</button>' +
      '<button type="button" class="btn outline" data-ck="denied">رفض</button></div></div>';
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ck]");
      if (!b) return;
      var s = b.getAttribute("data-ck");
      save(s); update(s); bar.hidden = true;
    });
    document.body.appendChild(bar);
  }
  function show() { if (!bar) build(); bar.hidden = false; }

  function init() {
    var saved = read();
    if (saved) update(saved.status); else show(); /* إعادة تطبيق الاختيار المحفوظ على Consent Mode */
    /* رابط تغيير الاختيار في التذييل */
    var host = document.querySelector("#footer .ministry-site");
    if (host && !host.querySelector(".ck-reopen")) {
      var a = document.createElement("a");
      a.href = "#cookie-settings"; a.className = "ck-reopen"; a.setAttribute("role", "button");
      a.textContent = "إعدادات ملفات تعريف الارتباط";
      a.addEventListener("click", function (e) { e.preventDefault(); show(); });
      host.appendChild(a);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
