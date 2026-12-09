// Produce a deployable copy of src/ in dist/, stamped with build metadata.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const SRC = 'src';
const DIST = 'dist';

function gitSha() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const sha = gitSha().slice(0, 7);
const builtAt = new Date().toISOString();
const buildLabel = `v${version} (${sha})`;

await rm(DIST, { recursive: true, force: true });
await cp(SRC, DIST, { recursive: true });

const indexPath = `${DIST}/index.html`;
const html = await readFile(indexPath, 'utf8');
if (!html.includes('content="dev"')) {
  throw new Error('Build marker <meta name="build" content="dev"> not found in index.html');
}
await writeFile(indexPath, html.replace('content="dev"', `content="${buildLabel}"`));

await writeFile(
  `${DIST}/build.json`,
  JSON.stringify({ version, commit: gitSha(), builtAt }, null, 2) + '\n',
);

console.log(`Built ${buildLabel} into ${DIST}/`);
