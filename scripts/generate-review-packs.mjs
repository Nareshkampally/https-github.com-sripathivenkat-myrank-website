import fs from 'node:fs/promises';
import path from 'node:path';
import { createLocalPreview } from './local-preview.mjs';
import { createServer } from './dev.mjs';
import { createTestTransport } from '../test/http-transport.mjs';

const SUBJECTS = [
  ['Mathematics', 'mathematics_review_pack.md'],
  ['English', 'english_review_pack.md'],
  ['Verbal Reasoning', 'verbal_reasoning_review_pack.md'],
  ['Non-Verbal Reasoning', 'non_verbal_reasoning_review_pack.md']
];

const OUT_DIR = path.resolve(process.cwd(), 'docs', 'review-packs');

function formatBlock(blk) {
  const c = blk.content || {};
  const label = blk.block_type.replaceAll('_', ' ').toUpperCase();
  if (blk.block_type === 'heading') return `#### ${c.text || c.title || ''}\n`;
  if (blk.block_type === 'paragraph') return `**${label}:** ${c.text || ''}\n`;
  if (blk.block_type === 'diagram') return `**DIAGRAM (${c.kind || 'diagram'}):** ${c.caption || c.title || c.alt || 'See digital reader SVG.'}\n`;
  if (blk.block_type === 'worked_example') {
    const steps = Array.isArray(c.steps) ? c.steps.map((s, i) => `  ${i + 1}. ${s}`).join('\n') : '';
    return `**WORKED EXAMPLE:** ${c.prompt || c.question || c.title || ''}\n${steps ? steps + '\n' : ''}${c.answer ? `  - Answer: ${c.answer}\n` : ''}${c.explanation ? `  - Explanation: ${c.explanation}\n` : ''}`;
  }
  if (blk.block_type === 'practice_question' || blk.block_type === 'knowledge_check') {
    const opts = Array.isArray(c.options) ? c.options.map(o => `  - ${typeof o === 'string' ? o : `${o.id || ''}: ${o.text || ''}`}`).join('\n') : '';
    return `**${label}:** ${c.question || c.prompt || c.stem || ''}\n${opts ? opts + '\n' : ''}${c.answer ? `  - Key: ${c.answer}\n` : ''}${c.explanation ? `  - Explanation: ${c.explanation}\n` : ''}`;
  }
  if (blk.block_type === 'warning') return `**COMMON MISTAKE WARNING:** ${c.text || c.warning || c.title || ''}\n`;
  if (blk.block_type === 'revision_summary') return `**REVISION SUMMARY:** ${c.text || c.summary || (Array.isArray(c.points) ? c.points.join(' | ') : '')}\n`;
  return `**${label}:** ${JSON.stringify(c)}\n`;
}

function renderMarkdownPack(pack) {
  const lines = [
    `# MyRank Educator Review Pack — ${pack.subject}`,
    '',
    '> **STATUS:** DRAFT — AWAITING QUALIFIED HUMAN ACADEMIC REVIEW',
    '> **SIGN-OFF:** Not reviewed. No reviewer name, date, or approval has been recorded.',
    '> **RULE:** Do not publish until an authorised administrator completes formal approval.',
    '',
    '## Reviewer Checklist',
    ''
  ];

  for (const item of pack.checklist || []) {
    lines.push(`- [ ] **${item.key}:** ${item.label}`);
  }

  lines.push('', '## Reviewer Details & Sign-Off (Leave Blank Until Reviewed)', '');
  lines.push('- Reviewer Name: `____________________________`');
  lines.push('- Qualification / Role: `____________________________`');
  lines.push('- Review Date: `____-__-__`');
  lines.push('- Decision (`approved` / `revision_requested`): `____________________________`');
  lines.push('- Required Corrections:', '', '> _Enter required corrections here._', '');

  for (const book of pack.books || []) {
    lines.push('---', '', `## Book ${book.book_number}: ${book.title}`, '');
    lines.push(`- **Level:** ${book.learning_level} | **Status:** \`${book.status}\` | **Version:** ${book.version}`, '');
    for (const ch of book.chapters || []) {
      lines.push(`### Chapter ${ch.chapter_number}: ${ch.title}`, '');
      for (const lesson of ch.lessons || []) {
        lines.push(`#### Lesson ${lesson.lesson_number}: ${lesson.title} (\`${lesson.status}\`)`, '');
        if (lesson.mapped_objectives?.length) {
          lines.push('**Mapped Learning Objectives:**');
          for (const ob of lesson.mapped_objectives) {
            lines.push(`- ${ob.title} _(${ob.skill})_`);
          }
          lines.push('');
        }
        for (const blk of lesson.blocks || []) {
          lines.push(formatBlock(blk));
        }
        lines.push('**Lesson Feedback:** `[ ] Approved  [ ] Revision Requested`  |  Comments: `______________________`', '');
      }
    }
  }

  return lines.join('\n');
}

const preview = await createLocalPreview();
const server = createServer({ preview });
const transport = createTestTransport(server);
try {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const sessRes = await transport.fetch(transport.base + '/__preview/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'admin' })
  });
  const adminToken = (await sessRes.json()).session.access_token;

  for (const [subject, filename] of SUBJECTS) {
    const res = await transport.fetch(transport.base + '/__preview/rest/v1/rpc/admin_export_subject_review_pack', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + adminToken
      },
      body: JSON.stringify({ p_subject: subject })
    });
    const pack = await res.json();
    if (!res.ok) throw new Error(`Failed to export ${subject}: ${JSON.stringify(pack)}`);
    const md = renderMarkdownPack(pack);
    await fs.writeFile(path.join(OUT_DIR, filename), md, 'utf8');
    console.log(`Generated ${filename} (${pack.books.length} books, ${md.length} bytes)`);
  }
} finally {
  await transport.close();
  await preview.close();
}
