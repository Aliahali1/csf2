/* ============================================================
   لوحة المعلمة: المتابعة، تقرير العلاج، تحليل الأسئلة، الإشراف على الوكيلة، التصدير
   مصدر البيانات: خادم Apps Script (بعد التحقق من الرقم السري في الخادم) أو بيانات هذا الجهاز.
   ============================================================ */
(function () {
  const C = window.CSF, cfg = C.CONFIG, A = C.agent;
  const $ = (s, r) => (r || document).querySelector(s);
  const root = $('#t');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TK = 'csf2.teacher.token', DECK = 'csf2.teacher.decisions', STOPK = 'csf2.agent.stopped.local';
  let token = sessionStorage.getItem(TK), D = null, source = '', settings = { agentOn: true }, tab = 'overview', clsFilter = '';

  async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

  function login(msg) {
    root.innerHTML = `<div class="card solid" style="max-width:480px;margin:10vh auto 0">
      <div class="luma-say"><img src="img/luma-detective.webp" alt="" aria-hidden="true" style="width:80px"><div class="bubble">مرحبًا أستاذة ${esc(cfg.TEACHER)}. أدخلي الرقم السري لعرض بيانات الطالبات.</div></div>
      <form id="lf" style="margin-top:14px"><div class="field"><label for="pin">الرقم السري</label><input id="pin" type="password" autocomplete="current-password" maxlength="64" required></div>
      <p class="err" role="alert">${esc(msg || '')}</p><button class="btn btn-primary" id="login" type="submit">دخول</button></form>
      <p class="small muted" style="margin-top:10px">${C.sync.hasBackend() ? 'يُتحقق من الرقم في خادم Google الخاص بكِ.' : 'وضع الجهاز: لم يُربط خادم Google بعد، فتعرض اللوحة بيانات هذا الجهاز فقط.'}</p></div>`;
    $('#lf').onsubmit = async e => {
      e.preventDefault(); const pin = $('#pin').value.trim();
      if (C.sync.hasBackend()) {
        const r = await C.sync.post({ action: 'login', pin });
        if (!r || !r.token) return login(r && r.error ? r.error : 'الرقم السري غير صحيح، حاولي مرة أخرى.');
        token = r.token; sessionStorage.setItem(TK, token); load();
      } else {
        if (!cfg.LOCAL_PIN_SHA256) return login('وضع الجهاز معطّل. اربطي اللعبة بخادم Apps Script.');
        if ((await sha(pin)) !== cfg.LOCAL_PIN_SHA256) return login('الرقم السري غير صحيح، حاولي مرة أخرى.');
        token = 'local'; sessionStorage.setItem(TK, token); load();
      }
    };
    $('#pin').focus();
  }

  async function load() {
    root.innerHTML = '<p class="card solid">جارٍ تحميل البيانات…</p>';
    if (token !== 'local' && C.sync.hasBackend()) {
      const r = await C.sync.post({ action: 'data', token });
      if (!r || r.error) { sessionStorage.removeItem(TK); return login(r && r.error ? r.error : 'انتهت الجلسة، ادخلي مرة أخرى.'); }
      D = r.sheets; settings = r.settings || settings; source = 'جدول Google';
    } else {
      D = {}; C.sync.localEvents().forEach(e => { (D[e.sheet] = D[e.sheet] || []).push(e); });
      settings.agentOn = !localStorage.getItem(STOPK); source = 'هذا الجهاز فقط';
    }
    ['Attempts_Log', 'Solo_Attempts', 'Remediation', 'Group_Sessions', 'Peer_Evaluations', 'Digital_Badges_Log', 'Game_Feedback', 'Sessions', 'Teacher_Decisions'].forEach(k => D[k] = D[k] || []);
    render();
  }

  /* ---------- تجميع الطالبات ---------- */
  function students() {
    const m = {};
    D.Attempts_Log.forEach(r => { const k = r.sid + '|' + r.name; (m[k] = m[k] || { sid: r.sid, name: r.name, cls: r.cls, mode: r.mode, attempts: [] }).attempts.push(r); });
    D.Solo_Attempts.forEach(r => { const k = r.sid + '|' + r.name; m[k] = Object.assign(m[k] || { sid: r.sid, name: r.name, cls: r.cls, attempts: [] }, { final: r }); });
    D.Remediation.forEach(r => { const k = r.sid + '|' + r.name; if (m[k]) (m[k].remed = m[k].remed || []).push(r); });
    return Object.values(m).map(s => {
      const byQ = {}; s.attempts.sort((a, b) => (+a.attempt) - (+b.attempt)).forEach(a => { (byQ[a.qid] = byQ[a.qid] || { qid: a.qid, outcome: a.outcome, attempts: [] }).attempts.push({ chosen: +a.correct ? 0 : 1, rt: +a.rt_ms, tag: a.tag }); });
      s.answers = Object.values(byQ); s.mastery = A.mastery(s.answers); s.overall = A.overall(s.answers);
      s.done = !!s.final; return s;
    }).filter(s => !clsFilter || s.cls === clsFilter);
  }
  const pct = x => Math.round(x * 100) + '%';
  const lvCls = v => v >= cfg.MASTERY.mastered ? 'h-m' : v >= cfg.MASTERY.developing ? 'h-d' : 'h-n';
  const decisions = () => C.store.rd(DECK, {});

  /* ---------- العرض ---------- */
  const TABS = [['overview', 'نظرة عامة'], ['students', 'الطالبات'], ['remed', 'تقرير العلاج'], ['questions', 'تحليل الأسئلة'], ['groups', 'الجماعي والتقييمات'], ['agent', 'وكيلة التشخيص'], ['export', 'التصدير والإعداد']];
  function render() {
    $('#who').innerHTML = `<span class="chip">المصدر: ${esc(source)}</span><span class="chip ${settings.agentOn ? '' : 'gold'}">لمى: ${settings.agentOn ? 'تعمل' : 'موقوفة'}</span><button class="icon-btn" id="out" aria-label="تسجيل الخروج">⎋</button>`;
    $('#out').onclick = () => { sessionStorage.removeItem(TK); token = null; if (C.sync.hasBackend()) C.sync.post({ action: 'logout', token }); login(); };
    const S = students();
    root.innerHTML = `<div class="card solid" style="margin-bottom:14px"><div class="row"><h1 style="font-size:1.5rem;margin:0;flex:1">لوحة متابعة الطالبات</h1>
      <label class="row small" for="cf">الفصل <select id="cf" class="field" style="min-height:44px;border-radius:10px;border:1.5px solid var(--violet-200);padding:6px"><option value="">كل الفصول</option>${cfg.CLASSES.map(c => `<option ${c === clsFilter ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <button class="btn btn-ghost" id="rl">تحديث</button></div></div>
      <div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</div>
      <div id="panel" role="tabpanel"></div>`;
    $('#cf').onchange = e => { clsFilter = e.target.value; render(); };
    $('#rl').onclick = load;
    root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
    VIEW[tab](S, $('#panel'));
  }
  const VIEW = {};

  VIEW.overview = function (S, el) {
    const done = S.filter(s => s.done), avg = done.length ? done.reduce((x, s) => x + s.overall.score, 0) / done.length : 0;
    const rem = S.flatMap(s => s.remed || []), treated = rem.filter(r => r.status === 'عولج').length;
    const classes = [...new Set(S.map(s => s.cls))].sort();
    el.innerHTML = `<div class="kpis"><div class="kpi"><b>${S.length}</b><span>طالبة بدأت</span></div><div class="kpi"><b>${done.length}</b><span>أكملت المحطات الـ ${CSF.QUESTIONS.length}</span></div><div class="kpi"><b>${pct(avg)}</b><span>متوسط التحصيل</span></div><div class="kpi"><b>${rem.length ? pct(treated / rem.length) : '—'}</b><span>نواتج عولجت بعد الخطة (${treated}/${rem.length})</span></div></div>
      <div class="card solid" style="margin-top:14px"><h2>إتقان النواتج حسب الفصل</h2><p class="small muted">النسبة = متوسط درجة الناتج (أولى = 1، ثانية = 0.5، ثالثة = 0.25). أخضر متقن، أصفر نامٍ، أحمر يحتاج علاجًا.</p>
      <div class="tbl-wrap"><table class="heat"><caption class="sr">إتقان النواتج حسب الفصل</caption><thead><tr><th>الناتج</th>${classes.map(c => `<th>${esc(c)}</th>`).join('')}<th>الكل</th></tr></thead><tbody>
      ${C.OUTCOMES.map(o => { const cell = arr => { const v = arr.filter(s => s.mastery[o.id].n).map(s => s.mastery[o.id].score); if (!v.length) return '<td class="c">—</td>'; const m = v.reduce((a, b) => a + b, 0) / v.length; return `<td class="c ${lvCls(m)}">${pct(m)}</td>`; }; return `<tr><th scope="row">${esc(o.short)}<br><span class="small muted">ص${esc(o.pages)}</span></th>${classes.map(c => cell(S.filter(s => s.cls === c))).join('')}${cell(S)}</tr>`; }).join('')}
      </tbody></table></div></div>`;
  };

  VIEW.students = function (S, el) {
    const dec = decisions();
    el.innerHTML = `<div class="card solid tbl-wrap"><table><caption>الطالبات (${S.length})</caption><thead><tr><th>الاسم</th><th>الفصل</th><th>المحطات</th><th>التحصيل</th><th>أولى صحيحة</th><th>الأوسمة</th><th>الخطة والعلاج</th><th>قراركِ</th><th></th></tr></thead><tbody>
      ${S.sort((a, b) => a.cls.localeCompare(b.cls) || a.name.localeCompare(b.name)).map((s, i) => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.cls)}</td><td>${s.answers.length}/${CSF.QUESTIONS.length}</td><td>${pct(s.overall.score)}</td><td>${s.overall.first}</td><td class="small">${esc(s.final ? s.final.badges : '')}</td>
        <td class="small">${(s.remed || []).map(r => `<span class="pill ${r.status === 'عولج' ? 'treated' : r.status === 'تحسّن جزئي' ? 'partial' : 'refer'}">${esc(r.outcome_title)}: ${esc(r.status)}</span>`).join(' ') || (s.done ? (s.final.plan ? 'لم تُكمل التحقق' : '<span class="pill treated">لا تحتاج خطة</span>') : 'لم تُكمل')}</td>
        <td class="small">${esc((dec[s.sid + '|' + s.name] || {}).label || '—')}</td><td><button class="btn btn-ghost" data-i="${i}" style="min-height:40px;padding:6px 12px">التقرير</button></td></tr>`).join('') || '<tr><td colspan="9">لا توجد بيانات بعد.</td></tr>'}
      </tbody></table></div>`;
    el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => studentReport(S[+b.dataset.i]));
  };

  function studentReport(s) {
    const plan = A.plan(s.mastery);
    const rem = s.remed || [];
    const key = s.sid + '|' + s.name, cur = decisions()[key] || {};
    const diag = {}; s.attempts.filter(a => a.diagnosis && a.attempt == 1 && +a.correct === 0).forEach(a => diag[a.diagnosis] = (diag[a.diagnosis] || 0) + 1);
    const lines = [];
    if (!plan.length) lines.push('أتقنت النواتج الستة (80% فأكثر)، ولا تحتاج خطة علاجية.');
    rem.forEach(r => lines.push(`${r.outcome_title}: من ${r.before_pct}% إلى ${r.after_pct}%، الحالة: ${r.status}.`));
    if (plan.length && !rem.length) lines.push('بُنيت الخطة ولم تُكمل أسئلة التحقق بعد.');
    if (diag.rushed >= 3) lines.push(`تسرّع محتمل في ${diag.rushed} أسئلة.`);
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modalBg';
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="rt" style="max-width:860px"><h2 id="rt">تقرير علاج: ${esc(s.name)} · ${esc(s.cls)}</h2>
      <p class="note small">${esc(A.teacherReport({ answers: s.answers }).note)}</p>
      <h3>الملخص</h3><ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <h3>الإتقان لكل ناتج</h3><table><thead><tr><th>الناتج</th><th>الأسئلة</th><th>أولى صحيحة</th><th>الدرجة</th><th>المستوى</th><th>بعد الخطة</th></tr></thead><tbody>
      ${C.OUTCOMES.map(o => { const r = s.mastery[o.id], rr = rem.find(x => x.outcome === o.id); return `<tr><td>${esc(o.short)}</td><td>${r.n}</td><td>${r.first}/${r.n}</td><td>${pct(r.score)}</td><td><span class="pill ${r.level}">${esc(r.levelLabel)}</span></td><td>${rr ? `${rr.after_pct}% · ${esc(rr.status)}` : '—'}</td></tr>`; }).join('')}</tbody></table>
      <h3 style="margin-top:12px">أنماط الخطأ في المحاولة الأولى</h3><p>${Object.keys(diag).length ? Object.entries(diag).map(([k, v]) => `${{ rushed: 'تسرّع محتمل', misconception: 'خلط مفاهيمي' }[k] || k}: ${v}`).join(' · ') : 'لا أخطاء في المحاولة الأولى.'}</p>
      <h3>قراركِ (يُحفظ ويُسجَّل)</h3>
      <div class="row">${[['approve', 'اعتماد التقرير'], ['class', 'متابعة صفية'], ['refer', 'إحالة لخطة فردية'], ['override', 'أختلف مع التشخيص']].map(([k, l]) => `<button class="btn ${cur.d === k ? 'btn-primary' : 'btn-ghost'}" data-d="${k}" data-l="${l}">${l}</button>`).join('')}</div>
      <div class="field" style="margin-top:10px"><label for="dn">ملاحظة</label><input id="dn" value="${esc(cur.note || '')}" maxlength="200"></div>
      <div class="row"><button class="btn btn-ghost" id="pr">طباعة</button><button class="btn btn-ghost" id="cl">إغلاق</button></div></div>`;
    document.body.appendChild(bg); $('#cl', bg).focus();
    const close = () => { bg.remove(); render(); };
    $('#cl', bg).onclick = close; bg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    $('#pr', bg).onclick = () => window.print();
    bg.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const all = decisions(); all[key] = { d: b.dataset.d, label: b.dataset.l, note: $('#dn', bg).value.trim(), at: new Date().toISOString() }; C.store.wr(DECK, all);
      C.sync.send('Teacher_Decisions', { sid: s.sid, name: s.name, cls: s.cls, decision: b.dataset.l, note: $('#dn', bg).value.trim() });
      bg.querySelectorAll('[data-d]').forEach(x => x.className = 'btn ' + (x === b ? 'btn-primary' : 'btn-ghost'));
    });
  }

  VIEW.remed = function (S, el) {
    const rem = S.flatMap(s => (s.remed || []).map(r => Object.assign({ cls: s.cls }, r)));
    const by = C.OUTCOMES.map(o => { const r = rem.filter(x => x.outcome === o.id); return { o, n: r.length, t: r.filter(x => x.status === 'عولج').length, p: r.filter(x => x.status === 'تحسّن جزئي').length, f: r.filter(x => x.status !== 'عولج' && x.status !== 'تحسّن جزئي') }; });
    const pending = S.filter(s => s.done && s.final.plan && !(s.remed || []).length);
    el.innerHTML = `<div class="card solid"><h2>تقرير علاج مستوى الطالبات</h2><p class="small muted">«عولج» = أجابت سؤالي التحقق صحيحًا، «تحسّن جزئي» = سؤالًا واحدًا، «يحتاج متابعة» = لا شيء. سؤالان لكل ناتج مؤشر لا حكم نهائي.</p>
      <table><thead><tr><th>الناتج</th><th>في الخطط</th><th>عولج</th><th>تحسّن جزئي</th><th>يحتاج متابعتكِ</th></tr></thead><tbody>${by.map(x => `<tr><td>${esc(x.o.short)}</td><td>${x.n}</td><td>${x.t}</td><td>${x.p}</td><td>${x.f.length ? x.f.map(r => esc(r.name) + ' (' + esc(r.cls) + ')').join('، ') : '—'}</td></tr>`).join('')}</tbody></table>
      ${pending.length ? `<p style="margin-top:12px"><b>أنهين اللعبة ولم يُكملن أسئلة التحقق:</b> ${pending.map(s => esc(s.name) + ' (' + esc(s.cls) + ')').join('، ')}</p>` : ''}</div>`;
  };

  VIEW.questions = function (S, el) {
    const L = D.Attempts_Log.filter(r => !clsFilter || r.cls === clsFilter);
    const rows = C.QUESTIONS.map(q => {
      const a = L.filter(r => r.qid === q.id), first = a.filter(r => r.attempt == 1), fc = first.filter(r => +r.correct === 1).length;
      const fb = a.filter(r => r.attempt == 2).length;
      const wrong = {}; first.filter(r => +r.correct === 0).forEach(r => wrong[r.chosen] = (wrong[r.chosen] || 0) + 1);
      const top = Object.entries(wrong).sort((x, y) => y[1] - x[1])[0];
      const rt = first.length ? first.reduce((s, r) => s + (+r.rt_ms || 0), 0) / first.length / 1000 : 0;
      return { q, n: first.length, rate: first.length ? fc / first.length : null, fb: first.length ? fb / first.length : null, top, rt };
    });
    el.innerHTML = `<div class="card solid tbl-wrap"><h2>تحليل الأسئلة (Questions_Analytics)</h2><p class="small muted">مرتبة من الأصعب. «استخدام التغذية» = نسبة من فتحن بطاقة «فهمت» في السؤال.</p><table><thead><tr><th>المحطة</th><th>الناتج</th><th>ص</th><th>الطالبات</th><th>صحيحة أولى</th><th>استخدام التغذية</th><th>متوسط الزمن</th><th>المشتت الأكثر اختيارًا</th></tr></thead><tbody>
      ${rows.sort((a, b) => (a.rate ?? 2) - (b.rate ?? 2)).map(r => `<tr><td><b>${r.q.id}</b> <span class="small">${esc(r.q.stem.slice(0, 70))}…</span></td><td>${r.q.outcome}</td><td>${esc(r.q.page)}</td><td>${r.n}</td><td class="${r.rate == null ? '' : lvCls(r.rate)}">${r.rate == null ? '—' : pct(r.rate)}</td><td>${r.fb == null ? '—' : pct(r.fb)}</td><td>${r.n ? r.rt.toFixed(1) + ' ث' : '—'}</td><td class="small">${r.top ? esc(r.top[0]) + ' (' + r.top[1] + ')' : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  };

  VIEW.groups = function (S, el) {
    const t = (title, rows, cols) => `<div class="card solid tbl-wrap" style="margin-bottom:14px"><h2>${title}</h2><table><thead><tr>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${esc(r[c[0]])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}">لا توجد بيانات.</td></tr>`}</tbody></table></div>`;
    const f = D.Game_Feedback, avg = k => f.length ? (f.reduce((s, r) => s + (+r[k] || 0), 0) / f.length).toFixed(1) : '—';
    el.innerHTML = t('الجلسات الجماعية', D.Group_Sessions, [['mode', 'النمط'], ['room', 'كود الغرفة'], ['student1', 'الطالبة 1'], ['score1', 'نقاطها'], ['student2', 'الطالبة 2'], ['score2', 'نقاطها']])
      + t('تقييم الزميلة', D.Peer_Evaluations, [['from', 'المقيِّمة'], ['to', 'الزميلة'], ['stars', 'النجوم'], ['thanks', 'كلمة الشكر']])
      + t(`تقييم اللعبة (المتعة ${avg('fun')}/5 · السهولة ${avg('ease')}/5)`, f, [['name', 'الطالبة'], ['cls', 'الفصل'], ['fun', 'المتعة'], ['ease', 'السهولة'], ['comment', 'الاقتراح']])
      + t('سجل الأوسمة', D.Digital_Badges_Log, [['name', 'الطالبة'], ['cls', 'الفصل'], ['badge', 'الوسام'], ['at', 'التاريخ']]);
  };

  VIEW.agent = function (S, el) {
    el.innerHTML = `<div class="card solid"><h2>بطاقة الوكيلة: ${esc(A.CARD.name)} (الإصدار ${A.CARD.version})</h2>
      <table><tbody>${A.CARD.rows.map(r => `<tr><th scope="row" style="width:160px">${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>
      <div class="card solid" style="margin-top:14px"><h2>الإشراف البشري</h2>
      <p>الحالة الآن: <b>${settings.agentOn ? 'تعمل' : 'موقوفة'}</b>. عند الإيقاف تستمر اللعبة بالتغذية الراجعة والإجابة الصحيحة فقط، دون تشخيص ولا خطة علاجية آلية.</p>
      <div class="row"><button class="btn ${settings.agentOn ? 'btn-gold' : 'btn-primary'}" id="toggle">${settings.agentOn ? 'إيقاف لمى فورًا' : 'استئناف لمى'}</button><button class="btn btn-ghost" id="wipe">مسح بيانات هذا الجهاز</button></div>
      <p class="small muted" style="margin-top:8px">${C.sync.hasBackend() ? 'الإيقاف يُحفظ في ورقة Settings ويصل لكل الأجهزة عند فتح اللعبة.' : 'في وضع الجهاز يؤثر الإيقاف على هذا الجهاز فقط.'}</p></div>
      <div class="card solid" style="margin-top:14px"><h2>قواعد التشخيص المعلنة</h2><ul>
        <li><b>إتقان:</b> صحيحة من المحاولة الأولى.</li><li><b>تسرّع محتمل:</b> خطأ خلال أقل من ${cfg.RUSH_MS / 1000} ثانية من ظهور الخيارات.</li>
        <li><b>خلط مفاهيمي:</b> خطأ أول، ويُحدَّد نوع الخلط من وسم المشتت المختار.</li><li><b>تعلّم من التغذية:</b> صحيحة في المحاولة الثانية أو الثالثة.</li><li><b>فجوة:</b> خطأ في المحاولة الثانية.</li><li><b>يحتاج علاجًا:</b> خطأ في المحاولات الثلاث، ولا تُكشف الإجابة للطالبة.</li>
        <li><b>المستوى:</b> متقنة ≥ ${cfg.MASTERY.mastered * 100}%، نامية ≥ ${cfg.MASTERY.developing * 100}%، وإلا تحتاج علاجًا. الخطة تشمل أضعف ${cfg.MAX_PLAN_OUTCOMES} نواتج دون الإتقان، و${cfg.VERIFY_PER_OUTCOME} أسئلة تحقق لكل ناتج.</li></ul></div>
      <div class="card solid" style="margin-top:14px"><h2>سجل قراراتكِ</h2><table><thead><tr><th>الطالبة</th><th>القرار</th><th>الملاحظة</th><th>الوقت</th></tr></thead><tbody>${Object.entries(decisions()).map(([k, v]) => `<tr><td>${esc(k.split('|')[1])}</td><td>${esc(v.label)}</td><td>${esc(v.note)}</td><td>${esc(new Date(v.at).toLocaleString('ar-SA'))}</td></tr>`).join('') || '<tr><td colspan="4">لا قرارات بعد.</td></tr>'}</tbody></table></div>
      <div class="card solid" style="margin-top:14px"><h2>سجل التغييرات</h2><ul><li>1.0.0 (ديسمبر 2026): الإصدار الأول. تشخيص كل إجابة، الإتقان لكل ناتج، خطة علاجية من الكتاب، أسئلة تحقق، تقرير المعلمة، إيقاف ومسح.</li></ul></div>`;
    $('#toggle').onclick = async () => {
      const on = !settings.agentOn;
      if (C.sync.hasBackend() && token !== 'local') { const r = await C.sync.post({ action: 'setting', token, key: 'agentOn', value: on }); if (!r || r.error) return alert('تعذّر الحفظ في الخادم.'); }
      else { on ? localStorage.removeItem(STOPK) : localStorage.setItem(STOPK, '1'); }
      settings.agentOn = on; C.sync.send('Teacher_Decisions', { decision: on ? 'استئناف الوكيلة' : 'إيقاف الوكيلة' }); render();
    };
    $('#wipe').onclick = () => { if (confirm('سيُحذف كل ما حُفظ على هذا الجهاز من محاولات وقرارات. البيانات في جدول Google لا تتأثر. متابعة؟')) { C.sync.clearLocal(); localStorage.removeItem(DECK); localStorage.removeItem('csf2.session'); load(); } };
  };

  VIEW.export = function (S, el) {
    el.innerHTML = `<div class="card solid"><h2>التصدير إلى Excel</h2><p>ملف واحد بكل الأوراق: الطالبات (ملخص وإتقان كل ناتج)، المحاولات، العلاج، تحليل الأسئلة، الجماعي، التقييمات، الأوسمة.</p><button class="btn btn-primary" id="xl">تنزيل ملف Excel</button> <span id="xs" class="small muted" role="status"></span></div>
      <div class="card solid" style="margin-top:14px"><h2>ربط Google Sheets</h2><p>${C.sync.hasBackend() ? 'اللعبة مرتبطة بخادمكِ.' : 'غير مرتبطة بعد. الخطوات في ملف README (القسم «الربط بـ Google Sheets»): انسخي backend/Code.gs إلى Apps Script، شغّلي setup، انشري تطبيق ويب، ثم ضعي الرابط في js/config.js.'}</p></div>`;
    $('#xl').onclick = async () => {
      $('#xs').textContent = 'جارٍ التجهيز…';
      if (!window.XLSX) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'js/vendor/xlsx.full.min.js'; sc.integrity = 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT'; sc.onload = res;   /* نسخة ثابتة داخل المستودع (SheetJS 0.20.3، Apache-2.0) مع بصمة تحقق */ sc.onerror = rej; document.head.appendChild(sc); }).catch(() => {});
      if (!window.XLSX) return $('#xs').textContent = 'تعذّر تحميل مكتبة Excel. تحققي من الاتصال.';
      const wb = XLSX.utils.book_new();
      const sum = S.map(s => Object.assign({ 'الاسم': s.name, 'الفصل': s.cls, 'المحطات': s.answers.length, 'التحصيل %': Math.round(s.overall.score * 100), 'صحيحة أولى': s.overall.first, 'الأوسمة': s.final ? s.final.badges : '' }, Object.fromEntries(C.OUTCOMES.map(o => [o.short + ' %', Math.round(s.mastery[o.id].score * 100)])), { 'العلاج': (s.remed || []).map(r => r.outcome_title + ': ' + r.status).join(' | '), 'قرار المعلمة': (decisions()[s.sid + '|' + s.name] || {}).label || '' }));
      const add = (name, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ '': 'لا بيانات' }]), name);
      add('الطالبات', sum); add('Attempts_Log', D.Attempts_Log); add('Solo_Attempts', D.Solo_Attempts); add('Remediation', D.Remediation); add('Group_Sessions', D.Group_Sessions); add('Peer_Evaluations', D.Peer_Evaluations); add('Digital_Badges_Log', D.Digital_Badges_Log); add('Game_Feedback', D.Game_Feedback);
      wb.Workbook = { Views: [{ RTL: true }] };
      XLSX.writeFile(wb, 'نتائج-مغامرات-التعاملات-الرقمية.xlsx'); $('#xs').textContent = 'تم التنزيل.';
    };
  };

  token ? load() : login();
})();
