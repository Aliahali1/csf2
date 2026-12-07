/* ============================================================
   «لمى» وكيلة التشخيص — قواعد ثابتة معلنة، تعمل داخل المتصفح، بلا نموذج لغوي ولا اتصال خارجي.
   ما تفعله: تشخّص كل إجابة، تعرض الإجابة الصحيحة بعد التغذية الفورية، تقيس الإتقان لكل ناتج،
   تبني خطة علاجية مختصرة من الكتاب، تطرح أسئلة تحقق، وتُصدر تقريرًا للمعلمة.
   ما لا تفعله: لا تُصدر درجة رسمية، ولا تعدّل الأسئلة، ولا تتخذ قرار الإحالة النهائي (للمعلمة).
   ============================================================ */
(function (root) {
  const CSF = (root.CSF = root.CSF || {});
  const cfg = () => CSF.CONFIG || { MASTERY: { mastered: 0.8, developing: 0.5 }, RUSH_MS: 1800, VERIFY_PER_OUTCOME: 2, MAX_PLAN_OUTCOMES: 3 };

  const TAGS = {
    'جزء-بدل-كل': 'أخذ جزء من المفهوم على أنه المفهوم كله',
    'خلط-واقعي-إلكتروني': 'الخلط بين التعامل الواقعي والتعامل عبر الإنترنت',
    'خلط-ميزة-عيب': 'الخلط بين مزايا التجارة الإلكترونية وعيوبها',
    'خلط-النماذج': 'الخلط بين نماذج B2B وB2C وC2C',
    'خلط-نموذج-سوق': 'الخلط بين نموذج التجارة ونوع السوق أو السلعة',
    'خلط-نموذج-تقنية': 'الخلط بين نموذج التجارة وتقنياتها',
    'خلط-أنواع-الأسواق': 'الخلط بين أنواع الأسواق الإلكترونية',
    'خلط-مادي-افتراضي': 'الخلط بين السلع المادية والافتراضية',
    'ترتيب-خطوات': 'ترتيب خطوات التسوق أو الطلب',
    'قراءة-واجهة': 'قراءة عناصر واجهة المتجر',
    'سلوك-غير-آمن': 'اختيار سلوك غير آمن مع البيانات',
    'خلط-التقنيات': 'الخلط بين تقنيات التجارة الإلكترونية',
    'خلط-وسائل-الدفع': 'الخلط بين وسائل الدفع الإلكتروني',
    'إهمال-مؤشر-الأمان': 'إهمال مؤشرات الأمان في الموقع',
    'فهم-خاطئ-للمصطلح': 'فهم خاطئ لمصطلح الأمان',
    'خلط-ثقة-تحذير': 'الخلط بين إشارات الثقة وإشارات التحذير'
  };

  /* ---------- 1) تشخيص الإجابة الواحدة ----------
     a = { q, attempt (1..), chosen (فهرس الخيار الأصلي، 0 = الصحيح), rt (مللي ثانية منذ ظهور الخيارات) } */
  function diagnose(a) {
    const q = a.q, ok = a.chosen === 0, opt = q.options[a.chosen] || {};
    const correct = q.options[0].t;
    const rushed = a.rt != null && a.rt < cfg().RUSH_MS;
    if (ok && a.attempt === 1) return { code: 'mastered', label: 'إتقان', tone: 'ok', text: rushed ? 'إجابة صحيحة وسريعة. ثبّتي الفكرة بقراءة الشرح.' : 'إجابة صحيحة من المحاولة الأولى.', correct, why: q.explain };
    if (ok) return { code: 'recovered', label: 'تعلّم من التغذية الراجعة', tone: 'ok', text: 'صحّحتِ إجابتكِ بعد الشرح. هذا تعلّم حقيقي، وسأتابع هذا الناتج في الخطة.', correct, why: q.explain };
    const tag = opt.tag || '';
    if (a.attempt >= 2) return { code: 'gap', label: 'فجوة تحتاج علاجًا', tone: 'bad', text: 'الخطأ تكرر في هذا المفهوم، فسأضعه في خطتكِ العلاجية.', correct, why: q.explain, chosenWhy: opt.why, tag, tagLabel: TAGS[tag] || '' };
    if (rushed) return { code: 'rushed', label: 'تسرّع محتمل', tone: 'warn', text: 'اخترتِ بسرعة كبيرة بعد ظهور الخيارات. اقرئي السيناريو مرة أخرى بتأنٍّ.', correct, why: q.explain, chosenWhy: opt.why, tag, tagLabel: TAGS[tag] || '' };
    return { code: 'misconception', label: 'خلط مفاهيمي', tone: 'warn', text: TAGS[tag] ? 'يبدو أن السبب: ' + TAGS[tag] + '.' : 'هذا الخيار غير صحيح.', correct, why: q.explain, chosenWhy: opt.why, tag, tagLabel: TAGS[tag] || '' };
  }

  /* ---------- 2) قياس الإتقان لكل ناتج ----------
     answers: [{ qid, outcome, attempts:[{chosen, rt}], solved }]
     الدرجة = 1 للصحيحة من الأولى، 0.5 بعد الشرح، 0 غير ذلك. */
  function level(score) { const m = cfg().MASTERY; return score >= m.mastered ? 'mastered' : score >= m.developing ? 'developing' : 'needs'; }
  const LEVEL_LABEL = { mastered: 'متقنة', developing: 'نامية', needs: 'تحتاج علاجًا' };
  function itemScore(a) { if (!a || !a.attempts || !a.attempts.length) return 0; if (a.attempts[0].chosen === 0) return 1; if (a.attempts[1] && a.attempts[1].chosen === 0) return 0.5; return 0; }
  function mastery(answers, outcomes) {
    const res = {};
    (outcomes || CSF.OUTCOMES).forEach(o => { res[o.id] = { id: o.id, n: 0, sum: 0, first: 0, tags: {} }; });
    answers.forEach(a => {
      const r = res[a.outcome]; if (!r) return;
      r.n++; r.sum += itemScore(a); if (a.attempts[0] && a.attempts[0].chosen === 0) r.first++;
      a.attempts.forEach(t => { if (t.tag) r.tags[t.tag] = (r.tags[t.tag] || 0) + 1; });
    });
    Object.values(res).forEach(r => { r.score = r.n ? r.sum / r.n : 0; r.firstRate = r.n ? r.first / r.n : 0; r.level = r.n ? level(r.score) : 'na'; r.levelLabel = LEVEL_LABEL[r.level] || '—'; });
    return res;
  }
  function overall(answers) {
    const n = answers.length || 1;
    const first = answers.filter(a => a.attempts[0] && a.attempts[0].chosen === 0).length;
    const score = answers.reduce((s, a) => s + itemScore(a), 0) / n;
    const rts = answers.map(a => a.attempts[0] && a.attempts[0].rt).filter(x => x != null);
    const avgRt = rts.length ? rts.reduce((s, x) => s + x, 0) / rts.length : null;
    const recovered = answers.filter(a => a.attempts.length > 1 && a.attempts[a.attempts.length - 1].chosen === 0).length;
    const rushed = answers.filter(a => a.attempts[0] && a.attempts[0].chosen !== 0 && a.attempts[0].rt < cfg().RUSH_MS).length;
    return { n: answers.length, first, firstRate: first / n, score, avgRt, recovered, rushed };
  }

  /* ---------- 3) الخطة العلاجية المختصرة ---------- */
  function plan(m, verifyBank) {
    const weak = Object.values(m).filter(r => r.level === 'needs' || r.level === 'developing').sort((a, b) => a.score - b.score).slice(0, cfg().MAX_PLAN_OUTCOMES);
    const bank = verifyBank || CSF.VERIFY;
    return weak.map(r => {
      const o = CSF.OUTCOMES.find(x => x.id === r.id), rem = CSF.REMEDY[r.id];
      const tags = Object.entries(r.tags).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => TAGS[t]).filter(Boolean);
      return { outcome: r.id, title: o.short, level: r.level, levelLabel: r.levelLabel, before: Math.round(r.score * 100), misconceptions: tags, read: rem.read, idea: rem.idea, task: rem.task,
        verify: bank.filter(v => v.outcome === r.id).slice(0, cfg().VERIFY_PER_OUTCOME).map(v => v.id) };
    });
  }

  /* ---------- 4) تقييم أسئلة التحقق ----------
     vAnswers: { V1a: {chosen, rt}, ... } (المحاولة الأولى فقط) */
  function verifyResult(p, vAnswers) {
    return p.map(item => {
      const got = item.verify.filter(id => vAnswers[id] && vAnswers[id].chosen === 0).length;
      const n = item.verify.length || 1, after = Math.round(got / n * 100);
      const status = after === 100 ? 'treated' : after >= 50 ? 'partial' : 'refer';
      return Object.assign({}, item, { after, got, n, status, statusLabel: { treated: 'عولج', partial: 'تحسّن جزئي', refer: 'يحتاج متابعة المعلمة' }[status] });
    });
  }

  /* ---------- 5) تقرير المعلمة ---------- */
  function teacherReport(s) {
    const m = mastery(s.answers), o = overall(s.answers);
    const vr = s.verify ? verifyResult(s.plan || [], s.verify) : null;
    const lines = [];
    if (!s.plan || !s.plan.length) lines.push('أتقنت الطالبة جميع النواتج (80% فأكثر)، ولا تحتاج خطة علاجية.');
    else if (vr) {
      const t = vr.filter(x => x.status === 'treated').map(x => x.title), p = vr.filter(x => x.status === 'partial').map(x => x.title), r = vr.filter(x => x.status === 'refer').map(x => x.title);
      if (t.length) lines.push('عولج: ' + t.join('، ') + '.');
      if (p.length) lines.push('تحسّن جزئي: ' + p.join('، ') + ' (يُقترح نشاط قصير من الكتاب).');
      if (r.length) lines.push('يحتاج متابعتكِ: ' + r.join('، ') + ' (لم تُجب أسئلة التحقق إجابة صحيحة).');
    } else lines.push('بُنيت الخطة العلاجية ولم تُكمل الطالبة أسئلة التحقق بعد.');
    if (o.rushed >= 3) lines.push('لوحظ تسرّع في ' + o.rushed + ' أسئلة (إجابة خاطئة خلال أقل من ' + (cfg().RUSH_MS / 1000) + ' ثانية من ظهور الخيارات).');
    return { mastery: m, overall: o, verify: vr, summary: lines, note: 'تشخيص آلي بقواعد ثابتة لدعم قرار المعلمة، وليس درجة رسمية.' };
  }

  /* ---------- 6) الأوسمة ---------- */
  function badges(s) {
    const o = overall(s.answers), out = [];
    const all = s.answers.length >= (CSF.QUESTIONS || []).length && s.answers.length > 0;
    if (all && o.score >= 0.9) out.push('expert');
    if (o.recovered >= 3) out.push('explorer');
    const sec = s.answers.filter(a => a.security);
    if (sec.length && sec.every(a => a.attempts[0] && a.attempts[0].chosen === 0)) out.push('shield');
    if (s.peerRatingReceived === 5) out.push('coop');
    if (o.avgRt != null && o.avgRt < 5000 && o.firstRate > 0.85) out.push('speed');
    return out;
  }

  /* ---------- 7) بطاقة الوكيلة (للإفصاح وللمعلمة) ---------- */
  const CARD = {
    name: 'لمى — وكيلة التشخيص',
    version: '1.0.0',
    rows: [
      ['الغرض', 'تشخيص فهم الطالبة لنواتج الوحدة الثالثة أثناء اللعب، وبناء خطة علاجية مختصرة من الكتاب المدرسي، والتحقق من أثرها، وإبلاغ المعلمة.'],
      ['المجال', 'التقويم البنائي ودعم المتعلم.'],
      ['المستخدمات', 'الطالبات (قاصرات) أثناء اللعب، والمعلمة في لوحة المتابعة.'],
      ['طريقة العمل', 'قواعد ثابتة معلنة (لا نموذج لغوي ولا تعلّم آلي). كل تشخيص يمكن تفسيره: الخيار المختار، وزمن الإجابة، وعدد المحاولات.'],
      ['الاستقلالية', 'محدودة: تنفّذ إجراءات تعليمية محددة مسبقًا (تغذية راجعة، خطة من الكتاب، أسئلة تحقق) ولا تتخذ قرارًا تقويميًا نهائيًا. قرار الإحالة والمعالجة الصفية للمعلمة.'],
      ['الأثر المحتمل', 'متوسط: يوجّه مسار المراجعة، ولا يدخل في الدرجات الرسمية.'],
      ['البيانات', 'الاسم الأول والفصل والإجابات وأزمنتها فقط. تُحفظ على الجهاز وفي جدول Google الخاص بالمعلمة. لا تُرسل إلى أي خدمة ذكاء اصطناعي. مدة الحفظ: فصل دراسي واحد.'],
      ['الإشراف البشري', 'المعلمة تستطيع إيقاف الوكيلة فورًا، وتعتمد أو تعدّل كل تقرير علاج، ومسح البيانات.'],
      ['الحدود المعروفة', 'الأزمنة تتأثر بسرعة القراءة. الإتقان مبني على 3–6 أسئلة لكل ناتج فهو مؤشر لا حكم. أسئلة التحقق سؤالان لكل ناتج.'],
      ['المرجعية', 'إطار المركز الوطني للتعليم الإلكتروني لتصميم التعليم والتعلم المدعوم بالذكاء الاصطناعي، ومعايير وكلاء الذكاء الاصطناعي في التعليم والتدريب (1.0)، وإرشادات حماية البيانات الشخصية.']
    ]
  };

  CSF.agent = { TAGS, diagnose, mastery, overall, plan, verifyResult, teacherReport, badges, itemScore, level, LEVEL_LABEL, CARD };
  if (typeof module !== 'undefined') module.exports = CSF.agent;
})(typeof window !== 'undefined' ? window : globalThis);
