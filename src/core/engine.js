/**
 * ChessDart rules engine: legal move generation, SAN, FEN and PGN parsing.
 * Pure module with no DOM access, so it runs in the browser and in Node tests.
 *
 * Squares are integers 0..63 with a1 = 0, h1 = 7, a8 = 56.
 * Pieces are 'P','N','B','R','Q','K' for White and lower case for Black.
 * Verified with perft against the standard reference positions (see tests/engine.test.mjs).
 */
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = 'abcdefgh';
const sq = (f, r) => r * 8 + f;
const fileOf = s => s & 7, rankOf = s => s >> 3;
const name = s => FILES[fileOf(s)] + (rankOf(s) + 1);
const parseSq = t => sq(FILES.indexOf(t[0]), +t[1] - 1);
const isWhite = p => p && p === p.toUpperCase();
const colorOf = p => (p ? (isWhite(p) ? 'w' : 'b') : null);
const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

class Chess {
  constructor(fen) { this.load(fen || START); }

  load(fen) {
    const [pos, turn, cas, ep, half, full] = fen.trim().split(/\s+/);
    this.b = new Array(64).fill(null);
    let r = 7, f = 0;
    for (const ch of pos) {
      if (ch === '/') { r--; f = 0; }
      else if (/\d/.test(ch)) f += +ch;
      else { this.b[sq(f, r)] = ch; f++; }
    }
    this.turn = turn || 'w';
    this.castle = cas && cas !== '-' ? cas : '';
    this.ep = ep && ep !== '-' ? parseSq(ep) : -1;
    this.half = +half || 0;
    this.full = +full || 1;
    this.hist = [];
    return this;
  }

  fen() {
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[sq(f, r)];
        if (!p) e++; else { if (e) { s += e; e = 0; } s += p; }
      }
      if (e) s += e;
      if (r) s += '/';
    }
    return `${s} ${this.turn} ${this.castle || '-'} ${this.ep >= 0 ? name(this.ep) : '-'} ${this.half} ${this.full}`;
  }

  /* Position key that ignores move counters; ep square kept only if a capture is actually possible. */
  key() {
    const parts = this.fen().split(' ');
    if (this.ep >= 0 && !this.moves().some(m => m.flags.includes('e'))) parts[3] = '-';
    return parts.slice(0, 4).join(' ');
  }

  get(s) { return this.b[typeof s === 'string' ? parseSq(s) : s]; }

  kingSq(c) { const k = c === 'w' ? 'K' : 'k'; return this.b.indexOf(k); }

  attacked(s, by) {
    const f0 = fileOf(s), r0 = rankOf(s), b = this.b;
    const is = (f, r, set) => f >= 0 && f < 8 && r >= 0 && r < 8 && (() => { const p = b[sq(f, r)]; return p && colorOf(p) === by && set.includes(p.toUpperCase()); })();
    const pr = by === 'w' ? -1 : 1;
    if (is(f0 - 1, r0 + pr, 'P') || is(f0 + 1, r0 + pr, 'P')) return true;
    for (const [df, dr] of KN) if (is(f0 + df, r0 + dr, 'N')) return true;
    for (const [df, dr] of KG) if (is(f0 + df, r0 + dr, 'K')) return true;
    const ray = (dirs, set) => {
      for (const [df, dr] of dirs) {
        let f = f0 + df, r = r0 + dr;
        while (f >= 0 && f < 8 && r >= 0 && r < 8) {
          const p = b[sq(f, r)];
          if (p) { if (colorOf(p) === by && set.includes(p.toUpperCase())) return true; break; }
          f += df; r += dr;
        }
      }
      return false;
    };
    return ray(DIAG, 'BQ') || ray(ORTH, 'RQ');
  }

  inCheck(c) { c = c || this.turn; return this.attacked(this.kingSq(c), c === 'w' ? 'b' : 'w'); }

  pseudo() {
    const out = [], b = this.b, us = this.turn, them = us === 'w' ? 'b' : 'w';
    const add = (from, to, flags = '', promo) => {
      const piece = b[from];
      if (piece.toUpperCase() === 'P' && (rankOf(to) === 7 || rankOf(to) === 0)) {
        for (const p of 'QRBN') out.push({ from, to, piece, captured: b[to], flags: flags + 'p', promo: us === 'w' ? p : p.toLowerCase() });
      } else out.push({ from, to, piece, captured: flags.includes('e') ? (us === 'w' ? 'p' : 'P') : b[to], flags, promo });
    };
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p || colorOf(p) !== us) continue;
      const t = p.toUpperCase(), f0 = fileOf(s), r0 = rankOf(s);
      if (t === 'P') {
        const d = us === 'w' ? 1 : -1, start = us === 'w' ? 1 : 6;
        const one = sq(f0, r0 + d);
        if (r0 + d >= 0 && r0 + d < 8 && !b[one]) {
          add(s, one);
          const two = sq(f0, r0 + 2 * d);
          if (r0 === start && !b[two]) add(s, two, 'b');
        }
        for (const df of [-1, 1]) {
          const f = f0 + df, r = r0 + d;
          if (f < 0 || f > 7 || r < 0 || r > 7) continue;
          const to = sq(f, r);
          if (b[to] && colorOf(b[to]) === them) add(s, to, 'c');
          else if (to === this.ep) add(s, to, 'e');
        }
      } else if (t === 'N' || t === 'K') {
        for (const [df, dr] of t === 'N' ? KN : KG) {
          const f = f0 + df, r = r0 + dr;
          if (f < 0 || f > 7 || r < 0 || r > 7) continue;
          const to = sq(f, r);
          if (!b[to]) add(s, to); else if (colorOf(b[to]) === them) add(s, to, 'c');
        }
        if (t === 'K') {
          const rank = us === 'w' ? 0 : 7, K = us === 'w' ? 'K' : 'k', Q = us === 'w' ? 'Q' : 'q';
          if (s === sq(4, rank) && !this.attacked(s, them)) {
            if (this.castle.includes(K) && !b[sq(5, rank)] && !b[sq(6, rank)] && b[sq(7, rank)] === (us === 'w' ? 'R' : 'r') &&
              !this.attacked(sq(5, rank), them) && !this.attacked(sq(6, rank), them)) add(s, sq(6, rank), 'k');
            if (this.castle.includes(Q) && !b[sq(3, rank)] && !b[sq(2, rank)] && !b[sq(1, rank)] && b[sq(0, rank)] === (us === 'w' ? 'R' : 'r') &&
              !this.attacked(sq(3, rank), them) && !this.attacked(sq(2, rank), them)) add(s, sq(2, rank), 'q');
          }
        }
      } else {
        const dirs = t === 'B' ? DIAG : t === 'R' ? ORTH : DIAG.concat(ORTH);
        for (const [df, dr] of dirs) {
          let f = f0 + df, r = r0 + dr;
          while (f >= 0 && f < 8 && r >= 0 && r < 8) {
            const to = sq(f, r);
            if (!b[to]) add(s, to);
            else { if (colorOf(b[to]) === them) add(s, to, 'c'); break; }
            f += df; r += dr;
          }
        }
      }
    }
    return out;
  }

  _make(m) {
    const b = this.b, us = this.turn;
    this.hist.push({ m, castle: this.castle, ep: this.ep, half: this.half, full: this.full });
    b[m.to] = m.promo || m.piece;
    b[m.from] = null;
    if (m.flags.includes('e')) b[m.to + (us === 'w' ? -8 : 8)] = null;
    if (m.flags.includes('k')) { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
    if (m.flags.includes('q')) { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
    const strip = (chars) => { if (this.castle) for (const c of chars) this.castle = this.castle.replace(c, ''); };
    if (m.piece === 'K') strip('KQ');
    if (m.piece === 'k') strip('kq');
    for (const s of [m.from, m.to]) {
      if (s === 0) strip('Q'); if (s === 7) strip('K'); if (s === 56) strip('q'); if (s === 63) strip('k');
    }
    this.ep = m.flags.includes('b') ? (m.from + m.to) / 2 : -1;
    this.half = m.piece.toUpperCase() === 'P' || m.captured ? 0 : this.half + 1;
    if (us === 'b') this.full++;
    this.turn = us === 'w' ? 'b' : 'w';
  }

  undo() {
    const h = this.hist.pop();
    if (!h) return null;
    const m = h.m, b = this.b;
    this.turn = this.turn === 'w' ? 'b' : 'w';
    const us = this.turn;
    b[m.from] = m.piece;
    b[m.to] = m.flags.includes('e') ? null : (m.captured || null);
    if (m.flags.includes('e')) b[m.to + (us === 'w' ? -8 : 8)] = m.captured;
    if (m.flags.includes('k')) { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = null; }
    if (m.flags.includes('q')) { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = null; }
    this.castle = h.castle; this.ep = h.ep; this.half = h.half; this.full = h.full;
    return m;
  }

  moves(opts) {
    const us = this.turn, legal = [];
    for (const m of this.pseudo()) {
      this._make(m);
      if (!this.inCheck(us)) legal.push(m);
      this.undo();
    }
    if (opts && opts.san) for (const m of legal) m.san = this.san(m, legal);
    return legal;
  }

  san(m, legal) {
    legal = legal || this.moves();
    let s;
    if (m.flags.includes('k')) s = 'O-O';
    else if (m.flags.includes('q')) s = 'O-O-O';
    else {
      const t = m.piece.toUpperCase();
      const cap = m.captured ? 'x' : '';
      if (t === 'P') s = (cap ? FILES[fileOf(m.from)] + 'x' : '') + name(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
      else {
        const rivals = legal.filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
        let dis = '';
        if (rivals.length) {
          const sameFile = rivals.some(o => fileOf(o.from) === fileOf(m.from));
          const sameRank = rivals.some(o => rankOf(o.from) === rankOf(m.from));
          if (!sameFile) dis = FILES[fileOf(m.from)];
          else if (!sameRank) dis = String(rankOf(m.from) + 1);
          else dis = name(m.from);
        }
        s = t + dis + cap + name(m.to);
      }
    }
    this._make(m);
    if (this.inCheck()) s += this.moves().length ? '+' : '#';
    this.undo();
    return s;
  }

  /* Accepts SAN ("Nf3", "exd5", "O-O", "e8=Q+") or UCI-ish objects {from:'e2',to:'e4',promo:'q'}. Returns the move with .san, or null. */
  move(x) {
    const legal = this.moves();
    let m = null;
    if (typeof x === 'string') {
      const clean = t => t.replace(/[+#!?]/g, '').replace(/0/g, 'O').replace(/=/, '');
      const want = clean(x.trim());
      // Nearly always the text names one piece and one square: then only that move needs its SAN written out.
      const q = /^([NBRQK])?([a-h])?([1-8])?x?([a-h][1-8])([QRBN])?$/.exec(want);
      if (q) {
        const to = parseSq(q[4]), near = legal.filter(c => c.to === to && c.piece.toUpperCase() === (q[1] || 'P') && (c.promo || '').toUpperCase() === (q[5] || '') && (!q[2] || FILES[fileOf(c.from)] === q[2]) && (!q[3] || String(rankOf(c.from) + 1) === q[3]));
        if (near.length === 1 && clean(this.san(near[0], legal)) === want) m = near[0];
      }
      if (!m) for (const c of legal) { if (clean(this.san(c, legal)) === want) { m = c; break; } }
      if (!m) { // tolerate over-disambiguation like "Ngf3" or a missing "x"
        const w = want.replace('x', '');
        const mm = /^([NBRQK])([a-h])?([1-8])?([a-h][1-8])$/.exec(w);
        for (const c of legal) {
          const s = clean(this.san(c, legal));
          if (s.replace('x', '') === w) { m = c; break; }
          if (mm && c.piece.toUpperCase() === mm[1] && name(c.to) === mm[4] &&
            (!mm[2] || FILES[fileOf(c.from)] === mm[2]) && (!mm[3] || String(rankOf(c.from) + 1) === mm[3])) { m = c; break; }
        }
      }
    } else if (x) {
      const from = typeof x.from === 'string' ? parseSq(x.from) : x.from;
      const to = typeof x.to === 'string' ? parseSq(x.to) : x.to;
      const cands = legal.filter(c => c.from === from && c.to === to);
      m = cands.find(c => !c.promo || c.promo.toUpperCase() === (x.promo || 'Q').toUpperCase()) || null;
    }
    if (!m) return null;
    m.san = this.san(m, legal);
    this._make(m);
    return m;
  }

  gameOver() { return this.moves().length === 0; }
  isCheckmate() { return this.inCheck() && this.moves().length === 0; }
  perft(d) {
    if (!d) return 1;
    let n = 0;
    for (const m of this.moves()) { this._make(m); n += this.perft(d - 1); this.undo(); }
    return n;
  }
  clone() { const c = new Chess(this.fen()); return c; }
}

/**
 * Minimal PGN reader. Returns [{ headers, moves: [san, ...] }] for every game in the text. Comments, NAGs and variations are
 * ignored, except the clock after each move, which Chess.com and Lichess write as [%clk 0:02:58]: `clocks`, in seconds.
 */
function parsePGN(text) {
  const games = [];
  const chunks = text.replace(/\r/g, '').split(/\n(?=\[Event )/);
  for (const chunk of chunks) {
    if (!chunk.trim()) continue;
    const headers = {};
    let body = chunk.replace(/\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/g, (_, k, v) => { headers[k] = v; return ' '; });
    body = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    // strip nested variations
    let prev;
    do { prev = body; body = body.replace(/\([^()]*\)/g, ' '); } while (body !== prev);
    body = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ' ');
    const moves = body.split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
    const clocks = [...chunk.matchAll(/\[%clk\s+(\d+):(\d+):([\d.]+)\]/g)].map(m => m[1] * 3600 + m[2] * 60 + +m[3]);
    if (moves.length || Object.keys(headers).length) games.push(clocks.length && clocks.length === moves.length ? { headers, moves, clocks } : { headers, moves });
  }
  return games;
}

export { Chess, START, parsePGN, name as squareName, parseSq as parseSquare };
