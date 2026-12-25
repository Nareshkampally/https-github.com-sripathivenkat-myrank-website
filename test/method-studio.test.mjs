import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { methods } from '../public/method-catalogue.js';
import { renderMethodModel, modelCalculations, fraction, letter } from '../public/method-models.js';
import { methodCatalogue, curriculumLesson } from '../public/method-studio.js';
test('all forty methods have topic-specific teaching models without public challenge keys', async () => {
  assert.equal(methods.length, 40);
  assert.equal(new Set(methods.map(m => m.id)).size, 40);
  for (const method of methods) {
    assert.equal(method.steps.length, 3);
    assert.equal(method.academic_review_pending, true);
    assert.equal(method.questions, undefined);
    assert.equal(method.twins, undefined);
    const html = renderMethodModel(method.id);
    assert.ok(html.length > 180, method.id);
    assert.doesNotMatch(html, /NaN|undefined|<script|onerror=/, method.id);
    assert.ok(/role="img"|model-word-cards|ratio-bars|range|comparison-wall|sequence-units|cube-scene/.test(html), method.id);
  }
  const modelDigest = createHash('sha256').update(await readFile(new URL('../public/method-models.js', import.meta.url), 'utf8')).digest('hex');
  for (const {
    review_version,
    ...body
  } of methods) assert.equal(review_version, createHash('sha256').update(JSON.stringify(body) + modelDigest).digest('hex'), 'Teaching content/model changed without regenerating its exact review version.');
  const publicSource = await readFile(new URL('../public/method-catalogue.js', import.meta.url), 'utf8');
  assert.doesNotMatch(publicSource, /correct_answer|version_id|"options"|"questions"/);
  const bank = JSON.parse(await readFile(new URL('../scripts/content/legacy-method-bank.json', import.meta.url), 'utf8'));
  assert.equal(bank.methods.reduce((n, m) => n + m.questions.length, 0), 400);
});
test('visual calculations retain the stated units and mathematical relationships', () => {
  assert.equal(modelCalculations.sale(96, 20), 120);
  assert.deepEqual(modelCalculations.ratio(72, 3, 5), [27, 45]);
  assert.equal(modelCalculations.distance(72, 45), 54);
  assert.deepEqual(modelCalculations.venn(20, 15, 9, 6), {
    aOnly: 11,
    bOnly: 6,
    total: 32
  });
  assert.equal(modelCalculations.work(4, 6), 2.4);
  assert.equal(fraction(30, 90), '1/3');
  assert.equal(letter('K', 3), 'N');
  assert.equal(letter('Z', 1), 'A');
  assert.match(renderMethodModel('math-probability-tree'), /1\/3/);
  assert.match(renderMethodModel('nvr-compass-dial', {
    angle: 135
  }), /SE/);
  assert.match(renderMethodModel('nvr-compass-dial', {
    angle: 360
  }), /→ N/);
  assert.match(renderMethodModel('math-venn-diagrams', {
    both: 9
  }), /total class|class of 32/);
});
test('catalogue shows one subject at a time and live mode withholds unapproved methods', () => {
  const original = globalThis.window;
  try {
    globalThis.window = {
      MYRANK_CONFIG: {
        previewMode: true
      }
    };
    const view = methodCatalogue({}, new URLSearchParams());
    assert.equal((view.content.match(/class="method-choice"/g) || []).length, 10);
    assert.match(view.content, /Work back from a sale/);
    assert.doesNotMatch(view.content, /Decode an unfamiliar word/);
    const lesson = curriculumLesson({}, new URLSearchParams('method=math-venn-diagrams'), {
      papers: []
    });
    assert.match(lesson.content, /Sort overlapping groups/);
    assert.match(lesson.content, /Overlapping French and German groups/);
    assert.doesNotMatch(lesson.content, /sale price/);
    window.MYRANK_CONFIG = {
      previewMode: false,
      approvedMethodVersions: {}
    };
    assert.match(methodCatalogue({}, new URLSearchParams()).content, /Reviewed methods are on their way/);
    assert.throws(() => curriculumLesson({}, new URLSearchParams('method=math-venn-diagrams'), {
      papers: []
    }), /awaiting review/);
    window.MYRANK_CONFIG.approvedMethodVersions = {
      'math-venn-diagrams': methods.find(m => m.id === 'math-venn-diagrams').review_version
    };
    assert.doesNotThrow(() => curriculumLesson({}, new URLSearchParams('method=math-venn-diagrams'), {
      papers: []
    }));
  } finally {
    globalThis.window = original;
  }
});
