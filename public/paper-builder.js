import { esc, modal, field, errorOutput, formError, busy, toast, notice } from './ui.js';
const subjects = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];
export function createPaper(ctx) {
  const selected = new Map();
  let page = 1,
    total = 0,
    request = 0;
  modal('Build an activity from published questions', `<p class="small mb">Choose up to 40 exact published versions. Selection is retained when searching or changing pages. Unreviewed drafts are not offered.</p><form class="form">${field('Activity title', 'title', 'text', 'required minlength="5" maxlength="120"')}<div class="grid2"><label class="field"><span>Primary subject</span><select name="subject">${subjects.map(s => `<option>${s}</option>`).join('')}</select><small>Individual questions retain their own subjects.</small></label>${field('Timed-mode duration (minutes)', 'duration', 'number', 'required min="1" max="180" value="15"')}</div><label class="field"><span>Description</span><textarea name="description" maxlength="1000"></textarea></label><fieldset class="paper-choice-search"><legend>Find published questions</legend><label class="field"><span>Question subject</span><select id="choice-subject"><option value="">All subjects</option>${subjects.map(s => `<option>${s}</option>`).join('')}</select></label>${field('Search skill or question', 'search', 'search', 'id="choice-search" maxlength="100"')}<button class="button secondary small" id="search-choices" type="button">Search questions</button></fieldset><p class="small" id="selected-question-count">0 of 40 selected</p><div id="selected-question-summary" class="selected-question-summary"></div><div id="paper-question-choices" class="checklist" aria-live="polite"></div><div class="row between"><button class="button secondary small" id="previous-choices" type="button">Previous</button><span class="small" id="choice-page"></span><button class="button secondary small" id="next-choices" type="button">Next</button></div>${errorOutput()}<button class="button" type="submit">Create activity</button></form>`, (dialog, close) => {
    const form = dialog.querySelector('form'),
      host = dialog.querySelector('#paper-question-choices');
    function summary() {
      dialog.querySelector('#selected-question-count').textContent = `${selected.size} of 40 selected. This order becomes the question order.`;
      const summaryHost = dialog.querySelector('#selected-question-summary');
      summaryHost.innerHTML = [...selected.entries()].map(([id, q], i) => `<div class="row between"><span>${i + 1}. ${esc(q.skill)} · ${esc(q.stem.slice(0, 80))}</span><button type="button" class="text-button small" data-remove-choice="${esc(id)}" aria-label="Remove selected question ${i + 1}">Remove</button></div>`).join('');
      summaryHost.querySelectorAll('[data-remove-choice]').forEach(b => b.onclick = () => {
        selected.delete(b.dataset.removeChoice);
        const checkbox = host.querySelector(`input[value="${b.dataset.removeChoice}"]`);
        if (checkbox) checkbox.checked = false;
        summary();
      });
    }
    async function load() {
      const revision = ++request;
      host.innerHTML = '<p class="small">Loading published questions…</p>';
      try {
        const result = await ctx.rpc('get_published_question_choices', {
          p_subject: dialog.querySelector('#choice-subject').value,
          p_search: dialog.querySelector('#choice-search').value.trim(),
          p_page: page,
          p_limit: 20
        });
        if (revision !== request) return;
        total = result.total;
        host.innerHTML = result.questions.map(q => `<label class="checkbox"><input type="checkbox" value="${esc(q.id)}" ${selected.has(q.id) ? 'checked' : ''}><span><strong>${esc(q.subject)} · ${esc(q.skill)}</strong><br>${esc(q.stem)}${q.is_sample ? ' · Sample' : ''}</span></label>`).join('') || '<p class="small">No published questions match. Review and publish content first, or change the filter.</p>';
        host.querySelectorAll('input').forEach(input => input.onchange = () => {
          if (input.checked) {
            if (selected.size >= 40) {
              input.checked = false;
              formError(form, 'Choose at most 40 questions.');
              return;
            }
            selected.set(input.value, result.questions.find(q => q.id === input.value));
          } else selected.delete(input.value);
          summary();
        });
        dialog.querySelector('#choice-page').textContent = `Page ${page} of ${Math.max(1, Math.ceil(total / 20))} · ${total} matches`;
        dialog.querySelector('#previous-choices').disabled = page === 1;
        dialog.querySelector('#next-choices').disabled = page * 20 >= total;
      } catch (error) {
        if (revision === request) host.innerHTML = notice(ctx.error(error), 'error');
      }
    }
    dialog.querySelector('#search-choices').onclick = () => {
      page = 1;
      void load();
    };
    dialog.querySelector('#choice-subject').onchange = () => {
      page = 1;
      void load();
    };
    dialog.querySelector('#previous-choices').onclick = () => {
      page = Math.max(1, page - 1);
      void load();
    };
    dialog.querySelector('#next-choices').onclick = () => {
      if (page * 20 < total) {
        page++;
        void load();
      }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(form);
      if (!selected.size) {
        formError(form, 'Choose at least one published question.');
        return;
      }
      busy(form, true);
      try {
        await ctx.rpc('create_paper', {
          p_title: f.get('title'),
          p_subject: f.get('subject'),
          p_question_version_ids: [...selected.keys()],
          p_duration_minutes: Number(f.get('duration')),
          p_description: f.get('description') || ''
        });
        close();
        toast('Activity created from the selected exact versions.');
        await ctx.refresh();
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
    void load();
  });
}
