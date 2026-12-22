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

## Writing new lines fast

To make a published line longer, use `@extend line-id` instead of `@line`: write only the moves after its current end, plus a new `@plan`. A trap line gets `@trap set 11 2` (the full format is in the header of `scripts/add-lines.mjs`).

Write lines as plain text in a scratch file (for example `content/drafts/italian.txt`, not committed) and add them with `npm run add-lines -- <file>` (dry run) and then `--write`:

```
@course italian
@line giuoco-4-qe7 | Giuoco Piano: 4...Qe7 | Sidelines | One-sentence idea.
@plan What to aim for after the last move (shown when the line ends).
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Qe7 {Opponent note.} d3 {Why we play this.} [=O-O]
```

- `{...}` after a move is its note. Moves the course already explains need none: the first note on a position wins, and the tool drops duplicates.
- `[=O-O,Nbd2]` after a student move lists other good moves. The trainer accepts them without counting a slip, says the course plays something else, and the game analysis does not count them as mistakes.
- `[!Ng5: why it fails | Qxg5 Nxf7]` after a student move adds a common mistake with its refutation (`Ng5?!:` marks it dubious).
- The tool refuses a line that is illegal, gives a second answer to a position the course already answers, duplicates another line, or ends on the opponent's move. It lists student moves still without a note.

Every student move needs a note, one to three sentences on why it is played. `npm run stats` shows the count per course; it should stay at zero.

### The plan ("What's next")

Every line needs a `plan`: two or three sentences on what to aim for after the last move. The trainer and the course page show it as points when the line ends, and draw the moves it names as arrows (green for the student's ideas, red for one opponent idea to watch for). A move becomes an arrow only when it is legal in the final position, so the arrows are always real moves. To be read as a move it must be written as one:

- piece moves and captures: `Nf5`, `Rfe1`, `Bxf4`, `O-O`, `...Qb6` (Black's moves take the dots);
- pawn levers with the start square: `d3–d4`, `b2–b4`;
- a bare pawn move such as `d4` only after *play, push, with, then, and, or*, a comma, and not before *square, outpost, pawn, file*.

So write "the d5 outpost" for a square and "then d4" or "d3–d4" for a move. `npm run add-plans -- file.txt` sets plans from `line-id | plan` rows and prints the arrows each one draws; reword a plan when an arrow is wrong. A capture written with `x` must really capture.

### Line order

Lines are shown in file order, and `npm run check` keeps that order: Main lines first, then named chapters (for example Anti-Sicilians), then Sidelines, then Traps. `npm run order-lines` fixes it after adding lines. Ids never change, so progress is safe.

## Engine-reviewed choices

When the engine check flags a move that is right anyway (a sacrifice, or a practical choice over a messier engine line), record why on the line, so the next reviewer does not "fix" it:

```json
"reviewed": { "Nxf7": "The Fried Liver sacrifice: the attack is the point, as established theory." }
```

## Traps

A trap is a line with a `trap` field. Put it in the `Traps` chapter.

```json
"trap": { "type": "set", "at": 11, "gain": 1 }
```

- `type: "set"`: the opponent falls into the student's trap. `at` is the index (in `moves`) of the opponent's blunder.
- `type: "avoid"`: the opponent sets a trap and the student sidesteps it. `at` is the index of the trap-setting move. Put the tempting wrong move in `mistakes` on the student's move, with the full refutation in `punish`.
- `gain`: the material lead (pawn = 1, piece = 3, rook = 5, queen = 9) the student has at the end of the line, after the opponent's best forcing replies. Default 2. Leave it out when the line ends in mate.

The validator proves every trap. It plays out the forcing captures from the final position with a short search (`src/core/verify.js`). If the opponent can win the material back, or the line does not end in mate when it claims to, validation fails. This check found two real errors in older content (the Philidor and Damiano lines), so do not work around it: if a trap fails, the line is wrong.

The app shows traps in the course's Traps tab and on the Train page. In the trainer, the blunder is flagged on the board and the student is asked to punish it.

## Reviewing content

`npm run audit` prints two lists for a reviewer:

1. Student moves after which the opponent can win material by force. Intended sacrifices (Fried Liver, gambits, the queen offer in Légal's mate) show up here; anything else is a bug.
2. Every common-mistake refutation and the material it wins. A "mistake" whose refutation wins nothing should probably be "dubious", and vice versa.

The search is short and material-only. It proves concrete tactics, not positional judgements, so main lines still need the engine check in the ROADMAP.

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
