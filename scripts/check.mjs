// Static checks that need no third-party tooling:
//  1. every JavaScript file parses (`node --check`)
//  2. every local asset referenced from src/index.html exists
import { readdir, readFile, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const JS_DIRS = ['src', 'scripts', 'tests'];
let failures = 0;

async function listJs(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((e) => e.isFile() && /\.(m?js)$/.test(e.name))
    .map((e) => join(e.parentPath, e.name));
}

for (const dir of JS_DIRS) {
  for (const file of await listJs(dir)) {
    try {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (err) {
      failures++;
      console.error(`✗ syntax error in ${file}\n${err.stderr}`);
    }
  }
}

const html = await readFile('src/index.html', 'utf8');
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((ref) => !/^(https?:|#|mailto:)/.test(ref));

for (const ref of refs) {
  try {
    await access(join('src', ref));
  } catch {
    failures++;
    console.error(`✗ src/index.html references missing file: ${ref}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log(`✓ All checks passed (${refs.length} asset references verified).`);
