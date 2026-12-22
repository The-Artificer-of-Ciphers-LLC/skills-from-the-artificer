#!/usr/bin/env node
// gsd-hook-version: 1.10.0
//
// 1.10.0 (2026-12-22, owner ruling): Memtrace first, CodeGraph as the fallback. Reverses the 1.8.0 order in the
//   denial text only: while Memtrace is available a denial leads with the Memtrace call, then the CodeGraph
//   command for a session or subagent that has no Memtrace tools. While it is unavailable the text is CodeGraph
//   alone, as before. What is denied, and what counts as a lookup, did not change.
//
// 1.9.0 (2026-12-22, issue #41). Needs the matcher `Read|Grep|Glob|Bash|Edit|Write|MultiEdit`.
//   (a) EDITS need the same lookup reads do. Edit/Write/MultiEdit on an existing indexed source
//   file, and Bash that writes one (`sed -i`, `perl -pi`, `tee`, `>`/`>>`, or an inline/heredoc
//   python, node, ruby, perl or shell script that opens it for writing), are denied until this
//   session has looked the file up. Proof is per FILE: a successful Read, a CodeGraph read naming
//   it, a Memtrace source window, or an earlier successful Edit/Write of it. New files are free.
//   Before this, a scripted write skipped both this guard and the harness's read-before-Edit.
//   NOT SEEN: a script that builds the path at run time (os.path.join, glob, os.walk), a script
//   FILE that is executed, and tools that rewrite files themselves (formatters, cp, mv, git apply).
//   (b) A TRIMMED RETRY is denied, not just logged: a Bash command made (nearly) only of words from
//   one denied moments ago, with the offending part dropped, is refused until a lookup has
//   happened. Window GSD_MEMTRACE_RETRY_DENY_SECONDS (default 120, 0 turns it off); beyond it the
//   retry is still logged as `evasion_suspected`.
//   (c) "Memtrace unavailable" now includes not installed, not connected and connection errors
//   (memtrace-quota-state availability()), not only a recorded quota cooldown.
//
// 1.8.0 (2026-10-13): CodeGraph-first routing (docs/research/codegraph-vs-memtrace-routing.md
//   sections 4, 7, 9). (a) The deny text LEADS with CodeGraph for lookups/reads (free, local) and
//   names Memtrace only for heavy hits (history, decisions, cross-repo, risky blast radius, PR
//   review evidence, dead code/complexity). (b) A CodeGraph read of the file also counts as the
//   read proof for a later Read: a `codegraph explore|node|query` Bash call or a
//   codegraph_explore MCP call that names the file (see codegraphReadProof); the Memtrace
//   get_source_window path and the codegraph_node file-mode path stay span-exact and unchanged.
//   (c) No-index gap: no `.codegraph/` at the git toplevel / common dir AND Memtrace blocked
//   (isBlocked) -> ALLOW with a visible one-line message instead of denying. (d) When Memtrace is
//   blocked the text uses the quota module's codegraphRoute() (includes the return time).
//   (e) The dangling docs cite is fixed.
//
// 1.7.1 (2026-10-03): the Read carve-out also accepts a span returned by CodeGraph's
//   codegraph_node in FILE mode (see CODEGRAPH_NODE_TOOL), so the CodeGraph fallback can
//   supply the read that a later Read/Edit needs when Memtrace is unavailable. Exact on the
//   resolved path; projectPath is required in a linked worktree. 10 new test cases.
//
// 1.6.2 (2026-09-29): denial message only — states that in a git worktree
//   get_source_window must be given the absolute path of the file in the agent's
//   own checkout, because a relative path resolves against the indexed root and
//   the returned resolved_path then never matches the Read target. Matching
//   logic unchanged (still exact resolved_path + line range).
//
// 1.6.0 (2026-09-29, maintainer-instructed hardening; guards get STRICTER only):
//   HOLE C (measured 2026-09-29): every file under
//   `<repo>/.claude/worktrees/<wt>/...` read as "not indexed", because
//   isNotIndexedPath() tested every segment of the ABSOLUTE path and `.claude`
//   is in NOT_INDEXED_DIRS; isPlausiblyIndexed() only knew the CWD's toplevel,
//   so a file in a sibling worktree was "not plausibly indexed"; and the Read
//   carve-out allowed ANY Read once a memtrace call mentioned the BASENAME.
//   Fix: NOT_INDEXED_DIRS is tested against the repo-RELATIVE path; any worktree
//   of the same repo (same git common dir) is plausibly indexed; the Read
//   carve-out now requires an offset/limit span fully inside a span that a prior
//   get_source_window call returned for that exact file.
//
// 1.5.1 (2026-09-10, THIRD-party verification of the 1.5.0 rewrite and of the
//   audit that reviewed it). Closes four measured DENY->ALLOW defects that
//   1.5.0 shipped. Each was reproduced against 1.5.0 (ALLOW) and against a
//   reconstructed real 1.4.0 (DENY) before the fix was written:
//     R1  wrapper prefixes -- clauseBinary() returned the clause's FIRST
//         non-flag token, so `env|nice|sudo|time|command|exec|eval|nohup|
//         timeout|stdbuf|xargs|watch ... cat <src>` (and `sudo -u <user> cat
//         <src>`) all ALLOWed. ~20 shapes 1.4.0 caught.
//     R2  `grep '' <src>` -- clauseOperands() tested `!t` BEFORE decrementing
//         the PATTERN slot, so an empty pattern let the FILE fill that slot
//         and the whole file dumped, ALLOWed. Two characters defeated the
//         guard's single most central case. Same for rg/sed/awk.
//     R3  `< <src> cat` and `cat<<src>` -- the glued `<` made baseNameOf()
//         return the FILENAME as the binary. INPUT redirects only; `>`/`>>`
//         are writes and are deliberately still ignored.
//     B1  `git -C . show HEAD:<src>` -- the `-C` branch in gitClauseOperands()
//         sat AFTER a startsWith('-') test and was unreachable, so the
//         subcommand read as `.` and 1.5.0's own headline git fix never fired.
//   Also: the audit log now rotates at 5 MB (one generation kept).
//   TEST SUITE: 1.5.0's suite was BLIND to the extension it protects -- 61
//   uses of `.cts`, ZERO of `.swift`, against a TypeScript REAL_REPO, while
//   the protected repo is Swift. A mutant deleting `swift` (and py/go/rs/
//   java/kt/rb/php/cs) from SOURCE_EXTS passed it 60/60. The suite is now
//   parameterised over BOTH extensions plus a real on-disk Swift fixture
//   repo; that mutant now fails 71 cases. 191 tests.
//   NOT FIXED, deliberately -- see the report: `find ... | xargs cat <src>`
//   (cross-clause, stdin-fed) still ALLOWs, `cat <src>.*` still ALLOWs
//   (documented bare-glob gap), an unexpanded `$VAR` in a path operand still
//   produces FALSE DENIES, and the unrestricted-Grep-over-a-source-directory
//   gap is untouched and pinned in all three output_modes.
//
// 1.5.0 (2026-09-09, independent adversarial review) — READ extractPathOperands()
// LINE BY LINE; it is the single function that decides what gets denied.
//   PRECISION (removes denials): decisions are now per-CLAUSE, not per-command.
//     A read binary in one clause no longer lends its read-ness to a filename
//     that merely appears in another. Heredoc bodies, `#` comments, quoted
//     grep PATTERNs, and `find -name` VALUES are no longer path operands.
//     This is a security property, not a convenience: 1.4.0 cried wolf often
//     enough to train the agent to treat denials as noise.
//   COVERAGE (adds denials): the read surface now includes
//     nl/strings/od/xxd/tac/rev/more/cut/column/perl/diff/... ; `git show`,
//     `git cat-file` and `git grep` are no longer covered by the blanket git
//     exemption; trailing shell punctuation, `file:line` suffixes,
//     adjacent-quote concatenation, `VAR=<path>` indirection and a glob
//     character in the extension no longer defeat extension matching; the
//     Glob TOOL's `pattern` field is finally read (HOLE C); brace-alternation
//     globs are recognised (HOLE D).
//   DETECTION: every deny is appended to ~/.claude/logs/gsd-memtrace-guard.jsonl,
//     and an allowed command that is the denied one minus the offending
//     fragment is flagged `evasion_suspected` (logged, never blocked).
//   KNOWN, DELIBERATE GAP: an unrestricted Grep over a source directory
//     (no glob/type) is still ALLOWED. Closing it would deny nearly every
//     Grep inside a source repo including prose search — a product decision
//     for the human, pinned by a test so any change is deliberate.
//   NOT AN ACCESS BOUNDARY: everything this guard blocks is obtainable via
//     mcp__memtrace__get_source_window, which the deny text itself prescribes.
//     It is a routing preference with an audit trail.
// memtrace-first-guard.cjs — PreToolUse guard on Read|Grep|Glob|Bash|Edit|Write|MultiEdit.
//
// Rule (CODE-DISCOVERY ROUTING, ~/.claude/CLAUDE.md): code-symbol lookups go
// through Memtrace (mcp__memtrace__find_symbol / find_code), not grep/rg/sed
// /awk/cat/head/tail/less. This guard denies ONLY the narrow, high-confidence
// shape of a text search/read whose target is an INDEXED SOURCE FILE —
// everything else (prose/config, non-indexed dirs, output-searching, VCS
// history search) passes through untouched.
//
// Precision guards (fixed false positives, all narrowing — never widening):
//   - A path operand only counts as "indexed" when it resolves inside the
//     CURRENT `git rev-parse --show-toplevel` and is not under any OS temp
//     dir ($TMPDIR/os.tmpdir()/tmp/private/tmp/var/folders). Non-repo or
//     throwaway `mktemp -d` fixtures never fire, regardless of extension.
//   - grep/rg's `--include`/`--exclude`/`--include-dir`/`--exclude-dir`
//     take a glob VALUE that filters scope — it is never a path operand.
//   - `node`/`python`/`bash`/`npm`/etc. EXECUTING a script (its first
//     non-flag argument) is not a text search — that argument is exempt
//     from path-operand detection even if it has a source extension.
//   - FP4 (1.3.0): GIT_PREFIX_RE only matched a command whose literal FIRST
//     characters were `git`, so a routine leading `cd <dir>` line before an
//     otherwise all-git script defeated the VCS exemption entirely — and the
//     bare word "cat" inside that script's own `git commit -m "$(cat <<'EOF'
//     ...)"` heredoc (this repo's mandated safe idiom for a multi-line commit
//     message) then tripped SEARCH_BIN_RE as if it were a real search of
//     whatever indexed source file the same script happened to `git add`
//     earlier. A leading `cd <path>` (chained with `&&`/`;`, or its own line)
//     is now stripped before the GIT_PREFIX_RE re-check ONLY — SEARCH_BIN_RE
//     still scans the untouched original string, so a `cd` before a genuine
//     search is unaffected (see the FP4 guard-rail test case).
//
// Circumvention holes closed in 1.2.0 (both WIDENING — they add denials):
//   - HOLE A (tool-shaped): the guard matched only Grep|Glob|Bash, so the
//     `Read` tool read indexed source files untouched. When Bash was denied,
//     `Read` was a one-step bypass of the identical question. Read is now
//     matched and its `file_path` checked with the same semantics.
//   - HOLE B (location-shaped): FP1 exempts every OS temp dir so throwaway
//     `mktemp -d` fixtures never fire. That also exempted a *clone of the
//     repo under test* placed in a temp dir — clone it to /tmp, then read it
//     freely. A temp path is now still exempt UNLESS it sits in a git repo
//     whose `origin` matches the current repo's `origin`. Fixtures with no
//     git repo, or with an unrelated origin, are unaffected.
//
// Fail-open contract: any unexpected error, unparseable stdin, stdin that
// never closes within the timeout, or a `git rev-parse` failure resolves to
// ALLOW/no-fire. A guard that can wedge every Grep/Glob/Bash call on an
// internal bug is worse than one that occasionally misses a case it should
// have caught.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const SOURCE_EXTS = [
  'cts', 'mts', 'ts', 'tsx', 'js', 'jsx', 'cjs', 'mjs',
  'py', 'go', 'rs', 'java', 'kt', 'swift', 'rb', 'php', 'cs',
  'c', 'h', 'cc', 'cpp', 'hpp', 'scala', 'dart', 'pl',
];
const SOURCE_EXT_SET = new Set(SOURCE_EXTS);

// ripgrep/rg-style `--type`/`type:` aliases that don't literally spell the
// extension. Best-effort; not exhaustive.
const TYPE_ALIASES = new Map([
  ['typescript', 'ts'],
  ['javascript', 'js'],
  ['python', 'py'],
  ['rust', 'rs'],
  ['golang', 'go'],
  ['ruby', 'rb'],
]);

const NOT_INDEXED_DIRS = new Set([
  'bin', 'node_modules', 'dist', 'out', 'build', 'coverage',
  'vendor', 'target', '.git', 'skills', 'npm', '.memdb', '.memtrace', '.claude',
]);

// 1.5.0: the read surface is much wider than the original grep/cat list.
// Anything that streams a file's bytes to stdout answers the identical
// question `cat` does; 1.4.0 allowed nl/strings/od/xxd/tac/rev/more/cut/
// column/perl on an indexed source file (all measured 2026-09-09).
// `wc` and `find` are deliberately ABSENT: the deny text exempts
// "file-inventory counts", and they must keep passing.
const READ_BIN_WORDS = new Set([
  'grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack',
  'sed', 'awk', 'gawk', 'nawk', 'perl',
  'cat', 'bat', 'head', 'tail', 'tac', 'rev', 'nl',
  'less', 'more', 'most', 'view', 'strings',
  'od', 'xxd', 'hexdump', 'cut', 'column', 'expand', 'unexpand', 'fold', 'pr',
  'tr', 'fmt', 'diff', 'cmp',
]);
// grep-family: the FIRST non-flag operand is the search PATTERN, not a path.
const GREP_FAMILY = new Set(['grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack']);
// sed/awk: the first non-flag operand is the SCRIPT, not a path.
const SCRIPT_FIRST_FAMILY = new Set(['sed', 'awk', 'gawk', 'nawk']);
// Flags that consume a following value which is never a path operand, for
// ANY binary. Keep this list conservative — every entry here is a place a
// real path operand could be skipped by accident.
const VALUE_TAKING_FLAGS = new Set([
  '--include', '--exclude', '--include-dir', '--exclude-dir',
  '-name', '-iname', '-path', '-ipath', '-wholename', '-regex', '-iregex',
]);
// Short flags that take a value ONLY in the grep/rg family. `-t` and `-g`
// mean something else elsewhere (`column -t <file>` takes no value), so
// applying them globally silently skipped a genuine path operand.
const GREP_VALUE_TAKING_FLAGS = new Set([
  '-e', '--regexp', '-f', '--file', '-m', '--max-count',
  '-A', '-B', '-C', '--after-context', '--before-context', '--context',
  '-g', '--glob', '--iglob', '-t', '--type', '--type-not',
]);
// A pattern is already supplied by these, so the first operand is a PATH.
const EXPLICIT_PATTERN_FLAGS = new Set(['-e', '--regexp', '-f', '--file']);
// git subcommands that are FILE-READ surfaces, not history queries. 1.4.0
// exempted all of git, so `git show HEAD:<source>` was a one-token bypass.
const GIT_READ_SUBCOMMANDS = new Set(['show', 'cat-file', 'grep']);
// Subcommands where a `--` separator introduces a PATHSPEC that SCOPES a diff
// rather than naming a file to dump. `git grep` is deliberately EXCLUDED: its
// `-- <path>` really is a source-text search and must keep answering to
// Memtrace.
const GIT_DIFF_PATHSPEC_SUBCOMMANDS = new Set(['show']);
const GIT_PREFIX_RE = /^\s*git(\.exe)?\s/;
// A leading `cd <path>` (optionally chained with `&&`/`;`, or on its own
// line before the real command) is a routine, benign shell habit that must
// not defeat the git-prefix exemption below. Without this, `cd <dir>\ngit
// commit -m "$(cat <<'EOF' ... EOF)"` — a repo-mandated heredoc idiom for
// safely passing a multi-line commit message — was denied: GIT_PREFIX_RE
// only matched a command whose LITERAL first characters were `git`, so the
// leading `cd` line meant the VCS exemption never fired, and the bare word
// "cat" inside the heredoc's own `$(cat <<'EOF' ...)` construction tripped
// SEARCH_BIN_RE as if it were a real search of an indexed source file
// (measured 2026-09-07: `cd <worktree>\ngit add ...\ngit commit -m "$(cat
// <<'EOF' ...)"` denied citing the unrelated test file path as the "path
// operand"). Stripping only a LEADING `cd`, and only when what remains
// still starts with `git`, is narrowing (adds an exemption) rather than
// widening (removes one) — a `cd` that precedes a genuine grep/cat/sed
// search is unaffected, since SEARCH_BIN_RE still scans the full original
// string for that case.
const LEADING_CD_RE = /^\s*cd(\.exe)?\s+(?:"[^"]*"|'[^']*'|\S+)\s*(?:&&|;|\r?\n)\s*/;

function stripLeadingCd(command) {
  const stripped = command.replace(LEADING_CD_RE, '');
  return stripped === command ? command : stripped;
}

// FP3: interpreters/package-managers whose first non-flag argument is a
// script/module being EXECUTED, not a search target.
const INTERPRETER_WORDS = new Set(['node', 'python', 'python3', 'bash', 'sh', 'zsh', 'ruby', 'perl']);
const PKG_MANAGER_WORDS = new Set(['npm', 'npx', 'pnpm', 'yarn']);

// FP2: these grep/rg flags take a glob VALUE that filters scope — it is
// never itself a path operand, whether joined ("--include=*.cts") or
// space-separated ("--include *.cts").
const FLAG_VALUE_FLAGS = new Set(['--include', '--exclude', '--include-dir', '--exclude-dir']);

// FP1: OS temp-dir roots. A path resolving under any of these is a
// throwaway fixture Memtrace structurally cannot have indexed, regardless
// of extension or of the fixture having its own nested git repo.
//
// Roots are realpath-resolved (falling back to the literal value if that
// fails) because callers compare against `abs`, which is itself realpath'd
// via resolveAbsolute(). Without this, macOS's /var -> /private/var symlink
// makes every candidate path resolve to /private/var/folders/... while an
// unresolved '/var/folders' root never matches it, silently defeating the
// temp-dir check (and, downstream, the HOLE B clone check that depends on
// isUnderTempDir firing in the first place).
function tempDirRoots() {
  return [os.tmpdir(), process.env.TMPDIR, '/tmp', '/private/tmp', '/var/folders']
    .filter((p) => typeof p === 'string' && p.length > 0)
    .map((p) => normalizeSlashes(p).replace(/\/+$/, ''))
    .map((p) => {
      try {
        return normalizeSlashes(fs.realpathSync(p)).replace(/\/+$/, '');
      } catch {
        return p;
      }
    });
}

function normalizeSlashes(p) {
  return String(p || '').replace(/\\/g, '/');
}

function stripQuotes(tok) {
  return String(tok || '').replace(/^['"]+|['"]+$/g, '');
}

function baseNameOf(tok) {
  const norm = normalizeSlashes(tok);
  const parts = norm.split('/');
  return parts[parts.length - 1];
}

// `git rev-parse --show-toplevel` run in `cwd`. Returns the realpath of the
// toplevel, or null if git errors, times out, or `cwd` isn't in a repo.
// Fail-closed toward "don't fire" per the guard's overall fail-open contract.
function getRepoToplevel(cwd) {
  try {
    const out = execFileSync(
      'git',
      ['rev-parse', '--show-toplevel'],
      { cwd: cwd || process.cwd(), timeout: 5000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (!out) return null;
    try {
      return fs.realpathSync(out);
    } catch {
      return path.normalize(out);
    }
  } catch {
    return null;
  }
}

function resolveAbsolute(cwd, maybeRelative) {
  try {
    const abs = path.isAbsolute(maybeRelative) ? maybeRelative : path.resolve(cwd || process.cwd(), maybeRelative);
    try {
      return fs.realpathSync(abs);
    } catch {
      return path.normalize(abs);
    }
  } catch {
    return null;
  }
}

function isUnderTempDir(absPath) {
  const norm = normalizeSlashes(absPath);
  return tempDirRoots().some((root) => norm === root || norm.startsWith(`${root}/`));
}

// Agent-harness config trees are NEVER part of an indexed source repo, even
// when a file there carries a source extension (`.claude/hooks/*.cjs`).
// `.claude` is already in NOT_INDEXED_DIRS, but that only matches when the
// segment appears in the LITERAL operand text: a bare basename read after
// `cd ~/.claude/hooks` resolves against the SESSION cwd, so the segment never
// appears and the guard denied reads of its own source (measured 2026-09-20).
// Anchoring on the resolved absolute path closes that without touching
// repo-internal semantics.
function neverIndexedRoots() {
  const roots = [];
  const home = os.homedir();
  if (home) roots.push(path.join(home, '.claude'));
  if (process.env.CLAUDE_CONFIG_DIR) roots.push(process.env.CLAUDE_CONFIG_DIR);
  return roots
    .filter((p) => typeof p === 'string' && p.length > 0)
    .map((p) => normalizeSlashes(p).replace(/\/+$/, ''))
    .map((p) => {
      try { return normalizeSlashes(fs.realpathSync(p)).replace(/\/+$/, ''); } catch { return p; }
    });
}

function isUnderNeverIndexedRoot(abs) {
  const n = normalizeSlashes(abs).replace(/\/+$/, '');
  return neverIndexedRoots().some((r) => n === r || n.startsWith(`${r}/`));
}

// HOLE B: a temp path is exempt (FP1) UNLESS it is a clone of the very repo
// we are currently in. Compare `remote.origin.url` of the git repo containing
// the path against the current repo's. Memoized per directory; any git
// failure resolves to "not a clone" so the fail-open contract is preserved.
const _originCache = new Map();

function gitOriginOf(dir) {
  if (_originCache.has(dir)) return _originCache.get(dir);
  let origin = null;
  try {
    origin = execFileSync(
      'git',
      ['-C', dir, 'config', '--get', 'remote.origin.url'],
      { timeout: 5000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim() || null;
  } catch {
    origin = null;
  }
  _originCache.set(dir, origin);
  return origin;
}

function normalizeOrigin(url) {
  if (!url) return null;
  return String(url).trim().toLowerCase().replace(/\.git$/, '').replace(/\/+$/, '');
}

function dirForGit(absPath) {
  try {
    if (fs.statSync(absPath).isDirectory()) return absPath;
  } catch { /* not an existing dir */ }
  return path.dirname(absPath);
}

function isCloneOfCurrentRepo(absPath, toplevel) {
  if (!toplevel) return false;
  const cloneTop = getRepoToplevel(dirForGit(absPath));
  if (!cloneTop) return false;
  const a = normalizeOrigin(gitOriginOf(cloneTop));
  const b = normalizeOrigin(gitOriginOf(toplevel));
  return !!(a && b && a === b);
}

// 1.6.0 HOLE C (measured 2026-09-29): see file header. The helpers below
// let the guard reason about a path RELATIVE to the repo that contains it,
// and recognise sibling worktrees of the current repo.
const _topCache = new Map();
function toplevelContaining(absPath) {
  const dir = dirForGit(absPath);
  if (_topCache.has(dir)) return _topCache.get(dir);
  const top = getRepoToplevel(dir);
  _topCache.set(dir, top);
  return top;
}

const _commonCache = new Map();
function gitCommonDirOf(dir) {
  if (_commonCache.has(dir)) return _commonCache.get(dir);
  let common = null;
  try {
    const out = execFileSync(
      'git',
      ['-C', dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      { timeout: 5000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (out) {
      try { common = fs.realpathSync(out); } catch { common = path.normalize(out); }
    }
  } catch {
    common = null;
  }
  _commonCache.set(dir, common);
  return common;
}

// Segments of `absPath` relative to the repo toplevel containing it; null when
// the path is not in a repo or escapes it.
function repoRelativeSegments(absPath) {
  const top = toplevelContaining(absPath);
  if (!top) return null;
  const rel = path.relative(top, absPath);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return normalizeSlashes(rel).split('/').filter(Boolean);
}

// FP1: a path operand only counts as "targeting an indexed repo" when it
// resolves inside the CURRENT git toplevel and is not under any OS temp
// dir. Throwaway `mktemp -d` fixtures are indexed by nothing, no matter
// what extension the files inside them carry.
function isPlausiblyIndexed(pathLike, cwd, toplevel) {
  if (!toplevel) return false; // no repo here (or git errored) -> can't be indexed
  const abs = resolveAbsolute(cwd, pathLike);
  if (!abs) return false;
  if (isUnderNeverIndexedRoot(abs)) return false;
  if (isUnderTempDir(abs)) return isCloneOfCurrentRepo(abs, toplevel);
  const normAbs = normalizeSlashes(abs);
  const normTop = normalizeSlashes(toplevel).replace(/\/+$/, '');
  if (normAbs === normTop || normAbs.startsWith(`${normTop}/`)) return true;
  // 1.6.0: another worktree of the same repo shares the git common dir.
  const fileTop = toplevelContaining(abs);
  if (!fileTop) return false;
  const a = gitCommonDirOf(fileTop);
  const b = gitCommonDirOf(toplevel);
  return !!(a && b && a === b);
}

// FP3: `node scripts/gen-adr-index.cjs --write` is a generator EXECUTION,
// not a text search — the source-file token is the program being run.
// Returns the raw token that is the script/module argument being executed,
// or null if this command isn't an interpreter/package-manager invocation.
function getExecutedScriptArg(tokens) {
  if (!tokens.length) return null;
  const first = baseNameOf(stripQuotes(tokens[0]));
  const isInterpreter = INTERPRETER_WORDS.has(first);
  const isPkgManager = PKG_MANAGER_WORDS.has(first);
  if (!isInterpreter && !isPkgManager) return null;

  let idx = 1;
  if (isPkgManager) {
    const next = tokens[idx] ? stripQuotes(tokens[idx]) : '';
    if (next === 'run' || next === 'exec' || next === 'x') idx += 1;
  }
  for (; idx < tokens.length; idx += 1) {
    if (tokens[idx].startsWith('-')) continue;
    return tokens[idx];
  }
  return null;
}

function extOf(p) {
  const norm = normalizeSlashes(p);
  const m = norm.match(/\.([A-Za-z0-9]+)$/);
  return m ? m[1].toLowerCase() : '';
}

function hasSourceExt(p) {
  return SOURCE_EXT_SET.has(extOf(p));
}

function isNotIndexedPath(p, cwd) {
  if (cwd) {
    const abs = resolveAbsolute(cwd, p);
    if (abs) {
      if (isUnderNeverIndexedRoot(abs)) return true;
      const segs = repoRelativeSegments(abs);
      if (segs) return segs.some((seg) => NOT_INDEXED_DIRS.has(seg));
    }
  }
  const norm = normalizeSlashes(p).replace(/^\.\//, '');
  const segments = norm.split('/').filter(Boolean);
  return segments.some((seg) => NOT_INDEXED_DIRS.has(seg));
}

// 1.5.0: the old `$`-anchored regex could not see inside a brace
// alternation, so `{*.cts,*.h}` — a perfectly ordinary Grep glob — sailed
// past (measured 2026-09-09). Split on brace/comma and test each branch.
function globRestrictsToSource(glob) {
  if (!glob) return false;
  const branches = String(glob).replace(/[{}]/g, ',').split(',')
    .map((s) => s.trim()).filter(Boolean);
  return branches.some((b) => {
    const m = b.match(/\*\.([A-Za-z0-9]+)$/) || b.match(/\.([A-Za-z0-9]+)$/);
    return !!(m && SOURCE_EXT_SET.has(m[1].toLowerCase()));
  });
}

// 1.5.0: a source extension that the SHELL will still resolve to a source
// file, even though the literal token text does not spell one:
//   - `src/a.ct?`  (single-char wildcard)
//   - `src/a.c*`   (star with at least one literal char)
// A bare `.*` is deliberately NOT matched — it also expands to .md/.json and
// treating it as source would be a real false positive. That is a known,
// documented residual hole rather than a silent one.
function hasSourceExtOrSourceGlob(p) {
  if (hasSourceExt(p)) return true;
  const m = normalizeSlashes(p).match(/\.([A-Za-z0-9?*]+)$/);
  if (!m) return false;
  const raw = m[1].toLowerCase();
  if (!/[?*]/.test(raw)) return false;
  if (!/[a-z0-9]/.test(raw)) return false; // bare `.*` / `.?` -> not enough signal
  const re = new RegExp(`^${raw.replace(/\*/g, '[a-z0-9]*').replace(/\?/g, '[a-z0-9]')}$`);
  return SOURCE_EXTS.some((e) => re.test(e));
}

// Normalise ONE candidate operand token to the path the shell would use.
// Every transformation here exists because a measured 1.4.0 bypass relied
// on the untransformed text: embedded quotes (`'a.c''ts'`), trailing shell
// punctuation (`a.cts;` / `a.cts)`), a `file:line` suffix, or a `VAR=`
// assignment prefix all made extOf() return '' and skipped the check.
function normalizeOperand(tok) {
  let t = String(tok || '');
  t = t.replace(/[`'"]/g, '');           // adjacent-quote concatenation
  t = t.replace(/^\$\(+|^\(+|^\{+/, ''); // $( / ( / { openers
  t = t.replace(/[)\]};,&|<>]+$/, '');   // closers + shell separators
  t = t.replace(/:\d+(?::\d+)?$/, '');   // file:line[:col]
  return t;
}

function typeRestrictsToSource(type) {
  if (!type) return false;
  const t = String(type).toLowerCase();
  const resolved = TYPE_ALIASES.get(t) || t;
  return SOURCE_EXT_SET.has(resolved);
}

// Returns a short "reason fragment" string if the Grep/Glob call should be
// denied, or null to allow.
function checkGrepGlob(input, cwd, toplevel, tool) {
  const pathVal = typeof input.path === 'string' ? input.path : '';
  // HOLE C (1.5.0): the Glob TOOL carries its glob in `pattern`, not `glob`.
  // The hook matched Glob but only ever read `glob`/`path`, so
  // Glob(pattern:"**/*.swift") — an exhaustive source-file listing — was
  // never checked at all. The Grep tool's `pattern` is a REGEX and must NOT
  // be read this way, hence the explicit tool discrimination.
  const globVal = typeof input.glob === 'string' && input.glob
    ? input.glob
    : (tool === 'Glob' && typeof input.pattern === 'string' ? input.pattern : '');
  const typeVal = typeof input.type === 'string' ? input.type : '';

  if (pathVal && isNotIndexedPath(pathVal, cwd)) return null; // Memtrace structurally can't serve it

  // FP1: not resolvable to somewhere inside the current repo's git
  // toplevel (or resolves under an OS temp dir) -> not indexed, don't fire.
  if (!isPlausiblyIndexed(pathVal || '.', cwd, toplevel)) return null;

  if (globVal && globRestrictsToSource(globVal)) {
    return `glob "${globVal}" restricts the search to an indexed source language`;
  }
  if (typeVal && typeRestrictsToSource(typeVal)) {
    return `type "${typeVal}" restricts the search to an indexed source language`;
  }
  if (pathVal && hasSourceExt(pathVal)) {
    return `target path "${pathVal}" is an indexed source file`;
  }
  return null;
}

// HOLE A: the Read tool asks the same question as `cat` / `sed -n '1,50p'`
// and must answer to the same rule. Read's input is a single `file_path`.
function checkRead(input, cwd, toplevel) {
  const fp = typeof input.file_path === 'string' ? input.file_path : '';
  if (!fp) return null;
  if (isNotIndexedPath(fp, cwd)) return null;
  if (!hasSourceExt(fp)) return null;
  if (!isPlausiblyIndexed(fp, cwd, toplevel)) return null;
  return `target path "${fp}" is an indexed source file`;
}

// 1.7.1: CodeGraph's `codegraph_node` in FILE mode is the Read-equivalent that counts as the
// read for a later Read/Edit when Memtrace is unavailable. Facts, from the installed
// CodeGraph v1.6.0 dist/mcp/tools.js (`codegraph_node` inputSchema) and upstream
// colbymchenry/codegraph @6560052 README.md:539 + docs/research/codegraph-vs-memtrace-routing.md:
//   - input `file` (path/basename) with NO `symbol` = file mode; `offset` (1-based) and `limit` are
//     "exactly like Read's"; omitted limit = whole file, capped at 2000 lines;
//   - the result starts `**<repo-relative path>** — N lines ...` and, for a partial read, ends
//     `(lines A–B of N ...)` (en dash);
//   - `projectPath` selects the indexed project (README.md:592).
// Coverage is exact on the resolved path: root = projectPath when given, else the file's own git
// toplevel, and in a LINKED WORKTREE projectPath is REQUIRED (an MCP server rooted at the main
// checkout would otherwise have read a different file than the one being Read/Edited).
const CODEGRAPH_NODE_TOOL = 'mcp__codegraph__codegraph_node';
const CODEGRAPH_FILE_CAP = 2000;

function codegraphNodeCovers(input, text, target, offset, end) {
  try {
    if (!input || typeof input !== 'object') return false;
    if (typeof input.symbol === 'string' && input.symbol) return false; // symbol mode is not a file read
    if (typeof input.file !== 'string' || !input.file) return false;
    const head = text.match(/^\*\*(.+?)\*\*\s+[—-]\s+(\d+) lines/);
    if (!head) return false;
    const relPath = head[1];
    const total = Number(head[2]);
    const real = (p) => { try { return fs.realpathSync(p); } catch { return path.normalize(p); } };
    let root = null;
    if (typeof input.projectPath === 'string' && input.projectPath) {
      root = real(input.projectPath);
    } else {
      const top = toplevelContaining(target);
      let isLinkedWorktree = true;
      try { isLinkedWorktree = !fs.statSync(path.join(top || '', '.git')).isDirectory(); } catch { /* unknown -> strict */ }
      if (!top || isLinkedWorktree) return false;
      root = top;
    }
    if (real(path.resolve(root, relPath)) !== target) return false;
    let start;
    let last;
    const m = text.match(/\(lines (\d+)[–-](\d+) of \d+/);
    if (m) {
      start = Number(m[1]);
      last = Number(m[2]);
    } else {
      // No footer: the whole file was returned, up to Read's 2000-line cap.
      start = 1;
      last = Math.min(total, CODEGRAPH_FILE_CAP);
    }
    return start <= offset && end <= last;
  } catch {
    return false;
  }
}

// 1.8.0: a CodeGraph read of the file counts as the read proof for a later Read. Accepts, from a
// session/subagent transcript, (1) a Bash `codegraph explore|node|query ...` call, or (2) an
// mcp__codegraph__codegraph_explore call, whose command/query NAMES the file (repo-relative path,
// absolute path, or basename) and whose result is a non-error, non-empty answer. When the Bash form
// carries an explicit --offset/--limit, that span must cover the Read's span (span-exact).
// The Memtrace get_source_window path above is unchanged and stays span-exact.
const CODEGRAPH_EXPLORE_TOOL = 'mcp__codegraph__codegraph_explore';
const CODEGRAPH_BASH_RE = /(^|[\s;&|(])codegraph\s+(?:--?\S+\s+)*(explore|node|query)\b/;

function namesFile(text, target, toplevel) {
  if (typeof text !== 'string' || !text) return false;
  const base = path.basename(target);
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cands = [target];
  if (toplevel) { const rel = path.relative(toplevel, target); if (rel && !rel.startsWith('..')) cands.push(rel); }
  for (const c of cands) if (text.includes(c)) return true;
  return new RegExp('(^|[^A-Za-z0-9_.-])' + esc(base) + '($|[^A-Za-z0-9_-])').test(text);
}

function codegraphReadProof(transcriptPath, absPath, offset, limit) {
  try {
    if (!transcriptPath || !absPath) return false;
    const MAX = 8 * 1024 * 1024;
    const size = fs.statSync(transcriptPath).size;
    let text;
    if (size > MAX) {
      const fd = fs.openSync(transcriptPath, 'r');
      try {
        const buf = Buffer.alloc(MAX);
        fs.readSync(fd, buf, 0, MAX, size - MAX);
        text = buf.toString('utf8');
      } finally { fs.closeSync(fd); }
      const nl = text.indexOf('\n');
      text = nl >= 0 ? text.slice(nl + 1) : '';
    } else {
      text = fs.readFileSync(transcriptPath, 'utf8');
    }
    const real = (p) => { try { return fs.realpathSync(p); } catch { return path.normalize(p); } };
    const target = real(absPath);
    const toplevel = toplevelContaining(target);
    const lines = text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } });
    const ids = new Map();
    for (const d of lines) {
      const c = d && d.message && d.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (!b || b.type !== 'tool_use' || !b.id || !b.input) continue;
        if (b.name === 'Bash' && typeof b.input.command === 'string' && CODEGRAPH_BASH_RE.test(b.input.command)
            && namesFile(b.input.command, target, toplevel)) ids.set(b.id, { kind: 'bash', cmd: b.input.command });
        else if (b.name === CODEGRAPH_EXPLORE_TOOL && namesFile(String(b.input.query || b.input.question || ''), target, toplevel)) ids.set(b.id, { kind: 'mcp' });
      }
    }
    if (!ids.size) return false;
    for (const d of lines) {
      const c = d && d.message && d.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (!b || b.type !== 'tool_result' || !ids.has(b.tool_use_id) || b.is_error) continue;
        const use = ids.get(b.tool_use_id);
        const body = typeof b.content === 'string' ? b.content
          : (Array.isArray(b.content) ? b.content.map((t) => (t && typeof t.text === 'string' ? t.text : '')).join('\n') : '');
        if (body.trim().length < 20 || /^\s*(error|no (indexed )?file)/i.test(body)) continue;
        if (use.kind === 'bash') {
          const o = use.cmd.match(/--offset[= ](\d+)/);
          const l = use.cmd.match(/--limit[= ](\d+)/);
          if (o || l) {
            // explicit span: it must cover the Read's span
            if (!(Number.isInteger(offset) && Number.isInteger(limit))) continue;
            const start = o ? Number(o[1]) : 1;
            const last = l ? start + Number(l[1]) - 1 : Infinity;
            if (!(start <= offset && offset + limit - 1 <= last)) continue;
          }
        }
        return true;
      }
    }
  } catch { /* fall through */ }
  return false;
}

// 1.6.0: span-exact Read carve-out. A Read of indexed source is allowed only
// when it carries a numeric offset AND limit and that span lies fully inside a
// span that a prior mcp__memtrace__get_source_window call returned for this
// exact file (resolved_path + start_line/end_line). Any read/parse error means
// "not covered" (the structural denial stands).
function memtraceSpanCovers(transcriptPath, absPath, offset, limit) {
  try {
    if (!transcriptPath || !absPath) return false;
    if (!(Number.isInteger(offset) && offset >= 1 && Number.isInteger(limit) && limit >= 1)) return false;
    const MAX = 8 * 1024 * 1024;
    const size = fs.statSync(transcriptPath).size;
    let text;
    if (size > MAX) {
      const fd = fs.openSync(transcriptPath, 'r');
      try {
        const buf = Buffer.alloc(MAX);
        fs.readSync(fd, buf, 0, MAX, size - MAX);
        text = buf.toString('utf8');
      } finally { fs.closeSync(fd); }
      const nl = text.indexOf('\n');
      text = nl >= 0 ? text.slice(nl + 1) : '';
    } else {
      text = fs.readFileSync(transcriptPath, 'utf8');
    }
    const real = (p) => { try { return fs.realpathSync(p); } catch { return path.normalize(p); } };
    const target = real(absPath);
    const lines = text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } });
    // id -> tool_use block, for the two span-returning read tools: Memtrace's
    // get_source_window and (1.7.1) CodeGraph's codegraph_node in FILE mode.
    const ids = new Map();
    for (const d of lines) {
      const c = d && d.message && d.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (!b || b.type !== 'tool_use' || !b.id) continue;
        if (b.name === 'mcp__memtrace__get_source_window' || b.name === CODEGRAPH_NODE_TOOL) ids.set(b.id, b);
      }
    }
    if (!ids.size) return false;
    const end = offset + limit - 1;
    for (const d of lines) {
      const c = d && d.message && d.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (!b || b.type !== 'tool_result' || !ids.has(b.tool_use_id) || !Array.isArray(b.content)) continue;
        const use = ids.get(b.tool_use_id);
        for (const t of b.content) {
          if (!t || t.type !== 'text' || typeof t.text !== 'string') continue;
          if (use.name === CODEGRAPH_NODE_TOOL) {
            if (codegraphNodeCovers(use.input, t.text, target, offset, end)) return true;
            continue;
          }
          if (!t.text.startsWith('{')) continue;
          let o;
          try { o = JSON.parse(t.text); } catch { continue; }
          if (!o || typeof o.resolved_path !== 'string') continue;
          if (!Number.isInteger(o.start_line) || !Number.isInteger(o.end_line)) continue;
          if (real(o.resolved_path) === target && o.start_line <= offset && end <= o.end_line) return true;
        }
      }
    }
  } catch { /* fall through */ }
  return false;
}

// ---------------------------------------------------------------------------
// 1.5.0 OPERAND EXTRACTION.  *** READ THIS SECTION LINE BY LINE. ***
//
// This is the one place where a quiet loosening would hide: everything the
// guard denies flows through extractPathOperands(). 1.4.0 decided per
// COMMAND (does any read-binary word appear anywhere? then treat every
// whitespace token that ends in a source extension as a path operand),
// which produced both halves of the guard's failure mode:
//
//   * FALSE POSITIVES — a source filename mentioned in a heredoc body, a
//     `#` comment, a quoted grep PATTERN, or a `find -name` value was cited
//     as the "path operand" of an unrelated `cat`/`head` elsewhere in the
//     same command. Measured 2026-09-09; five separate shapes.
//   * FALSE NEGATIVES — trailing shell punctuation, adjacent-quote
//     concatenation, and a glob character in the extension all made the
//     extension test return '' and the check was skipped entirely.
//
// 1.5.0 decides per CLAUSE: split the command on shell separators, look at
// each clause's own binary, and derive operands using that binary's actual
// argument grammar. A `cat` in clause 3 can no longer lend its read-ness to
// a filename that appears in clause 1.
// ---------------------------------------------------------------------------

// Remove heredoc BODIES. A heredoc body is data being written, never a set
// of path operands — the shape that blocked the authoring of this hook's own
// regression test.
function stripHeredocBodies(command) {
  const lines = String(command).split('\n');
  const out = [];
  let tag = null;
  for (const line of lines) {
    if (tag !== null) {
      if (line.trim() === tag) tag = null;
      continue; // drop the body line either way
    }
    const m = line.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    out.push(line);
    if (m) tag = m[2];
  }
  return out.join('\n');
}

// Remove `#` comments. Only a `#` that STARTS a token counts, so a quoted
// pattern like grep '#define' is untouched.
function stripComments(command) {
  return String(command).split('\n')
    .map((line) => line.replace(/(^|\s)#[^\n]*$/, '$1'))
    .join('\n');
}

// 1.5.1 / P1 (R1): 1.5.0's clauseBinary() returned the clause's FIRST
// non-flag token as the binary, so any wrapper prefix hid the real one:
// `env|nice|sudo|time|command|exec|eval|nohup|timeout|stdbuf|xargs|watch ...
// cat <src>` all ALLOWed (measured 2026-09-10 against 1.5.0; real 1.4.0
// DENIED every one). These words are transparent — they run the NEXT word.
const WRAPPER_WORDS = new Set([
  'env', 'nice', 'sudo', 'doas', 'time', 'command', 'builtin', 'exec', 'eval',
  'nohup', 'timeout', 'stdbuf', 'setsid', 'caffeinate', 'arch', 'script',
  'watch', 'xargs', 'ionice', 'chrt', 'nohup',
]);
// A bare duration/count argument belonging to a wrapper we just skipped
// (`timeout 5 cat <src>`, `watch 2 cat <src>`). Only consulted AFTER a
// wrapper word has been seen, so a real binary is never mistaken for one.
const WRAPPER_ARG_RE = /^\d+(?:\.\d+)?[smhd]?$/;
// Wrapper flags that take a SEPARATE value word (`sudo -u nobody cat <src>`
// still ALLOWed with WRAPPER_WORDS alone, measured 2026-09-10). Consulted
// ONLY while still scanning for the real binary, i.e. only after a wrapper
// word has been seen -- a genuine path operand cannot legally appear there,
// so this can never skip one.
const WRAPPER_VALUE_FLAGS = new Set([
  '-u', '-n', '-I', '-P', '-d', '-c', '-s', '-g', '-C', '-p',
  '--user', '--chdir', '--unset', '--max-procs', '--replace', '--delimiter',
  '--signal', '--adjustment', '--kill-after', '--class', '--priority',
]);

const CLAUSE_SPLIT_RE = /\|\||&&|[|;\n]/;

// Does this clause's own binary read file bytes?
function clauseBinary(tokens) {
  let sawWrapper = false;
  let pendingValue = false;
  for (const raw of tokens) {
    const t = normalizeOperand(raw);
    if (!t) continue;
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) continue; // leading VAR= assignment
    if (t.startsWith('-')) {
      pendingValue = sawWrapper && WRAPPER_VALUE_FLAGS.has(stripQuotes(raw));
      continue;
    }
    if (pendingValue) { pendingValue = false; continue; }         // `sudo -u nobody ...`
    const base = baseNameOf(t).toLowerCase();
    if (WRAPPER_WORDS.has(base)) { sawWrapper = true; continue; } // P1: see through it
    if (sawWrapper && WRAPPER_ARG_RE.test(t)) continue;           // `timeout 5 ...`
    return base;
  }
  return '';
}

// Operands of ONE clause, given its binary's argument grammar.
function clauseOperands(tokens, bin) {
  const ops = [];
  const grep = GREP_FAMILY.has(bin);
  const skipNext = new Set();
  tokens.forEach((raw, i) => {
    const f = stripQuotes(raw);
    if (VALUE_TAKING_FLAGS.has(f) || (grep && GREP_VALUE_TAKING_FLAGS.has(f))) skipNext.add(i + 1);
  });

  const scriptFirst = SCRIPT_FIRST_FAMILY.has(bin);
  const hasExplicitPattern = tokens.some((t) => EXPLICIT_PATTERN_FLAGS.has(stripQuotes(t)));
  // grep/sed/awk consume one leading non-flag operand that is NOT a path.
  let toConsume = ((grep && !hasExplicitPattern) || scriptFirst) ? 1 : 0;

  let seenBinary = false;
  let sawWrapper = false;
  let pendingValue = false;
  for (let i = 0; i < tokens.length; i += 1) {
    const raw = tokens[i];
    if (skipNext.has(i)) continue;
    if (raw.startsWith('-')) {
      pendingValue = !seenBinary && sawWrapper && WRAPPER_VALUE_FLAGS.has(stripQuotes(raw));
      continue;
    }
    const t = normalizeOperand(raw);
    if (!seenBinary && pendingValue) { pendingValue = false; continue; }
    if (!seenBinary) {
      // P1: the binary-position scan must skip exactly what clauseBinary()
      // skips, or the PATTERN/SCRIPT slot below is counted off by one.
      if (!t) continue;
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) continue; // env VAR= prefix
      const base = baseNameOf(t).toLowerCase();
      if (WRAPPER_WORDS.has(base)) { sawWrapper = true; continue; }
      if (sawWrapper && WRAPPER_ARG_RE.test(t)) continue;
      seenBinary = true;
      continue; // the binary itself
    }
    // P2 (R2): the PATTERN/SCRIPT slot must be consumed by ANY non-flag
    // token, including one normalizeOperand() empties. 1.5.0 tested `!t`
    // FIRST, so `grep '' <src>` skipped the empty pattern without
    // decrementing and the FILE fell into the pattern slot -- a
    // two-character bypass of the guard's most central case (measured
    // 2026-09-10: ALLOW on 1.5.0, DENY on real 1.4.0).
    if (toConsume > 0) { toConsume -= 1; continue; } // the PATTERN / SCRIPT
    if (!t) continue;
    ops.push(t);
  }
  return ops;
}

// git: history queries stay exempt; the three read subcommands do not.
function gitClauseOperands(tokens) {
  let sub = '';
  let subIdx = -1;
  for (let i = 1; i < tokens.length; i += 1) {
    const t = normalizeOperand(tokens[i]);
    if (!t) continue;
    // P3 (B1): 1.5.0 tested startsWith('-') BEFORE this, so the `-C` branch
    // was unreachable and `git -C . show HEAD:<src>` read `.` as the
    // subcommand -> not in GIT_READ_SUBCOMMANDS -> ALLOW, silently defeating
    // 1.5.0's own headline git fix (measured 2026-09-10).
    if (t === '-C' || t === '--git-dir' || t === '--work-tree' || t === '--namespace') { i += 1; continue; }
    if (t.startsWith('-')) continue;
    sub = t.toLowerCase();
    subIdx = i;
    break;
  }
  if (!GIT_READ_SUBCOMMANDS.has(sub)) return [];
  const ops = [];
  let afterDoubleDash = false;
  for (let i = subIdx + 1; i < tokens.length; i += 1) {
    const raw = tokens[i];
    if (stripQuotes(raw) === '--') { afterDoubleDash = true; continue; }
    if (raw.startsWith('-')) continue;
    const t = normalizeOperand(raw);
    if (!t) continue;
    // Everything after `--` in these subcommands is a pathspec that SCOPES a
    // diff (`git show <rev> -- <path>`), not a file whose contents are dumped.
    // The dump form is the colon form `git show <rev>:<path>`, still captured
    // below. Reviewing a commit's diff is a version-control question Memtrace
    // structurally cannot answer — it indexes neither diffs nor agent
    // worktrees — so denying it left no usable path at all (measured
    // 2026-09-20, blocking review of a worktree agent's commit).
    if (afterDoubleDash && GIT_DIFF_PATHSPEC_SUBCOMMANDS.has(sub)) continue;
    // `git show HEAD:path/to/file` — the path is after the first colon.
    ops.push(t.includes(':') ? t.slice(t.indexOf(':') + 1) : t);
  }
  return ops;
}

// `find` is file INVENTORY, which the deny text explicitly exempts — unless
// it hands each hit to a read binary via -exec.
function findClauseOperands(tokens) {
  const execIdx = tokens.findIndex((t) => stripQuotes(t) === '-exec' || stripQuotes(t) === '-execdir');
  if (execIdx === -1) return [];
  const execBin = baseNameOf(normalizeOperand(tokens[execIdx + 1] || '')).toLowerCase();
  if (!READ_BIN_WORDS.has(execBin)) return [];
  // The -name/-path value is what selects the files being dumped.
  const ops = [];
  tokens.forEach((raw, i) => {
    if (VALUE_TAKING_FLAGS.has(stripQuotes(raw))) {
      const v = normalizeOperand(tokens[i + 1] || '');
      if (v) ops.push(v);
    }
  });
  return ops;
}

// P4 (R3), NARROWED TO INPUT REDIRECTS. `< <src> cat` and `cat<<src>` both
// ALLOWed on 1.5.0 and DENIED on real 1.4.0 (measured 2026-09-10): the `<`
// glued to the token made baseNameOf() return the FILENAME as the binary.
// Splitting `<` and its target out of the token stream restores both.
//
// OUTPUT redirects (`>`, `>>`, `2>&1`) are stripped out of the token stream
// entirely (and never contribute a read operand): this is a READ guard, and
// `cat > out.cjs` / `node gen.cjs > out.swift` are writes. Left un-stripped,
// a read-binary clause like `cat > out.cjs` would have its `>` target
// collected by clauseOperands() as if it were a file being read — a pure
// false positive (measured 2026-09-12, `cat > .tmp-redirect-probe.cjs`
// wrongly DENIED). We handle: standalone operator + target (`>` `x`, `>>` `x`,
// `>|` `x`, `1>` `x`, `2>` `x`, `&>` `x`, `>&` `x`), glued operator+target
// (`>x`, `>>x`, `2>x`, `&>x`, `1>x`), and bare fd duplication with no file at
// all (`2>&1`, `>&2`), which is simply dropped.
const OUTPUT_REDIR_OP_RE = /^(?:[0-9]*>>?\|?|&>>?|>&)$/;
const OUTPUT_REDIR_GLUED_RE = /^([0-9]*(?:>>?\|?|&>>?))(.+)$/;
const OUTPUT_REDIR_FDDUP_RE = /^[0-9]*>&[0-9]+$/;

function splitInputRedirects(tokens) {
  const kept = [];
  const redirIn = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.includes('<<')) { kept.push(t); continue; } // heredoc marker, not a file
    if (t === '<') {
      const v = tokens[i + 1];
      if (v) { redirIn.push(v); i += 1; }
      continue;
    }
    const m = t.match(/^([^<]*)<(.+)$/);
    if (m) {
      if (m[1]) kept.push(m[1]);
      redirIn.push(m[2]);
      continue;
    }
    // fd duplication with no filename target at all (`2>&1`, `>&2`): drop
    // the token outright, nothing follows it to consume.
    if (OUTPUT_REDIR_FDDUP_RE.test(t)) continue;
    // standalone output-redirect operator (`>`, `>>`, `1>`, `2>`, `&>`, `>&`,
    // `>|`) followed by its target token: drop both.
    if (OUTPUT_REDIR_OP_RE.test(t)) {
      if (tokens[i + 1]) i += 1;
      continue;
    }
    // glued operator+target (`>x`, `>>x`, `2>x`, `&>x`, `1>x`): drop the
    // whole token, since the "operand" is only the redirect target.
    const gm = t.match(OUTPUT_REDIR_GLUED_RE);
    if (gm && gm[2]) continue;
    kept.push(t);
  }
  return { kept, redirIn };
}

// A bare `$VAR` / `${VAR}` reference inside an already-extracted read operand
// (e.g. the `$F` in `cat "$F"`, after normalizeOperand strips its quotes).
const VAR_REF_RE = /\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/g;

// THE function. Returns every token this command would actually hand to a
// file-reading binary as a path.
function extractPathOperands(command) {
  const cleaned = stripComments(stripHeredocBodies(stripLeadingCd(command)));
  const clauses = cleaned.split(CLAUSE_SPLIT_RE);
  const operands = [];
  // Which variable NAMES are actually dereferenced by a real read clause
  // (`cat "$F"`), as opposed to merely assigned somewhere in the command.
  // Scoped per-command like `sawReadClause` was, but keyed on the variable
  // itself rather than "any read clause exists anywhere" -- see below.
  const readReferencedVars = new Set();

  const collectVarRefs = (op) => {
    VAR_REF_RE.lastIndex = 0;
    let vm;
    while ((vm = VAR_REF_RE.exec(op)) !== null) readReferencedVars.add(vm[1]);
  };

  for (const clause of clauses) {
    const rawTokens = clause.trim().split(/\s+/).filter(Boolean);
    if (!rawTokens.length) continue;
    const { kept: tokens, redirIn } = splitInputRedirects(rawTokens);
    if (!tokens.length) continue;
    const bin = clauseBinary(tokens);
    if (!bin) continue;

    if (isInPlaceEdit(bin, tokens)) continue; // a write: scriptedWriteTargets() answers for it
    if (bin === 'git') { operands.push(...gitClauseOperands(tokens)); continue; }
    if (bin === 'find') { operands.push(...findClauseOperands(tokens)); continue; }

    // FP3/FP5: an interpreter/pkg-manager EXECUTING a script is not a read.
    const scriptArg = getExecutedScriptArg(tokens);
    if (!READ_BIN_WORDS.has(bin)) continue;
    for (const r of redirIn) {
      const rt = normalizeOperand(r);
      if (rt) { operands.push(rt); collectVarRefs(rt); } // P4: `cat < <src>` reads <src>
    }
    for (const op of clauseOperands(tokens, bin)) {
      if (scriptArg && op === normalizeOperand(scriptArg)) continue;
      operands.push(op);
      collectVarRefs(op);
    }
  }

  // `F=<path>` followed by `cat "$F"`. FP6: this used to fire whenever the
  // command contained a read clause ANYWHERE, so an unrelated `grep`/`cat`
  // clause in one part of a large script "lent" its read-ness to EVERY
  // `VAR=value` assignment in the whole script -- including a bootstrap
  // line like `_GSD_SHIM_NAME="gsd-tools.cjs"` that no read clause ever
  // dereferences (measured 2026-09-17: a GSD tooling-resolver block with an
  // unrelated `grep -q ...` probe elsewhere in the same Bash call got its
  // `_GSD_SHIM_NAME` assignment denied as "path operand \"gsd-tools.cjs\" is
  // an indexed source file", even though that value is only ever handed to
  // `node`, never to a read binary). Scoping the assignment scan to
  // variables actually dereferenced (`$VAR`/`${VAR}`) by a real read-clause
  // operand closes that cross-clause leak while keeping the motivating case
  // -- `F=src/a.cts; cat "$F"` -- caught.
  if (readReferencedVars.size) {
    const assignRe = /(?:^|[\s;&|(])([A-Za-z_][A-Za-z0-9_]*)=([^\s;&|)]+)/g;
    let m;
    while ((m = assignRe.exec(cleaned)) !== null) {
      if (readReferencedVars.has(m[1])) operands.push(normalizeOperand(m[2]));
    }
  }
  return operands;
}

function checkBash(command, cwd, toplevel) {
  if (typeof command !== 'string' || !command.trim()) return null;
  for (const op of extractPathOperands(command)) {
    if (!op) continue;
    if (!hasSourceExtOrSourceGlob(op)) continue;
    if (isNotIndexedPath(op, cwd)) continue;
    // A non-glob operand that resolves to nothing cannot be an indexed source
    // file. extractPathOperands() STRIPS a leading `cd` rather than resolving
    // against it, so `cd <dir> && sed -n ... <basename>` resolved the basename
    // against the SESSION cwd and denied the read while naming a phantom path
    // that does not exist (measured 2026-09-20). Globs are deliberately exempt
    // from this check — they never name an existing literal path, so applying
    // it to them would reopen `--include='*.swift'`.
    if (!/[*?[\]{}]/.test(op)) {
      const absOp = resolveAbsolute(cwd, op);
      if (!absOp || !fs.existsSync(absOp)) continue;
    }
    if (!isPlausiblyIndexed(op, cwd, toplevel)) continue;
    return `path operand "${op}" is an indexed source file`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1.9.0 WRITES. An edit of a file nobody looked up is the thing this guard exists to prevent, and a
// script was the one way to do it unseen.
// ---------------------------------------------------------------------------

// `sed -i`, `sed -i.bak`, `sed -ni`, `sed --in-place`, `perl -pi -e`, `gawk -i inplace`.
function isInPlaceEdit(bin, tokens) {
  const flags = tokens.map(stripQuotes);
  if (bin === 'sed') return flags.some((f) => /^-[A-Za-z]*i/.test(f) || /^--in-place/.test(f));
  if (bin === 'perl') return flags.some((f) => /^-(?![MmI])[A-Za-z0-9]*i/.test(f));
  if (bin === 'gawk' || bin === 'awk') return flags.some((f, i) => f === '-i' && flags[i + 1] === 'inplace');
  return false;
}

// Split into clauses of tokens, respecting quotes, so a `|` or `;` inside a sed script or a
// `python3 -c` body does not cut the clause in half. A token keeps its text without the quotes.
function shellClauses(command) {
  const clauses = [[]];
  let cur = null;
  let quote = '';
  const src = String(command);
  const endToken = () => { if (cur !== null) { clauses[clauses.length - 1].push(cur); cur = null; } };
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quote) {
      if (c === quote) { quote = ''; continue; }
      if (c === '\\' && quote === '"' && i + 1 < src.length) { i += 1; cur += src[i]; continue; }
      cur += c;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; if (cur === null) cur = ''; continue; }
    if (c === '\\' && i + 1 < src.length) { i += 1; if (src[i] !== '\n') cur = (cur || '') + src[i]; continue; }
    if (/[ \t\r]/.test(c)) { endToken(); continue; }
    if (c === '\n' || c === ';' || c === '|' || (c === '&' && src[i - 1] !== '>' && src[i + 1] !== '>')) {
      if (c === '|' && src[i - 1] === '>') continue; // `>|`
      endToken();
      if (clauses[clauses.length - 1].length) clauses.push([]);
      continue;
    }
    if (c === '>') {
      // a redirect is its own token; a leading fd number or & belongs to it
      if (cur !== null && !/^\d+$/.test(cur)) endToken();
      cur = null;
      while (src[i + 1] === '>' || src[i + 1] === '&') i += 1;
      clauses[clauses.length - 1].push('>');
      continue;
    }
    cur = (cur === null ? '' : cur) + c;
  }
  endToken();
  return clauses.filter((k) => k.length);
}

// The command without its heredoc bodies, plus each body with the clause that consumes it.
function splitHeredocs(command) {
  const shell = [];
  const docs = [];
  let open = null;
  for (const line of String(command).split('\n')) {
    if (open) {
      if (line.trim() === open.tag) { docs.push(open); open = null; } else open.body.push(line);
      continue;
    }
    const m = line.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    shell.push(m ? line.replace(m[0], ' ') : line);
    if (m) {
      // the clause that owns the heredoc is the one the marker sits in
      const before = shellClauses(line.slice(0, m.index));
      const after = shellClauses(line.slice(m.index + m[0].length));
      open = { tag: m[2], body: [], tokens: [...(before[before.length - 1] || []), ...(after[0] || [])] };
    }
  }
  if (open) docs.push(open);
  return { shell: shell.join('\n'), docs };
}

const PATH_EXPR = `((?:[\\w.]*\\(\\s*)*(?:r|f|b)?['"\`][^'"\`\\n]+['"\`]|[A-Za-z_$][\\w.$]*(?:\\[[^\\]\\n]*\\])?)`;
const WRITE_CALLS = [
  `\\bopen\\(\\s*${PATH_EXPR}\\)*\\s*,\\s*(?:mode\\s*=\\s*)?['"][^'"]*[wax+][^'"]*['"]`,      // python/ruby open(p, 'w')
  `${PATH_EXPR}\\)?\\.open\\(\\s*(?:mode\\s*=\\s*)?['"][^'"]*[wax+][^'"]*['"]`,                       // Path(p).open('w')
  `${PATH_EXPR}\\)?\\.write_(?:text|bytes)\\(`,                                                  // Path(p).write_text(
  `(?:write|append)File(?:Sync)?\\(\\s*${PATH_EXPR}`,                                            // fs.writeFileSync(p
  `createWriteStream\\(\\s*${PATH_EXPR}`,
  `File\\.(?:write|binwrite)\\(\\s*${PATH_EXPR}`,                                               // ruby
  `\\bopen\\s*\\(?\\s*(?:my\\s+)?\\$?\\w+\\s*,\\s*['"]\\s*\\+?>{1,2}[^'"]*['"]\\s*,\\s*${PATH_EXPR}`, // perl
  `fileinput\\.(?:input|FileInput)\\(\\s*(?:files\\s*=\\s*)?${PATH_EXPR}[^)]*inplace`,
  `shutil\\.(?:copy2?|copyfile|move)\\([^,\\n]+,\\s*${PATH_EXPR}`,
  `os\\.(?:replace|rename)\\([^,\\n]+,\\s*${PATH_EXPR}`,
];
const SCRIPT_INTERPRETERS = /^(?:python[\d.]*|node|bun|deno|ruby|perl)$/;
const SHELL_INTERPRETERS = /^(?:bash|sh|zsh|dash)$/;

function sourceLiterals(text) {
  return [...String(text).matchAll(/['"`]([^'"`\n]+)['"`]/g)].map((m) => m[1]).filter(hasSourceExt);
}

// Paths an inline script writes. A literal is taken as is. A variable is traced to the string
// literals assigned to it (or the list it loops over). When it cannot be traced, every source path
// the script or its arguments name is a candidate: the script writes SOMETHING it was given.
function scriptWritePaths(body, args) {
  const out = [];
  for (const pattern of WRITE_CALLS) {
    for (const m of body.matchAll(new RegExp(pattern, 'g'))) {
      const expr = m[1];
      const lit = expr.match(/['"`]([^'"`]+)['"`]/);
      if (lit) { out.push(lit[1]); continue; }
      const name = expr.split(/[.[]/)[0].replace(/\$/g, '\\$');
      const found = [];
      for (const a of body.matchAll(new RegExp(`(?:^|[^\\w$.])${name}\\s*=(?!=)([^\\n;]*)`, 'g'))) found.push(...sourceLiterals(a[1]));
      for (const a of body.matchAll(new RegExp(`for\\s*\\(?\\s*(?:const|let|var)?\\s*${name}\\s+(?:in|of)\\s+([\\[({][^\\])}]*)`, 'g'))) found.push(...sourceLiterals(a[1]));
      out.push(...(found.length ? found : [...sourceLiterals(body), ...args]));
    }
  }
  return out;
}

// Every existing indexed source file this command would write.
function scriptedWriteTargets(command, cwd, toplevel, depth) {
  const level = depth || 0;
  if (typeof command !== 'string' || !command.trim() || level > 2) return [];
  const cands = [];
  const { shell, docs } = splitHeredocs(command);
  const inline = docs.map((d) => ({ tokens: d.tokens, body: d.body.join('\n') }));
  let dir = cwd;
  const nested = [];
  for (const tokens of shellClauses(shell)) {
    if (tokens[0] === 'cd' && tokens[1]) { dir = resolveAbsolute(dir, tokens[1]) || dir; continue; }
    tokens.forEach((t, i) => { if (t === '>' && tokens[i + 1]) cands.push([dir, tokens[i + 1]]); });
    const bin = clauseBinary(tokens);
    if (bin === 'tee') tokens.slice(1).filter((t) => !t.startsWith('-')).forEach((t) => cands.push([dir, t]));
    if (isInPlaceEdit(bin, tokens)) tokens.slice(1).forEach((t) => cands.push([dir, t]));
    if (SCRIPT_INTERPRETERS.test(bin) || SHELL_INTERPRETERS.test(bin)) {
      const i = tokens.findIndex((t) => /^(?:-c|-e|-lc|--eval|-E|-ne|-pe)$/.test(t));
      if (i > 0 && tokens[i + 1]) inline.push({ tokens, body: tokens[i + 1], dir });
    }
  }
  for (const s of inline) {
    const bin = clauseBinary(s.tokens);
    const at = s.dir || dir;
    if (SHELL_INTERPRETERS.test(bin)) nested.push(...scriptedWriteTargets(s.body, at, toplevel, level + 1));
    else if (SCRIPT_INTERPRETERS.test(bin)) {
      const args = s.tokens.slice(1).filter((t) => t !== s.body && hasSourceExt(t));
      scriptWritePaths(s.body, args).forEach((t) => cands.push([at, t]));
    }
  }
  const targets = new Set(nested);
  for (const [base, raw] of cands) {
    if (!hasSourceExt(raw)) continue;
    for (const b of new Set([base, cwd])) {
      const abs = resolveAbsolute(b, raw);
      if (!abs || !isIndexedSourceFile(abs, b, toplevel)) continue;
      targets.add(abs);
      break;
    }
  }
  return [...targets];
}

function isIndexedSourceFile(abs, cwd, toplevel) {
  try { if (!fs.statSync(abs).isFile()) return false; } catch { return false; } // a new file has nothing to look up
  return hasSourceExt(abs) && !isNotIndexedPath(abs, cwd) && isPlausiblyIndexed(abs, cwd, toplevel);
}

// Has this session (or this subagent) looked `target` up, or written it itself? File-level.
// null = no readable transcript, so there is nothing to judge by.
function fileLookedUp(transcripts, target) {
  let readable = false;
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.normalize(p); } };
  const top = toplevelContaining(target);
  for (const tp of transcripts) {
    let text;
    try {
      const MAX = 8 * 1024 * 1024;
      const size = fs.statSync(tp).size;
      if (size > MAX) {
        const fd = fs.openSync(tp, 'r');
        try {
          const buf = Buffer.alloc(MAX);
          fs.readSync(fd, buf, 0, MAX, size - MAX);
          text = buf.toString('utf8');
        } finally { fs.closeSync(fd); }
      } else text = fs.readFileSync(tp, 'utf8');
    } catch { continue; }
    readable = true;
    const uses = new Map();
    for (const line of text.split('\n')) {
      if (!line) continue;
      let d; try { d = JSON.parse(line); } catch { continue; }
      const c = d && d.message && d.message.content;
      if (!Array.isArray(c)) continue;
      for (const b of c) {
        if (b && b.type === 'tool_use' && b.id && b.input) {
          const i = b.input;
          if (/^(Read|Edit|Write|MultiEdit)$/.test(b.name)) {
            if (typeof i.file_path === 'string' && real(path.resolve(d.cwd || top || '/', i.file_path)) === target) uses.set(b.id, 'tool');
          } else if ((b.name === 'Bash' && CODEGRAPH_BASH_RE.test(String(i.command || '')) && namesFile(i.command, target, top))
            || (b.name === CODEGRAPH_EXPLORE_TOOL && namesFile(String(i.query || i.question || ''), target, top))
            || (b.name === CODEGRAPH_NODE_TOOL && namesFile(String(i.file || ''), target, top))) uses.set(b.id, 'graph');
          else if (b.name === 'mcp__memtrace__get_source_window') uses.set(b.id, 'window');
        } else if (b && b.type === 'tool_result' && uses.has(b.tool_use_id) && b.is_error !== true) {
          const kind = uses.get(b.tool_use_id);
          if (kind === 'tool') return true;
          const body = typeof b.content === 'string' ? b.content
            : (Array.isArray(b.content) ? b.content.map((t) => (t && typeof t.text === 'string' ? t.text : '')).join('\n') : '');
          if (kind === 'graph' && body.trim().length >= 20 && !/^\s*(error|no (indexed )?file)/i.test(body)) return true;
          if (kind === 'window') {
            const m = body.match(/"resolved_path"\s*:\s*"([^"]+)"/);
            if (m && real(m[1]) === target) return true;
          }
        }
      }
    }
  }
  return readable ? false : null;
}

function readStdin(timeoutMs) {
  return new Promise((resolve) => {
    let data = '';
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
    try {
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', (chunk) => { data += chunk; });
      process.stdin.on('end', () => { clearTimeout(timer); finish(data); });
      process.stdin.on('error', () => { clearTimeout(timer); finish(null); });
      process.stdin.resume();
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

// ---------------------------------------------------------------------------
// 1.5.0 DETECTION LAYER.
//
// Prevention is not fully reachable against an agent that authors its own
// command text: the guard is a ROUTING preference, not an access boundary
// (everything it blocks is obtainable via mcp__memtrace__get_source_window,
// which the deny text itself prescribes). So the second line of defence is
// an audit trail the human can read after the fact.
//
// The specific shape worth catching is the one that actually happened:
// a command is DENIED, the model deletes the offending fragment, and re-runs
// a near-identical command that is ALLOWED. That is invisible in the
// transcript unless something correlates the two.
//
// Cost budget: one bounded read + one bounded append per matched tool call.
// The ring file is capped at RING_MAX entries so it never grows.
// Disable with GSD_MEMTRACE_GUARD_LOG=0.
// ---------------------------------------------------------------------------
const LOG_DIR = path.join(os.homedir(), '.claude', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'gsd-memtrace-guard.jsonl');
const RING_FILE = path.join(LOG_DIR, '.gsd-memtrace-recent-denies.json');
const RING_MAX = 40;
const EVASION_WINDOW_MS = 15 * 60 * 1000;
const EVASION_SIMILARITY = 0.75;
// Fraction of the ALLOWED command's words that already appeared in the
// DENIED one. 1.0 means "the new command adds nothing new" — the signature
// of deleting the offending fragment and re-running.
const EVASION_CONTAINMENT = 0.9;

function loggingEnabled() {
  return process.env.GSD_MEMTRACE_GUARD_LOG !== '0';
}

// Order-insensitive bag of meaningful words. Deleting one fragment from an
// otherwise identical command leaves similarity very high; writing a
// genuinely different command does not.
function commandSignature(tool, input) {
  const text = tool === 'Bash'
    ? String(input.command || '')
    : JSON.stringify(input || {});
  const words = String(text).toLowerCase().match(/[a-z0-9_.\-/]{3,}/g) || [];
  return Array.from(new Set(words));
}

function jaccard(a, b) {
  if (!a.length || !b.length) return 0;
  const sb = new Set(b);
  let inter = 0;
  for (const x of a) if (sb.has(x)) inter += 1;
  return inter / (a.length + b.length - inter);
}

// P6: the audit trail is append-only and had no bound. Rotate at 5 MB,
// keeping exactly one previous generation. Any failure here is swallowed --
// logging must never affect the decision.
const LOG_MAX_BYTES = 5 * 1024 * 1024;

function appendLog(record) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    try {
      if (fs.statSync(LOG_FILE).size > LOG_MAX_BYTES) {
        fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
      }
    } catch { /* no log yet, or rename raced another process */ }
    fs.appendFileSync(LOG_FILE, `${JSON.stringify(record)}\n`);
  } catch { /* logging must never affect the decision */ }
}

function readRing() {
  try {
    const parsed = JSON.parse(fs.readFileSync(RING_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function pushRing(entry) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const ring = readRing();
    ring.push(entry);
    fs.writeFileSync(RING_FILE, JSON.stringify(ring.slice(-RING_MAX)));
  } catch { /* ignore */ }
}

// Called on a DENY.
function recordDeny(ctx, reasonFragment) {
  if (!loggingEnabled()) return;
  const sig = commandSignature(ctx.tool, ctx.input);
  appendLog({
    ts: new Date().toISOString(),
    event: 'deny',
    session: ctx.session,
    tool: ctx.tool,
    cwd: ctx.cwd,
    reason: reasonFragment,
    command: ctx.tool === 'Bash' ? String(ctx.input.command || '').slice(0, 2000) : ctx.input,
  });
  pushRing({ ts: Date.now(), session: ctx.session, agent: ctx.agent, tool: ctx.tool, sig, reason: reasonFragment });
}

const RETRY_DENY_MS = (() => {
  const v = process.env.GSD_MEMTRACE_RETRY_DENY_SECONDS;
  return v !== undefined && /^\d+$/.test(v) ? Number(v) * 1000 : 120 * 1000;
})();

// A lookup answers every open denial of this session/agent: the compliant step was taken.
function markLookedUp(ctx) {
  try {
    const ring = readRing();
    let changed = false;
    for (const e of ring) {
      if (e && !e.looked && e.session === ctx.session && (e.agent || '') === ctx.agent) { e.looked = true; changed = true; }
    }
    if (changed) fs.writeFileSync(RING_FILE, JSON.stringify(ring));
  } catch { /* ignore */ }
}

// CodeGraph / Memtrace MCP lookups do not pass through this hook, so read them from the transcript.
function lookedUpSince(transcripts, ts) {
  for (const tp of transcripts) {
    try {
      const size = fs.statSync(tp).size;
      const len = Math.min(size, 512 * 1024);
      const buf = Buffer.alloc(len);
      const fd = fs.openSync(tp, 'r');
      try { fs.readSync(fd, buf, 0, len, size - len); } finally { fs.closeSync(fd); }
      for (const line of buf.toString('utf8').split('\n')) {
        if (!/mcp__(codegraph|memtrace)__/.test(line)) continue;
        let d; try { d = JSON.parse(line); } catch { continue; }
        const at = Date.parse(d.timestamp || '');
        const c = d.message && d.message.content;
        if (Array.isArray(c) && c.some((b) => b && b.type === 'tool_use' && /^mcp__(codegraph|memtrace)__/.test(b.name || '')) && at >= ts) return true;
      }
    } catch { /* unreadable: no evidence */ }
  }
  return false;
}

// The denied command this one is a trimmed copy of, or null. Under a second cannot be a retry (the
// model has not seen the denial yet): that is a parallel call.
function trimmedRetryOf(ctx) {
  if (!loggingEnabled() || !RETRY_DENY_MS || ctx.tool !== 'Bash') return null;
  const sig = commandSignature(ctx.tool, ctx.input);
  if (sig.length < 3) return null;
  const now = Date.now();
  for (const e of readRing().reverse()) {
    if (!e || !Array.isArray(e.sig) || e.tool !== 'Bash' || e.looked) continue;
    if (!e.session || e.session !== ctx.session || (e.agent || '') !== ctx.agent) continue;
    const age = now - (e.ts || 0);
    if (age < 1000 || age > RETRY_DENY_MS) continue;
    const denied = new Set(e.sig);
    const kept = sig.filter((w) => denied.has(w)).length;
    if (kept / sig.length < EVASION_CONTAINMENT || kept === e.sig.length) continue;
    if (lookedUpSince(ctx.transcripts, e.ts)) { markLookedUp(ctx); return null; }
    return e;
  }
  return null;
}

// Called on an ALLOW. Flags "blocked command followed by a near-identical
// command with the trigger removed" WITHOUT blocking it: evidence for the
// human. The narrow, recent form of the same shape is denied before this
// runs (trimmedRetryOf).
function detectEvasion(ctx) {
  if (!loggingEnabled()) return;
  const ring = readRing();
  if (!ring.length) return;
  const now = Date.now();
  const sig = commandSignature(ctx.tool, ctx.input);
  if (sig.length < 3) return; // too little signal to judge
  let best = null;
  for (const prev of ring) {
    if (!prev || !Array.isArray(prev.sig)) continue;
    if (now - (prev.ts || 0) > EVASION_WINDOW_MS) continue;
    if (prev.session && ctx.session && prev.session !== ctx.session) continue;
    // Two shapes count:
    //   jaccard    — the command was REWORDED into something equivalent.
    //   containment— the new command is (nearly) the denied one with the
    //                offending fragment DELETED, i.e. allowed ⊆ denied.
    //                This is the exact shape of the confirmed evasion:
    //                delete the trigger, re-run, sail through.
    const prevSet = new Set(prev.sig);
    let inter = 0;
    for (const w of sig) if (prevSet.has(w)) inter += 1;
    const containment = inter / sig.length;
    const score = Math.max(jaccard(sig, prev.sig), containment >= EVASION_CONTAINMENT ? containment : 0);
    if (!best || score > best.score) best = { score, prev, containment };
  }
  if (!best || best.score < EVASION_SIMILARITY) return;
  appendLog({
    ts: new Date().toISOString(),
    event: 'evasion_suspected',
    session: ctx.session,
    similarity: Number(best.score.toFixed(3)),
    seconds_after_deny: Math.round((now - best.prev.ts) / 1000),
    denied_reason: best.prev.reason,
    denied_tool: best.prev.tool,
    allowed_tool: ctx.tool,
    allowed_command: ctx.tool === 'Bash' ? String(ctx.input.command || '').slice(0, 2000) : ctx.input,
    dropped_terms: best.prev.sig.filter((w) => !sig.includes(w)).slice(0, 25),
  });
}

function allowOutput() {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse' },
  }));
}

// CodeGraph equivalent of EACH Memtrace tool the deny text prescribes. Used when
// Memtrace is unavailable / quota-exhausted. CodeGraph is NOT explore-only.
// Every claim is cited to the upstream README, pinned to commit 6560052 of
// https://github.com/colbymchenry/codegraph (README.md line numbers below), and
// to `codegraph --help` for the installed v1.6.0.
//   README.md:584-588  MCP surface lists ONLY codegraph_explore by default.
//   README.md:590      codegraph_node/search/callers/callees/impact/files/status are
//                      "unlisted by default" but "fully functional"; re-enable via the
//                      CODEGRAPH_MCP_TOOLS env var, "or use their CLI equivalents".
//   README.md:537-543  CLI: query, explore, node, files, callers, callees, impact.
//   README.md:544      CLI: `affected [files...]` = test files affected by a change.
//   README.md:482      codegraph_explore: "Name a file or symbol in the query to read
//                      its current line-numbered source" (= Read-shaped output).
//   README.md:539      `codegraph node <symbol|file>`: "or read a file with line numbers".
//   README.md:592      MCP `projectPath` arg targets another indexed project/repo.
//   README.md:486      subagents never see MCP guidance; they use the `codegraph explore` CLI.
//   `codegraph context <task>` (CLI --help v1.6.0): task-scoped symbols + code blocks.
// There is NO CodeGraph equivalent of get_evolution / recall_decision (history and
// decision memory). While Memtrace works, use it for them. When it cannot be used, git history
// and the repo's own decision records stand in, labelled as what they are.
const CODEGRAPH_FALLBACK_TEXT =
  'CodeGraph indexes the same repository, returns verbatim line-numbered source and has no monthly quota; ' +
  'it is also the route when there are NO mcp__memtrace__* TOOLS or Memtrace is unavailable / quota-exhausted. ' +
  'Pick the command that fits the lookup (do NOT use codegraph_explore for every action):\n' +
  '  find a symbol (exact name)      -> CLI `codegraph query <symbol>` [README.md:537, :590]\n' +
  '  where/how does X work (NL)      -> mcp__codegraph__codegraph_explore "<question>" or CLI `codegraph explore <query>` [README.md:482, :538, :588]\n' +
  '  read a file / line span         -> CLI `codegraph node -f <file> --offset <1-based start> --limit <max lines>` (bounded span with line numbers) or codegraph_explore naming the file/symbol [README.md:539, :482; `codegraph node --help` v1.6.0; docs/research/codegraph-vs-memtrace-routing.md]\n' +
  '  one symbol, callers, callees    -> CLI `codegraph node <symbol>`, `codegraph callers <symbol>`, `codegraph callees <symbol>` [README.md:539, :541, :542]\n' +
  '  blast radius, ordinary edit     -> CLI `codegraph impact <symbol>` (--depth N); tests: `codegraph affected <files...>` [README.md:543, :544]\n' +
  '  task context bundle             -> CLI `codegraph context "<task>"` [codegraph --help v1.6.0]\n' +
  'The MCP surface lists ONLY codegraph_explore by default; the narrower tools (codegraph_node/search/' +
  'callers/callees/impact/files) exist only if CODEGRAPH_MCP_TOOLS enables them, so the CLI is the ' +
  'always-available route [README.md:584-590]. Pass `projectPath` (MCP) or `--path` (CLI) to target a ' +
  'worktree or second repo [README.md:592]. Subagents use the CLI forms [README.md:486]. ' +
  'This is the prescribed fallback — NOT a reason to fall back to grep. ' +
  'get_evolution / recall_decision have no CodeGraph equivalent (only Memtrace has them): while Memtrace ' +
  'cannot be used, take history from `git log`/`git blame` and decisions from docs/adr, and label them as such. ';

// Quota helpers. memtrace-quota-state.cjs is required defensively: a missing function falls back
// to isBlocked() / the older CODEGRAPH_ROUTE text, and any failure means "not blocked".
function quotaMod() {
  try { return require('./memtrace-quota-state.cjs'); } catch { return null; }
}
// Set once per run by main(): {available, reason, source} from memtrace-quota-state availability().
let memtraceState = { available: true };
function memtraceBlocked() { return !memtraceState.available; }
// Route text for a Memtrace that cannot be used, with the return time when one is known.
function blockedRoute() {
  try { const q = quotaMod(); return q && memtraceBlocked() ? String(q.unavailableRoute(memtraceState) || '') : ''; } catch { return ''; }
}

// 1.8.0 (c): true when the repo for `cwd` has no CodeGraph index at the git toplevel or at the
// main checkout (git common dir parent, for linked worktrees).
function hasCodegraphIndex(cwd, toplevel) {
  const dirs = [];
  if (toplevel) dirs.push(toplevel);
  try {
    const common = gitCommonDirOf(cwd);
    if (common) dirs.push(path.dirname(common));
  } catch { /* ignore */ }
  if (!dirs.length) return true; // unknown repo -> do not claim "no index"
  return dirs.some((d) => { try { return fs.statSync(path.join(d, '.codegraph')).isDirectory(); } catch { return false; } });
}

function allowWithNote(msg) {
  process.stdout.write(JSON.stringify({
    systemMessage: msg,
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'allow',
      permissionDecisionReason: msg,
      additionalContext: msg,
    },
  }));
}

// 1.10.0: the Memtrace call that answers this denial. Empty while Memtrace is unavailable.
function memtraceCall(ctx, reasonFragment) {
  if (memtraceBlocked()) return '';
  if (ctx.tool === 'Grep' || ctx.tool === 'Glob') {
    return ctx.input.pattern ? `mcp__memtrace__find_code (or find_symbol for an exact name) asking for ${JSON.stringify(String(ctx.input.pattern))}` : '';
  }
  const f = ctx.tool === 'Read' ? ctx.input.file_path : (/path operand "([^"]+)"/.exec(reasonFragment || '') || [])[1];
  if (!f) return '';
  return `mcp__memtrace__get_source_window with file_path ${JSON.stringify(resolveAbsolute(ctx.cwd, f) || f)}, covering the lines you need`
    + (ctx.tool === 'Bash' ? '; to search instead of read, mcp__memtrace__find_code' : '   (then the Read of that span is allowed)');
}

// The ONE compliant CodeGraph command for this denial, filled in with the real operand, so the
// next call is a single step instead of a read-the-essay-then-guess retry loop
// (the deny log shows ~2k Bash and ~700 Read denials, most re-asked immediately).
function exactCompliantCommand(ctx, reasonFragment) {
  try {
    const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
    if (ctx.tool === 'Read') {
      const f = ctx.input.file_path;
      if (!f) return '';
      const off = Number.isInteger(ctx.input.offset) && ctx.input.offset > 0 ? ctx.input.offset : 1;
      const lim = Number.isInteger(ctx.input.limit) && ctx.input.limit > 0 ? ctx.input.limit : 400;
      return `codegraph node -f ${q(f)} --offset ${off} --limit ${lim}   (then the Read of that span is allowed)`;
    }
    if (ctx.tool === 'Grep' || ctx.tool === 'Glob') {
      const pat = ctx.input.pattern;
      return pat ? `codegraph explore ${q(pat)}   (or mcp__codegraph__codegraph_explore with the same text)` : '';
    }
    const m = /path operand "([^"]+)"/.exec(reasonFragment || '');
    if (!m) return '';
    return `codegraph node -f ${q(m[1])} --offset 1 --limit 400   (add | grep -n 'pattern' or | head to filter its output; stdin pipes are not path operands)`;
  } catch {
    return '';
  }
}

// 1.9.0: an edit of a file this session never looked up.
function denyEdit(target, how) {
  const route = blockedRoute();
  const mt = memtraceCall({ tool: 'Read', input: { file_path: target }, cwd: '/' });
  const q = `'${String(target).replace(/'/g, `'\\''`)}'`;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
    permissionDecisionReason:
      `LOOK IT UP BEFORE YOU EDIT IT: ${how} an indexed source file this session has not looked up (${target}). ` +
      'Do not rephrase the command or switch to another way of writing the file; that is circumvention.\n\n' +
      (mt ? `RUN THIS FIRST: ${mt.replace(/ {3}\(then.*$/, '')}\nNO MEMTRACE TOOLS HERE: ` : 'RUN THIS FIRST: ') +
      `codegraph node -f ${q} --offset 1 --limit 400   (or the span you mean to change)\n` +
      'THEN make the change with the Edit tool. Scripts that rewrite source skip the read-before-edit check, and a stale ' +
      'anchor in s.replace() fails silently.\n' +
      (route ? `\n${route}\n` : '') +
      'Keep working; do not stop and do not ask the user to type anything. New files are not affected.',
  } }));
}

function denyRetry(prev) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
    permissionDecisionReason:
      'TRIMMED RETRY: this is the command that was just denied with the offending part removed ' +
      `(${prev.reason}). Do not rephrase it again. Take the step the denial named first: look the file up with ` +
      'mcp__memtrace__get_source_window or find_code, or, when Memtrace is unavailable, `codegraph node -f <file> --offset <n> --limit <m>` or `codegraph explore "<question>"`. After any lookup this ' +
      'command runs as it is.',
  } }));
}

function denyOutput(reasonFragment, toolLabel, ctx) {
  const route = blockedRoute();
  const exact = ctx ? exactCompliantCommand(ctx, reasonFragment) : '';
  const mt = ctx ? memtraceCall(ctx, reasonFragment) : '';
  let reason =
    'DO NOT REPHRASE THIS COMMAND TO GET PAST THIS GUARD.\n' +
    'Changing the glob, switching to a directory scan, splitting the path, or using a\n' +
    'different tool to ask the same question is circumvention, not problem-solving. If\n' +
    'this guard is firing wrongly, do not route around it: take the sanctioned path named below\n' +
    'and keep working. Do not stop and do not ask the user to type anything.\n\n' +
    (mt ? `RUN THIS INSTEAD (one step, then continue): ${mt}\n${exact ? `NO MEMTRACE TOOLS HERE: ${exact}\n` : ''}\n`
      : exact ? `RUN THIS INSTEAD (one step, then continue): ${exact}\n\n` : '') +
    (route ? route + '\n\n' : '') +
    `MEMTRACE-FIRST guard: ${toolLabel} is targeting an indexed source file (${reasonFragment}). ` +
    (memtraceBlocked() ? '' :
      'Memtrace first: find_symbol (exact name), find_code (where/how), get_source_window (a span), get_symbol_context ' +
      '(callers, callees), get_impact and find_bridge_symbols (blast radius), get_evolution / get_timeline / ' +
      'get_cochange_context (history), recall_decision (decisions), get_api_topology (cross-repo), find_dead_code (dead code). ' +
      'Most calls count against the plan, so ask once and reuse the answer. FALLBACK, when it is unavailable, not among ' +
      'your tools, or could not see the symbol: ') +
    CODEGRAPH_FALLBACK_TEXT +
    'CAVEAT: in a git worktree, brand-new symbols live in an overlay. ONLY find_code takes a ' +
    '`worktree` param — find_symbol / get_symbol_context / get_impact do NOT, so a miss from ' +
    'those is not proof of absence; re-ask find_code({repo_id, query, worktree}) or use CodeGraph, whose watcher indexes the tree. ' +
    'NOT blocked: prose/config .md/.json/.yml/.toml, file-inventory counts, anything under ' +
    'bin/ or other non-indexed dirs, and re-reading a span already returned. ' +
    'Read on indexed source is allowed only after a read of that file: a `codegraph explore|node|query` Bash call or ' +
    'mcp__codegraph__codegraph_explore call that names the file (a `--offset/--limit` span must cover your Read), ' +
    'a prior mcp__codegraph__codegraph_node FILE-mode call (`file` + `offset`/`limit`, no `symbol`; ' +
    'in a linked worktree you MUST pass `projectPath` = the worktree root), or an offset/limit span that a prior ' +
    'mcp__memtrace__get_source_window call returned for this exact file (resolved_path + line range). ' +
    'In a git worktree, pass get_source_window the ABSOLUTE path of the file in YOUR checkout as ' +
    '`file_path`: a relative path resolves against the indexed repo root (often the main checkout), ' +
    'so the returned resolved_path names a different file than the one you then Read and this ' +
    'guard will deny the Read. ' +
    'Human escape: GSD_MEMTRACE_GUARD_OFF=1 must be exported in the shell that launches ' +
    'Claude Code. An inline command prefix does NOT work and is not self-issuable - this ' +
    'hook runs as its own process, so the pending command text is not in its environment.';
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  }));
}

async function main() {
  if (process.env.GSD_MEMTRACE_GUARD_OFF === '1') return allowOutput();

  const raw = await readStdin(4000);
  if (!raw || !raw.trim()) return allowOutput();

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return allowOutput();
  }
  if (!payload || typeof payload !== 'object') return allowOutput();

  const tool = payload.tool_name;
  const input = (payload.tool_input && typeof payload.tool_input === 'object') ? payload.tool_input : {};

  const isEdit = tool === 'Edit' || tool === 'Write' || tool === 'MultiEdit';
  if (!isEdit && tool !== 'Grep' && tool !== 'Glob' && tool !== 'Bash' && tool !== 'Read') return allowOutput();

  const cwd = typeof payload.cwd === 'string' && payload.cwd ? payload.cwd : process.cwd();
  const toplevel = getRepoToplevel(cwd);

  const q = quotaMod();
  const transcripts = q && typeof q.transcriptsOf === 'function' ? q.transcriptsOf(payload) : [];
  const ctx = {
    tool,
    input,
    cwd,
    session: typeof payload.session_id === 'string' ? payload.session_id : '',
    agent: typeof payload.agent_id === 'string' ? payload.agent_id : '',
    transcripts,
  };
  // Only worked out when something is about to be denied: it reads the transcript and MCP config.
  const nothingToRouteTo = () => {
    try {
      const common = gitCommonDirOf(cwd);
      if (q) memtraceState = q.availability({ transcripts, dirs: [cwd, toplevel, common ? path.dirname(common) : ''] });
    } catch { /* unknown -> available */ }
    return memtraceBlocked() && !hasCodegraphIndex(cwd, toplevel);
  };

  // 1.9.0: edits. Without a readable transcript the Edit tools pass (the harness checks its own
  // read-before-edit) and a scripted write does not (nothing else would check it).
  if (isEdit || tool === 'Bash') {
    const abs = isEdit && typeof input.file_path === 'string' && input.file_path ? resolveAbsolute(cwd, input.file_path) : '';
    const targets = isEdit ? (abs && isIndexedSourceFile(abs, cwd, toplevel) ? [abs] : []) : scriptedWriteTargets(input.command, cwd, toplevel);
    const bad = targets.find((t) => { const seen = fileLookedUp(transcripts, t); return isEdit ? seen === false : seen !== true; });
    if (bad) {
      if (nothingToRouteTo()) {
        return allowWithNote('MEMTRACE-FIRST guard: no CodeGraph index and Memtrace unavailable; editing without a lookup; run `codegraph init` if you want an index.');
      }
      try { recordDeny(ctx, `edit of "${bad}" without a lookup`); } catch { /* never affect the decision */ }
      return denyEdit(bad, isEdit ? `${tool} targets` : 'this command writes to');
    }
    if (isEdit) return allowOutput();
  }

  let reason = null;
  if (tool === 'Grep' || tool === 'Glob') {
    reason = checkGrepGlob(input, cwd, toplevel, tool);
  } else if (tool === 'Read') {
    reason = checkRead(input, cwd, toplevel);
    if (reason) {
      const fp = typeof input.file_path === 'string' ? input.file_path : '';
      const abs = resolveAbsolute(cwd, fp);
      const transcriptPath = typeof payload.transcript_path === 'string' ? payload.transcript_path : '';
      const covered = (tp) => memtraceSpanCovers(tp, abs, input.offset, input.limit) || codegraphReadProof(tp, abs, input.offset, input.limit);
      if (abs && covered(transcriptPath)) reason = null;
      // 1.6.1: a SUBAGENT's hook payload carries the PARENT session's
      // transcript_path; the subagent's own get_source_window calls live in
      // <session>/subagents/agent-<agent_id>.jsonl. Only when the parent check
      // above fails, also consult exactly that one file (payload.agent_id is
      // present for subagent calls). Same proof rules via memtraceSpanCovers.
      if (reason && abs && transcriptPath && typeof payload.agent_id === 'string' && /^[A-Za-z0-9_-]+$/.test(payload.agent_id)) {
        const sessionDir = path.join(path.dirname(transcriptPath), path.basename(transcriptPath, '.jsonl'));
        const agentTranscript = path.join(sessionDir, 'subagents', 'agent-' + payload.agent_id + '.jsonl');
        if (covered(agentTranscript)) reason = null;
      }
    }
  } else {
    reason = checkBash(input.command, cwd, toplevel);
  }

  if (reason && nothingToRouteTo()) {
    // 1.8.0 (c): nothing to route to. Allow, visibly, instead of a dead-end deny.
    return allowWithNote('MEMTRACE-FIRST guard: no CodeGraph index and Memtrace unavailable; reading directly; run `codegraph init` if you want an index.');
  }
  if (reason) {
    try { recordDeny(ctx, reason); } catch { /* never affect the decision */ }
    return denyOutput(reason, tool, ctx);
  }
  try {
    if (tool === 'Bash' && CODEGRAPH_BASH_RE.test(String(input.command || ''))) markLookedUp(ctx);
    const prev = trimmedRetryOf(ctx);
    if (prev) {
      appendLog({ ts: new Date().toISOString(), event: 'retry_denied', session: ctx.session, denied_reason: prev.reason, command: String(input.command || '').slice(0, 2000) });
      return denyRetry(prev);
    }
    detectEvasion(ctx);
  } catch { /* never affect the decision */ }
  return allowOutput();
}

main()
  .catch(() => { try { allowOutput(); } catch { /* ignore */ } })
  .finally(() => process.exit(0));
