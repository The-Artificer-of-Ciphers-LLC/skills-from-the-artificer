#!/usr/bin/env bash
# Behavioral suite for run-incomplete-guard.cjs: the bug queue (cwd and main checkout) and feature run files.
#   bash claude-guards/hooks/run-incomplete-guard.test.sh
set -uo pipefail
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR
cd "$(dirname "$0")" || exit 1
HOOK=$PWD/run-incomplete-guard.cjs
D=$(mktemp -d); D=$(cd "$D" && pwd -P); trap 'rm -rf "$D"' EXIT
export GIT_CEILING_DIRECTORIES=$D
R=$D/repo; W=$D/wt; mkdir -p "$R"
git -C "$R" init -q -b main
git -C "$R" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
git -C "$R" worktree add -q -b fix/1-x "$W"
B=$R/.gsd/bug; mkdir -p "$B"
N=0; F=0
pass() { N=$((N+1)); echo "PASS  $1"; }
fail() { N=$((N+1)); F=$((F+1)); echo "FAIL  $1 -> $2"; }

stop() { # cwd [session_id, "" omits it]
  OUT=$(python3 -c 'import json,sys;d={"cwd":sys.argv[1]}
if sys.argv[2]: d["session_id"]=sys.argv[2]
print(json.dumps(d))' "$1" "${2-mine}" | node "$HOOK")
}
reset() { rm -f "$B/.stop-guard-count" "$B/HALT.md"; rm -rf "$W/.gsd" "$R/.gsd/bug/fix-1-x"; }
queue() { # dir session-json state...
  local dir=$1 s=$2 items="" head="" i=0; shift 2
  for st in "$@"; do i=$((i+1)); items="$items${items:+,}{\"issue\":$i,\"state\":\"$st\"}"; done
  [ -n "$s" ] && head="\"session\":$s,"
  mkdir -p "$dir"; printf '{%s"issues":[%s]}\n' "$head" "$items" > "$dir/queue.json"
}
blocked() { printf '%s' "$OUT" | grep -q '"decision":"block"' && printf '%s' "$OUT" | grep -qF -- "$2" && pass "$1: blocked" || fail "$1" "${OUT:-allowed}"; }
allowed() { [ -z "$OUT" ] && pass "$1: allowed" || fail "$1" "$OUT"; }

reset; queue "$B" '"mine"' merged queued; stop "$W"; blocked "worktree, own session" "$B/queue.json"
[ -f "$B/.stop-guard-count" ] && [ ! -e "$W/.gsd" ] && pass "counter is beside the main queue" || fail "counter" "not in $B"
reset; stop "$W" other; allowed "other session"
reset; stop "$W" ""; allowed "input without session_id"
reset; queue "$B" '' queued; stop "$W"; allowed "queue without a session field"
reset; stop "$W" ""; allowed "neither has a session"
reset; queue "$B" '""' queued; stop "$W" ""; allowed "empty session on both sides"
reset; queue "$B" 7 queued; stop "$W" 7; allowed "non-string session"
reset; queue "$B" '"mine"' queued; touch "$B/HALT.md"; stop "$W"; allowed "HALT.md beside the main queue"
reset; queue "$B" '"mine"' merged parked skipped closed needs-decision; stop "$W"; allowed "all terminal"
reset; printf 'not json' > "$B/queue.json"; stop "$W"; allowed "malformed main queue"
reset; queue "$B" '"mine"' in_progress; mkdir -p "$W/.gsd"; stop "$W"; blocked "worktree with a .gsd folder and no queue" "#1"

reset; queue "$B" '"mine"' queued; stop "$R"; blocked "cwd queue, own session" 'Take the next issue off .gsd/bug/queue.json and'
reset; stop "$R" other; allowed "cwd queue, other session"
[ ! -e "$B/.stop-guard-count" ] && pass "other session leaves the owner's counter alone" || fail "counter" "written by another session"
stop "$R" other; stop "$R" other; stop "$R"; blocked "owner still blocked after other sessions stopped" "#1"
reset; stop "$R" ""; allowed "cwd queue, input without session_id"
reset; queue "$B" '' queued; stop "$R"; allowed "cwd queue, no session field"
reset; queue "$W/.gsd/bug" '' merged; queue "$B" '"mine"' queued; stop "$W"; allowed "cwd queue wins over the main one"

reset; queue "$B" '"mine"' queued
stop "$W"; blocked "first stop" "#1"; stop "$W"; blocked "second stop" "#1"; stop "$W"; allowed "third stop in a row"

reset; queue "$B" '"mine"' queued; mkdir -p "$W/.gsd/bug/fix-1-x"; echo '{}' > "$W/.gsd/bug/fix-1-x/00-run.json"
stop "$W"; blocked "per-branch check comes first" 'Missing artifact: 10-diagnosis.md'
reset; queue "$B" '"mine"' merged; mkdir -p "$W/.gsd/bug/fix-1-x"; echo '{}' > "$W/.gsd/bug/fix-1-x/00-run.json"
stop "$W" other; blocked "per-branch block needs no session" 'Missing artifact: 10-diagnosis.md'
echo '{"session":"mine"}' > "$W/.gsd/bug/fix-1-x/00-run.json"; rm -f "$W/.gsd/bug/fix-1-x/.stop-guard-count"
stop "$W" other; allowed "per-branch file names another session"
stop "$W"; blocked "per-branch file names this session" 'Missing artifact: 10-diagnosis.md'

T=$W/.gsd/triage
triage() { reset; rm -f "$B/queue.json"; mkdir -p "$T"; printf '%s' "$1" > "$T/00-run.json"; }
triage '{"session":"mine"}'; stop "$W"; blocked "triage, own session" 'Missing artifact: 90-summary.md'
triage '{"session":"mine"}'; stop "$W" other; allowed "triage, other session"
[ ! -e "$T/.stop-guard-count" ] && pass "other session leaves the triage counter alone" || fail "triage counter" "written by another session"
triage '{}'; stop "$W"; allowed "triage, no session field"
triage '{"session":"mine"}'; touch "$T/90-summary.md"; stop "$W"; allowed "triage, finished"
triage '{"session":"mine"}'; queue "$B" '"other"' queued; stop "$W" other; blocked "another session's triage does not hide the own queue" "bug sweep"

reset; mkdir -p "$D/plain"; stop "$D/plain"; allowed "not a git repo"

# ---- feature lane, run files. A fake ps (the processes in $D/ps) and gh come first in PATH.
BIN=$D/bin; mkdir -p "$BIN"
cat > "$BIN/ps" <<EOF
#!/bin/sh
[ -f "$D/ps-fails" ] && exit 1
[ "\$*" = "-axo command=" ] || exit 1
cat "$D/ps"
EOF
printf '#!/bin/sh\necho %s\n' "'{\"state\":\"OPEN\"}'" > "$BIN/gh"
chmod +x "$BIN/ps" "$BIN/gh"
export PATH=$BIN:$PATH
git -C "$R" remote add origin https://github.com/o/r.git
P=$R/.gsd/phase; L=$W/.gsd/phase/fix-1-x
freset() { reset; rm -rf "$P" "$B"; rm -f "$D/ps-fails"; : > "$D/ps"; mkdir -p "$P" "$B"; }
run() { # N session state...
  local n=$1 s=$2 items="" i=0; shift 2
  for st in "$@"; do i=$((i+1)); items="$items${items:+,}{\"issue\":$n$i,\"state\":\"$st\"}"; done
  printf '{"session":"%s","issues":[%s]}\n' "$s" "$items" > "$P/run-$n.json"
}
arm() { mkdir -p "$L"; echo '{}' > "$L/00-run.json"; }

for st in queued in_progress parked; do
  freset; run 49 mine merged "$st"; stop "$W"; blocked "run file, $st entry" "#492 ($st)"
done
printf '%s' "$OUT" | grep -qF "node $(dirname "$PWD")/bin/bug-watch.cjs wait --feature 49 [logs]" && ! printf '%s' "$OUT" | grep -q HALT \
  && pass "message names the waiter, not HALT.md" || fail "message" "$OUT"
[ -f "$P/.stop-guard-count-49" ] && [ ! -e "$W/.gsd" ] && pass "counter is beside the run file" || fail "run counter" "not in $P"
stop "$R"; blocked "run file, cwd is the main checkout" "#492"
freset; run 49 mine needs-decision merged skipped closed; stop "$W"; allowed "no open entry"
freset; run 49 mine queued; echo "node /x/bug-watch.cjs wait --feature 49 /tmp/a.log" > "$D/ps"; stop "$W"; allowed "live waiter"
freset; run 49 mine queued; echo "node /x/bug-watch.cjs wait --feature=49" > "$D/ps"; stop "$W"; allowed "live waiter, = form"
for cmd in "node /x/bug-watch.cjs wait --feature 4908" "node /x/bug-watch.cjs wait --feature 4" "node /x/bug-watch.cjs status --feature 49" \
  "node /x/other.cjs wait --feature 49" "node /x/bug-watch.cjs waiting --feature 49"; do
  freset; run 49 mine queued; echo "$cmd" > "$D/ps"; stop "$W"; blocked "no waiter: ${cmd#node /x/}" "#491"
done
freset; run 49 mine queued; touch "$D/ps-fails"; stop "$W"; allowed "ps fails"
freset; run 49 mine queued; yes "some other process line" | head -100000 > "$D/ps"; stop "$W"; blocked "ps output over 1 MB" "#491"
freset; printf '{"issues":[{"issue":1,"state":"queued"}]}' > "$P/run-49.json"; arm; stop "$W" ""; blocked "no session anywhere: as before" "Missing artifact: 40-design.md"

freset; run 49 mine queued; arm; touch "$L/HALT.md"; stop "$W"; blocked "HALT.md does not silence a run file" "#491"
freset; run 49 mine merged; arm; stop "$W"; allowed "run file replaces the missing-artifact check"
freset; run 49 other queued; arm; stop "$W"; blocked "another session's run file: as before" "Missing artifact: 40-design.md"
freset; run 49 mine queued; arm; stop "$W" ""; blocked "no session_id: as before" "Missing artifact: 40-design.md"
freset; arm; echo '{"session":"other"}' > "$L/00-run.json"; stop "$W"; allowed "part file names another session"
freset; arm; echo '{"session":"mine"}' > "$L/00-run.json"; stop "$W"; blocked "part file names this session" "Missing artifact: 40-design.md"
freset; printf 'not json' > "$P/run-49.json"; arm; stop "$W"; blocked "unreadable run file: as before" "Missing artifact: 40-design.md"
freset; run 49 mine merged; arm; echo '{"blocking_issues":[7]}' > "$L/70-docs.json"; stop "$W"; blocked "blocking_issues still checked" "#7"
freset; run 49 mine parked; echo 'node bug-watch.cjs wait --feature 49' > "$D/ps"; arm; echo '{"blocking_issues":[7]}' > "$L/70-docs.json"
stop "$W"; blocked "blocking_issues checked with a live waiter" "#7"

freset; run 49 mine queued; run 50 mine queued; echo 'node bug-watch.cjs wait --feature 49' > "$D/ps"; stop "$W"; blocked "second run of the session, no waiter" "#501"
freset; run 49 mine queued; queue "$B" '"mine"' queued; echo 'node bug-watch.cjs wait --feature 49' > "$D/ps"; stop "$W"; blocked "bug lane still runs" "bug sweep"

freset; run 49 mine queued
stop "$W"; blocked "run: first stop" "#491"; stop "$W"; blocked "run: second stop" "#491"; stop "$W"; allowed "run: third stop in a row"
run 49 mine parked; stop "$W"; blocked "run: a changed state blocks again" "#491"
stop "$W"; stop "$W"; echo 'node bug-watch.cjs wait --feature 49' > "$D/ps"; stop "$W"; : > "$D/ps"
stop "$W"; blocked "run: a live waiter resets the streak" "#491"
freset; run 49 mine queued; printf '%s\n' '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"AskUserQuestion"}]}}' > "$D/t.jsonl"
OUT=$(printf '{"cwd":"%s","session_id":"mine","transcript_path":"%s"}' "$W" "$D/t.jsonl" | node "$HOOK"); allowed "run: AskUserQuestion"

echo "$N checks, $F failed"; [ "$F" -eq 0 ]
