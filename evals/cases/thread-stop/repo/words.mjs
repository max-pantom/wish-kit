/** The words of a text with how often each appears, most frequent first, then alphabetical. */
export function countWords(text) {
  const words = text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  const out = [];
  for (const w of words) {
    if (out.some((o) => o.word === w)) continue;
    out.push({ word: w, count: words.filter((x) => x === w).length });
  }
  return out.sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1));
}
