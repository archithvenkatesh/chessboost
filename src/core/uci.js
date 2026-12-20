/**
 * Minimal UCI client for a local engine binary such as Stockfish (Node only, used by scripts).
 * Pure protocol handling; the caller passes in a spawned child process.
 */
export class UciEngine {
  constructor(proc) {
    this.proc = proc; this.buf = ''; this.waiters = [];
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', d => {
      this.buf += d;
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
        for (const w of [...this.waiters]) w(line);
      }
    });
  }
  send(cmd) { this.proc.stdin.write(cmd + '\n'); }
  until(test) { return new Promise(res => { const w = line => { if (test(line)) { this.waiters = this.waiters.filter(x => x !== w); res(line); } }; this.waiters.push(w); }); }
  async init() { this.send('uci'); await this.until(l => l === 'uciok'); this.send('isready'); await this.until(l => l === 'readyok'); }
  /** Score (centipawns, side to move) of the best move, or of `move` (uci) if given. Mate is +-100000. */
  async score(fen, { depth = 18, move = null } = {}) {
    let last = null;
    const onInfo = line => { const m = line.match(/ score (cp|mate) (-?\d+)/); if (m && / pv /.test(line)) last = m[1] === 'cp' ? +m[2] : (+m[2] > 0 ? 100000 - +m[2] : -100000 - +m[2]); };
    this.waiters.push(onInfo);
    this.send(`position fen ${fen}`);
    this.send(`go depth ${depth}${move ? ` searchmoves ${move}` : ''}`);
    const best = await this.until(l => l.startsWith('bestmove'));
    this.waiters = this.waiters.filter(x => x !== onInfo);
    return { score: last ?? 0, best: best.split(/\s+/)[1] };
  }
  quit() { try { this.send('quit'); } catch { /* already gone */ } }
}
