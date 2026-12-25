import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { allOpenings, modules, withPreloads } from '../scripts/build-site.mjs';

const root = path.resolve(import.meta.dirname, '..');

test('the combined file holds every opening in order', () => {
  const ids = JSON.parse(fs.readFileSync(path.join(root, 'content/index.json'))).openings;
  assert.deepEqual(JSON.parse(allOpenings(root)).map(o => o.id), ids);
});

test('the page preloads every module the app starts with, and all of them exist', () => {
  const list = modules(root), page = withPreloads(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), root);
  assert.ok(list.length > 30 && list.includes('src/main.js') && list.includes('src/views/home.js') && list.includes('src/core/engine.js'));
  for (const m of list) { assert.ok(fs.existsSync(path.join(root, m)), m); assert.ok(page.includes(`href="${m}"`), m); }
  assert.ok(!page.includes('<!-- preloads -->'));
});

test('the loading page explains itself and can fail politely', () => {
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(page, /role="status"/); assert.match(page, /onerror="bootFailed\(\)"/); assert.match(page, /Try again/);
});
