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

## Copy

- Sentence case everywhere, including buttons ("Start review", not "Start Review").
- Plain verbs: Learn, Drill, Spar, Review, Analyse. British spelling in course content and UI ("Defence", "centre"), matching the existing content.
- No emoji, no exclamation marks, no hype words, no fake numbers. If something is a prototype or sample data, say so once, in small text, next to it.
- Explain mistakes without blame: "Natural, but it drops the b7-pawn."

## Accessibility

- Visible focus ring on every control (`:focus-visible`).
- Targets at least 32px; primary controls 40px.
- Colour is never the only signal: mistakes also say "Mistake" in text, correct moves say "Correct".
- Respect `prefers-reduced-motion` (tokens.css turns transitions off).

## Screens (v0.4)

- Home is the catalog: a one-line header, a "Continue" strip once the user has started, filter chips and the opening cards, most popular first. There is no separate Openings page (`#openings` shows Home).
- Course page: board left (line name, previous/next line, moves, note), one panel right (title, star for My repertoire, one primary action, plan, key ideas, numbered lines that open in place).
- Boards must fit the screen without scrolling: size them with `min(100%, calc(100vh - N))`.
- "Connect with Chess.com" uses a plain pawn mark, not Chess.com's logo. Their logo is their trademark: only use it with their brand assets and permission, and put the file in `assets/`.
