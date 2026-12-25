import { esc, icon } from './ui.js';
export function dailyRiddleCard() {
  return `<section class="student-riddle" data-daily-riddle aria-labelledby="daily-riddle-title">
    <div class="student-riddle-heading"><span aria-hidden="true">${icon('help')}</span><h2 id="daily-riddle-title">Riddle of the day</h2></div>
    <p class="student-riddle-status" data-riddle-status role="status"></p>
    <div data-riddle-content><p>Getting your riddle ready…</p></div>
  </section>`;
}
export function mountDailyRiddle(root, rpc) {
  const panel = root.querySelector('[data-daily-riddle]');
  if (!panel) return;
  const content = panel.querySelector('[data-riddle-content]');
  const status = panel.querySelector('[data-riddle-status]');
  let state,
    resetTimer,
    closed = false,
    busy = false;
  function show(result) {
    if (state && (result.day < state.day || result.day === state.day && result.solved < state.solved)) return;
    state = result;
    clearTimeout(resetTimer);
    const resetIn = Date.parse(state.reset_at) - Date.now();
    if (resetIn > 0 && resetIn <= 26 * 60 * 60 * 1000) {
      resetTimer = setTimeout(() => {
        status.textContent = '';
        void load();
      }, resetIn + 300);
    }
    if (state.solved === 3) {
      content.innerHTML = `<p class="student-riddle-complete" tabindex="-1">${icon('check')} Three riddles solved! Come back tomorrow for a new one.</p>`;
    } else if (state.riddle) {
      content.innerHTML = `<p class="student-riddle-count">Riddle ${state.solved + 1} of 3 today</p>
        <p class="student-riddle-prompt" id="daily-riddle-prompt">${esc(state.riddle.prompt)}</p>
        <form class="student-riddle-form">
          <label for="daily-riddle-answer">Your answer</label>
          <div><input id="daily-riddle-answer" name="answer" maxlength="120" required autocomplete="off" aria-describedby="daily-riddle-prompt"><button type="submit" class="button small">Submit</button></div>
        </form>
        <button type="button" class="text-button" data-reveal style="min-height:44px">Check Answers</button>
        <p role="status" data-solution></p>`;
    } else {
      content.innerHTML = '<p>No riddle is ready yet. Try again later.</p>';
    }
  }
  async function load() {
    try {
      const result = await rpc('get_daily_riddle');
      if (!closed) show(result);
    } catch {
      if (!closed) content.innerHTML = '<p>The riddle could not load.</p><button class="text-button" type="button" data-riddle-retry>Try again</button>';
    }
  }
  panel.addEventListener('click', async event => {
    const reveal = event.target.closest('[data-reveal]');
    if (reveal && !busy && state?.riddle) {
      const current = state;
      const output = content.querySelector('[data-solution]');
      reveal.disabled = true;
      try {
        const result = await rpc('reveal_daily_riddle', {
          p_day: current.day,
          p_riddle_id: current.riddle.id
        });
        if (closed || current !== state) return;
        if (!result.answer) return void load();
        output.textContent = 'The answer is ' + result.answer + '.';
        reveal.hidden = true;
      } catch {
        output.textContent = 'Could not load the answer. Please try again.';
        reveal.disabled = false;
      }
      return;
    }
    const button = event.target.closest('[data-riddle-retry]');
    if (button && !button.disabled) {
      button.disabled = true;
      void load();
    }
  });
  panel.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !state?.riddle) return;
    const input = event.target.elements.answer;
    const button = event.target.querySelector('button');
    const answer = input.value.trim();
    if (!answer) {
      status.textContent = 'Type an answer to have a go.';
      input.focus();
      return;
    }
    busy = true;
    button.disabled = true;
    try {
      const result = await rpc('submit_daily_riddle', {
        p_riddle_id: state.riddle.id,
        p_day: state.day,
        p_answer: answer
      });
      if (closed) return;
      if (result.status === 'try_again') {
        status.textContent = 'Have another think and try again.';
        input.select();
      } else {
        status.textContent = result.status === 'solved' ? `Well done! ${result.explanation}` : 'Your riddle has updated.';
        show(result);
        content.querySelector('input, [tabindex="-1"]')?.focus({
          preventScroll: true
        });
      }
    } catch {
      if (!closed) status.textContent = 'Your answer could not be checked. Try again in a moment.';
    } finally {
      busy = false;
      button.disabled = false;
    }
  });
  void load();
  return () => {
    closed = true;
    clearTimeout(resetTimer);
  };
}
