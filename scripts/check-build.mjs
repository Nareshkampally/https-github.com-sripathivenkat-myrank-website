import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { posix } from 'node:path';
import { staticHeaders } from './response-headers.mjs';

const root = new URL('../dist/', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const published = new Set();

async function inspect(directory = '') {
  for (const entry of await readdir(new URL(directory, root), { withFileTypes: true })) {
    const path = directory + entry.name;
    assert.ok(!entry.name.startsWith('.') && !entry.isSymbolicLink(), 'Unexpected path in build: ' + path);
    if (entry.isDirectory()) {
      await inspect(path + '/');
      continue;
    }

    const allowed = /^(?:demo\/)?(?:[\w.-]+\.(?:js|css|html|svg|webmanifest)|art\/[\w/-]+\.(?:webp|svg)|fonts\/[\w.-]+\.(?:woff2|txt))$/;
    assert.ok(allowed.test(path) || path === '_headers' || path === 'demo/screens.json',
      'Unexpected file in build: ' + path);
    published.add(path);
  }
}

await inspect();
assert.equal(await read('_headers'), staticHeaders(), 'Hosting headers differ from the local server');
for (const file of ['index.html', 'platform.html', 'privacy.html', 'privacy-child.html', 'demo/index.html']) {
  const html = await read(file);
  for (const [, src] of html.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)) {
    if (/^(?:[a-z]+:|\/\/|#)/i.test(src)) continue;
    const path = new URL(src, 'https://build.invalid/' + file).pathname.slice(1);
    assert.ok(published.has(decodeURIComponent(path)), file + ' references missing asset ' + src);
  }
}

for (const path of published) {
  if (!path.endsWith('.js')) continue;
  const source = await read(path);
  for (const [, ref] of source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const target = posix.join(posix.dirname(path), ref.split(/[?#]/)[0]);
    assert.ok(published.has(target), path + ' imports missing module ' + ref);
  }
}

const { frames, attempts } = JSON.parse(await read('demo/screens.json'));
for (const route of ['child|child/home', 'parent|adult/home', 'tutor|adult/home', 'admin|adult/home']) {
  assert.ok(frames[route]?.html && frames[route]?.title, 'Missing demo screen ' + route);
}
assert.ok(Object.keys(attempts).length, 'No sample attempts were built');
for (const id of Object.keys(attempts)) {
  assert.ok(frames['child|attempt/' + id]?.html, 'Missing attempt screen ' + id);
}
console.log('Verified %d published files and %d sample activities.', published.size, Object.keys(attempts).length);
