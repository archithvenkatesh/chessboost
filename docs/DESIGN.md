# Design system

The look: dark charcoal surfaces, one green accent, chunky tactile controls and big boards. References: Chessigma (raised buttons, geometric display type, dark UI) and ChessReps (large board on every course card, most popular first). Short copy; the board does the talking.

## Tokens

All colours, radii and fonts are CSS custom properties in `src/styles/tokens.css`. Dark is the default; `[data-theme=light]` on `<html>` switches to light (Preferences > Theme, stored in `settings.theme`).

| Token | Use |
| --- | --- |
| `--bg`, `--panel`, `--panel-2`, `--hover` | Page, cards, inset areas, hover |
| `--line`, `--line-2` | Hairlines and control borders |
| `--text`, `--muted`, `--faint` | Primary, secondary and tertiary text |
| `--accent` (#34d27b), `--accent-edge`, `--accent-ink` | Primary actions, focus, the current item. One accent only. `-edge` is the 3px bottom border of raised controls, `-ink` the text on accent. |
| `--raise`, `--raise-edge` | Raised controls (nav items, buttons, tiles) and their bottom edge |
| `--good`, `--bad`, `--warn` and their `-soft` versions | Correct move, mistake, dubious move or due |
| `--pro` | The Pro crown and upsells, nowhere else |
| `--sq-l`, `--sq-d` | Board squares, set by `[data-board]` themes: steel (default), slate, green, walnut |

Radius: 16–20px for cards, 11px for controls. Controls are tactile: a 3px darker bottom border that collapses on press (`translateY(2px)`). Shadows only on overlays, the hero board and boards in play.

## Logo

`src/ui/logo.js`: a green rounded square with the knight and three speed lines ("boost"). Wordmark: lowercase "chessboost" in Sora 700. The favicon in `index.html` is the same SVG. Do not redraw it per page; import `logo()` or `brand()`.

## Type

- Sora (`--display`) for headings and numbers, Manrope (`--font`) for UI and body, JetBrains Mono (`--mono`) for chess notation.
- Sizes: hero 36–58px/700, page title 30–42px/700, section 21px/600, card title 21px/600, body 15px/500, small 13px. Never below 11px.
- Tight letter-spacing on display type (`-0.03em` to `-0.04em`), normal on body. Labels are bold (700–800), not uppercase, except chapter labels.

## Components

Buttons (`.btn`, `.btn.primary`, `.btn.sm`, `.btn.lg`), course cards (`.ocard`: big board left, rank, title, moves, 2-line summary, `.segs` line-status bar, CTA), start tiles (`.start`), segmented controls (`.seg`), chips (`.chip`), tags (`.tag`), side badges (`.side-badge`), status pills (`.status.new|learning|strong|due`), meters (`.meter`), cards (`.card`), the coach card (`.coach.good|bad|warn`), KPI tiles (`.kpi`). Reuse them; do not restyle them per page.

Form controls: never use a native `<select>`. Use `dropdown()` / `bindDropdown()` from `src/ui/controls.js` (keyboard and screen-reader ready). Checkboxes get `class="check"`, on/off settings `class="switch" role="switch"`. Training choices are shown as numbered steps (`.steps`, `.stepc`) with the recommended one marked "Next step".

## Layout

- Desktop: 248px sidebar and a content column up to 1200px. Course page: content left, sticky preview board right. Session view: board on the left, a 380px panel on the right.
- Openings are always ordered by `popularity` (1 = most played) unless the user sorts otherwise.
- Under 900px: top bar, bottom tab bar, single column. The board stays as large as the viewport allows.
- Every page leads with its title and one line of context. One primary action per card.

## Pictures before words

- Each area has one colour pictogram (`glyph()` in `src/ui/glyphs.js`), used in the sidebar, the tab bar, Home and My games. These are the only multi-colour icons.
- Level is `levelBars()`, a line's status is `statusIcon()`. Both carry the word in the tooltip and for screen readers. Do not add text pills for them.
- Before adding a sentence, ask whether the button, picture or board already says it. No helper text under section titles.
- Say a thing once per screen: no repeated counters, searches or connect buttons.
- New shell and Home styles go in `src/styles/pro-ui.css`.

## Copy

- Sentence case everywhere, including buttons ("Start review", not "Start Review").
- Plain verbs: Learn, Drill, Spar, Review, Analyse. British spelling in course content and UI ("Defence", "centre"), matching the existing content.
- No emoji, no exclamation marks, no hype words, no fake numbers. Do not advertise line counts ("229 lines", "Unlock all 19 lines"): they read as filler and go stale. Say what the user gets instead ("Every line and sideline"). If something is a prototype or sample data, say so once, in small text, next to it.
- Explain mistakes without blame: "Natural, but it drops the b7-pawn."

## Accessibility

- Visible focus ring on every control (`:focus-visible`).
- Targets at least 32px; primary controls 40px.
- Colour is never the only signal: mistakes also say "Mistake" in text, correct moves say "Correct".
- Respect `prefers-reduced-motion` (tokens.css turns transitions off).

## Palette

Chess.com-style: warm charcoal surfaces (`--bg #302e2b`, `--panel #262421`) and their green (`--accent #81b64c`, edge `#45753c`, white text on green buttons). Buttons are chunky with a darker bottom edge. Light theme overrides live in `tokens.css`.

## Board

- Highlights follow Chess.com: soft yellow on the last move (`--hl-last`) and the selected piece (`--hl-sel`), light grey dots for legal moves and a grey ring on capturable pieces (`--hl-dot`). Never use the accent green or anything dark for these: on a light square it reads as a hole in the board.
- Clicking the selected piece again puts it down. Dragging shows a white frame on the square under the cursor.
- Pieces: "Classic" is cburnett (the Wikipedia and Lichess set, inlined), plus Shaded (Celtic), Paper (Papercut) and Ornate (Fantasy), loaded from `assets/pieces/` when chosen. Credits and licences are in `assets/pieces/README.md`; only add sets that allow commercial use, then run `node scripts/build-pieces.mjs`.
- Boards: Green (default), Walnut, Steel, Slate. Preferences shows a live board to try them on.

## Screens (v0.6)

- First visit: Home opens on a playable board (`src/ui/demo.js`): the visitor plays the first three moves of the Italian lesson, then "Keep going" opens the full lesson. Next to it are one headline, one line of text and two buttons. Below sit four signposts (Learn, Train, My games, Explorer).
- Returning players see one Continue card with a big board, a card for today (goal ring, streak, due lines, one button) and their other openings.
- Catalog: three shelves (Play as White, Black against 1.e4, Black against 1.d4) with "See all". A card is the board, the name, a flag if it has traps, and three bars for the level. The summary is only in the tooltip and on the course page. There is no separate Openings page (`#openings` shows Home).
- Search lives in the top bar only and filters while typing. Never add a second search box to Home.
- Course page: board left (line name, previous/next line, moves, note), one panel right (title, star for My repertoire, one primary action, plan, key ideas, numbered lines that open in place).
- Learn and Train sit side by side on the course page. Train opens a picker: rows get check boxes (learned lines pre-selected) and a sticky "Train N lines in random order" button starts a drill of each chosen line from memory. Spar (opponent picks the line) sits next to it.
- The end of every line shows "What's next": the line's plan as points, with arrows on the board for the moves it names (green: aim for, red: watch for). Clicking a move chip shows that arrow alone. Then Train it, Next line and Play on vs computer.
- On phones the catalog is two cards per row and the hero buttons stack.
- My games, first visit: one big username box (a Chess.com profile link works too), a PGN drop zone (files can also be dropped anywhere on the page), sample games, and a picture of three game boards. With a username saved, the page loads the games straight away and shows skeleton boards while it fetches.
- My games, with games loaded: four large tab buttons, Report, Mistakes, Your moves and Games, then the filters (time control, result, colour, compare with). On phones the tabs stay under the top bar.
  - Report: a one-sentence verdict with the main action, a score card per colour, three mistakes to fix first, what later games show as fixed, results opening by opening, and courses that fit. While Stockfish checks the openings, a slim progress panel sits above and results fill in.
  - Mistakes: cards with a board (red arrow for the move played, green for the better one), a severity tag, one sentence on why it is bad, one on the better move, and a Practise button.
  - Your moves: the player's own opening tree on a playable board. Frequency is a word (always, often, sometimes, rarely), never a count.
  - Games: every game as a board with a result badge. A game opens beside a graph of how it went; the move that mattered is one button away.
- Never print how many games, lines or courses there are. Percentages, bars and words such as "often" are fine.
- Trainer: Learn and Train are two big tiles at the top of the panel (green and blue when active), with Spar and Play vs computer below. An engine bar sits left of the board (built-in engine in a worker, `src/ui/evalbar.js`); after a wrong move the coach shows the engine score of that move against the course move.
- Repertoire builder (`src/views/onboard.js`): level (pawn, knight, queen tiles), then White, against 1.e4 and against 1.d4, best for the level first. It opens after the first finished line; the sign-up sheet comes after the second.
- Achievements (`src/core/achievements.js`) are worked out from progress and shown on Train; new ones and new Chess.com games show as toasts (`src/ui/toast.js`).
- My games: a mistake only counts once the player has played two moves of a course; before that the game is "an opening your courses do not cover yet". Mistakes are judged against the course the game was following.
- The sidebar is a flat, darker rail: four areas, then Go Pro, the account row and Sign up. Streak and goal live in the top bar only; do not repeat them.
- Boards must fit the screen without scrolling: size them with `min(100%, calc(100vh - N))`.
- "Connect with Chess.com" uses a plain pawn mark, not Chess.com's logo. Their logo is their trademark: only use it with their brand assets and permission, and put the file in `assets/`.
