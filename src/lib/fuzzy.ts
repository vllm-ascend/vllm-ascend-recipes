/**
 * Lightweight fuzzy matching used by the Browse search bar.
 *
 * Matching tiers (strongest first):
 *  1. exact substring  -> highest score, earlier position scores higher
 *  2. ordered subsequence -> consecutive runs and word boundaries score higher
 *  3. bounded edit distance -> tolerates a few typos on short fields
 *
 * A negative score means no match. The larger the score, the better the match.
 */

const NO_MATCH = -1;

function isAlnum(ch: string): boolean {
  return /[a-z0-9]/.test(ch);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

/** Ordered subsequence match; consecutive runs and word boundaries score extra. */
function subsequenceScore(q: string, t: string): number {
  let score = 0;
  let ti = 0;
  let prev = -2;
  for (let qi = 0; qi < q.length; qi++) {
    const ch = q[qi];
    let found = -1;
    for (let i = ti; i < t.length; i++) {
      if (t[i] === ch) {
        found = i;
        break;
      }
    }
    if (found === -1) return NO_MATCH;
    if (found === prev + 1) score += 8; // consecutive run
    if (found === 0 || !isAlnum(t[found - 1])) score += 4; // word/start boundary
    score += 1;
    prev = found;
    ti = found + 1;
  }
  return score;
}

/**
 * Typo tolerance via bounded Levenshtein over sliding windows.
 * Only worthwhile for short texts and queries of at least 4 chars.
 */
function typoScore(q: string, t: string): number {
  if (q.length < 4 || t.length > 80) return NO_MATCH;
  const allowed = q.length <= 6 ? 1 : 2;
  const minLen = Math.max(1, q.length - allowed);
  const maxLen = Math.min(t.length, q.length + allowed);
  let best = Infinity;
  for (let len = minLen; len <= maxLen; len++) {
    for (let start = 0; start + len <= t.length; start++) {
      const d = levenshtein(q, t.slice(start, start + len));
      if (d < best) best = d;
      if (best === 0) break;
    }
    if (best === 0) break;
  }
  return best <= allowed ? 12 - 4 * best : NO_MATCH;
}

/**
 * Returns a score >= 0 when `query` fuzzy-matches `text`, -1 otherwise.
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.trim().toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  if (!t) return NO_MATCH;

  const exact = t.indexOf(q);
  if (exact !== -1) return 10000 - exact;

  const sub = subsequenceScore(q, t);
  if (sub !== NO_MATCH) return sub;

  return typoScore(q, t);
}

/** Exact substring match; -1 when absent. Used for free-text fields. */
export function exactScore(query: string, text: string): number {
  const q = query.trim().toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  const idx = t.indexOf(q);
  return idx === -1 ? NO_MATCH : 10000 - idx;
}

/**
 * Picks the field with the best match. Field order breaks ties
 * (earlier fields win), so put the most meaningful fields first.
 *
 * `fuzzyFields` opt in to fuzzy matching (subsequence / typo tolerance),
 * which is only meaningful for short identifier-like fields. Free-text
 * fields such as descriptions must stay on exact substring matching,
 * otherwise scattered characters in a long sentence produce noise
 * (e.g. "flash" matching "GLM-5 ... Mixture-of-Experts ... models ...").
 */
export function bestFieldScore(
  query: string,
  fields: Record<string, string>,
  fuzzyFields?: string[],
): { field: string; score: number } | null {
  const fuzzy = new Set(fuzzyFields ?? []);
  let best: { field: string; score: number } | null = null;
  for (const [field, text] of Object.entries(fields)) {
    const score = fuzzy.has(field) ? fuzzyScore(query, text) : exactScore(query, text);
    if (score >= 0 && (!best || score > best.score)) {
      best = { field, score };
    }
  }
  return best;
}
