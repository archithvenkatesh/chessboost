# ChessDart

Learn chess openings by playing them. Every move comes with the idea behind it, common mistakes are explained and refuted on the board, and your own Chess.com games show exactly where you leave your preparation.

**Status:** v0.9. Verified courses for White and Black with every move explained and grouped by side on Home, every named opening (about 3,900) in the Explorer with statistics from the Lichess database, database courses for any opening, and Stockfish in the browser. Accounts and sync run on Supabase (`docs/ACCOUNTS.md`); billing is not connected yet, so Pro is a local switch (`docs/ROADMAP.md`).

## Features

- **A coach**: Dart reads your last Chess.com or Lichess games with Stockfish, shows where you lose points next to the players you met, and sets a short plan for each day from your own positions (`docs/COACH.md`).
- **Openings catalog** with filters (side, first move, style, level), search, card and table views.
- **Course pages** with the plan, key ideas, and lines grouped into chapters (main lines, sidelines, traps).
- **Session builder:** choose a mode and how many lines.
  - *Learn*: the coach explains every move before you play it, and marks what he talks about on the board.
  - *Drill*: from memory, lines in random order.
  - *Spar*: the opponent mixes the chosen lines, so you never know which one is coming.
- **Mistake feedback:** known wrong moves get a specific explanation and a "show why on the board" replay of the refutation.
- **Spaced repetition** (Leitner boxes: 1, 3, 7, 16, 35, 80 days) and a review queue.
- **My games:** import recent Chess.com or Lichess games (or a PGN file). See repeated deviations, the correct move with its explanation, and drill those positions.
- **Explorer:** every named opening, searchable by name, ECO code or moves, with the moves rated Lichess players choose, how they score and Stockfish's view.
- **Database courses:** a course for any opening and side, built from those statistics and checked by Stockfish, labelled as not yet reviewed.
- **Engine bar:** Stockfish 17.1 (WebAssembly) beside the board.
- **Accounts and sync** with Supabase, install as an app, offline support.
- Free/Pro split: main lines free, sidelines Pro.

## Quick start

Requires Node 20 or newer. There are no dependencies to install.

```bash
npm start          # http://localhost:5173
npm run check      # validate content + run tests (what CI runs)
npm run stats      # content coverage per opening
```

For the explorer data and Stockfish locally, run `npm run fetch-data` once (see `docs/EXPLORER.md`).

The app is static: `index.html`, `src/`, `content/`, `data/` and `assets/`. Any static host works. A GitHub Pages workflow is included (`.github/workflows/pages.yml`): enable Pages with "GitHub Actions" as the source.

## Project layout

```
index.html               App shell
src/main.js              Boot and router
src/app.js               Shared context and helpers for views
src/core/                Pure logic, no DOM (runs in Node tests)
  engine.js              Chess rules, SAN, FEN, PGN (perft-verified)
  repertoire.js          Builds a transposition-aware position tree from course JSON
  session.js             Training rounds: learn, drill, spar, drill-from-position
  srs.js                 Spaced repetition
  insights.js            Game analysis against the repertoire
  coach.js               Where a player loses points, and the plan of the day
  sites.js               Chess.com or Lichess: chesscom.js and lichess.js are the API clients
  describe.js            Factual fallback text for moves without a written note
  store.js               localStorage state
  catalog.js             Loads content in the browser
src/ui/                  Board, pieces, icons, DOM helpers
src/views/               One file per page
src/styles/              tokens.css (design tokens) and app.css
content/index.json       Course order (the deploy joins all courses into content/all.json: scripts/build-site.mjs)
content/openings/*.json  One file per course (schema in content/schema/)
content/samples/         Sample PGN for the demo and tests
scripts/                 Validator, dev server, authoring helper
tests/                   node:test suites
docs/                    Architecture, content guide, design, roadmap, research
```

## Working on this repo

Read **[AGENTS.md](AGENTS.md)** first. It applies to people and AI agents alike. Then:

- Adding or fixing openings: [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md)
- How the code fits together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Visual and copy rules: [docs/DESIGN.md](docs/DESIGN.md)
- What to build next: [docs/ROADMAP.md](docs/ROADMAP.md)
- Competitor notes: [docs/RESEARCH.md](docs/RESEARCH.md)
- Branches and pull requests: [CONTRIBUTING.md](CONTRIBUTING.md)

Third-party notices: [NOTICE.md](NOTICE.md).
