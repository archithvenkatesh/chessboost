"""
Browser smoke test: opens every main screen in Chromium and fails on any page error.
Runs in CI (.github/workflows/ci.yml). Locally: npm start, then
  pip install playwright && python -m playwright install chromium && python tests/e2e/smoke.py
Set CHROME=/path/to/chrome to use an installed browser instead, and BASE to test another address.
"""
import os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:5173/')
SCREENS = [
    ('#home', '.ogrid'), ('#library', '.lib-grid'), ('#lib-sicilian-defense', '.cpanel'), ('#opening-italian', '.cpanel'),
    ('#train', '.page'), ('#games', '.page'), ('#pro', '.page'), ('#preferences', '.prefs'), ('#credits', '.credit-list'),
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
            page.close()
        browser.close()
    if errors:
        print('\n'.join(errors)); sys.exit(1)
    print(f'smoke test passed: {len(SCREENS)} screens at 2 sizes')

main()
