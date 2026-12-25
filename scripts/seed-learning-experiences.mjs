// Original technical fixtures, not an academic approval or an official exam format.
import { createHash } from 'node:crypto';
const id = s => {
  const h = createHash('sha256').update('myrank-learning-v1:' + s).digest('hex').slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const synonyms = [['brave', 'courageous', 'sleepy', 'fragile', 'ancient'], ['brief', 'short', 'angry', 'heavy', 'polite'], ['cautious', 'careful', 'hungry', 'noisy', 'cheerful'], ['abundant', 'plentiful', 'narrow', 'silent', 'tired'], ['scarce', 'rare', 'bright', 'gentle', 'rough'], ['ancient', 'very old', 'very loud', 'very heavy', 'very soft'], ['reluctant', 'unwilling', 'colourful', 'wooden', 'generous'], ['vivid', 'bright', 'silent', 'timid', 'vacant'], ['generous', 'giving', 'noisy', 'empty', 'steep'], ['fragile', 'delicate', 'angry', 'plentiful', 'narrow'], ['enormous', 'huge', 'polite', 'quiet', 'rare'], ['swift', 'quick', 'heavy', 'old', 'wooden'], ['vacant', 'empty', 'brave', 'damp', 'noisy'], ['weary', 'tired', 'ancient', 'huge', 'narrow'], ['polite', 'courteous', 'fragile', 'empty', 'swift'], ['damp', 'slightly wet', 'very loud', 'very brave', 'completely empty']];
const antonyms = [['brave', 'timid', 'sleepy', 'wooden', 'colourful'], ['brief', 'lengthy', 'polite', 'damp', 'fragile'], ['cautious', 'reckless', 'narrow', 'wooden', 'hungry'], ['abundant', 'scarce', 'ancient', 'swift', 'gentle'], ['ancient', 'modern', 'quiet', 'heavy', 'delicate'], ['generous', 'selfish', 'steep', 'vacant', 'bright'], ['fragile', 'sturdy', 'tired', 'loud', 'rare'], ['enormous', 'tiny', 'sleepy', 'giving', 'wooden'], ['swift', 'slow', 'heavy', 'bright', 'giving'], ['vacant', 'occupied', 'courageous', 'careful', 'wet'], ['polite', 'rude', 'ancient', 'quick', 'plentiful'], ['damp', 'dry', 'enormous', 'courteous', 'timid'], ['noisy', 'quiet', 'ancient', 'rare', 'heavy'], ['steep', 'gentle', 'giving', 'wet', 'vacant'], ['rough', 'smooth', 'plentiful', 'courteous', 'short'], ['willing', 'reluctant', 'bright', 'sturdy', 'modern']];
const cloze = [['The path was ___, so only one person could walk along it at a time.', 'narrow', 'polite', 'noisy', 'generous'], ['Asha was ___ with the glass ornament because it could break easily.', 'careful', 'ancient', 'swift', 'vacant'], ['The room was ___: nobody was inside it.', 'vacant', 'generous', 'damp', 'enormous'], ['After walking all day, Ben was ___ and needed a rest.', 'weary', 'polite', 'abundant', 'fragile'], ['The towel was still ___ after being hung up for only a minute.', 'damp', 'brave', 'vacant', 'courteous'], ['The note was ___, containing only three words.', 'brief', 'enormous', 'reckless', 'noisy'], ['The ___ bridge had stood there for hundreds of years.', 'ancient', 'swift', 'generous', 'vacant'], ['Riya was ___ and shared her lunch with someone who had none.', 'generous', 'fragile', 'scarce', 'damp'], ['Water was ___ during the drought, so everyone saved as much as possible.', 'scarce', 'enormous', 'polite', 'vivid'], ['The bowl was ___, so we wrapped it carefully to prevent damage.', 'fragile', 'swift', 'generous', 'occupied'], ['The colours were ___ and stood out clearly against the grey wall.', 'vivid', 'weary', 'vacant', 'reluctant'], ['Omar was ___ to enter the race and said he would rather watch.', 'reluctant', 'abundant', 'ancient', 'fragile'], ['The rabbit made a ___ movement and disappeared before I could point to it.', 'swift', 'polite', 'damp', 'vacant'], ['The elephant was ___ compared with the tiny mouse beside it.', 'enormous', 'brief', 'courteous', 'scarce'], ['The child gave a ___ reply, saying please and thank you.', 'polite', 'vacant', 'reckless', 'weary'], ['Fruit was ___ after the harvest, with more than enough for everyone.', 'abundant', 'scarce', 'fragile', 'ancient']];
export async function seedLearningExperiences(db) {
  const diagnosticPapers = [];
  for (let part = 0; part < 4; part++) {
    const paper = id('fractions-evidence-paper-' + part);
    diagnosticPapers.push(paper);
    await db.query("insert into public.mr_papers(id,title,subject,description,duration_minutes,status,is_sample) values($1,$2,'Mathematics','Six original sample questions for reviewing comparable topic evidence. Academic approval pending.',8,'published',true) on conflict do nothing", [paper, 'Equivalent fractions · sample ' + (part + 1)]);
    for (let n = 0; n < 6; n++) {
      const x = part * 6 + n + 3,
        qid = id('fraction-evidence-' + x),
        version = id('fraction-evidence-version-' + x),
        position = n % 4,
        choices = [`${x}/${3 * x}`, `${x + 1}/${2 * x}`, `${x + 2}/${2 * x + 2}`];
      choices.splice(position, 0, `${x}/${2 * x}`);
      await db.query("insert into public.mr_questions(id,subject,skill,difficulty) values($1,'Mathematics','Equivalent fractions','foundation') on conflict do nothing", [qid]);
      await db.query("insert into public.mr_question_versions(id,question_id,version,stem,options,status,provenance,is_sample,review_note,published_at) values($1,$2,1,'Which fraction is equal to one half?',$3::jsonb,'published','Original technical sample. Academic and curriculum review pending.',true,'Fictional development fixture; not educational approval.',now()) on conflict do nothing", [version, qid, JSON.stringify(choices.map((text, i) => ({
        id: 'ABCD'[i],
        text
      })))]);
      await db.query('insert into myrank_private.answer_keys values($1,$2,$3) on conflict do nothing', [version, 'ABCD'[position], `Dividing the numerator ${x} and denominator ${2 * x} by ${x} gives 1/2. The numerator is half of the denominator.`]);
      await db.query('insert into public.mr_paper_items values($1,$2,$3) on conflict do nothing', [paper, n + 1, version]);
    }
  }
  const groups = {
    synonyms,
    antonyms,
    cloze
  };
  for (const [kind, items] of Object.entries(groups)) for (let part = 0; part < 2; part++) {
    const paperId = id(kind + '-paper-' + part),
      title = (kind === 'cloze' ? 'Cloze sentences' : kind[0].toUpperCase() + kind.slice(1)) + ' · sample ' + (part + 1);
    await db.query("insert into public.mr_papers(id,title,subject,description,duration_minutes,status,is_sample) values($1,$2,'English','Original sample vocabulary questions; educational approval pending.',10,'published',true) on conflict do nothing", [paperId, title]);
    await db.query("insert into public.mr_assessment_settings(paper_id,kind) values($1,$2) on conflict do nothing", [paperId, kind]);
    for (let i = 0; i < 8; i++) {
      const [word, correct, ...wrong] = items[part * 8 + i],
        stem = kind === 'cloze' ? word : `Choose the ${kind === 'synonyms' ? 'closest' : 'opposite'} meaning of “${word}”.`;
      const qid = id(kind + '-question-' + (part * 8 + i)),
        version = id(kind + '-version-' + (part * 8 + i));
      const position = i % 4,
        choices = wrong.slice();
      choices.splice(position, 0, correct);
      const options = choices.map((text, j) => ({
        id: 'ABCD'[j],
        text
      }));
      const explanation = kind === 'cloze' ? `“${correct}” fits the meaning supplied by the rest of the sentence.` : `“${correct}” is ${kind === 'synonyms' ? 'a similar' : 'an opposite'} meaning of “${word}”.`;
      await db.query("insert into public.mr_questions(id,subject,skill,difficulty) values($1,'English',$2,'foundation') on conflict do nothing", [qid, kind === 'cloze' ? 'Cloze vocabulary' : kind === 'synonyms' ? 'Synonyms' : 'Antonyms']);
      await db.query("insert into public.mr_question_versions(id,question_id,version,stem,options,status,provenance,is_sample,review_note,published_at) values($1,$2,1,$3,$4::jsonb,'published','Original MyRank technical sample; educational approval pending.',true,'Development fixture, not an academic approval.',now()) on conflict do nothing", [version, qid, stem, JSON.stringify(options)]);
      await db.query('insert into myrank_private.answer_keys values($1,$2,$3) on conflict do nothing', [version, 'ABCD'[position], explanation]);
      await db.query('insert into public.mr_paper_items values($1,$2,$3) on conflict do nothing', [paperId, i + 1, version]);
    }
  }
  const mock = id('four-section-mock');
  const {
    rows
  } = await db.query("select i.question_version_id,p.subject,i.position from public.mr_paper_items i join public.mr_papers p on p.id=i.paper_id where p.title like '%sample starter' order by case p.subject when 'Mathematics' then 1 when 'English' then 2 when 'Verbal Reasoning' then 3 else 4 end,i.position");
  if (rows.length === 32) {
    await db.query("insert into public.mr_papers(id,title,subject,description,duration_minutes,status,is_sample) values($1,'Four-subject sample mock','Mathematics','Original sample format. Not an official examination or readiness prediction.',32,'published',true) on conflict do nothing", [mock]);
    for (let i = 0; i < rows.length; i++) await db.query('insert into public.mr_paper_items values($1,$2,$3) on conflict do nothing', [mock, i + 1, rows[i].question_version_id]);
    const sections = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'].map((title, i) => ({
      title,
      first_position: i * 8 + 1,
      last_position: i * 8 + 8,
      duration_seconds: 480
    }));
    await db.query("insert into public.mr_assessment_settings(paper_id,kind,format_label,sections,instructions) values($1,'mock','Four-subject sample',$2::jsonb,'Work independently. Each section has eight minutes before configured extra time. Closed sections cannot be reopened. This is a technical demonstration format, not an official exam-board specification.') on conflict do nothing", [mock, JSON.stringify(sections)]);
  }
  return {
    mock,
    diagnosticPapers,
    vocabularyPapers: Object.keys(groups).flatMap(kind => [id(kind + '-paper-0'), id(kind + '-paper-1')])
  };
}
