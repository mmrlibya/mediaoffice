// Measure Arabic text with the paragraph font after the fonts have loaded.
(() => {
  const selector = '.hero .lead,.art-head h1,.art-more-t,.vbody h3,.doc-card h3,.doc-head h3,.doc-card p,.card h3 a,.slide h3 a,.m-body h3,.plat p,.sec-head p,.slide .txt p,.card p,.srv p,.c-cta p,.m-body p,.m-body .m-h,.art-text h2,.m-ul li,.art-text li,.notice p,.delivery>p,.g-intro,.g-time p,.g-steps p,.policy-card p,.policy-card li';
  const context = document.createElement('canvas').getContext('2d');
  const originals = new WeakMap();
  const breaks = /([بتثجحخسشصضطظعغفقكلمنهيئ])(\p{M}*)(?=[آأإابتثجحخدذرزسشصضطظعغفقكلمنهوىيئةؤ])/gu;

  function stretch(text, count) {
    const points = Array.from(text.matchAll(breaks)).filter(match =>
      !(match[1] === 'ل' && /[اإأآ]/.test(text[match.index + match[0].length]))
    );
    let result = text;
    for (let i = points.length - 1; i >= 0; i--) {
      const end = points[i].index + points[i][0].length;
      const copies = Math.floor((i + 1) * count / points.length) - Math.floor(i * count / points.length);
      result = result.slice(0, end) + 'ـ'.repeat(copies) + result.slice(end);
    }
    return result;
  }

  // Choose line breaks together so that the last line also has enough words.
  function balancedLines(words, width, freeLast) {
    const space = context.measureText(' ').width;
    const widths = words.map(word => context.measureText(word).width);
    const cost = Array(words.length + 1).fill(Infinity);
    const next = [];
    cost[words.length] = 0;
    for (let i = words.length - 1; i >= 0; i--) {
      let used = 0;
      for (let j = i; j < words.length; j++) {
        used += widths[j] + (j === i ? 0 : space);
        if (used > width && j > i) break;
        const score = (freeLast && j === words.length - 1 ? 0 : (width - used) ** 2) + cost[j + 1];
        if (score < cost[i]) {
          cost[i] = score;
          next[i] = j + 1;
        }
      }
    }
    const lines = [];
    for (let i = 0; i < words.length; i = next[i]) lines.push(words.slice(i, next[i]).join(' '));
    return lines;
  }

  /* التمرير على ثلاث مراحل (قراءة ثم كتابة ثم تصحيح) لتجنب إعادة التخطيط المتكرر، ولا يُعاد القياس إن لم يتغير العرض أو الخط */
  const rich = new WeakMap();
  const fontSig = () => { let n = 0; if (document.fonts && document.fonts.forEach) document.fonts.forEach(f => { if (f.status === 'loaded') n++; }); return n; };
  const boxWidth = style => parseFloat(style.width) - (style.boxSizing === 'border-box'
    ? ['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'].reduce((sum, key) => sum + parseFloat(style[key]), 0) : 0);

  function planRich(el, style, width) {
    if (!rich.has(el)) {
      const toks = [];
      el.childNodes.forEach(n => {
        if (n.nodeType === 3) {
          const raw = n.textContent.replace(/ـ/g, '');
          const prev = toks[toks.length - 1];
          const glued = prev && prev.t !== 'p' && raw && !/^\s/.test(raw);
          raw.split(/\s+/).filter(Boolean).forEach((w, k) => { if (glued && !k) prev.after = w; else toks.push({ t: 'p', s: w }); });
        }
        else if (n.nodeType === 1) toks.push({ t: n.tagName === 'B' ? 'b' : 'e', s: n.textContent.trim() });
      });
      rich.set(el, toks);
    }
    const toks = rich.get(el);
    const base = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily];
    context.direction = 'rtl';
    const measure = tk => { context.font = tk.t === 'b' ? [base[0], 700, base[2], base[3]].join(' ') : base.join(' '); return context.measureText(tk.s + (tk.after || '')).width; };
    context.font = base.join(' ');
    const space = context.measureText(' ').width;
    const w = toks.map(measure);
    const cost = Array(toks.length + 1).fill(Infinity), next = [];
    cost[toks.length] = 0;
    for (let i = toks.length - 1; i >= 0; i--) {
      let used = 0;
      for (let j = i; j < toks.length; j++) {
        used += w[j] + (j === i ? 0 : space);
        if (used > width && j > i) break;
        const sc = (j === toks.length - 1 ? 0 : (width - used) ** 2) + cost[j + 1];
        if (sc < cost[i]) { cost[i] = sc; next[i] = j + 1; }
      }
    }
    context.font = base.join(' ');
    const step = Math.max(1, context.measureText('بـب').width - context.measureText('بب').width);
    const rows = [];
    for (let i = 0; i < toks.length; i = next[i]) {
      const line = toks.slice(i, next[i]);
      const last = next[i] >= toks.length;
      const used = line.reduce((a, tk, k) => a + measure(tk) + (k ? space : 0), 0);
      const marks = [];
      let str = line.map(tk => { if (tk.t === 'p') return tk.s; marks.push(tk); return '\uE000'; }).join(' ');
      if (!last) str = stretch(str, Math.max(0, Math.round((width - used) / step)));
      rows.push({ str, marks, last });
    }
    return { rich: true, el, width, rows };
  }

  function applyRich(plan, jobs) {
    const { el, width, rows } = plan;
    el.replaceChildren();
    for (const { str, marks, last } of rows) {
      const row = document.createElement('span'), run = document.createElement('span');
      row.className = 'fitted-line'; run.className = 'fitted-run';
      let m = 0;
      str.split('\uE000').forEach((part, k) => {
        if (k) { const tk = marks[m++]; const n = document.createElement(tk.t === 'b' ? 'b' : 'bdi'); if (tk.t === 'e') n.dir = 'ltr'; n.textContent = tk.s; run.append(n); if (tk.after) run.append(document.createTextNode(tk.after)); }
        run.append(document.createTextNode(part));
      });
      row.append(run); el.append(row, ' ');
      if (!last) jobs.push({ run, width });
    }
  }

  function planPlain(el, style, width) {
    if (!originals.has(el)) originals.set(el, el.textContent.trim().replace(/ـ/g, '').replace(/\s+/g, ' '));
    const text = originals.get(el);
    if (!text) return null;
    context.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
    context.direction = 'rtl';
    const heroNarrow = el.matches('.hero p.lead') && window.innerWidth <= 900;
    const natural = el.matches('.m-body p,.m-body .m-h,.art-text h2') || heroNarrow;
    const lines = balancedLines(text.split(' '), width, natural);
    if (lines.length === 1) return { el, text, single: true };
    const step = Math.max(1, context.measureText('بـب').width - context.measureText('بب').width);
    const rows = lines.map((line, index) => {
      if (natural && index === lines.length - 1) return { str: line, last: true };
      const remaining = width - context.measureText(line).width;
      return { str: stretch(line, Math.max(0, Math.round(remaining / step))), last: false };
    });
    return { el, width, rows };
  }

  function applyPlain(plan, jobs) {
    const { el } = plan;
    el.replaceChildren();
    if (plan.single) { el.textContent = plan.text; return; }
    for (const { str, last } of plan.rows) {
      const row = document.createElement('span');
      const run = document.createElement('span');
      row.className = 'fitted-line';
      run.className = 'fitted-run';
      run.textContent = str;
      row.append(run);
      el.append(row, ' ');
      if (!last) jobs.push({ run, width: plan.width });
    }
  }

  /* تصحيح الكسر المتبقي من الكشيدات الصحيحة بعرض الرسم الفعلي، دفعة واحدة */
  function correct(jobs) {
    const measured = jobs.map(j => parseFloat(getComputedStyle(j.run).width));
    jobs.forEach((j, i) => { j.m = measured[i]; if (measured[i] > 0) j.run.style.transform = 'scaleX(' + (j.width / measured[i]) + ')'; });
    const shown = jobs.map(j => j.run.getBoundingClientRect().width);
    jobs.forEach((j, i) => { if (shown[i] > j.width + 0.5 && j.m > 0) j.run.style.transform = 'scaleX(' + (j.width / j.m) * (j.width / shown[i]) + ')'; });
  }

  function all(root = document) {
    const els = Array.from(root.querySelectorAll(selector)).filter(el => el.getClientRects().length);
    const fs = fontSig();
    const plans = [];
    for (const el of els) {
      const style = getComputedStyle(el);
      const width = boxWidth(style);
      if (!(width > 0)) continue;
      const key = [width, style.fontWeight, style.fontSize, style.fontFamily, fs, window.innerWidth <= 900].join('|');
      if (el.__fitKey === key) continue;
      const plan = el.classList.contains('g-rich') ? planRich(el, style, width) : planPlain(el, style, width);
      if (plan) { plan.key = key; plans.push(plan); }
    }
    const jobs = [];
    for (const plan of plans) { plan.el.__fitKey = plan.key; (plan.rich ? applyRich : applyPlain)(plan, jobs); }
    if (jobs.length) correct(jobs);
  }
  window.kashida = all;
  document.fonts.ready.then(() => all());
  /* الخطوط قد تُحمَّل بعد أول قياس (خصوصاً الخط العريض): نعيد القياس عند اكتمال تحميلها وبعد تحميل الصفحة */
  if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => all());
  window.addEventListener('load', () => { all(); setTimeout(all, 700); setTimeout(all, 2000); });
  const guide = document.getElementById('guide');
  if (guide) guide.addEventListener('toggle', () => { if (guide.open) { all(guide); setTimeout(() => all(guide), 400); } });
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { all(); setTimeout(all, 500); }, 100);
  });
})();

// Reveal the footer stripe on its first appearance per page load.
(() => {
  const footer = document.getElementById('footer');
  if (!footer || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    footer.classList.add('flag-in-view');
    observer.disconnect();
  });
  observer.observe(footer);
})();

/* brand lockup: the two lines (office / ministry) always share one width */
(function () {
  const FF = "'Ara Hamah AlFidaa','Readex Pro',sans-serif";
  let K = 0, lastKey = '';
  function ratio(a, b) {
    const key = a + '|' + b;
    if (key === lastKey && K) return K;
    const c = document.createElement('canvas').getContext('2d');
    c.font = '400 100px ' + FF;
    const wa = c.measureText(a).width, wb = c.measureText(b).width;
    lastKey = key;
    return (K = wb ? wa / wb : 0);
  }
  function fit() {
    const b = document.querySelector('#top .brand b'), s = document.querySelector('#top .brand small');
    if (!b || !s || !s.textContent.trim()) return;
    const k = ratio(b.textContent.trim(), s.textContent.trim());
    if (!k) return;
    document.documentElement.style.setProperty('--bk', k.toFixed(4));
    s.style.whiteSpace = 'nowrap';
    s.style.fontSize = (parseFloat(getComputedStyle(b).fontSize) * k).toFixed(2) + 'px';
  }
  function ratioForCards() {
    const v = document.querySelector('.vbrand b');
    if (v) ratio(v.textContent.trim(), v.nextElementSibling.textContent.trim()), document.documentElement.style.setProperty('--bk', K.toFixed(4));
  }
  function run() { fit(); ratioForCards(); }
  const go = () => (document.fonts && document.fonts.load ? document.fonts.load("100px 'Ara Hamah AlFidaa'").catch(() => {}).then(run) : run());
  window.addEventListener('load', go);
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  const m = document.querySelector('#brandMin');
  if (m) new MutationObserver(run).observe(m, { childList: true, characterData: true, subtree: true });
  /* video cards are rendered later */
  new MutationObserver(() => { if (!document.documentElement.style.getPropertyValue('--bk')) ratioForCards(); }).observe(document.body, { childList: true, subtree: true });
  go();
})();
