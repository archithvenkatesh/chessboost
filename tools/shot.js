// Drive the local site in headless Chrome: collect console errors and take screenshots.
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE_URL || 'http://localhost:8765';
const [, , url = BASE + '/index.html', out = 'shots/home.png', w = '1366', h = '900', theme = 'dark', script = ''] = process.argv;
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage();
  const errs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  await p.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 });
  await p.goto(url, { waitUntil: 'networkidle0', timeout: 30000 }).catch(e => errs.push('goto: ' + e.message));
  await new Promise(r => setTimeout(r, 900));
  if (script) { try { await eval(`(async()=>{${script}})()`); } catch (e) { errs.push('script: ' + e.message); } }
  await p.screenshot({ path: out });
  console.log(errs.filter(e => !/fonts.g|ERR_|net::/.test(e)).join('\n') || 'no errors');
  await b.close();
})();
