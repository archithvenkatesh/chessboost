// Smoke test: every course page, preview every free line, start Learn and Practice on line 1.
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE_URL || 'http://localhost:8765';
const C = require('../site/courses.json');
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.setViewport({ width: 1280, height: 860 });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await p.goto(BASE + '/index.html', { waitUntil: 'networkidle0' });
  for (const c of C) {
    await p.evaluate(id => { location.hash = id; }, c.id); await wait(250);
    for (let i = 0; i < c.lines.length; i++) { await p.click(`[data-act=sel][data-i="${i}"]`); await wait(60); }
    await p.click('[data-act=sel][data-i="0"]'); await wait(60);
    await p.click('.ln.on [data-act=learn]'); await wait(1200);
    const t1 = await p.$eval('.tp-name', e => e.innerText).catch(() => 'NO SESSION');
    await p.click('[data-act=mode][data-m=drill]'); await wait(900);
    const t2 = await p.$eval('.card', e => e.className).catch(() => 'NO CARD');
    if (t1 === 'NO SESSION' || t2 === 'NO CARD') errs.push(`${c.id}: ${t1} ${t2}`);
    await p.click('[data-act=exit]'); await wait(200);
  }
  await p.evaluate(() => { location.hash = 'courses'; }); await wait(300);
  for (const f of ['w', 'b', 'vs-e4', 'vs-d4', 'traps', 'all']) { await p.click(`[data-act=filter][data-f="${f}"]`); await wait(80); }
  await p.type('#q', 'najdorf'); await wait(200);
  console.log('search hits: ' + await p.$$eval('#grid .cc', a => a.map(x => x.querySelector('h3').innerText).join(', ')));
  console.log(errs.join('\n') || 'no errors across ' + C.length + ' courses');
  await b.close();
})();
