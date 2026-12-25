import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
test('riddle reveal and family training budget', async t => {
  const preview = await createLocalPreview({
    inspection: true
  });
  t.after(() => preview.close());
  const {
    callRpc,
    people,
    learners,
    inspection
  } = preview;
  const session = async learner => (await callRpc('open_child_session', {
    p_learner_id: learner.id
  }, people.parent)).token;
  const token = await session(learners.ava),
    sibling = await session(learners.leo);
  const rpc = (name, args = {}) => callRpc(name, {
    p_child_token: token,
    ...args
  });
  const daily = await rpc('get_daily_riddle');
  const reveal = id => rpc('reveal_daily_riddle', {
    p_day: daily.day,
    p_riddle_id: id
  });
  assert.ok((await reveal(daily.riddle.id)).answer);
  assert.deepEqual(await reveal(daily.riddle.id + 1), {});
  assert.deepEqual(await rpc('get_daily_riddle'), daily);
  const spend = (p_action, p_child_token = token) => rpc('training_credits', {
    p_action,
    p_child_token
  });
  await assert.rejects(spend('balance', 'invalid'));
  await assert.rejects(spend('free'));
  assert.equal((await spend('scan')).remaining, 17);
  assert.equal((await spend('reply', sibling)).remaining, 16);
  for (const [plan, cap] of [['starter', 20], ['practice-plus', 500], ['family', 1200]]) {
    await inspection.query('update myrank_private.ai_accounts set plan=$1,used=$2', [plan, cap - 1]);
    assert.equal((await spend('scan')).ok, false);
    const replies = await Promise.all([spend('reply'), spend('reply', sibling)]);
    assert.equal(replies.filter(r => r.ok).length, 1);
    assert.equal((await spend('balance')).remaining, 0);
    await inspection.exec("update myrank_private.ai_accounts set period='2020-01-01'");
    assert.equal((await spend('balance')).remaining, cap);
  }
  const paper = (await rpc('app_bootstrap')).papers.find(p => p.kind === 'practice');
  await rpc('start_attempt', {
    p_learner_id: learners.ava.id,
    p_paper_id: paper.id,
    p_mode: 'independent'
  });
  assert.equal((await spend('reply')).locked, true);
});
