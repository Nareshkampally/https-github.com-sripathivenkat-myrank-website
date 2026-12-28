import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const publicDir = new URL('../public/', import.meta.url);
const files = (await readdir(publicDir)).filter(f => f.endsWith('.js'));
const forbidden = /(?:service_role|GEMINI_API_KEY|sb_secret_|AIza[0-9A-Za-z_-]{20,})/;

for (const file of files) {
  const text = await readFile(new URL(file, publicDir), 'utf8');
  assert.ok(!forbidden.test(text), `Forbidden server credential pattern found in public/${file}`);
}

const prodTemplate = await readFile(new URL('config.production.example.js', publicDir), 'utf8');
assert.match(prodTemplate, /"environment":\s*"production"/);
assert.match(prodTemplate, /"sampleContent":\s*false/);
assert.ok(!prodTemplate.includes('"previewMode": true'));
console.log('Pre-deploy security check passed across %d public JS files.', files.length);
