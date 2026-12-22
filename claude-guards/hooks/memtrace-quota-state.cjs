'use strict';
// Shared Memtrace-quota state. Written by memtrace-quota-watch.cjs (PostToolUse on
// mcp__memtrace__*), read by memtrace-first-guard.cjs and guard-denial-breaker.cjs so a
// quota-blocked Memtrace sends Claude straight to CodeGraph instead of a dead end.
//
// Quota arrives as a NORMAL (non-error) MCP result, measured 2026-10-03 from the
// memtrace 1.2.8 binary and a real transcript:
//   {"error":"quota_exceeded","message":"Monthly query limit reached (N)...",
//    "quota":{"blocked":true,"stressLevel":"blocked","periodEnd":...}}
// See docs/research/circuit-breaker-auto-restart.md section 3.
//
// availability() (Dec 2026, issue #41) answers the wider question the guards need: can Memtrace be
// used in THIS session at all? The marker file alone cannot say so. It is written only after a
// Memtrace tool answers, so when Memtrace is not installed or not connected no marker ever
// appears, and every guard went on demanding Memtrace.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const FALLBACK_TTL_MS = 60 * 60 * 1000; // re-probe Memtrace after an hour when periodEnd is unknown
const MAX_TTL_MS = 24 * 3600e3;          // a periodEnd further out than this is capped at 24 h
const SHORT_TTL_MS = 5 * 60 * 1000;      // auth / unreachable: matches Memtrace's 5-minute revalidate
const PROBE_BASE_MS = 15 * 60 * 1000;    // first probe 15 min into a cooldown, doubling per failed probe
const PROBE_MAX_MS = 4 * 3600e3;
const PROBE_CLAIM_MS = 60 * 1000;        // claimProbe() holds off other callers this long

const TRANSCRIPT_TAIL = 2 * 1024 * 1024;

// Tools the plan does not meter (mt-plans, "What counts as a query"): indexing, watching, fleet_*,
// diagnostics, and repo/job/worktree enumeration. They keep answering while the quota is
// exhausted, so their success says nothing about the quota.
const UNMETERED = new Set([
  'list_indexed_repositories', 'get_repository_stats', 'get_directory_tree', 'index_directory',
  'check_job_status', 'list_jobs', 'watch_directory', 'unwatch_directory', 'list_watched_paths',
  'list_worktrees', 'cleanup_worktrees', 'cleanup_stale_records', 'embed_diag', 'mem_diag',
  'embed_reset_breaker', 'record_external_episode', 'ask_docs', 'search_docs', 'read_doc',
]);
function isUnmetered(name) {
  const n = String(name || '').replace(/^mcp__memtrace__/, '');
  return UNMETERED.has(n) || /^fleet_/.test(n);
}

function stateFile() {
  return process.env.MEMTRACE_QUOTA_STATE || path.join(os.homedir(), '.claude', 'state', 'memtrace-quota.json');
}

function textOf(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  try { return JSON.stringify(v); } catch { return ''; }
}

// True when a Memtrace tool response says the quota is exhausted.
function responseIsQuotaBlocked(resp) {
  const t = textOf(resp);
  if (!t) return false;
  if (/"error"\s*:\s*"quota_exceeded"/.test(t) || /\\"error\\"\s*:\s*\\"quota_exceeded\\"/.test(t)) return true;
  if (/"blocked"\s*:\s*true/.test(t) && /quota/i.test(t)) return true;
  return /(Monthly|Daily) query limit reached/i.test(t);
}

function periodEndOf(resp) {
  const m = textOf(resp).match(/periodEnd\\?"\s*:\s*\\?"?([0-9T:.\-Z+]+|\d{9,})/);
  if (!m) return null;
  const v = /^\d+$/.test(m[1]) ? Number(m[1]) : Date.parse(m[1]);
  if (!Number.isFinite(v)) return null;
  return v < 1e12 ? v * 1000 : v;
}

function nextUtcMidnight(now) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

function field(resp, name) {
  const m = textOf(resp).match(new RegExp('\\\\?"' + name + '\\\\?"\\s*:\\s*\\\\?"?([^,"}\\\\]+)'));
  return m ? m[1] : null;
}

// The server is gone or never answered. "graph lane busy" / refused_because is NOT here: that is a
// retryable queue refusal from a working server.
const TRANSPORT_RE = /not connected|connection closed|ECONNRESET|EPIPE|socket hang up|disconnected|transport (?:is )?closed|timed? ?out|-3200[01]\b/i;
const NO_TOOL_RE = /no such tool available|unknown tool|tool .{0,80}not found/i;

// True for a result that reports a failure rather than an answer.
function looksLikeError(resp) {
  // An MCP result reaches a hook as a string, as content blocks, or as {content:[...]}.
  const blocks = Array.isArray(resp) ? resp : (resp && Array.isArray(resp.content) ? resp.content : null);
  if (resp && resp.isError === true) return true;
  const t = (blocks ? blocks.map((b) => (b && b.text) || '').join('\n') : textOf(resp)).trim();
  if (!t) return false;
  return /^"?\s*(?:mcp )?error\b/i.test(t) || /\\?"error\\?"\s*:\s*(?!null|false|\\?"\\?")/.test(t.slice(0, 600)) ||
    /\\?"refused_because\\?"/.test(t.slice(0, 600));
}

// 'monthly' | 'daily' | 'auth' | 'unreachable' | 'absent' | null. Everything but the quota reasons
// matches only SHORT responses (an error line), so code that merely contains those words never
// trips the state. Pass failed=true when the harness itself reported the call as failed.
function blockReasonOf(resp, failed) {
  const t = textOf(resp);
  if (!t) return null;
  if (responseIsQuotaBlocked(resp)) {
    const daily = /"?throttleMode\\?"?\s*:\s*true/.test(t) || /(^|[^A-Za-z])Daily (query limit reached|throttle active)/.test(t) ||
      /\\?"message\\?"\s*:\s*\\?"Daily/.test(t);
    return daily ? 'daily' : 'monthly';
  }
  if (t.length < 600) {
    if (/Authentication expired/i.test(t)) return 'auth';
    if (/ECONNREFUSED|connection refused|could not connect|failed to connect|unreachable|connection (error|failed)/i.test(t)) return 'unreachable';
    if ((failed || looksLikeError(resp)) && !/graph lane busy|refused_because/i.test(t)) {
      if (NO_TOOL_RE.test(t)) return 'absent';
      if (TRANSPORT_RE.test(t)) return 'unreachable';
    }
  }
  return null;
}

function readState() {
  try { const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8')); return s && typeof s === 'object' ? s : null; } catch { return null; }
}

function writeState(s) {
  const f = stateFile();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(s));
}

function markBlocked(resp, failed) {
  try {
    const now = Date.now();
    const reason = blockReasonOf(resp, failed) || 'monthly';
    let until, untilSource;
    if (reason === 'auth' || reason === 'unreachable' || reason === 'absent') {
      until = now + SHORT_TTL_MS; untilSource = 'fallback';
    } else if (reason === 'daily') {
      until = nextUtcMidnight(now); untilSource = 'nextUtcMidnight';
    } else {
      const end = periodEndOf(resp);
      if (end && end > now) { until = Math.min(end, now + MAX_TTL_MS); untilSource = 'periodEnd'; }
      else { until = now + FALLBACK_TTL_MS; untilSource = 'fallback'; }
    }
    const prev = readState();
    const probes = prev && prev.blocked && prev.until > now && typeof prev.probes === 'number' ? prev.probes : 0;
    const s = {
      v: 1, blocked: true, reason, ts: now, until, untilSource,
      probeAfter: Math.min(now + Math.min(PROBE_BASE_MS * Math.pow(2, probes), PROBE_MAX_MS), until),
      probes,
    };
    const plan = field(resp, 'plan'); if (plan) s.plan = plan;
    const url = field(resp, 'upgradeUrl'); if (url) s.upgradeUrl = url;
    const mu = Number(field(resp, 'monthlyUsed')); if (Number.isFinite(mu) && field(resp, 'monthlyUsed') !== null) s.monthlyUsed = mu;
    const ml = Number(field(resp, 'monthlyLimit')); if (Number.isFinite(ml) && field(resp, 'monthlyLimit') !== null) s.monthlyLimit = ml;
    writeState(s);
  } catch { /* state is best effort */ }
}

function clearBlocked() {
  try { fs.unlinkSync(stateFile()); } catch { /* none */ }
}

function isBlocked() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    return !!(s && s.blocked && typeof s.until === 'number' && s.until > Date.now());
  } catch { return false; }
}

// Null when not blocked. minutesLeft is rounded up.
function cooldownInfo() {
  try {
    const s = readState(), now = Date.now();
    if (!s || !s.blocked || typeof s.until !== 'number' || s.until <= now) return null;
    return {
      reason: s.reason || 'monthly', until: s.until, untilIso: new Date(s.until).toISOString().replace('.000Z', 'Z'),
      minutesLeft: Math.ceil((s.until - now) / 60000), untilSource: s.untilSource || 'fallback',
    };
  } catch { return null; }
}

// True only while a cooldown is live (blocked && until > now) AND probeAfter <= now: lets ONE
// call through to test whether Memtrace is back. Pair with claimProbe() so concurrent
// agents serialize: the winner proceeds, the rest stay denied until its result lands.
function probeDue() {
  try {
    const s = readState();
    return !!(s && s.blocked && typeof s.until === 'number' && s.until > Date.now() &&
      typeof s.probeAfter === 'number' && s.probeAfter <= Date.now());
  } catch { return false; }
}

// Pushes probeAfter to now+60s and bumps probes; true when this caller won the probe.
// (Read-then-write is not atomic across processes; a rename-based lock keeps it tight.)
function claimProbe() {
  try {
    if (!probeDue()) return false;
    const lock = stateFile() + '.lock';
    try { fs.mkdirSync(lock); } catch (e) {
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 10000) fs.rmdirSync(lock); } catch { /* ignore */ }
      return false;
    }
    try {
      const s = readState(), now = Date.now();
      if (!s || !(s.probeAfter <= now)) return false;
      s.probeAfter = now + PROBE_CLAIM_MS;
      s.probes = (typeof s.probes === 'number' ? s.probes : 0) + 1;
      writeState(s);
      return true;
    } finally { try { fs.rmdirSync(lock); } catch { /* ignore */ } }
  } catch { return false; }
}

function hoursText(mins) {
  return mins >= 90 ? 'about ' + Math.round(mins / 60) + ' h' : 'about ' + mins + ' min';
}

const WHAT = {
  monthly: 'out of quota', daily: 'out of daily quota', auth: 'unauthenticated', unreachable: 'unreachable',
  absent: 'not connected in this session', 'not-installed': 'not installed',
};

// The fallback instruction, with the return time when a cooldown is live.
function codegraphRoute() {
  const c = cooldownInfo();
  const how = 'use CodeGraph instead (codegraph_explore / codegraph explore "<question>", codegraph node -f <file>, ' +
    'codegraph query|callers|callees|impact <symbol>); do not retry mcp__memtrace__* and do not fall back to grep';
  if (!c) return 'Memtrace is out of quota; ' + how;
  return 'Memtrace is ' + (WHAT[c.reason] || 'unavailable') + ' until ' + c.untilIso + ' (' + hoursText(c.minutesLeft) + '); ' + how;
}

const CODEGRAPH_ROUTE =
  'Memtrace quota is exhausted. Use CodeGraph for ALL code discovery until it resets, and keep working: ' +
  'find_symbol -> `codegraph query <symbol>`; find_code -> mcp__codegraph__codegraph_explore "<question>"; ' +
  'get_source_window -> mcp__codegraph__codegraph_node {file, offset, limit, projectPath} (file mode, no symbol); ' +
  'get_symbol_context -> `codegraph node|callers|callees <symbol>`; get_impact -> `codegraph impact <symbol>`. ' +
  'Do not retry mcp__memtrace__* and do not fall back to grep.';

// ---------------------------------------------------------------------------------------------
// availability(): marker, then this session's own evidence, then the MCP configuration.
// ---------------------------------------------------------------------------------------------

function readTail(file) {
  const size = fs.statSync(file).size;
  if (size <= TRANSCRIPT_TAIL) return fs.readFileSync(file, 'utf8');
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(TRANSCRIPT_TAIL);
    fs.readSync(fd, buf, 0, TRANSCRIPT_TAIL, size - TRANSCRIPT_TAIL);
    const t = buf.toString('utf8');
    return t.slice(t.indexOf('\n') + 1);
  } finally { fs.closeSync(fd); }
}

function resultText(b) {
  if (typeof b.content === 'string') return b.content;
  if (!Array.isArray(b.content)) return '';
  return b.content.map((c) => (c && (c.text || c.tool_name)) || '').join('\n');
}

// The LAST word this transcript has on Memtrace: {ok:true} after a normal answer, {ok:false,
// reason} after a failure that means "cannot be used", null when it says nothing. A ToolSearch for
// Memtrace that finds no Memtrace tool is how a disconnected server shows itself when tools are
// deferred; "No such tool available" is how it shows itself when they are not.
function transcriptEvidence(file, now) {
  try {
    if (!file) return null;
    const uses = new Map();
    let last = null;
    for (const line of readTail(file).split('\n')) {
      if (!line || !/memtrace|tool_result/i.test(line)) continue;
      let d; try { d = JSON.parse(line); } catch { continue; }
      const c = d && d.message && d.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (!b) continue;
        if (b.type === 'tool_use' && b.id) {
          if (/^mcp__memtrace__/.test(b.name || '')) uses.set(b.id, 'call');
          else if (b.name === 'ToolSearch' && /memtrace/i.test(JSON.stringify(b.input || {}))) uses.set(b.id, 'search');
        } else if (b.type === 'tool_result' && uses.has(b.tool_use_id)) {
          const t = resultText(b);
          if (uses.get(b.tool_use_id) === 'search') {
            last = b.is_error ? last : (/mcp__memtrace__/.test(t) ? { ok: true } : { ok: false, reason: 'absent' });
            continue;
          }
          const reason = blockReasonOf(t, b.is_error === true);
          if (reason && reason !== 'absent') {
            // Same expiry as the marker, for sessions where the watch hook is not registered.
            const ttl = reason === 'auth' || reason === 'unreachable' ? SHORT_TTL_MS : FALLBACK_TTL_MS;
            const at = Date.parse(d.timestamp || '');
            last = Number.isFinite(at) && (now - at) > ttl ? null : { ok: false, reason };
          } else if (reason) last = { ok: false, reason };
          else if (b.is_error !== true && !looksLikeError(t)) last = { ok: true };
        }
      }
    }
    return last;
  } catch { return null; }
}

// true / false / null (cannot tell). Reads the places Claude Code keeps MCP servers: user and local
// scope in ~/.claude.json, project scope in .mcp.json, and an administrator's managed-mcp.json.
// A plugin's server is named mcp__plugin_<plugin>_<server>__*, which none of these guards match.
function memtraceConfigured(dirs) {
  const load = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const has = (o) => !!(o && o.mcpServers && typeof o.mcpServers === 'object' && o.mcpServers.memtrace);
  const where = (dirs || []).filter(Boolean);
  for (const m of ['/Library/Application Support/ClaudeCode/managed-mcp.json', '/etc/claude-code/managed-mcp.json']) if (has(load(m))) return true;
  for (const d of where) if (has(load(path.join(d, '.mcp.json')))) return true;
  const file = process.env.MEMTRACE_CLAUDE_JSON ||
    (process.env.CLAUDE_CONFIG_DIR ? path.join(process.env.CLAUDE_CONFIG_DIR, '.claude.json') : path.join(os.homedir(), '.claude.json'));
  const cfg = load(file);
  if (!cfg) return null;
  if (has(cfg)) return true;
  const projects = cfg.projects && typeof cfg.projects === 'object' ? cfg.projects : {};
  for (const d of where) if (has(projects[d])) return true;
  return false;
}

// { available, reason, source }. Unknown means available: the guards keep their normal behaviour
// unless something says Memtrace cannot be used.
//   opts.transcripts  transcript paths to read, most specific last (parent, then the subagent's)
//   opts.dirs         directories whose MCP configuration applies (cwd, toplevel, main checkout)
// GSD_MEMTRACE_AVAILABLE=0|1 overrides everything (for a setup these checks cannot see).
function availability(opts) {
  const o = opts || {};
  try {
    if (process.env.GSD_MEMTRACE_AVAILABLE === '0') return { available: false, reason: 'not-installed', source: 'env' };
    if (process.env.GSD_MEMTRACE_AVAILABLE === '1') return { available: true, reason: null, source: 'env' };
    const c = cooldownInfo();
    if (c) return { available: false, reason: c.reason, source: 'marker' };
    let ev = null;
    for (const t of (o.transcripts || [])) ev = transcriptEvidence(t, Date.now()) || ev;
    if (ev) return { available: ev.ok, reason: ev.ok ? null : ev.reason, source: 'transcript' };
    if (memtraceConfigured(o.dirs) === false) return { available: false, reason: 'not-installed', source: 'config' };
  } catch { /* fall through: unknown -> available */ }
  return { available: true, reason: null, source: 'default' };
}

// The transcripts a hook payload points at: the session's, then the subagent's own.
function transcriptsOf(payload) {
  const p = payload || {};
  const out = [];
  const tp = typeof p.transcript_path === 'string' ? p.transcript_path : '';
  if (tp) out.push(tp);
  if (typeof p.agent_transcript_path === 'string' && p.agent_transcript_path) out.push(p.agent_transcript_path);
  else if (tp && typeof p.agent_id === 'string' && /^[A-Za-z0-9_-]+$/.test(p.agent_id)) {
    out.push(path.join(path.dirname(tp), path.basename(tp, '.jsonl'), 'subagents', 'agent-' + p.agent_id + '.jsonl'));
  }
  return out;
}

// What replaces ONE Memtrace tool. Structure comes from CodeGraph; history from git, and it must be
// labelled as git; recorded decisions from the repo's own documents; coordination has no stand-in.
function equivalentFor(tool) {
  const n = String(tool || '').replace(/^mcp__memtrace__/, '');
  if (/^(find_symbol)$/.test(n)) return '`codegraph query <symbol>`';
  if (/^(find_code|get_codebase_briefing|list_communities|list_processes|get_process_flow|find_dependency_path)$/.test(n)) return '`codegraph explore "<question>"`';
  if (/^(get_source_window)$/.test(n)) return '`codegraph node -f <file> --offset <n> --limit <m>`';
  if (/^(get_symbol_context|analyze_relationships|find_dead_code)$/.test(n)) return '`codegraph node|callers|callees <symbol>`';
  if (/^(get_impact|preflight_check|find_bridge_symbols|find_central_symbols|detect_changes|find_cross_module_issues)$/.test(n)) return '`codegraph impact <symbol>` plus `codegraph affected <files>`';
  if (/^(get_evolution|get_timeline|get_changes_since|get_cochange_context|get_episode_replay|replay_history|find_hotspots|get_daily_briefing)$/.test(n)) return '`git log --follow -p -- <file>`, `git log -S <text>` or `git blame` (label it as git history)';
  if (/^(recall_decision|governing_rules|governing_contracts|verify_intent|get_arc|why_is_this_here)$/.test(n)) return 'the repo\'s own records (docs/adr, CONTEXT.md, the linked issue)';
  if (/^(record_external_episode|fleet_)/.test(n)) return 'nothing: skip it and note "Memtrace unavailable" in your report';
  return 'the matching `codegraph` command (`codegraph --help`)';
}

// One line for an unavailable Memtrace, whatever the reason.
function unavailableRoute(a) {
  if (!a || a.available) return '';
  if (a.source === 'marker') return codegraphRoute();
  return 'Memtrace is ' + (WHAT[a.reason] || 'unavailable') + '. This is the documented fallback, not a violation: use CodeGraph ' +
    '(codegraph explore "<question>", codegraph query|callers|callees|impact <symbol>, codegraph node -f <file> --offset <n> --limit <m>), ' +
    'use git for history, skip Memtrace registration and fleet calls, and keep working. Do not call mcp__memtrace__* and do not fall back to grep on source.';
}

module.exports = {
  availability, transcriptEvidence, memtraceConfigured, transcriptsOf, equivalentFor, unavailableRoute,
  isUnmetered, looksLikeError,
  responseIsQuotaBlocked, blockReasonOf, periodEndOf, markBlocked, clearBlocked, isBlocked,
  cooldownInfo, probeDue, claimProbe, codegraphRoute, CODEGRAPH_ROUTE,
};
