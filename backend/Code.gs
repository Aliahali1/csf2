/**
 * مغامرات التعاملات الرقمية — خادم Google Apps Script
 * يحفظ أحداث اللعبة في Google Sheets، ويتحقق من رقم المعلمة، ويقدّم البيانات للوحة المعلمة.
 * الإعداد: Project Settings ← Script properties ← TEACHER_PIN = رقمكِ السري. ثم شغّلي setup مرة واحدة،
 * ثم Deploy ← New deployment ← Web app (Execute as: Me، Who has access: Anyone).
 */
var SHEETS = {
  Solo_Attempts: ['at', 'sid', 'name', 'cls', 'mode', 'room', 'total_points', 'score_pct', 'first_pct', 'mastered_via_feedback', 'avg_rt_s', 'badges', 'mastery', 'plan'],
  Attempts_Log: ['at', 'sid', 'name', 'cls', 'mode', 'room', 'stage', 'qid', 'outcome', 'attempt', 'chosen', 'correct', 'rt_ms', 'diagnosis', 'tag'],
  Group_Sessions: ['at', 'sid', 'mode', 'room', 'student1', 'cls1', 'score1', 'student2', 'cls2', 'score2'],
  Questions_Analytics: ['qid', 'students', 'first_correct_pct', 'feedback_use_pct', 'avg_rt_s', 'top_distractor', 'updated'],
  Peer_Evaluations: ['at', 'sid', 'room', 'from', 'cls', 'to', 'stars', 'thanks'],
  Digital_Badges_Log: ['at', 'sid', 'name', 'cls', 'badge'],
  Remediation: ['at', 'sid', 'name', 'cls', 'outcome', 'outcome_title', 'before_pct', 'after_pct', 'status', 'misconceptions', 'verify_items'],
  Game_Feedback: ['at', 'sid', 'name', 'cls', 'fun', 'ease', 'comment'],
  Sessions: ['at', 'sid', 'mode', 'room', 'name', 'cls'],
  Teacher_Decisions: ['at', 'sid', 'name', 'cls', 'decision', 'note'],
  Settings: ['key', 'value']
};
var WRITABLE = ['Solo_Attempts', 'Attempts_Log', 'Group_Sessions', 'Peer_Evaluations', 'Digital_Badges_Log', 'Remediation', 'Game_Feedback', 'Sessions', 'Teacher_Decisions'];
var TEACHER_ONLY = ['Teacher_Decisions'];                 // لا تُكتب إلا برمز جلسة المعلمة
var CLASSES = ['ثالث 1', 'ثالث 2', 'ثالث 4'];           // فصول المجموعة التجريبية فقط
var NAME_FIELDS = ['name', 'from', 'to', 'student1', 'student2'], CLS_FIELDS = ['cls', 'cls1', 'cls2'];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.rename('مغامرات التعاملات الرقمية - بيانات الطالبات');
  Object.keys(SHEETS).forEach(function (n) {
    var sh = ss.getSheetByName(n) || ss.insertSheet(n);
    if (sh.getLastRow() === 0) { sh.appendRow(SHEETS[n]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, SHEETS[n].length).setFontWeight('bold').setBackground('#ede9fe'); }
    sh.setRightToLeft(true);
  });
  var st = ss.getSheetByName('Settings');
  if (st.getLastRow() < 2) { st.appendRow(['agentOn', 'TRUE']); st.appendRow(['leaderboard', 'FALSE']); }
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('ورقة1'); if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
  if (!PropertiesService.getScriptProperties().getProperty('TEACHER_PIN')) Logger.log('تنبيه: أضيفي TEACHER_PIN في Script properties.');
  Logger.log('تم الإعداد: ' + ss.getUrl());
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet(n) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); }
function rows(n) {
  var sh = sheet(n); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), h = v.shift();
  return v.map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = r[i] instanceof Date ? r[i].toISOString() : r[i]; }); return o; });
}
function settings() { var o = {}; rows('Settings').forEach(function (r) { o[r.key] = String(r.value).toUpperCase() === 'TRUE'; }); return o; }
function clean(v) { v = v == null ? '' : String(v).slice(0, 500); return /^[=+\-@]/.test(v) ? "'" + v : v; } // منع حقن الصيغ
/* الإصدار 1.8.0 (حوكمة): الاسم الأول فقط، فصول التجريبية فقط، رمز جلسة صالح، بلا نصوص حرة. */
function firstNames(v) { return String(v == null ? '' : v).split(' + ').map(function (x) { return x.replace(/\s+/g, ' ').trim().split(' ')[0].slice(0, 20); }).join(' + '); }
function validEvent(ev) {
  if (ev.sid != null && ev.sid !== '' && !/^[a-z0-9]{4,40}$/i.test(String(ev.sid))) return false;
  for (var i = 0; i < CLS_FIELDS.length; i++) {
    var c = ev[CLS_FIELDS[i]]; if (c == null || c === '') continue;
    var parts = String(c).split(' + ');
    for (var j = 0; j < parts.length; j++) if (CLASSES.indexOf(parts[j]) < 0) return false;
  }
  return true;
}

function doGet(e) {
  var p = e.parameter || {};
  if (p.action === 'config') { var s = settings(); return json({ agentOn: s.agentOn !== false, leaderboard: s.leaderboard !== false }); }
  if (p.action === 'leaderboard') {
    if (settings().leaderboard !== true) return json({ rows: [] });   // معطلة ما لم تفعّلها المعلمة صراحة
    var best = {};
    rows('Solo_Attempts').filter(function (r) { return r.cls === p.cls; }).forEach(function (r) {
      var k = r.sid + '|' + r.name; if (!best[k] || +r.total_points > +best[k].points) best[k] = { name: String(r.name).split(' ')[0], points: +r.total_points, avg_rt_s: r.avg_rt_s };
    });
    var list = Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.points - a.points || a.avg_rt_s - b.avg_rt_s; }).slice(0, 10);
    return json({ rows: list });
  }
  if (p.action === 'room' && /^\d{6}$/.test(p.code || '')) {
    var ps = rows('Solo_Attempts').filter(function (r) { return String(r.room) === p.code; }).map(function (r) { return { name: String(r.name).split(' ')[0], points: r.total_points, first_pct: r.first_pct, avg_rt_s: r.avg_rt_s }; });
    if (ps.length < 2) return json({ waiting: true });
    var f = ps.slice().sort(function (a, b) { return b.first_pct - a.first_pct || a.avg_rt_s - b.avg_rt_s; })[0];
    return json({ players: ps, fastest: f.name });
  }
  return json({ ok: true, app: 'csf2' });
}

function doPost(e) {
  var body = {}; try { body = JSON.parse(e.postData.contents); } catch (x) { return json({ error: 'طلب غير صالح' }); }
  if (body.action === 'log') {
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      var teacher = authed(body.token);
      (body.events || []).slice(0, 50).forEach(function (ev) {
        if (!ev || WRITABLE.indexOf(ev.sheet) < 0) return;
        if (TEACHER_ONLY.indexOf(ev.sheet) >= 0 && !teacher) return;
        if (!validEvent(ev)) return;
        NAME_FIELDS.forEach(function (k) { if (ev[k] != null) ev[k] = firstNames(ev[k]); });
        if (ev.sheet === 'Peer_Evaluations') ev.thanks = '';
        if (ev.sheet === 'Game_Feedback') ev.comment = '';
        var h = SHEETS[ev.sheet]; sheet(ev.sheet).appendRow(h.map(function (k) { return clean(ev[k]); }));
      });
    } finally { lock.releaseLock(); }
    return json({ ok: true });
  }
  if (body.action === 'login') return json(login(String(body.pin || '')));
  if (body.action === 'logout') { CacheService.getScriptCache().remove('t_' + body.token); return json({ ok: true }); }
  if (!authed(body.token)) return json({ error: 'انتهت الجلسة، ادخلي مرة أخرى.' });
  if (body.action === 'data') {
    var out = {}; WRITABLE.forEach(function (n) { out[n] = rows(n); });
    refreshAnalytics(out.Attempts_Log);
    return json({ sheets: out, settings: settings() });
  }
  if (body.action === 'setting' && ['agentOn', 'leaderboard'].indexOf(body.key) >= 0) {
    var st = sheet('Settings'), v = st.getDataRange().getValues(), done = false;
    for (var i = 1; i < v.length; i++) if (v[i][0] === body.key) { st.getRange(i + 1, 2).setValue(body.value ? 'TRUE' : 'FALSE'); done = true; }
    if (!done) st.appendRow([body.key, body.value ? 'TRUE' : 'FALSE']);
    sheet('Teacher_Decisions').appendRow([new Date().toISOString(), '', '', '', (body.value ? 'تشغيل ' : 'إيقاف ') + body.key, '']);
    return json({ ok: true });
  }
  return json({ error: 'إجراء غير معروف' });
}

function login(pin) {
  var c = CacheService.getScriptCache(), fails = +(c.get('fails') || 0);
  if (fails >= 5) return { error: 'محاولات كثيرة. حاولي بعد 15 دقيقة.' };
  var real = PropertiesService.getScriptProperties().getProperty('TEACHER_PIN');
  if (!real || real.length < 8) return { error: 'لم يُضبط رقم سري قوي في Apps Script (TEACHER_PIN، 8 خانات على الأقل).' };
  if (pin !== real) { c.put('fails', String(fails + 1), 900); return { error: 'الرقم السري غير صحيح، حاولي مرة أخرى.' }; }
  c.remove('fails');
  var t = Utilities.getUuid(); c.put('t_' + t, '1', 3600); return { token: t };
}
function authed(t) { return !!t && CacheService.getScriptCache().get('t_' + t) === '1'; }

function refreshAnalytics(log) {
  var by = {};
  log.forEach(function (r) { (by[r.qid] = by[r.qid] || []).push(r); });
  var out = Object.keys(by).sort().map(function (q) {
    var a = by[q], f = a.filter(function (r) { return +r.attempt === 1; }), fc = f.filter(function (r) { return +r.correct === 1; }).length;
    var fb = a.filter(function (r) { return +r.attempt === 2; }).length, w = {};
    f.filter(function (r) { return +r.correct === 0; }).forEach(function (r) { w[r.chosen] = (w[r.chosen] || 0) + 1; });
    var top = Object.keys(w).sort(function (x, y) { return w[y] - w[x]; })[0] || '';
    var rt = f.length ? f.reduce(function (s, r) { return s + (+r.rt_ms || 0); }, 0) / f.length / 1000 : 0;
    return [q, f.length, f.length ? Math.round(fc / f.length * 100) : '', f.length ? Math.round(fb / f.length * 100) : '', Math.round(rt * 10) / 10, top, new Date().toISOString()];
  });
  var sh = sheet('Questions_Analytics'); if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
  if (out.length) sh.getRange(2, 1, out.length, 7).setValues(out);
}
