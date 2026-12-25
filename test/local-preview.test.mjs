import { createTestTransport } from './http-transport.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
const preview = await createLocalPreview({
  inspection: true
});
const server = createServer({
  preview
});
const transport = createTestTransport(server),
  {
    base,
    fetch
  } = transport;
test.after(async () => {
  await transport.close();
  await preview.close();
});
async function post(endpoint, body = {}, token) {
  const res = await fetch(base + '/__preview' + endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? {
        Authorization: 'Bearer ' + token
      } : {})
    },
    body: JSON.stringify(body)
  });
  return {
    status: res.status,
    data: await res.json()
  };
}
const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);
test('daily riddles stay private and share a three-solve limit across visits, with a London-day reset', async () => {
  const bank = await preview.inspection.query('select count(*)::int as count,count(distinct prompt)::int as unique from myrank_private.daily_riddles');
  assert.deepEqual(bank.rows, [{
    count: 1000,
    unique: 1000
  }]);
  const {
    child
  } = (await post('/session', {
    role: 'child'
  })).data;
  const token = {
    p_child_token: child.token
  };
  const get = () => rpc('get_daily_riddle', token);
  const submit = (state, answer) => rpc('submit_daily_riddle', {
    ...token,
    p_riddle_id: state.riddle.id,
    p_day: state.day,
    p_answer: answer
  });
  assert.equal((await rpc('get_daily_riddle', {
    p_child_token: 'x'.repeat(64)
  })).status, 403);
  const first = (await get()).data;
  assert.equal(first.riddle.id, 1);
  assert.deepEqual(Object.keys(first.riddle).sort(), ['id', 'prompt']);
  assert.equal((await submit(first, 'unknown')).data.status, 'try_again');
  assert.deepEqual((await get()).data, first);
  const second = (await submit(first, 'A SHADOW!')).data;
  assert.equal(second.solved, 1);
  assert.equal(second.riddle.id, 2);
  assert.equal((await submit(first, 'shadow')).data.status, 'changed');
  const third = (await submit(second, 'sixteen cm')).data;
  assert.equal(third.riddle.id, 3);
  const done = (await submit(third, '8')).data;
  assert.equal(done.solved, 3);
  assert.equal(done.riddle, null);
  assert.equal((await submit(third, '8')).data.status, 'changed');
  const other = await preview.callRpc('open_child_session', {
    p_learner_id: preview.learners.leo.id
  }, preview.people.parent);
  assert.equal((await rpc('get_daily_riddle', {
    p_child_token: other.token
  })).data.solved, 0);
  await preview.inspection.query('update myrank_private.learner_riddle_progress set riddle_day=riddle_day-1 where learner_id=$1', [preview.learners.ava.id]);
  const tomorrow = (await get()).data;
  assert.equal(tomorrow.solved, 0);
  assert.equal(tomorrow.riddle.id, 4);
  assert.equal((await submit({
    ...tomorrow,
    day: '2000-01-01'
  }, 'anchor')).data.status, 'changed');
});
test('local default is labelled preview while live entry retains real configuration', async () => {
  const config = await (await fetch(base + '/config.js')).text();
  assert.match(config, /'?previewMode'?"?:true/);
  assert.match(config, /local-preview-only/);
  assert.doesNotMatch(config, /sb_secret|sb_publishable/);
  const liveConfig = await (await fetch(base + '/config.js?live=1')).text();
  assert.match(liveConfig, /sb_publishable/);
  assert.doesNotMatch(liveConfig, /previewMode/);
  const liveIndex = await (await fetch(base + '/?live=1')).text();
  assert.match(liveIndex, /config.js\?live=1/);
  const health = await (await fetch(base + '/.well-known/health')).json();
  assert.equal(health.mode, 'local-preview');
});
test('all four fictional profiles work, with real child and tutor permission restrictions', async () => {
  const child = await post('/session', {
    role: 'child'
  });
  assert.equal(child.status, 200);
  assert.ok(child.data.child.token);
  assert.equal(child.data.session, undefined);
  const boot = await rpc('app_bootstrap', {
    p_child_token: child.data.child.token
  });
  assert.equal(boot.status, 200);
  assert.equal(boot.data.profile.role, 'learner');
  assert.equal(boot.data.learners[0].display_name, 'Ava');
  assert.equal(boot.data.learners.length, 1);
  assert.equal((await rpc('get_admin_overview', {
    p_child_token: child.data.child.token
  })).status, 404); // no such privileged overload
  assert.equal((await rpc('get_admin_overview', {})).status, 403);
  const parent = (await post('/session', {
    role: 'parent'
  })).data.session;
  const family = (await rpc('app_bootstrap', {}, parent.access_token)).data;
  assert.equal(family.learners.length, 2);
  assert.ok(family.recent_attempts.length >= 2);
  const tutor = (await post('/session', {
    role: 'tutor'
  })).data.session;
  assert.equal((await rpc('app_bootstrap', {}, tutor.access_token)).data.profile.role, 'tutor');
  assert.equal((await rpc('get_admin_overview', {}, tutor.access_token)).status, 403);
  const admin = (await post('/session', {
    role: 'admin'
  })).data.session;
  assert.equal((await rpc('get_admin_overview', {}, admin.access_token)).status, 200);
  assert.equal((await post('/session', {
    role: 'service_role'
  })).status, 400);
});
test('preview answer saving and results use the real marking workflow, not browser scores', async () => {
  const {
    child
  } = (await post('/session', {
    role: 'child'
  })).data;
  const context = {
    p_child_token: child.token
  };
  const boot = (await rpc('app_bootstrap', context)).data;
  const started = await rpc('start_attempt', {
    ...context,
    p_learner_id: child.learner.id,
    p_paper_id: boot.papers[0].id,
    p_mode: 'practice'
  });
  assert.equal(started.status, 200);
  const attempt = started.data;
  assert.doesNotMatch(JSON.stringify(attempt), /correct_answer/);
  const questions = attempt.questions || attempt.items || attempt.attempt.questions;
  assert.ok(questions?.length, 'Attempt has question items');
  const first = questions[0];
  const saved = await rpc('save_answer', {
    ...context,
    p_attempt_id: attempt.attempt.id,
    p_question_version_id: first.question_version_id || first.id,
    p_answer: 'A',
    p_revision: 1
  });
  assert.equal(saved.status, 200);
  const requestId = crypto.randomUUID();
  const submitted = await rpc('submit_attempt', {
    ...context,
    p_attempt_id: attempt.attempt.id,
    p_request_id: requestId
  });
  assert.equal(submitted.status, 200);
  assert.ok([0, 1].includes(submitted.data.result.raw_score));
  const duplicate = await rpc('submit_attempt', {
    ...context,
    p_attempt_id: attempt.attempt.id,
    p_request_id: requestId
  });
  const {
      server_now: clock1,
      ...immutable1
    } = submitted.data,
    {
      server_now: clock2,
      ...immutable2
    } = duplicate.data;
  assert.deepEqual(immutable2, immutable1);
  assert.ok(Date.parse(clock2) >= Date.parse(clock1));
});
test('preview endpoints reject cross-site calls and never create or email accounts', async () => {
  const res = await fetch(base + '/__preview/session', {
    method: 'POST',
    headers: {
      Origin: 'https://example.invalid',
      'Content-Type': 'application/json'
    },
    body: '{"role":"admin"}'
  });
  assert.equal(res.status, 403);
  const signup = await post('/auth/v1/signup', {
    email: 'someone@example.invalid',
    password: 'fictional'
  });
  assert.equal(signup.status, 400);
  assert.match(signup.data.message, /not created/);
  assert.equal((await rpc('run_housekeeping', {})).status, 403);
});
test('a child can save their own appearance and keeps it in a fresh session', async () => {
  const {
    child
  } = (await post('/session', {
    role: 'child'
  })).data;
  const parent = (await post('/session', {
    role: 'parent'
  })).data.session;
  const before = (await rpc('app_bootstrap', {}, parent.access_token)).data.learners;
  const appearance = {
    p_avatar: 'dragon',
    p_theme: 'dragon'
  };
  const saved = await rpc('save_child_appearance', {
    ...appearance,
    p_child_token: child.token
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data, {
    avatar: 'dragon',
    theme: 'dragon'
  });
  const invalid = await rpc('save_child_appearance', {
    ...appearance,
    p_theme: 'unknown',
    p_child_token: child.token
  });
  assert.equal(invalid.status, 400);
  const {
    child: reopened
  } = (await post('/session', {
    role: 'child'
  })).data;
  assert.equal(reopened.learner.avatar, 'dragon');
  assert.equal(reopened.learner.theme, 'dragon');
  const after = (await rpc('app_bootstrap', {}, parent.access_token)).data.learners;
  assert.deepEqual(after.find(learner => learner.id !== child.learner.id), before.find(learner => learner.id !== child.learner.id));
  assert.equal((await rpc('save_child_appearance', {
    ...appearance,
    p_child_token: child.token
  })).status, 403);
});
test('student setup saves a username and look atomically for the scoped learner', async () => {
  const {
    child
  } = (await post('/session', {
    role: 'child'
  })).data;
  const parent = (await post('/session', {
    role: 'parent'
  })).data.session;
  const setup = {
    p_username: 'Dragon_42',
    p_avatar: 'hedgehog',
    p_theme: 'dragon',
    p_child_token: child.token
  };
  assert.equal((await rpc('complete_learner_onboarding', {
    ...setup,
    p_child_token: null
  })).status, 403);
  assert.equal((await rpc('complete_learner_onboarding', {
    ...setup,
    p_username: '<Ava>'
  })).status, 400);
  assert.equal((await rpc('complete_learner_onboarding', {
    ...setup,
    p_theme: 'unknown'
  })).status, 400);
  const before = (await rpc('app_bootstrap', {}, parent.access_token)).data.learners;
  assert.equal(before.find(learner => learner.id === child.learner.id).username, null);
  assert.deepEqual((await rpc('complete_learner_onboarding', setup)).data, {
    username: 'Dragon_42',
    avatar: 'hedgehog',
    theme: 'dragon'
  });
  const {
    child: reopened
  } = (await post('/session', {
    role: 'child'
  })).data;
  assert.equal(reopened.learner.username, 'Dragon_42');
  assert.equal(reopened.learner.display_name, 'Ava');
  const after = (await rpc('app_bootstrap', {}, parent.access_token)).data.learners;
  assert.deepEqual(after.find(learner => learner.id !== child.learner.id), before.find(learner => learner.id !== child.learner.id));
});
test('tutor onboarding needs a valid tutor invitation for the confirmed recipient', async () => {
  const addUser = async (email, accountType) => {
    const person = {
      id: crypto.randomUUID(),
      email
    };
    await preview.inspection.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3::jsonb)', [person.id, email, JSON.stringify({
      display_name: 'Review user',
      account_type: accountType
    })]);
    return person;
  };
  const tutor = await addUser('new-tutor@myrank.invalid', 'tutor');
  const stranger = await addUser('other-adult@myrank.invalid', 'admin');
  const boot = await preview.callRpc('app_bootstrap', {}, tutor);
  assert.equal(boot.profile.role, 'tutor');
  assert.equal(boot.learners.length, 0);
  assert.equal((await preview.callRpc('app_bootstrap', {}, stranger)).profile.role, 'parent');
  const invite = kind => preview.callRpc('create_relationship_invite', {
    p_learner_id: preview.learners.ava.id,
    p_email: tutor.email,
    p_kind: kind
  }, preview.people.parent);
  const guardian = await invite('guardian');
  await assert.rejects(preview.callRpc('accept_tutor_onboarding_invite', {
    p_token: guardian.token
  }, tutor), /for a guardian/);
  assert.equal((await preview.callRpc('app_bootstrap', {}, tutor)).learners.length, 0);
  const match = await invite('tutor');
  await assert.rejects(preview.callRpc('accept_tutor_onboarding_invite', {
    p_token: match.token
  }, stranger), /Invitation unavailable/);
  const accepted = await preview.callRpc('accept_tutor_onboarding_invite', {
    p_token: match.token
  }, tutor);
  assert.equal(accepted.kind, 'tutor');
  const linked = await preview.callRpc('app_bootstrap', {}, tutor);
  assert.deepEqual(linked.learners.map(learner => learner.id), [preview.learners.ava.id]);
});
test('parent creates a private, editable target-school plan and independent child login', async () => {
  const parent = preview.people.parent;
  const tutor = preview.people.tutor;
  const schools = await preview.callRpc('list_target_schools', {}, parent);
  const {
    rows: [clock]
  } = await preview.inspection.query("select extract(year from (now() at time zone 'Europe/London')+interval '4 months')::int as intake");
  assert.equal(schools.length, 229);
  assert.equal(schools.filter(s => s.nation === 'Northern Ireland').length, 66);
  assert.equal(schools.filter(s => s.learning_route === 'csse').length, 7);
  assert.equal(schools.filter(s => s.learning_route === 'seag').length, 60);
  const csse = schools.filter(s => s.learning_route === 'csse').slice(0, 2).map(s => s.id);
  const seag = schools.find(s => s.learning_route === 'seag').id;
  await assert.rejects(preview.callRpc('list_target_schools', {}, tutor), /Access denied/i);
  const input = {
    p_name: 'Juniper',
    p_year_group: 5,
    p_school_ids: [...csse, seag],
    p_intake_year: clock.intake,
    p_education_system: 'England',
    p_exam_language: 'English',
    p_username: 'juniper_example',
    p_password: 'fictional-preview-123'
  };
  await assert.rejects(preview.callRpc('create_target_learner', {
    ...input,
    p_school_ids: [seag, seag]
  }, parent), /distinct target schools/);
  await assert.rejects(preview.callRpc('create_target_learner', {
    ...input,
    p_password: 'short'
  }, parent), /at least 12/);
  const learner = await preview.callRpc('create_target_learner', input, parent);
  await assert.rejects(preview.callRpc('create_target_learner', {
    ...input,
    p_name: 'Duplicate'
  }, parent), /username is unavailable/);
  const family = await preview.callRpc('app_bootstrap', {}, parent);
  assert.equal(family.learners.filter(l => l.display_name === 'Duplicate').length, 0);
  assert.equal(family.learners.some(l => l.username === input.p_username), false);
  assert.deepEqual(await preview.callRpc('child_sign_in', {
    p_username: input.p_username,
    p_password: 'incorrect-password'
  }), {
    authenticated: false
  });
  const child = await preview.callRpc('child_sign_in', {
    p_username: input.p_username.toUpperCase(),
    p_password: input.p_password
  });
  assert.equal(child.learner.id, learner.id);
  assert.equal(child.learner.appearance_ready_at, null);
  assert.equal(child.learner.username, null);
  await preview.callRpc('save_child_appearance', {
    p_avatar: 'dragon',
    p_theme: 'ocean',
    p_child_token: child.token
  });
  const view = await preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }, parent);
  assert.equal(view.credential_username, input.p_username);
  assert.deepEqual(view.schools.map(s => s.id), input.p_school_ids);
  assert.ok(view.schools.every(s => s.evidence.state === 'unavailable'));
  assert.ok(!JSON.stringify(view).includes(input.p_password));
  const practice = await preview.callRpc('get_target_practice', {
    p_child_token: child.token
  });
  assert.equal(practice.length, 2);
  assert.ok(practice.every(track => track.paper_ids.length > 0));
  const titles = Object.fromEntries(family.papers.map(p => [p.id, p.title]));
  assert.ok(practice.find(track => track.route.includes('CSSE')).paper_ids.some(id => titles[id].includes('CSSE skills practice')));
  assert.ok(practice.find(track => track.route.includes('SEAG')).paper_ids.some(id => titles[id].includes('SEAG skills practice')));
  await assert.rejects(preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }, tutor), /Access denied/i);
  await assert.rejects(preview.callRpc('manage_child_credential', {
    p_learner_id: learner.id
  }, tutor), /Access denied/i);
  await assert.rejects(preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }), /permission denied/i);
  const stranger = {
    id: '53000000-0000-0000-0000-000000000003',
    email: 'outside-family@myrank.invalid'
  };
  await preview.inspection.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [stranger.id, stranger.email]);
  await assert.rejects(preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }, stranger), /Access denied/i);
  const change = {
    p_learner_id: learner.id,
    p_school_ids: csse,
    p_intake_year: clock.intake,
    p_education_system: 'England',
    p_exam_language: 'English'
  };
  await assert.rejects(preview.callRpc('update_school_plan', change, stranger), /Access denied/i);
  assert.deepEqual(await preview.callRpc('update_school_plan', change, parent), {
    complete: false
  });
  assert.deepEqual(await preview.callRpc('get_target_practice', {
    p_child_token: child.token
  }), []);
  const newPassword = 'different-child-password';
  await preview.callRpc('manage_child_credential', {
    p_learner_id: learner.id,
    p_username: input.p_username,
    p_password: newPassword
  }, parent);
  await assert.rejects(preview.callRpc('get_target_practice', {
    p_child_token: child.token
  }), /session expired/i);
  assert.deepEqual(await preview.callRpc('child_sign_in', {
    p_username: input.p_username,
    p_password: input.p_password
  }), {
    authenticated: false
  });
  const reopened = await preview.callRpc('child_sign_in', {
    p_username: input.p_username,
    p_password: newPassword
  });
  assert.ok(reopened.learner.appearance_ready_at);
  assert.equal(reopened.learner.theme, 'ocean');
  await preview.callRpc('manage_child_credential', {
    p_learner_id: learner.id
  }, parent);
  await assert.rejects(preview.callRpc('get_target_practice', {
    p_child_token: reopened.token
  }), /session expired/i);
});
test('readiness uses reviewed fresh timed evidence, separate days and a stability gate', async () => {
  const parent = preview.people.parent;
  const learner = preview.learners.leo;
  const initial = await preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }, parent);
  const {
    rows: [cohort]
  } = await preview.inspection.query(`insert into myrank_private.readiness_cohorts
   (route_id,intake_year,exam_language,extra_time_percent,max_marks,benchmark_marks,max_spread_marks,review_reference)
   values('seag',$1,'English',0,4,3,1,'Synthetic test fixture only') returning id`, [initial.plan.intake_year]);
  const secondReviewer = {
    id: '53000000-0000-0000-0000-000000000004',
    email: 'reviewer@myrank.invalid'
  };
  await preview.inspection.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [secondReviewer.id, secondReviewer.email]);
  await preview.inspection.query("update public.mr_profiles set role='admin' where id=$1", [secondReviewer.id]);
  const sections = [{
    title: 'Paper 1',
    first_position: 1,
    last_position: 2,
    duration_seconds: 120
  }, {
    title: 'Paper 2',
    first_position: 3,
    last_position: 4,
    duration_seconds: 120
  }];
  const coverage = ['Paper 1 literacy', 'Paper 1 mathematics', 'Paper 2 literacy', 'Paper 2 mathematics'];
  const formIds = [];
  for (let form = 0; form < 3; form++) {
    const id = crypto.randomUUID();
    formIds.push(id);
    await preview.inspection.query("insert into public.mr_papers(id,title,subject,status) values($1,'Synthetic readiness form','Mixed','published')", [id]);
    for (let position = 1; position <= 4; position++) {
      const subject = position % 2 ? 'English' : 'Mathematics';
      const {
        rows: [question]
      } = await preview.inspection.query("insert into public.mr_questions(subject,skill) values($1,'Test fixture') returning id", [subject]);
      const {
        rows: [version]
      } = await preview.inspection.query(`insert into public.mr_question_versions(question_id,version,stem,options,status,approved_by,provenance)
     values($1,1,'Synthetic QA fixture with four unique choices',$2,'published',$3,'Test fixture, not an exam paper') returning id`, [question.id, JSON.stringify(['1', '2', '3', '4'].map((text, i) => ({
        id: 'ABCD'[i],
        text
      }))), secondReviewer.id]);
      await preview.inspection.query("insert into myrank_private.answer_keys values($1,'A','Synthetic QA answer key')", [version.id]);
      await preview.inspection.query('insert into public.mr_paper_items values($1,$2,$3)', [id, position, version.id]);
    }
    await preview.callRpc('configure_assessment', {
      p_paper_id: id,
      p_kind: 'mock',
      p_format_label: 'MyRank QA',
      p_sections: sections,
      p_instructions: 'Complete both fixture sections.'
    }, preview.people.admin);
    const review = {
      p_cohort_id: cohort.id,
      p_paper_id: id,
      p_sections: coverage
    };
    await assert.rejects(preview.callRpc('review_school_mock', review, preview.people.admin), /second reviewer/);
    await preview.callRpc('review_school_mock', review, secondReviewer);
  }
  const owner = await preview.callRpc('open_child_session', {
    p_learner_id: learner.id
  }, parent);
  const token = {
    p_child_token: owner.token
  };
  const completed = [];
  for (let form = 0; form < formIds.length; form++) {
    const paper = formIds[form];
    const attempt = await preview.callRpc('start_attempt', {
      p_paper_id: paper,
      p_learner_id: learner.id,
      p_mode: 'timed',
      ...token
    });
    const id = attempt.attempt.id;
    completed.push(id);
    for (const q of attempt.questions.filter(item => !item.locked)) {
      await preview.callRpc('save_answer', {
        p_attempt_id: id,
        p_question_version_id: q.id,
        p_answer: 'A',
        p_revision: 1,
        ...token
      });
    }
    const second = await preview.callRpc('advance_mock_section', {
      p_attempt_id: id,
      p_expected_section: 1,
      ...token
    });
    for (const q of second.questions.filter(item => !item.locked && item.position >= 3)) {
      await preview.callRpc('save_answer', {
        p_attempt_id: id,
        p_question_version_id: q.id,
        p_answer: 'A',
        p_revision: 1,
        ...token
      });
    }
    await preview.callRpc('submit_attempt', {
      p_attempt_id: id,
      p_request_id: crypto.randomUUID(),
      ...token
    });
    const current = await preview.callRpc('get_school_readiness', {
      p_learner_id: learner.id
    }, parent);
    assert.equal(current.schools[0].evidence.completed, 1);
    assert.equal(current.schools[0].evidence.benchmark, null);
  }
  for (let i = 1; i < completed.length; i++) {
    await preview.inspection.query("update public.mr_attempts set started_at=started_at-($2::int*interval '1 day'),submitted_at=submitted_at-($2::int*interval '1 day') where id=$1", [completed[i], i]);
  }
  let evidence = (await preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }, parent)).schools[0].evidence;
  assert.equal(evidence.state, 'ready');
  assert.equal(evidence.observed_low, 4);
  assert.equal(evidence.benchmark, 3);
  await preview.inspection.query('update public.mr_attempts set raw_score=0 where id=$1', [completed[0]]);
  evidence = (await preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }, parent)).schools[0].evidence;
  assert.equal(evidence.state, 'variable');
  assert.equal(evidence.observed_low, 0);
  assert.equal(evidence.benchmark, null);
  await preview.callRpc('record_attempt_context', {
    p_attempt_id: completed[0],
    p_category: 'external_help',
    p_note: 'Fictional evidence of extra help.'
  }, parent);
  evidence = (await preview.callRpc('get_school_readiness', {
    p_learner_id: learner.id
  }, parent)).schools[0].evidence;
  assert.equal(evidence.state, 'collecting');
  assert.equal(evidence.completed, 2);
});
test('a school pack publishes only after every exact question has been approved and published', async () => {
  const admin = preview.people.admin;
  const packs = await preview.callRpc('list_school_practice_packs', {}, admin);
  assert.equal(packs.length, 4);
  const pack = packs[0];
  assert.equal(pack.items.length, 6);
  assert.equal(pack.ready, false);
  await assert.rejects(preview.callRpc('list_school_practice_packs', {}, preview.people.parent), /Access denied/i);
  await preview.inspection.query("update public.mr_papers set status='draft',is_sample=false where id=$1", [pack.id]);
  await assert.rejects(preview.callRpc('publish_school_practice_pack', {
    p_paper_id: pack.id
  }, admin), /Every question/);
  const checks = {
    accuracy: true,
    answer: true,
    explanation: true,
    age_appropriate: true,
    rights: true,
    accessibility: true
  };
  for (const item of pack.items) {
    await preview.callRpc('submit_question_for_review', {
      p_version_id: item.id
    }, admin);
    await preview.callRpc('review_question', {
      p_version_id: item.id,
      p_approve: true,
      p_checks: checks,
      p_note: 'Synthetic test review for verifying exact-version gating.'
    }, admin);
    await preview.callRpc('publish_question', {
      p_version_id: item.id
    }, admin);
  }
  assert.equal((await preview.callRpc('list_school_practice_packs', {}, admin)).find(p => p.id === pack.id).ready, true);
  assert.deepEqual(await preview.callRpc('publish_school_practice_pack', {
    p_paper_id: pack.id
  }, admin), {
    published: true
  });
  const {
    rows
  } = await preview.inspection.query("select v.is_sample,v.status from public.mr_paper_items i join public.mr_question_versions v on v.id=i.question_version_id where i.paper_id=$1", [pack.id]);
  assert.ok(rows.every(item => !item.is_sample && item.status === 'published'));
});
test('private exam PDF storage restricts records and objects to authorised editorial staff', async () => {
  const admin = preview.people.admin;
  const parent = preview.people.parent;
  const entry = {
    p_title: 'Original PDF test fixture',
    p_kind: 'question_paper',
    p_rights_reference: 'Original fictional QA copy',
    p_sha256: 'a'.repeat(64),
    p_size_bytes: 123
  };
  await assert.rejects(preview.callRpc('register_question_paper_file', entry, parent), /Access denied/);
  await assert.rejects(preview.callRpc('list_question_paper_files', {}, parent), /Access denied/);
  await assert.rejects(preview.callRpc('list_question_paper_files', {}), /permission denied/);
  const registered = await preview.callRpc('register_question_paper_file', entry, admin);
  assert.deepEqual(await preview.callRpc('register_question_paper_file', entry, admin), registered);
  const fileId = {
    p_file_id: registered.id
  };
  await assert.rejects(preview.callRpc('complete_question_paper_file', fileId, admin), /has not confirmed/);
  const name = registered.id + '.pdf';
  const asRole = (person, query, args) => preview.inspection.transaction(async tx => {
    const role = person ? 'authenticated' : 'anon';
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [person?.id || '']);
    await tx.exec('set local role ' + role);
    return tx.query(query, args);
  });
  const insert = "insert into storage.objects(bucket_id,name,metadata) values('myrank-paper-files',$1,$2)";
  const metadata = JSON.stringify({
    size: 123,
    mimetype: 'application/pdf'
  });
  await assert.rejects(asRole(parent, insert, [name, metadata]), /row-level security/);
  await asRole(admin, insert, [name, metadata]);
  for (const person of [parent, null]) {
    const rows = await asRole(person, "select name from storage.objects where bucket_id='myrank-paper-files'", []);
    assert.deepEqual(rows.rows, []);
  }
  const before = await asRole(admin, "select name from storage.objects where bucket_id='myrank-paper-files'", []);
  assert.deepEqual(before.rows, [{
    name
  }]);
  assert.deepEqual(await preview.callRpc('complete_question_paper_file', fileId, admin), {
    id: registered.id,
    stored: true
  });
  assert.ok((await preview.callRpc('list_question_paper_files', {}, admin)).files.find(file => file.id === registered.id).stored_at);
  const deleted = await asRole(admin, "delete from storage.objects where bucket_id='myrank-paper-files' returning name", []);
  assert.deepEqual(deleted.rows, []);
  const {
    rows: [bucket]
  } = await preview.inspection.query("select public,allowed_mime_types from storage.buckets where id='myrank-paper-files'");
  assert.equal(bucket.public, false);
  assert.deepEqual(bucket.allowed_mime_types, ['application/pdf']);
});
