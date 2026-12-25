#!/usr/bin/env node
/**
 * Takes the Pro lessons out of a built site, so they are not in the public files:
 *   node scripts/split-pro.mjs <site folder> <output.json> [--upload]
 * Each Pro line in <site>/content/openings keeps its name and first moves and gets "locked": true. The full lines
 * go to <output.json> as rows of public.pro_content. --upload saves them there (needs SUPABASE_SERVICE_KEY).
 * The deploy runs this only when BILLING.on is true in src/config.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

export function split(o) {
  const pro = o.lines.filter(l => !l.free);
  const stub = l => ({ id: l.id, name: l.name, chapter: l.chapter, idea: l.idea, locked: true, ...(l.trap ? { trap: { type: l.trap.type, gain: l.trap.gain } } : {}), moves: l.moves.slice(0, o.intro || 4).map(m => ({ san: m.san })) });
  return { site: { ...o, lines: o.lines.map(l => (l.free ? l : stub(l))) }, row: { id: o.id, data: pro } };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) { console.error('usage: node scripts/split-pro.mjs <site folder> <output.json> [--upload]'); process.exit(1); }
  if (fs.existsSync(path.join(dir, 'package.json'))) { console.error('Run this on a copy of the site, never on the repository.'); process.exit(1); }
  const folder = path.join(dir, 'content/openings'), rows = [];
  for (const f of fs.readdirSync(folder).filter(x => x.endsWith('.json'))) {
    const { site, row } = split(JSON.parse(fs.readFileSync(path.join(folder, f))));
    fs.writeFileSync(path.join(folder, f), JSON.stringify(site)); rows.push(row);
  }
  fs.writeFileSync(out, JSON.stringify(rows));
  console.log(`${rows.length} courses split`);
  if (process.argv.includes('--upload')) {
    const { SUPABASE } = await import(pathToFileURL(path.join(dir, 'src/config.js')));
    const key = process.env.SUPABASE_SERVICE_KEY;
    if (!key) { console.error('SUPABASE_SERVICE_KEY is not set in the repository secrets.'); process.exit(1); }
    const headers = { apikey: key, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=minimal' };
    if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`; // the older kind of key
    const r = await fetch(`${SUPABASE.url}/rest/v1/pro_content`, { method: 'POST', headers, body: JSON.stringify(rows) });
    if (!r.ok) { console.error('Upload failed', r.status, await r.text()); process.exit(1); }
    console.log('Pro lessons uploaded');
  }
}
