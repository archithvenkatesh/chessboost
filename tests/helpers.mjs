import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeCatalog } from '../src/core/catalog.js';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function loadOpenings() {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'content/index.json'), 'utf8'));
  return index.openings.map(id => JSON.parse(fs.readFileSync(path.join(root, `content/openings/${id}.json`), 'utf8')));
}
export const catalog = () => makeCatalog(loadOpenings());
