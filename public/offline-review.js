import { esc, modal, notice, errorOutput, formError, busy, toast, date } from './ui.js';
export async function reviewOffline(ctx, id) {
  const detail = await ctx.rpc('get_offline_answer_detail', {
      p_result_id: id
    }),
    r = detail.result;
  const breakdown = detail.items.every(q => q.recorded);
  modal('Review printed-paper evidence', `<p>Paper reference ${esc(r.manifest_id)}. Original recorded marks: <strong>${r.raw_score}/${r.max_score}</strong>. ${r.verified_at ? 'Verified ' + date(r.verified_at) : 'Awaiting adult verification'}.</p><p class="small mt">Compare each choice with the child's actual paper. A blank means the question was unanswered. Corrections retain the previous breakdown and withdraw verification until it is checked again.</p>${breakdown ? '' : notice('This older result contains a total only. Enter the actual question choices and save them to create a topic breakdown.', 'warning')}<form id="paper-review" class="form mt"><div class="offline-answer-entry">${detail.items.map((q, i) => `<label class="field"><span>${i + 1}. ${esc(q.stem)}</span><select name="answer-${esc(q.question_version_id)}"><option value="">Left blank</option>${q.options.map(o => `<option value="${esc(o.id)}" ${q.answer === o.id ? 'selected' : ''}>${esc(o.id)}. ${esc(o.text)}</option>`).join('')}</select><small>Matching key: ${esc(q.correct_answer)} · ${q.recorded ? q.is_correct ? 'Recorded correct' : 'Recorded incorrect / blank' : 'Not transcribed'}</small></label>`).join('')}</div><label class="field"><span>Correction reason or verification note</span><textarea name="note" required minlength="10" maxlength="500" placeholder="Describe what you checked and the reason for any correction."></textarea></label><label class="checkbox"><input type="checkbox" required><span>I checked the exact paper reference and the actual written choices.</span></label>${errorOutput()}<div class="row wrap"><button class="button secondary" type="submit" name="operation" value="correct">Save corrected choices</button>${!r.verified_at ? `<button class="button" type="submit" name="operation" value="verify">${breakdown ? 'Verify recorded evidence' : 'Verify total only (no topic breakdown)'}</button>` : ''}</div></form><details class="analysis-details mt"><summary>Previous answer corrections (${detail.history.length})</summary>${detail.history.map(h => `<p class="small mt">${date(h.recorded_at)} · ${esc(h.reason)} · ${h.answers.length} prior question records retained.</p>`).join('') || '<p class="small mt">No answer corrections recorded.</p>'}</details>`, (dialog, close) => {
    const form = dialog.querySelector('form');
    form.onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(form),
        answers = detail.items.map(q => ({
          question_version_id: q.question_version_id,
          answer: f.get('answer-' + q.question_version_id) || null
        })),
        changed = !breakdown || answers.some((a, i) => a.answer !== (detail.items[i].answer || null));
      busy(form, true);
      try {
        if (e.submitter?.value === 'verify') {
          if (answers.some((a, i) => a.answer !== (detail.items[i].answer || null))) throw new Error('Save the changed choices first, then review and verify the corrected result.');
          await ctx.rpc('verify_offline_result', {
            p_result_id: id,
            p_note: f.get('note')
          });
          toast('Paper answers verified as separate offline evidence.');
        } else {
          if (!changed) throw new Error('The choices have not changed. Use verification after checking the paper.');
          await ctx.rpc('correct_offline_answers', {
            p_result_id: id,
            p_answers: answers,
            p_reason: f.get('note')
          });
          toast('Corrected choices saved. The result needs verification again.');
        }
        close();
        await ctx.refresh();
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
