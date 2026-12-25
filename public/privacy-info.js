export const privacyVersion = '2026-12-01';
export const privacyContact = 'Naresh@tagmatix360.com';
export const technicalContact = 'Naresh@tagmatix360.com';
// Information before submission, rather than bundled consent to every use.
export function parentPrivacySummary() {
  return '<p class="small" data-privacy-notice="' + privacyVersion + '">TAGMATIX360 LTD is responsible for your family\u2019s information. We use account details and your child\u2019s learning records to provide MyRank. A linked parent or guardian can see their child\u2019s learning. Read the <a href="/privacy.html" target="_blank" rel="noopener">Privacy Notice</a> and <a href="/privacy-child.html" target="_blank" rel="noopener">explanation for children</a> before continuing. Optional question timing and visibility observations are off.</p>';
}
export function childPrivacySummary() {
  return '<p class="small" data-child-privacy-notice="' + privacyVersion + '">MyRank remembers your activities and answers. Your linked grown-up can see your learning. <a href="/privacy-child.html" target="_blank" rel="noopener">See what happens to your information</a>.</p>';
}
