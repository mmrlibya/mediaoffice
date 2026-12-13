/* يولّد قسم الأسعار الثابت (HTML) داخل prices.html و index.html من prices-data.js
 * التشغيل: node gen-prices.js  (بعد تعديل prices-data.js) */
const fs = require("fs");
const P = require("./prices-data.js");
const MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const DAYS = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
const dt = s => { const d = new Date(s + "T12:00:00Z"); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const esc = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]);
const weeks = P.weeks.slice().sort((a, b) => b.date.localeCompare(a.date));
const price = i => `<bdi dir="ltr">${i.max ? `${i.min} – ${i.max}` : i.min}</bdi>`;
const FISH = `<svg class="pr-sym" width="0" height="0" aria-hidden="true" focusable="false"><symbol id="prFish" viewBox="0 0 64 40"><path d="M4 20c8-12 20-16 32-12 6 2 10 6 14 12-4 6-8 10-14 12C24 36 12 32 4 20z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M50 20l10-9v18z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M22 10c4 6 4 14 0 20M30 8c3 7 3 17 0 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".6"/><circle cx="14" cy="17" r="1.8" fill="currentColor"/></symbol></svg>`;
const pic = i => i.img ? `<img class="pr-img" src="${esc(i.img)}" alt="${esc(i.n)}" width="120" height="120" loading="lazy" decoding="async">` : `<svg class="pr-fish" viewBox="0 0 64 40" aria-hidden="true"><use href="#prFish"/></svg>`;
const card = i => `<li class="pr-i dbl" data-n="${esc(i.n)}"><span class="pr-ic">${pic(i)}</span><h3>${esc(i.n)}</h3><p class="pr-v">${price(i)} <small>د.ل</small></p><span class="pr-u">للكيلوغرام</span></li>`;
const list = items => `<ul class="pr-grid">${items.map(card).join("")}</ul>`;
const cur = weeks[0];

const pageHtml = `${FISH}<div class="pr-meta"><span class="calendar-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3 10h18M8 15h3"/></svg></span> نشرة ${dt(cur.date)} · ${esc(P.market)}</div>
  <div class="search pr-search"><input id="prQ" type="search" placeholder="ابحث عن سمكة…" aria-label="ابحث عن سمكة" autocomplete="off"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></div>
  <div id="prList">${list(cur.items)}</div>
  <p class="pr-empty" id="prEmpty" hidden>لا توجد سمكة بهذا الاسم</p>
  <p class="pr-note">${esc(P.note)}</p>` +
  (weeks.length > 1 ? `\n  <section class="pr-arch"><h2>أرشيف النشرات السابقة</h2>${weeks.slice(1).map(w => `<details class="pr-d"><summary>نشرة ${dt(w.date)}</summary>${list(w.items)}</details>`).join("")}</section>` : "");

const home = cur.items.filter(i => i.h);
const homeHtml = `${FISH}<div class="pr-meta c"><span class="calendar-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3 10h18M8 15h3"/></svg></span> نشرة ${dt(cur.date)} · ${esc(P.market)}</div>
    ${list(home)}
    <div class="loadmore"><a class="btn outline" href="prices.html">عرض كل الأسعار (${cur.items.length} صنفاً)</a></div>`;

function inject(file, name, html) {
  let s = fs.readFileSync(file, "utf8");
  const re = new RegExp(`(<!--PRICES:${name}:START-->)[\\s\\S]*?(<!--PRICES:${name}:END-->)`);
  if (!re.test(s)) throw new Error(file + ": لا توجد علامات " + name);
  fs.writeFileSync(file, s.replace(re, (_, a, b) => `${a}\n  ${html}\n  ${b}`));
}
const sh = dt(cur.date).replace(/^\S+\s/, "");
const wi = (i, c) => `<span class="wi"${c ? ' aria-hidden="true"' : ""}><b>${esc(i.n)}:</b>${i.max ? `${i.min} – ${i.max}` : i.min} د.ل</span>`;
const head = c => `<a class="wi pr-h" href="prices.html"${c ? ' tabindex="-1" aria-hidden="true"' : ""}><b>نشرة ${esc(sh)}</b>للكيلوغرام بالدينار — عرض كل الأسعار</a>`;
const chars = cur.items.reduce((a, i) => a + i.n.length + (i.max ? 9 : 4) + 4, 40);
const dur = Math.max(60, Math.round((chars * 9.2 + cur.items.length * 90) / 55));
const barHtml = [0, 1].map(c => head(c) + cur.items.map(i => wi(i, c)).join("")).join("");
for (const f of fs.readdirSync(".").filter(f => f.endsWith(".html"))) {
  let s = fs.readFileSync(f, "utf8");
  const re = /(<div class="run go")[^>]*>(<!--PRICES:BAR:START-->)[\s\S]*?(<!--PRICES:BAR:END-->)/;
  if (re.test(s)) fs.writeFileSync(f, s.replace(re, (_, a, b, e) => `${a} style="animation-duration:${dur}s">${b}${barHtml}${e}`));
}
const dateTab = `<a class="pr-date" href="prices.html" aria-label="تاريخ نشرة أسعار الأسماك"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3 10h18"/></svg><span>نشرة أسعار يوم ${esc(dt(cur.date))} | ${esc(P.market)}</span></a>`;
for (const f of fs.readdirSync(".").filter(f => f.endsWith(".html"))) {
  let s = fs.readFileSync(f, "utf8");
  const re = /(<!--PRICES:DATE:START-->)[\s\S]*?(<!--PRICES:DATE:END-->)/;
  if (re.test(s)) fs.writeFileSync(f, s.replace(re, (_, a, b) => a + dateTab + b));
}
inject("prices.html", "PAGE", pageHtml);
inject("index.html", "HOME", homeHtml);
require("child_process").execSync("node gen-news.js", { stdio: "ignore" }); /* يعيد توليد صفحات الأخبار والقرارات والفيديو بالشريط الجديد */
console.log(`تم: نشرة ${cur.date} — ${cur.items.length} صنفاً (${home.length} في الرئيسية)، ${weeks.length} نشرة`);
