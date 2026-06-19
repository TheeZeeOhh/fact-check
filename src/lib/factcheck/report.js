/**
 * Renders scan results to the terminal.
 * Uses chalk directly (hex values) — swap for your colors module if agy has one.
 */

import chalk from 'chalk';

const BRAND   = chalk.hex('#e2552b');
const GOLD    = chalk.hex('#d4af37');
const DIM     = chalk.dim;
const BOLD    = chalk.bold;
const RED     = chalk.red;
const YELLOW  = chalk.yellow;
const GREEN   = chalk.green;
const CYAN    = chalk.cyan;

const STATUS_COLOR = {
  verified: GREEN,
  flagged:  YELLOW,
  disputed: RED,
};

const STATUS_LABEL = {
  verified: '✓ verified',
  flagged:  '⚠ flagged',
  disputed: '✗ disputed',
};

/**
 * Print a per-file scan summary.
 * @param {string}   filePath
 * @param {object[]} hits
 * @param {object[]} placeholders
 */
export function printFileSummary(filePath, hits, placeholders) {
  const hasIssues = hits.some(h => h.status !== 'verified') || placeholders.length > 0;
  const prefix = hasIssues ? RED('✗') : GREEN('✓');
  console.log(`\n${prefix} ${BOLD(filePath)}`);

  if (hits.length === 0 && placeholders.length === 0) {
    console.log(DIM('  No fact-check hits.'));
    return;
  }

  for (const hit of hits) {
    const color = STATUS_COLOR[hit.status] ?? CYAN;
    const label = STATUS_LABEL[hit.status] ?? hit.status;
    console.log(`  ${color(label)}  ${DIM(hit.id)}`);
    console.log(`    ${DIM('claim:')} ${hit.claim}`);
    console.log(`    ${DIM('source:')} ${hit.source}`);
    if (hit.notes) {
      console.log(`    ${DIM('notes:')} ${YELLOW(hit.notes)}`);
    }
  }

  for (const p of placeholders) {
    console.log(`  ${RED('⚠ placeholder')}  "${p.match}"`);
    console.log(`    ${DIM('context:')} ${p.context}`);
  }
}

/**
 * Print overall scan summary line.
 */
export function printScanSummary({ filesScanned, totalHits, flaggedCount, disputedCount, placeholderCount }) {
  console.log('\n' + BRAND('─'.repeat(60)));
  console.log(BOLD('IRN Fact-Check Summary'));
  console.log(`  Files scanned:  ${filesScanned}`);
  console.log(`  Fact hits:      ${totalHits}`);
  console.log(`  Flagged:        ${flaggedCount > 0 ? YELLOW(flaggedCount) : flaggedCount}`);
  console.log(`  Disputed:       ${disputedCount > 0 ? RED(disputedCount) : disputedCount}`);
  console.log(`  Placeholders:   ${placeholderCount > 0 ? YELLOW(placeholderCount) : placeholderCount}`);
  console.log(BRAND('─'.repeat(60)));
}

/**
 * Print the full verified-facts DB as a table.
 */
export function printFactsDB(facts) {
  console.log('\n' + BOLD(BRAND('IRN Verified-Facts DB')));
  console.log(DIM(`${facts.length} entries\n`));

  for (const fact of facts) {
    const color = STATUS_COLOR[fact.status] ?? CYAN;
    const label = STATUS_LABEL[fact.status] ?? fact.status;
    console.log(`${color(label.padEnd(14))} ${BOLD(fact.id)}`);
    console.log(`  ${fact.claim}`);
    console.log(`  ${DIM(fact.source)}`);
    if (fact.tags?.length) {
      console.log(`  ${DIM('tags:')} ${fact.tags.map(t => GOLD(t)).join(', ')}`);
    }
    if (fact.notes) {
      console.log(`  ${DIM('notes:')} ${YELLOW(fact.notes)}`);
    }
    console.log();
  }
}
