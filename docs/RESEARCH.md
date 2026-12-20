# Competitor notes (December 2026)

Short notes to guide product decisions. Paraphrased from the competitors' public pages.

## ChessReps (chessreps.com)

- Learn-by-playing trainer with titled-author courses, several practice modes (learn, practice with spaced repetition, drills, time trials, puzzles, arena) and a web, iOS and Android app.
- Lines are chosen by coverage of Lichess club-level replies: any reply above a small popularity threshold counts as a gap to fill. This optimises for frequency, not for correctness or teaching value.
- Pricing seen: about $35/year on the web, higher in the iOS app.
- Weaknesses we target: jokey or inconsistent course copy, duplicated courses with different authors, mixed spellings, unfinished-looking pages (FAQ without answers), no game import tied to your repertoire.

## Chessigma (chessigma.com)

- Free game review with Stockfish running in the browser, puzzles, an opening trainer and an AI coach subscription.
- Opening trainer: a grid of about 28 courses labelled by side, with style tags (positional, tactical, aggressive, easy), "learned" counters, filters and a sort control, plus community courses. The first lines of each course are free.
- App layout with a left sidebar. This is the reference for our navigation.

## Chessbook (chessbook.com)

- Repertoire builder with spaced repetition and Lichess statistics by rating.
- Imports Chess.com and Lichess games and quizzes you on where you left your repertoire. A reviewer wanted counts of repeated mistakes, which we show.

## What ChessBoost does differently

1. Explanations on every move and concrete, replayable refutations for common mistakes.
2. A tree model: transpositions merge, and Spar mixes chosen lines like a real opponent would.
3. Game analysis tied to the repertoire, grouped by repeated mistake, with one-click drills from those positions.
4. Consistent, plain, professional copy and a single design system.
