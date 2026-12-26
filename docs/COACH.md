# The coach

Dart, a chess knight with his cap on backwards, reads a player's last games, says where they lose points and sets a short plan for each day. He is on Home, speaks in every lesson and has his own pages (`#coach`).

## What he may say

Everything he says comes from the games and the engine.

- **No predictions.** No "you play like 873", no promised rating, no curve into the future. The rating line on Home is the player's real rating over the games he read; the goal is what the player picked.
- **The yardstick is the opponent.** Both players of a game are rated about the same, so he counts both sides of the same games. What a player loses more of than the people they meet is worth training.
- **Only checked positions.** Before anyone is asked to learn from a position it is searched again, deeper, and once more without its best move. A position is only used as a drill when nothing else is nearly as good (`only`).
- **A reason, or none.** Every example says what falls, what the reply is after ("Now Ra5 attacks your knight on c5") and what the better move wins, attacks or saves. `core/point.js` only claims what a search of captures can prove: a defended piece is not "attacked", and a piece that can be taken itself attacks nothing. When the board does not show it, the engine is asked for the next threat and for the capture that looks strong but fails ("If exf4, then Qe1#"). When there is still nothing, he says how the player stands and leaves it at that.
- He asks what the player thinks holds them back, and answers it from the games. He is not called an AI, and no email address is needed to see the report.

## How he counts

A game is worth one point. `chance(cp)` turns an engine score into the part of the point a player can expect, on the curve Lichess uses. A move that takes it from 0.6 to 0.4 costs 0.2. Slips (0.05), mistakes (0.1) and blunders (0.15) are Lichess's sizes as well. Each costly move is in one area:

| Area | Shown as | What it is |
| --- | --- | --- |
| `opening` | Openings | The first twelve moves |
| `clock` | The clock | Made with under a tenth of the time left; a loss on time counts what the position was still worth |
| `gift` | Missed chances | The opponent had just gone wrong, and this lets them off |
| `ahead` | Winning positions | A won position (0.8 and up) that is no longer won |
| `blunder` | Blunders | Any other big mistake |
| `quiet` | Quiet positions | A small slip with nothing special going on |

Moves in positions that were already lost, or that stay won, change nothing and are left out. The area that costs most compared with the opponents comes first; when the second is close behind (`level`), he names both, because twenty games do not settle a small gap. Without clock times in the games there is no clock area.

## Where things are

| File | Job |
| --- | --- |
| `src/core/coach.js` | Reading, areas, the report, examples, goals, the daily plan. Pure; the engine is passed in |
| `src/core/point.js` | The reason behind a move: what it wins, attacks, stops or saves, and what a reply is after |
| `src/core/cues.js` | Finds the squares and moves a sentence talks about, so the board can show them |
| `src/ui/reading.js` | Finds the player, fetches the games, reads them in the background, saves the report (`store.coach`) |
| `src/ui/today.js` | Today's tasks and how each one starts |
| `src/ui/dart.js` | The drawing: all of him (`dart`), his face (`dartFace`), and his moods `hi`, `look` and `glad` (`feel` changes them) |
| `src/ui/coach.js` | His speech bubble, start box, his words for each area (`AREA`) and for a pair of moves (`aboutMove`), and the board that follows them (`exampleMoves`, `bindExample`) |
| `src/views/coach.js` | The pages: questions, reading, report |
| `src/styles/coach.css` | All of the above |

He fetches 50 games of one time control and reads the newest 20 move by move, at depth 12 or 0.15 s a move. Of the others he only scores the position after twelve moves, so the openings page rests on all of them; he says something about an opening from three games on. On a slow device he stops after 90 seconds, but not before eight games. Five games is the least he works with.

A task is ticked by doing it: `views/session.js` calls `store.logDone('fix' | 'learn' | 'review' | 'win')`. In a lesson on one of the player's positions their old move is a known mistake with its reason, and the end card repeats why the better move is good.

Fields the deeper check adds to an example (`confirm`): `only` (no other move is nearly as good), `line` (what to play), `next` and `goal` (what the reply and the better move threaten), `trick` and `bait` (a capture that fails, and the answer to it).

## The sample

`content/samples/coach-games.pgn` holds twenty made-up games of a made-up player: two weakened engines played them, one of them weaker in the opening and when winning. `coach-scores.json` holds a Stockfish score for every position (`evals`, by position id) and the deeper searches of the examples (`deep`, by position, and by position plus the move left out), so the demo needs no engine. The pages say that the games are made up. A sample report is never saved.

If you change a move, the scores after it are wrong. `tests/coach.test.mjs` fails when a position has no score. To score the games again, run `readGames`, `examples` and `confirm` from `core/coach.js` over them in the browser with `core/stockfish.js`, and write the results in the same shape.
