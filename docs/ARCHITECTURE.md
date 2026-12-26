# Architecture

ChessDart is a static single-page app written in plain ES modules. While developing there is no build step: the browser loads `index.html`, which imports `src/main.js`. The deploy packs script and styles into one file each (`scripts/build-site.mjs`). Content is JSON fetched at startup; a course is only replayed into positions when it is first looked at (`lazyOpening()`), which keeps the start fast.

## Layers

```
content/*.json ──> core/catalog.js ──> core/repertoire.js (trees, books)
                                          │
views/*.js  <── app.js (ctx, helpers) <───┘
   │                 │
   ├─ ui/board.js    ├─ core/store.js (localStorage)
   ├─ ui/dom.js      ├─ core/srs.js
   └─ ui/icons.js    ├─ core/session.js (rounds)
                     ├─ core/insights.js (games vs repertoire)
                     ├─ core/coach.js (whole games: where points go)
                     ├─ core/point.js (the reason behind a move)
                     └─ core/sites.js (the connected player) ── core/chesscom.js, core/lichess.js (APIs)
```

- **core/** is pure and covered by `node --test`. The I/O boundaries are `catalog.js`, `chesscom.js`, `lichess.js`, `sites.js`, `store.js`, `names.js` (`loadNames`), `explorer.js` (replaceable loader), `stockfish.js` (worker), `cloud.js` (Supabase), `track.js` (daily totals) and `errors.js` (local error log).
- **ui/** holds reusable widgets with no app knowledge.
- **views/** render pages and handle events. Each view is `fooView(root, ...routeArgs)` and may return a cleanup function.
- **app.js** is the shared context: the loaded catalog, the session hand-off between views, and helpers such as `lineStatus()` and `dueLines()`.

## Reading pages for search engines

The app lives behind one address (`#routes`), which search engines see as one page. `scripts/build-pages.mjs` therefore writes
`/openings/` and a plain HTML page per course from the same JSON, plus `sitemap.xml`. The deploy runs it; `npm start` renders
the pages on the fly; nothing generated is committed. Free lines are written out in full, Pro lines appear by name only.
Styles are in `src/styles/article.css`. Changing a course `name` changes its address, so avoid it.

## Data model

`buildOpening(json)` returns:

- `nodes: Map<positionKey, node>`: one node per position (FEN without move counters; the en-passant square is kept only when a capture is possible). Each node has `moves: Map<san, edge>` and `mistakes: Map<san, mistake>`.
- `edge = { san, uci, note, by, lines: Set<lineIndex> }`: a move from that position and the lines that use it.
- `lines[]`: each line with its `plies`, in order, pointing at the shared edges.

Because nodes are keyed by position, transpositions merge, and notes and mistakes written once apply everywhere.

`buildBook(built, color)` merges all courses for one colour into `Map<positionKey, [{ opening, edge, node }]>`. Game analysis uses it to recognise any book position regardless of course.

## Training rounds

`core/session.js` defines `Round`: a walk through the tree restricted to a set of allowed line indices.

- At the opponent's turn, `next()` picks an edge among allowed lines, weighted towards lines not yet covered in the session (`pickOpponentEdge`).
- At the student's turn, `next()` returns the one repertoire edge, and `attempt(from, to)` classifies the student's move as correct, an accepted alternative, a known mistake, a move from another course (`elsewhere`, no slip), or simply wrong.
- For a move nobody wrote about, `explainWrong(fen, san, courseMove)` in `core/why.js` works out a sentence from forced mates and captures, using the search in `verify.js`. It returns nothing when it cannot be sure.
- `play(edge)` applies a move and narrows the allowed lines to those that contain it.
- A round ends when no allowed line continues. `reached()` returns the lines that end at the final position, which is what the SRS records.

Learn and Drill use one line per round. Spar uses all chosen lines in every round, so the student cannot know which line is coming. Drills from games start a round at a FEN taken from the game.

## State

`core/store.js` keeps one versioned object in `localStorage` under `chessboost:v1`:

- `srs`: `{ "<openingId>/<lineId>": { box, due, reps, lapses, last } }`
- `settings`, `profile.chesscom`, `profile.lichess`, `activity` (per local date), `recent`, `pro`
- `coach`: the last report with the player's answers; `done`: what was finished today (see `docs/COACH.md`)

All writes go through `update(fn)`; subscribers re-render chrome (the due badge, the Pro card). When you change the shape, bump `version` and migrate in `load()`.

## Game insights

`analyseGames(games, user, books)` walks each game from the start. At every position it checks the book for the player's colour:

- the move is in the book: continue;
- the position is in the book but the player chose another move: a **deviation** (grouped by position and move, counted across games);
- the position is in the book but the opponent chose another move: a **surprise** (a gap in the course content);
- the position is not in the book: the course line has ended.

## Routing

Plain hashes: `#home`, `#openings`, `#opening-<id>`, `#session`, `#train`, `#coach` and its steps (`#coach-why`, `#coach-report`, ...), `#games`, `#pro`, `#preferences`. `#session` reads its plan from `ctx.session`; after a reload it shows an empty state.

## Data and services

```
content/openings/*.json ──► catalog.js ──► verified courses ─┐
store.dbCourses ──────────► addGenerated() ──► database courses ┼─► ctx.catalog (built, generated, byId, books)
data/openings.json ───────► names.js ──► every opening name ─────┼─► My games names, Explorer, course naming
data/explorer/*.json ─────► explorer.js ──► move statistics ─────┴─► Explorer, autocourse.js
assets/engine/stockfish.* ► stockfish.js ──► eval bar (fallback: eval.worker.js)
store.js ◄──► cloud.js ◄──► Supabase (auth + public.progress), only when src/config.js is filled in
```

- Explorer data and Stockfish are built by GitHub Actions onto their own branches (`data-explorer`, `data-engine`)
  so the main history stays small; the Pages workflow assembles the site from main plus those branches.
- `sw.js` serves the last copy of every file when offline; the deploy stamps it with the commit.
- Details: `docs/EXPLORER.md`, `docs/ACCOUNTS.md`.

## Known limits

- Progress is local to the browser until a Supabase project is configured (`docs/ACCOUNTS.md`).
- Database courses are only as deep as the explorer data (positions with 50+ games in the sample month).
- The Chess.com and Lichess APIs are called from the browser (`src/core/chesscom.js`, `src/core/lichess.js`). They allow cross-origin requests, but sandboxed previews block outside requests, so the import only works on a real domain.
