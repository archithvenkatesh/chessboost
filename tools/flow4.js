// Combined-version features: version switch, ChessBoost course pages, known-mistake replay,
// trap moments, Spar mode and the insights version filter.
const puppeteer = require('puppeteer-core');
const BASE = process.env.BASE_URL || 'http://localhost:8765';
const { Chess } = require('chess.js');
const C = require('../site/courses.json');
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.setViewport({ width: 1366, height: 900 });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const txt = (s) => p.$eval(s, e => e.innerText.replace(/\n+/g, ' | ')).catch(() => '(none: ' + s + ')');
  const click = async (s) => {
    const r = await p.$eval('#board', el => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, flip: el.querySelector('.bd-co .cf').textContent === 'h' }; });
    const f = s.charCodeAt(0) - 97, rk = +s[1] - 1, x = r.flip ? 7 - f : f, y = r.flip ? rk : 7 - rk;
    await p.mouse.click(r.x + (x + .5) * r.w / 8, r.y + (y + .5) * r.w / 8); await wait(120);
  };
  const seq = () => p.$$eval('.mlist .mv', els => els.map(e => e.textContent.trim()));
  const play = async (san) => { const ch = new Chess(); for (const s of await seq()) ch.move(s); const m = ch.move(san); if (!m) throw new Error('bad move ' + san); await click(m.from); await click(m.to); await wait(1100); };
  const go = async (h) => { await p.goto(BASE + '/index.html#' + h, { waitUntil: 'networkidle0' }); await wait(500); };

  // 1. version switch on the catalog
  await go('courses');
  for (const v of ['all', 'chessboost', 'mainline', 'all']) {
    await p.click(`.cat-v [data-act=ver][data-v=${v}]`); await wait(400);
    console.log(`VERSION ${v}: ${await p.$$eval('#grid .cc', e => e.length)} cards · hero ${await txt('.hero-stats')}`);
  }
  console.log('NOTE: ' + await txt('.cat-v span'));
  await p.screenshot({ path: 'shots/c-home.png' });

  // 2. course page with two versions
  await go('italian-game');
  console.log('SWITCH: ' + await txt('.ver'));
  console.log('CTA: ' + await txt('.ov-cta'));
  await p.click('.ver .seg a:nth-child(2)'); await wait(600);
  console.log('AFTER SWITCH: ' + await p.evaluate(() => location.hash) + ' · ' + await txt('.ov h1') + ' · lines ' + await p.$$eval('.lines .ln', e => e.length));
  await p.screenshot({ path: 'shots/c-course-cb.png' });

  // 3. a ChessBoost known mistake inside a Mainline course, with the replay
  await go('italian-game');
  await p.click('.ln.on [data-act=drill]'); await wait(900);
  for (const s of ['e4', 'Nf3', 'Bc4']) await play(s);
  await play('Bxf7+');
  console.log('MISTAKE CARD: ' + await txt('.card'));
  await p.click('[data-act=why]');
  await p.waitForSelector('[data-act=why-back]', { timeout: 20000 });
  console.log('REPLAY CARD: ' + await txt('.card'));
  await p.screenshot({ path: 'shots/c-why.png' });
  await p.click('[data-act=why-back]'); await wait(500);
  await play('c3');
  console.log('AFTER BACK + c3: moves ' + (await seq()).join(' ') + ' · card ' + await txt('.card'));

  // 4. trap moment in a ChessBoost trap line
  await go('cb-stafford');
  await p.click('.ln.on [data-act=drill]'); await wait(900);
  for (const s of ['e5', 'Nf6', 'Nc6', 'dxc6', 'Bc5']) await play(s);
  console.log('TRAP: ' + await txt('.trapm'));
  await p.screenshot({ path: 'shots/c-trap.png' });

  // 5. Spar: follow the course tree whatever line the opponent picks
  await go('italian-game');
  await p.click('.ov-cta [data-act=spar]'); await wait(1000);
  console.log('SPAR START: ' + await txt('.tp-name') + ' · tabs ' + await txt('.modes'));
  const c = C.find(x => x.id === 'italian-game');
  for (let guard = 0; guard < 40; guard++) {
    if (await p.$('.card.done')) break;
    const moves = await seq(); let node = -1;
    for (const s of moves) node = (node < 0 ? c.nodes.map((n, i) => i).filter(i => c.nodes[i].p < 0) : c.nodes.map((n, i) => i).filter(i => c.nodes[i].p === node)).find(i => c.nodes[i].m === s);
    const kids = c.nodes.map((n, i) => i).filter(i => c.nodes[i].p === node);
    if (!kids.length) break;
    await play(c.nodes[kids[0]].m);
  }
  await wait(800);
  console.log('SPAR END: ' + await txt('.card.done'));
  await p.screenshot({ path: 'shots/c-spar.png' });

  // 6. insights against each version
  await go('insights');
  for (const v of ['all', 'chessboost', 'mainline', 'all']) {
    await p.click(`.filters [data-act=ver][data-v=${v}]`); await wait(500);
    console.log(`INSIGHTS ${v}: ${await txt('.kpi')}`);
  }
  console.log('TOP LEAK: ' + await txt('.leaks li'));

  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors');
  await b.close();
})();
