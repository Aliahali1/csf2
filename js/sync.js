/* ============================================================
   الحفظ والمزامنة: محلي فوري + صندوق إرسال إلى Google Apps Script مع إعادة المحاولة
   الطلبات text/plain لتجنب طلب CORS التمهيدي.
   ============================================================ */
(function () {
  const CSF = (window.CSF = window.CSF || {});
  const OUT = 'csf2.outbox', LOG = 'csf2.events';
  const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const url = () => (CSF.CONFIG.BACKEND_URL || '').trim();
  let flushing = false;

  /** يسجّل حدثًا (sheet = اسم الورقة في Google Sheets) */
  function send(sheet, row) {
    const ev = Object.assign({ sheet, at: new Date().toISOString(), id: Math.random().toString(36).slice(2, 10) }, row);
    // مع الخادم لا يُحتفظ بسجل دائم على جهاز الطالبة؛ يبقى الحدث في صندوق الإرسال حتى يصل ثم يُحذف.
    if (url()) { const q = rd(OUT, []); q.push(ev); wr(OUT, q); flush(); }
    else { const all = rd(LOG, []); all.push(ev); if (all.length > 4000) all.splice(0, all.length - 4000); wr(LOG, all); }
    return ev;
  }
  async function flush() {
    if (flushing || !url() || !navigator.onLine) return;
    flushing = true;
    try {
      let q = rd(OUT, []);
      while (q.length) {
        const batch = q.slice(0, 20);
        const r = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'log', events: batch, token: sessionStorage.getItem('csf2.teacher.token') || '' }) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        q = rd(OUT, []).slice(batch.length); wr(OUT, q);
      }
    } catch (e) { setTimeout(flush, 15000); }
    finally { flushing = false; }
  }
  async function get(params) {
    if (!url()) return null;
    const u = url() + '?' + new URLSearchParams(params).toString();
    try { const r = await fetch(u); if (!r.ok) return null; return await r.json(); } catch (e) { return null; }
  }
  async function post(body) {
    if (!url()) return null;
    try { const r = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }); return await r.json(); } catch (e) { return null; }
  }
  if (url()) { try { localStorage.removeItem(LOG); } catch (e) {} }   // تنظيف السجل المحلي من الإصدارات السابقة
  window.addEventListener('online', flush);
  setTimeout(flush, 1500);

  CSF.sync = { send, flush, get, post, pending: () => rd(OUT, []).length, localEvents: () => rd(LOG, []), clearLocal: () => { localStorage.removeItem(LOG); localStorage.removeItem(OUT); }, hasBackend: () => !!url() };
  CSF.store = { rd, wr };
})();
