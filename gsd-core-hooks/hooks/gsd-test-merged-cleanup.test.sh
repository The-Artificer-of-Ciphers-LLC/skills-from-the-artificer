#!/usr/bin/env bash
# Behavioral suite for gsd-test-merged-cleanup.cjs: what it deletes and, above all, what it must keep.
#   bash gsd-core-hooks/hooks/gsd-test-merged-cleanup.test.sh
# Nothing real is read or removed: every case gets a new home folder and repo under one mktemp folder,
# the script only ever runs with HOME pointing there, and `gh` and `lsof` are stubs.
set -uo pipefail
cd "$(dirname "$0")" || exit 1
HOOK=$PWD/gsd-test-merged-cleanup.cjs
WRITER=$PWD/gsd-verify-and-record.cjs
T=$(cd "$(mktemp -d "${TMPDIR:-/tmp}/merged-cleanup-test.XXXXXX")" && pwd -P) || exit 1
case "$T" in */merged-cleanup-test.??????) ;; *) echo "no throwaway folder, refusing to run"; exit 1 ;; esac
trap 'rm -rf "${T:?}"' EXIT
N=0; F=0; CASE=0
ok() { N=$((N+1)); if [ "$2" = 0 ]; then echo "PASS  $1"; else F=$((F+1)); echo "FAIL  $1"; fi; }
gone() { [ ! -e "$2" ] && [ ! -L "$2" ]; ok "$1" $?; }
kept() { [ -e "$2" ]; ok "$1" $?; }

mkdir "$T/bin"
cat > "$T/bin/gh" <<'STUB_GH'
#!/usr/bin/env bash
# gh pr list --repo R --head B ...: prints $STUB/gh/<R>__<B>.json with slashes as _, or [].
echo "$*" >> "$STUB/gh.calls"
f="$STUB/gh/$(printf '%s__%s' "$4" "$6" | tr / _)"
[ -e "$f.fail" ] && { echo "HTTP 502" >&2; exit 1; }
[ -e "$f.json" ] && cat "$f.json" || echo '[]'
STUB_GH
cat > "$T/bin/lsof" <<'STUB_LSOF'
#!/usr/bin/env bash
[ -e "$STUB/lsof.fail" ] && exit 1
printf 'p1\nfcwd\nn/\n'; [ -e "$STUB/cwds" ] && sed 's/^/n/' "$STUB/cwds"; exit 0
STUB_LSOF
chmod +x "$T/bin/gh" "$T/bin/lsof"

# The only way anything below runs the script, the writer or git: the case's own home, nothing inherited.
boxed() { env -i HOME="$H" STUB="$STUB" PATH="$T/bin:$PATH" GIT_CONFIG_NOSYSTEM=1 "$@"; }
g() { boxed git -C "$R" "$@"; }
sweep() { (cd "${CD:-$R}" && boxed node "$HOOK" sweep --force "$@"); }

hours() { node -e 'console.log(new Date(Date.now()+Number(process.argv[1])*3600e3).toISOString())' -- "$1"; }
age() { node -e 'const t=Date.now()/1000-process.argv[2]*86400;require("fs").utimesSync(process.argv[1],t,t)' "$1" "$2"; } # days
stub() { printf '%s/gh/%s' "$STUB" "$(printf '%s__%s' "${2:-open-gsd/gsd-core}" "$1" | tr / _)"; }
merged() { printf '[{"number":7,"mergedAt":"%s","headRefOid":"%s"}]' "$(hours "$3")" "$2" > "$(stub "$1").json"; } # branch oid hours
id() { printf '%08d-1111-2222-3333-444444444444' "$1"; }
rec() { # n branch recorded-hours [dump] [repo]
  mkdir -p "$S/runs/$(id "$1")" "$S/run-index"; echo log > "$S/runs/$(id "$1")/out.log"
  printf '{"run_id":"%s","head":"abc","branch":"%s","repo":"%s","recorded_at":"%s","outcome":"passed","dump":%s}\n' \
    "$(id "$1")" "$2" "${5:-open-gsd/gsd-core}" "$(hours "$3")" "${4:-null}" > "$S/run-index/$(id "$1").json"; }
fresh() { # a new home, repo and stub state; earlier ones stay until the end
  CASE=$((CASE+1)); C="$T/case$CASE"; H="$C/home"; STUB="$C/stub"; R="$H/gsd-core"; W="$R/.claude/worktrees"
  S="$H/.local/state/gsd-test"; GHC="$H/.cache/gh"
  mkdir -p "$STUB/gh" "$S/wrapper-failures" "$GHC" "$R"
  printf '[user]\n\tname = t\n\temail = t@example.invalid\n[init]\n\tdefaultBranch = next\n' > "$H/.gitconfig"
  g init -q; g remote add origin https://github.com/open-gsd/gsd-core.git
  echo .claude/ > "$R/.gitignore"; echo one > "$R/a"; g add .; g commit -qm base; }
commit() { echo "$2" > "$W/$1/$2"; boxed git -C "$W/$1" add "$2"; boxed git -C "$W/$1" commit -qm "$2"; }
wt() { g worktree add -q -b "$1" "$W/$1" 2>/dev/null; commit "$1" "f-$1"; age "$R/.git/worktrees/$1/commondir" 2; } # added 2 days ago
tip() { g rev-parse "$1"; }
branch() { g show-ref --verify --quiet "refs/heads/$1"; }
ZERO=0000000000000000000000000000000000000000

# 1. Run data -------------------------------------------------------------------------------------
fresh
echo dump > "$S/wrapper-failures/d1.log"; echo keep > "$S/precious.log"; echo keep > "$H/outside.log"
merged fix/done $ZERO -1
rec 1 fix/done -5 "\"$S/wrapper-failures/d1.log\""
rec 2 fix/done 0
rec 3 fix/open -5
rec 4 fix/gherr -5; touch "$(stub fix/gherr).fail"
rec 5 fix/badjson -5; echo 'not json' > "$(stub fix/badjson).json"
rec 6 fix/notarray -5; echo '{"message":"x"}' > "$(stub fix/notarray).json"
rec 7 fix/done -5 null other/repo
rec 8 fix/done -5 "\"$H/outside.log\""
rec 9 fix/done -5 "\"$S/wrapper-failures/../precious.log\""
mkdir -p "$S/runs/$(id 20)"
sweep >/dev/null; ok "exits 0" $?
gone "merged branch: run removed" "$S/runs/$(id 1)"
gone "merged branch: index record removed" "$S/run-index/$(id 1).json"
gone "merged branch: its failure dump removed" "$S/wrapper-failures/d1.log"
kept "reused branch name: a run recorded after the merge is kept" "$S/runs/$(id 2)/out.log"
kept "reused branch name: its record is kept" "$S/run-index/$(id 2).json"
kept "no merged PR: run kept" "$S/runs/$(id 3)"
kept "gh error: run kept" "$S/runs/$(id 4)"
kept "gh prints something that is not JSON: run kept" "$S/runs/$(id 5)"
kept "gh prints JSON that is not a list: run kept" "$S/runs/$(id 6)"
kept "same branch name in another repo: run kept" "$S/runs/$(id 7)"
gone "merged run with a dump path elsewhere: run removed" "$S/runs/$(id 8)"
kept "a dump path outside wrapper-failures is never deleted" "$H/outside.log"
kept "a dump path that climbs out of wrapper-failures is never deleted" "$S/precious.log"
kept "run with no index record is never touched" "$S/runs/$(id 20)"
gone "lock released" "$S/merged-cleanup.lock"

# 2. Malformed records -----------------------------------------------------------------------------
fresh; merged fix/done $ZERO -1; mkdir -p "$S/run-index" "$S/runs/keep"
bad() { printf '%s' "$2" > "$S/run-index/$1.json"; }
P='"branch":"fix/done","repo":"open-gsd/gsd-core"'; AT="\"recorded_at\":\"$(hours -5)\""
bad "$(id 1)" '{ truncated'
bad "$(id 2)" null
bad "$(id 3)" "{\"run_id\":\"$(id 99)\",$P,$AT}"
bad ".." "{\"run_id\":\"..\",$P,$AT}"
bad "$(id 4)" "{\"run_id\":\"$(id 4)\",$P,\"recorded_at\":\"soon\"}"
bad "$(id 5)" "{\"run_id\":\"$(id 5)\",$P}"
bad "$(id 6)" "{\"run_id\":\"$(id 6)\",\"branch\":\"HEAD\",\"repo\":\"open-gsd/gsd-core\",$AT}"
bad "$(id 7)" "{\"run_id\":\"$(id 7)\",\"branch\":\"a b\",\"repo\":\"open-gsd/gsd-core\",$AT}"
bad "$(id 8)" "{\"run_id\":\"$(id 8)\",\"branch\":null,\"repo\":\"open-gsd/gsd-core\",$AT}"
for i in 3 4 5 6 7 8 99; do mkdir -p "$S/runs/$(id $i)"; done
BEFORE=$(cd "$S" && find run-index runs | sort); sweep >/dev/null; AFTER=$(cd "$S" && find run-index runs | sort)
[ "$BEFORE" = "$AFTER" ]; ok "malformed records: none is acted on or deleted" $?
[ ! -e "$STUB/gh.calls" ]; ok "malformed records: gh is not even asked" $?

# 3. Worktrees and branches ------------------------------------------------------------------------
fresh; mkdir "$C/nm"; echo x > "$C/nm/pkg"
wt done; merged done "$(tip done)" -1; ln -s "$C/nm" "$W/done/node_modules"
wt behind; commit behind later; merged behind "$(tip behind)" -1; boxed git -C "$W/behind" reset -q --hard HEAD~1
wt ahead; merged ahead "$(tip ahead)" -1; commit ahead local
wt modified; merged modified "$(tip modified)" -1; echo edit >> "$W/modified/a"
wt untracked; merged untracked "$(tip untracked)" -1; echo new > "$W/untracked/new"
wt inuse; merged inuse "$(tip inuse)" -1; mkdir "$W/inuse/src"; echo "$W/inuse/src" > "$STUB/cwds"
wt inuse2; merged inuse2 "$(tip inuse2)" -1; echo "$W/inuse2" >> "$STUB/cwds"
wt locked; merged locked "$(tip locked)" -1; ln -s "$C/nm" "$W/locked/node_modules"; g worktree lock "$W/locked"
wt open
wt gherr; touch "$(stub gherr).fail"
wt reused; merged reused "$(tip reused)" -72
wt gonehead; merged gonehead 1111111111111111111111111111111111111111 -1; g remote set-url origin "$C/nowhere/gsd-core"
g worktree add -q --detach "$W/detached" 2>/dev/null
g worktree add -q -b outside "$H/outside" 2>/dev/null; merged outside "$(tip outside)" -1; age "$R/.git/worktrees/outside/commondir" 2
merged next "$(tip next)" -1
sweep --dry-run > "$C/dry"; kept "--dry-run removes no worktree" "$W/done"
grep -q "would remove worktree=$W/done" "$C/dry"; ok "--dry-run names what it would remove" $?
sweep >/dev/null
gone "merged worktree removed" "$W/done"; ! branch done; ok "its branch removed" $?
kept "a linked node_modules folder keeps its contents" "$C/nm/pkg"
gone "worktree behind the merged head removed" "$W/behind"
kept "local commits past the merged head: worktree kept" "$W/ahead/local"; branch ahead; ok "local commits past the merged head: branch kept" $?
kept "modified file: worktree kept" "$W/modified"
kept "untracked file: worktree kept" "$W/untracked/new"
kept "a process working in a subfolder: worktree kept" "$W/inuse"
kept "a process working in the worktree itself: kept" "$W/inuse2"
kept "locked worktree: kept, node_modules link intact" "$W/locked/node_modules"
kept "no merged PR: worktree kept" "$W/open"
kept "gh error: worktree kept" "$W/gherr"
kept "worktree added after the merge under a reused branch name: kept" "$W/reused"
kept "merged head cannot be fetched: worktree kept" "$W/gonehead"
kept "detached worktree kept" "$W/detached"
kept "worktree outside .claude/worktrees kept" "$H/outside"
kept "main checkout kept" "$R/a"; branch next; ok "main checkout's branch kept" $?
: > "$STUB/cwds"; touch "$STUB/lsof.fail"; sweep >/dev/null; kept "lsof cannot run: worktree kept" "$W/inuse"
mv "$STUB/lsof.fail" "$STUB/lsof.works"; sweep >/dev/null; gone "the process has left: worktree removed" "$W/inuse"

# 4. Old gh logs, old dumps, gc ----------------------------------------------------------------------
fresh
for f in run-log-1.zip run-log-2.zip other.zip; do echo z > "$GHC/$f"; done; mkdir "$GHC/run-log-3.zip"
age "$GHC/run-log-1.zip" 8; age "$GHC/run-log-2.zip" 6; age "$GHC/run-log-3.zip" 8; age "$GHC/other.zip" 8
for f in old.log named.log old.txt young.log; do echo d > "$S/wrapper-failures/$f"; done
for f in old.log named.log old.txt; do age "$S/wrapper-failures/$f" 8; done
rec 1 fix/open -200 "\"$S/wrapper-failures/named.log\""
sweep >/dev/null
gone "gh run log older than 7 days removed" "$GHC/run-log-1.zip"
kept "younger gh run log kept" "$GHC/run-log-2.zip"
kept "another file in the gh cache kept" "$GHC/other.zip"
kept "a folder named like a run log kept" "$GHC/run-log-3.zip"
gone "failure dump older than 7 days removed" "$S/wrapper-failures/old.log"
kept "old dump that a kept record names is kept" "$S/wrapper-failures/named.log"
kept "young dump kept" "$S/wrapper-failures/young.log"
kept "a file that is not a .log kept" "$S/wrapper-failures/old.txt"
(cd "$R" && boxed node -e '
  const m = require(process.argv[1]), root = process.argv[2];
  const under = m.gitGcAuto(root, 1e6), dry = m.gitGcAuto(root, 0, { dryRun: true }), over = m.gitGcAuto(root, 0);
  process.exit(!under.ran && !dry.ran && over.ran && over.exit === 0 ? 0 : 1)' "$HOOK" "$R") >/dev/null
ok "gc runs only past the threshold, never in a dry run" $?

# 5. Rate limit and lock -------------------------------------------------------------------------------
fresh; merged fix/done $ZERO -1; (cd "$R" && boxed node "$HOOK" sweep); rec 1 fix/done -5; (cd "$R" && boxed node "$HOOK" sweep)
kept "second sweep within 10 minutes does nothing" "$S/runs/$(id 1)"
echo $$ > "$S/merged-cleanup.lock"; sweep >/dev/null; kept "another live sweep holds the lock: nothing removed" "$S/runs/$(id 1)"
kept "a live sweep's lock is left alone" "$S/merged-cleanup.lock"
echo 99999999 > "$S/merged-cleanup.lock"; sweep >/dev/null; gone "a dead sweep's lock does not block the next one" "$S/runs/$(id 1)"

# 6. Which repo ------------------------------------------------------------------------------------------
seed() { fresh; wt done; merged done "$(tip done)" -1; rec 1 done -5; echo z > "$GHC/run-log-1.zip"; age "$GHC/run-log-1.zip" 8; mkdir "$H/plain"; }
seed; BEFORE=$(find "$H" | sort); CD="$H/plain" sweep >/dev/null; RC=$?
[ $RC = 0 ] && [ "$BEFORE" = "$(find "$H" | sort)" ]; ok "outside any repo: exits 0, deletes and writes nothing" $?
boxed git init -q "$H/other"; boxed git -C "$H/other" remote add origin https://github.com/open-gsd/other.git
BEFORE=$(find "$H" | sort); CD="$H/other" sweep >/dev/null; [ "$BEFORE" = "$(find "$H" | sort)" ]; ok "in another repo: deletes and writes nothing" $?
wt side; CD="$W/side" sweep >/dev/null; gone "from inside a linked worktree: cleans the main checkout's worktrees" "$W/done"
seed; mkdir -p "$R/.claude/hooks"; cp "$HOOK" "$R/.claude/hooks/hook.cjs"
(cd "$H/plain" && boxed node "$R/.claude/hooks/hook.cjs" sweep --force) >/dev/null
gone "installed in <gsd-core>/.claude/hooks: works from any folder" "$W/done"
seed; (cd "$H/plain" && boxed GSD_CLEANUP_REPO_ROOT="$R" node "$HOOK" sweep --force) >/dev/null
gone "GSD_CLEANUP_REPO_ROOT names the checkout" "$W/done"

# 7. As a hook, and with the real writer ------------------------------------------------------------------
seed; OUT=$(cd "$R" && echo '{"hook_event_name":"Stop"}' | boxed node "$HOOK"); RC=$?
[ $RC = 0 ] && [ -z "$OUT" ]; ok "hook mode: exits 0 and prints nothing" $?
for _ in $(seq 1 100); do grep -q summary "$S/merged-cleanup.log" 2>/dev/null && break; sleep 0.1; done
gone "hook mode: the background sweep does the work" "$W/done"
fresh; g checkout -q -b fix/real
cat > "$T/bin/gsd-test" <<STUB_GT
#!/usr/bin/env bash
mkdir -p "$S/runs/$(id 5)"; echo "log: $S/runs/$(id 5)/out.log"; echo '{"type":"verdict","outcome":"failed"}'; exit 1
STUB_GT
chmod +x "$T/bin/gsd-test"; (cd "$R" && boxed node "$WRITER" --head "$(tip HEAD)") > "$C/writer" 2>&1
kept "gsd-verify-and-record wrote a record" "$S/run-index/$(id 5).json"
DUMP=$(find "$S/wrapper-failures" -name '*.log' | head -1); [ -n "$DUMP" ]; ok "gsd-verify-and-record wrote a dump" $?
merged fix/real "$(tip fix/real)" 1; sweep >/dev/null
gone "its record is understood: run removed" "$S/runs/$(id 5)"; gone "its record is understood: dump removed" "${DUMP:-$T}"

echo "---- $((N-F))/$N passed"; [ "$F" -eq 0 ]
