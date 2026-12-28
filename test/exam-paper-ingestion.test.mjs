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

test('exam paper ingestion: PDF/DOCX/CSV validation, oversized & disallowed rejection', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const sha = 'a'.repeat(64);

  for (const [ext, mime] of [['paper.pdf', 'application/pdf'], ['paper.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], ['paper.csv', 'text/csv']]) {
    const res = await rpc('admin_ingest_exam_document', {
      p_title: 'Sample ' + ext, p_filename: ext, p_mime_type: mime, p_file_size_bytes: 2048, p_sha256: sha, p_rights_status: 'original_myrank'
    }, adminToken);
    assert.equal(res.status, 200);
    assert.equal(res.data.processing_status, 'validated');
  }

  // Oversized > 25MB rejected
  const big = await rpc('admin_ingest_exam_document', {
    p_title: 'Too Big', p_filename: 'big.pdf', p_mime_type: 'application/pdf', p_file_size_bytes: 30000000, p_sha256: sha
  }, adminToken);
  assert.ok(big.status >= 400);

  // Disallowed executable extension rejected
  const exe = await rpc('admin_ingest_exam_document', {
    p_title: 'Bad', p_filename: 'bad.exe', p_mime_type: 'application/pdf', p_file_size_bytes: 100, p_sha256: sha
  }, adminToken);
  assert.ok(exe.status >= 400);

  // Non-staff denied
  const unauth = await rpc('admin_ingest_exam_document', {
    p_title: 'Parent', p_filename: 'p.pdf', p_mime_type: 'application/pdf', p_file_size_bytes: 100, p_sha256: sha
  }, parentToken);
  assert.ok(unauth.status >= 400);
});
