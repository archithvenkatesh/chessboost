# Content guide

How to add or change openings, lines, explanations and common mistakes. The validator (`npm run validate`) enforces the mechanical rules; this guide covers the rest.

## Files

- `content/index.json`: the order courses appear in.
- `content/openings/<id>.json`: one course. The full schema is `content/schema/opening.schema.json`.

A course looks like this:

```json
{
  "id": "italian",
  "name": "Italian Game",
  "side": "w",
  "eco": "C50–C55",
  "group": "e4",
  "family": "1.e4 e5",
  "level": "Beginner",
  "styles": ["Classical", "Attacking"],
  "popularity": 1,
  "intro": 5,
  "summary": "One sentence for cards.",
  "plan": "Two or three sentences on the overall plan.",
  "ideas": ["Three short bullet ideas."],
  "lines": [
    {
      "id": "giuoco-pianissimo-main-line",
      "name": "Giuoco Pianissimo: main line",
      "chapter": "Main lines",
      "free": true,
      "idea": "One sentence shown before the line starts.",
      "moves": [
        {"san":"e4","note":"Why the move is played."},
        {"san":"e5"},
        {"san":"c3","note":"...","mistakes":[{"san":"Ng5","kind":"dubious","why":"Concrete reason.","punish":["O-O","Nxf7","Rxf7"]}]}
      ]
    }
  ]
}
```

Field notes:

- `side` is the side the student plays. `group` decides where the course is filed: `e4`, `d4`, `other` for White; `vs-e4`, `vs-d4`, `vs-other` for Black.
- `intro` is how many plies of the first line define the opening; it drives the thumbnail and the "Starts with" column.
- Every line starts from the initial position and lists every move, both sides, in SAN.
- `free: true` on the main line or two. Everything else is Pro.

## How the tree works

Lines are merged into one position tree, keyed by position (not by move order), so transpositions are handled automatically. Consequences:

- **Write a note once**, on the first line in the file that reaches the position. Later lines reuse it. The validator warns if two lines give different notes for the same move from the same position.
- **One student move per position.** If a course gives two different moves for the student in the same position, validation fails.
- **Mistakes belong to positions too.** Put them on the student's repertoire move they replace, in the first line that reaches it.

## Writing explanations

A note says **why** the move is played. Aim for 1–3 sentences, roughly 80–300 characters.

- Lead with the concrete purpose: what it attacks, defends, prepares or prevents. Then, if useful, the longer-term idea.
- Name squares and pieces ("protects e4", "prepares d4", "the knight heads for g3").
- Explain the opponent's moves too, in one sentence, so the student understands the threat.
- Never write "this is the best move" without saying why. Never cite engines or evaluations you have not checked.
- Plain English, present tense, no exclamation marks, no hype.

Good: `Prepares d4, which would give White two pawns in the centre. It also opens a retreat to c2 for the bishop.`

Bad: `A great move! This is the main line and is very strong.`

Student moves without a note fall back to a plain factual description (`src/core/describe.js`), such as "Develops the knight to f3." That is a safety net, not a substitute. `npm run stats` lists how many student moves still rely on it per course; reducing that number is a standing ROADMAP task.

## Writing common mistakes

Add a mistake when a club player would **plausibly** play the move and it is **clearly worse**.

- `kind: "mistake"` for moves that lose material or the game, or leave a clearly worse position.
- `kind: "dubious"` for playable moves that are inferior or allow an easy equaliser. Be honest about which it is.
- `why`: the concrete reason, 1–3 sentences. Name the refutation in words.
- `punish`: the opponent's reply and a few follow-up moves that show the point, starting with the opponent. Keep it short: three to eight plies. The app replays it on the board.
- Do not add a mistake whose refutation you have not verified. A wrong refutation is worse than no mistake.

## Adding a line

1. Write it in compact notation and convert it:

   ```bash
   echo 'e4 {Takes the centre.} e5 [?Qh5: Too early: the queen gets chased. | Nc6] Nf3 Nc6' | npm run new-line
   ```

   Notes go in `{ }` after a move. Mistakes go in `[ ]` before the move they replace: `[?Move: why | punish moves]` or `[?!Move: ...]`.
2. Paste the output as the `moves` of a new line object. Give it a unique kebab-case `id`, a `name`, `chapter`, `free` and `idea`.
3. End the line on a move the student plays.
4. Run `npm run validate -- <opening-id>` and fix every error and warning in your line.
5. Check the moves against an engine (Stockfish depth 20+ or the Lichess analysis board) and, for main lines, a reference such as the Lichess opening explorer at master level.

## Adding a course

1. Create `content/openings/<id>.json` with every required field and at least one free line.
2. Add `<id>` to `content/index.json`.
3. Run `npm run check`.
4. Open the course in the app and play the free line once in Learn mode.

## Review checklist for content pull requests

- [ ] Every new move verified against an engine or a reputable source
- [ ] Notes explain why, in plain English, 1–3 sentences
- [ ] Mistakes are plausible for club players, clearly worse, and their refutations are verified
- [ ] Lines end on the student's move
- [ ] No published `id` renamed
- [ ] `npm run check` passes
