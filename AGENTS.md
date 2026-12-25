# AGENTS.md

Instructions for anyone, human or AI agent, who changes this repository. Read this file fully before you start. If an instruction here conflicts with a habit of yours, this file wins.

## What ChessDart is

A chess opening trainer. The product promise is **accuracy and clarity**: every line is sound mainstream theory, every explanation is true, and the interface never overwhelms the player. When in doubt, choose fewer features done properly over more features done loosely.

## Commands

| Task | Command |
| --- | --- |
| Run locally | `npm start`, then open http://localhost:5173 |
| Everything CI checks | `npm run check` |
| Validate content only | `npm run validate` (or `npm run validate -- italian`) |
| Coverage per opening | `npm run stats` |
| Tests only | `npm test` |
| Convert compact notation to JSON moves | `echo '<moves>' \| npm run new-line` |
| Review list of sacrifices and refutations | `npm run audit` |
| Engine check of every repertoire move | `npm run engine` (built-in engine) or `npm run engine -- --stockfish` (local Stockfish; CI runs it too) |
| Add lines from a text file | `npm run add-lines -- content/drafts/<file>.txt` then `--write` (format in the script header) |
| Add notes to existing moves | `npm run add-notes -- <file>.txt --write` |
| Re-pick free lines (6 to 8 per course) | `npm run free-lines -- --write` |
| Set line plans and see their arrows | `npm run add-plans -- content/drafts/<file>.txt` then `--write` |
| Put lines in chapter order | `npm run order-lines` |
| Rebuild the piece sets after changing `assets/pieces/` | `node scripts/build-pieces.mjs` |
| Redraw the clay pictograms and the coach after changing a model (needs `cwebp`; `--png <folder>` for quick previews without it) | `node scripts/build-glyphs.mjs` |
| Engine-check only some lines | `node scripts/engine-check.mjs <course> --lines id,id` |
| Import Sai's Mainline lines | `node scripts/import-mainline.mjs /path/to/mainline --write` |
| Regenerate the full line list | `npm run index` (writes `docs/LINES.md`; CI fails if it is stale) |
| Rebuild the opening names after updating `vendor/chess-openings/` | `npm run openings` |
| Get the explorer data and Stockfish for local work | `npm run fetch-data` (copies the `data-explorer` and `data-engine` branches) |
| Rebuild the explorer data | Actions > Build opening explorer > Run workflow (see `docs/EXPLORER.md`) |
| Browser smoke test | `npm start`, then `python tests/e2e/smoke.py` (CI runs it) |

`docs/LINES.md` lists every course and line with its full moves. Read it first when you need to know what the repertoire already covers.

`npm run check` must pass before every commit. There is nothing to install.

## Hard rules

1. **No build step and no runtime dependencies.** The app is plain ES modules served as static files. Do not add npm packages, bundlers, frameworks or TypeScript without a ROADMAP decision recorded in `docs/ROADMAP.md`. Dev-only tools need the same approval.
2. **`src/core/` stays pure.** No `document`, `window`, `localStorage` or `fetch` in core files, except these I/O boundaries: `catalog.js`, `chesscom.js`, `lichess.js`, `store.js`, `names.js` (`loadNames` only), `explorer.js` (through its replaceable loader), `stockfish.js`, `cloud.js`, `track.js` and `errors.js`. Keep their logic in pure functions (`makeNames`, `merge`, `generateCourse`) so it stays testable with `node --test`.
3. **Never rename a published line `id` or opening `id`.** Progress is stored as `"<openingId>/<lineId>"`. To retire a line, keep its id and change its content, or write a migration in `store.js`.
4. **Chess accuracy beats volume.** Do not add a move, note or mistake you are not sure of. If you cannot verify a line against an engine or a reputable source, leave it out and add a note to the ROADMAP instead. Never invent evaluations, game references or player names.
5. **One repertoire move per position per course.** The validator enforces this. If two lines need different answers to the same position, they belong in different courses.
6. **Escape user and external data.** Build HTML with the `html` tag from `src/ui/dom.js`, which escapes every interpolated value. Use `raw()` only for markup you generated yourself.
7. **Keep the design system.** Use tokens from `src/styles/tokens.css`. No new colours, fonts, shadows or radii without updating `docs/DESIGN.md`. No emoji in the UI.
8. **Copy rules:** sentence case, plain words, no hype ("revolutionary", "ultimate", "unlock your potential"), no exclamation marks. See `docs/DESIGN.md`.

## Where things go

- A new page: `src/views/<name>.js` exporting `<name>View(root, ...args)`, registered in `ROUTES` in `src/main.js`. Return a cleanup function if you add global listeners or timers.
- Shared view helpers: `src/app.js`. Views must not import from each other, except the small shared exports already in use (`openingCard`, `paywallSheet`).
- My games: `src/core/insights.js` compares games with the courses, `src/core/scan.js` scores the openings with an engine that is passed in, and `src/core/report.js` turns both into the fix list, the move tree and the verdict. All three are pure. The page is `src/views/games.js`; mistake cards and drills are in `src/ui/fixes.js` (Train uses them too) and the "Your moves" tab is `src/ui/gametree.js`.
- The coach (Home, `#coach`, the bubble in lessons): `docs/COACH.md` has the files, how he counts and what he may say. Read it before you change a number or a sentence of his.
- Training behaviour: `src/core/session.js` (logic), `src/core/why.js` (explains wrong moves that have no written note) and `src/views/session.js` (rendering).
- New opening: `content/openings/<id>.json` and its id in `content/index.json`. Follow `docs/CONTENT_GUIDE.md`.
- Traps: a line with a `trap` field (see `docs/CONTENT_GUIDE.md`). The validator proves each trap with `src/core/verify.js`.
- Top bar (daily goal, profile, streak on phones): `src/ui/topbar.js`. Sidebar: `shell()` and `chrome()` in `src/main.js`, styles at the top of `src/styles/pro-ui.css`. Pictograms: `src/ui/glyphs.js`. Opening badges: `src/ui/badge.js`. Themed dropdown: `src/ui/controls.js`.
- Opening names, explorer data, database courses and browser Stockfish: `docs/EXPLORER.md`. Accounts and sync: `docs/ACCOUNTS.md`.
- Routes are plain hashes (`#opening-italian`). `404.html` turns readable paths (`/opening/italian`, `/library/<slug>`) into them. Avoid the reserved names `settings`, `sidebar`, `customize`, `upgrade`, `downloads`.

## Definition of done

- `npm run check` passes with no new warnings in files you touched.
- UI changes checked at 1440px and 390px wide, in light and dark colour schemes, with no console errors.
- New logic in `src/core/` has tests in `tests/`.
- Docs updated when you change structure, commands or behaviour.
- Commit messages: imperative, under 72 characters for the subject (`Add Grünfeld course`, `Fix spar picking ended lines`).

## Picking work

`docs/ROADMAP.md` lists the backlog in priority order with acceptance criteria. Take the top unclaimed item that fits your task, mark it `[in progress: <name>]` in your branch, and tick it in the same pull request that finishes it. If you find a bug or a content error you are not fixing, add it to the ROADMAP under "Found issues".
