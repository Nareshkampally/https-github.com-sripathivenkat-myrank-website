import { parentPrivacySummary } from './privacy-info.js';
import { busy, date, errorOutput, esc, field, formError, icon, notice } from './ui.js';
import { pilotExamFormats, routeSummaries, schoolNotes } from './school-guidance.js';
const minimumSchools = 3;
const maximumSchools = 5;
const schoolSystems = ['England', 'Northern Ireland'];
const usernameRules = 'required autocomplete="off" autocapitalize="none" spellcheck="false" minlength="3" maxlength="20"';
function childCredentialFields(username = '') {
  return field('Child username', 'username', 'text', usernameRules + ' value="' + esc(username) + '"') + '<p class="small">Use 3–20 letters, numbers, dashes or underscores. Start with a letter or number.</p>' + field('Child password', 'password', 'password', 'required autocomplete="new-password" minlength="12" maxlength="72"') + field('Repeat child password', 'confirm', 'password', 'required autocomplete="new-password" minlength="12" maxlength="72"');
}
function childCredentialValues(form) {
  const values = new FormData(form);
  const username = values.get('username').trim();
  const password = values.get('password');
  if (!/^[a-z0-9][a-z0-9_-]{2,19}$/i.test(username)) throw new Error('Choose a username with 3–20 letters, numbers, dashes or underscores.');
  if (password !== values.get('confirm')) throw new Error('The child passwords do not match.');
  if ([...password].length < 12 || new TextEncoder().encode(password).length > 72 || password.toLowerCase() === username.toLowerCase()) {
    throw new Error('Use a separate child password with at least 12 characters and at most 72 UTF-8 bytes.');
  }
  return {
    p_username: username,
    p_password: password
  };
}
function planFields(plan = {}, createProfile = false) {
  const today = new Date();
  const firstIntake = today.getFullYear() + Number(today.getMonth() >= 8);
  const years = Array.from({
    length: 8
  }, (_, i) => firstIntake + i);
  const intake = Number(plan.intake_year || firstIntake);
  if (!years.includes(intake)) years.unshift(intake);
  return (createProfile ? field('First name or nickname', 'name', 'text', 'required maxlength="40" autocomplete="off"') : '') + '<label class="field"><span>Current school system</span><select name="system" required>' + schoolSystems.map(system => '<option' + (plan.education_system === system ? ' selected' : '') + '>' + system + '</option>').join('') + '</select></label>' + (createProfile ? '<label class="field"><span>Current school year</span><select name="year" required></select></label>' : '') + '<label class="field"><span>Target intake year</span><select name="intake" required>' + years.map(year => '<option value="' + year + '"' + (year === intake ? ' selected' : '') + '>September ' + year + '</option>').join('') + '</select></label>' + '<label class="field"><span>SEAG test language, if applicable</span><select name="language"><option>English</option><option' + (plan.exam_language === 'Gaeilge' ? ' selected' : '') + '>Gaeilge</option></select></label>';
}
function planValues(form, selected) {
  return {
    p_school_ids: [...selected],
    p_intake_year: Number(form.elements.intake.value),
    p_education_system: form.elements.system.value,
    p_exam_language: form.elements.language.value
  };
}
function pickerMarkup() {
  return '<section class="school-picker" aria-label="Target schools">' + '<div class="school-picker-header"><h2>Target schools</h2><p>Choose 3–5 schools for this child. You can save fewer as a draft.</p></div>' + '<div class="school-picker-results"><p class="small" role="status" data-school-count></p><ul class="school-selection" data-school-selection aria-label="Selected schools"></ul></div>' + '<div class="school-field-grid"><label class="field"><span>Find a school</span><input type="search" data-school-search placeholder="School, town or postcode" autocomplete="off"></label>' + '<label class="field"><span>Location</span><select data-school-nation><option value="">All locations</option><option>England</option><option>Northern Ireland</option></select></label></div>' + '<ul class="school-results" data-school-results aria-label="Matching schools"></ul>' + '<div class="school-pagination"><button type="button" class="button secondary small" data-school-back>Previous</button><span class="small" data-school-page></span><button type="button" class="button secondary small" data-school-next>Next</button></div></section>';
}
function schoolPicker(form, schools, saved = []) {
  const picker = form.querySelector('.school-picker');
  const source = new Map(schools.map(school => [school.id, school]));
  const selected = new Set(saved.filter(id => source.has(id)));
  const search = picker.querySelector('[data-school-search]');
  const nation = picker.querySelector('[data-school-nation]');
  const matches = picker.querySelector('[data-school-results]');
  const summary = picker.querySelector('[data-school-count]');
  const choices = picker.querySelector('[data-school-selection]');
  const back = picker.querySelector('[data-school-back]');
  const next = picker.querySelector('[data-school-next]');
  const pageLabel = picker.querySelector('[data-school-page]');
  const pageSize = 10;
  let page = 0;
  function draw(focusId) {
    const query = search.value.trim().toLowerCase().split(/\s+/);
    const filtered = schools.filter(school => (!nation.value || nation.value === school.nation) && query.every(word => [school.name, school.town, school.postcode, school.area, school.nation].join(' ').toLowerCase().includes(word)));
    const start = page * pageSize;
    const count = selected.size;
    const submit = form.querySelector('[data-complete-plan]');
    if (submit) submit.disabled = count < minimumSchools;
    summary.textContent = count + ' of 5 selected' + (count < minimumSchools ? ' · ' + (minimumSchools - count) + ' more to complete the plan' : '');
    choices.innerHTML = [...selected].map(id => '<li><button type="button" class="button secondary small" data-school-remove="' + esc(id) + '" aria-label="Remove ' + esc(source.get(id).name) + '">' + esc(source.get(id).name) + ' <span aria-hidden="true">×</span></button></li>').join('');
    matches.innerHTML = filtered.slice(start, start + pageSize).map(school => {
      const checked = selected.has(school.id);
      const location = [...new Set([school.town, school.area, school.nation].filter(Boolean))].join(', ');
      return '<li><button type="button" data-school-choice="' + esc(school.id) + '" aria-pressed="' + checked + '"' + (!checked && count >= maximumSchools ? ' disabled' : '') + '><span><strong>' + esc(school.name) + '</strong><small>' + esc(location) + '</small><small>' + esc(school.admissions_route) + (school.age_11_test ? '' : ' · No academic age-11 test on main entry route') + '</small></span><span>' + (checked ? 'Selected' : 'Add') + '</span></button></li>';
    }).join('') || '<li class="small">No schools match this search.</li>';
    back.disabled = page === 0;
    next.disabled = start + pageSize >= filtered.length;
    pageLabel.textContent = filtered.length ? start + 1 + '–' + Math.min(start + pageSize, filtered.length) + ' of ' + filtered.length : '0 schools';
    if (focusId) (picker.querySelector('[data-school-choice="' + CSS.escape(focusId) + '"]') || search).focus({
      preventScroll: true
    });
  }
  search.oninput = nation.onchange = () => {
    page = 0;
    draw();
    matches.scrollTop = 0;
  };
  back.onclick = () => {
    page--;
    draw();
    matches.scrollTop = 0;
    if (back.disabled) next.focus();
  };
  next.onclick = () => {
    page++;
    draw();
    matches.scrollTop = 0;
    if (next.disabled) back.focus();
  };
  picker.addEventListener('click', event => {
    const target = event.target.closest('[data-school-choice],[data-school-remove]');
    if (!target) return;
    const id = target.dataset.schoolChoice || target.dataset.schoolRemove;
    if (selected.has(id)) selected.delete(id);else if (selected.size < maximumSchools && source.has(id)) selected.add(id);
    draw(id);
  });
  draw();
  return selected;
}
export async function familyLearnerForm(ctx, existingLearners) {
  const schools = await ctx.rpc('list_target_schools');
  const content = '<section class="setup-card school-setup-card"><h1>Add a child</h1>' + parentPrivacySummary() + '<p class="small">Use a nickname and year group. Please do not enter medical information or diagnoses.</p>' + '<form id="parent-setup-form" class="setup-form"><section class="school-step"><h2>Child profile</h2><div class="school-field-grid">' + planFields({}, true) + '</div></section><div class="school-step" data-school-step hidden>' + pickerMarkup() + '</div>' + '<section class="school-step" data-credential-step hidden><h2>Set up child sign-in</h2><p>Your child will choose their avatar and world after signing in.</p>' + childCredentialFields() + '</section>' + errorOutput() + '<div class="setup-actions"><button type="button" class="button secondary" data-family-back hidden>Back</button>' + '<button type="button" class="button" data-family-next>Continue ' + icon('arrow') + '</button>' + '<button type="submit" class="button" data-complete-plan hidden>Create child and school plan</button>' + '<button type="submit" class="button secondary" data-draft-plan hidden>Create child &amp; save draft</button>' + '<a class="small" href="#adult/home">Parent dashboard</a></div></form></section>' + (existingLearners.length ? '<section class="setup-card setup-linked"><h2>Existing children</h2><ul>' + existingLearners.map(learner => '<li><strong>' + esc(learner.display_name) + '</strong><a class="button secondary small" href="#adult/schools?learner=' + encodeURIComponent(learner.id) + '">Manage schools</a></li>').join('') + '</ul></section>' : '');
  return {
    content,
    mount(root) {
      const form = root.querySelector('#parent-setup-form');
      const steps = [...form.querySelectorAll('.school-step')];
      const back = form.querySelector('[data-family-back]');
      const next = form.querySelector('[data-family-next]');
      const complete = form.querySelector('[data-complete-plan]');
      const draft = form.querySelector('[data-draft-plan]');
      let step = 0;
      function yearOptions() {
        const northernIreland = form.elements.system.value === 'Northern Ireland';
        const currentYear = Number(form.elements.year.value) || (northernIreland ? 6 : 5);
        const years = northernIreland ? [4, 5, 6, 7] : [3, 4, 5, 6];
        form.elements.year.innerHTML = years.map(year => '<option value="' + year + '"' + (year === (years.includes(currentYear) ? currentYear : years[1]) ? ' selected' : '') + '>' + (northernIreland ? 'Primary ' : 'Year ') + year + '</option>').join('');
      }
      function show(focus = true) {
        steps.forEach((section, i) => {
          section.hidden = i !== step;
        });
        back.hidden = step === 0;
        next.hidden = step === 2;
        complete.hidden = step !== 2 || selected.size < minimumSchools;
        draft.hidden = step !== 2 || selected.size >= minimumSchools;
        if (focus) {
          const heading = steps[step].querySelector('h2');
          heading.tabIndex = -1;
          heading.focus();
        }
      }
      yearOptions();
      form.elements.system.onchange = yearOptions;
      const selected = schoolPicker(form, schools);
      show(false);
      back.onclick = () => {
        step--;
        show();
      };
      next.onclick = () => {
        if (step === 0 && !form.elements.name.reportValidity()) return;
        step++;
        show();
      };
      form.onsubmit = async event => {
        event.preventDefault();
        if (step < 2) {
          next.click();
          return;
        }
        let credentials;
        try {
          credentials = childCredentialValues(form);
        } catch (error) {
          formError(form, error.message);
          return;
        }
        const name = form.elements.name.value.trim();
        if (!name) {
          step = 0;
          show();
          formError(form, 'Enter a first name or nickname.');
          return;
        }
        const args = {
          ...planValues(form, selected),
          ...credentials,
          p_name: name,
          p_year_group: Number(form.elements.year.value)
        };
        busy(form, true);
        try {
          const learner = await ctx.rpc('create_target_learner', args);
          ctx.state.boot = null;
          ctx.toast('Child sign-in and target schools saved.');
          ctx.navigate('adult/schools?learner=' + encodeURIComponent(learner.id));
        } catch (error) {
          formError(form, ctx.error(error));
          busy(form, false);
          show(false);
        }
      };
    }
  };
}
function evidenceMarkup(school, active, intake) {
  if (!active) return '<p>Choose at least three schools to complete this plan.</p>';
  if (!school.age_11_test) return '<p>Check the school’s main entry arrangements. This route has no academic selection test at age 11.</p>';
  if (!school.learning_route) return '<p>School-specific practice is pending for this route.</p>';
  const evidence = school.evidence;
  const label = school.reference_intake === intake ? '' : '<p class="small">The format reference is for ' + esc(school.reference_intake) + ' entry. MyRank’s format for ' + esc(intake) + ' entry is pending.</p>';
  if (!evidence || evidence.state === 'unavailable') {
    return label + '<p><strong>Readiness evidence unavailable.</strong> Reviewed skills activities can support this route. Readiness needs comparable timed activities for this intake, language and timing.</p>';
  }
  const recent = evidence.recent.length ? '<ul class="school-marks">' + evidence.recent.map(mock => '<li><a href="#result/' + encodeURIComponent(mock.id) + '">' + esc(mock.title) + '</a><span>' + esc(mock.raw_score) + ' / ' + esc(mock.max_score) + ' · ' + date(mock.submitted_at) + '</span></li>').join('') + '</ul>' : '';
  if (evidence.state === 'ready') {
    const range = evidence.observed_low === evidence.observed_high ? evidence.observed_low : evidence.observed_low + '–' + evidence.observed_high;
    return label + '<p><strong>Recent MyRank timed skills range</strong> ' + esc(range) + ' / ' + esc(evidence.max_marks) + '</p><p class="small">MyRank practice benchmark ' + esc(evidence.benchmark) + ' / ' + esc(evidence.max_marks) + '.</p>' + recent;
  }
  const status = evidence.state === 'variable' ? 'Recent marks vary. Try another fresh timed mock.' : evidence.completed + ' of ' + evidence.required + ' eligible mocks complete.';
  return label + '<p><strong>' + esc(status) + '</strong></p>' + (evidence.next_paper_id ? '<p class="small">Next step: open the next fresh mock in the child’s practice plan.</p>' : '') + recent;
}
function schoolGuide(school, intake) {
  const routeSummary = Object.hasOwn(routeSummaries, school.admissions_route) ? routeSummaries[school.admissions_route] : 'The school’s detailed admissions route is pending in MyRank.';
  const note = Object.hasOwn(schoolNotes, school.name) ? schoolNotes[school.name] : '';
  const format = Object.hasOwn(pilotExamFormats, school.learning_route) ? pilotExamFormats[school.learning_route] : null;
  const reference = school.reference_intake;
  const formatRows = format ? [['Papers', format.papers], ['Topics and question types', format.content], ['Timing', format.timing], ['Results', format.result]] : [];
  return '<details class="school-guide" data-school-guide="' + esc(school.id) + '">' + '<summary>Admissions and exam guide<span class="sr-only"> for ' + esc(school.name) + '</span></summary>' + '<div class="school-guide-body"><h3>Admissions route</h3><p>' + esc(routeSummary) + '</p>' + (note ? '<p>' + esc(note) + '</p>' : '') + (school.age_11_test ? '<p class="small">School-specific thresholds, deadlines and priority rules for this intake are pending in MyRank.</p>' : '') + (format ? '<h3>Exam format' + (reference ? ' · ' + esc(reference) + ' entry' : '') + '</h3>' + (reference && intake && reference !== intake ? '<p class="small">Earlier intake reference.</p>' : '') + '<dl>' + formatRows.map(([label, value]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>').join('') + '</dl>' : school.age_11_test ? '<h3>Exam format</h3><p>Detailed question types and timing are pending in MyRank for this route.</p>' : '') + '</div></details>';
}
function schoolCards(data) {
  const count = data.schools.length;
  if (!count) return notice('No target schools saved yet. Use Edit target schools to build a shortlist.');
  const active = count >= minimumSchools;
  const intake = data.plan?.intake_year;
  return '<div class="school-readiness-grid">' + data.schools.map(school => '<article class="card school-readiness-card"><div>' + '<p class="small">' + esc([school.town, school.nation].filter(Boolean).join(', ')) + '</p><h2>' + esc(school.name) + '</h2>' + '<p>' + esc(school.admissions_route) + '</p></div>' + evidenceMarkup(school, active, intake) + schoolGuide(school, intake) + '</article>').join('') + '</div>';
}
function editTargets(ctx, learner, data) {
  return ctx.rpc('list_target_schools').then(schools => {
    ctx.modal('Edit target schools', '<form class="form"><div class="school-field-grid">' + planFields(data.plan || {}) + '</div>' + pickerMarkup() + errorOutput() + '<div class="row wrap">' + '<button class="button" type="submit" data-complete-plan>Save school plan</button>' + '<button class="button secondary" type="submit" data-save-draft>Save draft</button></div></form>', (dialog, close) => {
      const form = dialog.querySelector('form');
      const selected = schoolPicker(form, schools, data.plan?.school_ids);
      form.onsubmit = async event => {
        event.preventDefault();
        busy(form, true);
        try {
          await ctx.rpc('update_school_plan', {
            p_learner_id: learner.id,
            ...planValues(form, selected)
          });
          close();
          ctx.toast(selected.size >= minimumSchools ? 'School plan saved.' : 'School shortlist draft saved.');
          ctx.navigate('adult/schools?learner=' + encodeURIComponent(learner.id));
        } catch (error) {
          formError(form, ctx.error(error));
          busy(form, false);
          form.querySelector('[data-complete-plan]').disabled = selected.size < minimumSchools;
        }
      };
    });
  });
}
function manageCredential(ctx, learner, username) {
  ctx.modal(username ? 'Reset child sign-in' : 'Set up child sign-in', '<form class="form">' + childCredentialFields(username || '') + errorOutput() + '<button class="button" type="submit">Save child sign-in</button></form>', (dialog, close) => {
    const form = dialog.querySelector('form');
    form.onsubmit = async event => {
      event.preventDefault();
      try {
        const values = childCredentialValues(form);
        busy(form, true);
        await ctx.rpc('manage_child_credential', {
          p_learner_id: learner.id,
          ...values
        });
        close();
        ctx.toast('Child sign-in saved. Previous child sessions have closed.');
        ctx.navigate('adult/schools?learner=' + encodeURIComponent(learner.id));
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
export async function schoolReadinessView(ctx, boot, learner) {
  if (!learner) return {
    content: '<div class="page-head"><h1>School readiness</h1></div>' + notice('Add a child to begin choosing target schools.') + '<a class="button mt" href="#auth/onboarding?role=parent&step=learner">Add a child</a>'
  };
  let data = await ctx.rpc('get_school_readiness', {
    p_learner_id: learner.id
  });
  let refresh;
  let refreshing = false;
  const currentLearner = '<label class="field"><span>Child</span><select data-readiness-learner>' + boot.learners.map(item => '<option value="' + esc(item.id) + '"' + (item.id === learner.id ? ' selected' : '') + '>' + esc(item.display_name) + '</option>').join('') + '</select></label>';
  const content = '<div class="page-head"><div><h1>School readiness</h1><p>Track school-specific practice and eligible mock results for ' + esc(learner.display_name) + '.</p></div>' + currentLearner + '</div>' + '<section class="card school-summary mb"><div><h2>' + (data.plan?.intake_year ? 'September ' + esc(data.plan.intake_year) + ' entry' : 'Target schools') + '</h2><p class="small">A single exam can support more than one school. School cards update after an eligible result is marked.</p></div>' + '<div class="row wrap"><button class="button" data-action="edit-target-schools">Edit target schools</button>' + '<button class="button secondary" data-action="refresh-school-readiness">Refresh evidence</button></div></section>' + '<p role="status" class="small" data-readiness-status></p><div data-school-cards>' + schoolCards(data) + '</div>' + '<section class="card mt"><h2>Qualification and offers</h2><p>Probability estimates are unavailable. ' + 'They need verified outcomes for the relevant test or school. Mock marks measure performance on MyRank activities.</p></section>' + (data.owner ? '<section class="card mt"><h2>Child sign-in</h2><p>' + (data.credential_username ? 'Username: <strong>' + esc(data.credential_username) + '</strong>' : 'This child still needs a username and password.') + '</p><div class="row wrap">' + '<button class="button secondary" data-action="manage-child-credential">' + (data.credential_username ? 'Reset sign-in' : 'Set up child sign-in') + '</button>' + (data.credential_username ? '<button class="button ghost" data-action="revoke-child-sessions">Sign out child devices</button>' : '') + '</div></section>' : '');
  return {
    content,
    actions: {
      'edit-target-schools': () => editTargets(ctx, learner, data),
      'manage-child-credential': () => manageCredential(ctx, learner, data.credential_username),
      'revoke-child-sessions': () => ctx.modal('Sign out child devices?', '<p>The child can sign in again using their current credentials.</p><p class="form-error" role="alert" hidden></p>' + '<button class="button danger mt" data-confirm-revoke>Sign out devices</button>', (dialog, close) => {
        const confirm = dialog.querySelector('[data-confirm-revoke]');
        confirm.onclick = async () => {
          confirm.disabled = true;
          try {
            await ctx.rpc('manage_child_credential', {
              p_learner_id: learner.id
            });
            close();
            ctx.toast('Active child sessions were closed.');
          } catch (error) {
            const note = dialog.querySelector('[role="alert"]');
            note.hidden = false;
            note.textContent = ctx.error(error);
            confirm.disabled = false;
          }
        };
      }),
      'refresh-school-readiness': () => refresh(true)
    },
    mount(root) {
      const cards = root.querySelector('[data-school-cards]');
      const status = root.querySelector('[data-readiness-status]');
      root.querySelector('[data-readiness-learner]').onchange = event => ctx.navigate('adult/schools?learner=' + encodeURIComponent(event.target.value));
      refresh = async (manual = false) => {
        if (refreshing || !cards.isConnected) return;
        refreshing = true;
        try {
          const latest = await ctx.rpc('get_school_readiness', {
            p_learner_id: learner.id
          });
          if (!cards.isConnected) return;
          if (JSON.stringify(latest.schools) !== JSON.stringify(data.schools) || latest.plan?.intake_year !== data.plan?.intake_year) {
            const expanded = new Set([...cards.querySelectorAll('[data-school-guide][open]')].map(guide => guide.dataset.schoolGuide));
            const focused = cards.contains(document.activeElement) ? document.activeElement.closest('[data-school-guide]')?.dataset.schoolGuide : null;
            cards.innerHTML = schoolCards(latest);
            cards.querySelectorAll('[data-school-guide]').forEach(guide => {
              guide.open = expanded.has(guide.dataset.schoolGuide);
              if (focused === guide.dataset.schoolGuide) guide.querySelector('summary').focus({
                preventScroll: true
              });
            });
          }
          data = latest;
          if (manual) status.textContent = 'Evidence checked.';
        } catch (error) {
          if (manual && cards.isConnected) status.textContent = ctx.error(error);
        } finally {
          refreshing = false;
        }
      };
      const onFocus = () => refresh();
      window.addEventListener('focus', onFocus);
      const timer = window.setInterval(() => {
        if (!document.hidden) refresh();
      }, 30000);
      return () => {
        window.clearInterval(timer);
        window.removeEventListener('focus', onFocus);
      };
    }
  };
}
