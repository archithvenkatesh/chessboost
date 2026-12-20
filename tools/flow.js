// End-to-end flow test: course page, learn mode, a wrong move in practice, insights, paywall.
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE_URL || 'http://localhost:8765';
const W = +(process.argv[2] || 1366), H = +(process.argv[3] || 900), theme = process.argv[4] || 'dark', tag = process.argv[5] || '';
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.setViewport({ width: W, height: H });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async n => p.screenshot({ path: `shots/${tag}${n}.png` });
  // click a square on the main board
  const sq = async (s, sel = '#board') => {
    const r = await p.$eval(sel, el => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, flip: el.querySelector('.bd-co .cf').textContent === 'h' }; });
    let f = s.charCodeAt(0) - 97, rk = +s[1] - 1; let x = r.flip ? 7 - f : f, y = r.flip ? rk : 7 - rk;
    await p.mouse.click(r.x + (x + .5) * r.w / 8, r.y + (y + .5) * r.w / 8); await wait(150);
  };
  const move = async (a, c) => { await sq(a); await sq(c); await wait(700); };
  await p.goto(BASE + '/index.html#italian-game', { waitUntil: 'networkidle0' }); await wait(800);
  await shot('course');
  // Learn line 1
  await p.click('[data-act=learn][data-i="0"]'); await wait(600);
  await shot('learn1');
  await move('e2', 'e4'); await wait(1200);
  await move('g1', 'f3'); await wait(1200);
  await shot('learn2');
  // Practice mode: play a wrong move
  await p.click('[data-act=mode][data-m=drill]'); await wait(800);
  await move('e2', 'e4'); await wait(1000);
  await move('g1', 'f3'); await wait(1000);
  await move('d2', 'd4'); await wait(600); // wrong (course plays Bc4)
  await shot('wrong');
  const card = await p.$eval('.card', e => e.innerText); console.log('WRONG CARD:\n' + card + '\n');
  await move('f1', 'c4'); await wait(1300);
  await move('f3', 'g5'); await wait(600); // allows/hangs? Ng5 is not course move (c3)
  console.log('CARD2:\n' + await p.$eval('.card', e => e.innerText) + '\n');
  await shot('wrong2');
  // Insights
  await p.goto(BASE + '/index.html#insights', { waitUntil: 'networkidle0' }); await wait(900);
  await shot('insights');
  await p.evaluate(() => scrollTo(0, 700)); await wait(300); await shot('insights2');
  await p.evaluate(() => scrollTo(0, 1500)); await wait(300); await shot('insights3');
  // username connect (will fail: network blocked locally)
  await p.evaluate(() => scrollTo(0, 0));
  await p.type('#insUser', 'hikaru'); await p.click('#insForm button[type=submit]'); await wait(2500);
  console.log('STATUS: ' + await p.$eval('#insStatus', e => e.innerText));
  // paywall
  await p.goto(BASE + '/index.html#ruy-lopez', { waitUntil: 'networkidle0' }); await wait(600);
  await p.click('[data-act=sel][data-i="3"]'); await wait(300);
  await p.click('.ln.on [data-act=unlock]'); await wait(400);
  await p.click('[data-act=checkout]'); await wait(200);
  await shot('paywall');
  // review page
  await p.goto(BASE + '/index.html#review', { waitUntil: 'networkidle0' }); await wait(500);
  await shot('review');
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
