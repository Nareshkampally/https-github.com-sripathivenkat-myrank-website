import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createLocalPreview } from '../scripts/local-preview.mjs';
globalThis.window = {
  MYRANK_CONFIG: {
    previewMode: true
  }
};
globalThis.sessionStorage = {
  getItem: () => null,
  setItem() {},
  removeItem() {}
};
const {
  authView
} = await import('../public/views-auth.js');
const {
  adultView
} = await import('../public/views-adult.js');
const {
  familyLearnerForm
} = await import('../public/school-plans.js');
test('account and child entry show the appropriate notice before data submission and Google entry', async () => {
  const ctx = {
    settings: {
      previewMode: false,
      tutorsEnabled: false
    },
    auth: {
      configured: () => true
    },
    state: {}
  };
  const signup = (await authView(ctx, 'auth/signup?role=parent')).html;
  assert.ok(signup.indexOf('data-privacy-notice=') < signup.indexOf('name="name"'));
  assert.ok(signup.includes('TAGMATIX360 LTD'));
  assert.ok(signup.includes('/privacy-child.html'));
  const google = signup.indexOf('data-google-button');
  assert.ok(google > signup.lastIndexOf('data-privacy-notice='));
  const child = (await authView(ctx, 'auth/child-login')).html;
  assert.ok(child.indexOf('data-child-privacy-notice=') < child.indexOf('name="username"'));
  assert.ok(!signup.includes('name="privacy-consent"'));
});
test('guardian help offers scoped rights while tutor help and dormant pilot controls stay unavailable', async () => {
  const browserWindow = globalThis.window;
  let p;
  try {
    delete globalThis.window;
    p = await createLocalPreview({
      inspection: true
    });
  } finally {
    globalThis.window = browserWindow;
  }
  try {
    for (const role of ['parent', 'tutor']) {
      const boot = await p.callRpc('app_bootstrap', {}, p.people[role]);
      const ctx = {
        settings: {
          previewMode: true,
          supportEmail: 'Naresh@tagmatix360.com',
          learningPilotEnabled: false
        },
        state: {
          boot
        },
        bootstrap: async () => boot
      };
      const html = (await adultView(ctx, 'adult/help')).html;
      assert.ok(html.includes('Naresh@tagmatix360.com'));
      assert.ok(html.includes('/privacy.html'));
      assert.equal(html.includes('data-action="export-data"'), role === 'parent');
      assert.equal(html.includes('data-action="privacy-request"'), role === 'parent');
      assert.ok(!html.includes('data-action="pilot-participation"'));
    }
    const ctx = {
      rpc: (n, a) => p.callRpc(n, a, p.people.parent)
    };
    const form = (await familyLearnerForm(ctx, [])).content;
    assert.ok(form.indexOf('data-privacy-notice=') < form.indexOf('id="parent-setup-form"'));
  } finally {
    await p.close();
  }
});
test('standalone notices identify roles, real contact routes, defaults and qualified backup handling', async () => {
  const adult = await readFile(new URL('../public/privacy.html', import.meta.url), 'utf8');
  const child = await readFile(new URL('../public/privacy-child.html', import.meta.url), 'utf8');
  assert.ok(adult.includes('10803757'));
  assert.ok(adult.includes('Naresh@tagmatix360.com'));
  assert.ok(adult.includes('legitimate interests'));
  assert.ok(adult.includes('processor'));
  assert.ok(adult.includes('does not instantly erase provider logs, backups or downloads'));
  assert.ok(child.includes('Your linked parent or guardian can see'));
  assert.ok(child.includes('switched off'));
  assert.ok(child.includes('Never send your password'));
  for (const html of [adult, child]) assert.ok(html.includes('href="privacy.css"'));
});
