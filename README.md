# Mainline

> This branch holds Sai's v1, kept on its own track. Archith's version, ChessBoost, is on `main`.

An opening trainer: learn a repertoire by playing it. This branch combines Mainline (22 courses, 108 lines) with ChessBoost's content (18 courses, 140 lines), all in Mainline's UI. A switch above the course list shows both, Mainline only or ChessBoost only, and openings that both versions teach have a version switch on the course page.

Wrong moves are explained on the spot, and ChessBoost's known mistakes come with a replay of the refutation. Spar mode mixes a course's lines so you never know which one is coming, trap lines flag the moment the trap springs, and spaced repetition brings each line back before you forget it. The Game insights view reads your Chess.com games and shows where you left your repertoire, against either version.

"Mainline" is a placeholder name.

## Run it

The site is static: `site/` is the whole app.

```sh
npm run serve   # python3 -m http.server 8765 --directory site
```

Then open http://localhost:8765. Any static host works (Netlify, Vercel, Cloudflare Pages, GitHub Pages): serve `site/` as the root.

## Edit the courses

Courses live in `data/*.js`. Each line is a list of moves with a note after each one:

```js
{ name: 'Giuoco Pianissimo: main line', tag: 'Main line', pgn: `
    e4 {Grab the center and open lines for your queen and bishop.}
    e5 {Black mirrors you.}
    ...
    d3 {The Pianissimo: defend e4 and keep d4 in reserve.} [=O-O]
  `, plan: 'What to aim for once the line ends.' }
```

- `{...}` after a move is its explanation.
- `[=O-O,Nbd2]` after one of your moves lists other good moves at that point: the trainer tells the player theirs is playable instead of calling it a mistake.

Then rebuild:

```sh
npm install
npm run build     # checks every move is legal, merges the lines into one tree per course, writes site/courses.json
npm run audit     # flags lines where a piece hangs or free material is left on the board
npm run samples   # regenerates the sample games behind the Game insights demo (site/samples.json)
```

The build fails if a course asks for two different moves from the same position (trap courses excepted) and warns about any of your moves without a note.

## ChessBoost content

`data/50-chessboost.js` is generated from the ChessBoost repo (currently commit `3ddeee5`). Don't edit it by hand; refresh it after ChessBoost changes:

```sh
node tools/import-chessboost.js /path/to/chessboost
npm run build
```

- Each ChessBoost course becomes its own course (`cb-<id>`). Where Mainline teaches the same opening, the two are linked as versions, and the build counts the positions where they choose different moves.
- ChessBoost's known mistakes are checked move by move, and also attached to Mainline courses that reach the same position and expect the same move (unless Mainline lists that move as playable there).
- ChessBoost moves without a written note (258 right now) get a short factual description, the same fallback ChessBoost uses, shown in muted text.

## Layout

- `site/`: the app. `index.html` (UI and logic), `chess.js` (move rules, chess.js 0.10.3), `tactics.js` (hanging-piece and mate checks, shared with the build), and the generated `courses.json` and `samples.json`.
- `data/`: course source.
- `tools/`: build, ChessBoost import, audit, sample generator, `urls.js` (Lichess masters explorer links for checking a line against master games), and browser tests (`flow*.js`, `shot.js`) that drive Chrome with puppeteer-core. Run them with `npm run serve` going in another terminal; set `CHROME_PATH` and `BASE_URL` if your Chrome or server live elsewhere.

## Not done yet

- **Payments.** Checkout is a stub. Real payments need Stripe Checkout (or similar) plus a server that checks who has paid; today the unlock is a flag in the browser's localStorage.
- **Accounts.** Progress is saved per browser in localStorage.
- **Chess.com import** works from a normal host. Inside Claude's artifact preview the page can't call api.chess.com, so paste PGN there.
- **Engine check.** Lines are checked for legality, hanging pieces and against master games, not yet with an engine. ChessBoost's lines pass the legality check here but haven't been cross-checked against master games.
- **Paywall for ChessBoost courses.** They use Mainline's rule (the first two lines of each course are free); ChessBoost itself makes every main line free.

## Credits

- [chess.js](https://github.com/jhlywa/chess.js) 0.10.3 by Jeff Hlywa, BSD-2-Clause.
- Pieces: the cburnett set by Colin M.L. Burnett (Wikimedia Commons), BSD/GPL/GFDL.
