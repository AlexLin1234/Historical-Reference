/**
 * Make free text safe inside an Elasticsearch query string: keep words,
 * quoted phrases, AND/OR/NOT and a leading "-" on a word; drop field names,
 * groups, wildcards, ranges and escapes, and close an unpaired quote.
 */
export function safeQueryText(text: string): string {
  let t = text.replace(/[+!(){}[\]^~*?:\\/&|<>=]/g, ' ');
  // A "-" only means "not" at the start of a word.
  t = t.replace(/(^|\s)-+(?=\S)/g, '$1\u0000').replace(/-/g, ' ').replace(/\u0000/g, '-');
  if ((t.match(/"/g) ?? []).length % 2 === 1) t = t.replace(/"(?=[^"]*$)/, ' ');
  t = t.replace(/""/g, ' ').replace(/\s+/g, ' ').trim();
  // Operators on their own, or at either end, would be a syntax error.
  t = t.replace(/^(?:(?:AND|OR|NOT)\s+)+|(?:\s+(?:AND|OR|NOT))+$/g, '').trim();
  return /^(?:AND|OR|NOT|-)?$/.test(t) ? '' : t;
}

export const phraseValue = (v: string) => v.replace(/["\\]/g, ' ').trim();
