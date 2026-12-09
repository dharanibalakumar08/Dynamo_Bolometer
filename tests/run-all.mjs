import { spawnSync } from 'node:child_process';

const tests = [
  'tests/core-simulation.test.mjs',
  'tests/training-level0.test.mjs',
  'tests/pwa-assets.test.mjs',
];

for (const file of tests) {
  const res = spawnSync(process.execPath, [file], { stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log('ALL_IN_REPO_TESTS_PASSED');
