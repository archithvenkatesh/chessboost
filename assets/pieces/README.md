# Piece sets

| Folder | Shown as | Author | Licence | Source |
| --- | --- | --- | --- | --- |
| `cburnett/` | Classic (default, inlined in `src/ui/pieces.js`) | Colin M.L. Burnett | Multi-licensed on Wikimedia Commons (GFDL, CC BY-SA 3.0, BSD, GPL); used here under the BSD licence | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces), copies from [lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/piece/cburnett) |
| `celtic/` | Shaded | Maurizio Monge | MIT | [maurimo/chess-art](https://github.com/maurimo/chess-art), copies from lichess-org/lila |
| `fantasy/` | Ornate | Maurizio Monge | MIT | [maurimo/chess-art](https://github.com/maurimo/chess-art), copies from lichess-org/lila |
| `papercut/` | Paper | Nikolay Anzarov | CC BY 4.0 | copies from lichess-org/lila |

MIT notice for Celtic and Fantasy: Copyright (c) Maurizio Monge. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in the Software without restriction, subject to including this notice; the software is provided "as is", without warranty of any kind.

After changing a set, run `node scripts/build-pieces.mjs` to regenerate `src/ui/pieces.js`.
Only add sets whose licence allows commercial use (no "non-commercial" or "personal use only" sets).
