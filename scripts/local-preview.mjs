import { storageFixtureSql } from './storage-fixture.mjs';
import { seedLegacyMethods } from './seed-legacy-methods.mjs';
import { seedLearningExperiences } from './seed-learning-experiences.mjs';
// Local review environment. Never deploy or enable this in production.
// Uses the same migrations/RPCs as the application, with fictional local identities.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFile, readdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
export async function createLocalPreview({
  inspection = false,
  migrationCeiling = null
} = {}) {
  if (process.env.NODE_ENV === 'production') throw new Error('Local preview is disabled in production.');
  const db = new PGlite({
    extensions: {
      pgcrypto
    }
  });
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema extensions;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}',created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.claim.role',true),'')$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to anon,authenticated,service_role;grant execute on all functions in schema auth to anon,authenticated,service_role;`);
  await db.exec(storageFixtureSql);
  for (const file of (await readdir(new URL('../supabase/migrations/', import.meta.url))).filter(f => f.endsWith('.sql') && (!migrationCeiling || f <= migrationCeiling)).sort()) await db.exec(await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8'));
  if (!migrationCeiling || migrationCeiling >= '20261127173000_dormant_tutors.sql') await db.exec("update myrank_private.feature_flags set enabled=true where name='tutors'");
  if (!migrationCeiling || migrationCeiling >= '20261127191000_optional_timing.sql') await db.exec("update myrank_private.feature_flags set enabled=true where name='learning_telemetry'");
  if (!migrationCeiling || migrationCeiling >= '20261201144624_privacy_retention_and_pilot_gate.sql') await db.exec("update myrank_private.feature_flags set enabled=true where name='learning_pilot'");
  await db.exec(await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8'));
  const experiences = await seedLearningExperiences(db);
  await seedLegacyMethods(db);
  if (!migrationCeiling || migrationCeiling >= '202611160003_school_practice_drafts.sql') {
    // These original, unapproved activities are visible as sample content in the fictional preview only.
    await db.exec(`insert into public.mr_question_versions
    (id,question_id,version,stem,options,status,provenance,is_sample,published_at)
    select replace(id::text,'98020000','98040000')::uuid,question_id,2,stem,options,
      'published','Original MyRank fictional preview sample',true,now()
    from public.mr_question_versions where id::text like '98020000-%';
   insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation)
    select replace(question_version_id::text,'98020000','98040000')::uuid,correct_answer,explanation
    from myrank_private.answer_keys where question_version_id::text like '98020000-%';
   update public.mr_paper_items set question_version_id=replace(question_version_id::text,'98020000','98040000')::uuid
    where paper_id in (select paper_id from myrank_private.school_practice_papers);
   update public.mr_papers set status='published',is_sample=true
    where id in (select paper_id from myrank_private.school_practice_papers);`);
  }
  const people = {
    parent: {
      id: '90000000-0000-0000-0000-000000000001',
      email: 'nina@myrank.invalid',
      display_name: 'Nina Miller'
    },
    tutor: {
      id: '90000000-0000-0000-0000-000000000002',
      email: 'sam@myrank.invalid',
      display_name: 'Sam Taylor'
    },
    admin: {
      id: '90000000-0000-0000-0000-000000000003',
      email: 'jordan@myrank.invalid',
      display_name: 'Jordan Wells'
    }
  };
  for (const [role, person] of Object.entries(people)) {
    await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3::jsonb)', [person.id, person.email, JSON.stringify({
      display_name: person.display_name
    })]);
    if (role !== 'parent') await db.query('update public.mr_profiles set role=$1 where id=$2', [role, person.id]);
  }
  const {
    rows: functions
  } = await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'`);
  const allowedFunctions = new Set(functions.map(f => f.proname));
  const {
    rows: arrayParameters
  } = await db.query(`select p.proname,p.proargnames[n.i+1] as name from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace cross join lateral generate_series(0,p.pronargs-1) n(i) join pg_type t on t.oid=p.proargtypes[n.i] where ns.nspname='public' and t.typcategory='A'`);
  const arrayArguments = new Set(arrayParameters.map(p => p.proname + '.' + p.name));
  let queue = Promise.resolve();
  function serial(fn) {
    const next = queue.then(fn);
    queue = next.catch(() => {});
    return next;
  }
  async function callRpc(name, args = {}, person = null) {
    if (!allowedFunctions.has(name) || !/^[a-z][a-z0-9_]*$/.test(name)) throw Object.assign(new Error('Unknown application operation'), {
      code: '42883'
    });
    const entries = Object.entries(args);
    if (entries.some(([k]) => !/^p_[a-z0-9_]+$/.test(k))) throw new Error('Invalid operation parameters');
    return serial(() => db.transaction(async tx => {
      const role = person ? 'authenticated' : 'anon';
      await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true),set_config('request.jwt.claims',$3,true)", [person?.id || '', role, JSON.stringify({
        sub: person?.id,
        role,
        email: person?.email
      })]);
      await tx.exec('set local role ' + role);
      const placeholders = entries.map(([key], i) => key + '=>$' + (i + 1)).join(',');
      const values = entries.map(([key, v]) => Array.isArray(v) && arrayArguments.has(name + '.' + key) ? v : v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
      const result = await tx.query('select public.' + name + '(' + placeholders + ') as result', values);
      return result.rows[0]?.result;
    }));
  }
  const ava = await callRpc('create_learner', {
    p_name: 'Ava',
    p_year_group: 5,
    p_avatar: 'fox'
  }, people.parent);
  const leo = await callRpc('create_learner', {
    p_name: 'Leo',
    p_year_group: 6,
    p_avatar: 'owl'
  }, people.parent);
  await db.query('insert into public.mr_tutor_grants(learner_id,tutor_id,granted_by) values($1,$2,$3),($4,$2,$3)', [ava.id, people.tutor.id, people.parent.id, leo.id]);
  if (allowedFunctions.has('get_school_readiness')) {
    const catalogue = await callRpc('list_target_schools', {}, people.parent);
    const intake = new Date().getFullYear() + Number(new Date().getMonth() >= 8);
    for (const [learner, route, system] of [[ava, 'csse', 'England'], [leo, 'seag', 'Northern Ireland']]) {
      await callRpc('update_school_plan', {
        p_learner_id: learner.id,
        p_school_ids: catalogue.filter(s => s.learning_route === route).slice(0, 3).map(s => s.id),
        p_intake_year: intake,
        p_education_system: system,
        p_exam_language: 'English'
      }, people.parent);
    }
  }
  const boot = await callRpc('app_bootstrap', {}, people.parent);
  // Fictional activity history uses the real answer-saving and marking workflow.
  // A spread of subjects and dates makes the parent overview reviewable.
  for (const [learner, subject, correctCount, days, paperId] of [[ava, 'Mathematics', 5, 12], [ava, 'English', 6, 9], [ava, 'Verbal Reasoning', 5, 6], [ava, 'Non-Verbal Reasoning', 4, 3], [ava, 'Mathematics', 7, 1], [ava, 'English', 7, 0], [leo, 'Mathematics', 6, 8], [leo, 'Verbal Reasoning', 6, 4], [leo, 'English', 5, 1], ...experiences.diagnosticPapers.slice(0, 3).map((id, i) => [ava, 'Mathematics', i, 10 - i * 3, id]), ...experiences.diagnosticPapers.slice(0, 3).map((id, i) => [leo, 'Mathematics', i === 0 ? 5 : 6, 10 - i * 3, id])]) {
    const paper = boot.papers.find(p => paperId ? p.id === paperId : p.subject === subject && p.kind === 'practice');
    if (!paper) continue;
    const attempt = await callRpc('start_attempt', {
      p_learner_id: learner.id,
      p_paper_id: paper.id,
      p_mode: paperId ? 'independent' : 'practice'
    }, people.parent);
    const keys = await db.query('select i.question_version_id,k.correct_answer from public.mr_paper_items i join myrank_private.answer_keys k on k.question_version_id=i.question_version_id where i.paper_id=$1 order by i.position', [paper.id]);
    for (const [i, key] of keys.rows.entries()) await callRpc('save_answer', {
      p_attempt_id: attempt.attempt.id,
      p_question_version_id: key.question_version_id,
      p_answer: i < correctCount ? key.correct_answer : 'ABCD'.replace(key.correct_answer, '')[0],
      p_revision: 1
    }, people.parent);
    await callRpc('submit_attempt', {
      p_attempt_id: attempt.attempt.id,
      p_request_id: crypto.randomUUID()
    }, people.parent);
    await db.query("update public.mr_attempts set started_at=now()-($1::integer*interval '1 day')-interval '15 minutes',submitted_at=now()-($1::integer*interval '1 day')-interval '7 minutes' where id=$2", [days, attempt.attempt.id]);
  }
  const english = boot.papers.find(p => p.subject === 'English');
  if (english) await callRpc('assign_paper', {
    p_learner_id: ava.id,
    p_paper_id: english.id,
    p_note: 'Try these reading questions whenever you feel ready.',
    p_due_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  }, people.tutor);
  const shapes = boot.papers.find(p => p.subject === 'Non-Verbal Reasoning');
  if (shapes) await callRpc('assign_paper', {
    p_learner_id: ava.id,
    p_paper_id: shapes.id,
    p_note: 'A few patterns to explore together.'
  }, people.parent);
  const maths = boot.papers.find(p => p.subject === 'Mathematics' && p.kind === 'practice');
  if (maths) await callRpc('assign_paper', {
    p_learner_id: leo.id,
    p_paper_id: maths.id,
    p_note: 'A short maths practice for this week.'
  }, people.parent);
  // A sample draft for the editorial review. No invented human approval.
  await callRpc('save_question_draft', {
    p_subject: 'Mathematics',
    p_skill: 'Fractions',
    p_stem: 'Which fraction is equal to one half?',
    p_options: [{
      id: 'A',
      text: '2/4'
    }, {
      id: 'B',
      text: '1/4'
    }, {
      id: 'C',
      text: '3/4'
    }, {
      id: 'D',
      text: '1/8'
    }],
    p_correct_answer: 'A',
    p_explanation: 'Two of four equal parts cover the same amount as one of two equal parts.',
    p_provenance: 'Original fictional review example. Educational approval pending.',
    p_difficulty: 'foundation'
  }, people.admin);
  const previewSessionId = randomBytes(8).toString('hex');
  const sessions = new Map();
  function newSession(person) {
    const token = randomBytes(32).toString('hex');
    sessions.set(token, {
      person,
      expires: Date.now() + 3600_000
    });
    return {
      access_token: token,
      refresh_token: token,
      expires_in: 3600,
      user: person
    };
  }
  function current(req) {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const found = sessions.get(token);
    return found && found.expires > Date.now() ? found.person : null;
  }
  async function readBody(req, limit = 65536) {
    let text = '';
    for await (const chunk of req) {
      text += chunk;
      if (Buffer.byteLength(text) > limit) throw new Error('Request is too large');
    }
    return text ? JSON.parse(text) : {};
  }
  function json(res, status, data) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(data));
  }
  const counters = new Map();
  async function handle(req, res, url) {
    if (url.pathname === '/config.js' && url.searchParams.get('live') !== '1') {
      const host = req.headers.host;
      res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
      res.end('window.MYRANK_CONFIG = ' + JSON.stringify({
        supabaseUrl: 'http://' + host + '/__preview',
        publishableKey: 'local-preview-only',
        appName: 'MyRank',
        environment: 'preview',
        previewMode: true,
        previewSessionId,
        sampleContent: true,
        aiConfigured: false,
        aiUrl: '',
        supportEmail: ''
      }) + ';');
      return true;
    }
    if (url.pathname === '/config.js') return false;
    if (!url.pathname.startsWith('/__preview/')) return false;
    const host = req.headers.host || '';
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host) || req.headers['sec-fetch-site'] === 'cross-site' || req.headers.origin && req.headers.origin !== 'http://' + host) {
      json(res, 403, {
        message: 'Preview requests must originate on this local site'
      });
      return true;
    }
    const endpoint = url.pathname.slice('/__preview'.length);
    const bucket = Math.floor(Date.now() / 60000);
    const count = counters.get(bucket) || 0;
    counters.clear();
    counters.set(bucket, count + 1);
    if (count > 2000) {
      json(res, 429, {
        message: 'Please wait a moment before making more preview requests.'
      });
      return true;
    }
    try {
      if (endpoint === '/scan' && req.method === 'POST') {
        const {
          image,
          p_child_token
        } = await readBody(req, 2010000);
        const check = p_action => callRpc('training_credits', {
          p_child_token,
          p_action
        });
        const balance = await check('balance');
        if (balance.locked || balance.remaining < 3) throw Error('Scan unavailable');
        const {
          scanQuestion
        } = await import('./scan.mjs');
        const text = await scanQuestion(image);
        const credits = await check('scan');
        if (!credits.ok) throw Error('Scan unavailable');
        json(res, 200, {
          text,
          credits
        });
        return true;
      }
      if (endpoint === '/session' && req.method === 'POST') {
        const {
          role
        } = await readBody(req);
        if (role === 'child') {
          const child = await callRpc('open_child_session', {
            p_learner_id: ava.id
          }, people.parent);
          json(res, 200, {
            child
          });
        } else if (Object.hasOwn(people, role)) json(res, 200, {
          session: newSession(people[role])
        });else json(res, 400, {
          message: 'Choose Child, Parent, Tutor or Admin.'
        });
        return true;
      }
      if (endpoint === '/auth/v1/logout' && req.method === 'POST') {
        sessions.delete((req.headers.authorization || '').replace(/^Bearer /, ''));
        json(res, 200, {});
        return true;
      }
      if (endpoint === '/auth/v1/user' && req.method === 'GET') {
        const person = current(req);
        json(res, person ? 200 : 401, person || {
          message: 'Choose a preview profile.'
        });
        return true;
      }
      if (endpoint === '/auth/v1/token' && req.method === 'POST') {
        const body = await readBody(req);
        const session = sessions.get(body.refresh_token);
        if (url.searchParams.get('grant_type') === 'refresh_token' && session) {
          json(res, 200, newSession(session.person));
          return true;
        }
        json(res, 400, {
          message: 'This is the fictional preview. Use the profile buttons above, or open Live sign-in.'
        });
        return true;
      }
      if (endpoint.startsWith('/auth/')) {
        json(res, 400, {
          message: 'Accounts and email are not created in the fictional preview. Open Live sign-in to use the connected account flow.'
        });
        return true;
      }
      if (endpoint.startsWith('/rest/v1/rpc/') && req.method === 'POST') {
        const name = endpoint.slice('/rest/v1/rpc/'.length);
        const args = await readBody(req);
        const result = await callRpc(name, args, current(req));
        json(res, 200, result);
        return true;
      }
      json(res, 404, {
        message: 'This preview endpoint does not exist.'
      });
      return true;
    } catch (e) {
      json(res, e.code === '42501' ? 403 : e.code === '42883' ? 404 : 400, {
        message: e.message || 'The preview operation failed',
        code: e.code || 'PREVIEW_ERROR'
      });
      return true;
    }
  }
  return {
    handle,
    callRpc,
    inspection: inspection ? db : undefined,
    close: () => db.close(),
    people,
    learners: {
      ava,
      leo
    }
  };
}
