/* Tactics helpers shared by the build script (Node) and the site (browser).
   Cheap, explainable checks used to say WHY a move is wrong:
   - allows mate in one
   - leaves a piece en prise (2-ply exchange check with legal moves, so pins are respected)
   - misses free material that the book move wins */
(function (root) {
  const ChessCtor = typeof module !== 'undefined' && module.exports ? require('chess.js').Chess : root.Chess;
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

  function mateInOne(fen) {
    const ch = new ChessCtor(fen);
    for (const m of ch.moves({ verbose: true })) {
      ch.move(m);
      const mate = ch.in_checkmate();
      ch.undo();
      if (mate) return m.san;
    }
    return null;
  }

  // Pieces of `color` that the side to move can win right now (2-ply).
  function enPrise(fen, color) {
    const ch = new ChessCtor(fen);
    if (ch.turn() === color) return [];
    const caps = ch.moves({ verbose: true }).filter(m => m.captured && !m.flags.includes('e'));
    const bySq = {};
    for (const m of caps) {
      const target = ch.get(m.to);
      if (!target || target.color !== color) continue;
      if (!bySq[m.to] || VAL[m.piece] < VAL[bySq[m.to].piece]) bySq[m.to] = m;
    }
    const out = [];
    for (const sq in bySq) {
      const m = bySq[sq];
      const victim = ch.get(sq);
      ch.move(m);
      const recap = ch.moves({ verbose: true }).some(r => r.to === sq && r.captured);
      ch.undo();
      const loss = VAL[victim.type] - (recap ? VAL[m.piece] : 0);
      if (loss > 0) out.push({ sq, type: victim.type, by: m.san, loss });
    }
    return out.sort((a, b) => b.loss - a.loss);
  }

  // What a capture wins outright (victim value minus what we lose if they recapture).
  function captureGain(fen, san) {
    const ch = new ChessCtor(fen);
    const m = ch.move(san);
    if (!m || !m.captured) return 0;
    const recap = ch.moves({ verbose: true }).some(r => r.to === m.to && r.captured);
    return VAL[m.captured] - (recap ? VAL[m.piece] : 0);
  }

  function afterFen(fen, san) {
    const ch = new ChessCtor(fen);
    return ch.move(san) ? ch.fen() : null;
  }

  // Reasons a move is a mistake, best first. bookSan is optional (compare against the book move).
  function mistakeReasons(fenBefore, san, bookSan) {
    const color = fenBefore.split(' ')[1];
    const ch0 = new ChessCtor(fenBefore);
    const mv = ch0.move(san);
    if (!mv) return [];
    const after = ch0.fen();
    const out = [];
    const mate = mateInOne(after);
    if (mate) out.push({ kind: 'mate', text: `it allows ${mate} — checkmate`, reply: mate });
    const bookAfter = bookSan ? afterFen(fenBefore, bookSan) : null;
    const bookHang = bookAfter ? enPrise(bookAfter, color) : [];
    for (const h of enPrise(after, color)) {
      if (bookHang.some(b => b.sq === h.sq && b.type === h.type)) continue;
      const moved = h.sq === mv.to;
      // a capture that gets recaptured is a trade, not a blunder
      const net = moved && mv.captured ? h.loss - VAL[mv.captured] : h.loss;
      if (net <= 0) continue;
      out.push({ kind: 'hang', text: `${moved ? 'it puts' : 'it leaves'} your ${NAME[h.type]} on ${h.sq} ${h.loss >= VAL[h.type] ? 'hanging' : 'en prise'} — ${h.by} wins material`, reply: h.by });
    }
    if (bookSan && !mate) {
      const g = captureGain(fenBefore, bookSan);
      const mine = captureGain(fenBefore, san);
      if (g > 0 && mine < g) {
        const ch = new ChessCtor(fenBefore); const m = ch.move(bookSan);
        out.push({ kind: 'missed', text: `it misses ${bookSan}, which wins a ${NAME[m.captured]} for free` });
      }
    }
    return out;
  }

  const api = { mateInOne, enPrise, captureGain, mistakeReasons, VAL, NAME };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Tactics = api;
})(typeof window !== 'undefined' ? window : globalThis);
