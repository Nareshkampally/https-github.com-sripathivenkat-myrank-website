import { esc, icon, empty, modal, toast, field, errorOutput, formError, busy, subjectInfo } from './ui.js';

const BLOCK_TYPES = [
  ['heading', 'Heading'],
  ['paragraph', 'Paragraph'],
  ['list', 'Bullet list'],
  ['formula', 'Mathematical formula'],
  ['table', 'Table'],
  ['diagram', 'Diagram / Illustration'],
  ['image', 'Image'],
  ['note', 'Important note'],
  ['worked_example', 'Worked example'],
  ['step_by_step', 'Step-by-step explanation'],
  ['tip', 'Learning tip'],
  ['warning', 'Warning / Common mistake'],
  ['practice_question', 'Embedded practice question'],
  ['knowledge_check', 'Knowledge check'],
  ['revision_summary', 'Revision summary']
];

const NEXT_STATUS = {
  draft: [['review', 'Submit for review']],
  review: [['approved', 'Approve'], ['draft', 'Return to draft']],
  approved: [['published', 'Publish to students'], ['review', 'Back to review']],
  published: [['archived', 'Archive'], ['review', 'Unpublish to review']],
  archived: [['draft', 'Restore to draft']]
};

export async function booksAdminView(ctx, query) {
  const b = ctx.state.boot;
  if (!['admin', 'editor'].includes(b?.profile?.role)) {
    return {
      title: 'Book management',
      content: empty('Book management is restricted', 'Only authorised administrators and editors can manage the digital textbook library.'),
      actions: {}
    };
  }

  const books = await ctx.rpc('list_books_library', {});
  const tab = query.get('tab') || 'books';
  const selectedBookId = query.get('book');
  const selectedLessonId = query.get('lesson');

  if (selectedLessonId) {
    return lessonEditorView(ctx, selectedLessonId, books);
  }
  if (selectedBookId) {
    return bookDetailAdminView(ctx, selectedBookId);
  }

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Digital Book Library</span>
        <h1 class="mt">Book management (${books.length} books)</h1>
        <p class="small">Manage the 16 MyRank textbooks, review covers, edit chapters and lessons, and control publishing.</p>
      </div>
      <div class="row wrap">
        <a class="button ${tab === 'books' ? '' : 'secondary'}" href="#adult/books?tab=books">All books</a>
        <a class="button ${tab === 'covers' ? '' : 'secondary'}" href="#adult/books?tab=covers">Cover gallery (16)</a>
        <button class="button secondary" type="button" data-action="book-create">New book ${icon('plus')}</button>
      </div>
    </div>

    ${tab === 'covers' ? `
      <section class="card mt">
        <h2>Original MyRank Cover Preview Gallery</h2>
        <p class="small muted mt">Approve, reject or replace textbook covers before publishing.</p>
        <div class="book-grid mt">
          ${books.map(bk => `
            <article class="card book-card">
              <img src="${esc(bk.thumbnail_path || bk.cover_path)}" alt="${esc(bk.subject)} Book ${bk.book_number}: ${esc(bk.title)}" loading="lazy" class="book-cover-thumb">
              <div class="mt">
                <span class="tag ${subjectInfo(bk.subject).color}">${esc(bk.subject)}</span>
                <span class="tag ${bk.cover_status === 'approved' ? 'green' : bk.cover_status === 'rejected' ? 'red' : 'amber'}">${esc(bk.cover_status)}</span>
                <h3 class="mt">Book ${bk.book_number}: ${esc(bk.title)}</h3>
                <div class="row wrap mt">
                  <button class="button secondary" type="button" data-action="cover-approve" data-id="${esc(bk.id)}">Approve</button>
                  <button class="button secondary" type="button" data-action="cover-reject" data-id="${esc(bk.id)}">Reject</button>
                  <button class="text-button" type="button" data-action="cover-replace" data-id="${esc(bk.id)}">Replace</button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      </section>
    ` : `
      <section class="card mt">
        <div class="book-grid">
          ${books.map(bk => `
            <article class="card book-card">
              <div class="row">
                <img src="${esc(bk.thumbnail_path || bk.cover_path)}" alt="${esc(bk.title)}" loading="lazy" class="book-cover-mini">
                <div>
                  <span class="tag ${subjectInfo(bk.subject).color}">${esc(bk.subject)}</span>
                  <span class="tag ${bk.status === 'published' ? 'green' : bk.status === 'approved' ? 'blue' : 'amber'}">${esc(bk.status)}</span>
                  <h3 class="mt">Book ${bk.book_number}: ${esc(bk.title)}</h3>
                  <p class="small muted">${esc(bk.learning_level)} · ${bk.chapter_count} chapters · ${bk.lesson_count} lessons · v${bk.version}</p>
                </div>
              </div>
              <div class="row wrap mt">
                <a class="button secondary" href="#adult/books?book=${esc(bk.id)}">Manage chapters & lessons</a>
                ${(NEXT_STATUS[bk.status] || []).map(([st, label]) => `<button class="button" type="button" data-action="book-status" data-id="${esc(bk.id)}" data-status="${st}">${esc(label)}</button>`).join('')}
              </div>
            </article>
          `).join('')}
        </div>
      </section>
    `}
  `;

  const actions = {
    'book-status': async btn => {
      await ctx.rpc('admin_transition_book_status', { p_book_id: btn.dataset.id, p_status: btn.dataset.status });
      toast(`Book status updated to ${btn.dataset.status}.`);
      await ctx.refresh();
    },
    'cover-approve': async btn => {
      await ctx.rpc('admin_review_book_cover', { p_book_id: btn.dataset.id, p_status: 'approved' });
      toast('Cover approved.');
      await ctx.refresh();
    },
    'cover-reject': async btn => {
      await ctx.rpc('admin_review_book_cover', { p_book_id: btn.dataset.id, p_status: 'rejected', p_review_note: 'Needs revision' });
      toast('Cover marked rejected.');
      await ctx.refresh();
    },
    'cover-replace': btn => {
      modal('Replace book cover', `<form class="form">
        ${field('Cover asset path or URL', 'asset_url', 'text', 'required placeholder="/art/books/math-1.svg"')}
        ${field('Thumbnail path or URL (optional)', 'thumbnail_url', 'text', 'placeholder="/art/books/math-1-thumb.svg"')}
        ${field('Review note', 'review_note', 'text', 'placeholder="Updated illustration"')}
        ${errorOutput()}
        <button class="button" type="submit">Save cover</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_review_book_cover', {
              p_book_id: btn.dataset.id,
              p_status: 'approved',
              p_asset_url: fd.get('asset_url'),
              p_thumbnail_url: fd.get('thumbnail_url') || fd.get('asset_url'),
              p_review_note: fd.get('review_note')
            });
            close();
            toast('Cover replaced and approved.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'book-create': () => {
      modal('Create textbook', `<form class="form">
        <label class="field"><span>Subject</span><select name="subject">${['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'].map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select></label>
        ${field('Book number (1-4)', 'book_number', 'number', 'min="1" max="4" value="1" required')}
        ${field('Title', 'title', 'text', 'required')}
        ${field('Subtitle', 'subtitle', 'text', '')}
        <label class="field"><span>Learning level</span><select name="learning_level"><option>Foundation</option><option>Core Skills</option><option>Advanced</option><option>11+ Mastery</option></select></label>
        <label class="field"><span>Description</span><textarea name="description" rows="3"></textarea></label>
        ${errorOutput()}
        <button class="button" type="submit">Create book</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_book', {
              p_subject: fd.get('subject'),
              p_book_number: Number(fd.get('book_number')),
              p_title: fd.get('title'),
              p_subtitle: fd.get('subtitle'),
              p_description: fd.get('description'),
              p_learning_level: fd.get('learning_level')
            });
            close();
            toast('Book saved as draft.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    }
  };

  return { title: 'Book management', content, actions };
}

async function bookDetailAdminView(ctx, bookId) {
  const [overview, curr] = await Promise.all([
    ctx.rpc('get_book_overview', { p_book_id: bookId }),
    ctx.rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' })
  ]);
  const bk = overview.book;
  const chapters = overview.chapters || [];
  const topics = (curr.topics || []).filter(t => t.subject === bk.subject);
  const objectives = (curr.objectives || []).filter(o => o.subject === bk.subject);

  const content = `
    <div class="page-head">
      <div>
        <a class="small" href="#adult/books">← Back to all books</a>
        <h1 class="mt">${esc(bk.subject)} · Book ${bk.book_number}: ${esc(bk.title)}</h1>
        <p class="small muted">${esc(bk.subtitle)} · Status: <span class="tag">${esc(bk.status)}</span></p>
      </div>
      <div class="row wrap">
        <button class="button" type="button" data-action="chapter-add">Add chapter ${icon('plus')}</button>
      </div>
    </div>

    <div class="stack mt">
      ${chapters.map(ch => `
        <section class="card">
          <div class="row spread wrap">
            <div>
              <h2>Chapter ${ch.chapter_number}: ${esc(ch.title)}</h2>
              <p class="small muted">${esc(ch.description)} ${ch.topic_title ? '· Topic: ' + esc(ch.topic_title) : ''}</p>
            </div>
            <button class="button secondary" type="button" data-action="lesson-add" data-chapter="${esc(ch.id)}">Add lesson ${icon('plus')}</button>
          </div>
          <div class="stack mt">
            ${(ch.lessons || []).map(ls => `
              <div class="activity-row">
                <span class="tag ${ls.status === 'published' ? 'green' : 'amber'}">${esc(ls.status)}</span>
                <div class="activity-info">
                  <strong>${esc(ls.title)}</strong>
                  <span class="small muted">${ls.objective_id ? ' · Mapped to curriculum objective' : ' · Unmapped'}</span>
                </div>
                <a class="button secondary" href="#adult/books?lesson=${esc(ls.id)}">Edit blocks & map</a>
              </div>
            `).join('') || '<p class="small muted">No lessons in this chapter yet.</p>'}
          </div>
        </section>
      `).join('')}
    </div>
  `;

  const actions = {
    'chapter-add': () => {
      modal('Add chapter', `<form class="form">
        ${field('Chapter number', 'chapter_number', 'number', `min="1" value="${chapters.length + 1}" required`)}
        ${field('Title', 'title', 'text', 'required')}
        <label class="field"><span>Curriculum topic</span><select name="topic_id"><option value="">None</option>${topics.map(t => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select></label>
        <label class="field"><span>Description</span><textarea name="description" rows="2"></textarea></label>
        ${errorOutput()}
        <button class="button" type="submit">Save chapter</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_book_chapter', {
              p_book_id: bk.id,
              p_topic_id: fd.get('topic_id') || null,
              p_chapter_number: Number(fd.get('chapter_number')),
              p_title: fd.get('title'),
              p_description: fd.get('description'),
              p_position: chapters.length + 1
            });
            close();
            toast('Chapter added.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'lesson-add': btn => {
      modal('Add lesson', `<form class="form">
        ${field('Lesson title', 'title', 'text', 'required')}
        <label class="field"><span>Curriculum objective (optional)</span><select name="objective_id"><option value="">None</option>${objectives.map(o => `<option value="${esc(o.id)}">${esc(o.title)}</option>`).join('')}</select></label>
        <label class="field"><span>Introduction</span><textarea name="introduction" rows="2"></textarea></label>
        <label class="field"><span>Status</span><select name="status"><option value="draft">draft</option><option value="published">published</option></select></label>
        ${errorOutput()}
        <button class="button" type="submit">Save lesson</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_book_lesson', {
              p_chapter_id: btn.dataset.chapter,
              p_objective_id: fd.get('objective_id') || null,
              p_title: fd.get('title'),
              p_introduction: fd.get('introduction'),
              p_position: 1,
              p_status: fd.get('status')
            });
            close();
            toast('Lesson added.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    }
  };

  return { title: `${bk.title} · Chapters`, content, actions };
}

async function lessonEditorView(ctx, lessonId) {
  const [data, curr] = await Promise.all([
    ctx.rpc('get_book_lesson', { p_lesson_id: lessonId }),
    ctx.rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' })
  ]);
  const { book, chapter, lesson, blocks } = data;
  const weeks = curr.weeks || [];
  const objectives = (curr.objectives || []).filter(o => o.subject === book.subject);

  const content = `
    <div class="page-head">
      <div>
        <a class="small" href="#adult/books?book=${esc(book.id)}">← Back to ${esc(book.title)}</a>
        <h1 class="mt">${esc(lesson.title)}</h1>
        <p class="small muted">Chapter ${chapter.chapter_number}: ${esc(chapter.title)} · Status: <span class="tag">${esc(lesson.status)}</span></p>
      </div>
      <div class="row wrap">
        <button class="button secondary" type="button" data-action="lesson-map">Map to curriculum</button>
        <button class="button" type="button" data-action="block-add">Add content block ${icon('plus')}</button>
      </div>
    </div>

    <section class="card mt">
      <h2>Content blocks (${blocks.length})</h2>
      <div class="stack mt">
        ${blocks.map((blk, idx) => `
          <article class="card">
            <div class="row spread">
              <span class="tag">${idx + 1}. ${esc(BLOCK_TYPES.find(t => t[0] === blk.block_type)?.[1] || blk.block_type)}</span>
              <span class="small muted">Position ${blk.position}</span>
            </div>
            <p class="mt">${esc(blk.content?.text || blk.content?.title || blk.content?.latex || JSON.stringify(blk.content))}</p>
          </article>
        `).join('') || '<p class="small muted">No content blocks yet. Add headings, explanations, formulas, worked examples or embedded questions.</p>'}
      </div>
    </section>
  `;

  const actions = {
    'block-add': () => {
      modal('Add educational content block', `<form class="form">
        <label class="field"><span>Block type</span><select name="block_type">${BLOCK_TYPES.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
        ${field('Title (optional)', 'title', 'text', 'placeholder="e.g. Worked Example 1"')}
        <label class="field"><span>Content / Explanation / Formula</span><textarea name="text" rows="4" required></textarea></label>
        ${errorOutput()}
        <button class="button" type="submit">Add block</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            const type = fd.get('block_type');
            const payload = type === 'formula'
              ? { latex: fd.get('text'), caption: fd.get('title') || '' }
              : { title: fd.get('title') || '', text: fd.get('text') };
            await ctx.rpc('admin_save_content_block', {
              p_lesson_id: lesson.id,
              p_block_type: type,
              p_content: payload,
              p_position: blocks.length + 1
            });
            close();
            toast('Content block added.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'lesson-map': () => {
      modal('Map lesson to 36-week curriculum', `<form class="form">
        <label class="field"><span>Curriculum week</span><select name="week_id">${weeks.map(w => `<option value="${esc(w.id)}">Week ${w.week_number}: ${esc(w.title)}</option>`).join('')}</select></label>
        <label class="field"><span>Learning objective</span><select name="objective_id" required>${objectives.map(o => `<option value="${esc(o.id)}" ${lesson.objective_id === o.id ? 'selected' : ''}>${esc(o.title)}</option>`).join('')}</select></label>
        ${errorOutput()}
        <button class="button" type="submit">Save mapping</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            const obj = objectives.find(o => o.id === fd.get('objective_id'));
            await ctx.rpc('admin_map_lesson_curriculum', {
              p_lesson_id: lesson.id,
              p_week_id: fd.get('week_id'),
              p_topic_id: obj?.topic_id || null,
              p_objective_id: fd.get('objective_id')
            });
            close();
            toast('Lesson mapped to curriculum.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    }
  };

  return { title: `${lesson.title} · Lesson Editor`, content, actions };
}
