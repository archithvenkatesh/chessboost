# Design system

The look: near-black surfaces, one cobalt accent with dart yellow for Pro and rewards, wide heavy headings, chunky tactile controls and big boards. References: Chessigma (raised buttons, geometric display type, dark UI) and ChessReps (large board on every course card, most popular first). Short copy; the board does the talking.

## Tokens

All colours, radii and fonts are CSS custom properties in `src/styles/tokens.css`. Dark is the default; `[data-theme=light]` and `[data-theme=green]` ("Classic green", the colours from before the rename) on `<html>` switch (Preferences > Theme, stored in `settings.theme`). Choosing Classic green also moves a Blue board to Jade, and back.

| Token | Use |
| --- | --- |
| `--bg`, `--panel`, `--panel-2`, `--hover` | Page, cards, inset areas, hover |
| `--line`, `--line-2` | Hairlines and control borders |
| `--text`, `--muted`, `--faint` | Primary, secondary and tertiary text |
| `--accent` (#2f63f5), `--accent-edge`, `--accent-ink` | Primary actions, focus, the current item. One accent only. `-edge` is the 3px bottom border of raised controls, `-ink` the text on accent. As text or a line icon use `--accent-text`, which is readable on every surface. |
| `--tile-l`, `--tile-d` | Small board squares behind piece pictures |
| `--raise`, `--raise-edge` | Raised controls (nav items, buttons, tiles) and their bottom edge |
| `--good`, `--bad`, `--warn` and their `-soft` versions | Correct move, mistake, dubious move or due |
| `--pro` | The Pro crown and upsells, nowhere else |
| `--say`, `--say-ink`, `--say-edge` and the other `--say-*` | The coach's speech bubble: light on the dark themes, dark on the light one, so he is heard. Inside a bubble in a lesson the normal tokens are set to these, so buttons and tags follow |
| `--cue`, `--cue-line` | Words the coach points out, in the colour of the hint arrows |
| `--coat-0` to `--coat-4` | Dart's coat, from the lightest fold to the deepest |
| `--sq-l`, `--sq-d` | Board squares, set by `[data-board]` themes: blue (default), green (jade), walnut, steel, slate |

Radius: 16–20px for cards, 11px for controls. Controls are tactile: a 3px darker bottom border that collapses on press (`translateY(2px)`); on the sidebar tiles it is 5px. Shadows only on overlays, the hero board and boards in play.

## Logo

`src/ui/logo.js`: a cobalt rounded square with a white knight whose mane is a folded paper dart in yellow and pale blue. Wordmark: "ChessDart" in Archivo Wide 700. `assets/icon.svg` is the same drawing and is the favicon; `icon-maskable.svg` is the full-bleed version. Do not redraw it per page; import `logo()` or `brand()`. Keep the three colours: `#2458f5`, `#ffc933`, `#a9c1ff`.

## Type

- Archivo at 112% width (`--display`) for headings and numbers, Archivo at normal width (`--font`) for UI and body, JetBrains Mono (`--mono`) for chess notation. The files are in `assets/fonts`; nothing loads from another site.
- Sizes: hero 36–58px/800, page title 30–42px/800, section 21px/700, card title 21px/700, body 15px/500, small 13px. Never below 11px.
- Tight letter-spacing on display type (`-0.03em` to `-0.04em`), normal on body. Labels are bold (700–800), never uppercase, and there are no small captions above headings.

## Components

Buttons (`.btn`, `.btn.primary`, `.btn.sm`, `.btn.lg`), course cards (`.ocard`: big board left, rank, title, moves, 2-line summary, `.segs` line-status bar, CTA), start tiles (`.start`), segmented controls (`.seg`), chips (`.chip`), tags (`.tag`), side badges (`.side-badge`), status pills (`.status.new|learning|strong|due`), meters (`.meter`), cards (`.card`), the coach card (`.coach.good|bad|warn`), KPI tiles (`.kpi`). Reuse them; do not restyle them per page.

Form controls: never use a native `<select>`. Use `dropdown()` / `bindDropdown()` from `src/ui/controls.js` (keyboard and screen-reader ready). Checkboxes get `class="check"`, on/off settings `class="switch" role="switch"`. Training choices are shown as numbered steps (`.steps`, `.stepc`) with the recommended one marked "Next step".

## Layout

- Desktop: 248px sidebar and a content column up to 1200px. Course page: content left, sticky preview board right. Session view: board on the left, a 380px panel on the right.
- Openings are always ordered by `popularity` (1 = most played) unless the user sorts otherwise.
- Under 900px: top bar, bottom tab bar, single column. The board stays as large as the viewport allows.
- Every page leads with its title and one line of context. One primary action per card.

## Pictures before words

- Each area has one pictogram (`glyph()` in `src/ui/glyphs.js`), used in the sidebar, the tab bar and Home; Pro, the streak and the areas of the coach's report have one too. They are inline SVG, folded from paper like the knight in the logo: flat facets in blue, light blue and yellow. Red is only for the blunder sign and Dart's whistle. These are the only multi-coloured icons.
- Level is `levelBars()`, a line's status is `statusIcon()`. Both carry the word in the tooltip and for screen readers. Do not add text pills for them.
- Dart, the coach, is the knight of the logo with a cap and a whistle, folded from the same paper (`src/ui/dart.js`): `dart()` is all of him, `dartFace()` his face where there is little room. He has three moods: `hi`, `look` (through his magnifying glass, while he reads or when something went wrong) and `glad`. His coat follows the theme (`--coat-*`), so he stands out on white pages too. Do not add other characters. What he may say is in `docs/COACH.md`.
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

Our own: cool near-black surfaces (`--bg #181b21`, `--panel #21252d`), a cobalt accent (`#2f63f5`, edge `#1a3fae`, white text) and dart yellow (`#ffc933`) for Pro and rewards. Green and red only ever mean right and wrong. Flat panels: no glows or gradients behind cards. No Chess.com green (`#81b64c`). Theme overrides live in `tokens.css`.

## Filters

- Page filters (`.ftabs`: Home, Explorer) are large text tabs on one line with a thick underline under the current one. No pills.
- Smaller sets of choices (`.fchips`, the time controls in My games) sit together in one frame, and the current one is filled.

## Board

- Highlights: soft amber on the last move (`--hl-last`) and the selected piece (`--hl-sel`), light grey dots for legal moves and a grey ring on capturable pieces (`--hl-dot`). Never use the accent or anything dark for these: on a light square it reads as a hole in the board.
- Dragging: the piece jumps under the pointer on press (larger on touch, so the finger does not hide it), follows it without delay and stays where it is dropped. It never flies back and slides again; only a move that is not allowed glides back. Clicked and opponent moves slide in 0.18 s, and a captured piece stays until the other one arrives. A small check or cross on the square marks a right or wrong move. Clicking the selected piece again puts it down.
- Pieces: "Classic" is cburnett (the Wikipedia and Lichess set, inlined), plus Shaded (Celtic), Paper (Papercut) and Ornate (Fantasy), loaded from `assets/pieces/` when chosen. Credits and licences are in `assets/pieces/README.md`; only add sets that allow commercial use, then run `node scripts/build-pieces.mjs`.
- Boards: Blue (default; hint arrows are orange on it), Jade (stored as `green`), Walnut, Steel, Slate. Preferences shows a live board to try them on.

## Screens (v0.6)

- Home, first visit: what the app is, one main button, and a board to play on at once (`src/ui/demo.js`): the visitor plays the first three moves of the Italian lesson while Dart says why, then "Keep going" opens the full lesson. Under the button is the coach with his start box; its button turns blue once there is a name, so the page has one main button at a time. The hero follows its own width (`@container`), because the sidebar can be folded. Below sit five signposts.
- Home, returning without a report: the coach's speech bubble is the headline, with his start box under it, and a small "Carry on" card beside him (next line, lines due). A course is never the headline of Home.
- Home with a report: today's work, two to four raised rows that tick themselves, and one main button that starts the next one. Beside it the rating now, the goal and the real rating over the games he read.
- Coach (`src/views/coach.js`): is this you, three questions with raised answers, then the games go by on a board while a small graph per game fills in. He is already reading during the questions. The report has three pages: points lost (the areas on the left, the open one on the right with a position from a real game), openings, and the first thing to fix, which leads into a lesson. An example is a board and two raised rows, the move played and the better one; pressing a row shows it on the board with the reply and the squares the sentence names. One question per page, Back always there, and on phones no app bars, as in a lesson. No sign-up on the way.
- Catalog: three shelves (Play as White, Black against 1.e4, Black against 1.d4) with "See all". A card is the board, the name, a flag if it has traps, and three bars for the level. The summary is only in the tooltip and on the course page. There is no separate Openings page (`#openings` shows Home).
- Search lives in the top bar only and filters while typing. Never add a second search box to Home.
- Course page: board left (line name, previous/next line, moves, note), one panel right (title, star for My repertoire, one primary action, plan, key ideas, numbered lines that open in place).
- Course page: one large card with the next step (Start, Continue or Review), then two tabs. Learn is the path of lines: a tick when learned, a ring on the next one, up to three stars, and one main button on the open row. Practise lists only learned lines with check boxes, for a drill in random order or Spar. Under the board, first, back, forward and last step through the moves, as do the arrow keys. On phones the next step comes before the board.
- The end of every line is a reward card: stars, points, best run, daily goal, and one large button for the next step. After Learn that is always "Play it from memory"; after a clean run, the next line; after slips, "Try again". Other choices are small. "What's next" follows: the line's plan with arrows on the board (green: aim for, red: watch for). No offer or sign-up sheet may cover this card; they wait for Home (`ctx.offer`).
- On phones the catalog is two cards per row and the hero buttons stack.
- My games, first visit: one big username box (a Chess.com profile link works too), a PGN drop zone (files can also be dropped anywhere on the page), sample games, and a picture of three game boards. With a username saved, the page loads the games straight away and shows skeleton boards while it fetches.
- My games, with games loaded: four large tab buttons, Report, Mistakes, Your moves and Games, then the filters (time control, result, colour, compare with). On phones the tabs stay under the top bar.
  - Report: a one-sentence verdict with the main action, a score card per colour, three mistakes to fix first, what later games show as fixed, results opening by opening, and courses that fit. While Stockfish checks the openings, a slim progress panel sits above and results fill in.
  - Mistakes: cards with a board (red arrow for the move played, green for the better one), a severity tag, one sentence on why it is bad, one on the better move, and a Practise button.
  - Your moves: the player's own opening tree on a playable board. Frequency is a word (always, often, sometimes, rarely), never a count.
  - Games: every game as a board with a result badge. A game opens beside a graph of how it went; the move that mattered is one button away.
- Never print how many games, lines or courses there are. Percentages, bars and words such as "often" are fine. The coach is the exception: what he counts in the player's own games is the finding itself ("you had 13 won positions and won 8").
- Trainer: a close button and progress bar, the line picker, then the two steps, 1 Learn and 2 From memory. Dart says everything, in a speech bubble under his face. In Learn he explains a move before it is played: what the opponent just did, then "Now 4.Ng5" and why. Squares and moves he names are marked in the text and ringed on the board (`core/cues.js`); only the move to play has an arrow. On phones what the opponent did comes last, so the move to play is always in view. Back and forward buttons, the left and right arrow keys and the move list look back through the line without losing the position (`browse` in `views/session.js`). On phones the lesson hides the app bars and keeps the controls at the bottom. An engine bar sits left of the board (`src/ui/evalbar.js`); after a wrong move the coach shows the engine score of that move against the course move. Any wrong move gets a sentence on what it loses or misses (`src/core/why.js`), with "Show why on the board" when there is something to play out. When nothing is certain it says so rather than guess. A move that another course for the same side plays is not an error: the coach names that course and links to it.
- Rewards (`src/core/xp.js`): points per finished line (most for a clean run from memory), a daily goal in points, levels with a piece as rank (Pawn to King), three stars per line (learned, remembered, strong), a counter for correct moves in a row, short sounds and confetti (`src/ui/confetti.js`, off with reduced motion). Points are never taken away. Keep the words plain: no exclamation marks, no emoji.
- Repertoire builder (`src/views/onboard.js`): level (pawn, knight, queen tiles), then White, against 1.e4 and against 1.d4, best for the level first. It opens on Home after the first finished line; the sign-up sheet comes later, also on Home.
- Achievements (`src/core/achievements.js`) are worked out from progress and shown on Train; new ones and new Chess.com games show as toasts (`src/ui/toast.js`).
- My games: a mistake only counts once the player has played two moves of a course; before that the game is "an opening your courses do not cover yet". Mistakes are judged against the course the game was following.
- The sidebar is a column of raised tiles (`.tile` in `pro-ui.css`), each with a folded-paper pictogram: Learn, Coach, My games, Train, Leaderboard and Explorer (the tab bar on phones has room for five, so there the Explorer is in the profile menu, the search and at the end of Home); at the bottom Go Pro, the week, Sign up and the account row with the dark/light button, which comes back to the dark theme it left (Dark or Classic green, `setTheme()` in `core/store.js`). The tile you are on is sunk, with an accent outline and a thick accent edge. Go Pro carries a "Free now" tag while `BILLING.on` is false, because that is true; no invented discounts, visitor counts or seasonal items. The week shows the streak and a box per day, Monday to Sunday. On desktop the streak lives there only, and the goal in the top bar only; phones have no sidebar, so there the streak stays in the top bar. The arrows beside the logo fold the sidebar to square tiles, 72px wide (`settings.rail`), which gives the board more room; the label of a tile then shows beside it on hover and keyboard focus. It slides between the two in 0.28 s, and the page moves along: open and folded share one layout, so give anything new in the sidebar a size or offset for both states rather than `display: none`. On short windows the day boxes are left out and the tiles get lower.
- Boards must fit the screen without scrolling: size them with `min(100%, calc(100vh - N))`, where N covers everything above the board plus 16px below it (108px in a lesson).
- Logos of Chess.com, Lichess and other services (`SERVICES` in `src/ui/logo.js`) only mark the buttons that lead to them, always with the name in the text, the tooltip or the hint beside them.

## Nothing moves on its own

The page must hold still while someone types or plays. Rules, checked in part by `tests/e2e/smoke.py`:

- Room for the scrollbar is always kept (`scrollbar-gutter: stable`).
- Text that changes with every move has its room reserved: the panel around the speech bubble and the move list in a lesson have a fixed height and scroll inside, while the bubble itself fits its text; on the course page all notes of a line share one grid cell as tall as the longest.
- Search results open in a list over the page. Typing never changes the page underneath.
- Errors, late buttons (Google) and similar have their space reserved.
- The one page that plays by itself is the coach reading: that is what it shows. It ends with a button, never with a jump to the next page, and with reduced motion the board only stops at the moves he talks about.
- New pages fade in; content never slides, and a redraw does not replay an entrance. The one exception is the sidebar, when someone presses its button.
- Text boxes are at least 16px on phones, or iPhones zoom the page. Do not focus a text box by itself on touch screens.
- Heights on phones use `svh`, so the board does not resize when the browser bar hides.

## Loading

- `index.html` holds the outline of three pages (home, a board page, a list page). A small script picks one from the address, so the first paint already has the shape of the page. The menu is drawn before the openings arrive and works at once.
- Inside the app, `src/ui/skeleton.js` draws the same outlines. Never show a lone "Loading" text.
- After seven seconds the page says the connection is slow. When a file fails, the page says so and offers Try again.
- The deploy joins all courses into one file and preloads every module (`scripts/build-site.mjs`). `npm start` does the same.
- Opening codes (ECO, such as B20) are not shown. Searching by code still works in the Explorer.
- Opening names use British spelling everywhere; their addresses keep the original spelling.

## Leaderboard

- Weekly leagues, Bronze to Diamond (`leagueBadge()` in `src/ui/glyphs.js`). The best three (or the top fifth) move up, the last fifth of a league moves down. The coloured lines in the list show where that happens.
- A league always has 15 places. Practice bots fill the empty ones and leave as people join. **A bot always carries the "Bot" tag** and the note under the list; never show an invented player as a person, and never invent posts, reviews or visitor numbers.
- Points are the week's XP (`src/core/xp.js`). The rules live in `supabase/setup.sql`; `src/core/board.js` only reads and saves. Changing the SQL file does nothing until it is run in the database.
- Joining is a choice. Only the chosen name, league, points, level, streak and posted achievements are public. Posts are known achievements, never free text.
- "This week" on Home (`src/ui/league.js`) shows the race and the opening of the week, the same one for everybody.
- Sharing (`src/ui/share.js`) draws a picture in the browser. Logos of other services only mark the buttons that lead there.
- Chess.com and Lichess stand side by side wherever a player connects (`src/ui/sitepick.js`); one is connected at a time (`src/core/sites.js`).
