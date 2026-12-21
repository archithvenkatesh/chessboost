# Opening names, explorer and database courses

## Opening names

- Source: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings), CC0, vendored in
  `vendor/chess-openings/` (commit noted in `SOURCE.md`).
- `npm run openings` writes `data/openings.json`: `[eco, name, "e4 e5 Nf3", position id]` per opening.
  `npm run check` fails if it is stale.
- `src/core/names.js` loads it once. Names belong to positions, so transpositions get the right name.
  `nameMoves(db, sans)` returns the deepest named position of a game; My games shows it on every card.

## Position ids

`src/core/poskey.js`: `posHash(chess.key())` gives 12 hex characters. The names file, the explorer data and the
app all use this function, so ids always match. `shardOf(id)` picks one of 512 shard files.

## Explorer data

Built by `.github/workflows/explorer.yml` (run it from the Actions tab; it also runs monthly) and published to the
`data-explorer` branch. The Pages workflow copies that branch to `/data/explorer/` on the site.
`npm run fetch-data` copies it into your working tree for local work (the folder is git-ignored).

1. `scripts/explorer/count.mjs` streams one month of the [Lichess database](https://database.lichess.org/) (CC0)
   and keeps rated Blitz, Rapid and Classical games with an average rating of 1600 to 2400, until it has
   `--games` of them (default one million). It counts every move of the first 26 plies with its result.
2. `scripts/explorer/select.mjs` keeps positions reached in at least `--min-games` games (default 50) and their
   moves played in at least 0.5% of those games (top 12), and finds each position's FEN.
3. `scripts/explorer/evaluate.mjs` scores every kept position with Stockfish (`--nodes`, default 150,000 per
   position, one process per CPU) and writes:
   - `<000..1ff>.json`: `{ "<id>": [games, score, best, [[san, white wins, draws, black wins], ...]] }`
     (score in centipawns from White's side, mate in n as +-(10000 - n), best move in SAN);
   - `meta.json`: month, game count, rating band, thresholds, engine nodes;
   - `named.json`: games per named opening, for sorting the Explorer by popularity.

Run the steps locally on any PGN: `node scripts/explorer/count.mjs --games 10000 < games.pgn`, and so on, with
`--nodes 0` to skip Stockfish.

`src/core/explorer.js` reads the shards on demand (one small file per position, cached). With no data it returns
`null` and the app says the statistics are not published yet.

## Database courses (built, not offered in the app)

The team chose hand-written courses for the common openings instead, so the app does not show the
"Make a course" buttons. The code below stays for later.


`src/core/autocourse.js` builds a course for any named opening and side from the explorer:

- the opening's own moves first;
- your moves: among moves played in at least 4% of games, the one with the best Stockfish score for you after it
  (the most played of those within 0.3 pawns of the best). Moves that close count as other good moves.
  If the popular moves are more than 1.2 pawns worse than Stockfish's own move, Stockfish's move is used;
- their moves: the most common replies (up to four at the first branch, three at the next, then two if they are
  played in at least 25% of games), up to 12 plies past the opening's moves, at most 16 lines;
- notes state facts from the data only: how often a move is played, how it scores, Stockfish's score, the name.

The course has the same shape as `content/openings/*.json` plus a `generated` field, is saved in the user's state
(`dbCourses`, synced with the account) and is labelled "From the database, not yet reviewed". The trainer, My games,
reviews and streaks treat it like any other course. A database course is never published content: when a coach
writes a verified course for the same opening, it goes in `content/` as usual.

## Stockfish in the browser

`.github/workflows/engine.yml` packages the single-threaded lite WebAssembly build of Stockfish 17.1
([nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js), GPL-3.0) to the `data-engine` branch; Pages copies it
to `/assets/engine/`. `src/core/stockfish.js` runs it in a worker; the eval bar uses it and falls back to the built-in
engine when the files are missing. Stockfish is a separate program, credited with a link to its source on the
Credits page, as the GPL asks.
