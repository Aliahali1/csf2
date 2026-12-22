/* ============================================================
   واجهة الطالبة — مغامرات التعاملات الرقمية
   ============================================================ */
(function () {
  const C = window.CSF, cfg = C.CONFIG, A = C.agent;
  const $ = (s, r) => (r || document).querySelector(s);
  const app = $('#app'), scene = $('#scene');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'csf2.session';
  const LUMA = { welcome: 'img/luma-welcome.webp', thinking: 'img/luma-thinking.webp', clue: 'img/luma-clue.webp', encourage: 'img/luma-encourage.webp', achievement: 'img/luma-achievement.webp', goodbye: 'img/luma-goodbye.webp', detective: 'img/luma-detective.webp' };
  const BADGES = {
    expert: { em: '🏆', name: 'وسام خبير التعاملات الرقمية', rule: 'إكمال المحطات الـ 25 بنسبة إتقان أعلى من 90%', cert: 'تجاوز كافة محطات التلعيب الـ 25 بنجاح ونسبة إتقان أعلى من 90%' },
    explorer: { em: '💡', name: 'وسام المتمكنة الذكية', rule: 'الاستفادة من تغذية لمى الراجعة لتصحيح 3 أسئلة على الأقل في المحاولة الثانية أو الثالثة', cert: 'الاستفادة المثالية من التغذية الراجعة الفورية المقدمة من الوكيل الذكي: لمى' },
    shield: { em: '🛡️', name: 'وسام حارس الأمان الرقمي', rule: 'الإجابة الصحيحة من المحاولة الأولى على أسئلة SSL/https وكشف الاحتيال وإشارات الثقة', cert: 'الإجابة الصحيحة الفورية على أسئلة بروتوكول SSL/https وكشف الاحتيال وإشارات الثقة' },
    coop: { em: '🤝', name: 'وسام الروح التعاونية', rule: 'تقييم 5/5 من الزميلة في اللعب الجماعي', cert: 'التفاعل المتميز والمشاركة الفعالة مع الزميلة في نمط اللعب الجماعي' },
    speed: { em: '⚡', name: 'وسام السرعة والدقة', rule: 'متوسط زمن أقل من 5 ثوانٍ مع دقة أعلى من 85%', cert: 'تحقيق السرعة التنافسية العالية مع المحافظة على دقة الإجابات' }
  };
  let S = C.store.rd(KEY, null);
  let remote = { agentOn: true, leaderboard: cfg.LEADERBOARD };
  const save = () => C.store.wr(KEY, S);

  /* ---------- أدوات ---------- */
  function rng(seed) { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function order(seed, n) { const r = rng(seed), a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const firstPage = p => parseInt(String(p).match(/\d{2,3}/)[0], 10);
  function setScene(img, dim) { scene.style.backgroundImage = img ? `url("${img}")` : 'none'; scene.classList.toggle('dim', !!dim); scene.classList.toggle('vivid', !dim && /show-stage|adventure-world|img\/bg\//.test(img || '')); }
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const cols = ['#7c3aed', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6'];
    for (let i = 0; i < 70; i++) { const b = document.createElement('i'); b.style.left = Math.random() * 100 + '%'; b.style.background = cols[i % cols.length]; b.style.animationDuration = 1.8 + Math.random() * 1.6 + 's'; b.style.animationDelay = Math.random() * .5 + 's'; box.appendChild(b); }
    document.body.appendChild(box); setTimeout(() => box.remove(), 4000);
  }
  function focusMain() { const h = app.querySelector('h1,h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: false }); } window.scrollTo(0, 0); }
  function topStats() {
    const el = $('#topStats');
    if (!S || !S.players) { el.innerHTML = ''; return; }
    const pts = S.players.map((p, i) => S.answers.filter(a => a.player === i).reduce((s, a) => s + (a.points || 0), 0));
    el.innerHTML = S.players.map((p, i) => { const k = streakOf(i); return `<span class="chip score-chip"><span aria-hidden="true">⭐</span> ${esc(p.name.split(' ')[0])}: <b>${pts[i]}</b></span>${k >= 2 ? `<span class="chip streak" title="إجابات صحيحة متتالية من أول محاولة"><span aria-hidden="true">🔥</span> ×${k}</span>` : ''}`; }).join('') + `<span class="chip gold"><span aria-hidden="true">🧭</span> ${Math.min(...S.players.map((_, i) => playerAnswers(i).length))}/${C.QUESTIONS.length} محطة</span>`;
  }

  /* ---------- النوافذ ---------- */
  let lastFocus = null;
  function modal(html, opts) {
    closeModal(); lastFocus = document.activeElement;
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modalBg';
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle">${html}</div>`;
    document.body.appendChild(bg);
    const m = bg.querySelector('.modal');
    const f = m.querySelectorAll('button,a,input,select,textarea'); (f[0] || m).focus();
    bg.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !(opts && opts.locked)) closeModal();
      if (e.key === 'Tab') { const items = [...m.querySelectorAll('button:not([disabled]),a,input,select,textarea')]; if (!items.length) return; const i = items.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); } else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); } }
    });
    return m;
  }
  function closeModal() { const b = $('#modalBg'); if (b) b.remove(); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {} }

  /* ---------- عارض صفحات الكتاب ---------- */
  function openBook(page) {
    let p = Math.min(126, Math.max(98, page)); const p0 = p;
    const d = document.createElement('div'); d.className = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'كتاب المهارات الرقمية');
    const prevFocus = document.activeElement;
    const ICO = { x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>' };
    const draw = () => { d.innerHTML = `<header class="lib-head"><b class="lib-title">📖 كتاب الطالبة <span class="lib-page">صفحة ${p}</span></b><button class="book-ctl close" data-k="x" aria-label="إغلاق الكتاب" title="إغلاق (Esc)">${ICO.x}<span>إغلاق</span></button></header><div class="pg"><img src="book/p${p}.webp" alt="صفحة ${p} من كتاب المهارات الرقمية، الوحدة الثالثة" loading="lazy"></div><footer class="lib-nav"><button class="book-ctl" data-k="prev" aria-label="الصفحة السابقة" title="السابقة" ${p <= 98 ? 'disabled' : ''}>${ICO.prev}<span>السابقة</span></button><span class="lib-count" aria-live="polite">${p} <small>(${98}–${126})</small></span>${p !== p0 ? `<button class="book-ctl ghost" data-k="back" aria-label="العودة إلى الصفحة ${p0}">↩ <span>صفحة ${p0}</span></button>` : ''}<button class="book-ctl" data-k="next" aria-label="الصفحة التالية" title="التالية" ${p >= 126 ? 'disabled' : ''}><span>التالية</span>${ICO.next}</button></footer>`; const f = d.querySelector('[data-k=' + (lastK || 'x') + ']:not([disabled])') || d.querySelector('[data-k=x]'); f.focus(); };
    let lastK = '';
    d.addEventListener('click', e => { const k = e.target.closest('button') && e.target.closest('button').dataset.k; if (k === 'x') { d.remove(); prevFocus && prevFocus.focus(); } if (k) lastK = k === 'back' ? '' : k; if (k === 'next' && p < 126) { p++; draw(); } if (k === 'prev' && p > 98) { p--; draw(); } if (k === 'back') { p = p0; draw(); } });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { d.remove(); prevFocus && prevFocus.focus(); } if (e.key === 'ArrowLeft' && p < 126) { p++; lastK = 'next'; draw(); } if (e.key === 'ArrowRight' && p > 98) { p--; lastK = 'prev'; draw(); } });
    document.body.appendChild(d); draw();
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-book]'); if (b) openBook(+b.dataset.book); });

  /* ================= الشاشات ================= */
  function go(view, arg) { closeModal(); (VIEWS[view] || VIEWS.welcome)(arg); topStats(); focusMain(); }

  const VIEWS = {};

  /* ----- الترحيب ----- */
  VIEWS.welcome = function () {
    setScene('img/bg/gate-start.webp');
    const resume = S && S.players && !S.finished;
    app.innerHTML = `
    <section class="hero">
      <div class="card">
        <span class="eyebrow">التقييم القائم على التلعيب · الوحدة الثالثة</span>
        <h1>${esc(cfg.TITLE)}</h1>
        <p class="lead">${esc(cfg.SUBTITLE)}. رافقي <b>لمى</b> في 8 مراحل و${C.QUESTIONS.length} محطة، واكشفي أسرار التسوق الآمن عبر الإنترنت.</p>
        ${resume ? `<div class="bubble" style="margin-bottom:14px">لديكِ رحلة محفوظة باسم <b>${esc(S.players.map(p => p.name).join(' و'))}</b>. <div class="row" style="margin-top:8px"><button class="btn btn-primary" id="resume">أكملي الرحلة</button><button class="btn btn-ghost" id="restart">رحلة جديدة</button></div></div>` : ''}
        <h2 style="font-size:1.1rem;margin-top:6px">اختاري نمط اللعب</h2>
        <div class="modes" role="group" aria-label="أنماط اللعب">
          <button class="mode" data-mode="solo" aria-pressed="false"><img class="ico-img" src="img/icons/mode-solo.webp" alt="" aria-hidden="true"><b>فردي</b><span>تخوضين المحطات الـ ${C.QUESTIONS.length} وحدكِ.</span></button>
          <button class="mode" data-mode="local" aria-pressed="false"><img class="ico-img" src="img/icons/mode-local.webp" alt="" aria-hidden="true"><b>مع صديقتي هنا</b><span>على نفس الجهاز، تجيب كل واحدة عن السؤال نفسه بدورها.</span></button>
          <button class="mode" data-mode="remote" aria-pressed="false"><img class="ico-img" src="img/icons/mode-remote.webp" alt="" aria-hidden="true"><b>مع صديقتي عن بعد</b><span>غرفة بكود من 6 أرقام وأسئلة متطابقة.</span></button>
        </div>
        <p class="small muted" style="margin-top:12px">لمى في هذه اللعبة <b>وكيلة تشخيص آلية</b> تعمل بقواعد ثابتة، وليست إنسانًا. <button class="linkish" id="disc" style="background:none;border:0;color:var(--violet-700);text-decoration:underline;min-height:44px">ماذا تجمع لمى ولماذا؟</button></p>
      </div>
      <img class="hero-luma" src="${LUMA.welcome}" alt="لمى، المحققة التقنية بحجابها البنفسجي، تلوّح بالترحيب">
    </section>`;
    app.querySelectorAll('.mode').forEach(b => b.onclick = () => { C.sfx.unlockAudio(); C.sfx.click(); go('register', b.dataset.mode); });
    $('#disc').onclick = disclosure;
    if (resume) { $('#resume').onclick = () => go('map'); $('#restart').onclick = () => { if (confirmBox()) { S = null; localStorage.removeItem(KEY); go('welcome'); } }; }
  };
  function confirmBox() { return window.confirm('ستبدأ رحلة جديدة وتُحذف الرحلة المحفوظة على هذا الجهاز. هل تريدين المتابعة؟'); }

  function disclosure() {
    modal(`<h2 id="mTitle">ماذا تفعل لمى؟</h2>
      <p>لمى <b>وكيلة تشخيص آلية</b> بقواعد ثابتة، وليست إنسانًا ولا نموذج ذكاء اصطناعي توليدي.</p>
      <ul>
        <li>بعد كل إجابة تخبركِ بنوع الخطأ إن وُجد، وتعطيكِ شرحًا مصوّرًا وتلميحًا وصفحة الكتاب، <b>دون أن تكشف الإجابة</b>؛ فأنتِ من تصل إليها خلال 3 محاولات.</li>
        <li>تقيس إتقانكِ لكل ناتج من نواتج الوحدة.</li>
        <li>في النهاية تبني لكِ خطة علاجية قصيرة، وتسألكِ أسئلة جديدة لتتأكد أنكِ تجاوزتِ الصعوبة.</li>
        <li>ترسل لمعلمتكِ تقريرًا. المعلمة هي صاحبة القرار، وتستطيع إيقاف لمى.</li>
      </ul>
      <p><b>ما يُحفظ:</b> <b>بيانات تعريف</b> هي اسمكِ الأول وفصلكِ فقط، و<b>بيانات أداء</b> هي إجاباتكِ وأزمنتها وعدد المحاولات ومستوى إتقان كل ناتج وخطتكِ العلاجية ونتيجة أسئلة التحقق والأوسمة، وتقييمكِ للعبة ولزميلتكِ بالنجوم دون نص حر. تُحفظ على هذا الجهاز وفي جدول المعلمة، مدة ${esc(cfg.RETENTION)}. لا يُرسل شيء إلى أي خدمة ذكاء اصطناعي.</p>
      <p><b>حقكِ:</b> يمكن لولي أمركِ طلب الاطلاع على بياناتكِ أو تصحيحها أو حذفها أو الانسحاب من البحث عن طريق المدرسة. تُنشر النتائج مجمّعة دون أسماء.</p>
      <details><summary>بطاقة الوكيلة الكاملة</summary><table><tbody>${A.CARD.rows.map(r => `<tr><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></details>
      <button class="btn btn-primary btn-got" id="ok">فهمت</button>`);
    $('#ok').onclick = closeModal;
  }

  /* ----- التسجيل ----- */
  VIEWS.register = function (mode) {
    setScene('img/bg/boulevard.webp');
    const two = mode === 'local';
    const clsOpts = '<option value="">اختاري الفصل</option>' + cfg.CLASSES.map(c => `<option>${esc(c)}</option>`).join('');
    app.innerHTML = `<div class="card" style="max-width:720px;margin:auto">
      <div class="luma-say" style="margin-bottom:16px"><img src="${LUMA.detective}" alt="" aria-hidden="true"><div class="bubble"><b>بطاقة المحققة.</b> اكتبي اسمكِ الأول واختاري فصلكِ لنبدأ.${two ? ' وتكتب صديقتكِ اسمها أيضًا.' : ''}</div></div>
      <h1 style="font-size:1.6rem">${mode === 'solo' ? 'اللعب الفردي' : two ? 'اللعب مع صديقتي على نفس الجهاز' : 'اللعب مع صديقتي عن بعد'}</h1>
      <form id="reg" novalidate>
        <div class="field"><label for="n1">${two ? 'الاسم الأول للطالبة الأولى' : 'اسمكِ الأول فقط'}</label><input id="n1" autocomplete="off" maxlength="20" required></div>
        <div class="field"><label for="c1">الفصل</label><select id="c1" required>${clsOpts}</select></div>
        ${two ? `<div class="field"><label for="n2">الاسم الأول للطالبة الثانية</label><input id="n2" autocomplete="off" maxlength="20" required></div><div class="field"><label for="c2">فصلها</label><select id="c2" required>${clsOpts}</select></div>` : ''}
        ${mode === 'remote' ? `<fieldset class="field" style="border:0;padding:0"><legend style="font-weight:600;color:var(--violet-900)">الغرفة</legend>
          <div class="row"><label class="row"><input type="radio" name="rm" value="new" checked> إنشاء غرفة جديدة</label><label class="row"><input type="radio" name="rm" value="join"> الانضمام بكود</label></div>
          <div class="field" id="joinBox" hidden><label for="code">كود الغرفة (6 أرقام)</label><input id="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" dir="ltr"></div></fieldset>` : ''}
        <p class="err" id="err" role="alert"></p>
        <div class="row"><button class="btn btn-primary" type="submit">ابدئي الرحلة</button><button class="btn btn-ghost" type="button" id="back">رجوع</button></div>
      </form></div>`;
    $('#back').onclick = () => go('welcome');
    if (mode === 'remote') app.querySelectorAll('[name=rm]').forEach(r => r.onchange = () => { $('#joinBox').hidden = r.value !== 'join' || !r.checked; if (r.value === 'new' && r.checked) $('#joinBox').hidden = true; });
    $('#reg').onsubmit = e => {
      e.preventDefault();
      const first = v => v.replace(/\s+/g, ' ').trim().split(' ')[0].slice(0, 20);   // الاسم الأول فقط (تقليل البيانات)
      const n1 = first($('#n1').value), c1 = $('#c1').value;
      if (n1.length < 2) return $('#err').textContent = 'اكتبي الاسم (حرفان على الأقل).';
      if (!c1) return $('#err').textContent = 'اختاري الفصل من القائمة.';
      const players = [{ name: n1, cls: c1 }];
      if (two) { const n2 = first($('#n2').value), c2 = $('#c2').value; if (n2.length < 2 || !c2) return $('#err').textContent = 'أكملي اسم الطالبة الثانية وفصلها.'; players.push({ name: n2, cls: c2 }); }
      let room = '';
      if (mode === 'remote') {
        const join = app.querySelector('[name=rm]:checked').value === 'join';
        if (join) { room = $('#code').value.trim(); if (!/^\d{6}$/.test(room)) return $('#err').textContent = 'كود الغرفة 6 أرقام.'; }
        else room = String(Math.floor(100000 + Math.random() * 900000));
      }
      const sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      S = { sid, mode, players, room, seed: room || sid, started: new Date().toISOString(), stage: 1, answers: [], stageDone: {}, finished: false };
      save();
      C.sync.send('Sessions', { sid, mode, room, name: players.map(p => p.name).join(' + '), cls: players.map(p => p.cls).join(' + ') });
      if (mode === 'remote' && app.querySelector('[name=rm]:checked').value === 'new') return go('room');
      go('map');
    };
  };

  VIEWS.room = function () {
    app.innerHTML = `<div class="card" style="max-width:640px;margin:auto;text-align:center">
      <h1 style="font-size:1.5rem">غرفتكِ جاهزة</h1>
      <p>أرسلي هذا الكود لصديقتكِ عبر منصة مدرستي، لتختار «الانضمام بكود».</p>
      <div class="code-box" aria-label="كود الغرفة">${esc(S.room)}</div>
      <p class="small muted" style="margin-top:10px">ستظهر لكما الأسئلة نفسها بالترتيب نفسه، وتُقارن نتيجتاكما بعد انتهاء كلٍّ منكما. الأسرع في الإجابات الصحيحة تكسب نقاط السرعة.</p>
      <div class="row" style="justify-content:center"><button class="btn btn-ghost" id="copy">نسخ الكود</button><button class="btn btn-primary" id="go">إلى الخريطة</button></div></div>`;
    $('#copy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(S.room); toast('نُسخ الكود'); };
    $('#go').onclick = () => go('map');
  };

  /* ----- تحفيز لمى ----- */
  const CHEER = ['أنتِ محققة ذكية، ركّزي على الكلمات المفتاحية.', 'خذي نفسًا عميقًا واقرئي السيناريو حتى آخره.', 'كل دليل تجمعينه يقرّبكِ من الوسام!', 'لا تستعجلي، الدقة أهم من السرعة.', 'تذكّري: الكتاب صديقكِ، زر 📖 بجانب السؤال.', 'أنا معكِ في كل خطوة، هيا بنا!'];
  const AFTER_RIGHT = ['رائع! دليل صحيح.', 'ممتاز! عقل محققة حقيقية.', 'أحسنتِ! استمري بهذا التركيز.', 'إجابة موفقة! أنا فخورة بكِ.'];
  const AFTER_WRONG = ['لا بأس، الخطأ دليل يقودنا للفهم.', 'اقتربتِ! اقرئي التلميح وحاولي مجددًا.', 'المحققة الذكية تتعلم من كل محاولة.'];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  /* مغامرة واستكشاف: دليل تجمعه المحققة عند إنهاء كل منطقة */
  const FINDS = { 1: ['🗝️', 'مفتاح البوابة'], 2: ['📁', 'ملف المتجر'], 3: ['🔎', 'عدسة السوق'], 4: ['🛒', 'سلة المتسوقة'], 5: ['💳', 'بطاقة المختبر'], 6: ['🛡️', 'درع القلعة'], 7: ['🕵️', 'شارة كاشفة الاحتيال'] };
  function streakOf(i) { const a = playerAnswers(i); let k = 0; for (let j = a.length - 1; j >= 0; j--) { if (a[j].attempts[0] && a[j].attempts[0].chosen === 0) k++; else break; } return k; }
  const TIPS = { 1: 'فكّري: هل التعامل يتم عبر الإنترنت؟', 2: 'اسألي دائمًا: من البائع؟ ومن المشتري؟', 3: 'ميّزي بين نوع السوق ونوع السلعة.', 4: 'تذكّري ترتيب الأزرار في متجر My giftshop.', 5: 'لكل وسيلة دفع خاصية تميزها.', 6: 'ابحثي عن القفل وحرف s.', 7: 'المبالغة والغرابة إشارتا تحذير.' };

  /* خريطة العالم التفاعلية: مواقع الجزر بالنسبة المئوية فوق صورة الخريطة (1672×941) */
  const ISLANDS = { 1: [28.6, 82], 2: [28.7, 55], 3: [44.6, 35], 4: [47.8, 68.5], 5: [60.4, 55], 6: [66.4, 33.5], 7: [84.9, 51.5], 8: [83.4, 77] };
  const TREASURE_AT = [86.1, 16];
  function worldMap(doneCount, nextSt) {
    const pins = C.STAGES.map(s => {
      const done = !!S.stageDone[s.n];
      const open = s.n === 1 || S.stageDone[s.n - 1] || (s.n === 8 && doneCount >= 7);
      const isNext = !done && open && nextSt && nextSt.n === s.n;
      const st = done ? S.stageDone[s.n].stars : 0;
      const [x, y] = ISLANDS[s.n];
      const state = done ? 'done' : isNext ? 'next' : open ? 'open' : 'locked';
      const lbl = `المنطقة ${s.n}: ${s.title}${done ? '، مكتملة' : isNext ? '، وجهتكِ التالية' : open ? '' : '، مقفلة'}`;
      return `<button class="map-pin ${state}" data-s="${s.n}" style="left:${x}%;top:${y}%" ${open ? '' : 'disabled'} aria-label="${esc(lbl)}" title="${esc(lbl)}">
        <span class="pin-dot" aria-hidden="true">${done ? '✓' : open ? s.n : '🔒'}</span>
        <span class="pin-label" aria-hidden="true">${esc(s.title)}${done ? ` <i class="pin-stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</i>` : ''}</span></button>`;
    }).join('');
    const here = nextSt && !S.stageDone[nextSt.n] ? ISLANDS[nextSt.n] : TREASURE_AT;
    const tOpen = doneCount >= 7;
    return `<section class="world card solid" aria-label="خريطة بوليفارد الرياض التفاعلية">
      <div class="world-top"><h2 class="adv-title">🗺️ خريطة التحقيق في بوليفارد الرياض</h2><span class="small muted">اضغطي على جزيرة مفتوحة للانطلاق</span></div>
      <div class="world-map">
        <img class="world-img" src="img/bg/map.webp" srcset="img/bg/map-sm.webp 900w, img/bg/map.webp 1600w" sizes="(max-width: 900px) 100vw, 1100px" alt="خريطة مصوّرة لبوليفارد الرياض فيها جزر المراحل الثماني والكنز">
        <span class="map-fog" aria-hidden="true">${C.STAGES.filter(s => !(s.n === 1 || S.stageDone[s.n - 1] || (s.n === 8 && doneCount >= 7))).map(s => `<i style="left:${ISLANDS[s.n][0]}%;top:${ISLANDS[s.n][1]}%"></i>`).join('')}</span>
        ${pins}
        <button class="map-treasure ${tOpen ? 'open' : ''}" id="mapTreasure" style="left:${TREASURE_AT[0]}%;top:${TREASURE_AT[1]}%" aria-label="${tOpen ? 'كنز نهاية الرحلة: مفتوح، اضغطي لعرض نتائج التحقيق' : 'كنز نهاية الرحلة: مقفل'}"><span aria-hidden="true">${tOpen ? '💎' : '🔒'}</span></button>
        <span class="map-here" style="left:${here[0]}%;top:${here[1]}%" aria-hidden="true"><img src="${LUMA.clue}" alt=""><b>أنتِ هنا</b></span>
      </div>
      <p class="small muted" style="margin:8px 2px 0" id="mapLumaSay" role="status">${tOpen ? 'الكنز يلمع! اضغطي عليه لتفتحي نتائج التحقيق.' : `وجهتكِ التالية: «${esc(nextSt.title)}» · اتبعي المسار المضيء.`}</p>
    </section>`;
  }

  /* ----- الخريطة ----- */
  VIEWS.map = function () {
    setScene('img/bg/boulevard.webp', true);
    const doneCount = Object.keys(S.stageDone).length;
    const nextSt = C.STAGES.find(s => !S.stageDone[s.n]) || C.STAGES[7];
    const seen = S.unlockSeen || 0, fresh = doneCount > seen && doneCount < 8 ? C.STAGES[Math.min(doneCount, 7)] : null;
    S.unlockSeen = doneCount; save();
    const finds = Object.keys(FINDS).map(k => { const got = !!S.stageDone[k]; return `<li class="find ${got ? 'got' : ''}" title="${got ? esc(FINDS[k][1]) : 'لم يُكتشف بعد'}"><span aria-hidden="true">${got ? FINDS[k][0] : '❔'}</span><small>${got ? esc(FINDS[k][1]) : '؟'}</small></li>`; }).join('');
    app.innerHTML = `${fresh ? `<div class="unlock-banner" role="status"><span aria-hidden="true">🗺️</span> منطقة جديدة مفتوحة: <b>${esc(fresh.title)}</b></div>` : ''}
      <section class="explore card solid" aria-label="تقدّم الاستكشاف"><div class="explore-top"><h2 class="adv-title">🧭 رحلة الاستكشاف</h2><span class="chip gold">اكتشفتِ ${Math.min(doneCount, 7)} من 7 مناطق</span></div>
      <div class="explore-bar" aria-hidden="true"><i style="width:${Math.min(doneCount, 7) / 7 * 100}%"></i></div>
      <div class="explore-row"><div style="flex:1"><h3 class="small" style="margin:10px 0 6px">🎒 حقيبة الاكتشافات</h3><ul class="finds">${finds}</ul></div>
      <figure class="chest ${doneCount >= 7 ? 'open' : ''}"><img src="img/bg/treasure-chest.webp" alt=""><figcaption>${doneCount >= 7 ? 'الكنز جاهز! افتحيه في «نتائج التحقيق»' : 'كنز نهاية الرحلة 🔒'}</figcaption></figure></div></section>
      <div class="map-head card solid"><img src="${doneCount >= 7 ? LUMA.achievement : LUMA.clue}" alt="" aria-hidden="true"><div><h1 style="font-size:1.5rem;margin:0">خريطة التحقيق في بوليفارد الرياض</h1><div class="bubble" style="margin-top:6px">${doneCount === 0 ? `مرحبًا يا ${esc(S.players.map(p => p.name.split(' ')[0]).join(' و'))}! نبدأ من «بوابة المحققة». أنا متحمسة!` : doneCount >= 7 ? 'أنهيتِ كل المراحل! افتحي «نتائج التحقيق» لترَي أوسمتكِ.' : `أحسنتِ! أنهيتِ ${doneCount} من 7 مراحل. التالية: «${esc(nextSt.title)}». ${esc(TIPS[nextSt.n] || '')}`}</div>${S.room ? `<p class="small muted" style="margin:6px 0 0">غرفة ${esc(S.room)}</p>` : ''}</div></div>
      ${worldMap(doneCount, nextSt)}
      <h2 class="adv-title path-title">🗂️ قائمة المناطق</h2>
      <div class="path">${C.STAGES.map(s => {
        const qs = C.QUESTIONS.filter(q => q.stage === s.n);
        const done = !!S.stageDone[s.n];
        const open = s.n === 1 || S.stageDone[s.n - 1] || (s.n === 8 && doneCount >= 7);
        const st = done ? S.stageDone[s.n].stars : 0;
        return `<button class="stage-tile ${done ? 'done' : ''} ${fresh && fresh.n === s.n ? 'fresh' : ''} ${open ? 'open' : 'locked'}" data-s="${s.n}" ${open ? '' : 'disabled'} aria-label="المرحلة ${s.n}: ${esc(s.title)}${done ? '، مكتملة' : open ? '' : '، مقفلة'}">
          <span class="num" aria-hidden="true">${done ? '✓' : s.n}</span>${open ? '' : '<span class="lock" aria-hidden="true">🔒 مقفلة</span>'}
          <img src="img/thumb-0${s.n}.webp" alt="" loading="lazy"><span class="t"><b>${esc(s.title)}</b><span class="small muted">${s.n === 8 ? 'التقرير والخطة والأوسمة' : qs.length + ' محطات'}</span> ${done ? `<span class="stars" aria-hidden="true">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>` : ''}</span></button>`;
      }).join('')}</div>`;
    if (fresh) C.sfx.unlock();
    app.querySelectorAll('.stage-tile, .map-pin[data-s]').forEach(b => b.onclick = () => { const n = +b.dataset.s; n === 8 ? go('report') : go('stage', n); });
    const tr = $('#mapTreasure'); if (tr) tr.onclick = () => { if (doneCount >= 7) go('report'); else { C.sfx.soft && C.sfx.soft(); const l = $('#mapLumaSay'); if (l) l.textContent = 'الكنز مقفل الآن 🔒 أنهي المناطق السبع أولًا لتفتحيه!'; } };
  };

  /* ----- مقدمة المرحلة ----- */
  VIEWS.stage = function (n) {
    const s = C.STAGES[n - 1]; setScene(s.img);
    app.innerHTML = `<div class="card" style="max-width:820px;margin:6vh auto 0">
      <span class="eyebrow">🗺️ المنطقة ${n} من 8</span><h1 class="show-title">${esc(s.title)}</h1>
      ${FINDS[n] ? `<p class="small muted" style="margin-top:-4px">ما ستكتشفينه هنا: <b>${FINDS[n][0]} ${esc(FINDS[n][1])}</b> تُضاف إلى حقيبة اكتشافاتكِ.</p>` : ''}
      <div class="luma-say"><img src="${LUMA[s.luma] || LUMA.clue}" alt="" aria-hidden="true"><div class="bubble">${esc(s.story)}<br><b>💡 تلميح لمى:</b> ${esc(TIPS[n] || '')}</div></div>
      <ul class="rules small"><li>⏳ اقرئي السيناريو أولًا، فالخيارات تظهر بعد 3 ثوانٍ.</li><li>🔁 لديكِ 3 محاولات لكل سؤال، وأنتِ من تصل إلى الإجابة.</li><li>📖 زر الكتاب يفتح الصفحة المرتبطة بالسؤال.</li>${S.mode === 'local' ? '<li>👥 تجيب كل طالبة عن السؤال نفسه بدورها.</li>' : ''}</ul>
      <div class="row"><button class="btn btn-primary" id="start">ابدئي المرحلة</button><button class="btn btn-ghost" id="map">الخريطة</button></div></div>`;
    $('#start').onclick = () => { C.sfx.unlockAudio(); S.stage = n; save(); go('question', n); };
    $('#map').onclick = () => go('map');
  };

  /* ----- محطة السؤال ----- */
  function nextPending(n) {
    for (const q of C.QUESTIONS.filter(x => x.stage === n)) for (let p = 0; p < S.players.length; p++) if (!S.answers.some(a => a.qid === q.id && a.player === p)) return { q, player: p };
    return null;
  }
  VIEWS.question = function (n, fromTurn) {
    const s = C.STAGES[n - 1];
    const nx = nextPending(n);
    if (!nx) return stageComplete(n);
    const { q, player } = nx;
    setScene(n === 6 && q.id !== 'Q20' ? 'img/bg/trust.webp' : s.img);
    const two = S.players.length > 1;
    if (two && S.mode === 'local' && !fromTurn) return turnScreen(n, q, player);
    const idx = C.QUESTIONS.indexOf(q), MAX = cfg.MAX_ATTEMPTS;
    const ord = order(S.seed + q.id + (S.mode === 'local' ? player : ''), 4);
    const rec = { qid: q.id, outcome: q.outcome, stage: n, security: !!q.security, player, attempts: [], points: 0 };
    let shownAt = 0; const timers = [];
    const pname = S.players[player].name.split(' ')[0];
    app.innerHTML = `<div class="q-wrap"><div class="card solid show-card">
      <div class="luma-strip" aria-hidden="true"><img id="stripLuma" src="${LUMA.thinking}" alt=""><span id="stripSay">${esc(q.cheer || pick(CHEER))}</span></div>
      <div class="progress" aria-hidden="true"><i style="width:${idx / C.QUESTIONS.length * 100}%"></i></div>
      <div class="q-head"><span class="chip">المحطة ${idx + 1} من ${C.QUESTIONS.length}</span><span class="chip">${esc(s.title)}</span>${two && S.mode === 'local' ? `<span class="turn">دور: ${esc(S.players[player].name)}</span>` : ''}<span class="chip" id="tries">المحاولات: ${MAX}</span></div>
      <h2 class="stem" id="stem">${esc(q.stem)}</h2>
      <div class="q-tools"><button class="tool-btn" data-book="${firstPage(q.page)}"><span class="ti" aria-hidden="true">📖</span><span class="tl">الكتاب ص${esc(q.page)}</span></button><button class="tool-btn" id="hintBtn"><span class="ti" aria-hidden="true">💡</span><span class="tl">تلميح لمى</span></button><button class="tool-btn" id="readBtn"><span class="ti" aria-hidden="true">🔊</span><span class="tl">اقرئي لي</span></button></div>
      <div class="hint-card" id="hintCard" hidden aria-live="polite"></div>
      <div class="timer" id="timer" style="--d:${cfg.DELAY_MS}ms" aria-hidden="true"><i></i></div>
      <div class="countdown" id="cdown" aria-hidden="true"></div>
      <p class="wait-note" id="wait" aria-live="polite">اقرئي السيناريو بتأنٍّ… تظهر الخيارات بعد 3 ثوانٍ.</p>
      <div class="opts frozen" id="opts" role="group" aria-labelledby="stem">${ord.map((oi, k) => `<button class="opt" data-oi="${oi}" disabled><span class="k" aria-hidden="true">${k + 1}</span><span>${esc(q.options[oi].t)}</span></button>`).join('')}</div>
      <div id="diag" aria-live="polite"></div>
    </div>
    <aside class="side-luma" aria-hidden="true"><span class="host-tag">🧭 مرشدة الرحلة: لمى</span><img id="sideLuma" src="${LUMA.thinking}" alt=""><div class="bubble" id="sideSay">${esc(q.cheer || TIPS[n] || pick(CHEER))}</div></aside></div>`;
    const opts = $('#opts');
    const say = (img, txt) => { $('#sideLuma').src = img; $('#sideSay').textContent = txt; $('#stripLuma').src = img; $('#stripSay').textContent = txt; };
    let hintStep = 0; const steps = q.hintSteps || [q.hint];
    function showHint() {
      rec.hint = true; hintStep = Math.min(hintStep + 1, steps.length);
      const hc = $('#hintCard'); hc.hidden = false;
      hc.innerHTML = `<img src="${LUMA.clue}" alt="" aria-hidden="true"><div><b>💡 تلميح لمى ${steps.length > 1 ? `(${hintStep} من ${steps.length})` : ''}</b><ol>${steps.slice(0, hintStep).map(t => `<li>${esc(t)}</li>`).join('')}</ol>
        <div class="row">${hintStep < steps.length ? '<button class="btn btn-ghost btn-sm" id="moreHint">تلميح إضافي ←</button>' : ''}<button class="page-ref" data-book="${firstPage(q.page)}">📖 افتحي ص${esc(q.page)}</button></div></div>`;
      const mh = $('#moreHint'); if (mh) mh.onclick = showHint;
      say(LUMA.clue, steps[hintStep - 1]);
      $('#hintBtn .tl').textContent = hintStep < steps.length ? 'تلميح إضافي' : 'التلميح ظاهر';
      hc.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    $('#hintBtn').onclick = showHint;
    $('#readBtn').onclick = () => C.a11y && C.a11y.speak(q.stem + '. ' + [...opts.querySelectorAll('.opt:not(.struck)')].map((b, i) => (i + 1) + ': ' + b.innerText.replace(/^\d+\s*/, '')).join('. '));
    function unlock() { opts.classList.add('show'); opts.classList.remove('frozen'); opts.querySelectorAll('.opt').forEach(b => { if (!b.classList.contains('struck')) b.disabled = false; }); shownAt = performance.now(); const f = opts.querySelector('.opt:not([disabled])'); f && f.focus(); }
    function reveal() {
      $('#timer').classList.add('run'); C.sfx.tick(cfg.DELAY_MS);
      const cd = $('#cdown'), secs = Math.round(cfg.DELAY_MS / 1000);
      for (let i = 0; i < secs; i++) timers.push(setTimeout(() => { if (!cd) return; cd.textContent = secs - i; cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop'); }, i * 1000));
      timers.push(setTimeout(() => { if (cd) { cd.textContent = ''; cd.classList.remove('pop'); } }, cfg.DELAY_MS));
      timers.push(setTimeout(() => { unlock(); $('#wait').textContent = 'اختاري إجابتكِ.'; }, cfg.DELAY_MS));
    }
    function choose(btn) {
      if (!btn || btn.disabled) return;
      const oi = +btn.dataset.oi, rt = Math.round(performance.now() - shownAt);
      const attempt = rec.attempts.length + 1, opt = q.options[oi];
      rec.attempts.push({ chosen: oi, rt, tag: opt.tag || '' });
      opts.querySelectorAll('.opt').forEach(b => b.disabled = true); opts.classList.add('frozen');
      const dg = A.diagnose({ q, attempt, chosen: oi, rt });
      $('#tries').textContent = 'المحاولات: ' + (MAX - attempt);
      C.sync.send('Attempts_Log', { sid: S.sid, name: S.players[player].name, cls: S.players[player].cls, mode: S.mode, room: S.room, stage: n, qid: q.id, outcome: q.outcome, attempt, chosen: opt.t, correct: oi === 0 ? 1 : 0, rt_ms: rt, diagnosis: dg.code, tag: opt.tag || '' });
      if (oi === 0) {
        btn.classList.add('right'); C.sfx.success();
        rec.points = cfg.POINTS[attempt - 1] || 0;
        say(LUMA.achievement, attempt === 1 ? pick(AFTER_RIGHT) : 'أحسنتِ! وصلتِ إليها بنفسكِ، هكذا يتعلم المحققون.');
        S.answers.push(rec); save(); topStats();
        const card = app.querySelector('.show-card'); card && card.classList.add('win');
        const k = streakOf(player);
        if (attempt === 1) { const ap = document.createElement('div'); ap.className = 'applause'; ap.setAttribute('aria-hidden', 'true'); ap.textContent = k >= 3 ? `✨ 🔥 ${k} اكتشافات متتالية!` : '✨ دليل جديد!'; card && card.appendChild(ap); setTimeout(() => ap.remove(), 1600); if (k === 3 || k === 5 || k === 10) confetti(); }
        doneBox(dg, true);
      } else {
        btn.classList.add('wrong'); C.sfx.soft();
        say(LUMA.encourage, pick(AFTER_WRONG));
        if (attempt >= MAX) { S.answers.push(rec); save(); topStats(); opts.querySelectorAll('.opt').forEach(b => b.classList.remove('struck', 'wrong')); opts.classList.add('closed'); doneBox(dg, false); }
        else setTimeout(() => feedbackModal(opt, dg, btn, attempt), 450);
      }
    }
    function feedbackModal(opt, dg, btn, attempt) {
      const v = C.VISUALS[q.outcome], pg = firstPage(q.page);
      const m = modal(`<div class="luma-top"><img src="${LUMA.thinking}" alt=""><div><span class="eyebrow">بطاقة التغذية الراجعة · بقي لكِ ${MAX - attempt} ${MAX - attempt === 1 ? 'محاولة' : 'محاولتان'}</span><h2 id="mTitle" style="margin:0">لنفهم الفكرة معًا</h2></div></div>
        ${remote.agentOn && dg.label ? `<p><span class="pill developing">تشخيص لمى: ${esc(dg.label)}</span> ${esc(dg.text)}</p>` : ''}
        <div class="why-wrong"><b>❌ لماذا «${esc(opt.t)}» غير صحيح؟</b><br>${esc(opt.why || 'هذا الخيار لا يطابق ما ورد في الكتاب.')}</div>
        <div class="viz"><h3>🧠 ${esc(v.title)}</h3><div class="viz-g">${v.html}</div></div>
        <div class="idea"><b>💡 تلميح لمى:</b>${q.hintSteps ? `<ol style="margin:4px 0 0">${q.hintSteps.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ' ' + esc(q.hint)}</div>
        ${attempt >= 2 ? `<figure class="page-fig"><img src="book/p${pg}.webp" alt="صفحة ${pg} من الكتاب" loading="lazy"><figcaption>صفحة ${pg} من كتابكِ. اضغطي «فتح الصفحة» لتكبيرها.</figcaption></figure>` : ''}
        <button class="page-ref" data-book="${pg}">📖 فتح الصفحة ${esc(q.page)} من كتاب الطالبة</button>
        <button class="btn btn-gold btn-got" id="got">فهمت، سأحاول مرة أخرى ✓</button>`, { locked: true });
      let gotDone = false;
      const got = () => {
        if (gotDone) return; gotDone = true;
        rec.usedFeedback = true;
        try { C.sfx.unlock(); } catch (e) { }
        closeModal();
        btn.classList.remove('wrong'); btn.classList.add('struck');
        unlock(); const w = $('#wait'); if (w) w.textContent = 'اختاري من جديد بناءً على ما فهمتِه.';
        say(LUMA.encourage, (attempt >= 2 ? 'محاولتكِ الأخيرة، وأنا واثقة بكِ! ' : 'أنتِ قادرة! ') + 'تذكّري: ' + steps[Math.min(attempt - 1, steps.length - 1)]);
        opts.scrollIntoView({ block: 'center', behavior: 'smooth' });
      };
      $('#got', m).addEventListener('click', got);
    }
    function doneBox(dg, solved) {
      const box = $('#diag'), v = C.VISUALS[q.outcome];
      const last = !nextPending(n) || (nextPending(n).q.stage !== n);
      const after = (() => { const k = S.answers.length; return k; })();
      box.innerHTML = `<div class="diag ${dg.tone}">
        ${remote.agentOn ? `<p style="margin:0 0 6px"><span class="tag">تشخيص لمى</span><b>${esc(dg.label)}</b> — ${esc(dg.text)}</p>` : ''}
        ${solved ? `<div class="ans"><b>✅ إجابتكِ الصحيحة:</b> ${esc(q.options[0].t)}</div><p class="small" style="margin:0 0 8px"><b>لماذا هي صحيحة؟</b> ${esc(q.explain)}</p><details class="viz"><summary>🧠 ${esc(v.title)} (بطاقة مصوّرة)</summary><div class="viz-g">${v.html}</div></details>`
          : `<div class="agent-decision" role="status"><img src="${LUMA.clue}" alt="" aria-hidden="true"><div><span class="tag">قرار الوكيلة لمى</span>
              <p style="margin:4px 0"><b>لم يُحل هذا السؤال بعد 3 محاولات، وهذا جزء طبيعي من التعلّم.</b></p>
              <ul class="small" style="margin:0;padding-inline-start:18px"><li>القرار: نقلكِ إلى المحطة التالية دون كشف الإجابة.</li><li>${remote.agentOn ? `أضفتُ ناتج «${esc((C.OUTCOMES.find(o => o.id === q.outcome) || {}).short || '')}» إلى خطتكِ العلاجية مع صفحة الكتاب ${esc(q.page)}.` : 'ستراجع معلمتكِ هذا السؤال معكِ.'}</li><li>بعد انتهاء اللعبة ستجيبين سؤال تحقق جديدًا عن الفكرة نفسها.</li></ul>
              <p class="small muted" style="margin:6px 0 0" aria-live="off">الانتقال التلقائي بعد <b id="cd">6</b> ثوانٍ…</p></div></div>`}
        <div class="row"><button class="btn btn-primary" id="next">${last ? 'إنهاء المرحلة' : solved ? 'المحطة التالية' : 'انتقلي الآن'} ←</button><button class="page-ref" data-book="${firstPage(q.page)}">📖 ص${esc(q.page)}</button></div></div>`;
      if (!solved) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      let moved = false; const goNext = () => { if (moved) return; moved = true; go('question', n); };
      $('#next').focus(); $('#next').onclick = goNext;
      if (!solved) { let t = 6; const tick = () => { if (moved || !document.body.contains(box)) return; t--; const c = $('#cd'); if (c) c.textContent = t; if (t <= 0) goNext(); else timers.push(setTimeout(tick, 1000)); }; timers.push(setTimeout(tick, 1000)); }
    }
    opts.addEventListener('click', e => choose(e.target.closest('.opt')));
    const keyH = e => { if (!document.body.contains(opts) || $('#modalBg') || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; const k = +e.key; if (k >= 1 && k <= 4) choose(opts.querySelectorAll('.opt')[k - 1]); };
    document.addEventListener('keydown', keyH); const obs = new MutationObserver(() => { if (!document.body.contains(opts)) { document.removeEventListener('keydown', keyH); timers.forEach(clearTimeout); obs.disconnect(); } }); obs.observe(app, { childList: true });
    reveal();
  };

  function turnScreen(n, q, player) {
    const s = C.STAGES[n - 1], idx = C.QUESTIONS.indexOf(q);
    const other = S.players[1 - player].name.split(' ')[0];
    C.sfx.alert && C.sfx.alert();
    app.innerHTML = `<div class="card solid turn-card" style="max-width:620px;margin:8vh auto 0;text-align:center">
      <img src="${player === 0 ? LUMA.welcome : LUMA.clue}" alt="" aria-hidden="true" style="height:200px;margin:auto">
      <span class="eyebrow">المحطة ${idx + 1} من ${C.QUESTIONS.length} · ${esc(s.title)}</span>
      <h1 style="font-size:1.8rem">دور ${esc(S.players[player].name)}</h1>
      <p>${player === 0 ? `تجيب ${esc(S.players[0].name.split(' ')[0])} أولًا، ثم تجيب ${esc(other)} عن السؤال نفسه.` : `الآن دور ${esc(S.players[1].name.split(' ')[0])} في السؤال نفسه. يا ${esc(other)}، أعطي الجهاز لصديقتكِ ولا تخبريها بالإجابة 🤫`}</p>
      <button class="btn btn-primary" id="go">أنا ${esc(S.players[player].name.split(' ')[0])}، جاهزة!</button></div>`;
    $('#go').onclick = () => { C.sfx.click(); closeModal(); VIEWS.question(n, true); topStats(); focusMain(); };
  }

  function stageComplete(n) {
    const ans = S.answers.filter(a => a.stage === n);
    const first = ans.filter(a => a.attempts[0].chosen === 0).length;
    const stars = first === ans.length ? 3 : first >= ans.length / 2 ? 2 : 1;
    S.stageDone[n] = { stars, at: new Date().toISOString() }; save();
    setScene('img/bg/celebrate.webp');
    C.sfx.badge(); confetti();
    const s = C.STAGES[n - 1];
    const per = S.players.map((p, i) => { const a = ans.filter(x => x.player === i); return `${esc(p.name.split(' ')[0])}: ${a.filter(x => x.attempts[0].chosen === 0).length} من ${a.length}`; }).join(' · ');
    app.innerHTML = `<div class="card" style="max-width:640px;margin:6vh auto 0;text-align:center">
      <div class="trophy-hero" aria-hidden="true"><img src="${LUMA.achievement}" alt=""></div>
      <h1 style="font-size:1.7rem">أنهيتِ «${esc(s.title)}»</h1>
      <p class="stars" style="font-size:2.2rem" aria-label="${stars} من 3 نجوم">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p>
      <p>صحيحة من المحاولة الأولى: <b>${per}</b></p>
      ${FINDS[n] ? `<div class="find-won" role="status"><span aria-hidden="true">${FINDS[n][0]}</span><div><small>اكتشافٌ جديد في حقيبتكِ</small><b>${esc(FINDS[n][1])}</b></div></div>` : ''}
      <div class="bubble" style="text-align:start">${stars === 3 ? 'مذهل! كل الأدلة صحيحة من أول مرة. أنتِ محققة محترفة!' : stars === 2 ? 'عمل جميل! كل محاولة جعلتكِ أقوى.' : 'لا تقلقي، تعلّمتِ من كل محاولة، وسأساعدكِ في الخطة العلاجية.'} ${n < 7 ? '<br><b>💡 للمرحلة القادمة:</b> ' + esc(TIPS[n + 1]) : ''}</div>
      <div class="row" style="justify-content:center;margin-top:14px">${n < 7 ? `<button class="btn btn-primary" id="nx">المرحلة التالية: ${esc(C.STAGES[n].title)}</button>` : `<button class="btn btn-gold" id="nx">افتحي نتائج التحقيق</button>`}<button class="btn btn-ghost" id="map">الخريطة</button></div></div>`;
    $('#nx').onclick = () => n < 7 ? go('stage', n + 1) : go('report');
    $('#map').onclick = () => go('map');
  }
  /* ----- التقرير والخطة العلاجية ----- */
  function playerAnswers(i) { return S.answers.filter(a => a.player === i); }
  function ensurePlans() {
    S.plans = S.plans || {};
    S.players.forEach((p, i) => { if (!S.plans[i]) S.plans[i] = A.plan(A.mastery(playerAnswers(i))); });
    if (!S.reportSent) {
      S.reportSent = true;
      S.players.forEach((p, i) => {
        const o = A.overall(playerAnswers(i)), b = A.badges({ answers: playerAnswers(i) });
        S.badges = S.badges || {}; S.badges[i] = b;
        C.sync.send('Solo_Attempts', { sid: S.sid, name: p.name, cls: p.cls, mode: S.mode, room: S.room, total_points: playerAnswers(i).reduce((s, a) => s + a.points, 0), score_pct: Math.round(o.score * 100), first_pct: Math.round(o.firstRate * 100), mastered_via_feedback: o.recovered, avg_rt_s: o.avgRt ? +(o.avgRt / 1000).toFixed(1) : '', badges: b.map(x => BADGES[x].name).join('، '), mastery: JSON.stringify(Object.fromEntries(Object.values(A.mastery(playerAnswers(i))).map(r => [r.id, Math.round(r.score * 100)]))), plan: S.plans[i].map(x => x.outcome).join(',') });
        b.forEach(x => C.sync.send('Digital_Badges_Log', { sid: S.sid, name: p.name, cls: p.cls, badge: BADGES[x].name }));
      });
      if (S.mode !== 'solo') C.sync.send('Group_Sessions', { sid: S.sid, mode: S.mode === 'local' ? 'محلي' : 'عن بعد', room: S.room, student1: S.players[0].name, cls1: S.players[0].cls, student2: S.players[1] ? S.players[1].name : '', cls2: S.players[1] ? S.players[1].cls : '', score1: playerAnswers(0).reduce((s, a) => s + a.points, 0), score2: S.players[1] ? playerAnswers(1).reduce((s, a) => s + a.points, 0) : '' });
      save();
    }
  }

  VIEWS.report = function (pi) {
    if (S.answers.length < C.QUESTIONS.length * S.players.length) return go('map');
    pi = pi || 0; setScene('img/bg/celebrate.webp', true); ensurePlans();
    const ans = playerAnswers(pi), m = A.mastery(ans), o = A.overall(ans), plan = S.plans[pi];
    const vdone = S.verify && S.verify[pi];
    const vr = vdone ? A.verifyResult(plan, S.verify[pi]) : null;
    const won = (S.badges && S.badges[pi]) || A.badges({ answers: ans });
    if (!S.celebrated) { S.celebrated = true; save(); C.sfx.badge(); confetti(); }
    app.innerHTML = `
    <nav class="report-bar no-print" aria-label="أدوات التقرير">
      ${S.mode !== 'solo' && !S.peerDone ? '<button class="icon-tile" id="peer" aria-label="قيّمي زميلتكِ"><img src="img/icons/peer.webp" alt=""></button>' : ''}
      ${S.mode === 'remote' ? '<button class="icon-tile" id="roomCmp" aria-label="مقارنة نتائج الغرفة"><img src="img/icons/compare.webp" alt=""></button>' : ''}
      ${remote.leaderboard ? '<button class="icon-tile" id="lb" aria-label="لوحة الصدارة"><img src="img/icons/leaderboard.webp" alt=""></button>' : ''}
      ${!S.feedbackDone ? '<button class="icon-tile" id="fb" aria-label="قيّمي اللعبة"><img src="img/icons/rate.webp" alt=""></button>' : ''}
      <button class="icon-tile" id="print" aria-label="طباعة التقرير"><img src="img/icons/print.webp" alt=""></button>
      <button class="icon-tile" id="bye" aria-label="إنهاء"><img src="img/icons/finish.webp" alt=""></button>
    </nav>
    ${S.players.length > 1 ? `<div class="row no-print" role="tablist" style="margin-bottom:12px">${S.players.map((p, i) => `<button role="tab" aria-selected="${i === pi}" class="btn ${i === pi ? 'btn-primary' : 'btn-ghost'}" data-p="${i}">تقرير ${esc(p.name)}</button>`).join('')}</div>` : ''}
    <div class="card solid">
      <div class="treasure-hero" role="img" aria-label="لمى بجانب كنز نهاية الرحلة المفتوح"><span class="treasure-shine" aria-hidden="true"></span><b class="treasure-cap">💎 فتحتِ كنز نهاية الرحلة!</b></div>
      <div class="luma-say"><img src="${LUMA.achievement}" alt="" aria-hidden="true"><div><span class="eyebrow">🏁 نهاية الرحلة · كنز التحقيق</span><h1 style="font-size:1.7rem;margin:0">تقرير المحققة ${esc(S.players[pi].name)}</h1><p class="muted" style="margin:0">${esc(S.players[pi].cls)} · ${S.mode === 'solo' ? 'لعب فردي' : S.mode === 'local' ? 'لعب جماعي محلي' : 'لعب عن بعد · غرفة ' + esc(S.room)}</p><div class="bubble" style="margin-top:8px">${o.score >= 0.9 ? 'إنجاز مذهل! أنتِ خبيرة تعاملات رقمية حقيقية. 🌟' : o.score >= 0.7 ? 'عمل رائع! بقيت خطوات قليلة نتجاوزها معًا في خطتكِ. 💪' : 'أنا فخورة بمثابرتكِ! خطتكِ القصيرة ستجعلكِ أقوى. 🤝'}</div></div></div>
      <div class="kpis" style="margin-top:16px">
        <div class="kpi"><b>${ans.reduce((s, a) => s + a.points, 0)}</b><span>نقطة</span></div>
        <div class="kpi"><b>${Math.round(o.score * 100)}%</b><span>نسبة التحصيل</span></div>
        <div class="kpi"><b>${o.first}/${o.n}</b><span>صحيحة من أول محاولة</span></div>
        <div class="kpi"><b>${o.avgRt ? (o.avgRt / 1000).toFixed(1) : '—'} ث</b><span>متوسط زمن التفكير</span></div>
      </div></div>

    <section class="card solid" style="margin-top:16px" aria-labelledby="mh"><h2 id="mh">إتقانكِ لكل ناتج</h2>
      <div class="bars">${C.OUTCOMES.map(oc => { const r = m[oc.id]; const v = Math.round(r.score * 100); return `<div class="bar"><span>${esc(oc.short)}</span><span class="track" role="img" aria-label="${v}%"><i class="lv-${r.level}" style="width:${Math.max(v, 3)}%"></i></span><span><b>${v}%</b> <span class="pill ${r.level}">${esc(r.levelLabel)}</span></span></div>`; }).join('')}</div>
      <p class="small muted" style="margin-top:10px">المحاولة الأولى = درجة كاملة، الثانية = نصف درجة، الثالثة = ربع درجة. متقنة 80% فأكثر.</p></section>

    <section class="card solid" style="margin-top:16px" aria-labelledby="ph"><h2 id="ph">خطتكِ العلاجية المختصرة</h2>
      ${!remote.agentOn ? '<p>أوقفت المعلمة وكيلة التشخيص مؤقتًا، فستراجعين الخطة معها في الفصل.</p>' : plan.length === 0 ? `<div class="luma-say"><img src="${LUMA.achievement}" alt="" aria-hidden="true"><div class="bubble">ممتاز! أتقنتِ النواتج الستة، فلا تحتاجين خطة علاجية. شاركي زميلاتكِ طريقتكِ في المذاكرة.</div></div>` :
        `<p>بنت لمى هذه الخطة من أخطائكِ. تحتاج نحو 10 دقائق، ثم تجيبين ${plan.reduce((s, x) => s + x.verify.length, 0)} أسئلة جديدة لتتأكدي أنكِ تجاوزتِ الصعوبة.</p>
        <div class="grid">${plan.map((x, k) => { const v = vr && vr[k]; return `<div class="plan-item"><h3>${k + 1}. ${esc(x.title)} <span class="pill ${x.level}">${esc(x.levelLabel)} ${x.before}%</span>${v ? ` ← <span class="pill ${v.status}">${esc(v.statusLabel)} ${v.after}%</span>` : ''}</h3>
          ${x.misconceptions.length ? `<p class="small" style="margin:0"><b>ما لاحظته لمى:</b> ${esc(x.misconceptions.join('، '))}.</p>` : ''}
          <ol><li><b>اقرئي:</b> <button class="page-ref" data-book="${firstPage(x.read)}">📖 ${esc(x.read)}</button></li><li><b>الفكرة:</b> ${esc(x.idea)}</li><li><b>طبّقي:</b> ${esc(x.task)}</li><li><b>تحققي:</b> ${x.verify.length} أسئلة جديدة.</li></ol></div>`; }).join('')}</div>
        <div class="row" style="margin-top:14px">${vdone ? `<span class="pill treated">أكملتِ أسئلة التحقق</span>` : `<button class="btn btn-gold" id="verify">ابدئي أسئلة التحقق</button>`}</div>`}
    </section>

    <section class="card solid" style="margin-top:16px" aria-labelledby="bh"><h2 id="bh">أوسمتكِ الرقمية</h2>
      <div class="badges">${Object.entries(BADGES).map(([k, b]) => `<div class="badge ${won.includes(k) ? 'won' : 'no'}"><img class="badge-img" src="img/badges/${k}.webp" alt="" loading="lazy"><b>${esc(b.name)}</b><small>${esc(b.rule)}</small>${won.includes(k) ? '<span class="pill treated">حصلتِ عليه</span>' : ''}</div>`).join('')}</div>
      ${won.length ? `<div class="row" style="margin-top:12px"><button class="btn btn-ghost" id="certs">عرض شهاداتي وطباعتها</button></div>` : ''}
    </section>

`;
    app.querySelectorAll('[data-p]').forEach(b => b.onclick = () => go('report', +b.dataset.p));
    const on = (id, f) => { const e = $('#' + id); if (e) e.onclick = f; };
    on('verify', () => go('verify', pi));
    on('certs', () => certificates(pi));
    on('peer', peerReview);
    on('roomCmp', roomCompare);
    on('lb', leaderboard);
    on('fb', gameFeedback);
    on('print', () => window.print());
    on('bye', exitGame);
  };

  /* ----- أسئلة التحقق ----- */
  VIEWS.verify = function (pi) {
    setScene('img/bg/gate.webp', true);
    const plan = S.plans[pi]; const ids = plan.flatMap(x => x.verify);
    S.vtmp = S.vtmp || {}; S.vtmp[pi] = S.vtmp[pi] || {};
    const left = ids.filter(id => !S.vtmp[pi][id]);
    if (!left.length) {
      S.verify = S.verify || {}; S.verify[pi] = S.vtmp[pi];
      const vr = A.verifyResult(plan, S.verify[pi]);
      vr.forEach(x => C.sync.send('Remediation', { sid: S.sid, name: S.players[pi].name, cls: S.players[pi].cls, outcome: x.outcome, outcome_title: x.title, before_pct: x.before, after_pct: x.after, status: x.statusLabel, misconceptions: x.misconceptions.join('، '), verify_items: x.verify.join(',') }));
      save(); C.sfx.badge(); confetti();
      const t = vr.filter(x => x.status === 'treated').length;
      app.innerHTML = `<div class="card solid" style="max-width:760px;margin:6vh auto 0"><div class="luma-say"><img src="${t === vr.length ? LUMA.achievement : LUMA.encourage}" alt="" aria-hidden="true"><div class="bubble"><b>${t === vr.length ? 'عالجتِ كل الصعوبات! أنا فخورة بكِ.' : 'تقدّم رائع! بعض النقاط ستراجعها معكِ معلمتكِ.'}</b></div></div>
        <table style="margin-top:14px"><caption>نتيجة التحقق</caption><thead><tr><th>الناتج</th><th>قبل الخطة</th><th>بعد الخطة</th><th>الحالة</th></tr></thead><tbody>${vr.map(x => `<tr><td>${esc(x.title)}</td><td>${x.before}%</td><td>${x.after}%</td><td><span class="pill ${x.status}">${esc(x.statusLabel)}</span></td></tr>`).join('')}</tbody></table>
        <p class="small muted">وصل تقرير العلاج إلى معلمتكِ.</p><div class="row"><button class="btn btn-primary" id="back">العودة إلى التقرير</button></div></div>`;
      $('#back').onclick = () => go('report', pi); return;
    }
    const v = C.VERIFY.find(x => x.id === left[0]); const ord = order(S.seed + v.id, v.options.length);
    const k = ids.length - left.length + 1;
    app.innerHTML = `<div class="q-wrap"><div class="card solid">
      <div class="q-head"><span class="chip">سؤال تحقق ${k} من ${ids.length}</span><span class="chip">${esc(C.OUTCOMES.find(o => o.id === v.outcome).short)}</span>${S.players.length > 1 ? `<span class="turn">${esc(S.players[pi].name)}</span>` : ''}</div>
      <div class="luma-strip" aria-hidden="true"><img src="${LUMA.encourage}" alt=""><span>سؤال تحقق جديد. أنا واثقة بكِ!</span></div><h2 class="stem" id="stem">${esc(v.stem)}</h2><div class="timer run" style="--d:${cfg.DELAY_MS}ms" aria-hidden="true"><i></i></div>
      <div class="opts frozen" id="opts" role="group" aria-labelledby="stem">${ord.map((oi, j) => `<button class="opt" data-oi="${oi}" disabled><span class="k" aria-hidden="true">${j + 1}</span><span>${esc(v.options[oi].t)}</span></button>`).join('')}</div><div id="diag" aria-live="polite"></div></div>
      <aside class="side-luma" aria-hidden="true"><img src="${LUMA.thinking}" alt=""><div class="bubble">سؤال جديد عن الفكرة نفسها. خذي وقتكِ، أنا واثقة بكِ!</div></aside></div>`;
    const opts = $('#opts'); let t0 = 0; C.sfx.tick(cfg.DELAY_MS);
    setTimeout(() => { opts.classList.add('show'); opts.classList.remove('frozen'); opts.querySelectorAll('.opt').forEach(b => b.disabled = false); t0 = performance.now(); opts.querySelector('.opt').focus(); }, cfg.DELAY_MS);
    const pick = btn => {
      if (!btn || btn.disabled) return; const oi = +btn.dataset.oi;
      S.vtmp[pi][v.id] = { chosen: oi, rt: Math.round(performance.now() - t0) }; save();
      opts.querySelectorAll('.opt').forEach(b => b.disabled = true); opts.classList.add('frozen');
      btn.classList.add(oi === 0 ? 'right' : 'wrong');
      oi === 0 ? C.sfx.success() : C.sfx.soft();
      const item = plan.find(x => x.outcome === v.outcome);
      const doneIds = item.verify.filter(id => S.vtmp[pi][id]);
      const now = Math.round(doneIds.filter(id => S.vtmp[pi][id].chosen === 0).length / item.verify.length * 100);
      const all = A.verifyResult(plan, S.vtmp[pi]);
      $('#diag').innerHTML = `<div class="diag ${oi === 0 ? 'ok' : 'warn'}"><p style="margin:0 0 8px"><b>${oi === 0 ? '✅ صحيحة! تجاوزتِ هذه النقطة.' : '✋ ليست صحيحة هذه المرة.'}</b> ${oi === 0 ? esc(v.explain) : 'لن أكشف الإجابة؛ راجعي ص' + esc(v.page) + ' وستراجعها معكِ معلمتكِ.'}</p>
        <h3 style="font-size:1rem;margin:6px 0">📈 تقييمكِ المحدّث</h3>
        <div class="bars">${all.map(x => { const cur = x.outcome === v.outcome ? now : Math.round(x.verify.filter(id => S.vtmp[pi][id] && S.vtmp[pi][id].chosen === 0).length / x.verify.length * 100); const answered = x.verify.some(id => S.vtmp[pi][id]); return `<div class="bar"><span>${esc(x.title)}</span><span class="track" role="img" aria-label="قبل ${x.before}% والآن ${answered ? cur + '%' : 'لم تبدأ'}"><i class="lv-needs" style="width:${Math.max(x.before, 3)}%;opacity:.35;position:absolute"></i><i class="${cur >= 100 ? 'lv-mastered' : cur >= 50 ? 'lv-developing' : 'lv-needs'}" style="width:${answered ? Math.max(cur, 3) : 0}%"></i></span><span>قبل ${x.before}% ← <b>${answered ? cur + '%' : '…'}</b></span></div>`; }).join('')}</div>
        <div class="row" style="margin-top:10px"><button class="btn btn-primary" id="nx">التالي ←</button><button class="page-ref" data-book="${firstPage(v.page)}">📖 ص${esc(v.page)}</button></div></div>`;
      $('#nx').focus(); $('#nx').onclick = () => go('verify', pi);
    };
    opts.addEventListener('click', e => pick(e.target.closest('.opt')));
  };

  /* ----- تقييم الزميلة ----- */
  function stars(id) { return `<div class="rating" id="${id}" role="radiogroup">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-pressed="false" aria-checked="false" aria-label="${n} من 5" data-v="${n}">★</button>`).join('')}</div>`; }
  function bindStars(root) { root.querySelectorAll('.rating').forEach(r => r.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; r.dataset.v = b.dataset.v; r.querySelectorAll('button').forEach(x => { const on = +x.dataset.v <= +b.dataset.v; x.setAttribute('aria-pressed', on); x.setAttribute('aria-checked', x === b); }); })); }
  function peerReview() {
    const pairs = S.mode === 'local' ? [[0, 1], [1, 0]] : [[0, null]];
    const m = modal(`<h2 id="mTitle">قيّمي زميلتكِ</h2>${pairs.map(([a, b], k) => `<fieldset style="border:1px solid var(--violet-100);border-radius:12px;margin-bottom:12px"><legend><b>${esc(S.players[a].name)}</b> تقيّم ${b != null ? '<b>' + esc(S.players[b].name) + '</b>' : 'صديقتها في الغرفة'}</legend>${b == null ? `<div class="field"><label for="pn">اسم صديقتكِ</label><input id="pn" maxlength="40"></div>` : ''}<p class="small">مستوى التفاعل والتشارك:</p>${stars('r' + k)}<div class="field"><label for="w${k}">كلمة شكر (تظهر لزميلتكِ الآن ولا تُحفظ)</label><input id="w${k}" maxlength="80"></div></fieldset>`).join('')}<p class="err" id="perr" role="alert"></p><button class="btn btn-primary btn-got" id="send">إرسال التقييم</button>`);
    bindStars(m);
    $('#send', m).onclick = () => {
      const vals = pairs.map((_, k) => +($('#r' + k, m).dataset.v || 0));
      if (vals.some(v => !v)) return $('#perr', m).textContent = 'اختاري عدد النجوم.';
      pairs.forEach(([a, b], k) => {
        const to = b != null ? S.players[b].name : ($('#pn', m).value.trim() || 'صديقة الغرفة');
        C.sync.send('Peer_Evaluations', { sid: S.sid, room: S.room, from: S.players[a].name, cls: S.players[a].cls, to: String(to).split(' ')[0].slice(0, 20), stars: vals[k], thanks: '' });   // نص الشكر يبقى على الشاشة ولا يُرسل
        if (b != null && vals[k] === 5) { S.badges[b] = S.badges[b] || []; if (!S.badges[b].includes('coop')) { S.badges[b].push('coop'); C.sync.send('Digital_Badges_Log', { sid: S.sid, name: S.players[b].name, cls: S.players[b].cls, badge: BADGES.coop.name }); } }
      });
      S.peerDone = true; save(); closeModal(); toast('شكرًا! وصل التقييم.'); go('report');
    };
  }
  async function roomCompare() {
    modal(`<h2 id="mTitle">نتائج الغرفة ${esc(S.room)}</h2><p id="rc">جارٍ جلب النتائج…</p><button class="btn btn-ghost btn-got" id="cl">إغلاق</button>`); $('#cl').onclick = closeModal;
    const r = await C.sync.get({ action: 'room', code: S.room });
    const el = $('#rc'); if (!el) return;
    if (!r || !r.players) { el.textContent = C.sync.hasBackend() ? 'لم تصل نتيجة صديقتكِ بعد. حاولي بعد قليل.' : 'المقارنة تحتاج ربط اللعبة بجدول المعلمة.'; return; }
    el.outerHTML = `<table><thead><tr><th>الاسم</th><th>النقاط</th><th>الدقة</th><th>متوسط الزمن</th></tr></thead><tbody>${r.players.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.points)}</td><td>${esc(p.first_pct)}%</td><td>${esc(p.avg_rt_s)} ث</td></tr>`).join('')}</tbody></table>${r.fastest ? `<p>⚡ نقطة السرعة والدقة: <b>${esc(r.fastest)}</b></p>` : ''}`;
  }
  async function leaderboard() {
    const cls = S.players[0].cls;
    modal(`<div class="lb-hero" aria-hidden="true"></div><h2 id="mTitle">لوحة الصدارة · ${esc(cls)}</h2><p id="lbx">جارٍ التحميل…</p><p class="small muted">تُعرض الأسماء الأولى فقط، والترتيب حسب النقاط ثم الزمن.</p><button class="btn btn-ghost btn-got" id="cl">إغلاق</button>`); $('#cl').onclick = closeModal;
    const r = await C.sync.get({ action: 'leaderboard', cls });
    const el = $('#lbx'); if (!el) return;
    if (!r || !r.rows) { el.textContent = 'لوحة الصدارة تعمل بعد ربط اللعبة بجدول المعلمة.'; return; }
    el.outerHTML = `<table><thead><tr><th>#</th><th>الاسم</th><th>النقاط</th><th>الزمن</th></tr></thead><tbody>${r.rows.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td>${esc(x.points)}</td><td>${esc(x.avg_rt_s)} ث</td></tr>`).join('')}</tbody></table>`;
  }
  function gameFeedback() {
    const m = modal(`<h2 id="mTitle">ما رأيكِ في اللعبة؟</h2><p>مدى المتعة:</p>${stars('fun')}<p>سهولة الاستخدام:</p>${stars('ease')}<div class="field"><label for="fbw">اقتراح (اختياري، قوليه لمعلمتكِ؛ لا يُحفظ هنا)</label><textarea id="fbw" rows="2" maxlength="200"></textarea></div><p class="err" id="ferr" role="alert"></p><button class="btn btn-primary btn-got" id="send">إرسال</button>`);
    bindStars(m);
    $('#send', m).onclick = () => {
      const f = +($('#fun', m).dataset.v || 0), e = +($('#ease', m).dataset.v || 0);
      if (!f || !e) return $('#ferr', m).textContent = 'اختاري النجوم في السؤالين.';
      S.players.forEach(p => C.sync.send('Game_Feedback', { sid: S.sid, name: p.name, cls: p.cls, fun: f, ease: e, comment: '' }));   // الاقتراح الحر لا يُرسل (تقليل البيانات)
      S.feedbackDone = true; save(); closeModal(); toast('شكرًا لرأيكِ!'); go('report');
    };
  }

  /* ----- الشهادات ----- */
  function certificates(pi) {
    const p = S.players[pi], won = (S.badges && S.badges[pi]) || [];
    const d = new Date(); const hijri = (() => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).format(d); } catch (e) { return ''; } })();
    app.innerHTML = `<div class="row no-print" style="margin-bottom:10px"><button class="btn btn-primary" id="pr">طباعة الشهادات</button><button class="btn btn-ghost" id="bk">العودة للتقرير</button></div>
    ${won.map(k => `<article class="cert"><p class="h">المملكة العربية السعودية - وزارة التعليم<br>${esc(cfg.SCHOOL)}<br>مادة المهارات الرقمية (الصف الثالث المتوسط)</p>
      <h2>🎓 شهادة تكريم وإنجاز رقمي 🎓</h2><p>تُمنح هذه الشهادة للطالبة المتميزة:</p>
      <div class="nm">${esc(p.name)}</div><p>بالصف الثالث المتوسط / فصل: ${esc(p.cls)}</p>
      <p>لقاء استحقاقها وترشحها لـ:</p>
      <img class="cert-badge" src="img/badges/${k}.webp" alt=""><div class="bd">✨ ${esc(BADGES[k].name)} ✨</div><p>(${esc(BADGES[k].cert)})</p>
      <div class="sig"><div>معلمة المادة:<br>المعلمة ${esc(cfg.TEACHER)}</div><div>مديرة المدرسة:<br>${esc(cfg.PRINCIPAL)}</div><div>التاريخ:<br>${esc(hijri)}</div></div></article>`).join('')}`;
    $('#pr').onclick = () => window.print(); $('#bk').onclick = () => go('report', pi); focusMain();
  }

  /* ----- الخروج: لا يُسمح به قبل إكمال اللعبة (المحطات الـ 25 وأسئلة التحقق إن وُجدت خطة) ----- */
  function progress() {
    if (!S || !S.players) return null;
    const N = C.QUESTIONS.length;
    return S.players.map((p, i) => {
      const n = playerAnswers(i).length, stations = n >= N;
      const plan = stations && S.plans ? S.plans[i] : null, hasPlan = !!(plan && plan.length), verified = !!(S.verify && S.verify[i]);
      return { name: p.name, n, N, stations, hasPlan, needVerify: hasPlan && !verified, done: stations && !!S.plans && (!hasPlan || verified) };
    });
  }
  function exitGame() {
    const P = progress();
    if (!P) return go('welcome');
    if (S.finished) return go('goodbye');
    const allSt = P.every(x => x.stations);
    if (allSt && !S.plans) ensurePlans();
    const Q = progress(), done = Q.every(x => x.done);
    if (done) {
      const m = modal(`<h2 id="mTitle">✅ أكملتِ اللعبة</h2><p>أنهيتِ المحطات الـ ${C.QUESTIONS.length}${Q.some(x => x.hasPlan) ? ' وأسئلة التحقق' : ''}. يمكنكِ الخروج الآن.</p>
        <div class="row" style="justify-content:center"><button class="btn btn-primary" id="xOk" type="button">الخروج</button><button class="btn btn-ghost" id="xStay" type="button">البقاء</button></div>`);
      $('#xOk', m).onclick = () => go('goodbye'); $('#xStay', m).onclick = closeModal; return;
    }
    const lines = Q.map(x => `<li><b>${esc(x.name)}</b>: ${!x.stations ? `أجبتِ ${x.n} من ${x.N} محطة، وبقيت ${x.N - x.n}.` : 'أنهيتِ المحطات، وبقيت أسئلة التحقق من خطتكِ العلاجية.'}</li>`).join('');
    const m = modal(`<h2 id="mTitle">⏳ لم تكملي اللعبة بعد</h2><img src="${LUMA.encourage}" alt="" aria-hidden="true" style="height:140px;display:block;margin:0 auto 8px">
      <ul>${lines}</ul><p>لا يمكن الخروج قبل الإكمال. أكملي الآن، ويمكنكِ الخروج بعد الانتهاء.</p>
      <div class="row" style="justify-content:center"><button class="btn btn-primary" id="xGo" type="button">أكملي اللعبة</button></div>`, { locked: true });
    $('#xGo', m).onclick = () => { closeModal(); go(allSt ? (Q.some(x => x.needVerify) ? 'verify' : 'report') : 'map', Math.max(0, Q.findIndex(x => x.needVerify))); };
  }
  window.addEventListener('beforeunload', e => { const P = progress(); if (P && !S.finished && !P.every(x => x.done)) { e.preventDefault(); e.returnValue = ''; } });

  VIEWS.goodbye = function () {
    setScene('img/bg/celebrate.webp'); S.finished = true; save();
    app.innerHTML = `<div class="card" style="max-width:640px;margin:8vh auto 0;text-align:center"><img class="mabrouk" src="img/bg/mabrouk.webp" alt="مبروك!"><img src="${LUMA.goodbye}" alt="" aria-hidden="true" style="height:280px;margin:auto"><h1 style="font-size:1.7rem">إلى اللقاء يا محققة!</h1><p>تذكّري دائمًا: https والقفل، وإشارات الثقة، ولا تشاركي كلمة مرورك مع أحد.</p><button class="btn btn-primary" id="home">الصفحة الرئيسية</button></div>`;
    $('#home').onclick = () => go('welcome');
  };

  /* ---------- بدء التشغيل ---------- */
  const sndUi = () => { const m = C.sfx.muted, b = $('#soundBtn'); b.querySelector('.ti').textContent = m ? '🔇' : '🔊'; b.setAttribute('aria-pressed', String(!m)); b.querySelector('.tl').textContent = m ? 'الصوت مكتوم' : 'الصوت'; };
  $('#soundBtn').onclick = () => { C.sfx.toggle(); sndUi(); }; sndUi();
  $('#exitBtn').onclick = e => { e.preventDefault(); exitGame(); };
  $('#homeBtn').onclick = () => go(S && S.players ? 'map' : 'welcome');
  $('#bookBtn').onclick = () => { const q = document.querySelector('.q-tools [data-book], .plan-item [data-book]'); openBook(q ? +q.dataset.book : 98); };
  $('#brand').onclick = e => { e.preventDefault(); go(S && S.players ? 'map' : 'welcome'); };
  if (!C.sync.hasBackend()) remote.agentOn = !localStorage.getItem('csf2.agent.stopped.local');
  C.sync.get({ action: 'config' }).then(r => { if (r && typeof r.agentOn === 'boolean') { remote.agentOn = r.agentOn; remote.leaderboard = r.leaderboard !== false && cfg.LEADERBOARD; } });
  C.ui = { go };
  go(S && S.players && !S.finished ? 'map' : 'welcome');
})();
