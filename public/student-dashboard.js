import { avatarDrawing } from './avatar-art.js';
import { learnerWorld, worldArtwork } from './learner-worlds.js';
import { esc, icon, subjectInfo } from './ui.js';
import { dailyRiddleCard } from './daily-riddle.js';
const subjects = [{
  name: 'Mathematics',
  art: 'maths',
  description: 'Numbers and problem solving'
}, {
  name: 'English',
  art: 'english',
  description: 'Reading and language'
}, {
  name: 'Verbal Reasoning',
  art: 'words',
  description: 'Words and connections'
}, {
  name: 'Non-Verbal Reasoning',
  art: 'shapes',
  description: 'Spot patterns and match shapes'
}];
function subjectTile(subject, papers) {
  const info = subjectInfo(subject.name);
  const count = papers.filter(paper => paper.subject === subject.name && (!paper.kind || paper.kind === 'practice')).length;
  return `<a class="subject-card" data-subject-art="${subject.art}" href="#child/practice?subject=${encodeURIComponent(subject.name)}">
    <img class="subject-card-art" src="art/subjects/${subject.art}.webp" alt="" width="520" height="380" decoding="async">
    <div class="subject-card-copy"><h3>${info.name}</h3><p>${subject.description}</p>
      <span class="subject-card-count">${count ? `${count} ${count === 1 ? 'activity' : 'activities'}` : 'Explore'} ${icon('arrow')}</span>
    </div>
  </a>`;
}
function progressPanel(learner, boot) {
  const stats = learner.stats || {};
  const today = new Date();
  const dayKey = value => value.toDateString();
  const completedDates = new Set((boot.recent_attempts || []).filter(attempt => attempt.learner_id === learner.id && attempt.status === 'submitted' && attempt.submitted_at).map(attempt => dayKey(new Date(attempt.submitted_at))));
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - (today.getDay() + 6) % 7);
  const dayName = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  const dayLetter = new Intl.DateTimeFormat('en-GB', {
    weekday: 'narrow'
  });
  const days = Array.from({
    length: 7
  }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + index);
    const done = completedDates.has(dayKey(day));
    const current = dayKey(day) === dayKey(today);
    return `<li class="${done ? 'done' : ''}" ${current ? 'aria-current="date"' : ''} aria-label="${dayName.format(day)}, ${done ? 'activity completed' : 'no recorded activity'}"><span aria-hidden="true">${dayLetter.format(day)}</span><span class="progress-day-dot" aria-hidden="true">${done ? icon('check') : ''}</span></li>`;
  }).join('');
  return `<aside class="student-progress" aria-labelledby="student-progress-title">
    <h2 id="student-progress-title">My progress</h2>
    <div class="student-progress-stat"><span class="student-stat-icon">${icon('star')}</span><div><strong>${esc(stats.completed_attempts || 0)}</strong><span>Activities finished</span></div></div>
    <div class="student-progress-week"><h3>This week</h3><ul aria-label="Learning activity this week">${days}</ul></div>
    <a class="student-progress-link" href="#child/progress">See my progress ${icon('arrow')}</a>
  </aside>`;
}
export function studentDashboard(boot, learner, targetPractice) {
  const papers = boot.papers || [];
  const active = boot.active_attempt;
  const next = (boot.assignments || []).find(item => !item.completed_at && item.status !== 'completed');
  const suggested = papers.find(paper => paper.id === next?.paper_id) || targetPractice || papers[0];
  const activity = active || suggested;
  const world = learnerWorld(learner.theme);
  const title = activity?.title || 'Pick a subject to get started';
  const activityTitle = window.MYRANK_CONFIG?.sampleContent ? title.replace(/\s*[·–-]\s*sample\s*\d+$/i, '') : title;
  const assignmentNote = !active && suggested?.id === next?.paper_id ? next?.note : '';
  const encouragement = (boot.encouragements || []).find(note => note.learner_id === learner.id);
  let action = `<a class="button" href="#child/practice">Explore activities ${icon('arrow')}</a>`;
  if (active) action = `<a class="button" href="#attempt/${esc(active.id)}">Continue activity ${icon('arrow')}</a>`;else if (suggested) action = `<button class="button" type="button" data-action="choose-paper" data-id="${esc(suggested.id)}" data-learner="${esc(learner.id)}">Start activity ${icon('arrow')}</button>`;
  return `<div class="student-home">
    <section class="student-hero" aria-labelledby="student-greeting">
      <div class="student-hero-art" data-look-art>${worldArtwork(world.id, 'eager')}</div>
      <div class="student-hero-copy">
        <h1 id="student-greeting">Hello, ${esc(learner.username || learner.display_name)}!</h1>
        <div class="student-next">
          ${activity ? `<span class="student-next-label">${active ? 'In progress' : 'Next activity'}</span>` : ''}
          <h2>${esc(activityTitle)}</h2>
          ${active?.mode === 'timed' ? '<p>Your timer keeps running while you’re away.</p>' : ''}
          ${assignmentNote ? `<p>${esc(assignmentNote)}</p>` : ''}
          ${!active && suggested?.question_count ? `<p>${esc(suggested.question_count)} ${suggested.question_count === 1 ? 'question' : 'questions'}</p>` : ''}
        </div>
        ${action}
      </div>
      <a class="student-world-link" href="#child/appearance?tab=theme"><span data-look-avatar>${avatarDrawing(learner.avatar)}</span><div><strong data-look-world>${world.name}</strong><small>Change world</small></div>${icon('arrow')}</a>
    </section>
    <section class="coach-banner">
      <span class="coach-face" aria-hidden="true">${avatarDrawing('owl')}</span>
      <div><h2>AI Training</h2><p>Try a hint or work through a question together.</p></div>
      <a class="button secondary" href="#child/training?photo=1">Upload a Question</a>
      <a class="button" href="#child/training">Ask for Help ${icon('arrow')}</a>
    </section>
    <div class="student-home-grid">
      ${dailyRiddleCard()}
      <section class="student-subjects" aria-labelledby="student-subject-title">
        <div class="student-section-heading"><h2 id="student-subject-title">Choose a subject</h2><a href="#child/practice">All activities ${icon('arrow')}</a></div>
        <div class="student-subject-grid">${subjects.map(subject => subjectTile(subject, papers)).join('')}</div>
      </section>
      ${progressPanel(learner, boot)}
    </div>
    ${encouragement ? `<section class="student-note"><span class="student-stat-icon">${icon('heart')}</span><div><h2>A note from ${esc(encouragement.sender_name || 'your grown-up')}</h2><p>${esc(encouragement.message)}</p></div></section>` : ''}
  </div>`;
}
