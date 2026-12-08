/* اختبارات وكيلة التشخيص: node tools/test-agent.js */
global.window = global;
require('../js/config.js'); require('../js/bank.js'); require('../js/agent.js');
const A = CSF.agent; let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗', m); } };

// سلامة البنك
ok(CSF.QUESTIONS.length === 25, '25 سؤالًا');
ok(new Set(CSF.QUESTIONS.map(q => q.id)).size === 25, 'معرفات فريدة');
CSF.QUESTIONS.forEach(q => {
  ok(q.options.length === 4, q.id + ' أربعة خيارات');
  ok(q.options.slice(1).every(o => o.why && o.tag), q.id + ' لكل مشتت سبب ووسم');
  ok(q.options.slice(1).every(o => A.TAGS[o.tag]), q.id + ' الوسم معرّف');
  ok(/\d{2,3}/.test(q.page) && q.explain && q.hint, q.id + ' صفحة وشرح وتلميح');
  ok(CSF.OUTCOMES.some(o => o.id === q.outcome), q.id + ' ناتج صحيح');
  const pages = q.page.match(/\d{2,3}/g).map(Number); ok(pages.every(p => p >= 98 && p <= 126), q.id + ' الصفحة داخل الوحدة');
  ok(new Set(q.options.map(o => o.t)).size === 4, q.id + ' خيارات غير مكررة');
});
CSF.OUTCOMES.forEach(o => { ok(CSF.QUESTIONS.some(q => q.outcome === o.id), o.id + ' مغطى بالأسئلة'); ok(CSF.VERIFY.filter(v => v.outcome === o.id).length >= 2, o.id + ' له سؤالا تحقق'); ok(CSF.REMEDY[o.id], o.id + ' له مادة علاج'); });
ok(CSF.QUESTIONS.filter(q => q.security).length === 6, 'ستة أسئلة أمان');
CSF.VERIFY.forEach(v => ok(!CSF.QUESTIONS.some(q => q.stem === v.stem), v.id + ' ليس تكرارًا لسؤال المحطة'));

// التشخيص
const q = CSF.QUESTIONS[3];
ok(A.diagnose({ q, attempt: 1, chosen: 0, rt: 4000 }).code === 'mastered', 'إتقان');
ok(A.diagnose({ q, attempt: 1, chosen: 1, rt: 900 }).code === 'rushed', 'تسرّع');
ok(A.diagnose({ q, attempt: 1, chosen: 1, rt: 6000 }).code === 'misconception', 'خلط');
ok(A.diagnose({ q, attempt: 2, chosen: 0, rt: 6000 }).code === 'recovered', 'تعلّم من التغذية');
ok(A.diagnose({ q, attempt: 2, chosen: 2, rt: 6000 }).code === 'gap', 'فجوة');
ok(A.diagnose({ q, attempt: 3, chosen: 2, rt: 6000 }).code === 'unsolved', 'انتهاء المحاولات');
['misconception','gap','unsolved','rushed'].forEach(c => { const d = [A.diagnose({ q, attempt: 1, chosen: 1, rt: 6000 }), A.diagnose({ q, attempt: 2, chosen: 1, rt: 6000 }), A.diagnose({ q, attempt: 3, chosen: 1, rt: 6000 }), A.diagnose({ q, attempt: 1, chosen: 1, rt: 500 })].find(x => x.code === c); ok(d && !JSON.stringify(d).includes(q.options[0].t), c + ' لا يكشف الإجابة'); });
ok(A.itemScore({ attempts: [{ chosen: 1 }, { chosen: 2 }, { chosen: 0 }] }) === 0.25, 'درجة المحاولة الثالثة');
ok(A.itemScore({ attempts: [{ chosen: 1 }, { chosen: 2 }, { chosen: 3 }] }) === 0, 'لم تُحل');

// طالبة افتراضية: تخطئ في O5 وO6 وتصيب الباقي
const ans = CSF.QUESTIONS.map(q => ({ qid: q.id, outcome: q.outcome, security: !!q.security, attempts: ['O5', 'O6'].includes(q.outcome) ? [{ chosen: 1, rt: 5000, tag: q.options[1].tag }, { chosen: 2, rt: 5000, tag: q.options[2].tag }] : [{ chosen: 0, rt: 4000 }] }));
const m = A.mastery(ans);
ok(m.O1.score === 1 && m.O1.level === 'mastered', 'O1 متقن');
ok(m.O5.score === 0 && m.O5.level === 'needs', 'O5 يحتاج علاجًا');
const p = A.plan(m);
ok(p.length === 2 && p.every(x => ['O5', 'O6'].includes(x.outcome)), 'الخطة تضم O5 وO6 فقط');
ok(p.every(x => x.verify.length === 2), 'سؤالا تحقق لكل ناتج');
ok(p[0].misconceptions.length > 0, 'الخطة تذكر الخلط الملحوظ');
const vr = A.verifyResult(p, { [p[0].verify[0]]: { chosen: 0 }, [p[0].verify[1]]: { chosen: 0 }, [p[1].verify[0]]: { chosen: 0 }, [p[1].verify[1]]: { chosen: 3 } });
ok(vr[0].status === 'treated' && vr[1].status === 'partial', 'حالة العلاج');
const rep = A.teacherReport({ answers: ans, plan: p, verify: { [p[0].verify[0]]: { chosen: 0 }, [p[0].verify[1]]: { chosen: 0 } } });
ok(rep.summary.length >= 1 && rep.note, 'تقرير المعلمة');
ok(!A.badges({ answers: ans }).includes('shield'), 'لا وسام أمان مع أخطاء الأمان');
const perfect = CSF.QUESTIONS.map(q => ({ qid: q.id, outcome: q.outcome, security: !!q.security, attempts: [{ chosen: 0, rt: 3000 }] }));
const b = A.badges({ answers: perfect });
ok(b.includes('expert') && b.includes('shield') && b.includes('speed') && !b.includes('explorer'), 'أوسمة الأداء الكامل');
ok(A.plan(A.mastery(perfect)).length === 0, 'لا خطة للمتقنة');
const rec = CSF.QUESTIONS.map((q, i) => ({ qid: q.id, outcome: q.outcome, attempts: i < 3 ? [{ chosen: 1, rt: 5000 }, { chosen: 0, rt: 3000 }] : [{ chosen: 0, rt: 7000 }] }));
ok(A.badges({ answers: rec }).includes('explorer'), 'وسام المتمكنة بعد 3 تصحيحات');


// تلميحات لمى: خطوتان وعبارة تحفيز لكل سؤال، ولا يحتوي التلميح نص الإجابة الصحيحة
require('../js/coach.js');
{
  let p2 = 0, f2 = 0; const ok2 = (c, m) => { if (c) p2++; else { f2++; console.log('✗', m); } };
  CSF.QUESTIONS.forEach(q => {
    ok2(q.hintSteps && q.hintSteps.length === 2, q.id + ' تلميح من خطوتين');
    ok2(q.cheer && q.cheer.length > 10, q.id + ' عبارة تحفيز');
    const ans = q.options[0].t;
    ok2(!q.hintSteps.some(h => h.includes(ans)), q.id + ' التلميح لا يكشف الإجابة');
    const key = (ans.match(/\(([^)]+)\)/) || [])[1];
    if (key) ok2(!q.hintSteps.some(h => h.includes(key)), q.id + ' التلميح لا يذكر ' + key);
  });
  pass += p2; fail += f2;
}
console.log(`\n${pass} نجح، ${fail} فشل`); process.exit(fail ? 1 : 0);

