#!/usr/bin/env node
/**
 * Authoring helper: turns compact notation into the JSON "moves" array used in content/openings/*.json.
 * Handy for agents and humans writing long lines. It also checks legality as it converts.
 *
 *   echo 'e4 {Takes the centre.} e5 [?Qh5: Too early: the queen gets chased. | Nc6] Nf3 Nc6' | npm run new-line
 *   npm run new-line -- path/to/line.txt
 *
 * Syntax:
 *   {text}                     note on the move just played
 *   [?Move: why | punish ...]  common mistake instead of the next move, with the punishing reply
 *   [?!Move: why | line ...]   dubious move (playable but worse)
 */
import fs from 'node:fs';
import { Chess } from '../src/core/engine.js';

const src = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : fs.readFileSync(0, 'utf8');
const re = /\{([^}]*)\}|\[(\?!?)([^\]:]+):([^\]|]*)(?:\|([^\]]*))?\]|(\S+)/g;
const moves = []; let pending = [], m; const c = new Chess();
while ((m = re.exec(src))) {
  if (m[1] !== undefined) { const last = moves.at(-1); if (!last) throw new Error('Note before the first move'); last.note = (last.note ? last.note + ' ' : '') + m[1].trim().replace(/\s+/g, ' '); }
  else if (m[2] !== undefined) pending.push({ san: m[3].trim(), kind: m[2] === '?!' ? 'dubious' : 'mistake', why: m[4].trim().replace(/\s+/g, ' '), ...(m[5] ? { punish: m[5].trim().split(/\s+/) } : {}) });
  else {
    const mv = c.move(m[6]);
    if (!mv) { console.error(`Illegal move "${m[6]}" after ${moves.map(x => x.san).join(' ')}`); process.exit(1); }
    const o = { san: mv.san }; if (pending.length) o.mistakes = pending; pending = []; moves.push(o);
  }
}
console.log('[\n' + moves.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]');
