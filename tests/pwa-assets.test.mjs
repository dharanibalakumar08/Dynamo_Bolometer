import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const swSource = fs.readFileSync('sw.js', 'utf8');
const assetMatches = [...swSource.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]);
assert.ok(assetMatches.length >= 30, 'Service worker should precache core assets');
assert.ok(assetMatches.includes('./js/systems/TutorialManager.js'), 'sw.js must include TutorialManager.js');

for (const rel of assetMatches) {
  if (rel === './') continue;
  const fullPath = path.resolve(rel);
  assert.equal(fs.existsSync(fullPath), true, `Missing precached asset: ${rel}`);
}

const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
assert.equal(manifest.name, 'DYNAMO BOLOMETER');
console.log('PWA_ASSETS_TESTS_PASSED');
