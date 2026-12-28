import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';

const preview = await createLocalPreview();
const server = createServer({ preview });
const transport = createTestTransport(server);
const { base, fetch } = transport;

test.after(async () => { await transport.close(); await preview.close(); });

async function post(endpoint, body = {}, token) {
  const res = await fetch(base + '/__preview' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}
const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);

test('question extraction: segmentation, duplicate detection, quality score & draft promotion', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const doc = (await rpc('admin_ingest_exam_document', {
    p_title: 'MyRank Extraction Test', p_filename: 'test.pdf', p_mime_type: 'application/pdf',
    p_file_size_bytes: 4096, p_sha256: 'b'.repeat(64), p_rights_status: 'original_myrank'
  }, adminToken)).data;

  const ext = (await rpc('admin_extract_exam_candidates', {
    p_document_id: doc.id,
    p_candidates: [
      { question_number: '1', stem: 'Calculate 45 multiplied by 12.', page_number: 1, marks: 2, question_type: 'numeric' },
      { question_number: '2', stem: 'Short?', page_number: 2, marks: 1 }
    ]
  }, adminToken)).data;
  assert.equal(ext.extracted_count, 2);
  assert.equal(ext.candidates[0].duplicate_status, 'unique');
  assert.ok(ext.candidates[1].quality_score < 100);

  const promoted = await rpc('admin_review_extracted_candidate', {
    p_candidate_id: ext.candidates[0].id,
    p_action: 'promote_to_draft',
    p_explanation: '45 x 10 = 450 and 45 x 2 = 90, total 540.',
    p_correct_answer: '540'
  }, adminToken);
  assert.equal(promoted.status, 200);
  assert.equal(promoted.data.draft.version.status, 'draft');
});
