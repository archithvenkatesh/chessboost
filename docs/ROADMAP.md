# Roadmap

Priority order, top first. Each item has acceptance criteria so any person or agent can pick it up. Claim an item by adding `[in progress: <name>]` in your branch; tick it in the pull request that finishes it.

## Now

- [x] **Prove the traps.** Done in v0.3: `src/core/verify.js` proves every trap in CI, and `npm run audit` lists sacrifices and refutations. It fixed the Philidor 3...Nd7 line (White wins a pawn, not the queen) and the Damiano king hunt (not a forced mate; now an attacking line, plus a provable 5...g6 trap).
- [x] **Every move explained** (v0.4): all 229 lines have a written note on every student move.
- [x] **Engine check** (v0.4): `npm run engine` with the built-in engine, `--stockfish` locally, and a Stockfish job in CI that uploads a report.
- [x] **What's next at the end of every line** (v0.5): every line has a plan, shown as points with arrows for the moves it names.
- [x] **Mixed training** (v0.5): Train next to Learn on every course, a picker to choose lines, and a random-order drill.
- [ ] **Grow the most popular courses to 40 lines each**, then the rest to 25+. Status in v0.5: Italian, Ruy, Najdorf, London, Queen's Gambit about 32 to 35; Caro-Kann 28, French 21. See `docs/LINES.md` for the full list. Write drafts in a scratch file, add them with `npm run add-lines`, engine-check them with `--lines`, and read the CI Stockfish report before merging.
- [ ] **Grow the smaller courses** (Vienna, Morra, King's Gambit, Four Knights, Alekhine, Kan, Stafford) to 15+ lines each.
- [ ] **Engine-check all content.** Add `scripts/engine-check.mjs`, which runs Stockfish (WASM or a local binary) on every student move and every mistake, and flags student moves more than 0.6 pawns worse than the best move and "mistakes" that are not at least 0.8 pawns worse than the repertoire move. *Done when:* the report runs locally, findings are fixed or documented, and CI can run it on changed files.
- [ ] **Write the missing notes.** About 250 student moves still use the factual fallback (`npm run stats`). Start with free lines, then the most popular courses. *Done when:* every free line has a written note on every student move, and `stats` shows under 100 fallbacks overall.
- [ ] **More common mistakes.** Target three verified mistakes per line in main lines (currently 38 across the catalog). Follow the rules in `docs/CONTENT_GUIDE.md`.
- [ ] **More traps**, each provable by `verify.js`: Siberian trap (Morra, once the correct reply is confirmed), Rubinstein trap (QGD), Fishing Pole (Ruy, Black side), Elephant trap for the QGD course.
- [ ] **Accounts and sync.** The sign-up and log-in sheet exists (`src/views/auth.js`) and keeps only name and email in the browser; wire it to the backend. The top bar already shows a profile chip tied to the Chess.com username; real sign-in replaces that. Email and Google sign-in, server-side progress, merge of local progress on first sign-in. Proposed stack: Supabase (auth + Postgres), so the frontend stays static. *Done when:* progress survives a new browser after sign-in.
- [ ] **Billing.** Stripe Checkout for Pro ($29/year, $4.99/month are placeholders). A webhook sets `pro` on the account. Remove the local Pro switch. *Done when:* a test-mode purchase unlocks Pro across devices.

## Next

- [ ] **Lichess import** beside Chess.com (`https://lichess.org/api/games/user/<name>` with `Accept: application/x-ndjson` or PGN).
- [ ] **Remember the analysis.** Store a compact version of the last analysis (deviations only) so Home and Train can show it after a reload.
- [ ] **More courses**, in this order: Grünfeld, Pirc/Modern, Accelerated Dragon, English Opening, Catalan (White), Jobava London, King's Gambit, Dutch (Black), anti-French and anti-Caro systems for White.
- [ ] **Opponent move choice by popularity.** Weight spar picks by how often club players choose each move (Lichess explorer data cached in content), so practice matches real games.
- [ ] **Sound and haptics** for moves, captures, correct and wrong, off by default, toggle in Preferences.
- [ ] **End-to-end tests** with Playwright: learn a free line, make a known mistake, view the refutation, finish a session, analyse the sample games.

## Later

- [ ] PWA: offline content, install prompt.
- [ ] Course editor for coaches (visual tree editor that writes the same JSON).
- [ ] Localisation (content stays in English first; UI strings move to a dictionary).
- [ ] Privacy-respecting analytics: session completions, line completion rates, paywall views.

## Decisions

- **No framework or build step for now** (v0.1). The app is small enough, and agents can edit plain modules safely. Revisit when there is a backend and more than about 15 views.
- **British spelling** in course content and UI.
- **Content as JSON, one file per course**, validated in CI.

## Found issues

Add bugs and content errors here if you are not fixing them yourself.

- Sandboxed previews (such as Claude artifacts) block the Chess.com API; the import only works on a real domain. PGN paste works everywhere.
