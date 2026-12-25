// One casing rule for interface titles, including content added after navigation.
// Assessment text and prose retain their original spelling and punctuation.
const titles = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', '[role="heading"]', '.t1', '.t2', '.t3', '[data-title-case]', '.eyebrow', '.sidebar-label', 'button', 'a', '.button', '.text-button', 'summary', 'th', 'dt', 'label.field > span', 'label.option-row strong', 'legend', '.overview-section-head > a', '.overview-subject-name > strong', '.overview-detail-label strong', '.overview-try-together > strong', '.overview-shortcuts strong', '.workspace-breadcrumb', '.tag'].join(',');
const preserve = ['[data-preserve-case]', '[contenteditable]', 'input', 'textarea', 'select', 'script', 'style', 'svg', 'code', 'kbd', 'p', 'small', '.stem', '.vocab-word', '.answer-option', '.answer-text', '.review-item h3', '.print-question h3', '.mistake-card h3', '.publication-options', '.lesson-interaction', '.method-model'].join(',');
export function titleCase(value) {
  const text = String(value ?? '');
  // Complete sentences, questions and exclamations remain in sentence case.
  if (/[.!?…]["'’”)]*(?:\s|$)/u.test(text)) return text;
  return text.replace(/\S+/gu, token => {
    if (/@|https?:\/\/|www\.|[_/\\]/iu.test(token)) return token;
    return token.replace(/\p{L}[\p{L}\p{M}\p{N}]*(?:['’][\p{L}\p{M}]+)*/gu, word => word[0].toLocaleUpperCase('en-GB') + word.slice(1));
  });
}
export function formatInterfaceTitles(root) {
  const candidates = [...(root.matches?.(titles) ? [root] : []), ...root.querySelectorAll(titles)];
  for (const element of candidates) {
    if (element.closest(preserve)) continue;
    const walker = element.ownerDocument.createTreeWalker(element, 4 /* SHOW_TEXT */);
    for (let node; node = walker.nextNode();) {
      if (node.parentElement.closest(preserve)) continue;
      const formatted = titleCase(node.data);
      if (formatted !== node.data) node.data = formatted;
    }
  }
}
export function watchInterfaceTitles(hosts) {
  const observer = new MutationObserver(records => {
    const changed = new Set();
    for (const record of records) {
      const element = record.target.nodeType === 3 ? record.target.parentElement : record.target;
      const heading = element.closest?.(titles);
      if (heading) changed.add(heading);
      for (const node of record.addedNodes) if (node.nodeType === 1) changed.add(node);
    }
    for (const element of changed) if (element.isConnected) formatInterfaceTitles(element);
  });
  for (const host of hosts.filter(Boolean)) {
    formatInterfaceTitles(host);
    observer.observe(host, {
      subtree: true,
      childList: true,
      characterData: true
    });
  }
  return () => observer.disconnect();
}
