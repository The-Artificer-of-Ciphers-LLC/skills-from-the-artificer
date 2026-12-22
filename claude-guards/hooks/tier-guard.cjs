#!/usr/bin/env node
// gsd-hook-version: 1.0.0
// tier-guard.cjs — PreToolUse guard on Write|Edit|MultiEdit.
//
// Rule (~/.claude/CLAUDE.md AGENT-TIER DISCIPLINE): opus is the architect;
// hand-authoring code in the opus MAIN session is scope opus should be
// delegating to a sonnet-coder subagent. This guard makes that concrete by
// denying opus-authored Write/Edit/MultiEdit calls that touch a code path,
// while leaving config/docs/markdown (the "text is the product" files) and
// small edits alone.
//
// What counts as small (defaults, December 2026 prices; the working is in
// docs/research/claude-5-6-model-routing.md):
//   - up to 25 lines and 2000 characters per edit. 2000 characters is about
//     600 output tokens, $0.012 on Opus 5.6. Starting a coder costs about
//     $0.05 before it writes anything.
//   - up to 5 such edits per prompt. Every extra turn re-reads the main
//     conversation, so past about five the handoff is the cheaper route.
// GSD_TIER_GUARD_MAX_LINES, GSD_TIER_GUARD_MAX_CHARS and
// GSD_TIER_GUARD_FREE_EDITS override them.
//
// Standalone by design (no sibling `require`) — hook scripts are staged
// individually and a cross-file require is a staging dependency that can
// fail silently in that path. This is why tier classification and the Kimi
// alias table are duplicated here rather than shared with
// session-model.cjs.
//
// Fail-open contract: any unexpected error anywhere below results in a
// silent exit(0). A guard that can wedge Write/Edit for every session on an
// internal bug is worse than a guard that occasionally misses — so every
// failure mode here defaults to "let the call through", never to "block".

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const STATE_DIR = path.join(os.homedir(), '.claude', 'state', 'gsd-tier');
const SESSION_ID_RE = /^[A-Za-z0-9._-]+$/;

// Same Kimi tool-name aliasing convention used by gsd-read-guard.js: Kimi's
// native hook bus delivers its own tool vocabulary (and sometimes a
// module-qualified name like 'kimi_cli.tools.file:WriteFile'), so we
// normalize before matching. A Map, not an object literal, so a bare
// bracket lookup can never resolve a prototype key ('constructor',
// '__proto__') to a truthy value.
const KIMI_TOOL_NAMES = new Map([
  ['WriteFile', 'Write'],
  ['StrReplaceFile', 'Edit'],
]);

const NON_CODE_EXTENSIONS = new Set([
  '.md', '.mdx', '.markdown', '.txt', '.rst', '.adoc',
  '.json', '.jsonc', '.json5', '.yml', '.yaml', '.toml', '.ini', '.cfg', '.conf', '.properties',
  '.csv', '.tsv', '.lock', '.patch', '.diff',
  '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf',
  '.html', '.htm', '.css', '.scss', '.less',
]);

const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs',
  '.py', '.go', '.rs', '.rb', '.java', '.kt', '.kts', '.swift',
  '.m', '.c', '.h', '.cc', '.cpp', '.hpp', '.cs', '.php',
  '.sh', '.bash', '.zsh', '.fish', '.sql', '.vue', '.svelte',
  '.scala', '.ex', '.exs', '.lua', '.pl', '.pm', '.r', '.dart', '.gradle', '.tf',
]);

const EXEMPT_DIR_SEGMENTS = ['.planning/', '.changeset/', 'docs/', 'node_modules/', '.git/'];

function classifyTier(modelId) {
  const id = String(modelId || '').toLowerCase();
  if (id.includes('opus')) return 'opus';
  if (id.includes('sonnet')) return 'sonnet';
  if (id.includes('haiku')) return 'haiku';
  if (id.includes('fable')) return 'fable';
  return 'unknown';
}

function normalizeToolName(rawName) {
  if (typeof rawName !== 'string') return rawName;
  const bare = rawName.slice(rawName.lastIndexOf(':') + 1);
  return KIMI_TOOL_NAMES.get(bare) || rawName;
}

// Tier lookup is keyed off the SessionStart record written by
// session-model.cjs. Any failure to read/parse it (record not yet
// written, corrupted, session_id not recognized) falls back to classifying
// $ANTHROPIC_MODEL directly rather than throwing — an absent tier record is
// not an error condition, it's just a session we haven't seen a
// SessionStart for yet (or a runtime that doesn't emit one).
const TRANSCRIPT_TAIL_BYTES = 256 * 1024;

// Ground truth: the newest real assistant turn in the session transcript.
// Reads only the tail of the file; any failure returns null (fall through).
function tierFromTranscript(transcriptPath) {
  if (typeof transcriptPath !== 'string' || !transcriptPath.endsWith('.jsonl')) return null;
  let fd = null;
  try {
    const st = fs.statSync(transcriptPath);
    if (!st.isFile() || st.size === 0) return null;
    const len = Math.min(st.size, TRANSCRIPT_TAIL_BYTES);
    const start = st.size - len;
    fd = fs.openSync(transcriptPath, 'r');
    const buf = Buffer.alloc(len);
    let got = 0;
    while (got < len) {
      const n = fs.readSync(fd, buf, got, len - got, start + got);
      if (n <= 0) break;
      got += n;
    }
    const lines = buf.slice(0, got).toString('utf8').split('\n');
    if (start > 0) lines.shift(); // first line is a partial line
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (!line || line.indexOf('"assistant"') === -1) continue;
      let obj;
      try { obj = JSON.parse(line); } catch { continue; }
      if (!obj || obj.type !== 'assistant') continue;
      const model = obj.message && obj.message.model;
      if (typeof model !== 'string' || !model || model === '<synthetic>') continue;
      return classifyTier(model);
    }
  } catch {
    // Unreadable transcript — fall through to the next source.
  } finally {
    if (fd !== null) { try { fs.closeSync(fd); } catch { /* ignore */ } }
  }
  return null;
}

// Precedence: transcript (ground truth) > non-unknown session record >
// $ANTHROPIC_MODEL > 'unknown' (fail-closed enforce, unchanged).
function resolveTier(payload) {
  const fromTranscript = tierFromTranscript(payload && payload.transcript_path);
  if (fromTranscript && fromTranscript !== 'unknown') return fromTranscript;

  const sessionId = payload && payload.session_id;
  if (typeof sessionId === 'string' && SESSION_ID_RE.test(sessionId)) {
    try {
      const raw = fs.readFileSync(path.join(STATE_DIR, `${sessionId}.json`), 'utf8');
      const record = JSON.parse(raw);
      if (record && typeof record.tier === 'string' && record.tier && record.tier !== 'unknown') return record.tier;
    } catch {
      // Missing/unreadable/malformed — fall through to env classification.
    }
  }
  return classifyTier(process.env.ANTHROPIC_MODEL);
}

let currentTier = 'opus';

function parseEnvInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function isCodePath(rawPath) {
  // Backslashes are normalized unconditionally so directory/segment matching
  // is platform-independent regardless of what separator the caller used.
  const normalized = rawPath.replace(/\\/g, '/');
  const ext = path.extname(normalized).toLowerCase();
  const segments = normalized.split('/').filter(Boolean);

  // Dotfile exemption (.env, .gitignore, etc): a segment starting with '.'
  // whose extension is not itself a recognized code extension is config,
  // not code. A dotDIR containing real code (e.g. .config/foo.ts) is NOT
  // exempted by this branch since .ts is a code extension.
  const hasDotSegment = segments.some((s) => s.startsWith('.'));
  if (hasDotSegment && !CODE_EXTENSIONS.has(ext)) return false;

  if (NON_CODE_EXTENSIONS.has(ext)) return false;

  for (const dir of EXEMPT_DIR_SEGMENTS) {
    if (normalized.includes(dir)) return false;
  }

  if (!ext) return false; // no extension at all -> exempt

  // Everything else — including the explicit CODE_EXTENSIONS list, kept
  // above purely for documentation/readability — is treated as code.
  return true;
}

function ratchetFilePath(sessionKey) {
  return path.join(STATE_DIR, `${sessionKey}.edits`);
}

// Ratchet: opus gets a small budget of sub-threshold edits per prompt before
// even small code edits must go through sonnet-coder. This exists because a
// stream of many small edits is functionally equivalent to hand-authoring a
// file, just chunked to dodge the per-call size gate. A new prompt is a new
// job, so the count restarts when prompt_id changes; without a prompt_id the
// budget covers the whole session.
//
// File format: "<count> <prompt_id>". Older versions wrote just "<count>",
// which reads as a session-wide count.
function incrementRatchet(sessionKey, promptId) {
  const file = ratchetFilePath(sessionKey);
  let count = 0;
  try {
    const [rawCount, savedPrompt = ''] = fs.readFileSync(file, 'utf8').trim().split(' ');
    const parsed = Number.parseInt(rawCount, 10);
    if (savedPrompt === promptId && Number.isFinite(parsed) && parsed >= 0) count = parsed;
  } catch {
    count = 0; // no counter yet, or unreadable -> start fresh
  }
  count += 1;
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(file, promptId ? `${count} ${promptId}` : String(count));
  } catch {
    // Best-effort persistence: if we can't write, this call's own decision
    // is still correct (count is in memory); we just won't remember it for
    // the next call.
  }
  return count;
}

function denyOutput(targetPath, note) {
  const head = currentTier === 'unknown'
    ? 'OPUS CODE-WRITE BLOCKED (fail-closed): the session model could not be determined (no model in payload, transcript or record); ' +
      'treating as opus. Code generation is delegated to a sonnet-coder subagent (AGENT-TIER DISCIPLINE). Target: '
    : 'OPUS CODE-WRITE BLOCKED: opus is the architect; code generation is delegated to a ' +
      'sonnet-coder subagent (AGENT-TIER DISCIPLINE). Target: ';
  let reason =
    head + targetPath + '. ' + note + ' ' +
    'Dispatch instead: Agent({ subagent_type: "sonnet-coder", model: "sonnet", prompt: ' +
    '"Edit <exact file>: <exact change>. Verify with: <exact command>." }) — state the exact ' +
    'file, exact change, and verification command in the brief ' +
    '(in gsd-core use subagent_type "general-purpose" with model "sonnet" — sonnet-coder has no Memtrace tools). ' +
    'If this is UI from a picture, or a fix Sonnet already failed twice, dispatch general-purpose with ' +
    'model "opus" and an OPUS-JUSTIFIED: line instead. Bypass: GSD_TIER_GUARD=off';
  if (reason.length > 1100) reason = reason.slice(0, 1097) + '...';
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  }));
}

// Shared by both deny sites (Write-on-code, oversized Edit/MultiEdit): in
// warn-only mode (tier unknown + GSD_TIER_GUARD_UNKNOWN=warn) we never
// actually deny — an unclassified tier is a guess, not a confirmed opus
// session, so the guard degrades to advisory-only rather than blocking.
function handleDeny(mode, targetPath, note) {
  if (mode === 'warn') {
    process.stderr.write(`tier-guard: [warn-only, tier=unknown] would deny "${targetPath}": ${note}\n`);
    return;
  }
  denyOutput(targetPath, note);
}

function main() {
  if (process.env.GSD_TIER_GUARD === 'off') return; // explicit escape hatch

  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch {
    return; // no stdin — nothing to guard
  }
  if (!raw || !raw.trim()) return;

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return; // malformed payload — fail open
  }

  // Inside a subagent is exactly where code should be authored — a
  // sonnet-coder dispatch IS this guard's remedy, so its own writes must
  // pass through untouched or the remedy would deadlock against itself.
  if (typeof payload.agent_id === 'string' && payload.agent_id.length > 0) return;

  const tool = normalizeToolName(payload.tool_name);
  if (tool !== 'Write' && tool !== 'Edit' && tool !== 'MultiEdit') return;

  const input = (payload.tool_input && typeof payload.tool_input === 'object') ? payload.tool_input : {};

  // tool_input.path is authoritative over file_path (Kimi StrReplaceFile/WriteFile shape).
  let targetPath = '';
  if (typeof input.path === 'string' && input.path.length > 0) {
    targetPath = input.path;
  } else if (typeof input.file_path === 'string' && input.file_path.length > 0) {
    targetPath = input.file_path;
  }
  if (!targetPath) return;

  const tier = resolveTier(payload);
  currentTier = tier;
  if (tier === 'sonnet' || tier === 'haiku' || tier === 'fable') return;

  let mode;
  if (tier === 'opus') {
    mode = 'enforce';
  } else {
    // tier === 'unknown'
    const unknownPolicy = process.env.GSD_TIER_GUARD_UNKNOWN;
    if (unknownPolicy === 'off') return;
    mode = unknownPolicy === 'warn' ? 'warn' : 'enforce';
  }

  if (!isCodePath(targetPath)) return;

  const rawSessionId = typeof payload.session_id === 'string' ? payload.session_id : '';
  const sessionKey = SESSION_ID_RE.test(rawSessionId)
    ? rawSessionId
    : (rawSessionId ? rawSessionId.replace(/[^A-Za-z0-9._-]/g, '_') : 'unknown-session');

  // Write on a code path is whole-file authoring — always code generation,
  // never subject to the small-edit ratchet.
  if (tool === 'Write') {
    handleDeny(mode, targetPath, 'Whole-file authoring ("Write") on a code path is always code generation.');
    return;
  }

  // Edit / MultiEdit — collect all new_string payloads to size the change.
  const newStrings = [];
  if (typeof input.new_string === 'string') newStrings.push(input.new_string);
  if (Array.isArray(input.edits)) {
    for (const edit of input.edits) {
      if (edit && typeof edit.new_string === 'string') newStrings.push(edit.new_string);
    }
  }
  const joined = newStrings.join('');
  const changedChars = joined.length;
  const changedLines = (joined.match(/\n/g) || []).length + 1;

  const maxLines = parseEnvInt(process.env.GSD_TIER_GUARD_MAX_LINES, 25);
  const maxChars = parseEnvInt(process.env.GSD_TIER_GUARD_MAX_CHARS, 2000);

  if (changedLines > maxLines || changedChars > maxChars) {
    handleDeny(
      mode,
      targetPath,
      `Edit exceeds the small-edit threshold (${changedLines} lines / ${changedChars} chars vs limit ${maxLines}/${maxChars}).`
    );
    return;
  }

  // Sub-threshold edit: allowed, but metered by the per-prompt ratchet
  // rather than unconditionally — see incrementRatchet() for why.
  const freeEdits = parseEnvInt(process.env.GSD_TIER_GUARD_FREE_EDITS, 5);
  const rawPromptId = typeof payload.prompt_id === 'string' ? payload.prompt_id : '';
  const promptId = SESSION_ID_RE.test(rawPromptId) ? rawPromptId : '';
  const count = incrementRatchet(sessionKey, promptId);

  if (count <= freeEdits) {
    process.stderr.write(
      `tier-guard: sub-threshold edit ${count}/${freeEdits} allowed for opus this ${promptId ? 'prompt' : 'session'} (${targetPath}).\n`
    );
    return;
  }

  if (mode === 'warn') {
    process.stderr.write(
      `tier-guard: [warn-only, tier=unknown] small-edit budget (${freeEdits}) exhausted (count=${count}); would deny in enforce mode: ${targetPath}\n`
    );
    return;
  }

  denyOutput(
    targetPath,
    `The small-edit budget (${freeEdits} free sub-threshold edits) for this ${promptId ? 'prompt' : 'session'} is exhausted (count=${count}). Batch the remaining edits into one sonnet-coder dispatch.`
  );
}

try {
  main();
} catch {
  // Fail open unconditionally — see module header.
}
process.exit(0);
