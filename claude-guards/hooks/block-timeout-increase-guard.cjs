#!/usr/bin/env node
'use strict';

/**
 * block-timeout-increase-guard.cjs — PreToolUse hook (Write|Edit|MultiEdit).
 *
 * Blocks an edit that increases (or, for a brand-new assignment / new file,
 * sets) a numeric timeout value, unless the human explicitly confirmed this
 * exact change earlier in the current session's transcript. Raising a
 * timeout budget is "kicking the can down the road" on a real performance/
 * reliability problem, not a fix — it must never be the agent's own
 * unilateral choice.
 *
 * Detection is heuristic and intentionally over-broad (false positives are
 * cheap — the human just re-approves; false negatives let a real timeout-bump
 * slip through unblocked, which is the worse failure). It looks for a `new_string`
 * (Edit) or `content` (Write) / any MultiEdit edit whose text contains a
 * timeout-shaped identifier (case-insensitive: timeout, TIMEOUT_MS, time_out,
 * ..._MS ceiling/budget) assigned or compared to a numeric literal. A hit is
 * raised when:
 *   - (Edit/MultiEdit) the identifier already has a value in old_string and
 *     the new_string value is strictly greater, OR
 *   - (Edit/MultiEdit) the identifier is present in new_string but ABSENT
 *     from old_string entirely (a brand-new timeout assignment introduced by
 *     the edit — treated like a new-file "set", from: null), OR
 *   - (Write) any timeout-shaped numeric assignment in a whole-file write,
 *     since there is nothing to compare against.
 *
 * CONFIRMATION PATH: a hit is cleared only if the HUMAN (not the agent, not
 * a subagent) typed, earlier in the current session's transcript, the exact
 * phrase `confirm <IDENT> = <VALUE>` (case-insensitive; underscores in
 * <VALUE> are allowed and normalized, e.g. 30_000 == 30000) for that exact
 * identifier and exact target value. Source of truth is the session
 * transcript named by `payload.transcript_path`:
 *   - If that path is a subagent/sidechain transcript (matches
 *     `.../<sessionId>/subagents/agent-*.jsonl`), the MAIN session
 *     transcript `<dir>/<sessionId>.jsonl` is read instead — a subagent
 *     transcript can never itself supply a human confirmation.
 *   - Each line is JSON.parse'd (unparsable lines are skipped). Only entries
 *     with `type === 'user'`, `isSidechain !== true`, and
 *     `origin && origin.kind === 'human'` count as something the human
 *     actually typed; assistant/tool/subagent/task-notification entries are
 *     never consulted. Content may be a string or an array of blocks — only
 *     `type: 'text'` block text is scanned (never tool_result blocks).
 *   - Every hit found in the current edit must be independently confirmed;
 *     one confirmed hit does not clear a different ident or a different
 *     value for the same ident.
 *   - Any failure reading/parsing the transcript is treated as "not
 *     confirmed" (fail closed — the deny stands).
 *
 * SHORT REPLY: the human may also answer a block with just `approve` or `deny`
 * (any case, optional trailing . or !, nothing else in the message). It binds ONLY
 * if it is the human's very next message after the guard's block, and only to the
 * hits named in the machine-readable `[timeout-guard hits: ...]` line of the block
 * message(s) since their previous message. A block is recognised in the transcript
 * only as a non-human `tool_result` with is_error:true whose content starts with the
 * hook-error prefix, so tool output that merely prints that text cannot pose as one.
 * Decisions are applied in transcript order and the last one wins: a later `deny`
 * overrides an earlier approval, a later `approve` (answering a fresh block) reverses
 * a denial. A denied hit is re-blocked with a "do not retry" message. Blocks raised
 * inside a subagent live in its own transcript, so there the typed phrase is the way.
 * On a fully-confirmed edit, one line is appended (best-effort) to
 * ~/.claude/timeout-guard-approvals.log per confirmed hit, then the hook
 * allows (exit 0, no output).
 *
 * Reads the PreToolUse JSON payload on stdin ({ tool_name, tool_input, ... }).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  let payload;
  try {
    payload = JSON.parse(input || '{}');
  } catch {
    process.exit(0);
  }

  const toolName = payload && payload.tool_name;
  if (toolName !== 'Edit' && toolName !== 'Write' && toolName !== 'MultiEdit') {
    process.exit(0);
  }

  // UNSHIPPED-PRODUCT EXEMPTION. The guard exists to stop timeout bumps that paper over a real
  // performance/reliability problem in a SHIPPED product. A product still being scaffolded has no
  // such users, so edits under a path listed in ~/.claude/timeout-guard-unshipped.txt (one absolute
  // repo path per line, '#' comments allowed; linked worktrees live under the repo path so they are
  // covered) are exempt. The list is user-level on purpose: a repo-committed marker could be added by
  // an agent to switch the guard off. Remove a line when its product ships. Fail closed: any read
  // error means "not exempt".
  try {
    const target = payload && payload.tool_input && payload.tool_input.file_path;
    if (typeof target === 'string' && path.isAbsolute(target)) {
      const listFile = path.join(os.homedir(), '.claude', 'timeout-guard-unshipped.txt');
      const roots = fs.readFileSync(listFile, 'utf8')
        .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      const resolved = path.resolve(target);
      if (roots.some((r) => path.isAbsolute(r) && (resolved === path.resolve(r) || resolved.startsWith(path.resolve(r) + path.sep)))) {
        process.exit(0);
      }
    }
  } catch {
    // no list or unreadable: guard applies as before
  }

  const TIMEOUT_IDENT_RE = /\b([A-Za-z_][A-Za-z0-9_]*(?:TIMEOUT|Timeout|timeout|TIME_OUT|time_out)[A-Za-z0-9_]*)\b\s*(?::|=|,|\()\s*['"`]?(\d[\d_]*)/g;

  // DOCUMENTATION FILES. A Markdown/text document that quotes a constant next to its current
  // value is describing a timeout, not setting one. For these files only a DIRECTIVE counts: a
  // verb that sets or raises a timeout identifier to a number ("set X to N", "raise X to N",
  // "bump X to N", "make X N"). A plain mention, a table row, a code fence that shows the
  // existing value, a deletion and a decrease never match. Code files keep the over-broad
  // assignment match above, since there a bare assignment really is a change.
  const DOC_EXT_RE = /\.(?:md|mdx|markdown|rst|txt|adoc)$/i;
  const DOC_DIRECTIVE_RE = /\b(?:set|raise|raising|increase|increasing|bump|bumping|change|changing|extend|extending|lengthen|lengthening|widen|widening|make|use|using|grow)\s+(?:the\s+)?[`'"*_]*([A-Za-z_][A-Za-z0-9_]*(?:TIMEOUT|Timeout|timeout|TIME_OUT|time_out)[A-Za-z0-9_]*)[`'"*_]*\s+(?:to|=|at)?\s*[`'"]?(\d[\d_]*)/gi;
  const docMode = DOC_EXT_RE.test(String((payload.tool_input && payload.tool_input.file_path) || ''));

  function findTimeoutAssignments(text) {
    const found = [];
    if (typeof text !== 'string') return found;
    const re = docMode ? DOC_DIRECTIVE_RE : TIMEOUT_IDENT_RE;
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      found.push({ ident: m[1], value: Number(m[2].replace(/_/g, '')) });
    }
    return found;
  }

  // Returns an array of ALL hits (not just the first) so every one can be
  // independently checked against the confirmation log.
  function findIncreases(oldText, newText) {
    const oldVals = new Map();
    let sawOld = false;
    for (const { ident, value } of findTimeoutAssignments(oldText)) {
      sawOld = true;
      if (!oldVals.has(ident) || value > oldVals.get(ident)) oldVals.set(ident, value);
    }
    const hits = [];
    for (const { ident, value } of findTimeoutAssignments(newText)) {
      if (!oldVals.has(ident)) {
        // Brand-new timeout-named assignment introduced by this edit —
        // absent from old_string entirely. Treat like a new-file "set".
        hits.push({ ident, from: null, to: value });
        continue;
      }
      const prev = oldVals.get(ident);
      if (value > prev) hits.push({ ident, from: prev, to: value });
    }
    // sawOld is unused for decision-making (kept for clarity of intent);
    // presence/absence is already captured via oldVals.has(ident) above.
    void sawOld;
    return hits;
  }

  const input_ = payload.tool_input || {};
  let hits = [];

  if (toolName === 'Edit') {
    hits = findIncreases(input_.old_string || '', input_.new_string || '');
  } else if (toolName === 'MultiEdit') {
    const edits = Array.isArray(input_.edits) ? input_.edits : [];
    for (const e of edits) {
      hits = hits.concat(findIncreases(e.old_string || '', e.new_string || ''));
    }
  } else if (toolName === 'Write') {
    hits = findTimeoutAssignments(input_.content || '').map(({ ident, value }) => ({
      ident, from: null, to: value,
    }));
  }

  if (hits.length === 0) {
    process.exit(0);
  }

  // ---- Confirmation path -----------------------------------------------

  function resolveMainTranscriptPath(transcriptPath) {
    const m = /^(.*)[/\\]subagents[/\\][^/\\]+$/.exec(transcriptPath);
    if (m) return `${m[1]}.jsonl`;
    return transcriptPath;
  }

  function extractTextBlocks(content) {
    if (typeof content === 'string') return [content];
    if (Array.isArray(content)) {
      return content
        .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
        .map((block) => block.text);
    }
    return [];
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // The guard's own block message, as the transcript records it: a tool_result with
  // is_error:true whose content STARTS with the hook-error prefix. Output that merely
  // prints this text (a Bash echo, a file read) has a different start and is_error:false,
  // so it cannot pose as a block.
  const BLOCK_PREFIX_RE = /^PreToolUse:(?:Write|Edit|MultiEdit) hook error: Blocked: this edit raises/;
  const BLOCK_MARKER_RE = /\[timeout-guard hits: ([^\]]*)\]/;
  const HIT_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*::\d+$/;
  // A bare "approve" or "deny" (any case, optional trailing . or !) and nothing else.
  const SHORT_REPLY_RE = /^\s*(approve|deny)\s*[.!]?\s*$/i;

  // Hit keys ("ident::value") named by a guard block recorded in this entry, or [].
  function blockedHitKeys(entry) {
    if (entry.type !== 'user' || entry.isSidechain === true) return [];
    if (entry.origin && entry.origin.kind === 'human') return [];
    const message = entry.message || entry;
    const content = message.content !== undefined ? message.content : entry.content;
    if (!Array.isArray(content)) return [];
    const keys = [];
    for (const block of content) {
      if (!block || block.type !== 'tool_result' || block.is_error !== true) continue;
      let text = block.content;
      if (Array.isArray(text)) text = text.map((b) => (b && typeof b.text === 'string' ? b.text : '')).join('\n');
      if (typeof text !== 'string' || !BLOCK_PREFIX_RE.test(text)) continue;
      const marker = BLOCK_MARKER_RE.exec(text);
      if (!marker) continue;
      for (const k of marker[1].split(',').map((s) => s.trim())) {
        if (HIT_KEY_RE.test(k)) keys.push(k);
      }
    }
    return keys;
  }

  // Walks the main transcript once, in order, and returns a Map of
  // "ident::normalizedValue" -> { verb: 'approve' | 'deny', via: 'typed' | 'reply' }.
  // The LAST decision for a key wins, so a later "deny" overrides an earlier approval and a
  // later "approve" can reverse a denial. Two ways the human decides:
  //   typed  - the full phrase `confirm IDENT = VALUE`, valid anywhere in the session.
  //   reply  - a bare `approve` / `deny`, valid ONLY as the human's very next message after a
  //            guard block, and only for the hits named in the block(s) since their last
  //            message. Any other human message in between consumes the binding, so an
  //            unrelated "approve" (a plan, a PR) can never approve a timeout bump.
  function collectHumanDecisions(transcriptPath) {
    const decisions = new Map();
    if (!transcriptPath) return decisions;
    let mainPath;
    try {
      mainPath = resolveMainTranscriptPath(transcriptPath);
    } catch {
      return decisions;
    }

    let raw;
    try {
      raw = fs.readFileSync(mainPath, 'utf8');
    } catch {
      return decisions;
    }

    const pending = new Set(); // hit keys blocked since the human's last message
    const lines = raw.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let entry;
      try {
        entry = JSON.parse(trimmed);
      } catch {
        continue;
      }
      if (!entry || entry.type !== 'user') continue;
      if (entry.isSidechain === true) continue;

      if (!entry.origin || entry.origin.kind !== 'human') {
        for (const k of blockedHitKeys(entry)) pending.add(k);
        continue;
      }

      const message = entry.message || entry;
      const texts = extractTextBlocks(message.content !== undefined ? message.content : entry.content);
      for (const text of texts) {
        const CONFIRM_RE = /confirm\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*['"`]?(\d[\d_]*)\b/gi;
        let cm;
        while ((cm = CONFIRM_RE.exec(text)) !== null) {
          const confIdent = cm[1];
          const confValue = Number(cm[2].replace(/_/g, ''));
          decisions.set(`${confIdent}::${confValue}`, { verb: 'approve', via: 'typed' });
        }
      }
      if (pending.size > 0 && texts.length === 1) {
        const reply = SHORT_REPLY_RE.exec(texts[0]);
        if (reply) {
          const verb = reply[1].toLowerCase();
          for (const k of pending) decisions.set(k, { verb, via: 'reply' });
        }
      }
      pending.clear(); // the human's next message, whatever it said, ends the binding
    }
    return decisions;
  }

  const decisions = collectHumanDecisions(payload.transcript_path);
  const keyOf = (h) => `${h.ident}::${h.to}`;
  const decisionFor = (h) => decisions.get(keyOf(h));
  const unconfirmed = hits.filter((h) => !(decisionFor(h) && decisionFor(h).verb === 'approve'));
  const denied = unconfirmed.filter((h) => decisionFor(h) && decisionFor(h).verb === 'deny');

  if (unconfirmed.length === 0) {
    // Every hit was explicitly confirmed by the human — log and allow.
    try {
      const logPath = path.join(os.homedir(), '.claude', 'timeout-guard-approvals.log');
      const lines = hits.map((h) => JSON.stringify({
        time: new Date().toISOString(),
        tool: toolName,
        file_path: input_.file_path || null,
        ident: h.ident,
        from: h.from,
        to: h.to,
        via: decisionFor(h) ? decisionFor(h).via : null,
      })).join('\n') + '\n';
      fs.appendFileSync(logPath, lines);
    } catch {
      // best-effort only
    }
    process.exit(0);
  }

  const hitList = unconfirmed
    .map((h) => `"${h.ident}" ${h.from === null ? 'to' : `from ${h.from} to`} ${h.to}`)
    .join('; ');
  const confirmPhrases = unconfirmed
    .map((h) => `confirm ${h.ident} = ${h.to}`)
    .join(' | ');

  // Machine-readable: lets a bare `approve` / `deny` from the human be bound to exactly these
  // hits (see collectHumanDecisions). Present on every block, including a repeat after a deny.
  const marker = `[timeout-guard hits: ${unconfirmed.map(keyOf).join(', ')}]`;

  const reason = denied.length > 0
    ? `Blocked: this edit raises (or, for a new file / new assignment, sets) timeout-shaped value(s): ${hitList}. ` +
      `The human DENIED this change (${denied.map(keyOf).join(', ')}). Do not retry it, rephrase it, split it ` +
      `across edits, or route around this guard. Ask the human what they want done instead. ${marker}`
    : `Blocked: this edit raises (or, for a new file / new assignment, sets) timeout-shaped value(s): ${hitList}. ` +
      `Raising a timeout budget is kicking the can down the road on a real performance/reliability problem, not a ` +
      `fix. This must never be the agent's own unilateral choice. To proceed, the HUMAN (not this agent, and not a ` +
      `relayed or quoted confirmation) must reply with exactly \`approve\` as their very next message (or \`deny\` ` +
      `to refuse), or type the exact phrase ${confirmPhrases} at any time. Then you may retry. ${marker}`;

  process.stdout.write(JSON.stringify({
    decision: 'block',
    reason,
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  }));
  process.exit(0);
});
