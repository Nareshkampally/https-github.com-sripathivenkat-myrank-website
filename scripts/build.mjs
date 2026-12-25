import { staticHeaders } from './response-headers.mjs';
import { execFileSync } from 'node:child_process';
import { appendFile, cp, mkdir, realpath, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const dest = path.join(root, 'dist');
const actualRoot = await realpath(root),
  actualDest = await realpath(dest).catch(() => null);
if (actualDest && path.relative(actualRoot, actualDest) !== 'dist') throw new Error('Refusing to clean a build destination outside this project/dist directory.');
await rm(dest, {
  recursive: true,
  force: true
});
await mkdir(dest, {
  recursive: true
});
const publicRoot = path.join(root, 'public');
await cp(publicRoot, dest, {
  recursive: true,
  filter: source => path.relative(publicRoot, source).split(path.sep)[0] !== 'layout-audit'
});
await writeFile(path.join(dest, '_headers'), staticHeaders());
execFileSync(process.execPath, [fileURLToPath(new URL('./build-netlify-review.mjs', import.meta.url)), '--embedded'], {
  stdio: 'inherit'
});
await appendFile(path.join(dest, 'config.js'), '\nwindow.MYRANK_CONFIG.demoAvailable = true;\n');
console.log('Built the connected app and fictional demo: ' + dest);
