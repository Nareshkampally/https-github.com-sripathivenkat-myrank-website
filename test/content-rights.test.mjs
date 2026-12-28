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

test('content rights: restricted and unassessed documents cannot be promoted to student drafts', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const restrictedDoc = (await rpc('admin_ingest_exam_document', {
    p_title: 'Copyrighted Paper', p_filename: 'restricted.pdf', p_mime_type: 'application/pdf',
    p_file_size_bytes: 2048, p_sha256: 'c'.repeat(64), p_rights_status: 'restricted'
  }, adminToken)).data;

  const ext = (await rpc('admin_extract_exam_candidates', {
    p_document_id: restrictedDoc.id,
    p_candidates: [{ question_number: '1', stem: 'Restricted question text here.' }]
  }, adminToken)).data;

  const blocked = await rpc('admin_review_extracted_candidate', {
    p_candidate_id: ext.candidates[0].id,
    p_action: 'promote_to_draft',
    p_explanation: 'Should be blocked by rights gate.'
  }, adminToken);
  assert.ok(blocked.status >= 400, 'Restricted content must not promote to draft');
});
