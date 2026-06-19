/**
 * Loads and validates the verified-facts DB.
 * Resolves to the facts array. Throws if the file is missing or malformed.
 */

import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB = resolve(__dirname, '../../../facts/verified-facts.json');

export function loadFacts(dbPath = DEFAULT_DB) {
  let raw;
  try {
    raw = readFileSync(dbPath, 'utf8');
  } catch (err) {
    throw new Error(`Could not read facts DB at ${dbPath}: ${err.message}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Facts DB is not valid JSON: ${err.message}`);
  }

  if (!Array.isArray(parsed.facts)) {
    throw new Error(`Facts DB missing "facts" array.`);
  }

  return parsed.facts;
}
