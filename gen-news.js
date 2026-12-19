#!/usr/bin/env node
/*
 * gen-news.js — يولّد صفحات مستقلة كاملة لمحرّكات البحث:
 *   - صفحة مقال لكل خبر في n/{id}.html          (المصدر: window.NEWS في site-data.js)
 *   - صفحة لكل قرار/وثيقة في d/{اسم-الملف}.html  (المصدر: window.DOCS في site-data.js)
 *   ويُنشئ لكل صفحة صورة مشاركة JPG (1200×630، ≤150KB) في images/og/ تُستخدم في og:image وtwitter:image
 *   ثم يحدّث sitemap.xml وrobots.txt
 *
 * التشغيل (من جذر الموقع):   node gen-news.js
 *
 * كلما أضفت خبراً أو قراراً في site-data.js شغّل السكربت ثم ارفع:
 *   n/ ، d/ ، v/ ، images/og/ ، sitemap.xml ، robots.txt
 *
 * الترويسة والتذييل يُؤخذان من directory.html تلقائياً، فأي تعديل عليهما ينعكس على المقالات عند إعادة التوليد.
 * ملاحظة: gen-share.js القديم (صفحات التحويل) لم يعد مستخدماً.
 */
const fs = require("fs");
const path = require("path");
global.window = {};
require("./site-data.js");

const SITE_URL = "https://mmr.id.ly/";
const GTM = "GTM-59SBSWPT";
const SITE = window.SITE || {};
const NEWS = (window.NEWS || []).slice().sort((a, b) => b.date.localeCompare(a.date));
const OFFICE = SITE.office || "مكتب الإعلام والتواصل";
const MINISTRY = SITE.ministry || "وزارة الثروة البحرية";
const MIN_SUB = SITE.ministrySub || MINISTRY;
const BRAND_TITLE = `${OFFICE} | ${MINISTRY}`;

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
const flat = t => String(t || "").replace(/\s+/g, " ").trim();
const cut = (t, n = 160) => { t = flat(t); if (t.length <= n) return t; t = t.slice(0, n); return t.slice(0, t.lastIndexOf(" ")) + "…"; };
const abs = u => /^https?:/.test(u) ? u : SITE_URL + String(u).replace(/^\.?\//, "");
const paras = n => (Array.isArray(n.content) ? n.content : [n.content || n.summary || ""]).map(flat).filter(Boolean);
const rich = s => { const e = esc(s), i = e.indexOf(":"); return i > 0 && i < 40 ? `<b>${e.slice(0, i + 1)}</b>${e.slice(i + 1)}` : e; };
/* محتوى الخبر: فقرة عادية، أو "## عنوان" لعنوان فرعي، أو "- نص" لعنصر في قائمة نقطية */
const bodyHtml = ps => { const out = []; let ul = []; const fl = () => { if (ul.length) { out.push(`<ul>${ul.join("")}</ul>`); ul = []; } };
  for (const p of ps) { if (p.startsWith("## ")) { fl(); out.push(`<h2>${esc(p.slice(3))}</h2>`); } else if (p.startsWith("- ")) ul.push(`<li class="g-rich">${rich(p.slice(2))}</li>`); else { fl(); out.push(`<p>${esc(p)}</p>`); } }
  fl(); return out.join("\n      "); };
const fmtDate = d => { try { return new Intl.DateTimeFormat("ar-LY-u-nu-latn", { year: "numeric", month: "long", day: "numeric" }).format(new Date(d + "T00:00:00")); } catch (e) { return d; } };

/* أبعاد الصورة (WebP/JPEG/PNG) لتفادي اهتزاز الصفحة أثناء التحميل */
function imageSize(file) {
  try {
    const b = fs.readFileSync(file);
    if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
      const t = b.toString("ascii", 12, 16);
      if (t === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      if (t === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
      if (t === "VP8L") { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1];
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
  } catch (e) { /* الصورة غير موجودة محلياً */ }
  return null;
}

/* ---------- الترويسة والتذييل من directory.html ---------- */
const dir = fs.readFileSync("directory.html", "utf8");
const take = (re, what) => { const m = dir.match(re); if (!m) throw new Error("لم أجد " + what + " في directory.html"); return m[0]; };
const rel = html => html
  .replace(/\s+aria-current="page"/g, "")
  .replace(/(href|src)="([^"]*)"/g, (all, attr, v) => {
    if (/^(https?:|mailto:|tel:|viber:|#|data:|\/\/)/.test(v)) return all;
    if (v === "./") return `${attr}="../"`;
    return `${attr}="../${v.replace(/^\.\//, "")}"`;
  });
const headerHtml = rel(take(/<header class="top"[\s\S]*?<\/header>/, "الترويسة"))
  .replace('<small id="brandMin"></small>', `<small id="brandMin">${esc(MIN_SUB)}</small>`);
const footerHtml = rel(take(/<footer id="footer">[\s\S]*?<\/footer>/, "التذييل"));
/* شريط الأخبار + الطقس البحري: الأخبار تُرسَم ثابتة في HTML (بلا JS ولا طلبات ولا قفزة)، والطقس يُحدَّث بـ weather.js المؤجَّل */
const tkRaw = take(/<div class="tk-block">[\s\S]*?(?=<main)/, "كتلة الشريطين");
const tkItems = [0, 1].map(copy => NEWS.slice(0, 6).map(n =>
  `<a href="/n/${encodeURIComponent(n.id)}.html"${copy ? ' tabindex="-1" aria-hidden="true"' : ""}>${esc(n.title)}</a>`).join("")).join("");
const tickerHtml = tkRaw
  .replace(/href="prices\.html"/g, 'href="../prices.html"')
  .replace(' hidden data-home="./"', "")
  .replace('<div class="run" id="tickerRun"></div>', `<div class="run" id="tickerRun">${tkItems}</div>`);
const toTopHtml = '<button class="to-top" id="toTop" aria-label="أعلى الصفحة">↑</button>';
const cssVer = (dir.match(/site\.css\?v=(\d+)/) || [, "1"])[1];
const weatherVer = (dir.match(/weather\.js\?v=(\d+)/) || [, "1"])[1];
const tickerVer = (dir.match(/ticker\.css\?v=(\d+)/) || [, "1"])[1];
const favicons = (dir.match(/<link rel="icon"[\s\S]*?<link rel="me"[^>]*>/) || [""])[0]
  .replace(/(href)="([^"#]*)"/g, (a, k, v) => /^(https?:)/.test(v) ? a : `${k}="../${v}"`);
const brandStyle = (dir.match(/<style>[\s\S]*?<\/style>/) || [""])[0];

const CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>';

/* ---------- هيكل الصفحة المشترك (GTM + SEO + ترويسة + تذييل) ---------- */
function shell(o) {
  const size = o.imgSize;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl" class="article-page">
<head>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}

  (function() {
    var consentStatus = 'denied';
    try {
      var saved = JSON.parse(localStorage.getItem('mmr_cookie_consent'));
      if (saved && saved.status && saved.expires > Date.now()) {
        consentStatus = saved.status;
      } else {
        localStorage.removeItem('mmr_cookie_consent');
      }
    } catch (e) {}

    gtag('consent', 'default', {
      'analytics_storage': consentStatus,
      'ad_storage': 'denied',
      'ad_user_data': 'denied',
      'ad_personalization': 'denied',
      'wait_for_update': 500
    });
  })();
</script>
<!-- Google Tag Manager (مؤجَّل: بعد 1.5 ثانية من اكتمال التحميل أو عند أول تفاعل) -->
<script>window.dataLayer=window.dataLayer||[];(function(){var done=0,ev=["scroll","touchstart","mousemove","keydown"];function go(){if(done)return;done=1;ev.forEach(function(e){removeEventListener(e,go)});dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtm.js?id=${GTM}";document.head.appendChild(s)}ev.forEach(function(e){addEventListener(e,go,{passive:true})});addEventListener("load",function(){setTimeout(go,1500)})})();</script>
<!-- End Google Tag Manager -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)} | ${esc(OFFICE)}</title>
<meta name="description" content="${esc(o.desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${o.url}">
<meta property="og:type" content="article">
<meta property="og:locale" content="ar_AR">
<meta property="og:site_name" content="${esc(BRAND_TITLE)}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${o.url}">
<meta property="og:image" content="${o.og}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:published_time" content="${o.date}">
<meta property="article:modified_time" content="${o.date}">
<meta property="article:section" content="${esc(o.section)}">
<meta property="article:publisher" content="https://www.facebook.com/MMRLibya">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.desc)}">
<meta name="twitter:image" content="${o.og}">
<meta name="theme-color" content="#2f2f55">
<script type="application/ld+json">${JSON.stringify(o.ld).replace(/</g, "\\u003c")}</script>
<link rel="stylesheet" href="../site.css?v=202612191900${cssVer}">
<script>(function(d){var h=d.documentElement,f=d.fonts;if(!f||!f.load)return;h.className+=" fp";var t=setTimeout(done,1200);function done(){clearTimeout(t);h.className=h.className.replace(/\\s*\\bfp\\b/,"")}Promise.all(["400","500","600","700"].map(function(w){return f.load(w+" 1em 'Readex Pro'")}).concat(f.load("400 1em 'Ara Hamah AlFidaa'"))).then(done,done)})(document)</script>
${brandStyle}
<link rel="stylesheet" href="../ticker.css?v=202612191900${tickerVer}">
<link rel="stylesheet" href="../article.css?v=202612092200${cssVer}">
${favicons}
</head>
<body>
<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM}"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->

${headerHtml}
${tickerHtml}<main class="container article-main">
${o.main}
  <a class="directory-return btn primary" href="../">العودة إلى الرئيسية</a>
</main>
${footerHtml}
${toTopHtml}
<script src="../share.js?v=4"></script>
<script>
(function(){
  var box=document.getElementById("shareBox");
  if(box&&window.mmrShare)box.innerHTML=mmrShare.html({url:${JSON.stringify(o.url)},title:${JSON.stringify(o.title)},image:${JSON.stringify(o.shareImage)}});
  var nav=document.getElementById("nav"),burger=document.getElementById("burger");
  burger.setAttribute("aria-controls","nav");burger.setAttribute("aria-expanded","false");
  burger.onclick=function(){burger.setAttribute("aria-expanded",String(nav.classList.toggle("open")))};
  nav.onclick=function(e){if(e.target.closest("a")){nav.classList.remove("open");burger.setAttribute("aria-expanded","false")}};
  document.addEventListener("click",function(e){
    if(!nav.classList.contains("open"))return;
    if(e.target.closest("#nav")||e.target.closest("#burger"))return;
    nav.classList.remove("open");burger.setAttribute("aria-expanded","false");
  });
  var header=document.getElementById("top"),toTop=document.getElementById("toTop");
  function st(){header.classList.toggle("scrolled",scrollY>40);var v=scrollY>600;toTop.classList.toggle("show",v);toTop.disabled=!v}
  st();addEventListener("scroll",st,{passive:true});
  toTop.onclick=function(){scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})};
  function k(){if(window.kashida)kashida(document.querySelector("main"))}
  addEventListener("load",function(){setTimeout(k,50)});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(k);
})();
</script>
<script src="../text-layout.js?v=202612190100"></script>
<script defer src="../weather.js?v=${weatherVer}"></script>
<script defer src="../cookie-consent.js?v=3"></script>
</body>
</html>
`;
}

const PUBLISHER = () => ({ "@type": "Organization", name: `${OFFICE} - ${MINISTRY}`, url: SITE_URL, logo: { "@type": "ImageObject", url: SITE_URL + "images/logo.png" } });
const crumbsLd = (items) => ({ "@type": "BreadcrumbList", itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it[0], item: it[1] })) });
const crumbsHtml = (mid, midHref, last) => `  <nav class="art-crumbs" aria-label="مسار التنقل"><a href="../">الرئيسية</a><span aria-hidden="true">‹</span><a href="${midHref}">${esc(mid)}</a><span aria-hidden="true">‹</span><span aria-current="page">${esc(last)}</span></nav>`;


/* ---------- صور المشاركة الاجتماعية (JPG 1200×630 ≤ 150KB في images/og/) ---------- */
const OG_W = 1200, OG_H = 630, OG_MAX = 150 * 1000;
const ogJobs = [];
/* صور تُعرض كاملة في المعاينة (بدل القص) فوق خلفية بلون الصورة */
const OG_CONTAIN = { "images/portal-launch-2026.webp": "#313055" };
function ogUrl(name, sources) {
  ogJobs.push({ file: `images/og/${name}.jpg`, sources: [].concat(sources).filter(Boolean) });
  return `${SITE_URL}images/og/${name}.jpg`;
}
/* المصدر: أكبر صورة متاحة؛ ويُفضَّل الأصل عالي الدقة إن وُجد في ../images-originals/ بجوار مجلد الموقع */
function pickSource(sources) {
  const cand = [];
  for (const s of sources) {
    const orig = path.join("..", "images-originals", s.replace(/^images\//, "").replace(/\.[a-z0-9]+$/i, ".jpg"));
    if (fs.existsSync(orig)) cand.push(orig);
    if (fs.existsSync(s)) cand.push(s);
  }
  let best = null, bw = 0;
  for (const f of cand) { const sz = imageSize(f); const w = sz ? sz.w : 1; if (w > bw) { best = f; bw = w; } }
  if (!best && fs.existsSync("images/logo.png")) best = "images/logo.png"; /* احتياط: خبر بلا صورة */
  return best;
}
async function renderOg(job) {
  const src = pickSource(job.sources);
  if (!src) { console.log("تحذير: لا توجد صورة مصدر لـ", job.file); return false; }
  const sz = imageSize(src) || { w: OG_W, h: OG_H };
  const portrait = sz.h > sz.w;           /* وثائق وإنفوجرافيك: العنوان في الأعلى */
  fs.mkdirSync(path.dirname(job.file), { recursive: true });
  const qs = [86, 82, 78, 74, 70, 66, 62, 58, 54, 50, 45, 40];
  let sharp = null;
  try { sharp = require("sharp"); } catch (e) { /* نجرّب Pillow */ }
  if (sharp) {
    for (const q of qs) {
      const cbg = OG_CONTAIN[path.relative(".", src).replace(/\\/g, "/")];
      const buf = await sharp(src).rotate().resize(OG_W, OG_H, cbg ? { fit: "contain", background: cbg } : { fit: "cover", position: portrait ? "north" : sharp.strategy.attention })
        .flatten({ background: cbg || "#2f2f55" }).jpeg({ quality: q, mozjpeg: true, progressive: true }).toBuffer();
      if (buf.length <= OG_MAX || q === qs[qs.length - 1]) { fs.writeFileSync(job.file, buf); return true; }
    }
  }
  const py = `
import sys, io
from PIL import Image, ImageOps
src, out, portrait = sys.argv[1], sys.argv[2], sys.argv[3] == "1"
im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
im = ImageOps.fit(im, (${OG_W}, ${OG_H}), Image.LANCZOS, centering=(0.5, 0.0 if portrait else 0.5))
for q in (${qs.join(",")}):
    b = io.BytesIO(); im.save(b, "JPEG", quality=q, optimize=True, progressive=True)
    if b.tell() <= ${OG_MAX} or q == ${qs[qs.length - 1]}:
        open(out, "wb").write(b.getvalue()); break
`;
  for (const cmd of ["python3", "python", "py"]) {
    const r = require("child_process").spawnSync(cmd, ["-c", py, src, job.file, portrait ? "1" : "0"]);
    if (r.status === 0) return true;
  }
  console.log("تحذير: تعذّر إنشاء", job.file, "- ثبّت sharp (npm i sharp) أو Python مع Pillow (pip install pillow)");
  return false;
}

/* ---------- صفحة خبر ---------- */
function articlePage(n) {
  const url = `${SITE_URL}n/${n.id}.html`;
  const ps = paras(n);
  const desc = cut(n.summary || ps[0]);
  const imgRel = n.image || "images/logo.png";
  const size = n.image ? imageSize(imgRel) : null;
  const title = flat(n.title);
  const others = NEWS.filter(x => x.id !== n.id).slice(0, 3);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsArticle", "@id": url + "#article", mainEntityOfPage: { "@type": "WebPage", "@id": url },
        headline: title.slice(0, 110), name: title, description: desc, image: [abs(imgRel)],
        datePublished: n.date, dateModified: n.date, inLanguage: "ar", articleSection: n.category,
        author: { "@type": "Organization", name: `${OFFICE} - ${MINISTRY}`, url: SITE_URL },
        publisher: PUBLISHER(), articleBody: ps.map(p => p.replace(/^(## |- )/, "")).join("\n")
      },
      crumbsLd([["الرئيسية", SITE_URL], ["الأخبار", SITE_URL + "#news"], [title, url]])
    ]
  };
  const media = n.image
    ? `<figure class="art-fig"><img${size && size.h > size.w ? ' class="portrait"' : ""} src="../${esc(imgRel)}" alt="${esc(title)}"${size ? ` width="${size.w}" height="${size.h}"` : ""} fetchpriority="high" decoding="async"></figure>` : "";
  const video = n.video ? `<p class="art-video"><a class="btn outline" href="${esc(n.video)}" target="_blank" rel="noopener">مشاهدة الفيديو على فيسبوك ↗</a></p>` : "";
  const more = others.length ? `
  <section class="art-more" aria-labelledby="moreTitle"><h2 id="moreTitle">أخبار أخرى</h2>
    <ul>${others.map(o => `<li><a href="${esc(o.id)}.html"><span class="art-more-cat">${esc(o.category)}</span><span class="art-more-t">${esc(o.title)}</span><span class="art-more-d">${esc(fmtDate(o.date))}</span></a></li>`).join("")}</ul>
  </section>` : "";
  const main = `${crumbsHtml("الأخبار", "../#news", n.category)}
  <article class="art dbl">
    <header class="art-head">
      <span class="tag">${esc(n.category)}</span>
      <h1>${esc(title)}</h1>
      <div class="art-meta"><span class="calendar-icon" aria-hidden="true">${CAL}</span> <time datetime="${n.date}">${esc(fmtDate(n.date))}</time><span class="art-by"> · ${esc(OFFICE)} - ${esc(MINISTRY)}</span></div>
    </header>
    ${media}
    <div class="m-body art-text">
      ${bodyHtml(ps)}
    </div>
    ${video}
    <div id="shareBox" class="art-share"></div>
    <p class="art-back"><a class="btn primary" href="../#news">العودة إلى الأخبار</a></p>
  </article>${more}`;
  return shell({ title: n.shareTitle ? flat(n.shareTitle) : title, desc, url, og: ogUrl(n.id, [n.image]), date: n.date, section: n.category, ld, main, shareImage: imgRel });
}

/* ---------- صفحة قرار / وثيقة ---------- */
const slugOf = d => d.file.replace(/^.*\//, "").replace(/\.pdf$/, "");
function docPage(d) {
  const slug = slugOf(d);
  const url = `${SITE_URL}d/${slug}.html`;
  const title = flat(d.title);
  const thumb = d.thumb || "images/logo.png";
  const size = imageSize(thumb);
  const type = d.type || "وثيقة";
  const desc = cut(`${title}. ${type} صادر عن ${d.issuer || MINISTRY} بتاريخ ${fmtDate(d.date)}، النص الكامل متاح للقراءة والتحميل بصيغة PDF.`, 190);
  const others = (window.DOCS || []).filter(x => x !== d).slice(0, 3);
  const pages = [];
  if (d.pages && d.pagesDir) {
    for (let i = 1; i <= d.pages; i++) {
      const rel = `${d.pagesDir}p-${String(i).padStart(2, "0")}.jpg`;
      const sz = imageSize(rel);
      pages.push(`<figure class="doc-page"><img src="../${esc(rel)}" alt="${esc(title)} - صفحة ${i} من ${d.pages}"${sz ? ` width="${sz.w}" height="${sz.h}"` : ""} loading="${i === 1 ? "eager" : "lazy"}" decoding="async"></figure>`);
    }
  }
  const info = [["النوع", type], ["الرقم", d.number], ["جهة الإصدار", d.issuer], ["تاريخ الإصدار", fmtDate(d.date)], ["عدد الصفحات", d.pages]].filter(r => r[1]);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Legislation", "@id": url + "#doc", mainEntityOfPage: { "@type": "WebPage", "@id": url },
        name: title, headline: title.slice(0, 110), description: desc, inLanguage: "ar",
        legislationIdentifier: d.number, legislationDate: d.date, datePublished: d.date, dateModified: d.date,
        legislationType: type, legislationPassedBy: { "@type": "Organization", name: d.issuer || MINISTRY },
        legislationJurisdiction: "ليبيا", image: [abs(thumb)], publisher: PUBLISHER(),
        encoding: { "@type": "MediaObject", contentUrl: abs(d.file), encodingFormat: "application/pdf", name: title }
      },
      crumbsLd([["الرئيسية", SITE_URL], ["القرارات والبيانات", SITE_URL + "decisions.html"], [title, url]])
    ]
  };
  const more = others.length ? `
  <section class="art-more" aria-labelledby="moreTitle"><h2 id="moreTitle">قرارات أخرى</h2>
    <ul>${others.map(o => `<li><a href="${esc(slugOf(o))}.html"><span class="art-more-cat">${esc(o.type || "وثيقة")} · ${esc(o.number || "")}</span><span class="art-more-t">${esc(o.title)}</span><span class="art-more-d">${esc(fmtDate(o.date))}</span></a></li>`).join("")}</ul>
  </section>` : "";
  const main = `${crumbsHtml("القرارات والبيانات", "../decisions.html", d.number || type)}
  <article class="art dbl">
    <header class="art-head">
      <span class="tag">${esc(type)}</span>
      <h1>${esc(title)}</h1>
      <div class="art-meta"><span class="calendar-icon" aria-hidden="true">${CAL}</span> <time datetime="${d.date}">${esc(fmtDate(d.date))}</time><span class="art-by"> · ${esc(OFFICE)} - ${esc(MINISTRY)}</span></div>
    </header>
    <dl class="doc-info">${info.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join("")}</dl>
    <p class="doc-actions"><a class="btn primary" href="../${esc(d.file)}" target="_blank" rel="noopener">فتح نسخة PDF ↗</a> <a class="btn outline" href="../${esc(d.file)}" download>تحميل PDF</a></p>
    <div class="doc-pages">${pages.join("\n")}</div>
    <div id="shareBox" class="art-share"></div>
    <p class="art-back"><a class="btn primary" href="../decisions.html">العودة إلى القرارات والبيانات</a></p>
  </article>${more}`;
  return shell({ title, desc, url, og: ogUrl(slug, [d.pagesDir && d.pages ? `${d.pagesDir}p-01.jpg` : null, d.thumb]), date: d.date, section: type, ld, main, shareImage: thumb });
}


/* ---------- صفحة فيديو ---------- */
const VIDEOS = (window.VIDEOS || []).filter(v => v && v.url && v.id).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
function videoPage(v) {
  const url = `${SITE_URL}v/${v.id}.html`;
  const title = flat(v.title);
  const thumb = v.image || "images/logo.png";
  const size = imageSize(thumb);
  const desc = cut(v.description || `${title}. فيديو من إنتاج ${OFFICE} - ${MINISTRY}.`, 190);
  const embed = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(v.url)}&show_text=false&width=560`;
  const others = VIDEOS.filter(x => x !== v).slice(0, 3);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "VideoObject", "@id": url + "#video", mainEntityOfPage: { "@type": "WebPage", "@id": url },
        name: title, description: v.description || desc, thumbnailUrl: [abs(thumb)], uploadDate: v.date,
        embedUrl: embed, inLanguage: "ar", publisher: PUBLISHER()
      },
      crumbsLd([["الرئيسية", SITE_URL], ["الفيديوهات", SITE_URL + "videos.html"], [title, url]])
    ]
  };
  const more = others.length ? `
  <section class="art-more" aria-labelledby="moreTitle"><h2 id="moreTitle">فيديوهات أخرى</h2>
    <ul>${others.map(o => `<li><a href="${esc(o.id)}.html"><span class="art-more-cat">فيديو</span><span class="art-more-t">${esc(o.title)}</span><span class="art-more-d">${esc(fmtDate(o.date))}</span></a></li>`).join("")}</ul>
  </section>` : "";
  const main = `${crumbsHtml("الفيديوهات", "../videos.html", "فيديو")}
  <article class="art dbl">
    <header class="art-head">
      <span class="tag">فيديو</span>
      <h1>${esc(title)}</h1>
      <div class="art-meta"><span class="calendar-icon" aria-hidden="true">${CAL}</span> <time datetime="${v.date}">${esc(fmtDate(v.date))}</time><span class="art-by"> · ${esc(OFFICE)} - ${esc(MINISTRY)}</span></div>
    </header>
    <div class="art-video-box${v.vertical ? " vert" : ""}"><iframe src="${esc(embed)}" title="${esc(title)}" loading="lazy" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"></iframe></div>
    <div class="m-body art-text"><p>${esc(v.description || desc)}</p></div>
    <p class="art-video"><a class="btn outline" href="${esc(v.url)}" target="_blank" rel="noopener">مشاهدة الفيديو على فيسبوك ↗</a></p>
    <div id="shareBox" class="art-share"></div>
    <p class="art-back"><a class="btn primary" href="../videos.html">العودة إلى الفيديوهات</a></p>
  </article>${more}`;
  return shell({ title, desc, url, og: ogUrl(v.id, [v.image]), date: v.date, section: "فيديو", ld, main, shareImage: thumb });
}

/* ---------- توليد الصفحات ---------- */
function writeSet(dir, files, rx) {
  fs.mkdirSync(dir, { recursive: true });
  const keep = new Set(Object.keys(files));
  for (const [f, html] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), html);
  for (const f of fs.readdirSync(dir)) {
    if (rx.test(f) && !keep.has(f)) { fs.unlinkSync(path.join(dir, f)); console.log("حُذفت صفحة لم تعد موجودة في site-data.js:", dir + "/" + f); }
  }
}
const DOCS = (window.DOCS || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
writeSet("n", Object.fromEntries(NEWS.map(n => [`${n.id}.html`, articlePage(n)])), /^news-.*\.html$/);
writeSet("v", Object.fromEntries(VIDEOS.map(v => [`${v.id}.html`, videoPage(v)])), /^video-.*\.html$/);
writeSet("d", Object.fromEntries(DOCS.map(d => [`${slugOf(d)}.html`, docPage(d)])), /^.*\.html$/);

/* ---------- sitemap.xml ---------- */
const today = new Date().toISOString().slice(0, 10);
const newest = NEWS.length ? NEWS[0].date : today;
let old = [];
try {
  old = [...fs.readFileSync("sitemap.xml", "utf8").matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => {
    const g = t => (m[1].match(new RegExp(`<${t}>([^<]*)</${t}>`)) || [])[1];
    return { loc: g("loc"), lastmod: g("lastmod"), changefreq: g("changefreq"), priority: g("priority") };
  }).filter(u => u.loc);
} catch (e) { /* لا يوجد sitemap سابق */ }
const byLoc = new Map(old.filter(u => !u.loc.startsWith(SITE_URL + "n/") && !u.loc.startsWith(SITE_URL + "d/") && !u.loc.startsWith(SITE_URL + "v/")).map(u => [u.loc, u]));
const base = [
  ["", "daily", "1.0"], ["videos.html", "weekly", "0.8"], ["prices.html", "weekly", "0.8"], ["decisions.html", "weekly", "0.8"],
  ["directory.html", "monthly", "0.6"], ["coverage.html", "monthly", "0.6"], ["contact.html", "monthly", "0.6"], ["privacy-policy.html", "yearly", "0.3"]
];
for (const [p, cf, pr] of base) {
  const loc = SITE_URL + p;
  if (!byLoc.has(loc)) byLoc.set(loc, { loc, lastmod: today, changefreq: cf, priority: pr });
}
const home = byLoc.get(SITE_URL);
if (home && (!home.lastmod || home.lastmod < newest)) home.lastmod = newest;
const entries = [...byLoc.values()];
for (const n of NEWS) entries.push({ loc: `${SITE_URL}n/${n.id}.html`, lastmod: n.date, changefreq: "monthly", priority: "0.7" });
for (const v of VIDEOS) entries.push({ loc: `${SITE_URL}v/${v.id}.html`, lastmod: v.date, changefreq: "yearly", priority: "0.6" });
for (const d of DOCS) entries.push({ loc: `${SITE_URL}d/${slugOf(d)}.html`, lastmod: d.date, changefreq: "yearly", priority: "0.6" });
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  entries.map(u => `  <url>\n    <loc>${esc(u.loc)}</loc>\n${u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : ""}${u.changefreq ? `    <changefreq>${u.changefreq}</changefreq>\n` : ""}${u.priority ? `    <priority>${u.priority}</priority>\n` : ""}  </url>`).join("\n") + "\n</urlset>\n";
fs.writeFileSync("sitemap.xml", xml);

/* ---------- robots.txt ---------- */
let robots = "";
try { robots = fs.readFileSync("robots.txt", "utf8"); } catch (e) { /* جديد */ }
if (!/User-agent:/i.test(robots)) robots = "User-agent: *\nAllow: /\n";
robots = robots.replace(/^Sitemap:.*\n?/gim, "").replace(/\s*$/, "\n") + `\nSitemap: ${SITE_URL}sitemap.xml\n`;
fs.writeFileSync("robots.txt", robots);

(async () => {
  const keep = new Set();
  let ok = 0;
  for (const j of ogJobs) { keep.add(path.basename(j.file)); if (await renderOg(j)) ok++; }
  if (fs.existsSync("images/og")) for (const f of fs.readdirSync("images/og")) if (/\.jpg$/.test(f) && !keep.has(f)) { fs.unlinkSync(path.join("images/og", f)); console.log("حُذفت صورة مشاركة قديمة:", f); }
  console.log(`صور المشاركة: ${ok}/${ogJobs.length} في images/og/ (JPG ${OG_W}×${OG_H}، حتى 150KB)`);
})();

console.log(`تم: ${NEWS.length} صفحة خبر في n/ ، ${DOCS.length} صفحة قرار في d/ ، ${VIDEOS.length} صفحة فيديو في v/ ، و${entries.length} رابطاً في sitemap.xml`);
