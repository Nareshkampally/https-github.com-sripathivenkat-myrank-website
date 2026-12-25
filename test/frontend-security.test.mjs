import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../public/api.js', import.meta.url), 'utf8');
const AUTH = 'myrank.auth.v2';
const CHILD = 'myrank.child.v2';
const publicKey = 'sb_publishable_test_only';
const adultSession = overrides => ({
  access_token: 'adult.test.jwt',
  refresh_token: 'adult-refresh-test-only',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  ...overrides
});
const childSession = {
  token: 'a'.repeat(64),
  learner: {
    id: 'test-learner'
  },
  expires_at: '2030-01-01T00:00:00Z'
};
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json'
  }
});
async function loadApi(t, {
  session,
  child,
  configured = true,
  fetcher
} = {}) {
  const names = ['window', 'sessionStorage', 'location', 'history', 'fetch'];
  const originals = new Map(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const store = new Map();
  if (session) store.set(AUTH, JSON.stringify(session));
  if (child) store.set(CHILD, JSON.stringify(child));
  const calls = [];
  globalThis.window = {
    MYRANK_CONFIG: configured ? {
      supabaseUrl: 'https://example.supabase.co',
      publishableKey: publicKey
    } : {}
  };
  globalThis.sessionStorage = {
    getItem: k => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    clear: () => store.clear()
  };
  globalThis.location = {
    origin: 'https://myrank.example',
    pathname: '/',
    search: '',
    hash: ''
  };
  globalThis.history = {
    replaceState() {}
  };
  globalThis.fetch = async (url, options = {}) => {
    const call = {
      url: String(url),
      ...options,
      parsedBody: typeof options.body === 'string' ? JSON.parse(options.body) : undefined
    };
    calls.push(call);
    return fetcher ? fetcher(call) : json({
      ok: true
    });
  };
  t.after(() => {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);else delete globalThis[name];
    }
  });
  const module = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#' + crypto.randomUUID());
  return {
    module,
    store,
    calls
  };
}
test('sign-up and password recovery request the hosted return URL', async t => {
  const {
    module: client,
    calls
  } = await loadApi(t);
  globalThis.location.pathname = '/platform.html';
  await client.auth.signUp('parent@example.invalid', 'fictional', 'Test parent');
  await client.auth.recover('parent@example.invalid');
  const expectedPaths = ['/auth/v1/signup', '/auth/v1/recover'];
  calls.forEach((call, index) => {
    const url = new URL(call.url);
    assert.equal(url.pathname, expectedPaths[index]);
    assert.equal(url.searchParams.get('redirect_to'), 'https://myrank.example/');
    assert.equal(call.parsedBody.email, 'parent@example.invalid');
  });
  assert.equal(calls[0].parsedBody.email_redirect_to, undefined);
});
test('an email recovery session opens the new password screen and authorises the update', async t => {
  const {
    module: client,
    calls
  } = await loadApi(t);
  let destination;
  globalThis.history.replaceState = (_state, _unused, url) => {
    destination = url;
  };
  globalThis.location.hash = '#type=recovery&access_token=test-recovery-token&refresh_token=test-refresh';
  assert.equal(await client.auth.callback(), true);
  assert.equal(destination, '/#auth/new-password');
  await client.auth.updatePassword('fictional replacement');
  assert.equal(new URL(calls[0].url).pathname, '/auth/v1/user');
  assert.equal(calls[0].method, 'PUT');
  assert.equal(calls[0].headers.Authorization, 'Bearer test-recovery-token');
});
test('child RPC uses the public key and scoped child token without inventing a JWT', async t => {
  const {
    module: m,
    calls
  } = await loadApi(t, {
    child: childSession
  });
  await m.api.bootstrap();
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /rest\/v1\/rpc\/app_bootstrap$/);
  assert.equal(calls[0].headers.apikey, publicKey);
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.equal(calls[0].parsedBody.p_child_token, childSession.token);
});
test('restricted device storage cannot interrupt server sign-in, learner mode or token revocation', async t => {
  const {
    module: m,
    calls
  } = await loadApi(t, {
    fetcher: call => json(call.url.includes('grant_type=password') ? adultSession() : call.url.endsWith('/rpc/open_child_session') ? childSession : {
      ok: true
    })
  });
  globalThis.sessionStorage = {
    getItem() {
      throw new Error('Storage restricted');
    },
    setItem() {
      throw new Error('Quota');
    },
    removeItem() {
      throw new Error('Storage restricted');
    }
  };
  await m.auth.signIn('parent@example.invalid', 'fictional');
  assert.ok(m.auth.current());
  await m.auth.enterChild('test-learner');
  assert.equal(m.auth.current(), null);
  assert.equal(m.auth.child().token, childSession.token);
  await m.api.bootstrap();
  assert.equal(calls.at(-1).headers.Authorization, undefined);
  await m.auth.signOut();
  assert.equal(m.auth.child(), null);
  assert.ok(calls.some(c => c.url.endsWith('/rpc/close_child_session')));
});
test('a delayed token refresh cannot restore an adult session after logout', async t => {
  let releaseRefresh, refreshStarted;
  const started = new Promise(resolve => refreshStarted = resolve);
  const reply = new Promise(resolve => releaseRefresh = resolve);
  const {
    module: m,
    store,
    calls
  } = await loadApi(t, {
    session: adultSession({
      expires_at: 1
    }),
    fetcher: call => {
      if (call.url.includes('grant_type=refresh_token')) {
        refreshStarted();
        return reply;
      }
      return json({
        ok: true
      });
    }
  });
  const pending = m.rpc('app_bootstrap').then(value => ({
    value
  }), error => ({
    error
  }));
  await started;
  await m.auth.signOut();
  releaseRefresh(json({
    access_token: 'fresh.test.jwt',
    refresh_token: 'fresh-refresh-test-only',
    expires_in: 3600
  }));
  const outcome = await pending;
  assert.equal(outcome.error?.code, 'SESSION_CHANGED');
  assert.equal(m.auth.current(), null);
  assert.equal(store.get(AUTH), undefined);
  assert.equal(calls.filter(c => c.url.endsWith('/rpc/app_bootstrap')).length, 0);
});
test('entering child mode removes adult access and refresh tokens before child requests', async t => {
  const {
    module: m,
    store,
    calls
  } = await loadApi(t, {
    session: adultSession(),
    fetcher: call => json(call.url.endsWith('/rpc/open_child_session') ? childSession : {
      ok: true
    })
  });
  await m.auth.enterChild('test-learner');
  assert.equal(m.auth.current(), null);
  assert.equal(store.get(AUTH), undefined);
  assert.equal(m.auth.child().token, childSession.token);
  await m.api.bootstrap();
  const open = calls.find(c => c.url.endsWith('/rpc/open_child_session'));
  assert.equal(open.headers.Authorization, 'Bearer adult.test.jwt');
  const childCall = calls.find(c => c.url.endsWith('/rpc/app_bootstrap'));
  assert.equal(childCall.headers.Authorization, undefined);
  assert.equal(childCall.parsedBody.p_child_token, childSession.token);
});
test('signing out a child session requests server revocation and clears its local token', async t => {
  const {
    module: m,
    store,
    calls
  } = await loadApi(t, {
    child: childSession
  });
  await m.auth.signOut();
  const close = calls.find(c => c.url.endsWith('/rpc/close_child_session'));
  assert.ok(close, 'child logout must request scoped token revocation');
  assert.equal(close.parsedBody.p_child_token, childSession.token);
  assert.equal(close.headers.Authorization, undefined);
  assert.equal(m.auth.child(), null);
  assert.equal(store.get(CHILD), undefined);
});
test('an immediate adult signup session cannot coexist with an old child session', async t => {
  const session = adultSession();
  const {
    module: m,
    store
  } = await loadApi(t, {
    child: childSession,
    fetcher: () => json(session)
  });
  await m.auth.signUp('test@example.invalid', 'a-test-password-only', 'Test adult');
  assert.equal(m.auth.current().access_token, session.access_token);
  assert.equal(m.auth.child(), null);
  assert.equal(store.get(CHILD), undefined);
});
test('an unconfigured backend fails clearly without fake data or a network request', async t => {
  const {
    module: m,
    calls
  } = await loadApi(t, {
    configured: false,
    child: childSession
  });
  await assert.rejects(m.api.bootstrap(), error => error.code === 'SETUP_REQUIRED');
  assert.equal(calls.length, 0);
});
test('a timed-out submit remains an uncertain request rather than a fabricated success', async t => {
  const {
    module: m
  } = await loadApi(t, {
    child: childSession,
    fetcher: () => {
      throw new DOMException('Interrupted', 'AbortError');
    }
  });
  await assert.rejects(m.api.submitAttempt('attempt-test', 'request-test'), error => error.code === 'TIMEOUT' && /may still have reached/i.test(error.message));
});
test('Google OAuth uses a same-origin PKCE callback and clears the one-time exchange data', async t => {
  const {
    module: m,
    calls,
    store
  } = await loadApi(t, {
    fetcher: call => {
      if (call.url.endsWith('/auth/v1/settings')) return json({
        external: {
          google: true
        }
      });
      if (call.url.includes('grant_type=pkce')) return json(adultSession());
      return json({
        ok: true
      });
    }
  });
  let redirect;
  globalThis.location.assign = url => {
    redirect = new URL(url);
  };
  const historyPaths = [];
  globalThis.history.replaceState = (_a, _b, url) => historyPaths.push(url);
  assert.equal(await m.auth.googleAvailable(), true);
  await m.auth.signInWithGoogle('parent', true);
  const pending = JSON.parse(store.get('myrank.google.pkce.v1'));
  assert.equal(redirect.origin, 'https://example.supabase.co');
  assert.equal(redirect.pathname, '/auth/v1/authorize');
  assert.equal(redirect.searchParams.get('provider'), 'google');
  assert.equal(redirect.searchParams.get('redirect_to'), 'https://myrank.example/?auth_callback=google');
  assert.equal(redirect.searchParams.get('code_challenge_method'), 's256');
  const actual = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pending.verifier))).toString('base64url');
  assert.equal(actual, redirect.searchParams.get('code_challenge'));
  globalThis.location.search = '?auth_callback=google&code=one-time';
  assert.equal(await m.auth.callback(), true);
  assert.deepEqual(calls.at(-1).parsedBody, {
    auth_code: 'one-time',
    code_verifier: pending.verifier
  });
  assert.equal(calls.at(-1).headers.Authorization, undefined);
  assert.equal(store.get('myrank.google.pkce.v1'), undefined);
  assert.equal(historyPaths.at(-1), '/#auth/google-complete?role=parent&new=1');
  assert.ok(m.auth.current());
});
test('unrequested or cancelled Google callbacks cannot create a session', async t => {
  const {
    module: m,
    calls
  } = await loadApi(t);
  const historyPaths = [];
  globalThis.history.replaceState = (_a, _b, url) => historyPaths.push(url);
  globalThis.location.search = '?auth_callback=google&code=unrequested&error_description=example';
  await m.auth.callback();
  assert.equal(calls.length, 0);
  assert.equal(m.auth.current(), null);
  assert.equal(historyPaths.at(-1), '/#auth/login?google=retry');
});
test('PDF upload confirms the private object digest before completing a recoverable upload', async t => {
  const id = '55555555-aaaa-bbbb-cccc-555555555555';
  const pdf = new File(['%PDF-1.7\n% synthetic storage test\n'], 'test.pdf', {
    type: 'application/pdf'
  });
  let corrupted = true;
  const {
    module: m,
    calls
  } = await loadApi(t, {
    session: adultSession(),
    fetcher: call => {
      if (call.url.endsWith('/rpc/register_question_paper_file')) return json({
        id,
        stored: false
      });
      if (call.url.endsWith('/rpc/complete_question_paper_file')) return json({
        id,
        stored: true
      });
      // A previous attempt may already have stored the object.
      if (call.method === 'POST') return json({
        message: 'Duplicate object'
      }, 409);
      return new Response(corrupted ? 'different content' : pdf);
    }
  });
  const input = {
    title: 'Synthetic test',
    kind: 'question_paper',
    rightsReference: 'Original QA fixture'
  };
  await assert.rejects(m.api.uploadQuestionPaperFile(pdf, input), error => error.code === 'PAPER_STORAGE');
  assert.ok(!calls.some(call => call.url.endsWith('/rpc/complete_question_paper_file')));
  corrupted = false;
  assert.deepEqual(await m.api.uploadQuestionPaperFile(pdf, input), {
    id,
    stored: true
  });
  const transfer = calls.find(call => call.url.endsWith('/myrank-paper-files/' + id + '.pdf'));
  assert.equal(transfer.headers.Authorization, 'Bearer adult.test.jwt');
  assert.equal(transfer.headers['x-upsert'], 'false');
});
test('a consumed email link opens recovery guidance rather than silently returning to login', async t => {
  const {
    module: client,
    calls
  } = await loadApi(t);
  let destination;
  globalThis.history.replaceState = (_state, _unused, url) => destination = url;
  globalThis.location.hash = '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';
  assert.equal(await client.auth.callback(), false);
  assert.equal(destination, '/#auth/recovery?link=invalid');
  assert.equal(client.auth.current(), null);
  assert.equal(calls.length, 0);
});
