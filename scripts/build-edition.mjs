import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const edition = process.argv[2];
if (!['public', 'creator'].includes(edition)) {
  console.error('Usage: node scripts/build-edition.mjs <public|creator>');
  process.exit(1);
}

process.env.VITE_TASKLY_EDITION = edition;
const vite = resolve(root, 'node_modules/vite/bin/vite.js');
const result = spawnSync(process.execPath, [vite, 'build', '--mode', edition], {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
