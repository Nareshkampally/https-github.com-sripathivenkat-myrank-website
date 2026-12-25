import { esc, empty, field, busy, errorOutput, formError, icon, notice } from './ui.js';
const typeLabels = {
  question_paper: 'Question paper',
  mark_scheme: 'Mark scheme',
  guidance: 'Guidance'
};
export async function questionPaperFilesView(ctx, params) {
  let cursor = params.get('after');
  if (!/^[a-f0-9-]{36}$/.test(cursor || '')) cursor = null;
  const page = await ctx.rpc('list_question_paper_files', {
    p_after: cursor
  });
  const uploads = ctx.settings.previewMode ? notice('File storage is available in the connected workspace.') : '<form id="question-paper-upload" class="form">' + field('Title', 'title', 'text', 'required minlength="3" maxlength="160"') + '<label class="field"><span>Type</span><select name="kind">' + Object.entries(typeLabels).map(([value, label]) => '<option value="' + value + '">' + label + '</option>').join('') + '</select></label>' + '<label class="field"><span>PDF</span><input name="pdf" type="file" accept=".pdf,application/pdf" required><small>Maximum 25 MB.</small></label>' + '<label class="field"><span>Permission or ownership reference</span><textarea name="rights" required minlength="8" maxlength="500"></textarea></label>' + errorOutput() + '<button class="button" type="submit">Store private PDF ' + icon('arrow') + '</button></form>';
  const rows = page.files.map(file => '<tr><td>' + esc(file.title) + '</td><td>' + esc(typeLabels[file.kind] || file.kind) + '</td><td>' + esc(file.rights_reference) + '</td><td>' + (file.stored_at ? 'Stored' : 'Upload incomplete') + '</td><td>' + esc(Math.ceil(file.size_bytes / 1024)) + ' KB</td></tr>').join('');
  const listing = rows ? '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Title</th><th>Type</th>' + '<th>Permission or ownership</th><th>Status</th><th>Size</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : empty('No PDFs on this page', 'Stored files appear here.');
  const pages = '<nav class="row wrap mt" aria-label="Question paper file pages">' + (cursor ? '<a class="button secondary small" href="#adult/editorial?tab=files">First page</a>' : '') + (page.next_cursor ? '<a class="button secondary small" href="#adult/editorial?tab=files&amp;after=' + encodeURIComponent(page.next_cursor) + '">Next page</a>' : '') + '</nav>';
  return {
    title: 'Question paper files',
    content: '<div class="page-head"><div><h1>Question paper files</h1>' + '<p>Store licensed and original PDFs in the editorial workspace.</p></div>' + '<a class="button secondary" href="#adult/editorial">' + icon('back') + ' Question studio</a></div>' + '<section class="card mb"><h2 class="mb">Add a PDF</h2>' + uploads + '</section>' + '<section class="card"><h2 class="mb">Private files</h2>' + listing + pages + '</section>',
    mount(root) {
      const form = root.querySelector('#question-paper-upload');
      if (!form) return;
      form.onsubmit = async event => {
        event.preventDefault();
        const values = new FormData(form);
        busy(form, true);
        try {
          await ctx.api.uploadQuestionPaperFile(values.get('pdf'), {
            title: values.get('title'),
            kind: values.get('kind'),
            rightsReference: values.get('rights')
          });
          if (!form.isConnected) return;
          ctx.toast('Private PDF verified and stored.');
          ctx.navigate('adult/editorial?tab=files');
        } catch (error) {
          if (form.isConnected) {
            formError(form, ctx.error(error));
            busy(form, false);
          }
        }
      };
    }
  };
}
