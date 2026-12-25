import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
const preview = await createLocalPreview({
    inspection: true
  }),
  db = preview.inspection;
const {
    parent,
    admin,
    tutor
  } = preview.people,
  {
    ava,
    leo
  } = preview.learners;
const rpc = (name, args = {}, person = parent) => preview.callRpc(name, args, person);
test.after(() => preview.close());
test('learning evidence is scoped to adults; revisions and idempotent events are preserved', async () => {
  const boot = await rpc('app_bootstrap'),
    paper = boot.papers.find(p => p.kind === 'synonyms');
  const a = await rpc('start_attempt', {
      p_learner_id: ava.id,
      p_paper_id: paper.id,
      p_mode: 'independent'
    }),
    id = a.attempt.id,
    q = a.questions[0];
  assert.equal(a.assessment.kind, 'synonyms');
  assert.doesNotMatch(JSON.stringify(a), /correct_answer/);
  await db.query("update public.mr_attempts set started_at=now()-interval '1 minute' where id=$1", [id]);
  await rpc('save_answer', {
    p_attempt_id: id,
    p_question_version_id: q.id,
    p_answer: 'A',
    p_revision: 1
  });
  await rpc('save_answer', {
    p_attempt_id: id,
    p_question_version_id: q.id,
    p_answer: 'B',
    p_revision: 2
  });
  await rpc('save_answer', {
    p_attempt_id: id,
    p_question_version_id: q.id,
    p_answer: 'A',
    p_revision: 1
  });
  const session = crypto.randomUUID(),
    events = [{
      id: crypto.randomUUID(),
      session_id: session,
      sequence: 1,
      question_version_id: q.id,
      kind: 'view',
      active_ms: 0,
      elapsed_ms: 0
    }, {
      id: crypto.randomUUID(),
      session_id: session,
      sequence: 2,
      question_version_id: q.id,
      kind: 'decision',
      active_ms: 12000,
      elapsed_ms: 14000,
      capture_gap: false
    }];
  assert.equal((await rpc('record_learning_events', {
    p_attempt_id: id,
    p_events: events
  })).accepted, 2);
  assert.equal((await rpc('record_learning_events', {
    p_attempt_id: id,
    p_events: events
  })).accepted, 0);
  await assert.rejects(rpc('record_learning_events', {
    p_attempt_id: id,
    p_events: [{
      ...events[1],
      id: crypto.randomUUID(),
      sequence: 3,
      active_ms: 20000,
      elapsed_ms: 1
    }]
  }), /timing/);
  await assert.rejects(rpc('record_learning_events', {
    p_attempt_id: id,
    p_events: [{
      ...events[1],
      id: crypto.randomUUID(),
      sequence: 3,
      question_version_id: crypto.randomUUID()
    }]
  }), /not in this attempt/);
  const child = await rpc('open_child_session', {
    p_learner_id: ava.id
  });
  await assert.rejects(rpc('record_learning_events', {
    p_attempt_id: (await rpc('start_attempt', {
      p_learner_id: leo.id,
      p_paper_id: paper.id,
      p_mode: 'practice'
    })).attempt.id,
    p_child_token: child.token,
    p_events: events
  }, null), /Access denied/);
  await assert.rejects(rpc('get_learning_evidence', {
    p_learner_id: ava.id
  }, null), /permission|Access denied/);
  await rpc('submit_attempt', {
    p_attempt_id: id,
    p_request_id: crypto.randomUUID()
  });
  assert.equal((await rpc('record_learning_events', {
    p_attempt_id: id,
    p_events: events
  })).closed, true);
  const e = await rpc('get_learning_evidence', {
      p_learner_id: ava.id
    }),
    o = e.observations.find(o => o.attempt_id === id && o.question_version_id === q.id);
  assert.equal(o.answer, 'B');
  assert.equal(o.answer_history.length, 2);
  assert.equal(o.events.length, 2);
  assert.equal(o.year_group, 5);
  assert.equal(o.assessment_kind, 'synonyms');
  assert.equal(o.events[1].capture_gap, false);
  assert.equal(e.model, null);
  await db.query('update public.mr_learners set year_group=6 where id=$1', [ava.id]);
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).observations.find(o => o.attempt_id === id).year_group, 5);
  await db.query('update public.mr_learners set year_group=5 where id=$1', [ava.id]);
  await rpc('record_attempt_context', {
    p_attempt_id: id,
    p_category: 'interruption',
    p_note: 'A fire alarm interrupted this fictional test.'
  });
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).observations.find(o => o.attempt_id === id).context_note.category, 'interruption');
  await rpc('record_attempt_context', {
    p_attempt_id: id,
    p_category: 'no_change',
    p_note: 'Reviewed the conditions; no exclusion is required.'
  });
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).observations.find(o => o.attempt_id === id).context_note.category, 'no_change');
  await db.query("update public.mr_tutor_grants set status='revoked' where learner_id=$1 and tutor_id=$2", [ava.id, tutor.id]);
  await assert.rejects(rpc('get_learning_evidence', {
    p_learner_id: ava.id
  }, tutor), /Access denied/);
  await db.query("update public.mr_tutor_grants set status='active' where learner_id=$1 and tutor_id=$2", [ava.id, tutor.id]);
  const stranger = {
    id: crypto.randomUUID(),
    email: 'stranger@myrank.invalid'
  };
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [stranger.id, stranger.email]);
  await assert.rejects(rpc('get_learning_evidence', {
    p_learner_id: ava.id
  }, stranger), /Access denied/);
  for (const table of ['mr_learning_events', 'mr_answer_history', 'mr_question_features', 'mr_behaviour_models', 'mr_offline_item_responses', 'mr_response_process_reviews', 'mr_attempt_sections']) await assert.rejects(db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    return tx.query('select * from public.' + table);
  }), /permission denied/);
});
test('mock rules enforce locked sections, immutable configuration, retries and authoritative deadlines', async () => {
  const boot = await rpc('app_bootstrap'),
    paper = boot.papers.find(p => p.kind === 'mock');
  assert.ok(paper);
  await assert.rejects(rpc('start_attempt', {
    p_learner_id: ava.id,
    p_paper_id: paper.id,
    p_mode: 'practice'
  }), /timed/);
  const a = await rpc('start_attempt', {
      p_learner_id: ava.id,
      p_paper_id: paper.id,
      p_mode: 'timed'
    }),
    id = a.attempt.id;
  assert.equal(a.sections.length, 4);
  assert.equal(a.sections[0].duration_seconds, 480);
  assert.equal(a.sections[1].started_at, null);
  assert.ok(a.questions[0].stem);
  assert.equal(a.questions[8].stem, undefined);
  assert.equal(a.questions[8].options, undefined);
  assert.equal(a.questions[8].locked, true);
  await assert.rejects(rpc('save_answer', {
    p_attempt_id: id,
    p_question_version_id: a.questions[8].id,
    p_answer: 'A',
    p_revision: 1
  }), /section/);
  await assert.rejects(rpc('submit_attempt', {
    p_attempt_id: id,
    p_request_id: crypto.randomUUID()
  }), /current section/);
  await assert.rejects(rpc('configure_assessment', {
    p_paper_id: paper.id,
    p_kind: 'mock',
    p_format_label: 'Invalid test format',
    p_instructions: 'These instructions are a fixture.',
    p_sections: [{
      title: 'Gap',
      first_position: 2,
      last_position: 32,
      duration_seconds: 60
    }]
  }, admin), /cover|coverage/);
  await rpc('configure_assessment', {
    p_paper_id: paper.id,
    p_kind: 'mock',
    p_format_label: 'Revised fictional format',
    p_instructions: 'New settings apply to future attempts only.',
    p_sections: [{
      title: 'One',
      first_position: 1,
      last_position: 16,
      duration_seconds: 60
    }, {
      title: 'Two',
      first_position: 17,
      last_position: 32,
      duration_seconds: 60
    }]
  }, admin);
  const again = await rpc('start_attempt', {
    p_learner_id: ava.id,
    p_paper_id: paper.id,
    p_mode: 'timed'
  });
  assert.equal(again.attempt.id, id);
  assert.equal(again.sections.length, 4);
  assert.notEqual(again.assessment.format_label, 'Revised fictional format');
  await rpc('save_answer', {
    p_attempt_id: id,
    p_question_version_id: a.questions[0].id,
    p_answer: 'A',
    p_revision: 1
  });
  const next = await rpc('advance_mock_section', {
    p_attempt_id: id,
    p_expected_section: 1
  });
  assert.equal(next.sections[1].closed_at, null);
  assert.ok(next.sections[1].started_at);
  assert.ok(next.questions[8].stem);
  assert.equal(next.questions[0].stem, undefined);
  assert.equal(next.questions[16].options, undefined);
  const duplicate = await rpc('advance_mock_section', {
    p_attempt_id: id,
    p_expected_section: 1
  });
  assert.equal(duplicate.sections[2].started_at, null);
  assert.equal(duplicate.sections[1].deadline_at, next.sections[1].deadline_at);
  await assert.rejects(rpc('save_answer', {
    p_attempt_id: id,
    p_question_version_id: a.questions[0].id,
    p_answer: 'B',
    p_revision: 2
  }), /section/);
  await db.query("update public.mr_attempt_sections set deadline_at=now()-interval '40 seconds' where attempt_id=$1 and section_index=2", [id]);
  await assert.rejects(rpc('save_answer', {
    p_attempt_id: id,
    p_question_version_id: a.questions[8].id,
    p_answer: 'B',
    p_revision: 1
  }), /section/);
  const late = await rpc('advance_mock_section', {
    p_attempt_id: id,
    p_expected_section: 2
  });
  assert.ok(Date.parse(late.sections[2].started_at) < Date.parse(late.server_now) - 35000);
  assert.ok(Date.parse(late.sections[2].deadline_at) <= Date.parse(late.attempt.deadline_at));
  await rpc('advance_mock_section', {
    p_attempt_id: id,
    p_expected_section: 3
  });
  const submitted = await rpc('submit_attempt', {
    p_attempt_id: id,
    p_request_id: crypto.randomUUID()
  });
  assert.equal(submitted.attempt.status, 'submitted');
  assert.equal(submitted.result.max_score, 32);
  assert.equal(submitted.sections.filter(s => s.closed_at).length, 4);
  assert.ok(submitted.questions.every(q => q.stem && q.options));
  const fresh = await rpc('start_attempt', {
    p_learner_id: leo.id,
    p_paper_id: paper.id,
    p_mode: 'timed'
  });
  assert.equal(fresh.sections.length, 2);
  assert.equal(fresh.assessment.format_label, 'Revised fictional format');
  await db.query("update public.mr_attempts set deadline_at=now()-interval '1 second' where id=$1", [fresh.attempt.id]);
  assert.equal((await rpc('submit_attempt', {
    p_attempt_id: fresh.attempt.id,
    p_request_id: crypto.randomUUID()
  })).result.raw_score, 0);
});
test('paper transcription is server marked, corrected with history and explicitly reverified', async () => {
  const boot = await rpc('app_bootstrap'),
    p = boot.papers.find(p => p.kind === 'antonyms'),
    m = await rpc('create_print_manifest', {
      p_paper_id: p.id
    });
  const answers = m.manifest.content_manifest.map((q, i) => ({
    question_version_id: q.id,
    answer: i === 0 ? m.answer_pack[0].correct_answer : null
  }));
  const result = await rpc('record_offline_answers', {
    p_learner_id: ava.id,
    p_manifest_id: m.manifest.id,
    p_answers: answers,
    p_note: 'Fictional paper transcription.'
  });
  assert.equal(result.raw_score, 1);
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).offline.length, 0);
  await rpc('verify_offline_result', {
    p_result_id: result.id,
    p_note: 'Checked against exact fictional answer pack.'
  });
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).offline.length, 8);
  let detail = await rpc('get_offline_answer_detail', {
    p_result_id: result.id
  });
  assert.equal(detail.items.length, 8);
  assert.equal(detail.items[0].answer, answers[0].answer);
  assert.ok(detail.items[0].recorded);
  answers[0].answer = null;
  await rpc('correct_offline_answers', {
    p_result_id: result.id,
    p_answers: answers,
    p_reason: 'The first answer was incorrectly transcribed.'
  });
  detail = await rpc('get_offline_answer_detail', {
    p_result_id: result.id
  });
  assert.equal(detail.result.raw_score, 0);
  assert.equal(detail.result.verified_at, null);
  assert.equal(detail.history.length, 1);
  assert.equal(detail.history[0].answers.length, 8);
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).offline.length, 0);
  await rpc('verify_offline_result', {
    p_result_id: result.id,
    p_note: 'Rechecked the corrected blank answer.'
  });
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).offline.filter(o => o.correct).length, 0);
  answers[0].answer = 'ABCD'.replace(m.answer_pack[0].correct_answer, '')[0];
  await rpc('correct_offline_answers', {
    p_result_id: result.id,
    p_answers: answers,
    p_reason: 'The blank was actually a different incorrect written choice.'
  });
  const unchangedScore = await rpc('get_offline_answer_detail', {
    p_result_id: result.id
  });
  assert.equal(unchangedScore.result.raw_score, 0);
  assert.equal(unchangedScore.result.verified_at, null);
  assert.equal(unchangedScore.history.length, 2);
  await rpc('verify_offline_result', {
    p_result_id: result.id,
    p_note: 'Checked the different incorrect choice with unchanged total.'
  });
  const bad = structuredClone(answers);
  bad[1].question_version_id = bad[0].question_version_id;
  await assert.rejects(rpc('correct_offline_answers', {
    p_result_id: result.id,
    p_answers: bad,
    p_reason: 'Duplicate item engineering test.'
  }), /each question/);
  const afterPaper = await rpc('start_attempt', {
    p_learner_id: ava.id,
    p_paper_id: p.id,
    p_mode: 'independent'
  });
  await rpc('submit_attempt', {
    p_attempt_id: afterPaper.attempt.id,
    p_request_id: crypto.randomUUID()
  });
  assert.ok((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).observations.filter(o => o.attempt_id === afterPaper.attempt.id).every(o => o.previous_exposures > 0));
  const exported = await rpc('export_learner_data', {
    p_learner_id: ava.id
  });
  assert.ok(exported.offline_answer_history.length);
  assert.ok(exported.answer_history.length);
  assert.ok(exported.learning_events.length);
});
test('reviewed metadata is immutable and pilot exports cannot turn sample content into a real model', async () => {
  const e = await rpc('get_learning_evidence', {
      p_learner_id: ava.id
    }),
    o = e.observations.find(o => o.assessment_kind === 'synonyms' && o.events.length);
  const wrong = 'ABCD'.replace(o.correct_answer, '')[0];
  await assert.rejects(rpc('save_question_features', {
    p_version_id: o.question_version_id,
    p_topic: 'Word meanings',
    p_prerequisites: [],
    p_misconceptions: {}
  }, parent), /Access denied|role|authorised/i);
  await assert.rejects(rpc('save_question_features', {
    p_version_id: o.question_version_id,
    p_topic: 'Word meanings',
    p_prerequisites: [],
    p_misconceptions: {
      [o.correct_answer]: 'Cannot tag the correct option'
    }
  }, admin), /incorrect options/);
  await rpc('save_question_features', {
    p_version_id: o.question_version_id,
    p_topic: 'Word meanings',
    p_prerequisites: ['Word categories'],
    p_misconceptions: {
      [wrong]: 'Confuses meaning with word sound'
    }
  }, admin);
  await assert.rejects(rpc('save_question_features', {
    p_version_id: o.question_version_id,
    p_topic: 'Changed meaning',
    p_prerequisites: [],
    p_misconceptions: {}
  }, admin), /immutable/);
  const protocol = 'Observed engineering fixture v1';
  await rpc('set_learning_pilot_participation', {
    p_learner_id: ava.id,
    p_protocol: protocol,
    p_purpose: 'Fictional engineering review only. No real child is participating.',
    p_enabled: true
  });
  await assert.rejects(rpc('review_response_process', {
    p_attempt_id: o.attempt_id,
    p_question_version_id: o.question_version_id,
    p_label: 'review_needed',
    p_rationale: 'A reviewed fictional response process.',
    p_protocol: protocol
  }), /Access denied|role|authorised/i);
  await rpc('review_response_process', {
    p_attempt_id: o.attempt_id,
    p_question_version_id: o.question_version_id,
    p_label: 'uncertain',
    p_rationale: 'Insufficient observed process evidence for a label.',
    p_protocol: protocol
  }, admin);
  await assert.rejects(rpc('export_response_training_set', {
    p_protocol: protocol,
    p_context: {
      modes: ['independent'],
      year_groups: [5]
    },
    p_validation_context: 'Only fictional engineering data, not a real validation.'
  }, admin), /No eligible/);
  await rpc('review_response_process', {
    p_attempt_id: o.attempt_id,
    p_question_version_id: o.question_version_id,
    p_label: 'no_evidence_of_issue',
    p_rationale: 'Observed a fictional complete response process, for testing only.',
    p_protocol: protocol
  }, admin);
  const exported = await rpc('export_response_training_set', {
    p_protocol: protocol,
    p_context: {
      modes: ['independent'],
      year_groups: [5]
    },
    p_validation_context: 'Only fictional engineering data, not a real validation.'
  }, admin);
  const dataset = JSON.parse(exported.dataset_json);
  assert.equal(exported.source, 'synthetic_development');
  assert.equal(exported.rows, 1);
  assert.equal(dataset.rows[0].learner_id.length, 64);
  assert.doesNotMatch(exported.dataset_json, new RegExp(ava.id));
  assert.equal(dataset.rows[0].observation.events[0].received_at, undefined);
  await assert.rejects(rpc('approve_behaviour_model', {
    p_artifact: {
      dataset: {
        registry_id: dataset.training_export_id,
        sha256: exported.sha256,
        source: 'reviewed_pilot',
        rows: 1,
        learners: 1
      }
    },
    p_review_note: 'Attempted source relabelling of engineering-only fixtures.'
  }, admin), /real reviewed pilot/);
  const privacy = await rpc('export_learner_data', {
    p_learner_id: ava.id
  });
  assert.equal(privacy.training_exports.length, 1);
  assert.equal(privacy.response_process_reviews.length, 2);
  assert.equal(privacy.learning_pilot_participation.length, 1);
  await db.query('update public.mr_profiles set disabled_at=now() where id=$1', [parent.id]);
  await assert.rejects(rpc('get_learning_evidence', {
    p_learner_id: ava.id
  }, admin), /Access denied/);
  assert.equal((await rpc('get_learning_pilot_cohort', {}, admin)).length, 0);
  await db.query('update public.mr_profiles set disabled_at=null where id=$1', [parent.id]);
  assert.equal((await rpc('get_learning_pilot_cohort', {}, admin)).length, 1);
  await rpc('set_learning_pilot_participation', {
    p_learner_id: ava.id,
    p_protocol: protocol,
    p_purpose: 'Fictional engineering review only. Participation is withdrawn.',
    p_enabled: false
  });
  await assert.rejects(rpc('get_learning_evidence', {
    p_learner_id: ava.id
  }, admin), /Access denied/);
  await assert.rejects(rpc('export_response_training_set', {
    p_protocol: protocol,
    p_context: {
      modes: ['independent'],
      year_groups: [5]
    },
    p_validation_context: 'Only fictional engineering data, not a real validation.'
  }, admin), /No eligible/);
});
test('recommendations prefer fresh target-skill questions and cannot disclose answer keys', async () => {
  const recommendations = await rpc('get_learning_recommendations', {
    p_learner_id: ava.id,
    p_skills: ['Equivalent fractions']
  });
  assert.ok(recommendations.length);
  assert.ok(recommendations.every(r => r.fresh_skill_questions > 0 && r.skill === 'Equivalent fractions'));
  assert.doesNotMatch(JSON.stringify(recommendations), /correct_answer|answer_key|stem/);
  const paper = recommendations[0],
    a = await rpc('start_attempt', {
      p_learner_id: ava.id,
      p_paper_id: paper.id,
      p_mode: 'independent'
    });
  await rpc('submit_attempt', {
    p_attempt_id: a.attempt.id,
    p_request_id: crypto.randomUUID()
  });
  assert.ok(!(await rpc('get_learning_recommendations', {
    p_learner_id: ava.id,
    p_skills: ['Equivalent fractions']
  })).some(r => r.id === paper.id));
  await assert.rejects(rpc('get_learning_recommendations', {
    p_learner_id: leo.id,
    p_skills: Array(13).fill('Equivalent fractions')
  }), /twelve/);
});
test('context gates check every declared year/mode/extra-time combination without activating any model', async () => {
  const context = {
      year_groups: [5, 6],
      modes: ['independent', 'timed'],
      extra_time_percents: [0, 25]
    },
    evaluation = {
      by_context: []
    };
  for (const year of context.year_groups) for (const mode of context.modes) for (const extra of context.extra_time_percents) evaluation.by_context.push({
    year_group: year,
    mode,
    extra_time_percent: extra,
    negative_count: 100,
    positive_count: 40,
    false_positive_upper95: .04,
    recall: .8
  });
  const validate = e => db.query('select myrank_private.validate_response_context($1::jsonb,$2::jsonb)', [JSON.stringify(context), JSON.stringify(e)]);
  await validate(evaluation);
  const missing = structuredClone(evaluation);
  missing.by_context.pop();
  await assert.rejects(validate(missing), /Each declared/);
  const highError = structuredClone(evaluation);
  highError.by_context[0].false_positive_upper95 = .12;
  await assert.rejects(validate(highError), /Each declared/);
  assert.equal((await db.query('select count(*)::integer as count from public.mr_behaviour_models where active')).rows[0].count, 0);
});
test('withdrawn questions leave the current notebook while historical marks and answers stay unchanged', async () => {
  const e = await rpc('get_learning_evidence', {
      p_learner_id: ava.id
    }),
    item = e.observations.find(o => !o.correct && o.content_status === 'published'),
    before = await rpc('get_attempt', {
      p_attempt_id: item.attempt_id
    });
  await db.query("update public.mr_question_versions set status='withdrawn' where id=$1", [item.question_version_id]);
  const after = await rpc('get_attempt', {
    p_attempt_id: item.attempt_id
  });
  const immutable = r => ({
    ...r,
    items: r.items.map(({
      withdrawn,
      ...rest
    }) => rest)
  });
  assert.deepEqual(immutable(after.result), immutable(before.result));
  assert.equal(after.result.items.find(i => i.question_version_id === item.question_version_id).withdrawn, true);
  assert.ok(!(await rpc('get_progress', {
    p_learner_id: ava.id
  })).mistakes.some(m => m.question_version_id === item.question_version_id));
  assert.equal((await rpc('get_learning_evidence', {
    p_learner_id: ava.id
  })).observations.find(o => o.attempt_id === item.attempt_id && o.question_version_id === item.question_version_id).content_status, 'withdrawn');
});
test('the full legacy question bank is an adult-only review queue with scalable exact-version access', async () => {
  const source = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../scripts/content/legacy-method-bank.json', import.meta.url), 'utf8')),
    version = source.methods[0].questions[0].version_id;
  await assert.rejects(rpc('get_editorial_question', {
    p_version_id: version
  }), /Access denied/);
  const question = await rpc('get_editorial_question', {
    p_version_id: version
  }, admin);
  assert.equal(question.status, 'draft');
  assert.equal(question.is_sample, true);
  assert.ok(question.correct_answer);
  const first = await rpc('list_editorial_page', {
      p_status: 'draft',
      p_page: 1,
      p_limit: 20
    }, admin),
    second = await rpc('list_editorial_page', {
      p_status: 'draft',
      p_page: 2,
      p_limit: 20
    }, admin);
  assert.ok(first.total >= 400);
  assert.equal(first.questions.length, 20);
  assert.ok(!first.questions.some(a => second.questions.some(b => a.id === b.id)));
  const choices = await rpc('get_published_question_choices', {
    p_subject: 'Mathematics',
    p_page: 1,
    p_limit: 20
  }, admin);
  assert.doesNotMatch(JSON.stringify(choices), /correct_answer|explanation/);
  assert.ok(!choices.questions.some(q => q.id === version));
  const boot = await rpc('app_bootstrap');
  assert.ok(!boot.papers.some(p => p.title === 'Work back from a sale · method challenge'));
  await assert.rejects(rpc('start_attempt', {
    p_learner_id: ava.id,
    p_paper_id: source.methods[0].paper_id,
    p_mode: 'practice'
  }), /unavailable/);
  const duplicate = source.methods.find(m => m.id === 'vr-hidden-words').questions[0].version_id;
  await db.query("update public.mr_question_versions set status='approved' where id=$1", [duplicate]); // Deliberately malformed fixture, not a human approval.
  await assert.rejects(rpc('publish_question', {
    p_version_id: duplicate
  }, admin), /duplicate|distinct|unique/i);
  assert.equal((await rpc('get_editorial_question', {
    p_version_id: duplicate
  }, admin)).status, 'approved');
});
