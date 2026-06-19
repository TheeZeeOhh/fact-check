/**
 * Appends scan results to ~/.config/irn-cli/factcheck-log.json.
 * Creates the file and directory if missing.
 * Never throws — log failures are non-fatal; prints a warning instead.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { resolve } from 'path';
import os from 'os';

const LOG_DIR  = resolve(os.homedir(), '.config', 'irn-cli');
const LOG_FILE = resolve(LOG_DIR, 'factcheck-log.json');
const MAX_ENTRIES = 200;

export function appendScanLog(entry) {
  try {
    if (!existsSync(LOG_DIR)) {
      mkdirSync(LOG_DIR, { recursive: true });
    }

    let log = [];
    if (existsSync(LOG_FILE)) {
      try {
        log = JSON.parse(readFileSync(LOG_FILE, 'utf8'));
      } catch {
        // malformed log — reset
        log = [];
      }
    }

    log.push({ ...entry, timestamp: new Date().toISOString() });

    // Keep only the last MAX_ENTRIES
    if (log.length > MAX_ENTRIES) {
      log = log.slice(log.length - MAX_ENTRIES);
    }

    writeFileSync(LOG_FILE, JSON.stringify(log, null, 2), 'utf8');
  } catch (err) {
    console.warn(`[fact-check] Could not write scan log: ${err.message}`);
  }
}

export function readScanLog(limit = 20) {
  if (!existsSync(LOG_FILE)) return [];
  try {
    const log = JSON.parse(readFileSync(LOG_FILE, 'utf8'));
    return log.slice(-limit).reverse(); // most recent first
  } catch {
    return [];
  }
}

export function getLogPath() {
  return LOG_FILE;
}
