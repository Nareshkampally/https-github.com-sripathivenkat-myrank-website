import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';

const hadWindow = 'window' in globalThis;
const prevWindow = globalThis.window;
globalThis.window = { MYRANK_CONFIG: {} };
const { validateProductionConfig } = await import('../public/api.js');
if (hadWindow) globalThis.window = prevWindow;
else delete globalThis.window;

test('database security audit: every table has RLS enabled and every SECURITY DEFINER sets search_path', async () => {
  const preview = await createLocalPreview({ inspection: true });
  try {
    const rlsRes = await preview.inspection.query(`
      select n.nspname, c.relname, c.relrowsecurity
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname like 'mr_%'
        and c.relkind = 'r'
    `);
    assert.ok(rlsRes.rows.length >= 25);
    const unprotected = rlsRes.rows.filter(r => !r.relrowsecurity);
    assert.deepEqual(unprotected, [], `Public mr_* tables without RLS: ${JSON.stringify(unprotected)}`);

    const privGrants = await preview.inspection.query(`
      select table_name, grantee, privilege_type
      from information_schema.role_table_grants
      where table_schema = 'myrank_private'
        and grantee in ('anon', 'authenticated')
    `);
    assert.deepEqual(privGrants.rows, [], `Unexpected grants on myrank_private tables: ${JSON.stringify(privGrants.rows)}`);

    const fnRes = await preview.inspection.query(`
      select n.nspname, p.proname, p.prosecdef, p.proconfig
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'myrank_private')
        and p.prosecdef = true
    `);
    assert.ok(fnRes.rows.length >= 50);
    const unsafeFns = fnRes.rows.filter(f => !Array.isArray(f.proconfig) || !f.proconfig.some(c => c === 'search_path=' || c === 'search_path=""'));
    assert.deepEqual(unsafeFns, [], `SECURITY DEFINER functions missing search_path='': ${JSON.stringify(unsafeFns)}`);

    const grantRes = await preview.inspection.query(`
      select table_name, grantee, privilege_type
      from information_schema.role_table_grants
      where table_schema = 'public'
        and table_name like 'mr_%'
        and grantee in ('anon', 'authenticated')
        and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
    `);
    assert.deepEqual(grantRes.rows, [], `Unexpected direct write grants: ${JSON.stringify(grantRes.rows)}`);
  } finally {
    await preview.close();
  }
});

test('production config guard rejects sampleContent, previewMode, or missing keys', () => {
  assert.equal(validateProductionConfig({ environment: 'production', sampleContent: true, previewMode: false, url: 'https://x.supabase.co', key: 'k' }).ok, false);
  assert.equal(validateProductionConfig({ environment: 'production', sampleContent: false, previewMode: true, url: 'https://x.supabase.co', key: 'k' }).ok, false);
  assert.equal(validateProductionConfig({ environment: 'production', sampleContent: false, previewMode: false, url: '', key: 'k' }).ok, false);
  assert.equal(validateProductionConfig({ environment: 'production', sampleContent: false, previewMode: false, url: 'https://x.supabase.co', key: 'k' }).ok, true);
});
