import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
test('disabled server timing discards legacy observations while accepted answers still save', async () => {
  const p = await createLocalPreview({
    inspection: true
  });
  try {
    const db = p.inspection,
      rpc = (n, args = {}) => p.callRpc(n, args, p.people.parent);
    const l = await rpc('create_learner', {
      p_name: 'Optional observations QA',
      p_year_group: 5,
      p_avatar: 'fox'
    });
    const paper = (await rpc('app_bootstrap')).papers[0];
    const a = await rpc('start_attempt', {
      p_learner_id: l.id,
      p_paper_id: paper.id,
      p_mode: 'practice'
    });
    await db.query("update myrank_private.feature_flags set enabled=false where name='learning_telemetry'");
    const before = (await db.query('select count(*)::int as n from public.mr_learning_events')).rows[0].n;
    const observation = await rpc('record_learning_events', {
      p_attempt_id: a.attempt.id,
      p_events: [{
        id: crypto.randomUUID(),
        session_id: crypto.randomUUID(),
        sequence: 1,
        question_version_id: a.questions[0].id,
        kind: 'view',
        active_ms: 0,
        elapsed_ms: 0,
        visible: true
      }]
    });
    assert.equal(observation.disabled, true);
    assert.equal(observation.closed, true);
    assert.equal(observation.accepted, 0);
    assert.equal((await db.query('select count(*)::int as n from public.mr_learning_events')).rows[0].n, before);
    await rpc('save_answer', {
      p_attempt_id: a.attempt.id,
      p_question_version_id: a.questions[0].id,
      p_answer: 'A',
      p_revision: 1
    });
    assert.equal((await db.query('select count(*)::int as n from public.mr_responses where attempt_id=$1', [a.attempt.id])).rows[0].n, 1);
  } finally {
    await p.close();
  }
});
test('operator correction and dry-run erasure preserve other families and remove scoped active records', async () => {
  const p = await createLocalPreview({
    inspection: true
  });
  try {
    const db = p.inspection,
      rpc = (n, args = {}) => p.callRpc(n, args, p.people.parent);
    const l = await rpc('create_learner', {
      p_name: 'Disposable privacy learner',
      p_year_group: 5,
      p_avatar: 'fox'
    });
    const paper = (await rpc('app_bootstrap')).papers[0];
    const a = await rpc('start_attempt', {
      p_learner_id: l.id,
      p_paper_id: paper.id,
      p_mode: 'practice'
    });
    await rpc('save_answer', {
      p_attempt_id: a.attempt.id,
      p_question_version_id: a.questions[0].id,
      p_answer: 'A',
      p_revision: 1
    });
    await rpc('submit_attempt', {
      p_attempt_id: a.attempt.id,
      p_request_id: crypto.randomUUID()
    });
    await rpc('open_child_session', {
      p_learner_id: l.id
    });
    await rpc('assign_paper', {
      p_learner_id: l.id,
      p_paper_id: paper.id,
      p_note: 'Disposable private note'
    });
    const request = await rpc('request_privacy_action', {
      p_learner_id: l.id,
      p_kind: 'delete'
    });
    const exported = await rpc('export_learner_data', {
      p_learner_id: l.id
    });
    assert.equal(exported.learner.id, l.id);
    assert.equal(exported.attempts.length, 1);
    await assert.rejects(db.query('select myrank_private.correct_learner_record($1,$2,$3,$4)', [l.id, 'Changed', 5, '']), /instruction/);
    await db.query('select myrank_private.correct_learner_record($1,$2,$3,$4)', [l.id, 'Corrected privacy learner', 6, 'LOCAL-PRIVACY-QA-CORRECTION']);
    assert.equal((await rpc('export_learner_data', {
      p_learner_id: l.id
    })).learner.display_name, 'Corrected privacy learner');
    const before = (await db.query('select count(*)::int as n from public.mr_learners')).rows[0].n;
    const dry = (await db.query('select myrank_private.erase_learner_record($1,$2) as result', [l.id, 'LOCAL-PRIVACY-QA-ERASURE'])).rows[0].result;
    assert.equal(dry.dry_run, true);
    assert.equal(dry.attempts_with_cascades, 1);
    assert.equal((await db.query('select count(*)::int as n from public.mr_learners')).rows[0].n, before);
    await db.query('select myrank_private.erase_learner_record($1,$2,false)', [l.id, 'LOCAL-PRIVACY-QA-ERASURE']);
    assert.equal((await db.query('select count(*)::int as n from public.mr_learners')).rows[0].n, before - 1);
    assert.equal((await db.query('select count(*)::int as n from public.mr_attempts where learner_id=$1', [l.id])).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int as n from public.mr_responses where attempt_id=$1', [a.attempt.id])).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int as n from myrank_private.child_sessions where learner_id=$1', [l.id])).rows[0].n, 0);
    assert.equal((await db.query('select count(*)::int as n from public.mr_learners where id=$1', [p.learners.ava.id])).rows[0].n, 1);
    const receipt = (await db.query('select learner_id,status from public.mr_privacy_requests where id=$1', [request.id])).rows[0];
    assert.equal(receipt.learner_id, null);
    assert.equal(receipt.status, 'completed');
    const grants = (await db.query("select has_function_privilege('authenticated','myrank_private.erase_learner_record(uuid,text,boolean)','execute') as allowed")).rows[0];
    assert.equal(grants.allowed, false);
    await assert.rejects(rpc('export_learner_data', {
      p_learner_id: l.id
    }), /denied/);
  } finally {
    await p.close();
  }
});
