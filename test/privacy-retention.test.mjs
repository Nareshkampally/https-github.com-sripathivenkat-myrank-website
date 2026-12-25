import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
test('pilot closure blocks new enrolment but allows authorised withdrawal', async () => {
  const p = await createLocalPreview({
    inspection: true
  });
  try {
    const db = p.inspection,
      args = {
        p_learner_id: p.learners.ava.id,
        p_protocol: 'LOCAL-PRIVACY-PILOT-QA',
        p_purpose: 'A clearly described synthetic local test protocol, not a real child study.',
        p_enabled: true
      };
    await p.callRpc('set_learning_pilot_participation', args, p.people.parent);
    await db.query("update myrank_private.feature_flags set enabled=false where name='learning_pilot'");
    await assert.rejects(p.callRpc('set_learning_pilot_participation', {
      ...args,
      p_protocol: 'LOCAL-NEW-PILOT-QA'
    }, p.people.parent), /not enabled/);
    assert.equal((await p.callRpc('set_learning_pilot_participation', {
      ...args,
      p_enabled: false
    }, p.people.parent)).enabled, false);
    await assert.rejects(p.callRpc('set_learning_pilot_participation', {
      ...args,
      p_enabled: false
    }, p.people.tutor), /parent or guardian/);
  } finally {
    await p.close();
  }
});
test('retention dry run and hold preserve records; execution removes expired data while keeping live work', async () => {
  const p = await createLocalPreview({
    inspection: true
  });
  try {
    const db = p.inspection,
      rpc = (n, a = {}) => p.callRpc(n, a, p.people.parent);
    const learner = p.learners.ava.id,
      person = p.people.parent.id,
      paper = (await rpc('app_bootstrap')).papers[0];
    const a = await rpc('start_attempt', {
        p_learner_id: learner,
        p_paper_id: paper.id,
        p_mode: 'practice'
      }),
      qid = a.questions[0].id;
    await rpc('save_answer', {
      p_attempt_id: a.attempt.id,
      p_question_version_id: qid,
      p_answer: 'A',
      p_revision: 1
    });
    const oldEvent = crypto.randomUUID(),
      newEvent = crypto.randomUUID(),
      session = crypto.randomUUID();
    await rpc('record_learning_events', {
      p_attempt_id: a.attempt.id,
      p_events: [oldEvent, newEvent].map((id, i) => ({
        id,
        session_id: session,
        sequence: i + 1,
        question_version_id: qid,
        kind: 'view',
        active_ms: 0,
        elapsed_ms: 0,
        visible: true
      }))
    });
    await db.query("update public.mr_learning_events set received_at=now()-interval '40 days' where id=$1", [oldEvent]);
    const oldSession = crypto.randomUUID(),
      liveSession = crypto.randomUUID(),
      revoked = crypto.randomUUID();
    await db.query("insert into myrank_private.child_sessions(id,token_hash,learner_id,parent_id,expires_at,created_at) values($1,$2,$3,$4,now()-interval '10 days',now()-interval '20 days'),($5,$6,$3,$4,now()+interval '1 hour',now())", [oldSession, 'a'.repeat(64), learner, person, liveSession, 'b'.repeat(64)]);
    await db.query("insert into myrank_private.child_sessions(id,token_hash,learner_id,parent_id,expires_at,revoked_at,created_at) values($1,$2,$3,$4,now()+interval '1 hour',now()-interval '10 days',now()-interval '20 days')", [revoked, 'c'.repeat(64), learner, person]);
    const oldInvite = crypto.randomUUID(),
      liveInvite = crypto.randomUUID();
    await db.query("insert into myrank_private.invitations(id,token_hash,learner_id,email,kind,created_by,expires_at,created_at) values($1,$2,$3,'qa@disposable.invalid','tutor',$4,now()-interval '40 days',now()-interval '50 days'),($5,$6,$3,'qa2@disposable.invalid','tutor',$4,now()+interval '1 day',now())", [oldInvite, 'd'.repeat(64), learner, person, liveInvite, 'e'.repeat(64)]);
    const audit = (await db.query("insert into myrank_private.audit_events(action,occurred_at) values('retention.qa.old',now()-interval '100 days'),('privacy.qa.recent',now()-interval '100 days'),('privacy.qa.old',now()-interval '3 years') returning id,action")).rows;
    const closed = await rpc('request_privacy_action', {
      p_learner_id: learner,
      p_kind: 'export'
    });
    await db.query("update public.mr_privacy_requests set status='completed' where id=$1", [closed.id]);
    assert.ok((await db.query('select resolved_at from public.mr_privacy_requests where id=$1', [closed.id])).rows[0].resolved_at);
    await db.query("update public.mr_privacy_requests set created_at=now()-interval '3 years 1 day',resolved_at=now()-interval '3 years' where id=$1", [closed.id]);
    const open = await rpc('request_privacy_action', {
      p_learner_id: learner,
      p_kind: 'delete'
    });
    await db.query("update public.mr_privacy_requests set created_at=now()-interval '3 years' where id=$1", [open.id]);
    const dry = (await db.query('select myrank_private.apply_privacy_retention() as result')).rows[0].result;
    assert.equal(dry.dry_run, true);
    assert.equal(dry.eligible.raw_timing, 1);
    assert.ok(dry.eligible.child_sessions >= 2);
    assert.equal((await db.query('select count(*)::int as n from public.mr_learning_events where id=$1', [oldEvent])).rows[0].n, 1);
    await db.query("update myrank_private.feature_flags set enabled=true where name='privacy_retention_hold'");
    assert.equal((await db.query('select myrank_private.apply_privacy_retention(false) as result')).rows[0].result.held, true);
    assert.equal((await db.query('select count(*)::int as n from myrank_private.child_sessions where id=$1', [oldSession])).rows[0].n, 1);
    await db.query("update myrank_private.feature_flags set enabled=false where name='privacy_retention_hold'");
    await db.query('select myrank_private.apply_privacy_retention(false)');
    for (const id of [oldSession, revoked]) assert.equal((await db.query('select count(*)::int as n from myrank_private.child_sessions where id=$1', [id])).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int as n from myrank_private.child_sessions where id=$1', [liveSession])).rows[0].n, 1);
    assert.equal((await db.query('select count(*)::int as n from myrank_private.invitations where id=$1', [oldInvite])).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int as n from myrank_private.invitations where id=$1', [liveInvite])).rows[0].n, 1);
    for (const [id, count] of [[oldEvent, 0], [newEvent, 1]]) assert.equal((await db.query('select count(*)::int as n from public.mr_learning_events where id=$1', [id])).rows[0].n, count);
    for (const row of audit) assert.equal((await db.query('select count(*)::int as n from myrank_private.audit_events where id=$1', [row.id])).rows[0].n, row.action === 'privacy.qa.recent' ? 1 : 0);
    assert.equal((await db.query('select count(*)::int as n from public.mr_privacy_requests where id=$1', [closed.id])).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int as n from public.mr_privacy_requests where id=$1', [open.id])).rows[0].n, 1);
    assert.equal((await db.query('select count(*)::int as n from public.mr_responses where attempt_id=$1', [a.attempt.id])).rows[0].n, 1);
    assert.equal((await db.query('select count(*)::int as n from public.mr_learners where id=$1', [learner])).rows[0].n, 1);
    for (const role of ['anon', 'authenticated', 'service_role']) assert.equal((await db.query("select has_function_privilege($1,'myrank_private.apply_privacy_retention(boolean)','execute') as allowed", [role])).rows[0].allowed, false);
    await assert.rejects(db.query('select myrank_private.apply_privacy_retention(null)'), /explicitly/);
  } finally {
    await p.close();
  }
});
