-- Phase 10: Unified Student Learning Experience

create function public.get_student_learning_hub(p_child_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
  v_prog public.mr_curriculum_programmes;
  v_current_week integer := 1;
  v_current_phase integer := 1;
  v_phase_title text := 'Foundation and Diagnostic';
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if auth.uid() is null or myrank_private.role() is null then
      raise exception 'Sign in required' using errcode = '42501';
    end if;
    select l.id into v_learner
    from public.mr_learners l
    where myrank_private.can_read(l.id)
    order by l.created_at
    limit 1;
  end if;

  if v_learner is null then
    return jsonb_build_object('programme', null, 'subjects', '[]'::jsonb, 'homework', '[]'::jsonb, 'assessments', '[]'::jsonb);
  end if;

  select * into v_prog from public.mr_curriculum_programmes
  where slug = '11-plus-36-week' and status = 'published' limit 1;

  -- Determine current week from earliest objective without all 10 steps completed (defaults to Week 1)
  select wk.week_number, ph.phase_number, ph.title
  into v_current_week, v_current_phase, v_phase_title
  from public.mr_learning_objectives ob
  join public.mr_curriculum_weeks wk on wk.id = ob.week_id and wk.status = 'published'
  join public.mr_curriculum_phases ph on ph.id = wk.phase_id and ph.programme_id = v_prog.id
  where (
    select count(*)::int from public.mr_objective_step_progress sp
    where sp.learner_id = v_learner and sp.objective_id = ob.id and sp.status = 'completed'
  ) < 10
  order by wk.week_number, ob.position
  limit 1;

  return jsonb_build_object(
    'programme', case when v_prog.id is null then null else jsonb_build_object(
      'title', v_prog.title,
      'current_phase', coalesce(v_current_phase, 1),
      'phase_title', coalesce(v_phase_title, 'Foundation and Diagnostic'),
      'current_week', coalesce(v_current_week, 1)
    ) end,
    'overall', jsonb_build_object(
      'total_objectives', (select count(*)::int from public.mr_learning_objectives),
      'completed_steps', (select count(*)::int from public.mr_objective_step_progress where learner_id = v_learner and status = 'completed'),
      'completed_lessons', (select count(*)::int from public.mr_student_reading_progress where learner_id = v_learner and completed_at is not null),
      'submitted_attempts', (select count(*)::int from public.mr_attempts where learner_id = v_learner and status = 'submitted')
    ),
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', subj.name,
        'total_objectives', (
          select count(*)::int from public.mr_learning_objectives ob
          join public.mr_curriculum_topics tp on tp.id = ob.topic_id
          where tp.subject = subj.name
        ),
        'completed_lessons', (
          select count(*)::int from public.mr_student_reading_progress rp
          join public.mr_books b on b.id = rp.book_id
          where rp.learner_id = v_learner and rp.completed_at is not null and b.subject = subj.name
        ),
        'published_books', (
          select count(*)::int from public.mr_books b where b.subject = subj.name and b.status = 'published'
        ),
        'next_objective', (
          select jsonb_build_object(
            'id', ob.id,
            'title', ob.title,
            'week_number', wk.week_number,
            'topic_title', tp.title,
            'lesson_id', (
              select l.id from public.mr_book_lessons l
              join public.mr_book_chapters c on c.id = l.chapter_id
              join public.mr_books b on b.id = c.book_id
              where l.objective_id = ob.id and l.status = 'published' and b.status = 'published'
              limit 1
            )
          )
          from public.mr_learning_objectives ob
          join public.mr_curriculum_topics tp on tp.id = ob.topic_id
          join public.mr_curriculum_weeks wk on wk.id = ob.week_id and wk.status = 'published'
          where tp.subject = subj.name
            and (
              select count(*)::int from public.mr_objective_step_progress sp
              where sp.learner_id = v_learner and sp.objective_id = ob.id and sp.status = 'completed'
            ) < 10
          order by wk.week_number, ob.position
          limit 1
        )
      ) order by subj.ord)
      from (values
        (1, 'Mathematics'),
        (2, 'English'),
        (3, 'Verbal Reasoning'),
        (4, 'Non-Verbal Reasoning')
      ) as subj(ord, name)
    ), '[]'::jsonb),
    'homework', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', hw.id,
        'title', hw.title,
        'subject', tp.subject,
        'due_at', hw.due_at,
        'status', hw.status
      ) order by hw.due_at nulls last, hw.created_at desc)
      from public.mr_homework_assignments hw
      join public.mr_learning_objectives ob on ob.id = hw.objective_id
      join public.mr_curriculum_topics tp on tp.id = ob.topic_id
      where hw.learner_id = v_learner and hw.status = 'assigned'
    ), '[]'::jsonb),
    'assessments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'title', p.title,
        'subject', p.subject,
        'duration_minutes', p.duration_minutes
      ) order by p.created_at desc)
      from public.mr_papers p
      left join public.mr_assessment_settings s on s.paper_id = p.id
      where p.status = 'published' and coalesce(s.kind, 'practice') = 'mock'
      limit 4
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.get_student_learning_hub(text) from public, anon, authenticated;
grant execute on function public.get_student_learning_hub(text) to anon, authenticated;
