"""
Browser smoke test: opens every main screen in Chromium and fails on any page error.
Runs in CI (.github/workflows/ci.yml). Locally: npm start, then
  pip install playwright && python -m playwright install chromium && python tests/e2e/smoke.py
Set CHROME=/path/to/chrome to use an installed browser instead, and BASE to test another address.
"""
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:5173/')
PRESS = "a => { const b = [...document.querySelectorAll(`[data-act=${a}]`)].find(x => x.getClientRects().length && !x.disabled); b?.click(); return !!b }"
SCREENS = [
    ('#home', '.ogrid'), ('#library', '.lib-grid'), ('#lib-sicilian-defense', '.cpanel'), ('#opening-italian', '.cpanel'),
    ('#train', '.page'), ('#coach', '.sbox'), ('#games', '.page'), ('#pro', '.page'), ('#preferences', '.prefs'), ('#credits', '.credit-list'),
    ('#privacy', '.legal'), ('#terms', '.legal'),
]

def main():
    errors = []
    with sync_playwright() as p:
        kw = {'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}
        browser = p.chromium.launch(**kw)
        for width in (1360, 390):
            page = browser.new_page(viewport={'width': width, 'height': 900})
            page.on('pageerror', lambda e, w=width: errors.append(f'{w}px: {e}'))
            for hash_, sel in SCREENS:
                page.goto(BASE + 'index.html' + hash_)
                try:
                    page.wait_for_selector(sel, timeout=8000)
                except Exception:
                    errors.append(f'{width}px {hash_}: {sel} did not appear')
            # The page holds still while stepping through a line (docs/DESIGN.md, "Nothing moves on its own").
            page.goto(BASE + 'index.html#opening-italian'); page.wait_for_selector('.cline-nav'); page.wait_for_timeout(1500)
            where = lambda: page.evaluate("['#xb', '.cline-nav', '.ptabs'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round) + '' }).join(' ')")
            before = where()
            for _ in range(8):
                page.keyboard.press('ArrowRight'); page.wait_for_timeout(60)
                if where() != before: errors.append(f'{width}px: the course page moved while stepping: {before} to {where()}'); break
            # Learn the first line of a course: the first move is accepted.
            page.goto(BASE + 'index.html#opening-italian'); page.wait_for_selector('[data-act="learnnext"]')
            page.click('[data-act="learnnext"]'); page.wait_for_selector('#board .sq, #board svg, #board', timeout=8000)
            # My games with the sample games.
            page.goto(BASE + 'index.html#games'); page.wait_for_selector('[data-act=sample]'); page.click('[data-act=sample]')
            page.wait_for_selector('.vd', timeout=10000)
            for tab, sel in (('fix', '.seg'), ('tree', '#gtb .sq'), ('games', '.gcard2')):
                page.click(f'.gx-tabs [data-tab={tab}]'); page.wait_for_selector(sel, timeout=8000)
            if page.locator('.gcard2').count() < 5: errors.append(f'{width}px: sample games did not load')
            page.click('[data-g="0"]'); page.wait_for_selector('.gv2 #gvb .sq', timeout=8000)
            # The coach with his sample games, from the first page: the questions, the reading, the three pages of the report, and today's work on Home.
            page.goto(BASE + 'index.html#home'); page.wait_for_selector('.hh #demo .sq'); page.wait_for_selector('.hh .sbox .sitepick'); page.wait_for_selector('[data-sb=sample]'); page.click('[data-sb=sample]')
            for sel in ('[data-go=why]', '[data-pick=opening]', '[data-go=time]', '[data-go=goal]', '[data-go=read]', '[data-show]:not([disabled])'):
                page.wait_for_selector(sel, timeout=30000); page.click(sel)
            page.wait_for_selector('.pt-b'); page.wait_for_selector('.pt-d .ex-b .sq')
            # The two moves of an example steer its board: after the one played, a different position is on it.
            pieces = "() => [...document.querySelectorAll('.pt-d:not([hidden]) .ex-b .pc')].map(p => p.style.transform).sort().join()"
            was = page.evaluate(pieces); page.click('.pt-d:not([hidden]) [data-show=bad]')
            if page.evaluate(pieces) == was: errors.append(f'{width}px: the board of an example does not follow the text')
            if 'You were right' not in page.inner_text('.bub'): errors.append(f'{width}px: the coach did not answer the guess')
            for hash_, sel in (('#coach-openings', '.opn'), ('#coach-fix', '.fxp .ex-b .sq'), ('#home', '.opt-task')):
                page.click(f'a[href="{hash_}"] >> visible=true') if hash_ != '#home' else page.evaluate("location.hash = '#home'")
                page.wait_for_selector(sel, timeout=8000)
            page.click('.opt-task[data-task=fix]'); page.wait_for_selector('#board .sqs'); page.wait_for_selector('.talk .coach .msg')
            if page.evaluate('document.documentElement.scrollWidth > innerWidth'): errors.append(f'{width}px: a lesson is wider than the screen')
            # A review with two rounds reaches its results screen (played with hints and the arrow on the board).
            page.goto(BASE + 'index.html#home'); page.wait_for_selector('.ocard')
            page.evaluate("""async () => {
              const a = await import(new URL('src/app.js', location.href).href), b = a.ctx.catalog.byId.get('stafford');
              a.startSession({ title: 'Review', back: '#train', rounds: [0, 0].map(i => ({ built: b, lines: [i], mode: 'drill' })) });
            }""")
            page.wait_for_selector('#board .sqs')
            for _ in range(60):
                if page.locator('.summary').count(): break
                # Clicked in the page itself: these buttons switch off for a moment between moves.
                if page.evaluate(PRESS, 'next'): page.wait_for_timeout(400); continue
                page.evaluate(PRESS, 'hint')
                m = page.evaluate("() => { const l = document.querySelector('.arrows g line'); return l && ['x1','y1','x2','y2'].map(k => +l.getAttribute(k)) }")
                if m:
                    box = page.locator('#board .sqs').bounding_box(); u = box['width'] / 8
                    for x, y in ((m[0], m[1]), (m[2], m[3])): page.mouse.click(box['x'] + (int(x) + .5) * u, box['y'] + (int(y) + .5) * u)
                page.wait_for_timeout(500)
            if not page.locator('.summary').count(): errors.append(f'{width}px: a review did not reach its results')
            page.close()
        browser.close()
    if errors:
        print('\n'.join(errors)); sys.exit(1)
    print(f'smoke test passed: {len(SCREENS)} screens at 2 sizes')

main()
