// src/utils/fuzzySearch.js
//
// Forgiving text search for the Home search box:
//   - ignores capitals and punctuation:  "AC-Blower" == "ac blower" == "acblower"
//   - allows small spelling mistakes:    "ac bowler" finds "AC-blower"
//   - every word typed must match something (in any order): "blower ac" works too
//
// score(query, fields) returns 0 for "no match", otherwise higher = better match.

/** "AC-Blower (Repair)" -> "ac blower repair" */
export const normalize = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // accents
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const words = (text) => normalize(text).split(" ").filter(Boolean);

/** Edit distance with swapped neighbours counting as one edit, stops early past `max`. */
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
  }
  return prev[b.length];
}

// How many typing mistakes a word of this length may have
// (2 from 5 letters: "break" -> "brake", "chnage" -> "change"; the first letter must match then)
const allowedMistakes = (len) => (len <= 3 ? 0 : len === 4 ? 1 : 2);

/** How well one typed word matches one word of the text (0 = not at all). */
function wordScore(q, w) {
  if (w === q) return 3;
  if (w.startsWith(q)) return 2.5; // still typing: "blo" -> "blower"
  if (q.length >= 3 && w.includes(q)) return 2;
  const max = allowedMistakes(q.length);
  if (!max) return 0;
  // also compare against the start of a longer word ("bowl" vs "blower")
  const target = w.length > q.length + max ? w.slice(0, q.length + max) : w;
  const d = Math.min(editDistance(q, w, max), editDistance(q, target, max));
  if (d > max || (d >= 2 && q[0] !== w[0])) return 0;
  return 1.5 - d * 0.25;
}

/**
 * @param {string} query  what the user typed
 * @param {Array<[string, number]>} fields  [text, weight] pairs, e.g. [["AC-blower", 3], ["Abc Garage", 1]]
 */
export function score(query, fields) {
  const qWords = words(query);
  if (!qWords.length) return 0;
  const fieldWords = fields.map(([text, weight]) => [words(text), weight, normalize(text)]);

  // Whole phrase typed without spaces / with different spacing ("acblower")
  const qCompact = qWords.join("");
  let phraseBonus = 0;
  for (const [, weight, norm] of fieldWords) {
    const compact = norm.replace(/ /g, "");
    if (norm.startsWith(qWords.join(" "))) phraseBonus = Math.max(phraseBonus, 3 * weight);
    else if (qCompact.length >= 3 && compact.includes(qCompact))
      phraseBonus = Math.max(phraseBonus, 2 * weight);
  }

  let total = 0;
  for (const q of qWords) {
    let best = 0;
    for (const [ws, weight] of fieldWords) {
      for (const w of ws) {
        const s = wordScore(q, w) * weight;
        if (s > best) best = s;
      }
    }
    if (best === 0 && phraseBonus === 0) return 0; // every typed word must match
    total += best;
  }
  return total + phraseBonus;
}
