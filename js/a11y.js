/* الوصول الشامل: تكبير، قراءة بصوت عالٍ، تباين عالٍ، تباعد، إيقاف الحركة. يُحفظ على الجهاز. */
(function () {
  const K = 'csf2.a11y';
  const st = Object.assign({ scale: 1, contrast: false, spacing: false, still: false }, JSON.parse(localStorage.getItem(K) || '{}'));
  const save = () => localStorage.setItem(K, JSON.stringify(st));
  function apply() {
    document.documentElement.style.fontSize = (17 * st.scale) + 'px';
    document.body.classList.toggle('hc', st.contrast);
    document.body.classList.toggle('spaced', st.spacing);
    document.body.classList.toggle('still', st.still);
  }
  function speak(text) {
    if (!('speechSynthesis' in window)) return alert('القراءة الصوتية غير مدعومة في هذا المتصفح.');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ar-SA'; u.rate = 0.92;
    const v = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  function readPage() {
    const sel = String(window.getSelection() || '').trim();
    if (sel) return speak(sel);
    const modal = document.querySelector('.modal');
    const root = modal || document.querySelector('#app') || document.querySelector('#t') || document.body;
    const parts = [];
    root.querySelectorAll('h1,h2,h3,p,li,.opt:not([disabled]) span:last-child,.bubble,.why-wrong,.idea,td,th').forEach(e => { const t = e.innerText.trim(); if (t && !parts.includes(t)) parts.push(t); });
    speak(parts.join('. ').slice(0, 3000));
  }
  function panel() {
    let p = document.getElementById('a11yPanel');
    if (p) { p.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    p = document.createElement('div'); p.id = 'a11yPanel'; p.className = 'a11y-panel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'الوصول الشامل');
    const tg = (k, l) => `<button class="a11y-b" data-t="${k}" aria-pressed="${st[k]}">${l}</button>`;
    p.innerHTML = `<b>♿ الوصول الشامل</b>
      <div class="a11y-row"><button class="a11y-b" data-z="-1" aria-label="تصغير النص">أ−</button><span aria-live="polite">${Math.round(st.scale * 100)}%</span><button class="a11y-b" data-z="1" aria-label="تكبير النص">أ+</button></div>
      <button class="a11y-b wide" data-r="1">🔊 اقرئي لي الصفحة</button><button class="a11y-b wide" data-s="1">⏹ إيقاف القراءة</button>
      ${tg('contrast', '◐ تباين عالٍ')}${tg('spacing', '↔ تباعد النص')}${tg('still', '⏸ إيقاف الحركة')}
      <button class="a11y-b wide" data-x="1">↺ الإعدادات الأصلية</button>`;
    p.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.z) { st.scale = Math.min(1.6, Math.max(0.85, +(st.scale + b.dataset.z * 0.1).toFixed(2))); p.querySelector('span').textContent = Math.round(st.scale * 100) + '%'; }
      if (b.dataset.t) { st[b.dataset.t] = !st[b.dataset.t]; b.setAttribute('aria-pressed', st[b.dataset.t]); }
      if (b.dataset.r) readPage();
      if (b.dataset.s && 'speechSynthesis' in window) speechSynthesis.cancel();
      if (b.dataset.x) { Object.assign(st, { scale: 1, contrast: false, spacing: false, still: false }); p.remove(); panel(); }
      save(); apply();
    });
    p.addEventListener('keydown', e => { if (e.key === 'Escape') { p.remove(); btn.focus(); } });
    document.body.appendChild(p); btn.setAttribute('aria-expanded', 'true'); p.querySelector('button').focus();
  }
  const btn = document.createElement('button');
  btn.className = 'tool-btn a11y-btn'; btn.type = 'button'; btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span class="ti" aria-hidden="true">♿</span><span class="tl">الوصول الشامل</span>';
  btn.onclick = panel;
  const host = document.querySelector('.top-tools') || document.querySelector('.top-in');
  host && host.appendChild(btn);
  apply();
  window.CSF = window.CSF || {}; window.CSF.a11y = { speak, readPage };
})();
