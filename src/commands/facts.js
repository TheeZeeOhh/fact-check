/**
 * `irn facts` command group — drop-in for irn-cli / agy.
 *
 * Integration:
 *   import { registerFactsCommand } from '../src/commands/facts.js';
 *   registerFactsCommand(program);
 *
 * Subcommands:
 *   irn facts check [path]              local scan (default: html/md/txt in cwd)
 *   irn facts check [path] --strict     exit 1 if any flagged/disputed/placeholder found
 *   irn facts check [path] --log        append summary to ~/.config/irn-cli/factcheck-log.json
 *   irn facts audit                     alias for "check ."
 *   irn facts list                      print the verified-facts DB
 *   irn facts log                       show recent local scan history
 *   irn facts verify "<claim>" --live   deep verify via Anthropic API (off-device, gated)
 *
 * Trust boundary:
 *   check/audit/list/log — never touch the network.
 *   verify --live        — sends claim text to Anthropic API. Requires ANTHROPIC_API_KEY.
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { glob } from 'glob';
import chalk from 'chalk';

import { loadFacts }       from '../lib/factcheck/loader.js';
import { scanContent }     from '../lib/factcheck/scanner.js';
import { printFileSummary, printScanSummary, printFactsDB } from '../lib/factcheck/report.js';
import { appendScanLog, readScanLog, getLogPath } from '../lib/factcheck/logger.js';

const DEFAULT_GLOBS = ['**/*.html', '**/*.md', '**/*.txt'];
const IGNORE_DIRS   = ['node_modules/**', '.git/**', 'dist/**', 'build/**'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function runScan(targetPath, opts = {}) {
  const { strict = false, log = false } = opts;
  const facts = loadFacts();

  const pattern = DEFAULT_GLOBS.map(g => `${targetPath}/${g}`);
  const files = await glob(pattern, { ignore: IGNORE_DIRS, nodir: true });

  if (files.length === 0) {
    console.log(chalk.dim(`No scannable files found in: ${targetPath}`));
    return { exitCode: 0 };
  }

  let totalHits = 0;
  let flaggedCount = 0;
  let disputedCount = 0;
  let placeholderCount = 0;
  const fileResults = [];

  for (const file of files.sort()) {
    let content;
    try {
      content = readFileSync(file, 'utf8');
    } catch {
      console.warn(chalk.dim(`  Could not read: ${file}`));
      continue;
    }

    const { hits, placeholders } = scanContent(content, facts);
    if (hits.length === 0 && placeholders.length === 0) continue;

    printFileSummary(file, hits, placeholders);

    totalHits       += hits.length;
    flaggedCount    += hits.filter(h => h.status === 'flagged').length;
    disputedCount   += hits.filter(h => h.status === 'disputed').length;
    placeholderCount += placeholders.length;

    fileResults.push({ file, hits, placeholders });
  }

  printScanSummary({
    filesScanned: files.length,
    totalHits,
    flaggedCount,
    disputedCount,
    placeholderCount,
  });

  if (log) {
    appendScanLog({
      path: targetPath,
      filesScanned: files.length,
      totalHits,
      flaggedCount,
      disputedCount,
      placeholderCount,
    });
    console.log(chalk.dim(`  Log written to: ${getLogPath()}`));
  }

  const hasProblems = flaggedCount > 0 || disputedCount > 0 || placeholderCount > 0;
  return { exitCode: strict && hasProblems ? 1 : 0 };
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

export function registerFactsCommand(program) {
  const facts = program
    .command('facts')
    .description('Fact-check IRN content against the verified-facts DB');

  // -- check ----------------------------------------------------------------
  facts
    .command('check [path]')
    .description('Scan html/md/txt files for flagged claims and placeholders')
    .option('--strict', 'Exit 1 if any flagged, disputed, or placeholder found (for hooks)')
    .option('--log', 'Append scan summary to ~/.config/irn-cli/factcheck-log.json')
    .action(async (path, opts) => {
      const target = resolve(path ?? '.');
      const { exitCode } = await runScan(target, opts);
      process.exitCode = exitCode;
    });

  // -- audit (alias for check .) --------------------------------------------
  facts
    .command('audit')
    .description('Alias for "check ." — scan current directory')
    .option('--strict', 'Exit 1 if any issues found')
    .option('--log', 'Append scan summary to log')
    .action(async (opts) => {
      const { exitCode } = await runScan(resolve('.'), opts);
      process.exitCode = exitCode;
    });

  // -- list -----------------------------------------------------------------
  facts
    .command('list')
    .description('Print the verified-facts DB')
    .action(() => {
      const facts = loadFacts();
      printFactsDB(facts);
    });

  // -- log ------------------------------------------------------------------
  facts
    .command('log')
    .description('Show recent local scan history')
    .option('-n, --limit <n>', 'Number of entries to show', '20')
    .action((opts) => {
      const entries = readScanLog(parseInt(opts.limit, 10));
      if (entries.length === 0) {
        console.log(chalk.dim('No scan history found.'));
        console.log(chalk.dim(`Log path: ${getLogPath()}`));
        return;
      }
      console.log(chalk.bold('\nIRN Fact-Check History'));
      for (const e of entries) {
        const ts = new Date(e.timestamp).toLocaleString();
        const problems = e.flaggedCount + e.disputedCount + e.placeholderCount;
        const badge = problems > 0 ? chalk.yellow(`⚠ ${problems} issue(s)`) : chalk.green('✓ clean');
        console.log(`\n  ${chalk.dim(ts)}  ${badge}`);
        console.log(`  path:     ${e.path}`);
        console.log(`  scanned:  ${e.filesScanned} files, ${e.totalHits} hits`);
      }
    });

  // -- verify ---------------------------------------------------------------
  facts
    .command('verify <claim>')
    .description('Deep investigative verify via Anthropic API (requires --live flag)')
    .option('--live', 'Actually send the claim to the API — off-device, requires ANTHROPIC_API_KEY')
    .action(async (claim, opts) => {
      if (!opts.live) {
        console.log(chalk.yellow(
          '\n  --live flag required. This command sends claim text to Anthropic\'s API.\n' +
          '  Run with --live once you\'ve confirmed this is intentional.\n' +
          '  Requires ANTHROPIC_API_KEY to be set.\n'
        ));
        return;
      }

      console.log(chalk.dim(`\nVerifying: "${claim}"\n`));
      try {
        const { verifyClaimLive } = await import('../lib/factcheck/verify.js');
        const result = await verifyClaimLive(claim);
        console.log(result);
      } catch (err) {
        console.error(chalk.red(`\nVerification failed: ${err.message}`));
        process.exitCode = 1;
      }
    });
}
