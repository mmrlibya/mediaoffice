(() => {
  const form = document.querySelector('#coverageForm');
  const status = document.querySelector('#status');
  const manual = document.querySelector('#manual');
  const recipient = 'mediaoffice@mmr.id.ly';
  const field = name => form.elements.namedItem(name);
  const media = [...form.querySelectorAll('[name="media"]')];

  function toggle(id, visible) {
    const group = document.getElementById(id);
    group.hidden = !visible;
    group.querySelectorAll('input,select,textarea').forEach(input => input.disabled = !visible);
  }

  function updateSchedule() {
    const part = key => document.getElementById('activity-' + key);
    const year = part('year').value;
    const month = part('month').value;
    const day = part('day');
    const limit = month ? new Date(Date.UTC(Number(year || 2026), Number(month), 0)).getUTCDate() : 31;
    for (const option of day.options) {
      option.hidden = option.disabled = Number(option.value) > limit;
    }
    if (Number(day.value) > limit) day.value = '';
    const pad = value => value.padStart(2, '0');
    field('date').value = year && month && day.value ? [year, pad(month), pad(day.value)].join('-') : '';
    const hour = part('hour').value;
    const minute = part('minute').value;
    const period = part('period').value;
    field('time').value = hour && minute && period ? hour + ':' + minute + ' ' + period : '';
  }

  function update() {
    updateSchedule();
    const action = field('action').selectedIndex;
    toggle('previous', action > 0);
    toggle('activity', action < 2);
    toggle('urgent', action < 2 && field('priority').selectedIndex === 1);
    media[0].setCustomValidity(!media[0].disabled && !media.some(input => input.checked)
      ? 'اختر نوع التغطية المطلوبة' : '');
  }
  form.addEventListener('input', event => {
    if (event.target.id === 'letter') { status.textContent = ''; return; }
    update();
    status.textContent = '';
    manual.hidden = true;
    document.querySelector('#deliveryOptions').hidden = true;
    document.querySelector('#fallback').hidden = true;
  });
  window.addEventListener('pageshow', update);
  update();

  function compose() {
    update();
    if (!form.reportValidity()) return null;
    const subject = [field('action').value, field('org').value.trim(), field('title').value.trim()].join(' | ');
    const intro = [
      'يرجى التكرم بتغطية النشاط وفق البيانات الموضحة أدناه:',
      'نفيدكم بوجود تعديل على النشاط الموضحة بياناته أدناه:',
      'نفيدكم بتأجيل النشاط الموضحة بياناته أدناه:',
      'نفيدكم بإلغاء النشاط الموضحة بياناته أدناه:'
    ][field('action').selectedIndex] || 'يرجى التكرم بتغطية النشاط وفق البيانات الموضحة أدناه:';
    const lines = ['السيد مدير مكتب الإعلام والتواصل', 'تحية طيبة،', '', intro, ''];
    for (const input of form.querySelectorAll('[name]')) {
      if (input.disabled || !input.value.trim()) continue;
      if (input.name === 'media') {
        if (input === media[0]) lines.push('التغطية المطلوبة: ' + media.filter(item => item.checked).map(item => item.value).join('، '));
        continue;
      }
      const label = input.dataset.label || input.labels[0].firstChild.textContent.trim();
      lines.push(label + ': ' + input.value.trim());
    }
    return {subject, body: lines.join('\r\n')};
  }
  function fullText(message) {
    return 'إلى: ' + recipient + '\nالموضوع: ' + message.subject + '\n' + '─'.repeat(28) + '\n' + message.body;
  }
  async function copyRequest() {
    const message = compose();
    if (!message) return;
    const text = fullText(message);
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'نُسخ نص الطلب. يمكنك لصقه في بريدك وإضافة المرفقات ثم إرساله.';
    } catch {
      manual.hidden = false;
      manual.value = text;
      manual.focus();
      manual.select();
      status.textContent = 'حدّدنا نص الطلب لتنسخه إلى بريدك.';
    }
  }
  document.querySelector('#copy').addEventListener('click', copyRequest);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const message = compose();
    if (!message) return;
    manual.value = fullText(message);
    manual.hidden = false;
    document.querySelector('#deliveryOptions').hidden = false;
    status.textContent = 'الرسالة جاهزة للمراجعة. أرفق صورة الكتاب الرسمي ثم اضغط «إرسال الطلب».';
    manual.focus();
  });

  function openDraft(inGmail) {
    const message = compose();
    if (!message) return;
    let url;
    if (inGmail) {
      url = new URL('https://mail.google.com/mail/');
      url.search = new URLSearchParams({view: 'cm', fs: '1', to: recipient, su: message.subject, body: message.body});
    } else {
      url = 'mailto:' + recipient + '?subject=' + encodeURIComponent(message.subject) + '&body=' + encodeURIComponent(message.body);
    }
    window.open(String(url), '_blank', 'noopener,noreferrer');
    status.textContent = 'إذا لم تفتح مسودة البريد أو ظهر النص ناقصاً، استخدم «نسخ نص الطلب» والصقه في رسالة من بريدك.';
  }
  const sendBtn = document.querySelector('#sendNow');
  const letter = document.querySelector('#letter');
  const fallback = document.querySelector('#fallback');
  async function sendRequest() {
    const message = compose();
    if (!message) return;
    const file = letter.files[0];
    if (!file) { status.textContent = 'يرجى إرفاق صورة الكتاب الرسمي (المخاطبة) قبل الإرسال، فلا يُنظر في الطلب دونها.'; letter.focus(); return; }
    if (file.size > 5 * 1024 * 1024) { status.textContent = 'حجم المرفق أكبر من 5 ميجابايت. يرجى تصغير الصورة.'; return; }
    const label = sendBtn.textContent;
    sendBtn.disabled = true; sendBtn.textContent = 'جاري الإرسال...'; fallback.hidden = true;
    let timer, frame, post;
    const fields = {
      _subject: message.subject, _template: 'box', _captcha: 'false',
      name: field('coordinator').value.trim(), email: field('email').value.trim(), phone: field('phone').value.trim(),
      message: message.body, _honey: document.querySelector('#botcheck').checked ? 'bot' : ''
    };
    try {
      /* إرسال نموذج حقيقي (multipart) داخل إطار مخفي: هو الأسلوب الذي تدعمه FormSubmit للمرفقات، وبدونه لا يصل الملف */
      await new Promise((resolve, reject) => {
        frame = document.createElement('iframe');
        frame.name = 'fsFrame' + Date.now(); frame.hidden = true; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
        post = document.createElement('form');
        post.method = 'POST'; post.action = 'https://formsubmit.co/' + recipient; post.enctype = 'multipart/form-data';
        post.acceptCharset = 'UTF-8'; post.target = frame.name; post.hidden = true;
        Object.keys(fields).forEach(k => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = fields[k]; post.appendChild(i); });
        const fi = document.createElement('input'); fi.type = 'file'; fi.name = 'attachment';
        const dt = new DataTransfer(); dt.items.add(file); fi.files = dt.files;
        if (!fi.files.length) { reject(new Error('تعذّر تجهيز المرفق')); return; }
        post.appendChild(fi);
        document.body.appendChild(frame); document.body.appendChild(post);
        let sent = false;
        frame.addEventListener('load', () => { if (sent) resolve(); });
        timer = setTimeout(() => reject(new Error('انتهت مهلة الإرسال')), 60000);
        sent = true; post.submit();
      });
      form.reset(); update(); document.querySelector('#letterName').textContent = 'لم يتم اختيار أي ملف';
      manual.hidden = true; manual.value = '';
      document.querySelector('#deliveryOptions').hidden = true;
      status.textContent = 'تم إرسال طلب التغطية مع المرفق إلى مكتب الإعلام والتواصل. سيتم التواصل معك عند الحاجة.';
    } catch (err) {
      fallback.hidden = false;
      status.textContent = 'تعذّر إرسال الطلب مباشرة. تحقق من الاتصال وأعد المحاولة، أو استخدم الخيارات أدناه لإرساله من بريدك مع إرفاق المخاطبة. (سبب فني: ' + (err && err.message ? err.message : 'blocked') + ')';
    } finally {
      clearTimeout(timer); setTimeout(() => { if (frame) frame.remove(); if (post) post.remove(); }, 1500); sendBtn.disabled = false; sendBtn.textContent = label;
    }
  }
  sendBtn.addEventListener('click', sendRequest);
  letter.addEventListener('change', () => { document.querySelector('#letterName').textContent = letter.files[0] ? letter.files[0].name : 'لم يتم اختيار أي ملف'; });

  document.querySelector('#gmailDraft').addEventListener('click', () => openDraft(true));
  document.querySelector('#appDraft').addEventListener('click', () => openDraft(false));
})();
