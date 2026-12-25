export const SUBJECTS = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];
export function boundedText(value, name, min, max) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max || /[<>]/.test(value) || value.includes(String.fromCharCode(0))) throw new Error('Invalid ' + name);
  return value.trim();
}
export function validateRequest(input) {
  if (!input || typeof input !== 'object') throw new Error('Invalid request');
  if (!SUBJECTS.includes(input.subject)) throw new Error('Choose a supported subject');
  return {
    subject: input.subject,
    skill: boundedText(input.skill, 'skill', 2, 80),
    difficulty: ['foundation', 'developing', 'stretch'].includes(input.difficulty) ? input.difficulty : 'foundation'
  };
}
export function validateDraft(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('The provider returned an invalid draft');
  const stem = boundedText(raw.stem, 'question', 10, 1800),
    explanation = boundedText(raw.explanation, 'explanation', 15, 2400);
  if (!Array.isArray(raw.options) || raw.options.length !== 4) throw new Error('A draft needs exactly four options');
  const options = raw.options.map((o, i) => {
    if (o?.id !== 'ABCD'[i]) throw new Error('Option IDs must be A to D');
    return {
      id: o.id,
      text: boundedText(o.text, 'option', 1, 350)
    };
  });
  if (new Set(options.map(o => o.text.toLowerCase())).size !== 4) throw new Error('Options must be different');
  if (typeof raw.correct_answer !== 'string' || !'ABCD'.includes(raw.correct_answer) || raw.correct_answer.length !== 1) throw new Error('A draft needs one valid answer');
  return {
    stem,
    options,
    correct_answer: raw.correct_answer,
    explanation
  };
}
export const validBearer = value => typeof value === 'string' && /^Bearer [A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+$/.test(value);
