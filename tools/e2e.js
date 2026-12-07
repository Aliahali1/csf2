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
  const wrongOn = new Set(['Q04', 'Q05', 'Q15', 'Q16', 'Q18', 'Q19']);
  for (let st = 1; st <= 7; st++) {
    if (!(await page.$("#start"))) await page.click(`[data-s="${st}"]`); await page.waitForTimeout(200);
    if (st === 1) await page.screenshot({ path: out + '/03-stage.png' });
    await page.click('#start');
    while (true) {
      if (await page.$('#nx')) break;
      await page.waitForSelector('.opts.show', { timeout: 8000 });
      const qid = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('csf2.session')); const ids = CSF.QUESTIONS.filter(q => q.stage === s.stage).map(q => q.id); return ids.find(id => !s.answers.some(a => a.qid === id)); });
      if (st === 1 && qid === 'Q01') await page.screenshot({ path: out + '/04-question.png' });
      if (wrongOn.has(qid)) {
        const fails = (qid === 'Q15' || qid === 'Q18') ? 3 : 1;
        for (let k = 0; k < fails; k++) {
          await page.click('.opt:not(.struck):not([data-oi="0"])');
          if (k < 2) { await page.waitForSelector('#got'); if (qid === 'Q04' || (qid === 'Q15' && k === 1)) await page.screenshot({ path: out + `/05-feedback-${qid}-${k}.png` }); await page.click('#got'); }
        }
        if (fails === 1) await page.click('.opt[data-oi="0"]');
      } else await page.click('.opt[data-oi="0"]');
      await page.waitForSelector('#next');
      if (qid === 'Q04' || qid === 'Q15') { await page.waitForTimeout(700); } if (qid === 'Q04' || qid === 'Q15') await page.screenshot({ path: out + `/06-diagnosis-${qid}.png` });
      if (qid === 'Q15') { const leaked = await page.evaluate(() => document.querySelector('#diag').innerText.includes(CSF.QUESTIONS.find(q => q.id === 'Q15').options[0].t)); console.log('Q15 leaked answer:', leaked); }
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
    await page.waitForSelector('.opts.show', { timeout: 8000 }); await page.click(k % 3 === 2 ? '.opt:not([data-oi="0"])' : '.opt[data-oi="0"]'); k++;
    if (k === 1) await page.screenshot({ path: out + '/09a-verify-live.png' }); await page.waitForSelector('#nx'); await page.click('#nx'); await page.waitForTimeout(150);
  }
  await page.screenshot({ path: out + '/09-verify-done.png' });
  await page.click('#back'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/10-report-after.png', fullPage: true });
  if (await page.$('#certs')) { await page.click('#certs'); await page.waitForTimeout(300); await page.screenshot({ path: out + '/11-cert.png', fullPage: true }); }
  const ev = await page.evaluate(() => CSF.sync.localEvents().reduce((m, e) => (m[e.sheet] = (m[e.sheet] || 0) + 1, m), {}));
  console.log('events', JSON.stringify(ev));
  // لوحة المعلمة في وضع الجهاز
  await page.goto(base + '/teacher.html'); await page.waitForTimeout(400);
  if (await page.$('#pin')) { await page.fill('#pin', '2323'); await page.click('#login'); await page.waitForTimeout(600); }
  await page.screenshot({ path: out + '/12-teacher.png', fullPage: true });
  for (const t of ['students', 'remed', 'questions', 'agent']) { const b = await page.$(`[data-tab="${t}"]`); if (b) { await b.click(); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/13-teacher-${t}.png`, fullPage: true }); } }
  // الجوال
  for (const [w, h, nm] of [[390, 844, 'phone'], [820, 1180, 'ipad'], [1180, 820, 'ipad-land']]) {
    const mob = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 900 });
    await mob.goto(base + '/index.html'); await mob.waitForTimeout(500); await mob.screenshot({ path: `${out}/14-${nm}-home.png` });
    await mob.click('[data-mode=local]'); await mob.fill('#n1', 'هند'); await mob.selectOption('#c1', 'ثالث 1'); await mob.fill('#n2', 'سلمى'); await mob.selectOption('#c2', 'ثالث 4'); await mob.click('#reg button[type=submit]');
    await mob.click('[data-s="1"]'); await mob.click('#start'); await mob.click('#go'); await mob.waitForSelector('.opts.show', { timeout: 8000 });
    await mob.screenshot({ path: `${out}/15-${nm}-question.png` });
    await mob.click('.opt[data-oi="0"]'); await mob.click('#next'); await mob.waitForTimeout(200); await mob.screenshot({ path: `${out}/16-${nm}-turn2.png` });
    const t = await mob.textContent('h1'); console.log(nm, 'turn screen:', t);
    await mob.click('.a11y-btn'); await mob.waitForTimeout(200); await mob.screenshot({ path: `${out}/17-${nm}-a11y.png` });
    await mob.close();
  }
  console.log('errors', JSON.stringify(errors));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
