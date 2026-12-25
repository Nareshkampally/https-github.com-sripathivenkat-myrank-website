import { createTestTransport } from './http-transport.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { createServer } from '../scripts/dev.mjs';
const server = createServer(),
  transport = createTestTransport(server);
const {
  base,
  fetch
} = transport;
test.after(() => transport.close());
test('only public assets are served with security headers', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await r.text(), /MyRank/);
  for (const item of ['/package.json', '/.env', '/server/server.js', '/%2eenv', '/..%5cpackage.json']) {
    const x = await fetch(base + item);
    assert.equal(x.status, 404, item);
  }
});
test('public config has browser key and no privileged credentials', async () => {
  const r = await fetch(base + '/config.js');
  assert.equal(r.status, 200);
  const text = await r.text();
  assert.match(text, /sb_publishable_/);
  assert.doesNotMatch(text, /sb_secret_|SUPABASE_SERVICE_ROLE_KEY|BEGIN PRIVATE KEY|GEMINI_API_KEY/);
});
test('static server rejects writes and has a bounded health response', async () => {
  const r = await fetch(base + '/', {
    method: 'POST',
    body: 'x'
  });
  assert.equal(r.status, 405);
  const h = await (await fetch(base + '/.well-known/health')).json();
  assert.equal(h.status, 'ok');
  assert.equal(h.mode, 'supabase-connected');
});
test('the public homepage serves pricing and preserves existing workspace entry routes', async () => {
  const home = await (await fetch(base + '/')).text();
  for (const label of ['Starter', 'Practice Plus', 'Family']) {
    assert.ok(home.includes('<h3>' + label + '</h3>'));
  }
  assert.match(home, /Continue with Google/);
  const workspace = await fetch(base + '/platform.html');
  assert.equal(workspace.status, 200);
  assert.match(await workspace.text(), /src="app\.js"/);
  const router = await (await fetch(base + '/landing-route.js')).text();
  for (const [input, expected] of [['/#plans', null], ['/#adult/home', '/platform.html#adult/home'], ['/?auth_callback=google&code=fixture', '/platform.html?auth_callback=google&code=fixture'], ['/#type=recovery&access_token=fixture', '/platform.html#type=recovery&access_token=fixture']]) {
    const location = new URL(input, base);
    let redirected = null;
    location.replace = target => {
      redirected = target;
    };
    runInNewContext(router, {
      location,
      URL,
      URLSearchParams,
      window: {
        addEventListener() {}
      }
    });
    assert.equal(redirected, expected && new URL(expected, base).href);
  }
});
