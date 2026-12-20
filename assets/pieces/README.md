# Piece sets

| Folder | Shown as | Author | Licence | Source |
| --- | --- | --- | --- | --- |
| `cburnett/` | Classic (default) | Colin M.L. Burnett | Multi-licensed on Wikimedia Commons (GFDL, CC BY-SA 3.0, BSD, GPL); used here under the BSD licence | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces), copies from [lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/piece/cburnett) |
| `chessnut/` | Modern | Alexis Luengas | Apache 2.0 | [LexLuengas/chessnut-pieces](https://github.com/LexLuengas/chessnut-pieces), copies from lichess-org/lila |

After changing a set, run `node scripts/build-pieces.mjs` to regenerate `src/ui/pieces.js`.
Only add sets whose licence allows commercial use (no "non-commercial" or "personal use only" sets).
