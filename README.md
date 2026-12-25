# MyRank website

MyRank provides 11+ practice, assessment and progress reporting. This repository contains the browser application, the Supabase migrations and functions it uses, and an isolated preview for testing with fictional accounts.

## Local setup

Use Node.js and npm. The verification suite has been run with Node.js 25.8.2. Install the locked dependencies, including development dependencies.

```sh
npm ci
npm run dev
```

Open [the local preview](http://127.0.0.1:8080/) and select a child, parent, tutor or administrator in the toolbar. The preview creates an in-memory PostgreSQL database. Restarting it resets the data. Set `PORT` in your shell to change the port. Local scanning uses Windows OCR through PowerShell.

Use `npm start` to serve the landing page at `/` and the connected workspace at `/platform.html`. **Connected mode and the Live sign-in link use the Supabase project in `public/config.js`.** Check the project before signing in. Local preview accounts only work in preview mode.

## Verification

Run `npm run verify` from a clean checkout. It stops at the first failed step.

| Command | What it checks |
| --- | --- |
| `npm test` | Browser logic, role-specific journeys, session handling, access controls and learning workflows |
| `npm run test:db` | Migrations in an isolated PGlite instance, SQL assertions and owner provisioning |
| `npm run build` | Static site in `dist/`, including the existing fictional demo in `dist/demo/` |
| `node scripts/check-build.mjs` | Published file types, local asset and module references, hosting headers and demo entry points |

The build regenerates `dist/`. Run it with development dependencies installed and outside production mode because the demo uses the local preview. The checks require no hosted database credentials. They simulate Auth and Storage and cannot confirm the configuration of a hosted project.

## Code layout

| Location | Responsibility |
| --- | --- |
| `public/index.html`, `public/landing.js` | Public landing page and entry into account flows |
| `public/platform.html`, `public/app.js` | Workspace shell, routing and view lifecycle |
| `public/api.js`, `public/views-*.js` | Session and API access, role-specific screens |
| `supabase/migrations/` | Schema, database functions, grants, row security and feature flags |
| `supabase/functions/` | Editorial question generation and training scan processing |
| `scripts/`, `test/`, `supabase/tests/` | Local servers, build tools, fixtures and automated checks |

The method catalogue records a digest of the teaching models. Preserve the exact bytes of `public/method-models.js` when checking out the repository. Review any content changes alongside the associated catalogue and method tests.

## Connected environments

1. Check the target project's migration ledger against `supabase/migrations/`. Apply outstanding files in filename order to staging first. Keep sample seed data and the draft method bank out of live learner records.
2. Configure the site URL, account recovery and Google return URLs in Supabase Auth. Check that the URL, publishable key and function endpoint in `public/config.js` refer to the same project. Everything in `public/` is visible to visitors.
3. Set the function environment in Supabase. Both functions use `SUPABASE_URL` and can use `SUPABASE_ANON_KEY`. Question generation also supports `SUPABASE_PUBLISHABLE_KEY` and requires `ALLOWED_APP_ORIGINS`, `GEMINI_MODEL` and `GEMINI_API_KEY`. Provider credentials belong only on the server. The supplied browser settings leave question generation disabled.
4. Confirm the intended organisation owner has a verified account. From a trusted psql session, run the following from the repository root. Enter the approved email when prompted.

```sql
\prompt 'Verified owner email: ' owner_email
BEGIN;
SET LOCAL myrank.owner_email = :'owner_email';
\i supabase/bootstrap-owner.sql
COMMIT;
```

The script adds a single verified address to the owner allowlist. It does not create accounts. Confirm administrator access after the next sign-in.

## Release checks

- Test sign-in, recovery, family access, tutor permissions, assessment submission, reporting and private PDF handling in staging. Use fictional records.
- Check the hosted retention schedule with `supabase/tests/privacy-release-gate.sql`. This read-only check requires the hosted scheduler and a recent successful run.
- Review the sample content setting, demo availability and content approvals before a public release. The default build includes a fictional walkthrough. Deploy only the contents of `dist/` and ensure the host applies `_headers` or equivalent response headers.
- Record the released commit, applied migrations and previous deploy. Confirm schema compatibility before restoring an earlier site build. Reverting static files leaves database changes in place.
