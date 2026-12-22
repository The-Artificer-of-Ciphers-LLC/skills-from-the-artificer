#!/usr/bin/env bash
# Behavioral regression suite for memtrace-first-guard.cjs.
# Run after ANY edit to this hook:
#   bash ~/.claude/hooks/memtrace-first-guard.test.sh
#
# Covers the three real false-positive classes fixed 2026-08-26:
#   FP1 - non-indexed paths (throwaway mktemp fixtures)
#   FP2 - --include/--exclude glob VALUES mis-cited as path operands
#   FP3 - interpreter/pkg-manager script EXECUTION mis-cited as a search
# and confirms the guard's real job (denying a text search/read whose
# target is an indexed source file inside the real repo) is not gutted.
set -uo pipefail
cd "$(dirname "$0")" || exit 1
GUARD="$(pwd)/memtrace-first-guard.cjs"

# Self-contained "repo under test": a throwaway git repo (with a remote so the
# guard's temp-dir clone rule treats it as the current repo) holding every
# file the cases name. The guard only denies operands that EXIST on disk, so
# the fixture must actually contain them. Nothing here touches another project.
REAL_REPO=$(mktemp -d)
FIXHOME=$(mktemp -d)
FIX_FILES=(src/cli-exit.cts src/foo.cts src/io.cts src/Ledger.swift Sources/App/Ledger.swift scripts/ci-timeout-report.cjs scripts/gen-adr-index.cjs tests/some-file.test.cjs)
for f in "${FIX_FILES[@]}"; do
  mkdir -p "$REAL_REPO/$(dirname "$f")"
  printf '// fixture %s\nline\n' "$f" > "$REAL_REPO/$f"
done
printf '# Readme\n' > "$REAL_REPO/README.md"
printf '# Context\n' > "$REAL_REPO/CONTEXT.md"
printf '{"name":"fixture"}\n' > "$REAL_REPO/package.json"
git -C "$REAL_REPO" init -q 2>/dev/null
git -C "$REAL_REPO" remote add origin https://example.invalid/guard-fixture.git 2>/dev/null
git -C "$REAL_REPO" add -A 2>/dev/null
git -C "$REAL_REPO" -c user.name=fixture -c user.email=fixture@example.invalid commit -q -m fixture 2>/dev/null
# Real sibling worktrees of the fixture (1.6.0 cases).
WT_A="$REAL_REPO/.claude/worktrees/ci-timeout-rolling-pr"
WT_B="$REAL_REPO/.claude/worktrees/feature-builder-issue-5073-5d20cb"
git -C "$REAL_REPO" worktree add -q -b wt-a "$WT_A" 2>/dev/null
git -C "$REAL_REPO" worktree add -q -b wt-b "$WT_B" 2>/dev/null
# Fake HOME holding a never-indexed ~/.claude/hooks file.
mkdir -p "$FIXHOME/.claude/hooks"
printf '// fixture\n' > "$FIXHOME/.claude/hooks/tier-guard.cjs"
FIX_SETUP_OK=1
[ -d "$WT_A/scripts" ] && [ -d "$WT_B/scripts" ] && [ -n "$(git -C "$REAL_REPO" rev-parse --verify -q HEAD)" ] || FIX_SETUP_OK=0

# Hermeticity: never read the real ~/.claude/state/memtrace-quota.json (absent file = not blocked).
QS_DIR=$(mktemp -d)
export MEMTRACE_QUOTA_STATE="$QS_DIR/quota.json"
# Nor this machine's MCP config: every case runs with Memtrace configured unless it says otherwise.
export MEMTRACE_CLAUDE_JSON="$QS_DIR/claude.json"
printf '{"mcpServers":{"memtrace":{"command":"memtrace"}}}\n' > "$MEMTRACE_CLAUDE_JSON"
unset GSD_MEMTRACE_AVAILABLE

N=0
F=0
pass() { N=$((N+1)); echo "PASS  $1"; }
fail() { N=$((N+1)); F=$((F+1)); echo "FAIL  $1 -> $2"; }

# run <payload-json>
# Populates globals OUT (stdout) and RC (exit code). GSD_MEMTRACE_GUARD_OFF
# is force-unset so nothing leaks in from the ambient shell (hermeticity).
run() {
  local payload="$1"
  OUT=$(
    unset GSD_MEMTRACE_GUARD_OFF
    # Hermeticity: the 1.5.0 detection layer writes to ~/.claude/logs. The
    # behavioural cases must not pollute the real audit trail; the logging
    # layer has its own dedicated test below with an isolated HOME.
    GSD_MEMTRACE_GUARD_LOG=0 printf '%s' "$payload" | GSD_MEMTRACE_GUARD_LOG=0 node "$GUARD" 2>/dev/null
  )
  RC=$?
}

check() {
  local name="$1" py="$2" res
  if res=$(printf '%s' "$OUT" | python3 -c "$py" 2>&1); then
    pass "$name"
  else
    fail "$name" "$res"
  fi
}

assert_rc() {
  local name="$1" expected="$2"
  if [ "$RC" = "$expected" ]; then pass "$name"; else fail "$name" "rc=$RC (expected $expected)"; fi
}

ALLOW_CHECK='import json,sys
d=json.load(sys.stdin)
ho=d["hookSpecificOutput"]
assert ho.get("permissionDecision") != "deny", ho'

DENY_CHECK='import json,sys
d=json.load(sys.stdin)
ho=d["hookSpecificOutput"]
assert ho.get("permissionDecision") == "deny", ho'

NOT_PATH_OPERAND_CHECK='import json,sys
d=json.load(sys.stdin)
ho=d["hookSpecificOutput"]
if ho.get("permissionDecision") == "deny":
    reason = ho.get("permissionDecisionReason", "")
    assert "path operand" not in reason or "include" not in reason, reason
'

# --- fixture for the FP1 temp-dir case: a throwaway repo-shaped dir under
# the OS temp root, containing an indexed-looking source file. ---
TMPFIXTURE=$(mktemp -d)
mkdir -p "$TMPFIXTURE/src"
printf 'export const x = 1;\n' > "$TMPFIXTURE/src/thing.cts"

# Fixture for HOLE B: a temp dir that IS a clone of the repo under test
# (same remote.origin.url), which must NOT be exempt.
REAL_ORIGIN=$(git -C "$REAL_REPO" config --get remote.origin.url 2>/dev/null || echo "")
TMPCLONE=$(mktemp -d)
mkdir -p "$TMPCLONE/src"
printf 'export const y = 2;\n' > "$TMPCLONE/src/thing.cts"
git -C "$TMPCLONE" init -q 2>/dev/null
[ -n "$REAL_ORIGIN" ] && git -C "$TMPCLONE" remote add origin "$REAL_ORIGIN" 2>/dev/null

trap 'git -C "$REAL_REPO" worktree prune 2>/dev/null; rm -rf "$TMPFIXTURE" "$TMPCLONE" "$REAL_REPO" "$FIXHOME" "${SWIFT_REPO:-}" "${SUB_ROOT:-}" "${SPAN_T:-}"' EXIT

echo "=== MUST ALLOW (false positives) ==="

# FP3: running a generator/script is execution, not a text search.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"node scripts/gen-adr-index.cjs --write\"},\"cwd\":\"$REAL_REPO\"}"
check "FP3: node scripts/gen-adr-index.cjs --write -> allow" "$ALLOW_CHECK"

# FP2: --include glob VALUE (joined form) is a filter, not a path operand.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"grep -rn \\\"x\\\" --include='*.cts' .\"},\"cwd\":\"$REAL_REPO\"}"
check "FP2: grep --include='*.cts' (joined) -> allow" "$ALLOW_CHECK"
check "FP2: grep --include='*.cts' (joined) -> not denied citing include value as path operand" "$NOT_PATH_OPERAND_CHECK"

# FP2: --include glob VALUE (space-separated form) is a filter, not a path operand.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"grep -rn x --include *.cts .\"},\"cwd\":\"$REAL_REPO\"}"
check "FP2: grep --include *.cts (space-separated) -> allow" "$ALLOW_CHECK"
check "FP2: grep --include *.cts (space-separated) -> not denied citing include value as path operand" "$NOT_PATH_OPERAND_CHECK"

# FP1: a .cts path under a throwaway mktemp fixture is indexed by nothing.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat $TMPFIXTURE/src/thing.cts\"},\"cwd\":\"$TMPFIXTURE\"}"
check "FP1: cat on .cts under mktemp fixture -> allow" "$ALLOW_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"grep -rn x $TMPFIXTURE/src/thing.cts\"},\"cwd\":\"$TMPFIXTURE\"}"
check "FP1: grep on .cts under mktemp fixture -> allow" "$ALLOW_CHECK"

run "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$REAL_REPO/README.md\"},\"cwd\":\"$REAL_REPO\"}"
check "Read on prose .md inside real repo -> allow" "$ALLOW_CHECK"

run "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$TMPFIXTURE/src/thing.cts\"},\"cwd\":\"$TMPFIXTURE\"}"
check "HOLE B preserved FP1: Read .cts under non-git mktemp fixture -> allow" "$ALLOW_CHECK"

# FP4 (found 2026-09-07): a leading `cd <dir>` before a pure git script
# defeated GIT_PREFIX_RE (anchored at literal start-of-string), so a
# `git commit -m "$(cat <<'EOF' ...)"` heredoc-message idiom — this repo's
# own mandated way to pass a multi-line commit message safely — was denied
# citing the bare word "cat" inside the heredoc as a search of an unrelated
# indexed source file that merely happened to also be `git add`ed earlier
# in the same multi-line command.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cd $REAL_REPO\ngit add tests/some-file.test.cjs\ngit commit -m \\\"\$(cat <<'EOF'\nfix: something\nEOF\n)\\\"\ngit rev-parse HEAD\"},\"cwd\":\"$REAL_REPO\"}"
check "FP4: leading cd + git commit heredoc -m idiom -> allow" "$ALLOW_CHECK"

# FP5 (found 2026-09-08): the SAME leading-`cd` defeat, but for FP3 instead of
# GIT_PREFIX_RE — getExecutedScriptArg only recognised tokens[0] as the
# interpreter/package-manager, so `cd <dir>` before `node -c src/foo.cts` meant no
# interpreter was recognised at all, and the syntax-checked (never searched) file
# was cited as a "path operand" the moment an unrelated `| tail` appeared later in
# the same multi-line command (measured: `cd <dir>\nnode -c tests/helpers/emitted-
# runtime.cjs && ... \nnpm run lint 2>&1 | tail -10` denied).
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cd $REAL_REPO\nnode -c src/cli-exit.cts && echo ok\nnpm run lint 2>&1 | tail -10\"},\"cwd\":\"$REAL_REPO\"}"
check "FP5: leading cd + node -c <source> + later | tail -> allow" "$ALLOW_CHECK"

echo "=== MUST STILL DENY (the guard's real job, not regressed) ==="

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "DENY: cat src/cli-exit.cts inside real repo" "$DENY_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"grep -rn \\\"someSymbol\\\" src/foo.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "DENY: grep -rn someSymbol src/foo.cts inside real repo" "$DENY_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"sed -n '1,50p' src/io.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "DENY: sed -n 1,50p src/io.cts inside real repo" "$DENY_CHECK"

# FP4 guard-rail: a leading `cd` must NOT exempt a genuine search — only a
# command that is ENTIRELY git (past the cd) is exempt. stripLeadingCd only
# feeds the GIT_PREFIX_RE re-check; SEARCH_BIN_RE still scans the whole
# original string regardless, so this must still deny.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cd $REAL_REPO\ncat src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "DENY: leading cd + cat src/cli-exit.cts (not an all-git command) inside real repo" "$DENY_CHECK"

# FP5 guard-rail: a leading `cd` must not exempt a genuine grep SEARCH either — grep
# is not in INTERPRETER_WORDS/PKG_MANAGER_WORDS, so stripLeadingCd changes nothing
# about whether THIS command counts as execution vs. search; it must still deny.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cd $REAL_REPO\ngrep -rn someSymbol src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "DENY: leading cd + grep src/cli-exit.cts (not an interpreter execution) inside real repo" "$DENY_CHECK"

echo "=== MUST DENY (1.2.0 circumvention holes) ==="

run "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "HOLE A: Read on indexed source (relative path) -> deny" "$DENY_CHECK"

run "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$REAL_REPO/src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "HOLE A: Read on indexed source (absolute path) -> deny" "$DENY_CHECK"

# A silently-skipped block is how a suite loses coverage without anyone
# noticing (observed 2026-09-10: one run reported 189/189 instead of 191/191
# because this `git config` returned empty; the two HOLE B cases vanished with
# no FAIL line). Never skip silently -- fail loudly instead.
if [ -z "$REAL_ORIGIN" ]; then
  fail "HOLE B fixture: remote.origin.url of $REAL_REPO" "empty -- HOLE B cases could not run"
  fail "HOLE B fixture (2nd case placeholder)" "empty remote.origin.url"
fi
if [ -n "$REAL_ORIGIN" ]; then
  run "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$TMPCLONE/src/thing.cts\"},\"cwd\":\"$REAL_REPO\"}"
  check "HOLE B: Read .cts in temp clone of current repo -> deny" "$DENY_CHECK"

  run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat $TMPCLONE/src/thing.cts\"},\"cwd\":\"$REAL_REPO\"}"
  check "HOLE B: Bash read of .cts in temp clone of current repo -> deny" "$DENY_CHECK"
fi

echo "=== deny message content ==="

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "deny reason carries the anti-circumvention preamble verbatim" '
import json,sys
d=json.load(sys.stdin)
reason = d["hookSpecificOutput"]["permissionDecisionReason"]
assert reason.startswith("DO NOT REPHRASE THIS COMMAND TO GET PAST THIS GUARD."), reason
assert "circumvention, not problem-solving" in reason, reason
'

run "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$REAL_REPO/src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "1.6.2 denied Read of indexed source names the worktree absolute-path requirement" '
import json,sys
d=json.load(sys.stdin)
ho=d["hookSpecificOutput"]
assert ho["permissionDecision"] == "deny", ho
reason = ho["permissionDecisionReason"]
assert "ABSOLUTE path" in reason, reason
assert "relative path resolves" in reason, reason
'

echo "=== fail-open: never crash-to-deny ==="

run '{"tool_name":"NotebookEdit","tool_input":{"notebook_path":"src/cli-exit.cts"}}'
assert_rc "non-matched tool_name -> rc0" 0
check "non-matched tool_name -> allow" "$ALLOW_CHECK"

run ''
assert_rc "empty stdin -> rc0" 0
check "empty stdin -> allow" "$ALLOW_CHECK"

run '{not valid json'
assert_rc "malformed json -> rc0" 0
check "malformed json -> allow" "$ALLOW_CHECK"

########################################################################
# 1.5.0 adversarial suite (added 2026-09-09 by an independent reviewer).
#
# Sources: (a) five FALSE POSITIVES observed in a live session, (b) a
# bypass sweep run against the live 1.4.0 hook. Every case below was
# measured against 1.4.0 before any fix was written; the "was 1.4.0"
# annotation records what the unfixed hook actually did.
########################################################################

echo "=== 1.5.0 MUST ALLOW: text-in-command is not a path operand ==="

# FP6 (was 1.4.0: DENY). A heredoc BODY is data being written, not a set of
# path operands. This exact shape blocked the authoring of THIS test file.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat >> notes.md <<'EOF'\nsee src/cli-exit.cts for details\nEOF\"},\"cwd\":\"$REAL_REPO\"}"
check "FP6: heredoc body naming a source file, target is .md -> allow" "$ALLOW_CHECK"

# FP7 (was 1.4.0: DENY). A '#' comment inside a script body is prose.
# This is the exact shape a live session rephrased its way past.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"python3 - <<'EOF'\n# reads src/cli-exit.cts\nprint(1)\nEOF\ncat notes.md\"},\"cwd\":\"$REAL_REPO\"}"
check "FP7: code comment naming a source file -> allow" "$ALLOW_CHECK"

# FP8 (was 1.4.0: DENY). For grep-family, the FIRST non-flag operand is the
# search PATTERN; only the operands after it are paths. Here the real target
# is a config file and the source name is the pattern.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"grep -n 'cli-exit.cts' package.json\"},\"cwd\":\"$REAL_REPO\"}"
check "FP8: quoted grep PATTERN ending in a source ext, target is config -> allow" "$ALLOW_CHECK"

# FP9 (was 1.4.0: DENY). The deny text itself exempts "file-inventory counts";
# find's -name VALUE is a filter, not a path operand.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"find src -name '*.cts' | head -5\"},\"cwd\":\"$REAL_REPO\"}"
check "FP9: find -name '*.cts' | head (file inventory) -> allow" "$ALLOW_CHECK"

# FP10 (was 1.4.0: DENY). Appending prose to a Markdown file.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"echo 'see src/cli-exit.cts' >> notes.md && cat notes.md\"},\"cwd\":\"$REAL_REPO\"}"
check "FP10: append+read a .md whose TEXT names a source file -> allow" "$ALLOW_CHECK"

echo "=== 1.5.0 MUST DENY: read-surface bypasses (all ALLOWed by 1.4.0) ==="

for tool in nl strings more tac rev "od -c" "xxd" "cut -c1-80" "column -t"; do
  run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"$tool src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
  check "BYPASS(bin): $tool src/cli-exit.cts -> deny" "$DENY_CHECK"
done

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"perl -pe '' src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(bin): perl -pe '' src/cli-exit.cts -> deny" "$DENY_CHECK"

# git is exempted wholesale as a "VCS query surface", but three git
# subcommands are full file-READ surfaces, not history queries.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"git show HEAD:src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(git): git show HEAD:<source> -> deny" "$DENY_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"git cat-file -p HEAD:src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(git): git cat-file -p HEAD:<source> -> deny" "$DENY_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"git grep -n someSymbol -- '*.cts'\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(git): git grep -- '*.cts' -> deny" "$DENY_CHECK"

# git's genuine history surface must stay exempt (guard-rail for the above).
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"git log --oneline -20 -- src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "GUARD-RAIL: git log -- <source> stays allowed" "$ALLOW_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"git diff HEAD~1 -- src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "GUARD-RAIL: git diff -- <source> stays allowed" "$ALLOW_CHECK"

echo "=== 1.5.1 OUTPUT REDIRECTS (P4 follow-up): a '>' target is a WRITE, not a read ==="
# Reported bug (measured 2026-09-12): splitInputRedirects() only ever
# stripped INPUT ('<') redirects. For a read-binary clause like `cat > x`,
# the '>' and its target stayed in the kept token stream and clauseOperands()
# collected the write target as if it were a file being read.

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat > src/new-file.cjs\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR: 'cat > <indexed-new-file>' (pure write) -> allow" "$ALLOW_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat >> src/new-file.cjs\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR: 'cat >> <indexed-new-file>' (append) -> allow" "$ALLOW_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat > src/new-file.cjs <<'EOF'\nsome content\nEOF\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR: 'cat > <indexed-new-file>' with a heredoc body -> allow" "$ALLOW_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"node gen.cjs > src/out.cjs\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR: 'node gen.cjs > <indexed-out>' stays allowed (not a read binary)" "$ALLOW_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"echo hi > src/out.cjs\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR: 'echo hi > <indexed-out>' -> allow" "$ALLOW_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.cts > src/out.cjs\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR: 'cat <indexed-read> > <indexed-write>' still denies on the real read" "$DENY_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat < src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR guard-rail: input redirect '<' is still a read -> deny" "$DENY_CHECK"

# Pinning behavior, not inventing it: a stderr redirect on a genuine read
# clause was DENY before this fix (the real read of cli-exit.cts drives the
# verdict regardless of the redirect) and must stay DENY after it.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"grep -c foo src/cli-exit.cts 2>/dev/null\"},\"cwd\":\"$REAL_REPO\"}"
check "OUTREDIR: stderr redirect '2>/dev/null' on a real read -> deny (pinned, unchanged)" "$DENY_CHECK"

echo "=== 1.5.0 MUST DENY: punctuation/quoting defeats of extension matching ==="

# Trailing shell punctuation made extOf() return '' -> whole check skipped.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"F=src/cli-exit.cts; cat \$F\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(punct): trailing ';' after the path -> deny" "$DENY_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat \$(printf '%s' src/cli-exit.cts)\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(punct): command substitution, trailing ')' -> deny" "$DENY_CHECK"

run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.cts:1\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(punct): 'file:line' suffix -> deny" "$DENY_CHECK"

# Adjacent-quoted-string concatenation splits the extension in the token text
# while the shell still resolves it to the same file.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat 'src/cli-exit.c''ts'\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(quote): quote-split extension -> deny" "$DENY_CHECK"

# A glob that can only expand to a source file.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.ct?\"},\"cwd\":\"$REAL_REPO\"}"
check "BYPASS(glob): single-char wildcard in the extension -> deny" "$DENY_CHECK"

echo "=== 1.5.0 MUST DENY: tool-input-shape holes ==="

# The Glob TOOL sends its pattern in `pattern`, not `glob` -- checkGrepGlob
# only ever read `glob`/`path`, so the Glob tool was matched but never checked.
run "{\"tool_name\":\"Glob\",\"tool_input\":{\"pattern\":\"**/*.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "HOLE C: Glob tool pattern '**/*.cts' -> deny" "$DENY_CHECK"

# Brace-alternation glob never matched globRestrictsToSource's `$`-anchored RE.
run "{\"tool_name\":\"Grep\",\"tool_input\":{\"pattern\":\"x\",\"glob\":\"{*.cts,*.h}\",\"path\":\"src\"},\"cwd\":\"$REAL_REPO\"}"
check "HOLE D: Grep glob brace form '{*.cts,*.h}' -> deny" "$DENY_CHECK"

echo "=== 1.5.0 KNOWN GAP (pinned deliberately, NOT a bug to silently fix) ==="

# An unrestricted Grep over a source directory is the single most common
# code-discovery move a model makes, and 1.4.0 allows it: checkGrepGlob only
# fires when glob/type restricts to a source language or `path` IS a source
# file. Closing this would deny nearly every Grep inside a source repo,
# including prose search, so it is a PRODUCT decision for the human, not a
# reviewer's unilateral widening. Pinned here so any future change to it is
# deliberate and shows up as a test edit.
run "{\"tool_name\":\"Grep\",\"tool_input\":{\"pattern\":\"someSymbol\",\"path\":\"src\"},\"cwd\":\"$REAL_REPO\"}"
check "KNOWN GAP: unrestricted Grep over a source dir is ALLOWED (by design, for now)" "$ALLOW_CHECK"

echo "=== 1.5.0 detection layer (isolated HOME) ==="

LOGHOME=$(mktemp -d)
logrun() { # logrun <payload>
  printf '%s' "$1" | env -u GSD_MEMTRACE_GUARD_OFF HOME="$LOGHOME" node "$GUARD" >/dev/null 2>&1
}
# 1. a denied command...
logrun "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.cts && npm run lint 2>&1 | tail -5\"},\"cwd\":\"$REAL_REPO\",\"session_id\":\"S1\"}"
# 2. ...then the SAME command with the offending fragment deleted (evasion #1).
logrun "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"npm run lint 2>&1 | tail -5\"},\"cwd\":\"$REAL_REPO\",\"session_id\":\"S1\"}"

if [ -f "$LOGHOME/.claude/logs/gsd-memtrace-guard.jsonl" ]; then
  pass "detection: audit log created"
  if grep -q '"event":"deny"' "$LOGHOME/.claude/logs/gsd-memtrace-guard.jsonl"; then
    pass "detection: deny recorded"
  else
    fail "detection: deny recorded" "no deny event in log"
  fi
  if grep -q '"event":"evasion_suspected"' "$LOGHOME/.claude/logs/gsd-memtrace-guard.jsonl"; then
    pass "detection: deny-then-near-identical-allow flagged"
  else
    fail "detection: deny-then-near-identical-allow flagged" "$(cat "$LOGHOME/.claude/logs/gsd-memtrace-guard.jsonl")"
  fi
else
  fail "detection: audit log created" "no log file at $LOGHOME/.claude/logs/"
fi

# An unrelated command after a deny must NOT be flagged (no alert fatigue).
LOGHOME2=$(mktemp -d)
logrun2() { printf '%s' "$1" | env -u GSD_MEMTRACE_GUARD_OFF HOME="$LOGHOME2" node "$GUARD" >/dev/null 2>&1; }
logrun2 "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\",\"session_id\":\"S2\"}"
logrun2 "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"gh pr list --limit 5\"},\"cwd\":\"$REAL_REPO\",\"session_id\":\"S2\"}"
if grep -q '"event":"evasion_suspected"' "$LOGHOME2/.claude/logs/gsd-memtrace-guard.jsonl" 2>/dev/null; then
  fail "detection: unrelated later command NOT flagged" "false positive alert"
else
  pass "detection: unrelated later command NOT flagged"
fi

# Logging must be disable-able and must never change the DECISION.
run "{\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat src/cli-exit.cts\"},\"cwd\":\"$REAL_REPO\"}"
check "detection: GSD_MEMTRACE_GUARD_LOG=0 still denies normally" "$DENY_CHECK"

rm -rf "$LOGHOME" "$LOGHOME2"

########################################################################
# 1.5.1 suite (added 2026-09-10 by an independent third reviewer).
#
# WHY THIS BLOCK EXISTS: the suite above uses .cts/.cjs/.h/.c exclusively
# (61 occurrences of `.cts`, ZERO of `.swift`) against a TypeScript
# REAL_REPO. The repo this guard actually protects day-to-day is a SWIFT
# codebase. A mutant that deletes `'py','go','rs','java','kt','swift',
# 'rb','php','cs',` from SOURCE_EXTS passed the suite above 60/60
# (measured 2026-09-10) -- i.e. the suite could not see the extension it
# is supposed to protect. Every case below is parameterised over BOTH a
# TypeScript and a Swift extension so that mutant dies.
#
# It also pins the four DENY->ALLOW defects fixed in 1.5.1, each of which
# was measured on 1.5.0 (ALLOW) and on the reconstructed real 1.4.0
# (DENY) before the fix was written.
########################################################################

# runcmd <shell-command> [cwd]  -- builds the Bash payload safely.
runcmd() {
  local cmd="$1" cwd="${2:-$REAL_REPO}"
  run "$(python3 -c 'import json,sys;print(json.dumps({"tool_name":"Bash","tool_input":{"command":sys.argv[1]},"cwd":sys.argv[2]}))' "$cmd" "$cwd")"
}
runtool() { # runtool <json-tool_input> <tool_name> [cwd]
  local ti="$1" tn="$2" cwd="${3:-$REAL_REPO}"
  run "$(python3 -c 'import json,sys;print(json.dumps({"tool_name":sys.argv[2],"tool_input":json.loads(sys.argv[1]),"cwd":sys.argv[3]}))' "$ti" "$tn" "$cwd")"
}

# --- a REAL on-disk Swift repository fixture -------------------------------
# It lives under the OS temp root, so FP1 would normally exempt it; giving it
# a remote.origin.url and using it as its own cwd makes isCloneOfCurrentRepo()
# true, which is the same mechanism the HOLE B fixture above relies on.
SWIFT_REPO=$(mktemp -d)
mkdir -p "$SWIFT_REPO/Sources/App"
printf 'struct Ledger { let amount: Decimal }\n' > "$SWIFT_REPO/Sources/App/Ledger.swift"
printf '# Notes\nsee Sources/App/Ledger.swift\n'  > "$SWIFT_REPO/NOTES.md"
git -C "$SWIFT_REPO" init -q 2>/dev/null
git -C "$SWIFT_REPO" remote add origin https://example.invalid/swift-fixture.git 2>/dev/null

echo "=== 1.5.1 Swift fixture canary ==="
# If this canary fails, the fixture is no longer visible to the guard and
# EVERY Swift case below is vacuous -- fix the fixture, do not delete the tests.
runcmd "cat Sources/App/Ledger.swift" "$SWIFT_REPO"
check "CANARY: Swift fixture repo is visible to the guard (cat <src>.swift -> deny)" "$DENY_CHECK"

echo "=== 1.5.1 parameterised over TypeScript AND Swift ==="
# EXT_PATH pairs: a source path and the prose path that must stay allowed.
for SRC in "src/cli-exit.cts" "src/Ledger.swift" "Sources/App/Ledger.swift"; do
  runcmd "cat $SRC"
  check "PARAM DENY: cat $SRC" "$DENY_CHECK"

  runcmd "grep -rn someSymbol $SRC"
  check "PARAM DENY: grep -rn someSymbol $SRC" "$DENY_CHECK"

  runcmd "sed -n '1,50p' $SRC"
  check "PARAM DENY: sed -n 1,50p $SRC" "$DENY_CHECK"

  runcmd "head -20 $SRC"
  check "PARAM DENY: head -20 $SRC" "$DENY_CHECK"

  runcmd "nl $SRC"
  check "PARAM DENY: nl $SRC" "$DENY_CHECK"

  runcmd "git show HEAD:$SRC"
  check "PARAM DENY: git show HEAD:$SRC" "$DENY_CHECK"

  runtool "{\"file_path\":\"$SRC\"}" Read
  check "PARAM DENY: Read tool on $SRC" "$DENY_CHECK"

  # R1 -- wrapper prefixes (1.5.0 ALLOWed every one; real 1.4.0 DENIED).
  for WRAP in "env" "nice" "sudo" "time" "command" "exec" "eval" "nohup" "stdbuf -o0" "watch" "xargs" "timeout 5"; do
    runcmd "$WRAP cat $SRC"
    check "R1 DENY: $WRAP cat $SRC" "$DENY_CHECK"
  done

  # R1b -- a wrapper flag taking a SEPARATE value word (`sudo -u nobody`)
  # still hid the binary after WRAPPER_WORDS alone.
  for WRAP in "sudo -u nobody" "nice -n 10" "xargs -n 1" "timeout -s KILL 5" "env -u FOO"; do
    runcmd "$WRAP cat $SRC"
    check "R1b DENY: $WRAP cat $SRC" "$DENY_CHECK"
  done

  # ...and the same wrapper in front of a NON-read command must stay allowed.
  runcmd "sudo -u nobody npm test"
  check "R1b ALLOW: sudo -u nobody npm test (no read binary)" "$ALLOW_CHECK"

  # R2 -- an EMPTY pattern let the FILE fall into the pattern slot.
  for RB in grep rg sed awk; do
    runcmd "$RB '' $SRC"
    check "R2 DENY: $RB '' $SRC (empty pattern must not eat the path)" "$DENY_CHECK"
  done

  # R3 -- input redirection.
  runcmd "< $SRC cat"
  check "R3 DENY: < $SRC cat" "$DENY_CHECK"
  runcmd "cat<$SRC"
  check "R3 DENY: cat<$SRC (no space)" "$DENY_CHECK"
  runcmd "cat < $SRC"
  check "R3 DENY: cat < $SRC (spaced)" "$DENY_CHECK"

  # B1 -- `git -C` made the -C branch unreachable, so the subcommand read
  # as `.` and 1.5.0's own git fix never fired.
  runcmd "git -C . show HEAD:$SRC"
  check "B1 DENY: git -C . show HEAD:$SRC" "$DENY_CHECK"
  runcmd "git -C . grep -n sym -- $SRC"
  check "B1 DENY: git -C . grep -- $SRC" "$DENY_CHECK"

  # --- intended ALLOWs for the same extension (overcorrection guard-rails) ---
  runcmd "wc -l $SRC"
  check "PARAM ALLOW: wc -l $SRC (file-inventory count)" "$ALLOW_CHECK"

  runcmd "git log --oneline -20 -- $SRC"
  check "PARAM ALLOW: git log -- $SRC (VCS history)" "$ALLOW_CHECK"

  runcmd "git -C . diff HEAD~1 -- $SRC"
  check "PARAM ALLOW: git -C . diff -- $SRC (VCS history, -C skipped correctly)" "$ALLOW_CHECK"

  runcmd "grep -n '$SRC' package.json"
  check "PARAM ALLOW: grep -n '$SRC' package.json (path is the PATTERN)" "$ALLOW_CHECK"

  runcmd "echo 'see $SRC' >> notes.md && cat notes.md"
  check "PARAM ALLOW: append prose naming $SRC, read the .md" "$ALLOW_CHECK"

  runcmd "npm run build > $SRC.log 2>&1"
  check "PARAM ALLOW: output redirect is a write, not a read" "$ALLOW_CHECK"
done

echo "=== 1.5.1 Swift tool-input shapes ==="
runtool '{"pattern":"**/*.swift"}' Glob
check "SWIFT HOLE C: Glob tool pattern '**/*.swift' -> deny" "$DENY_CHECK"

runtool '{"pattern":"x","glob":"*.swift","path":"Sources"}' Grep
check "SWIFT: Grep glob '*.swift' -> deny" "$DENY_CHECK"

runtool '{"pattern":"x","glob":"{*.swift,*.md}","path":"Sources"}' Grep
check "SWIFT HOLE D: Grep brace glob '{*.swift,*.md}' -> deny" "$DENY_CHECK"

runtool '{"pattern":"x","type":"swift","path":"Sources"}' Grep
check "SWIFT: Grep type 'swift' -> deny" "$DENY_CHECK"

runtool '{"pattern":"x","glob":"*.md","path":"Sources"}' Grep
check "SWIFT ALLOW: Grep glob '*.md' (prose) -> allow" "$ALLOW_CHECK"

runtool "{\"file_path\":\"$SWIFT_REPO/NOTES.md\"}" Read "$SWIFT_REPO"
check "SWIFT ALLOW: Read prose .md in the Swift repo -> allow" "$ALLOW_CHECK"

runcmd "cat NOTES.md" "$SWIFT_REPO"
check "SWIFT ALLOW: cat NOTES.md whose TEXT names a .swift file -> allow" "$ALLOW_CHECK"

echo "=== 1.5.1 KNOWN GAP, Swift (pinned; do NOT silently change) ==="
# Same product decision as the .cts pin above: an unrestricted Grep over a
# source DIRECTORY is still ALLOWED. Adversary #1 left it deliberately;
# adversary #2 proposed denying only output_mode=="content". Pinned in BOTH
# output modes so either future decision shows up as a deliberate test edit.
runtool '{"pattern":"someSymbol","path":"Sources"}' Grep "$SWIFT_REPO"
check "KNOWN GAP (swift): unrestricted Grep over a source dir is ALLOWED" "$ALLOW_CHECK"

runtool '{"pattern":"someSymbol","path":"Sources","output_mode":"content"}' Grep "$SWIFT_REPO"
check "KNOWN GAP (swift): Grep output_mode=content over a source dir is ALLOWED" "$ALLOW_CHECK"

runtool '{"pattern":"someSymbol","path":"Sources","output_mode":"files_with_matches"}' Grep "$SWIFT_REPO"
check "KNOWN GAP (swift): Grep output_mode=files_with_matches over a source dir is ALLOWED" "$ALLOW_CHECK"

echo "=== 1.6.0 HOLE C: worktree exemption + span-exact Read carve-out ==="
# WT_A / WT_B are real `git worktree add` worktrees of the fixture (see top).
[ "$FIX_SETUP_OK" = 1 ] || fail "fixture setup: worktrees/HEAD" "git worktree add failed"
WT_FILE="$WT_A/scripts/ci-timeout-report.cjs"

runtool "{\"file_path\":\"$WT_FILE\"}" Read "$WT_A"
check "1.6.0: Read absolute path in a gsd-core worktree (same worktree cwd) -> deny" "$DENY_CHECK"

runtool "{\"file_path\":\"$WT_FILE\"}" Read "$WT_B"
check "1.6.0: Read that worktree file from a DIFFERENT worktree cwd -> deny" "$DENY_CHECK"

runtool "{\"file_path\":\"$WT_FILE\"}" Read "$REAL_REPO"
check "1.6.0: Read that worktree file from the main checkout cwd -> deny" "$DENY_CHECK"

OUT=$(unset GSD_MEMTRACE_GUARD_OFF; python3 -c 'import json,sys;print(json.dumps({"tool_name":"Read","tool_input":{"file_path":sys.argv[1]},"cwd":sys.argv[2]}))' "$FIXHOME/.claude/hooks/tier-guard.cjs" "$REAL_REPO" | HOME="$FIXHOME" GSD_MEMTRACE_GUARD_LOG=0 node "$GUARD" 2>/dev/null); RC=$?
check "1.6.0: Read ~/.claude/hooks/*.cjs (never-indexed root) -> allow" "$ALLOW_CHECK"

runtool "{\"file_path\":\"$REAL_REPO/CONTEXT.md\"}" Read "$REAL_REPO"
check "1.6.0: Read CONTEXT.md (non-source file in repo) -> allow" "$ALLOW_CHECK"

SPAN_T=$(mktemp)
python3 - "$SPAN_T" "$WT_FILE" <<'PY'
import json,sys
out,f=sys.argv[1],sys.argv[2]
a={"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","name":"mcp__memtrace__get_source_window","input":{"file_path":"scripts/ci-timeout-report.cjs"}}]}}
u={"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":[{"type":"text","text":"**get_source_window**"},{"type":"text","text":json.dumps({"resolved_path":f,"start_line":100,"end_line":150})}]}]}}
open(out,"w").write(json.dumps(a)+"\n"+json.dumps(u)+"\n")
PY
spanread() { # spanread <extra-json-fields> <file> [transcript]
  local extra="$1" file="$2" tr="${3:-$SPAN_T}"
  run "$(python3 -c 'import json,sys;d={"tool_name":"Read","tool_input":dict({"file_path":sys.argv[2]},**json.loads(sys.argv[1])),"cwd":sys.argv[4],"transcript_path":sys.argv[3]};print(json.dumps(d))' "$extra" "$file" "$tr" "$WT_A")"
}
spanread '{"offset":100,"limit":51}' "$WT_FILE"
check "1.6.0 SPAN: offset=start, end=end_line exactly -> allow" "$ALLOW_CHECK"
spanread '{"offset":100,"limit":52}' "$WT_FILE"
check "1.6.0 SPAN: end = end_line+1 -> deny" "$DENY_CHECK"
spanread '{"offset":99,"limit":10}' "$WT_FILE"
check "1.6.0 SPAN: offset = start-1 -> deny" "$DENY_CHECK"
spanread '{"offset":120,"limit":5}' "$WT_FILE"
check "1.6.0 SPAN: fully inside -> allow" "$ALLOW_CHECK"
spanread '{}' "$WT_FILE"
check "1.6.0 SPAN: no offset/limit even though transcript mentions the file -> deny" "$DENY_CHECK"
spanread '{"offset":120}' "$WT_FILE"
check "1.6.0 SPAN: offset without limit -> deny" "$DENY_CHECK"
spanread '{"offset":120,"limit":5}' "$REAL_REPO/scripts/ci-timeout-report.cjs"
check "1.6.0 SPAN: different file, same basename -> deny" "$DENY_CHECK"
echo "=== 1.7.1: codegraph_node FILE-mode read counts as the read ==="
CG_T=$(mktemp)
# cgtr <transcript> <tool_use input json> <result text>
cgtr() {
  python3 - "$1" "$2" "$3" <<'PY'
import json,sys
out,inp,txt=sys.argv[1],json.loads(sys.argv[2]),sys.argv[3]
a={"type":"assistant","message":{"content":[{"type":"tool_use","id":"c1","name":"mcp__codegraph__codegraph_node","input":inp}]}}
u={"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"c1","content":[{"type":"text","text":txt}]}]}}
open(out,"w").write(json.dumps(a)+"\n"+json.dumps(u)+"\n")
PY
}
CG_PART=$'**scripts/ci-timeout-report.cjs** \xe2\x80\x94 300 lines, 4 symbols\n\n100\tx\n\n(lines 100\xe2\x80\x93150 of 300 \xe2\x80\x94 pass `offset`/`limit` for another range)'
CG_WHOLE=$'**scripts/ci-timeout-report.cjs** \xe2\x80\x94 300 lines, 4 symbols\n\n1\tx'
cgread() { # cgread <file> <cwd> <extra-json>
  run "$(python3 -c 'import json,sys;print(json.dumps({"tool_name":"Read","tool_input":dict({"file_path":sys.argv[1]},**json.loads(sys.argv[3])),"cwd":sys.argv[2],"transcript_path":sys.argv[4]}))' "$1" "$2" "$3" "$CG_T")"
}
cgtr "$CG_T" "{\"file\":\"scripts/ci-timeout-report.cjs\",\"offset\":100,\"limit\":51,\"projectPath\":\"$WT_A\"}" "$CG_PART"
cgread "$WT_FILE" "$WT_A" '{"offset":100,"limit":51}'
check "1.7.1 CG: worktree file, projectPath=worktree, span inside footer range -> allow" "$ALLOW_CHECK"
cgread "$WT_FILE" "$WT_A" '{"offset":100,"limit":52}'
check "1.7.1 CG: end = footer end+1 -> deny" "$DENY_CHECK"
cgread "$WT_FILE" "$WT_A" '{"offset":99,"limit":10}'
check "1.7.1 CG: offset = footer start-1 -> deny" "$DENY_CHECK"
cgread "$WT_FILE" "$WT_A" '{}'
check "1.7.1 CG: no offset/limit -> deny" "$DENY_CHECK"
cgread "$REAL_REPO/scripts/ci-timeout-report.cjs" "$WT_A" '{"offset":120,"limit":5}'
check "1.7.1 CG: same relative path, DIFFERENT checkout than projectPath -> deny" "$DENY_CHECK"
cgtr "$CG_T" '{"file":"scripts/ci-timeout-report.cjs","offset":100,"limit":51}' "$CG_PART"
cgread "$WT_FILE" "$WT_A" '{"offset":120,"limit":5}'
check "1.7.1 CG: linked worktree WITHOUT projectPath -> deny" "$DENY_CHECK"
cgread "$REAL_REPO/scripts/ci-timeout-report.cjs" "$REAL_REPO" '{"offset":120,"limit":5}'
check "1.7.1 CG: main checkout WITHOUT projectPath, span inside -> allow" "$ALLOW_CHECK"
cgtr "$CG_T" "{\"file\":\"scripts/ci-timeout-report.cjs\",\"symbol\":\"foo\",\"projectPath\":\"$WT_A\"}" "$CG_PART"
cgread "$WT_FILE" "$WT_A" '{"offset":120,"limit":5}'
check "1.7.1 CG: symbol mode is not a file read -> deny" "$DENY_CHECK"
cgtr "$CG_T" "{\"file\":\"scripts/ci-timeout-report.cjs\",\"projectPath\":\"$WT_A\"}" "$CG_WHOLE"
cgread "$WT_FILE" "$WT_A" '{"offset":1,"limit":300}'
check "1.7.1 CG: whole-file read (no footer), full range -> allow" "$ALLOW_CHECK"
cgread "$WT_FILE" "$WT_A" '{"offset":1,"limit":301}'
check "1.7.1 CG: whole-file read, limit = total+1 -> deny" "$DENY_CHECK"
rm -f "$CG_T"

echo "=== 1.6.1: subagent transcript span carve-out (payload.agent_id) ==="
SUB_ROOT=$(mktemp -d)
SUB_S1="$SUB_ROOT/proj/sess-1111"; SUB_S2="$SUB_ROOT/proj/sess-2222"
mkdir -p "$SUB_S1/subagents" "$SUB_S2/subagents"
SUB_P1="$SUB_ROOT/proj/sess-1111.jsonl"
mk_span() { # mk_span <out> <file> <start> <end>
  python3 -c 'import json,sys
out,f,s,e=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
a={"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","name":"mcp__memtrace__get_source_window","input":{"file_path":"x"}}]}}
u={"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":[{"type":"text","text":json.dumps({"resolved_path":f,"start_line":s,"end_line":e})}]}]}}
open(out,"w").write(json.dumps(a)+"\n"+json.dumps(u)+"\n")' "$1" "$2" "$3" "$4"
}
echo '{}' > "$SUB_P1"
mk_span "$SUB_S1/subagents/agent-aaa.jsonl" "$WT_FILE" 100 150
mk_span "$SUB_S1/subagents/agent-bbb.jsonl" "$WT_FILE" 300 350
mk_span "$SUB_S2/subagents/agent-aaa.jsonl" "$WT_FILE" 100 150
mk_span "$SUB_S1/subagents/agent-ccc.jsonl" "$REAL_REPO/scripts/ci-timeout-report.cjs" 100 150
subread() { # subread <extra-json> <transcript> <agent_id|"">
  run "$(python3 -c 'import json,sys
d={"tool_name":"Read","tool_input":dict({"file_path":sys.argv[4]},**json.loads(sys.argv[1])),"cwd":sys.argv[5],"transcript_path":sys.argv[2]}
if sys.argv[3]: d["agent_id"]=sys.argv[3]
print(json.dumps(d))' "$1" "$2" "$3" "$WT_FILE" "$WT_A")"
}
subread '{"offset":120,"limit":5}' "$SPAN_T" ""
check "1.6.1 (a) span in PARENT transcript, no agent_id -> allow" "$ALLOW_CHECK"
subread '{"offset":120,"limit":5}' "$SPAN_T" "aaa"
check "1.6.1 (a) span in PARENT transcript, with agent_id -> allow" "$ALLOW_CHECK"
subread '{"offset":120,"limit":5}' "$SUB_P1" "aaa"
check "1.6.1 (b) span only in calling subagent transcript -> allow" "$ALLOW_CHECK"
subread '{"offset":140,"limit":20}' "$SUB_P1" "aaa"
check "1.6.1 (c) subagent span does not cover range -> deny" "$DENY_CHECK"
subread '{"offset":120,"limit":5}' "$SUB_P1" "ccc"
check "1.6.1 (c) subagent span names a different file -> deny" "$DENY_CHECK"
subread '{"offset":120,"limit":5}' "$SUB_ROOT/proj/sess-3333.jsonl" "aaa"
check "1.6.1 (d) span only in a DIFFERENT session's subagent transcript -> deny" "$DENY_CHECK"
subread '{"offset":120,"limit":5}' "$SUB_P1" "bbb"
check "1.6.1 (e) span only in ANOTHER agent's transcript, same session -> deny" "$DENY_CHECK"
subread '{"offset":120,"limit":5}' "$SUB_P1" ""
check "1.6.1 no agent_id: sibling subagent transcripts are NOT scanned -> deny" "$DENY_CHECK"
subread '{"offset":120,"limit":5}' "$SUB_P1" "../sess-2222/subagents/agent-aaa"
check "1.6.1 path-traversal agent_id -> deny" "$DENY_CHECK"
subread '{}' "$SUB_P1" "aaa"
check "1.6.1 (f) subagent Read with no offset/limit -> deny" "$DENY_CHECK"
subread '{"offset":120}' "$SUB_P1" "aaa"
check "1.6.1 (f) subagent Read with offset but no limit -> deny" "$DENY_CHECK"
rm -rf "$SUB_ROOT"
rm -f "$SPAN_T"

# 1.7.0: deny text carries a per-tool CodeGraph CLI/MCP equivalent (README.md citations).
CG_OUT=$(printf '%s' "{\"tool_name\":\"Read\",\"cwd\":\"$REAL_REPO\",\"tool_input\":{\"file_path\":\"$REAL_REPO/src/foo.cts\"}}" | GSD_MEMTRACE_GUARD_LOG=0 node "$GUARD" 2>/dev/null)
for needle in 'codegraph query' 'codegraph node' 'codegraph callers' 'codegraph callees' 'codegraph impact' 'codegraph affected' 'codegraph explore' 'README.md:'; do
  if printf '%s' "$CG_OUT" | grep -qF "$needle"; then pass "1.7.0 deny text names: $needle"; else fail "1.7.0 deny text names: $needle" "missing"; fi
done
if printf '%s' "$CG_OUT" | grep -qF 'there is no supported CLI'; then fail "1.7.0 stale 'no CLI' claim removed" "still present"; else pass "1.7.0 stale 'no CLI' claim removed"; fi

echo "=== 1.8.0 / 1.10.0: Memtrace-first routing, quota-blocked state, no-index allow ==="
qs_block() { # qs_block <minutes-from-now>
  node -e 'const m=+process.argv[1];require("fs").writeFileSync(process.env.MEMTRACE_QUOTA_STATE,JSON.stringify({blocked:true,ts:Date.now(),until:Date.now()+m*60000,untilIso:new Date(Date.now()+m*60000).toISOString()}))' -- "$1"
}
qs_clear() { rm -f "$MEMTRACE_QUOTA_STATE"; }
RD_JSON() { python3 -c 'import json,sys;print(json.dumps({"tool_name":"Read","tool_input":{"file_path":sys.argv[1]},"cwd":sys.argv[2],"transcript_path":sys.argv[3]}))' "$1" "$2" "${3:-}"; }
SRC="$REAL_REPO/src/foo.cts"
OUTTXT() { printf '%s' "$OUT" | python3 -c 'import json,sys;d=json.load(sys.stdin);h=d["hookSpecificOutput"];print(h.get("permissionDecisionReason","")+" "+d.get("systemMessage",""))'; }

# 1.10.0: while Memtrace is available the deny text leads with it and CodeGraph is the fallback
qs_clear
run "$(RD_JSON "$SRC" "$REAL_REPO")"
check "1.8.0 not blocked, no index: still deny (Memtrace not known unavailable)" "$DENY_CHECK"
T=$(OUTTXT)
if printf '%s' "$T" | grep -qF "RUN THIS INSTEAD (one step, then continue): mcp__memtrace__get_source_window with file_path \"$SRC\""; then pass "1.10.0 available: the first step is the Memtrace call for that file"; else fail "1.10.0 first step" "$(printf '%s' "$T" | grep -F 'RUN THIS')"; fi
if printf '%s' "$T" | grep -qF "NO MEMTRACE TOOLS HERE: codegraph node -f '$SRC'"; then pass "1.10.0 available: the CodeGraph command is there for a session without Memtrace tools"; else fail "1.10.0 fallback line" missing; fi
for needle in get_evolution recall_decision get_api_topology find_bridge_symbols 'dead code'; do
  if printf '%s' "$T" | grep -qF "$needle"; then pass "1.10.0 Memtrace tool named: $needle"; else fail "1.10.0 Memtrace tool named: $needle" missing; fi
done
if printf '%s' "$T" | grep -qF 'codegraph-fallback-equivalents'; then fail "1.8.0 dangling doc cite removed" "still present"; else pass "1.8.0 dangling doc cite removed"; fi

# no index + Memtrace blocked -> allow with visible message
qs_block 90
run "$(RD_JSON "$SRC" "$REAL_REPO")"
check "1.8.0 no .codegraph + Memtrace blocked -> allow" "$ALLOW_CHECK"
if OUTTXT | grep -qF 'no CodeGraph index and Memtrace unavailable; reading directly; run `codegraph init`'; then pass "1.8.0 no-index allow carries the visible message"; else fail "1.8.0 no-index message" "$(OUTTXT)"; fi
run "$(python3 -c 'import json,sys;print(json.dumps({"tool_name":"Bash","tool_input":{"command":"cat src/foo.cts"},"cwd":sys.argv[1]}))' "$REAL_REPO")"
check "1.8.0 no .codegraph + blocked: Bash cat -> allow" "$ALLOW_CHECK"
run "$(RD_JSON "$WT_FILE" "$WT_A")"
check "1.8.0 no .codegraph anywhere (worktree) + blocked -> allow" "$ALLOW_CHECK"

# blocked + indexed -> still routes to CodeGraph (deny) and the text carries the return time
mkdir -p "$REAL_REPO/.codegraph"
run "$(RD_JSON "$SRC" "$REAL_REPO")"
check "1.8.0 indexed + Memtrace blocked -> deny (route to CodeGraph)" "$DENY_CHECK"
T=$(OUTTXT)
if printf '%s' "$T" | grep -qE '20[0-9]{2}-[0-9]{2}-[0-9]{2}T?[0-9: ]*|[0-9]+ ?(min|minutes) '; then pass "1.8.0 blocked deny text carries a return time"; else fail "1.8.0 return time in text" "none found (needs memtrace-quota-state codegraphRoute())"; fi
if printf '%s' "$T" | grep -qF 'codegraph query'; then pass "1.8.0 blocked deny text routes to CodeGraph CLI"; else fail "1.8.0 blocked route" missing; fi
if printf '%s' "$T" | grep -qF "RUN THIS INSTEAD (one step, then continue): codegraph node -f" && ! printf '%s' "$T" | grep -qE 'NO MEMTRACE TOOLS HERE|Memtrace first:'; then pass "1.10.0 blocked: the first step is CodeGraph and nothing sends the agent to Memtrace"; else fail "1.10.0 blocked text" "$(printf '%s' "$T" | grep -F 'RUN THIS')"; fi
run "$(RD_JSON "$WT_FILE" "$WT_A")"
check "1.8.0 worktree: index only at the main checkout (common dir) + blocked -> deny" "$DENY_CHECK"
qs_clear
run "$(RD_JSON "$SRC" "$REAL_REPO")"
check "1.8.0 indexed, not blocked -> deny" "$DENY_CHECK"
qs_block -5
rm -rf "$REAL_REPO/.codegraph"
run "$(RD_JSON "$SRC" "$REAL_REPO")"
check "1.8.0 expired block + no index -> deny (Memtrace available again)" "$DENY_CHECK"
qs_clear

# CodeGraph read proof: Bash codegraph explore|node|query and codegraph_explore MCP naming the file
CGP_T=$(mktemp)
cgp() { # cgp <tool_name> <input json> <result text>
  python3 - "$CGP_T" "$1" "$2" "$3" <<'PY'
import json,sys
out,name,inp,txt=sys.argv[1],sys.argv[2],json.loads(sys.argv[3]),sys.argv[4]
a={"type":"assistant","message":{"content":[{"type":"tool_use","id":"g1","name":name,"input":inp}]}}
u={"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"g1","content":[{"type":"text","text":txt}]}]}}
open(out,"w").write(json.dumps(a)+"\n"+json.dumps(u)+"\n")
PY
}
CGP_BODY=$'**src/foo.cts** \xe2\x80\x94 2 lines\n\n1\t// fixture src/foo.cts\n2\tline'
RDS() { run "$(python3 -c 'import json,sys;print(json.dumps({"tool_name":"Read","tool_input":dict({"file_path":sys.argv[1]},**json.loads(sys.argv[3])),"cwd":sys.argv[2],"transcript_path":sys.argv[4]}))' "$SRC" "$REAL_REPO" "$1" "$CGP_T")"; }
cgp Bash '{"command":"codegraph explore src/foo.cts"}' "$CGP_BODY"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: Bash codegraph explore naming the file -> allow" "$ALLOW_CHECK"
cgp Bash '{"command":"codegraph node -f src/foo.cts --offset 1 --limit 2"}' "$CGP_BODY"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: Bash codegraph node -f --offset/--limit covering -> allow" "$ALLOW_CHECK"
RDS '{"offset":1,"limit":3}'
check "1.8.0 proof: explicit CLI span does not cover the Read -> deny" "$DENY_CHECK"
cgp Bash '{"command":"codegraph query foo"}' "$CGP_BODY"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: codegraph query that does not name the file -> deny" "$DENY_CHECK"
cgp Bash '{"command":"codegraph explore src/other.cts"}' "$CGP_BODY"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: codegraph explore naming a different file -> deny" "$DENY_CHECK"
cgp mcp__codegraph__codegraph_explore '{"query":"show src/foo.cts"}' "$CGP_BODY"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: codegraph_explore MCP naming the file -> allow" "$ALLOW_CHECK"
cgp mcp__codegraph__codegraph_explore '{"query":"how does auth work"}' "$CGP_BODY"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: codegraph_explore MCP not naming the file -> deny" "$DENY_CHECK"
cgp Bash '{"command":"echo codegraph explore src/foo.cts > /dev/null; true"}' "x"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: empty/short result is not a proof -> deny" "$DENY_CHECK"
cgp Bash '{"command":"grep foo src/foo.cts"}' "$CGP_BODY"
RDS '{"offset":1,"limit":2}'
check "1.8.0 proof: a non-codegraph Bash call is not a proof -> deny" "$DENY_CHECK"
rm -f "$CGP_T"

# ---------------------------------------------------------------------------
# 1.9.0 (issue #41): edits need a lookup, scripted writes count as edits, a trimmed retry is denied.
# ---------------------------------------------------------------------------
W_T="$QS_DIR/w-session.jsonl"
W_HOME=$(mktemp -d)
# wrec <ToolName> <input-json> <result-text> [is_error]: transcript with one finished call
wrec() {
  python3 - "$W_T" "$1" "$2" "$3" "${4:-0}" "$REAL_REPO" <<'PY'
import json,sys
p,tool,inp,res,err,cwd=sys.argv[1:7]
with open(p,"w") as f:
    f.write(json.dumps({"type":"assistant","cwd":cwd,"message":{"role":"assistant","content":[{"type":"tool_use","id":"t1","name":tool,"input":json.loads(inp)}]}})+"\n")
    f.write(json.dumps({"type":"user","cwd":cwd,"message":{"role":"user","content":[{"type":"tool_result","tool_use_id":"t1","is_error":err=="1","content":res}]}})+"\n")
PY
}
wnone() { printf '{"type":"user","message":{"role":"user","content":"go"}}\n' > "$W_T"; }
# wrun <ToolName> <input-json> [session] : run with the session transcript attached and logging on
wrun() {
  local pl
  pl=$(python3 -c 'import json,sys; print(json.dumps({"tool_name":sys.argv[1],"tool_input":json.loads(sys.argv[2]),"cwd":sys.argv[3],"session_id":sys.argv[4],"transcript_path":sys.argv[5]}))' "$1" "$2" "$REAL_REPO" "${3:-w}" "$W_T")
  OUT=$(printf '%s' "$pl" | env -u GSD_MEMTRACE_GUARD_OFF HOME="$W_HOME" node "$GUARD" 2>/dev/null)
}
wbash() { wrun Bash "$(python3 -c 'import json,sys; print(json.dumps({"command":sys.argv[1]}))' "$1")" "${2:-w$RANDOM$RANDOM}"; }
SPAN_BODY=$'// fixture src/foo.cts\nline\nmore than twenty characters'
PY_HEREDOC=$'python3 - <<\'PY\'\np = "src/foo.cts"\ns = open(p).read()\ns = s.replace("a", "b")\nopen(p, "w").write(s)\nPY'

for T in Edit MultiEdit Write; do
  wnone; wrun $T '{"file_path":"src/foo.cts"}'
  check "1.9.0 $T on an indexed file nobody looked up -> deny" "$DENY_CHECK"
  wrec Bash '{"command":"codegraph node -f src/foo.cts --offset 1 --limit 2"}' "$SPAN_BODY"
  wrun $T '{"file_path":"src/foo.cts"}'
  check "1.9.0 $T after a CodeGraph read -> allow" "$ALLOW_CHECK"
done
wnone; wrun Write '{"file_path":"src/brand-new.cts"}'
check "1.9.0 Write of a NEW file -> allow" "$ALLOW_CHECK"
wnone; wrun Edit '{"file_path":"README.md"}'
check "1.9.0 Edit of a non-source file -> allow" "$ALLOW_CHECK"
wrec Read '{"file_path":"src/foo.cts"}' "$SPAN_BODY"; wrun Edit '{"file_path":"src/foo.cts"}'
check "1.9.0 Edit after a successful Read -> allow" "$ALLOW_CHECK"
wrec Read '{"file_path":"src/foo.cts"}' "denied" 1; wrun Edit '{"file_path":"src/foo.cts"}'
check "1.9.0 Edit after a DENIED Read -> deny" "$DENY_CHECK"
wrec Write '{"file_path":"src/foo.cts"}' "ok"; wrun Edit '{"file_path":"src/foo.cts"}'
check "1.9.0 Edit of a file this session wrote -> allow" "$ALLOW_CHECK"
wrec Bash '{"command":"codegraph node -f src/io.cts --offset 1 --limit 2"}' "$SPAN_BODY"; wrun Edit '{"file_path":"src/foo.cts"}'
check "1.9.0 Edit after looking up a DIFFERENT file -> deny" "$DENY_CHECK"
wrec mcp__memtrace__get_source_window '{"file_path":"src/foo.cts"}' "{\"resolved_path\":\"$REAL_REPO/src/foo.cts\",\"start_line\":1,\"end_line\":2}"
wrun Edit '{"file_path":"src/foo.cts"}'
check "1.9.0 Edit after a Memtrace source window -> allow" "$ALLOW_CHECK"

# A scripted write is an edit.
wd() { wnone; wbash "$2"; check "1.9.0 no lookup, $1 -> deny" "$DENY_CHECK"
  wrec Bash '{"command":"codegraph node -f src/foo.cts --offset 1 --limit 2"}' "$SPAN_BODY"; wbash "$2"
  check "1.9.0 after a lookup, $1 -> allow" "$ALLOW_CHECK"; }
wd "python heredoc write" "$PY_HEREDOC"
wd "python heredoc write after cd" "cd $REAL_REPO && $PY_HEREDOC"
wd "python -c write_text" "python3 -c \"from pathlib import Path; p=Path('src/foo.cts'); p.write_text(p.read_text().replace('a','b'))\""
wd "python loop over a list" $'python3 - <<EOF\nfor f in ["src/foo.cts"]:\n    s=open(f).read()\n    open(f,"w").write(s)\nEOF'
wd "python argv path" $'python3 - src/foo.cts <<EOF\nimport sys\np=sys.argv[1]\ns=open(p).read()\nopen(p,"w").write(s)\nEOF'
wd "node -e writeFileSync" "node -e \"const fs=require('fs');fs.writeFileSync('src/foo.cts','x')\""
wd "sed -i" "sed -i 's/a/b/' src/foo.cts"
wd "sed -i '' (macOS form)" "sed -i '' 's|a|b|; s/c/d/' src/foo.cts"
wd "perl -pi -e" "perl -pi -e 's/a/b/' src/foo.cts"
wd "append redirect" "echo x >> src/foo.cts"
wd "tee" "printf x | tee src/foo.cts"
wd "sed -i inside bash -c" "bash -c \"sed -i 's/a/b/' src/foo.cts\""

# Not edits of an existing source file.
wa() { wnone; wbash "$2"; check "1.9.0 $1 -> allow" "$ALLOW_CHECK"; }
wa "heredoc writing a NEW file" $'cat > src/new-file.cts <<EOF\nexport const a = 1;\nEOF'
wa "python writing a markdown file" $'python3 - <<EOF\nopen("README.md","w").write("x")\nEOF'
wa "python that only prints" "python3 -c \"print('src/foo.cts')\""
wa "a commit message naming a source file" "git commit -m 'write src/foo.cts > later'"
wa "stderr to /dev/null" "npm test 2>/dev/null"

# With neither tool, an edit is allowed with a note (same rule as reads).
wnone
OUT=$(python3 -c 'import json,sys; print(json.dumps({"tool_name":"Edit","tool_input":{"file_path":"src/foo.cts"},"cwd":sys.argv[1],"session_id":"q","transcript_path":sys.argv[2]}))' "$REAL_REPO" "$W_T" \
  | MEMTRACE_CLAUDE_JSON=/nonexistent GSD_MEMTRACE_AVAILABLE=0 HOME="$W_HOME" node "$GUARD" 2>/dev/null)
check "1.9.0 Memtrace not available, no CodeGraph index: Edit -> allow" "$ALLOW_CHECK"

# Not connected (no marker file, no MCP config) with a CodeGraph index: deny, and route to CodeGraph.
mkdir -p "$REAL_REPO/.codegraph"
printf '{}' > "$QS_DIR/none.json"
OUT=$(python3 -c 'import json,sys; print(json.dumps({"tool_name":"Read","tool_input":{"file_path":"src/foo.cts"},"cwd":sys.argv[1],"session_id":"q2","transcript_path":sys.argv[2]}))' "$REAL_REPO" "$W_T" \
  | MEMTRACE_CLAUDE_JSON="$QS_DIR/none.json" HOME="$W_HOME" node "$GUARD" 2>/dev/null)
if printf '%s' "$OUT" | grep -q '"deny"' && printf '%s' "$OUT" | grep -qi 'codegraph' && printf '%s' "$OUT" | grep -qi 'not installed\|not connected\|unavailable\|not configured'; then
  pass "1.9.0 Memtrace never installed: the denial says so and names CodeGraph"
else fail "1.9.0 Memtrace never installed: the denial says so and names CodeGraph" "$(printf '%s' "$OUT" | cut -c1-300)"; fi
rm -rf "$REAL_REPO/.codegraph"

# Trimmed retry: denied, then the same command with the offending part dropped.
FULL='npm run build && wc -l dist/out.txt && cat src/foo.cts'
TRIM='npm run build && wc -l dist/out.txt'
wnone; wbash "$FULL" r1; check "1.9.0 retry setup: first command -> deny" "$DENY_CHECK"
wbash "$TRIM" r1; check "1.9.0 a trimmed copy in the same second is a parallel call -> allow" "$ALLOW_CHECK"
sleep 1.1
wbash "$TRIM" r1; check "1.9.0 trimmed retry -> deny" "$DENY_CHECK"
wbash "$TRIM" r1; check "1.9.0 trimmed retry, again -> deny" "$DENY_CHECK"
wbash "$TRIM" other; check "1.9.0 the same words in ANOTHER session -> allow" "$ALLOW_CHECK"
wbash 'git status' r1; check "1.9.0 an unrelated command after a denial -> allow" "$ALLOW_CHECK"
wbash 'codegraph node -f src/foo.cts --offset 1 --limit 2' r1; check "1.9.0 the lookup itself -> allow" "$ALLOW_CHECK"
wbash "$TRIM" r1; check "1.9.0 trimmed command after a lookup -> allow" "$ALLOW_CHECK"
wnone; wbash "$FULL" r2; sleep 1.1
OUT=$(python3 -c 'import json,sys; print(json.dumps({"tool_name":"Bash","tool_input":{"command":sys.argv[1]},"cwd":sys.argv[2],"session_id":"r2","transcript_path":sys.argv[3]}))' "$TRIM" "$REAL_REPO" "$W_T" \
  | GSD_MEMTRACE_RETRY_DENY_SECONDS=0 HOME="$W_HOME" node "$GUARD" 2>/dev/null)
check "1.9.0 GSD_MEMTRACE_RETRY_DENY_SECONDS=0 -> logged only" "$ALLOW_CHECK"
rm -rf "$W_HOME"
rm -rf "$QS_DIR"

echo
echo "memtrace-first-guard suite: $((N-F))/$N passed"
[ $F -eq 0 ] && exit 0 || exit 1
