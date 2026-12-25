import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createLocalPreview } from '../scripts/local-preview.mjs';
test('applying the mock content boundary protects already-warm start/get/advance callers', async () => {
  const p = await createLocalPreview({
    inspection: true,
    migrationCeiling: '202611050011_publication_integrity.sql'
  });
  try {
    const rpc = (name, args = {}) => p.callRpc(name, args, p.people.parent),
      learner = p.learners.ava.id,
      boot = await rpc('app_bootstrap'),
      paper = boot.papers.find(p => p.kind === 'mock');
    const initial = await rpc('start_attempt', {
        p_learner_id: learner,
        p_paper_id: paper.id,
        p_mode: 'timed'
      }),
      id = initial.attempt.id;
    assert.ok(initial.questions[16].stem);
    await rpc('get_attempt', {
      p_attempt_id: id
    });
    await rpc('advance_mock_section', {
      p_attempt_id: id,
      p_expected_section: 1
    });
    await p.inspection.exec(await readFile(new URL('../supabase/migrations/202611050012_mock_content_boundary.sql', import.meta.url), 'utf8'));
    const resumed = await rpc('get_attempt', {
      p_attempt_id: id
    });
    assert.equal(resumed.questions[16].stem, undefined);
    assert.ok(resumed.questions[8].stem);
    const started = await rpc('start_attempt', {
      p_learner_id: learner,
      p_paper_id: paper.id,
      p_mode: 'timed'
    });
    assert.equal(started.questions[16].options, undefined);
    assert.ok(started.questions[8].options);
    const advanced = await rpc('advance_mock_section', {
      p_attempt_id: id,
      p_expected_section: 2
    });
    assert.ok(advanced.questions[16].stem);
    assert.equal(advanced.questions[24].stem, undefined);
    assert.equal(advanced.questions[0].stem, undefined);
  } finally {
    await p.close();
  }
});
