# Roadmap

Priority order, top first. Each item has acceptance criteria so any person or agent can pick it up. Claim an item by adding `[in progress: <name>]` in your branch; tick it in the pull request that finishes it.

## Now

- [x] **Prove the traps.** Done in v0.3: `src/core/verify.js` proves every trap in CI, and `npm run audit` lists sacrifices and refutations. It fixed the Philidor 3...Nd7 line (White wins a pawn, not the queen) and the Damiano king hunt (not a forced mate; now an attacking line, plus a provable 5...g6 trap).
- [x] **Every move explained** (v0.4): all 229 lines have a written note on every student move.
- [x] **Engine check** (v0.4): `npm run engine` with the built-in engine, `--stockfish` locally, and a Stockfish job in CI that uploads a report.
- [x] **What's next at the end of every line** (v0.5): every line has a plan, shown as points with arrows for the moves it names.
- [x] **Mixed training** (v0.5): Train next to Learn on every course, a picker to choose lines, and a random-order drill.
- [ ] **Grow the most popular courses to 40 lines each**, then the rest to 25+. Status in v0.5: Italian, Ruy, Najdorf, London, Queen's Gambit about 32 to 35; Caro-Kann 28, French 21. See `docs/LINES.md` for the full list. Write drafts in a scratch file, add them with `npm run add-lines`, engine-check them with `--lines`, and read the CI Stockfish report before merging.
- [x] **Grow the smaller courses** (v1.3): every course has 12 or more lines, and short lines were extended.
- [ ] **Engine-check all content.** Add `scripts/engine-check.mjs`, which runs Stockfish (WASM or a local binary) on every student move and every mistake, and flags student moves more than 0.6 pawns worse than the best move and "mistakes" that are not at least 0.8 pawns worse than the repertoire move. *Done when:* the report runs locally, findings are fixed or documented, and CI can run it on changed files.
- [x] **Write the missing notes** (v1.3): every move of every line has a written note, the opponent's moves included.
- [ ] **More common mistakes.** Target three verified mistakes per line in main lines (currently 38 across the catalog). Follow the rules in `docs/CONTENT_GUIDE.md`.
- [ ] **More traps**, each provable by `verify.js`: Siberian trap (Morra, once the correct reply is confirmed), Rubinstein trap (QGD), Fishing Pole (Ruy, Black side), Elephant trap for the QGD course.
- [x] **Every opening** (v0.9): all named openings from Lichess (`data/openings.json`), the Explorer (`#library`) with move statistics from the Lichess database and Stockfish scores, full opening names in My games, and a picker in My games to choose which courses games are checked against. Database courses are coded but switched off in favour of hand-written courses. See `docs/EXPLORER.md`.
- [x] **Courses for common missing openings** (v0.9.1): Alapin Sicilian, French Advance, Caro-Kann Advance, Anti-Scandinavian, 150 Attack (White); Dutch Stonewall, Pirc (Black). *Next:* grow each toward 20+ lines, add an Open Sicilian for White, a Modern and an Alekhine course for White.
- [x] **Stockfish in the browser** (v0.9) for the eval bar, with the built-in engine as fallback.
- [x] **Lessons that feel like a game** (v1.1): new drag and slide, looking back through moves, Learn then From memory as two clear steps, course path and Practise tab, points, levels, stars and reward cards, and our own colours. *Next:* streak protection and weekly goals once accounts are live.
- [x] **Every wrong move explained**: lessons say what any wrong move loses or misses and play it out on the board; moves from another course are recognised instead of marked wrong.
- [x] **Accounts and sync** (v1.2): Supabase project connected; sign-up, login, new password, merge on sign-in, upload after changes, separate progress per account on a shared browser.
- [ ] **Own mail service** (SMTP in Supabase), so confirmation and "forgot password" emails reach everyone. *Done when:* "Confirm email" is on and a stranger can sign up.
- [ ] **Switch billing on.** Checkout, webhook, customer portal and protected Pro lessons are written and off (`BILLING` in `src/config.js`), tested only against a simulated Stripe. Steps in `docs/ACCOUNTS.md`. *Done when:* a test-mode purchase unlocks Pro across devices.

## Next

- [x] **Lichess import** beside Chess.com: the coach, My games and the alerts for new games read both (`src/core/sites.js`).
- [x] **My games as an opening coach** (v0.10): Stockfish finds costly opening moves in any opening, not only in courses; a ranked fix list with drills; fixed mistakes are recognised in later games; a browsable tree of the player's own moves; a verdict per colour and per opening. *Next:* a trend over time and a weekly summary.
- [x] **A coach that reads whole games** (`docs/COACH.md`): where points go next to the opponents, a daily plan from the player's own positions, won positions to finish, and lessons that explain a move before it is played. *Next:* reports by email once there is a mail service, and more kinds of tasks (endgames, defending worse positions).
- [ ] **Remember the analysis.** Store a compact version of the last analysis (deviations only) so Home and Train can show it after a reload.
- [x] **More courses**: Accelerated Dragon, Sveshnikov, Catalan, Jobava London, Queen's Gambit Accepted, Semi-Slav, Benko and Beating the London added; short lines in the existing courses extended into the middlegame.
- [ ] **Next courses**, in this order: Classical Dragon, Modern Benoni, Trompowsky (White), Rossolimo (White), Queen's Indian.
- [ ] **Opponent move choice by popularity.** Weight spar picks by how often club players choose each move, using `core/explorer.js` (the data now exists), so practice matches real games.
- [ ] **Explorer by rating band.** Build the explorer for several bands (1200-1600, 1600-2000, 2000+) and pick the band from the player's level.
- [ ] **Verified courses from database courses.** Promote the most built database courses to written courses in `content/`, with real explanations.
- [ ] **Sound and haptics** for moves, captures, correct and wrong, off by default, toggle in Preferences.
- [ ] **More end-to-end tests.** `tests/e2e/smoke.py` opens every screen in CI; add: make a known mistake, view the refutation, finish a session.

## Later

- [x] PWA (v0.9): `manifest.webmanifest`, icons and `sw.js` (network first, cached copy offline). *Next:* an install button in Preferences.
- [ ] Course editor for coaches (visual tree editor that writes the same JSON).
- [ ] Localisation (content stays in English first; UI strings move to a dictionary).
- [x] Privacy-respecting visitor numbers (v1.3): daily totals only, see `docs/ACCOUNTS.md`. *Next:* forward the errors in `core/errors.js` to a hosted tracker when one is chosen.
- [ ] Have the privacy and terms pages (`src/views/legal.js`) reviewed before billing goes live.

## Decisions

- **No framework, and no build step while developing**. The source is plain modules that agents can edit safely and `npm start` serves as they are. Only the deploy packs them into one script and one stylesheet (`scripts/build-site.mjs`), because sixty small files were slow on phones.
- **British spelling** in course content and UI.
- **Content as JSON, one file per course**, validated in CI.

## Found issues

Add bugs and content errors here if you are not fixing them yourself.

- Sandboxed previews (such as Claude artifacts) block the Chess.com API; the import only works on a real domain. PGN paste works everywhere.
- The published explorer data has no `named.json` (it is written by `scripts/explorer/evaluate.mjs`), so the Explorer sorts openings by how many named variations they have, not by popularity, and the browser logs a 404. Run "Build opening explorer" in Actions again to publish it.
