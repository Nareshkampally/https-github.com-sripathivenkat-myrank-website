// Local fictional preview only; no remote connection or production approval.
import { readFile } from 'node:fs/promises';
export async function seedLegacyMethods(db) {
  const bank = JSON.parse(await readFile(new URL('./content/legacy-method-bank.json', import.meta.url), 'utf8'));
  for (const method of bank.methods) {
    for (const [qIndex, q] of method.questions.entries()) {
      await db.query("insert into public.mr_questions(id,subject,skill,difficulty) values($1,$2,$3,$4) on conflict do nothing", [q.id, method.subject, method.title, qIndex < 3 ? 'foundation' : qIndex < 7 ? 'developing' : 'stretch']);
      await db.query("insert into public.mr_question_versions(id,question_id,version,stem,options,status,provenance,is_sample,review_note,published_at) values($1,$2,coalesce((select max(version)+1 from public.mr_question_versions where question_id=$2),1),$3,$4::jsonb,'draft',$5,true,'Unreviewed legacy source draft. Check the answer, explanation, age suitability, visual context and rights before approval.',now()) on conflict do nothing", [q.version_id, q.id, q.stem, JSON.stringify(q.options), 'User-provided legacy method snapshot ' + bank.source_sha256 + '. Academic, age-suitability and rights review pending.']);
      await db.query('insert into myrank_private.answer_keys values($1,$2,$3) on conflict do nothing', [q.version_id, q.correct_answer, q.explanation]);
    }
  }
  return {
    methods: bank.methods.length,
    questions: 400
  };
}
