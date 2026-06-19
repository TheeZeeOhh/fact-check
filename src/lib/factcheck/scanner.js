/**
 * Scans a body of text against the verified-facts DB.
 *
 * For each fact, does a case-insensitive substring search of the claim text
 * against the content. Returns hit objects for every match found.
 *
 * Also flags common placeholder patterns (TODO, PLACEHOLDER, [CITATION NEEDED], etc.)
 * so they can be caught before publish.
 */

const PLACEHOLDER_PATTERNS = [
  /\bTODO\b/i,
  /\bPLACEHOLDER\b/i,
  /\[CITATION NEEDED\]/i,
  /\[SOURCE\]/i,
  /\[VERIFY\]/i,
  /\bXXX\b/,
  /\[TK\]/i,
  /\[INSERT/i,
];

/**
 * @param {string} content   — raw text of the file
 * @param {object[]} facts   — loaded from verified-facts DB
 * @returns {{ hits: object[], placeholders: object[] }}
 */
export function scanContent(content, facts) {
  const hits = [];
  const placeholders = [];

  // Fact hits
  for (const fact of facts) {
    // Build a simplified match string — strip qualifier words that vary across drafts
    const needle = fact.claim.toLowerCase();
    if (content.toLowerCase().includes(needle)) {
      hits.push({
        id: fact.id,
        claim: fact.claim,
        status: fact.status,
        source: fact.source,
        notes: fact.notes,
        tags: fact.tags,
      });
    }
  }

  // Placeholder patterns
  for (const pattern of PLACEHOLDER_PATTERNS) {
    const matches = [...content.matchAll(new RegExp(pattern.source, 'gi'))];
    for (const match of matches) {
      placeholders.push({
        pattern: pattern.source,
        match: match[0],
        index: match.index,
        context: content.slice(Math.max(0, match.index - 40), match.index + 60).replace(/\n/g, ' '),
      });
    }
  }

  return { hits, placeholders };
}
