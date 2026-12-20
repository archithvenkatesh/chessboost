// Play a whole Black line in Practice, check the summary, force it due, run Review, and import a PGN.
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE_URL || 'http://localhost:8765';
const { Chess } = require('chess.js');
const C = require('../site/courses.json');
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.setViewport({ width: 1366, height: 900 });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const click = async (s) => {
    const r = await p.$eval('#board', el => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, flip: el.querySelector('.bd-co .cf').textContent === 'h' }; });
    const f = s.charCodeAt(0) - 97, rk = +s[1] - 1, x = r.flip ? 7 - f : f, y = r.flip ? rk : 7 - rk;
    await p.mouse.click(r.x + (x + .5) * r.w / 8, r.y + (y + .5) * r.w / 8); await wait(120);
  };
  const c = C.find(x => x.id === 'caro-kann'), L = c.lines[0], sans = L.path.map(i => c.nodes[i].m);
  await p.goto(BASE + '/index.html#caro-kann', { waitUntil: 'networkidle0' }); await wait(500);
  await p.click('.ln.on [data-act=drill]'); await wait(900);
  const ch = new Chess();
  for (let k = 0; k < sans.length; k++) {
    const m = ch.move(sans[k]);
    if (k % 2 === 1) { await click(m.from); await click(m.to); await wait(800); }
  }
  await wait(900);
  console.log('SUMMARY:\n' + await p.$eval('.card', e => e.innerText).catch(() => 'no card'));
  await p.screenshot({ path: 'shots/summary.png' });
  // force due + review
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('mainline.v1')); for (const k in d.progress) d.progress[k].due = Date.now() - 1000; localStorage.setItem('mainline.v1', JSON.stringify(d)); });
  await p.goto(BASE + '/index.html#review', { waitUntil: 'networkidle0' }); await p.reload({ waitUntil: 'networkidle0' }); await wait(600);
  console.log('REVIEW: ' + await p.$eval('.rv-h', e => e.innerText.replace(/\n+/g, ' | ')));
  console.log('BADGE: ' + await p.$eval('#dueBadge', e => e.hidden ? 'hidden' : e.textContent));
  await p.click('[data-act=rv-start]'); await wait(1200);
  console.log('REVIEW SESSION: ' + await p.$eval('.tp-name', e => e.innerText));
  await p.screenshot({ path: 'shots/review-session.png' });
  // PGN import
  const pgn = `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "2026.12.01"]\n[White "SaiTest"]\n[Black "Rival"]\n[Result "0-1"]\n[WhiteElo "1500"]\n[BlackElo "1520"]\n[TimeControl "180+2"]\n[ECOUrl "https://www.chess.com/openings/Italian-Game-Giuoco-Piano-Game-4.Nc3"]\n\n1. e4 {[%clk 0:03:01]} 1... e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Nc3 Nf6 5. d3 d6 0-1\n\n[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "2026.12.02"]\n[White "Rival2"]\n[Black "SaiTest"]\n[Result "1-0"]\n[TimeControl "600"]\n\n1. e4 c6 2. d4 d5 3. e5 e6 4. Nf3 c5 1-0`;
  await p.goto(BASE + '/index.html#insights', { waitUntil: 'networkidle0' }); await p.reload({ waitUntil: 'networkidle0' }); await wait(600);
  await p.click('[data-act=ins-tab][data-t=pgn]'); await wait(300);
  await p.$eval('#insPgn', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, pgn);
  await p.click('#insForm button[type=submit]'); await wait(800);
  console.log('PGN NOTE: ' + await p.$eval('.sample-note', e => e.innerText));
  console.log('LEAKS: ' + await p.$$eval('.leak .lk-t', els => els.map(e => e.innerText.replace(/\n/g, ' — ')).join(' || ')));
  await p.screenshot({ path: 'shots/pgn.png' });
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
