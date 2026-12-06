// يولّد صفحات مشاركة ثابتة (Open Graph) لكل خبر وقرار:  node gen-share.js
const fs=require("fs");global.window={};require("./site-data.js");
const SITE="https://mmr.id.ly/",e=s=>String(s||"").replace(/[&<>"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[m]);
const cut=(t,n=200)=>{t=String(t||"").replace(/\s+/g," ").trim();if(t.length<=n)return t;t=t.slice(0,n);return t.slice(0,t.lastIndexOf(" "))+"…"};
const abs=u=>/^https?:/.test(u)?u:SITE+u.replace(/^\.?\//,"");
const page=(o)=>`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(o.title)}</title><meta name="description" content="${e(o.desc)}">
<link rel="canonical" href="${o.url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="مكتب الإعلام والتواصل | وزارة الثروة البحرية"><meta property="og:locale" content="ar_AR">
<meta property="og:title" content="${e(o.title)}"><meta property="og:description" content="${e(o.desc)}"><meta property="og:url" content="${o.url}"><meta property="og:image" content="${o.img}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(o.title)}"><meta name="twitter:description" content="${e(o.desc)}"><meta name="twitter:image" content="${o.img}">
<script>location.replace(${JSON.stringify(o.to)})</script></head>
<body><p><a href="${o.to}">${e(o.title)}</a></p></body></html>`;
fs.mkdirSync("n",{recursive:true});fs.mkdirSync("d",{recursive:true});
for(const n of window.NEWS){const t=Array.isArray(n.content)?n.content[0]:n.content;
 fs.writeFileSync(`n/${n.id}.html`,page({title:n.title,desc:cut(n.summary||t),url:`${SITE}n/${n.id}.html`,img:abs(n.image||"images/logo.png"),to:`${SITE}#news-${n.id}`}))}
for(const d of window.DOCS){const slug=d.file.replace(/^.*\//,"").replace(/\.pdf$/,"");
 fs.writeFileSync(`d/${slug}.html`,page({title:d.title,desc:d.summary||d.title,url:`${SITE}d/${slug}.html`,img:abs(d.thumb||"images/logo.png"),to:`${SITE}decisions.html#${slug}`}))}
