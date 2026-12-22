#!/usr/bin/env node
// gsd-hook-version: 1.0.0
//
// MEMTRACE QUOTA WATCH (PostToolUse + PostToolUseFailure, matcher "mcp__memtrace__.*").
//
// When a Memtrace tool reports its quota is exhausted, or that the server cannot be used, record
// it and tell Claude, in the same turn, to carry on with CodeGraph. Any other failed call gets the
// CodeGraph equivalent of that one tool, so an error is never a dead end.
//
// A successful METERED call clears the state. A free one (fleet_*, list_indexed_repositories,
// indexing ...) clears only a connection problem: those keep answering while the quota is
// exhausted, and letting them clear it wiped the cooldown within seconds in every run that
// publishes fleet intents, which sent Claude straight back to Memtrace (issue #41).
// Never blocks, never halts, fails open.
'use strict';

const q = require('./memtrace-quota-state.cjs');

let data = '';
const t = setTimeout(finish, 3000);
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { data += c; });
process.stdin.on('end', () => { clearTimeout(t); finish(); });
process.stdin.on('error', () => { clearTimeout(t); finish(); });

let done = false;
function finish() {
  if (done) return;
  done = true;
  try {
    const p = JSON.parse(data || '{}');
    const resp = p.tool_response !== undefined ? p.tool_response : (p.error !== undefined ? p.error : p.tool_result);
    const failed = p.hook_event_name === 'PostToolUseFailure';
    const reason = q.blockReasonOf(resp, failed);
    if (reason) {
      q.markBlocked(resp, failed);
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: p.hook_event_name || 'PostToolUse',
          additionalContext: 'GUARD-BREAKER: ' + q.codegraphRoute(),
        },
      }));
    } else if (failed || q.looksLikeError(resp)) {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: p.hook_event_name || 'PostToolUse',
          additionalContext: 'Memtrace returned an error. If the arguments were wrong or the graph lane was busy, fix or retry once. ' +
            'Otherwise answer this question with ' + q.equivalentFor(p.tool_name) + ' and keep working; do not stop on it.',
        },
      }));
    } else {
      const c = q.cooldownInfo();
      const quota = c && (c.reason === 'monthly' || c.reason === 'daily');
      if (c && !(quota && q.isUnmetered(p.tool_name))) q.clearBlocked(); // a real answer: Memtrace is back
    }
  } catch { /* fail open */ }
  process.exit(0);
}
