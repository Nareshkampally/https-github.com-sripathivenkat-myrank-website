import assert from 'node:assert/strict';
import { storageFixtureSql } from '../../scripts/storage-fixture.mjs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFile, readdir } from 'node:fs/promises';
const db = new PGlite({
  extensions: {
    pgcrypto
  }
});
try {
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema extensions;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}',created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.claim.role',true),'')$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to anon,authenticated,service_role;grant execute on all functions in schema auth to anon,authenticated,service_role;`);
  await db.exec(storageFixtureSql);
  const migrations = new URL('../migrations/', import.meta.url);
  const files = (await readdir(migrations)).filter(file => file.endsWith('.sql')).sort();
  assert.ok(files.length, 'No migrations found');
  for (const file of files) {
    await db.exec(await readFile(new URL(file, migrations), 'utf8'));
  }
  console.log('Applied %d migrations in isolated PostgreSQL.', files.length);
  await db.exec("update myrank_private.feature_flags set enabled=true where name='tutors'");
  await db.exec(await readFile(new URL('../seed.sql', import.meta.url), 'utf8'));

  const results = await db.exec(await readFile(new URL('./core.sql', import.meta.url), 'utf8'));
  const summary = results.flatMap(result => result.rows).find(row => 'passed_assertions' in row);
  assert.ok(Number(summary?.passed_assertions) > 0, 'Database suite did not report any assertions');
  console.log('%d database assertions passed.', summary.passed_assertions);

  const ownerSetup = await readFile(new URL('../bootstrap-owner.sql', import.meta.url), 'utf8');
  await assert.rejects(db.exec(ownerSetup), /Set myrank.owner_email/);
  await db.exec("set myrank.owner_email = 'Owner@Example.invalid'");
  await db.exec("insert into auth.users (id, email) values (gen_random_uuid(), 'owner@example.invalid')");
  await assert.rejects(db.exec(ownerSetup), /exactly one verified account/);
  await db.exec("update auth.users set email_confirmed_at = now() where email='owner@example.invalid'");
  await db.exec(ownerSetup);
  await db.exec(ownerSetup);
  const owners = await db.query("select email from myrank_private.owner_bootstrap where email='owner@example.invalid'");
  assert.equal(owners.rows.length, 1);
  console.log('Owner setup rejects missing or unconfirmed identities and can be repeated.');
} catch (e) {
  console.error('SQL FAILED:', e.message, 'position', e.position, 'internal', e.internalQuery, 'where', e.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
