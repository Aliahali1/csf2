/* تجربة كاملة آلية: NODE_PATH=/opt/node-tools/node_modules node tools/e2e.js http://localhost:8765 /tmp/shots */
const { chromium } = require('playwright');
(async () => {
  const base = process.argv[2] || 'http://localhost:8765', out = process.argv[3] || '/tmp/shots';
  require('fs').mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + '/index.html'); await page.waitForTimeout(800);
  await page.screenshot({ path: out + '/01-welcome.png' });
  await page.click('[data-mode=solo]');
  await page.fill('#n1', 'ريم'); await page.selectOption('#c1', 'ثالث 2');
  await page.click('#reg button[type=submit]'); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/02-map.png' });
  const wrongOn = new Set(['Q04', 'Q05', 'Q20', 'Q21', 'Q23', 'Q24']);
  for (let st = 1; st <= 7; st++) {
    if (!(await page.$("#start"))) await page.click(`[data-s="${st}"]`); await page.waitForTimeout(200);
    if (st === 1) await page.screenshot({ path: out + '/03-stage.png' });
    await page.click('#start');
    while (true) {
      const done = await page.$('#nx'); if (done) break;
      await page.waitForSelector('.opts.show', { timeout: 5000 });
      const qid = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('csf2.session')); const ids = CSF.QUESTIONS.filter(q => q.stage === s.stage).map(q => q.id); return ids.find(id => !s.answers.some(a => a.qid === id)); });
      if (st === 1 && qid === 'Q01') await page.screenshot({ path: out + '/04-question.png' });
      if (wrongOn.has(qid)) {
        await page.click('.opt:not([data-oi="0"])'); await page.waitForSelector('#got');
        if (qid === 'Q04') await page.screenshot({ path: out + '/05-feedback.png' });
        await page.click('#got');
        // Q20 و Q23 تخطئ مرتين
        if (qid === 'Q20' || qid === 'Q23') await page.click('.opt:not(.struck):not([data-oi="0"])'); else await page.click('.opt[data-oi="0"]');
      } else await page.click('.opt[data-oi="0"]');
      await page.waitForSelector('#next');
      if (qid === 'Q04') await page.screenshot({ path: out + '/06-diagnosis.png' });
      await page.click('#next'); await page.waitForTimeout(100);
    }
    if (st === 7) await page.screenshot({ path: out + '/07-stagedone.png' });
    await page.click('#nx'); await page.waitForTimeout(300);
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: out + '/08-report.png', fullPage: true });
  await page.click('#verify');
  let k = 0;
  while (await page.$('#back') === null) {
    await page.waitForSelector('.opts.show'); await page.click(k % 3 === 2 ? '.opt:not([data-oi="0"])' : '.opt[data-oi="0"]'); k++;
    await page.waitForSelector('#nx'); await page.click('#nx'); await page.waitForTimeout(150);
  }
  await page.screenshot({ path: out + '/09-verify-done.png' });
  await page.click('#back'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/10-report-after.png', fullPage: true });
  if (await page.$('#certs')) { await page.click('#certs'); await page.waitForTimeout(300); await page.screenshot({ path: out + '/11-cert.png', fullPage: true }); }
  const ev = await page.evaluate(() => CSF.sync.localEvents().reduce((m, e) => (m[e.sheet] = (m[e.sheet] || 0) + 1, m), {}));
  console.log('events', JSON.stringify(ev));
  // لوحة المعلمة في وضع الجهاز
  await page.goto(base + '/teacher.html'); await page.waitForTimeout(400);
  if (await page.$('#pin')) { await page.fill('#pin', '1448'); await page.click('#login'); await page.waitForTimeout(600); }
  await page.screenshot({ path: out + '/12-teacher.png', fullPage: true });
  for (const t of ['students', 'remed', 'questions', 'agent']) { const b = await page.$(`[data-tab="${t}"]`); if (b) { await b.click(); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/13-teacher-${t}.png`, fullPage: true }); } }
  // الجوال
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mob.goto(base + '/index.html'); await mob.waitForTimeout(500); await mob.screenshot({ path: out + '/14-mobile.png', fullPage: true });
  console.log('errors', JSON.stringify(errors));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
