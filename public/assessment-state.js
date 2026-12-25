// A section closes with the answers accepted by the server. Late local drafts
// must not be retried against a closed section or block a later section.
export function reconcileClosedSections(questions, responses, payload) {
  const closed = (payload.sections || []).filter(s => s.closed_at),
    saved = new Map((payload.responses || []).map(r => [r.question_version_id, r]));
  let discarded = 0;
  for (const q of questions) {
    if (!closed.some(s => q.position >= s.first_position && q.position <= s.last_position)) continue;
    const local = responses.get(q.id),
      accepted = saved.get(q.id);
    if (local?.dirty && (local.answer || null) !== (accepted?.answer || null)) discarded++;
    if (accepted) responses.set(q.id, {
      ...accepted,
      dirty: false
    });else responses.delete(q.id);
  }
  return {
    discarded
  };
}
