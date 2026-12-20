# Design system

The look: calm, dense where it helps, generous where it matters. Neutral charcoal and off-white surfaces, one blue accent, the board as the hero. The interface should feel like a tool made by people who play chess, not a landing page.

## Tokens

All colours, radii and fonts are CSS custom properties in `src/styles/tokens.css`. Every colour has a light and a dark value through `light-dark()`, and the app follows the system theme.

| Token | Use |
| --- | --- |
| `--bg`, `--panel`, `--panel-2`, `--hover` | Page, cards, inset areas, hover |
| `--line`, `--line-2` | Hairlines and control borders |
| `--text`, `--muted`, `--faint` | Primary, secondary and tertiary text |
| `--accent` (#4a7dff) | Primary actions, focus, the current item. One accent only. |
| `--good`, `--bad`, `--warn` and their `-soft` versions | Correct move, mistake, dubious move or due |
| `--pro` | The Pro crown and upsells, nowhere else |
| `--sq-l`, `--sq-d` | Board squares, set by `[data-board]` themes |

Radius: 12px for cards, 8px for controls. Shadows only on overlays (modal sheet, dragged piece).

## Type

- Geist for UI, Geist Mono for chess notation (move lists, moves inside sentences).
- Sizes: page title 28–36px/600, section 20px/600, card title 16–18px/600, body 15px, small 13px. Never below 11px.
- Tight letter-spacing on headings (`-0.02em`), normal on body.

## Components

Buttons (`.btn`, `.btn.primary`, `.btn.sm`), segmented controls (`.seg`), chips (`.chip`), tags (`.tag`), side badges (`.side-badge`), status pills (`.status.new|learning|strong|due`), meters (`.meter`), cards (`.card`), the coach card (`.coach.good|bad|warn`), KPI tiles (`.kpi`). Reuse them; do not restyle them per page.

## Layout

- Desktop: 236px sidebar and a content column up to 1180px. Session view: board on the left, a 360px panel on the right.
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
