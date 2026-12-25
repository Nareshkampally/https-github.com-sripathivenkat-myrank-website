// Reproduce a candidate from its exact registered export before human approval.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { trainResponseModel } from './train-response-model.mjs';
export function verifyResponseModel(dataset, candidate, rawDataset = JSON.stringify(dataset)) {
  const expected = trainResponseModel(dataset, rawDataset);
  const fields = ['schema', 'feature_version', 'weights', 'means', 'scales', 'intercept', 'threshold', 'validation_context', 'context', 'dataset', 'evaluation', 'release_gates_met'];
  const mismatches = fields.filter(key => !isDeepStrictEqual(candidate[key], expected[key]));
  if (mismatches.length) throw new Error('Candidate does not reproduce from the registered export: ' + mismatches.join(', '));
  return {
    reproducible: true,
    release_gates_met: expected.release_gates_met,
    sha256: expected.dataset.sha256,
    source: expected.dataset.source,
    notice: 'Reproducibility is not educational validation. No model was activated.'
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const [input, model] = process.argv.slice(2);
    if (!input || !model) throw new Error('Usage: node scripts/verify-response-model.mjs exact-export.json candidate-model.json');
    const raw = await readFile(input, 'utf8');
    const result = verifyResponseModel(JSON.parse(raw), JSON.parse(await readFile(model, 'utf8')), raw);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
